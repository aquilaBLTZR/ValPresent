// vPresenter's VPCodec converter (2.0.14): MP4 / MOV -> .vpc, run by electron/vpcodec.cjs.
//
//   vpcodec convert <video> [--max-w N] [--fps F] [--deflate 0|1] [--threads N] [--out file.vpc]
//   vpcodec bench <video> [--max-w N] [--frames N] [--dump dir]      (quality and speed against the old encoder)
//   --sw: Windows' software decoder only (the graphics chip's is tried first); --rgb: ask Windows for RGB32, not NV12
//
// convert without --out speaks to vPresenter on stdout, in messages of one type byte, a uint32 LE length and the payload:
//   'I' JSON {w,h,fps,n,srcW,srcH,dur,head,threads,gpu}  first: the loop's size; `head` bytes go before the frames
//   'F' one frame (DXT1, deflated if asked), in order, n of them
//   'H' the header and frame table, for the start of the file
//   'E' UTF-8 text: why it stopped (the exit code is then 1)
// The .vpc format is the converter page's (VPC1: 36-byte header, uint32 frame lengths, frames; index.html VPCODEC_SRC).
// Frames are chosen as the page chose them by seeking: for frame i the picture shown at (i + 0.02) / fps.

mod bc1;
mod decode;
mod scale;

use std::collections::HashMap;
use std::io::{Seek, SeekFrom, Write};
use std::path::PathBuf;
use std::sync::{mpsc, Arc, Mutex};
use std::time::Instant;

const MAGIC: u32 = 0x3143_5056; // 'VPC1'
const FOURCC_DXT1: u32 = 0x3154_5844;
const HDR: usize = 36;
const RATES: [f64; 8] = [23.976, 24.0, 25.0, 29.97, 30.0, 50.0, 59.94, 60.0];

struct Opts {
    input: PathBuf,
    max_w: usize,
    fps: f64,
    deflate: bool,
    threads: usize,
    out: Option<PathBuf>,
    frames: usize,
    dump: Option<PathBuf>,
    rgb: bool,
    sw: bool,
}

fn take(args: &[String], i: &mut usize) -> Result<String, String> {
    *i += 1;
    args.get(*i).cloned().ok_or_else(|| format!("{} needs a value", args[*i - 1]))
}

fn parse(args: &[String]) -> Result<Opts, String> {
    let mut o = Opts { input: PathBuf::new(), max_w: 0, fps: 0.0, deflate: true, threads: 0, out: None, frames: 24, dump: None, rgb: false, sw: false };
    let num = |s: String| s.parse::<f64>().map_err(|_| format!("not a number: {s}"));
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--max-w" => o.max_w = num(take(args, &mut i)?)? as usize,
            "--fps" => o.fps = num(take(args, &mut i)?)?,
            "--deflate" => o.deflate = take(args, &mut i)? != "0",
            "--threads" => o.threads = num(take(args, &mut i)?)? as usize,
            "--out" => o.out = Some(take(args, &mut i)?.into()),
            "--frames" => o.frames = num(take(args, &mut i)?)?.max(1.0) as usize,
            "--dump" => o.dump = Some(take(args, &mut i)?.into()),
            "--rgb" => o.rgb = true,
            "--sw" => o.sw = true,
            "--" => { o.input = take(args, &mut i)?.into(); }
            s if !s.starts_with("--") => o.input = s.into(),
            s => return Err(format!("unknown option {s}")),
        }
        i += 1;
    }
    if o.input.as_os_str().is_empty() { return Err("no video given".into()); }
    Ok(o)
}

struct Plan { rot: u32, w: usize, h: usize, fps: f64, n: usize, dur: f64, src_w: usize, src_h: usize }

fn plan(rd: &decode::Reader, o: &Opts) -> Result<Plan, String> {
    let (src_w, src_h) = scale::turned(rd.width as usize, rd.height as usize, rd.rotation);
    let (mut w, mut h) = (src_w, src_h);
    if o.max_w > 0 && w > o.max_w {
        h = (h as f64 * o.max_w as f64 / w as f64).round() as usize;
        w = o.max_w;
    }
    w &= !3;
    h &= !3;
    if w < 4 || h < 4 { return Err("Video too small".into()); }
    let fps = if o.fps > 0.0 { o.fps } else {
        let f = rd.native_fps.unwrap_or(30.0);
        RATES.iter().copied().fold(RATES[0], |a, b| if (b - f).abs() < (a - f).abs() { b } else { a })
    };
    if !(rd.duration > 0.0) { return Err("The video's length is unknown.".into()); }
    // Windows counts time in 100 ns steps, so 300 frames of 1/30 s can add up to 9.9999 s
    let n = ((rd.duration * fps + 0.01).floor() as usize).max(1);
    Ok(Plan { rot: rd.rotation, w, h, fps, n, dur: rd.duration, src_w, src_h })
}

fn head(p: &Plan, lens: &[u32], deflated: bool) -> Vec<u8> {
    let mut b = Vec::with_capacity(HDR + lens.len() * 4);
    for v in [MAGIC, 1, p.w as u32, p.h as u32] { b.extend_from_slice(&v.to_le_bytes()); }
    b.extend_from_slice(&(p.fps as f32).to_le_bytes());
    for v in [lens.len() as u32, FOURCC_DXT1, deflated as u32, 0] { b.extend_from_slice(&v.to_le_bytes()); }
    for l in lens { b.extend_from_slice(&l.to_le_bytes()); }
    b
}

/// Raw deflate (what the page's DecompressionStream("deflate-raw") reads), zlib level 6 as the page used.
fn zip(data: &[u8]) -> Vec<u8> {
    let mut e = flate2::write::DeflateEncoder::new(Vec::with_capacity(data.len() / 2), flate2::Compression::new(6));
    e.write_all(data).and_then(|_| e.finish()).expect("deflate into memory")
}

fn send(kind: u8, payload: &[u8]) -> std::io::Result<()> {
    let mut msg = Vec::with_capacity(payload.len() + 5);
    msg.push(kind);
    msg.extend_from_slice(&(payload.len() as u32).to_le_bytes());
    msg.extend_from_slice(payload);
    let mut out = std::io::stdout().lock();
    out.write_all(&msg)?;
    out.flush()
}

/// Walks the video in order and hands out the picture for each loop frame: (frame number, picture, is it new).
struct Picker { rd: decode::Reader, cur: Option<(f64, Arc<Vec<u8>>, u64)>, next: Option<(f64, Arc<Vec<u8>>, u64)>, seq: u64, last: Option<u64> }

impl Picker {
    fn new(mut rd: decode::Reader) -> Result<Picker, String> {
        let first = rd.next()?.map(|(t, f)| (t, Arc::new(f), 0));
        if first.is_none() { return Err("The video has no frames Windows can read.".into()); }
        Ok(Picker { rd, cur: None, next: first, seq: 1, last: None })
    }
    fn read(&mut self) -> Result<(), String> {
        self.next = self.rd.next()?.map(|(t, f)| { self.seq += 1; (t, Arc::new(f), self.seq) });
        Ok(())
    }
    fn at(&mut self, t: f64) -> Result<(Arc<Vec<u8>>, bool), String> {
        while let Some((ts, _, _)) = &self.next {
            if *ts <= t + 1e-4 || self.cur.is_none() { self.cur = self.next.take(); self.read()?; } else { break; }
        }
        let (_, f, s) = self.cur.as_ref().expect("a frame");
        let fresh = self.last != Some(*s);
        self.last = Some(*s);
        Ok((f.clone(), fresh))
    }
}

enum Out { Frame(Vec<u8>), Same }

fn convert(o: Opts) -> Result<(), String> {
    decode::startup()?;
    let rd = decode::Reader::open(&o.input, !o.rgb, !o.sw)?;
    let p = plan(&rd, &o)?;
    let (sw, sh, rot, gpu) = (rd.width as usize, rd.height as usize, p.rot, rd.gpu);
    let threads = if o.threads > 0 { o.threads } else {
        std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).saturating_sub(1)
    }.clamp(1, 32);
    let started = Instant::now();
    let info = format!(
        "{{\"w\":{},\"h\":{},\"fps\":{},\"n\":{},\"srcW\":{},\"srcH\":{},\"dur\":{},\"head\":{},\"threads\":{},\"gpu\":{}}}",
        p.w, p.h, p.fps, p.n, p.src_w, p.src_h, p.dur, HDR + p.n * 4, threads, rd.gpu
    );
    let mut file = match &o.out {
        Some(path) => {
            let mut f = std::fs::File::create(path).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
            f.write_all(&vec![0u8; HDR + p.n * 4]).map_err(|e| e.to_string())?;
            Some(f)
        }
        None => { send(b'I', info.as_bytes()).map_err(|e| e.to_string())?; None }
    };

    let sp = Arc::new(scale::Plan::new(rd.layout, rd.yuv, sw, sh, rot, p.w, p.h));
    let (job_tx, job_rx) = mpsc::sync_channel::<(usize, Arc<Vec<u8>>)>(threads * 2);
    let job_rx = Arc::new(Mutex::new(job_rx));
    let (res_tx, res_rx) = mpsc::channel::<(usize, Out)>();
    let (w, h, deflate) = (p.w, p.h, o.deflate);
    let workers: Vec<_> = (0..threads).map(|_| {
        let (job_rx, res_tx, sp) = (job_rx.clone(), res_tx.clone(), sp.clone());
        std::thread::spawn(move || {
            let mut scratch = scale::Scratch::default();
            loop {
            let job = job_rx.lock().unwrap().recv();
            let Ok((i, frame)) = job else { break };
            sp.prepare(&frame, &mut scratch);
            drop(frame);
            let dxt = bc1::encode(&scratch.planes, w, h);
            let bytes = if deflate { zip(&dxt) } else { dxt };
            if res_tx.send((i, Out::Frame(bytes))).is_err() { break; }
            }
        })
    }).collect();

    let n = p.n;
    let writer = std::thread::spawn(move || -> Result<(Vec<u32>, Option<std::fs::File>), String> {
        let mut pending: HashMap<usize, Out> = HashMap::new();
        let mut last: Arc<Vec<u8>> = Arc::new(Vec::new());
        let mut lens = Vec::with_capacity(n);
        while lens.len() < n {
            let Ok((i, out)) = res_rx.recv() else { return Err("the encoder stopped".into()) };
            pending.insert(i, out);
            while let Some(out) = pending.remove(&lens.len()) {
                if let Out::Frame(b) = out { last = Arc::new(b); }
                match file.as_mut() {
                    Some(f) => f.write_all(&last).map_err(|e| e.to_string())?,
                    None => send(b'F', &last).map_err(|_| "vPresenter stopped listening".to_string())?,
                }
                lens.push(last.len() as u32);
            }
        }
        Ok((lens, file))
    });

    let mut pick = Picker::new(rd)?;
    let mut t_read = 0f64;
    for i in 0..n {
        let t = ((i as f64 + 0.02) / p.fps).min(p.dur - 0.001);
        let a = Instant::now();
        let (frame, fresh) = pick.at(t)?;
        t_read += a.elapsed().as_secs_f64();
        if fresh {
            if job_tx.send((i, frame)).is_err() { break; }
        } else if res_tx.send((i, Out::Same)).is_err() { break; }
    }
    drop(job_tx);
    drop(res_tx);
    for wk in workers { let _ = wk.join(); }
    let (lens, file) = writer.join().map_err(|_| "the writer stopped".to_string())??;
    let hd = head(&p, &lens, o.deflate);
    match file {
        Some(mut f) => {
            f.seek(SeekFrom::Start(0)).and_then(|_| f.write_all(&hd)).map_err(|e| e.to_string())?;
        }
        None => send(b'H', &hd).map_err(|e| e.to_string())?,
    }
    let secs = started.elapsed().as_secs_f64();
    let bytes: u64 = lens.iter().map(|&l| l as u64).sum();
    eprintln!("vpcodec: {} frames {}x{} in {:.2} s ({:.1} fps, {} threads, {:.2} s decoding on the {}), {:.1} MB", n, p.w, p.h, secs, n as f64 / secs, threads, t_read, if gpu { "graphics chip" } else { "processor" }, bytes as f64 / 1e6);
    Ok(())
}

fn psnr(a: &[u8], b: &[u8]) -> f64 {
    let mse = a.iter().zip(b).map(|(&x, &y)| { let d = x as f64 - y as f64; d * d }).sum::<f64>() / a.len() as f64;
    if mse == 0.0 { 99.0 } else { 10.0 * (255.0f64 * 255.0 / mse).log10() }
}

fn ppm(path: &std::path::Path, rgb: &[u8], w: usize, h: usize) -> Result<(), String> {
    let mut f = std::fs::File::create(path).map_err(|e| e.to_string())?;
    write!(f, "P6\n{w} {h}\n255\n").and_then(|_| f.write_all(rgb)).map_err(|e| e.to_string())
}

fn bench(o: Opts) -> Result<(), String> {
    decode::startup()?;
    let rd = decode::Reader::open(&o.input, !o.rgb, !o.sw)?;
    let p = plan(&rd, &o)?;
    let (sw, sh) = (rd.width as usize, rd.height as usize);
    let sp = scale::Plan::new(rd.layout, rd.yuv, sw, sh, p.rot, p.w, p.h);
    let (layout, yuv, gpu) = (rd.layout, rd.yuv, rd.gpu);
    let mut pick = Picker::new(rd)?;
    let mut scratch = scale::Scratch::default();
    let frames = o.frames.min(p.n);
    let (mut t_dec, mut t_scale, mut t_new, mut t_old) = (0f64, 0f64, 0f64, 0f64);
    let (mut se_new, mut se_old, mut z_new, mut z_old, mut raw) = (0f64, 0f64, 0usize, 0usize, 0usize);
    let mut shot = None;
    let mse = |a: &[u8], b: &[u8]| a.iter().zip(b).map(|(&x, &y)| { let d = x as f64 - y as f64; d * d }).sum::<f64>();
    for i in 0..frames {
        let t0 = Instant::now();
        let (frame, _) = pick.at(((i as f64 + 0.02) / p.fps).min(p.dur - 0.001))?;
        let t1 = Instant::now();
        sp.prepare(&frame, &mut scratch);
        let px = &scratch.planes;
        let rgb = px.to_rgb();
        let t2 = Instant::now();
        let new = bc1::encode(px, p.w, p.h);
        let t3 = Instant::now();
        let old = bc1::encode_old(px, p.w, p.h);
        let t4 = Instant::now();
        t_dec += (t1 - t0).as_secs_f64(); t_scale += (t2 - t1).as_secs_f64();
        t_new += (t3 - t2).as_secs_f64(); t_old += (t4 - t3).as_secs_f64();
        let (dn, dold) = (bc1::decode(&new, p.w, p.h), bc1::decode(&old, p.w, p.h));
        se_new += mse(&rgb, &dn); se_old += mse(&rgb, &dold); raw += rgb.len();
        z_new += zip(&new).len();
        z_old += zip(&old).len();
        if i == frames / 2 { shot = Some((rgb, dn, dold)); }
    }
    let db = |se: f64| if se == 0.0 { 99.0 } else { 10.0 * (255.0f64 * 255.0 / (se / raw as f64)).log10() };
    let ms = |t: f64| t * 1000.0 / frames as f64;
    println!("{}{}x{} {:?} {:?} -> {}x{} turned {} at {} fps, {:.4} s = {} frames, {} measured", if gpu { "GPU " } else { "" }, sw, sh, layout, yuv, p.w, p.h, p.rot, p.fps, p.dur, p.n, frames);
    println!("decode {:.2} ms, resize {:.2} ms, encode new {:.2} ms, old {:.2} ms (per frame, one core)", ms(t_dec), ms(t_scale), ms(t_new), ms(t_old));
    println!("PSNR new {:.2} dB, old {:.2} dB", db(se_new), db(se_old));
    println!("deflated per frame: new {:.0} KB, old {:.0} KB (raw {:.0} KB)", z_new as f64 / frames as f64 / 1e3, z_old as f64 / frames as f64 / 1e3, (p.w * p.h / 2) as f64 / 1e3);
    if let (Some(dir), Some((src, dn, dold))) = (o.dump, shot) {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        ppm(&dir.join("source.ppm"), &src, p.w, p.h)?;
        ppm(&dir.join("new.ppm"), &dn, p.w, p.h)?;
        ppm(&dir.join("old.ppm"), &dold, p.w, p.h)?;
        println!("frame {}: new {:.2} dB, old {:.2} dB; pictures in {}", frames / 2, psnr(&src, &dn), psnr(&src, &dold), dir.display());
    }
    Ok(())
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let cmd = args.get(1).map(String::as_str).unwrap_or("");
    let run = |r: Result<(), String>, proto: bool| {
        if let Err(e) = r {
            if proto { let _ = send(b'E', e.as_bytes()); } else { eprintln!("vpcodec: {e}"); }
            std::process::exit(1);
        }
    };
    match cmd {
        "convert" => match parse(&args[2..]) {
            Ok(o) => { let proto = o.out.is_none(); run(convert(o), proto) }
            Err(e) => run(Err(e), true),
        },
        "bench" => run(parse(&args[2..]).and_then(bench), false),
        "--version" | "version" => println!("vpcodec {}", env!("CARGO_PKG_VERSION")),
        _ => {
            eprintln!("usage: vpcodec convert <video> [--max-w N] [--fps F] [--deflate 0|1] [--threads N] [--out file.vpc]\n       vpcodec bench <video> [--max-w N] [--frames N] [--dump dir]");
            std::process::exit(2);
        }
    }
}


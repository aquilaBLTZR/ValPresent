// Turns a decoded picture the way it is shown and resizes it to the loop's size, as packed RGB.
// The resize is separable with a tent filter as wide as the step: bilinear when the picture grows, an area-like
// average when it shrinks (a 1920 picture to 1280 or 960 keeps fine lines and text instead of skipping pixels).
// NV12 is resized as its planes (Y at full size, U / V at half size, which also smooths the chroma up) and only then
// turned into RGB, at the loop's size.
use crate::decode::{Layout, Yuv};

/// The picture as three planes of whole values 0..255 (what the encoder reads).
#[derive(Default)]
pub struct Planes { pub r: Vec<f32>, pub g: Vec<f32>, pub b: Vec<f32> }

impl Planes {
    pub fn to_rgb(&self) -> Vec<u8> {
        let mut out = Vec::with_capacity(self.r.len() * 3);
        for i in 0..self.r.len() { out.extend_from_slice(&[self.r[i] as u8, self.g[i] as u8, self.b[i] as u8]); }
        out
    }
}

pub struct Kernel {
    taps: usize,     // per output pixel, a run of neighbouring source pixels (weight 0 past the filter's reach)
    start: Vec<i32>, // first source pixel of each run (may be before 0 or run past the end: rows are padded)
    pad: usize,
    idx: Vec<u32>,   // the same runs, clamped to the picture (for the pass down)
    weight: Vec<f32>,
}

pub fn kernel(src: usize, dst: usize) -> Kernel {
    let scale = src as f64 / dst as f64;
    let support = scale.max(1.0);
    let span = |i: usize| {
        let centre = (i as f64 + 0.5) * scale - 0.5;
        ((centre - support).floor() as i64 + 1, (centre + support).ceil() as i64 - 1, centre)
    };
    let taps = (0..dst).map(|i| { let (a, b, _) = span(i); (b - a + 1).max(1) as usize }).max().unwrap_or(1);
    let (mut start, mut idx, mut weight) = (Vec::with_capacity(dst), Vec::with_capacity(dst * taps), Vec::with_capacity(dst * taps));
    for i in 0..dst {
        let (first, _, centre) = span(i);
        let ws: Vec<f64> = (0..taps).map(|k| (1.0 - ((first + k as i64) as f64 - centre).abs() / support).max(0.0)).collect();
        let sum: f64 = ws.iter().sum();
        start.push(first as i32);
        for (k, w) in ws.iter().enumerate() {
            idx.push((first + k as i64).clamp(0, src as i64 - 1) as u32);
            weight.push(if sum > 0.0 { (w / sum) as f32 } else if k == 0 { 1.0 } else { 0.0 });
        }
    }
    let pad = start.iter().map(|&s| (-(s as i64)).max(0) as usize)
        .chain(start.iter().map(|&s| (s as i64 + taps as i64 - src as i64).max(0) as usize)).max().unwrap_or(0);
    Kernel { taps, start, pad, idx, weight }
}

/// The picture's size once turned: (width, height).
pub fn turned(w: usize, h: usize, rotation: u32) -> (usize, usize) {
    if rotation == 90 || rotation == 270 { (h, w) } else { (w, h) }
}

/// Turns a plane of `bpp`-byte pixels (w x h) clockwise by `rotation` degrees.
fn turn(src: &[u8], w: usize, h: usize, bpp: usize, rotation: u32) -> Vec<u8> {
    let (tw, th) = turned(w, h, rotation);
    let mut out = vec![0u8; tw * th * bpp];
    for y in 0..h {
        for x in 0..w {
            let (nx, ny) = match rotation {
                90 => (h - 1 - y, x),
                180 => (w - 1 - x, h - 1 - y),
                270 => (y, w - 1 - x),
                _ => (x, y),
            };
            let s = (y * w + x) * bpp;
            let d = (ny * tw + nx) * bpp;
            out[d..d + bpp].copy_from_slice(&src[s..s + bpp]);
        }
    }
    out
}

/// Buffers a worker keeps from frame to frame: fresh multi-megabyte buffers would be page-faulted in for every frame.
#[derive(Default)]
pub struct Scratch { mid: Vec<f32>, lum: Vec<f32>, chr: Vec<f32>, padded: Vec<f32>, ty: Vec<u8>, tuv: Vec<u8>, pub planes: Planes }

fn sized(v: &mut Vec<f32>, n: usize) -> &mut [f32] {
    v.clear();
    v.resize(n, 0.0);
    &mut v[..n]
}

/// One pass across: every row of `src` (sw x rows, CH channels) to w pixels. Each row is copied with its edge pixels
/// repeated on both sides, so every output reads a plain run of neighbours.
fn across<const CH: usize, T: Copy + Into<f32>>(src: &[T], sw: usize, rows: usize, w: usize, kx: &Kernel, padded: &mut Vec<f32>, out: &mut Vec<f32>) {
    let (t, pad) = (kx.taps, kx.pad);
    assert!(src.len() >= sw * rows * CH && kx.start.iter().all(|&s| s + pad as i32 >= 0 && (s + pad as i32) as usize + t <= sw + 2 * pad));
    let out = sized(out, w * rows * CH);
    let padded = sized(padded, (sw + 2 * pad) * CH);
    for y in 0..rows {
        let row = &src[y * sw * CH..(y + 1) * sw * CH];
        for (i, p) in padded.chunks_exact_mut(CH).enumerate() {
            let s = i.saturating_sub(pad).min(sw - 1) * CH;
            for c in 0..CH { p[c] = row[s + c].into(); }
        }
        let orow = &mut out[y * w * CH..(y + 1) * w * CH];
        for (x, o) in orow.chunks_exact_mut(CH).enumerate() {
            let base = (kx.start[x] + pad as i32) as usize * CH;
            let run = &padded[base..base + t * CH];
            let wts = &kx.weight[x * t..x * t + t];
            let mut acc = [0f32; CH];
            for (k, &wt) in wts.iter().enumerate() {
                for c in 0..CH { acc[c] += run[k * CH + c] * wt; }
            }
            o.copy_from_slice(&acc);
        }
    }
}

/// One pass down: `src` (rows of `len` values, `sh` of them) to h rows. Runs along whole rows, four values at a time.
fn down<T: Copy + Into<f32>>(src: &[T], len: usize, sh: usize, h: usize, ky: &Kernel, out: &mut Vec<f32>) {
    assert!(src.len() >= len * sh && ky.idx.iter().all(|&i| (i as usize) < sh));
    let out = sized(out, len * h);
    let t = ky.taps;
    for y in 0..h {
        let orow = &mut out[y * len..(y + 1) * len];
        for k in 0..t {
            let (i, wt) = (ky.idx[y * t + k] as usize, ky.weight[y * t + k]);
            if wt == 0.0 { continue; }
            for (o, &s) in orow.iter_mut().zip(&src[i * len..(i + 1) * len]) { *o += s.into() * wt; }
        }
    }
}

/// A plane of CH interleaved channels (sw x sh) resized to w x h, as floats, into `out`. The pass that shrinks the
/// most goes first, so the other runs on fewer values.
#[allow(clippy::too_many_arguments)]
fn resize<const CH: usize>(src: &[u8], sw: usize, sh: usize, w: usize, h: usize, kx: &Kernel, ky: &Kernel, mid: &mut Vec<f32>, padded: &mut Vec<f32>, out: &mut Vec<f32>) {
    if h * sw <= sh * w {
        down(src, sw * CH, sh, h, ky, mid);
        across::<CH, f32>(mid, sw, h, w, kx, padded, out);
    } else {
        across::<CH, u8>(src, sw, sh, w, kx, padded, mid);
        down(mid, w * CH, sh, h, ky, out);
    }
}

/// To a whole value 0..255 (as the encoder and the old converter saw 8-bit pixels).
#[inline]
fn whole(v: f32) -> f32 { ((v + 0.5).max(0.0).min(255.0) as i32) as f32 }

/// The kernels a frame of this layout and size needs; made once per conversion.
pub struct Plan { pub layout: Layout, pub yuv: Yuv, sw: usize, sh: usize, rot: u32, w: usize, h: usize, kx: Kernel, ky: Kernel, cx: Kernel, cy: Kernel }

impl Plan {
    pub fn new(layout: Layout, yuv: Yuv, sw: usize, sh: usize, rot: u32, w: usize, h: usize) -> Plan {
        let (tw, th) = turned(sw, sh, rot);
        let (tcw, tch) = turned((sw + 1) / 2, (sh + 1) / 2, rot);
        Plan { layout, yuv, sw, sh, rot, w, h, kx: kernel(tw, w), ky: kernel(th, h), cx: kernel(tcw, w), cy: kernel(tch, h) }
    }

    /// A decoded frame -> R, G, B planes (w x h), in `s.planes`.
    pub fn prepare(&self, src: &[u8], s: &mut Scratch) {
        let (sw, sh, w, h) = (self.sw, self.sh, self.w, self.h);
        let (tw, th) = turned(sw, sh, self.rot);
        let n = w * h;
        let Scratch { mid, lum, chr, padded, ty, tuv, planes } = s;
        let (r, g, b) = (sized(&mut planes.r, n), sized(&mut planes.g, n), sized(&mut planes.b, n));
        match self.layout {
            Layout::Bgra => {
                let img = if self.rot == 0 { src } else { *ty = turn(src, sw, sh, 4, self.rot); &ty[..] };
                resize::<4>(img, tw, th, w, h, &self.kx, &self.ky, mid, padded, lum);
                for (i, p) in lum[..n * 4].chunks_exact(4).enumerate() {
                    r[i] = whole(p[2]); g[i] = whole(p[1]); b[i] = whole(p[0]);
                }
            }
            Layout::Nv12 => {
                let (cw, ch) = ((sw + 1) / 2, (sh + 1) / 2);
                let (yp, uvp) = src.split_at(sw * sh);
                let (yp, uvp) = if self.rot == 0 { (yp, uvp) } else {
                    *ty = turn(yp, sw, sh, 1, self.rot);
                    *tuv = turn(uvp, cw, ch, 2, self.rot);
                    (&ty[..], &tuv[..])
                };
                let (tcw, tch) = turned(cw, ch, self.rot);
                resize::<1>(yp, tw, th, w, h, &self.kx, &self.ky, mid, padded, lum);
                resize::<2>(uvp, tcw, tch, w, h, &self.cx, &self.cy, mid, padded, chr);
                let Yuv { kr, kb, full } = self.yuv;
                let kg = 1.0 - kr - kb;
                let (ys, yo, cs) = if full { (1.0, 0.0, 1.0) } else { (255.0 / 219.0, 16.0, 255.0 / 224.0) };
                let (rv, bu) = (2.0 * (1.0 - kr) * cs, 2.0 * (1.0 - kb) * cs);
                let (gu, gv) = (bu * kb / kg, rv * kr / kg);
                let (lum, chr) = (&lum[..n], &chr[..n * 2]);
                for i in 0..n {
                    let y = (lum[i] - yo) * ys;
                    let (u, v) = (chr[i * 2] - 128.0, chr[i * 2 + 1] - 128.0);
                    r[i] = whole(y + rv * v);
                    g[i] = whole(y - gu * u - gv * v);
                    b[i] = whole(y + bu * u);
                }
            }
        }
    }
}

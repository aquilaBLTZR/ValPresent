// Reads a video's frames in order with Windows Media Foundation (the decoders Windows already has: H.264, and H.265 /
// HEVC when its extension is installed), cropped to the picture's visible area. The graphics chip's video decoder is
// used when there is one (Direct3D 11): 4K H.264 decodes several times faster there than on the processor, which is
// then left to the encoder. Any trouble with it (no chip, a driver that fails, the first frame not coming) and the
// video is opened again with Windows' software decoder. Frames come as the decoder's own NV12
// (Y plane, then interleaved U / V at half size): the colour conversion is left to the worker threads, which is twice
// as fast as Windows' video processor on one thread. A decoder that does not give NV12 gets the processor's RGB32.
// Rotation (phone videos) is reported, not applied: the scaler turns the picture.
use std::path::Path;
use windows::core::{Interface, HSTRING};
use windows::Win32::Foundation::{FALSE, HMODULE, TRUE};
use windows::Win32::Graphics::Direct3D::D3D_DRIVER_TYPE_HARDWARE;
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::IDXGIAdapter;
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

const VIDEO: u32 = MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32;

pub fn startup() -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        MFStartup(MF_VERSION, MFSTARTUP_FULL).map_err(|e| format!("Media Foundation did not start: {e}"))
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Layout { Nv12, Bgra }

/// How the decoder's YUV becomes RGB: the matrix's red and blue weights, and full (0-255) or video (16-235) range.
#[derive(Clone, Copy, Debug)]
pub struct Yuv { pub kr: f32, pub kb: f32, pub full: bool }

pub struct Reader {
    reader: IMFSourceReader,
    readback: Option<Readback>,
    /// the first frame, read while opening (to know the decoder works)
    first: Option<(f64, Vec<u8>)>,
    /// decoding on the graphics chip
    pub gpu: bool,
    pub layout: Layout,
    pub yuv: Yuv,
    /// the decoded buffer's size and row pitch (negative: bottom-up)
    buf_w: u32,
    buf_h: u32,
    stride: i32,
    /// the visible part of the buffer
    crop_x: u32,
    crop_y: u32,
    pub width: u32,
    pub height: u32,
    /// clockwise degrees the picture is to be turned for display (0, 90, 180, 270)
    pub rotation: u32,
    /// frames per second the file declares, if any
    pub native_fps: Option<f64>,
    /// seconds
    pub duration: f64,
}

fn area_of(t: &IMFMediaType) -> Option<(u32, u32, u32, u32)> {
    unsafe {
        for key in [&MF_MT_MINIMUM_DISPLAY_APERTURE, &MF_MT_GEOMETRIC_APERTURE] {
            let mut a = MFVideoArea::default();
            let bytes = std::slice::from_raw_parts_mut(&mut a as *mut MFVideoArea as *mut u8, std::mem::size_of::<MFVideoArea>());
            if t.GetBlob(key, bytes, None).is_ok() && a.Area.cx > 0 && a.Area.cy > 0 {
                return Some((a.OffsetX.value.max(0) as u32, a.OffsetY.value.max(0) as u32, a.Area.cx as u32, a.Area.cy as u32));
            }
        }
        None
    }
}

/// The video's packets, read without decoding them: the frame rate (the median step between the first 40 frame times,
/// as the page measured it while playing; WebM files often declare none, or a wrong one) and, when `whole`, where the
/// last packet ends (fragmented MP4 files, as stock video sites give, have no length in their header).
fn packets(path: &Path, whole: bool) -> (Option<f64>, Option<f64>) {
    const FIRST: usize = 40;
    let mut times = Vec::with_capacity(FIRST);
    let mut ends = Vec::new();
    unsafe {
        let Ok(reader) = MFCreateSourceReaderFromURL(&HSTRING::from(path.as_os_str()), None) else { return (None, None) };
        let _ = reader.SetStreamSelection(MF_SOURCE_READER_ALL_STREAMS.0 as u32, FALSE);
        if reader.SetStreamSelection(VIDEO, TRUE).is_err() { return (None, None); }
        loop {
            let (mut flags, mut ts) = (0u32, 0i64);
            let mut sample: Option<IMFSample> = None;
            if reader.ReadSample(VIDEO, 0, None, Some(&mut flags), Some(&mut ts), Some(&mut sample)).is_err() { break; }
            if let Some(s) = sample {
                if times.len() < FIRST { times.push(ts); }
                if whole { ends.push((ts, s.GetSampleDuration().ok().filter(|d| *d > 0))); }
            }
            if flags & (MF_SOURCE_READERF_ENDOFSTREAM.0 as u32 | MF_SOURCE_READERF_ERROR.0 as u32) != 0 { break; }
            if !whole && times.len() >= FIRST { break; }
        }
    }
    // packets come in decoding order: the times in showing order give the steps between frames
    times.sort_unstable();
    times.dedup();
    let mut steps: Vec<i64> = times.windows(2).map(|w| w[1] - w[0]).filter(|d| *d > 0).collect();
    steps.sort_unstable();
    let rate = if steps.len() >= 3 { Some(1e7 / steps[steps.len() / 2] as f64) } else { None };
    // a packet without a duration lasts one frame
    let frame = rate.map(|f| (1e7 / f) as i64).unwrap_or(333_333);
    let end = ends.iter().map(|(t, d)| t + d.unwrap_or(frame)).max().filter(|e| *e > 0).map(|e| e as f64 / 1e7);
    (rate, end)
}

/// The graphics chip: Media Foundation's handle on it (for the hardware decoder) and our own way to read frames back.
#[derive(Clone)]
struct Gpu { mgr: IMFDXGIDeviceManager, device: ID3D11Device, ctx: ID3D11DeviceContext }

/// Frames come back from the chip through a ring of staging textures, made once. Three frames are in flight: while
/// one is copied out of memory, the next two are being decoded and copied on the chip (one at a time, decoding,
/// copying and reading waited on each other: 24 ms per 4K frame).
const DEPTH: usize = 3;
enum Pending { Tex(usize), Mem(Vec<u8>) }
struct Readback {
    gpu: Gpu,
    ring: Vec<Option<(ID3D11Texture2D, D3D11_TEXTURE2D_DESC)>>,
    slot: usize,
    pending: std::collections::VecDeque<(f64, Pending)>,
    eof: bool,
}

/// Media Foundation's handle on the graphics chip (Direct3D 11), for its hardware video decoder.
fn gpu_manager() -> Option<Gpu> {
    unsafe {
        let mut device: Option<ID3D11Device> = None;
        D3D11CreateDevice(None::<&IDXGIAdapter>, D3D_DRIVER_TYPE_HARDWARE, HMODULE::default(),
            D3D11_CREATE_DEVICE_VIDEO_SUPPORT | D3D11_CREATE_DEVICE_BGRA_SUPPORT, None, D3D11_SDK_VERSION, Some(&mut device), None, None).ok()?;
        let device = device?;
        if let Ok(mt) = device.cast::<ID3D11Multithread>() { let _ = mt.SetMultithreadProtected(TRUE); }
        let (mut token, mut mgr) = (0u32, None);
        MFCreateDXGIDeviceManager(&mut token, &mut mgr).ok()?;
        let mgr = mgr?;
        mgr.ResetDevice(&device, token).ok()?;
        let ctx = device.GetImmediateContext().ok()?;
        Some(Gpu { mgr, device, ctx })
    }
}

fn ask(reader: &IMFSourceReader, subtype: &windows::core::GUID) -> windows::core::Result<()> {
    unsafe {
        let want = MFCreateMediaType()?;
        want.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
        want.SetGUID(&MF_MT_SUBTYPE, subtype)?;
        reader.SetCurrentMediaType(VIDEO, None, &want)
    }
}

impl Reader {
    /// Opens the video on the graphics chip when `gpu` and it works, else with the software decoder.
    pub fn open(path: &Path, nv12: bool, gpu: bool) -> Result<Reader, String> {
        if gpu {
            if let Some(mgr) = gpu_manager() {
                if let Ok(r) = Reader::open_with(path, nv12, Some(mgr)) { return Ok(r); }
            }
        }
        Reader::open_with(path, nv12, None)
    }

    fn open_with(path: &Path, nv12: bool, gpu: Option<Gpu>) -> Result<Reader, String> {
        unsafe {
            let mut attrs: Option<IMFAttributes> = None;
            MFCreateAttributes(&mut attrs, 2).map_err(|e| e.to_string())?;
            let attrs = attrs.ok_or("no attributes")?;
            // the processor is only used when the decoder does not give NV12 (it then makes RGB32)
            match &gpu {
                Some(g) => {
                    attrs.SetUnknown(&MF_SOURCE_READER_D3D_MANAGER, &g.mgr).map_err(|e| e.to_string())?;
                    attrs.SetUINT32(&MF_READWRITE_ENABLE_HARDWARE_TRANSFORMS, 1).map_err(|e| e.to_string())?;
                    attrs.SetUINT32(&MF_SOURCE_READER_ENABLE_ADVANCED_VIDEO_PROCESSING, 1).map_err(|e| e.to_string())?;
                }
                None => attrs.SetUINT32(&MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, 1).map_err(|e| e.to_string())?,
            }
            let reader = MFCreateSourceReaderFromURL(&HSTRING::from(path.as_os_str()), &attrs)
                .map_err(|e| format!("Windows cannot open this video: {}", e.message()))?;
            let _ = reader.SetStreamSelection(MF_SOURCE_READER_ALL_STREAMS.0 as u32, FALSE);
            reader.SetStreamSelection(VIDEO, TRUE).map_err(|_| "This file has no video.".to_string())?;

            let native = reader.GetNativeMediaType(VIDEO, 0).map_err(|_| "This file has no video.".to_string())?;
            let declared = native.GetUINT64(&MF_MT_FRAME_RATE).ok().and_then(|v| {
                let (n, d) = ((v >> 32) as f64, (v & 0xffff_ffff) as f64);
                if n > 0.0 && d > 0.0 { Some(n / d) } else { None }
            });
            let rotation = native.GetUINT32(&MF_MT_VIDEO_ROTATION).unwrap_or(0) % 360;
            let native_area = area_of(&native);

            let layout = if nv12 && ask(&reader, &MFVideoFormat_NV12).is_ok() { Layout::Nv12 } else {
                ask(&reader, &MFVideoFormat_RGB32).map_err(|e| format!("Windows has no decoder for this video ({})", e.message()))?;
                Layout::Bgra
            };

            let length = reader.GetPresentationAttribute(MF_SOURCE_READER_MEDIASOURCE.0 as u32, &MF_PD_DURATION).ok()
                .and_then(|pv| u64::try_from(&pv).ok()).map(|d| d as f64 / 1e7).filter(|d| *d > 0.0);
            let (measured, end) = packets(path, length.is_none());
            let native_fps = measured.or(declared);
            let duration = length.or(end).ok_or_else(|| "The video's length is unknown.".to_string())?;

            let yuv = Yuv { kr: 0.2126, kb: 0.0722, full: false };
            let mut r = Reader { reader, readback: gpu.clone().map(|gpu| Readback { gpu, ring: (0..DEPTH).map(|_| None).collect(), slot: 0, pending: Default::default(), eof: false }), first: None, gpu: gpu.is_some(), layout, yuv, buf_w: 0, buf_h: 0, stride: 0, crop_x: 0, crop_y: 0, width: 0, height: 0, rotation, native_fps, duration };
            r.read_type(native_area, Some(&native))?;
            r.first = r.read()?;
            if r.first.is_none() { return Err("The video has no frames Windows can read.".into()); }
            Ok(r)
        }
    }

    fn read_type(&mut self, fallback_area: Option<(u32, u32, u32, u32)>, native: Option<&IMFMediaType>) -> Result<(), String> {
        unsafe {
            let cur = self.reader.GetCurrentMediaType(VIDEO).map_err(|e| e.to_string())?;
            let size = cur.GetUINT64(&MF_MT_FRAME_SIZE).map_err(|_| "The video's size is unknown.".to_string())?;
            self.buf_w = (size >> 32) as u32;
            self.buf_h = (size & 0xffff_ffff) as u32;
            let bpp = if self.layout == Layout::Nv12 { 1 } else { 4 };
            self.stride = cur.GetUINT32(&MF_MT_DEFAULT_STRIDE).map(|s| s as i32).unwrap_or((self.buf_w * bpp) as i32);
            let (x, y, w, h) = area_of(&cur).or(fallback_area).unwrap_or((0, 0, self.buf_w, self.buf_h));
            let even = |v: u32| if self.layout == Layout::Nv12 { v & !1 } else { v };
            self.crop_x = even(x.min(self.buf_w.saturating_sub(1)));
            self.crop_y = even(y.min(self.buf_h.saturating_sub(1)));
            self.width = w.min(self.buf_w - self.crop_x);
            self.height = h.min(self.buf_h - self.crop_y);
            if self.width < 4 || self.height < 4 { return Err("Video too small".into()); }
            // the colour matrix and range, from the stream (as browsers read them); HD defaults to BT.709 video range
            let get = |key: &windows::core::GUID| cur.GetUINT32(key).ok().or_else(|| native.and_then(|n| n.GetUINT32(key).ok()));
            let (kr, kb) = match get(&MF_MT_YUV_MATRIX).map(|m| m as i32) {
                Some(m) if m == MFVideoTransferMatrix_BT601.0 => (0.299, 0.114),
                Some(m) if m == MFVideoTransferMatrix_SMPTE240M.0 => (0.212, 0.087),
                Some(m) if m == MFVideoTransferMatrix_BT2020_10.0 || m == MFVideoTransferMatrix_BT2020_12.0 => (0.2627, 0.0593),
                Some(m) if m == MFVideoTransferMatrix_BT709.0 => (0.2126, 0.0722),
                _ if self.height < 720 => (0.299, 0.114),
                _ => (0.2126, 0.0722),
            };
            let full = get(&MF_MT_VIDEO_NOMINAL_RANGE).map(|r| r as i32 == MFNominalRange_0_255.0).unwrap_or(false);
            self.yuv = Yuv { kr, kb, full };
            Ok(())
        }
    }

    /// The next frame: its time in seconds and its visible pixels (NV12, or BGRA). None at the end.
    pub fn next(&mut self) -> Result<Option<(f64, Vec<u8>)>, String> {
        if let Some(f) = self.first.take() { return Ok(Some(f)); }
        self.read()
    }

    fn read(&mut self) -> Result<Option<(f64, Vec<u8>)>, String> {
        unsafe {
            if self.readback.is_none() {
                let Some((ts, buf)) = self.sample()? else { return Ok(None) };
                return Ok(Some((ts, self.copy(&buf)?)));
            }
            loop {
                let rb = self.readback.as_ref().unwrap();
                if rb.eof || rb.pending.len() >= DEPTH { break; }
                match self.sample()? {
                    None => self.readback.as_mut().unwrap().eof = true,
                    Some((ts, buf)) => {
                        let p = match self.queue_gpu(&buf)? { Some(slot) => Pending::Tex(slot), None => Pending::Mem(self.copy(&buf)?) };
                        self.readback.as_mut().unwrap().pending.push_back((ts, p));
                    }
                }
            }
            let Some((ts, p)) = self.readback.as_mut().unwrap().pending.pop_front() else { return Ok(None) };
            let out = match p { Pending::Mem(v) => v, Pending::Tex(slot) => self.map_slot(slot)? };
            Ok(Some((ts, out)))
        }
    }

    /// The next decoded sample's time (seconds) and buffer; None at the end.
    unsafe fn sample(&mut self) -> Result<Option<(f64, IMFMediaBuffer)>, String> {
        loop {
            let (mut flags, mut ts) = (0u32, 0i64);
            let mut sample: Option<IMFSample> = None;
            self.reader.ReadSample(VIDEO, 0, None, Some(&mut flags), Some(&mut ts), Some(&mut sample))
                .map_err(|e| format!("Windows could not decode this video ({})", e.message()))?;
            if flags & (MF_SOURCE_READERF_ENDOFSTREAM.0 as u32) != 0 { return Ok(None); }
            if flags & (MF_SOURCE_READERF_ERROR.0 as u32) != 0 { return Err("Windows could not decode this video.".into()); }
            if flags & (MF_SOURCE_READERF_CURRENTMEDIATYPECHANGED.0 as u32) != 0 {
                let (w, h) = (self.width, self.height);
                self.read_type(None, None)?;
                if (self.width, self.height) != (w, h) { return Err("The video changes size part way.".into()); }
            }
            let Some(sample) = sample else { continue };
            return Ok(Some((ts as f64 / 1e7, sample.ConvertToContiguousBuffer().map_err(|e| e.to_string())?)));
        }
    }

    /// Starts copying a frame on the graphics chip into the next staging texture; its slot, or None when the buffer is
    /// not a texture (the decoder gave memory after all).
    unsafe fn queue_gpu(&mut self, buf: &IMFMediaBuffer) -> Result<Option<usize>, String> {
        let Some(rb) = self.readback.as_mut() else { return Ok(None) };
        let Ok(dx) = buf.cast::<IMFDXGIBuffer>() else { return Ok(None) };
        let mut raw: *mut core::ffi::c_void = std::ptr::null_mut();
        if dx.GetResource(&ID3D11Texture2D::IID, &mut raw).is_err() || raw.is_null() { return Ok(None); }
        let tex = ID3D11Texture2D::from_raw(raw);
        let sub = dx.GetSubresourceIndex().map_err(|e| e.to_string())?;
        let mut d = D3D11_TEXTURE2D_DESC::default();
        tex.GetDesc(&mut d);
        let slot = rb.slot;
        rb.slot = (rb.slot + 1) % DEPTH;
        let same = rb.ring[slot].as_ref().map_or(false, |(_, s)| s.Width == d.Width && s.Height == d.Height && s.Format == d.Format);
        if !same {
            let want = D3D11_TEXTURE2D_DESC {
                Width: d.Width, Height: d.Height, MipLevels: 1, ArraySize: 1, Format: d.Format,
                SampleDesc: windows::Win32::Graphics::Dxgi::Common::DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
                Usage: D3D11_USAGE_STAGING, BindFlags: 0, CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32, MiscFlags: 0,
            };
            let mut t = None;
            rb.gpu.device.CreateTexture2D(&want, None, Some(&mut t)).map_err(|e| e.to_string())?;
            rb.ring[slot] = Some((t.ok_or("no staging texture")?, want));
        }
        let (staging, _) = rb.ring[slot].as_ref().unwrap();
        rb.gpu.ctx.CopySubresourceRegion(staging, 0, 0, 0, 0, &tex, sub, None);
        Ok(Some(slot))
    }

    /// Waits for a staging texture's copy and copies the picture out of it.
    unsafe fn map_slot(&mut self, slot: usize) -> Result<Vec<u8>, String> {
        let rb = self.readback.as_ref().unwrap();
        let (staging, sd) = rb.ring[slot].clone().ok_or("no staging texture")?;
        let ctx = rb.gpu.ctx.clone();
        let mut m = D3D11_MAPPED_SUBRESOURCE::default();
        ctx.Map(&staging, 0, D3D11_MAP_READ, 0, Some(&mut m)).map_err(|e| e.to_string())?;
        let out = self.rows(m.pData as *const u8, m.RowPitch as isize, sd.Height as isize);
        ctx.Unmap(&staging, 0);
        Ok(out)
    }

    /// The visible part of a picture in memory: `pitch` bytes per row, the NV12 chroma after `plane_h` rows.
    unsafe fn rows(&self, base: *const u8, pitch: isize, plane_h: isize) -> Vec<u8> {
        let (w, h) = (self.width as usize, self.height as usize);
        let (cx, cy) = (self.crop_x as isize, self.crop_y as isize);
        match self.layout {
            Layout::Bgra => {
                let mut out = vec![0u8; w * h * 4];
                for y in 0..h {
                    let src = base.offset(pitch * (cy + y as isize) + cx * 4);
                    std::ptr::copy_nonoverlapping(src, out.as_mut_ptr().add(y * w * 4), w * 4);
                }
                out
            }
            Layout::Nv12 => {
                let (cw, ch) = ((w + 1) / 2, (h + 1) / 2);
                let mut out = vec![0u8; w * h + cw * ch * 2];
                for y in 0..h {
                    let src = base.offset(pitch * (cy + y as isize) + cx);
                    std::ptr::copy_nonoverlapping(src, out.as_mut_ptr().add(y * w), w);
                }
                let uv = base.offset(pitch * plane_h);
                for y in 0..ch {
                    let src = uv.offset(pitch * (cy / 2 + y as isize) + cx);
                    std::ptr::copy_nonoverlapping(src, out.as_mut_ptr().add(w * h + y * cw * 2), cw * 2);
                }
                out
            }
        }
    }

    /// Copies the visible part out of the decoder's buffer: NV12 as Y (w x h) then UV ((w+1)/2 pairs x (h+1)/2 rows).
    unsafe fn copy(&self, buf: &IMFMediaBuffer) -> Result<Vec<u8>, String> {
        // a decoder's texture can be taller than the picture (1088 rows for 1080): the chroma starts after all its rows
        let mut plane_h = self.buf_h as isize;
        if let Ok(dx) = buf.cast::<IMFDXGIBuffer>() {
            let mut tex: *mut core::ffi::c_void = std::ptr::null_mut();
            if dx.GetResource(&ID3D11Texture2D::IID, &mut tex).is_ok() && !tex.is_null() {
                let tex = ID3D11Texture2D::from_raw(tex);
                let mut d = D3D11_TEXTURE2D_DESC::default();
                tex.GetDesc(&mut d);
                if d.Height as isize >= self.crop_y as isize + self.height as isize { plane_h = d.Height as isize; }
            }
        }
        let (mut base, mut pitch, mut locked2d) = (std::ptr::null_mut::<u8>(), 0isize, None);
        if let Ok(b2) = buf.cast::<IMF2DBuffer>() {
            let mut p32 = 0i32;
            if b2.Lock2D(&mut base, &mut p32).is_ok() { pitch = p32 as isize; locked2d = Some(b2); }
        }
        if locked2d.is_none() {
            let mut len = 0u32;
            buf.Lock(&mut base, None, Some(&mut len)).map_err(|e| e.to_string())?;
            let step = self.stride.unsigned_abs() as usize;
            let rows = if self.layout == Layout::Nv12 { self.buf_h as usize * 3 / 2 } else { self.buf_h as usize };
            if (len as usize) < step * rows { let _ = buf.Unlock(); return Err("A frame came back short.".into()); }
            pitch = step as isize;
            // a negative stride is a bottom-up picture: its first row is the last in memory
            if self.stride < 0 && self.layout == Layout::Bgra {
                base = base.offset(pitch * (self.buf_h as isize - 1));
                pitch = -pitch;
            }
        }
        let out = self.rows(base, pitch, plane_h);
        match locked2d { Some(b2) => { let _ = b2.Unlock2D(); } None => { let _ = buf.Unlock(); } }
        Ok(out)
    }
}

// DXT1 / BC1 encoder. Each 4x4 block gets the two colours whose line best fits its pixels: the principal axis of the
// block's colours (the direction they spread in), then least-squares refinement of both ends for the chosen indices,
// keeping whichever try has the smallest error (the old bounding-box fit is one of the tries, so a block is never
// worse than before). Blocks of one colour use the two 5/6-bit values whose mix lands closest to it, which removes
// most of the banding in smooth gradients. Always 4-colour mode (c0 > c1): the loops are uploaded as RGB DXT1.
// A block is kept as three arrays of 16 (red, green, blue) so the per-pixel loops run four pixels at a time (SSE2).

use crate::scale::Planes;
use std::sync::OnceLock;

type Px = [f32; 3];

#[derive(Clone, Copy)]
pub struct Block { r: [f32; 16], g: [f32; 16], b: [f32; 16] }

#[inline]
fn expand(c: u16) -> Px {
    let r = (c >> 11) as u32;
    let g = ((c >> 5) & 63) as u32;
    let b = (c & 31) as u32;
    [((r << 3) | (r >> 2)) as f32, ((g << 2) | (g >> 4)) as f32, ((b << 3) | (b >> 2)) as f32]
}

#[inline]
fn quant(c: Px) -> u16 {
    let q = |v: f32, m: f32| ((v.clamp(0.0, 255.0) * m / 255.0) + 0.5) as u16;
    (q(c[0], 31.0) << 11) | (q(c[1], 63.0) << 5) | q(c[2], 31.0)
}

#[inline]
fn palette(c0: u16, c1: u16) -> [Px; 4] {
    let (a, b) = (expand(c0), expand(c1));
    let mix = |x: f32, y: f32| (2.0 * x + y) / 3.0;
    [a, b, [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])], [mix(b[0], a[0]), mix(b[1], a[1]), mix(b[2], a[2])]]
}

/// The best indices for the endpoints (in 4-colour order) and the block's error. The four colours lie on one line
/// (c1, the 1/3 mix, the 2/3 mix, c0), so a pixel's nearest one follows from where it falls along that line.
fn indices(px: &Block, c0: u16, c1: u16) -> (u32, f32) {
    let pal = palette(c0, c1);
    let (p1, dir) = (pal[1], [pal[0][0] - pal[1][0], pal[0][1] - pal[1][1], pal[0][2] - pal[1][2]]);
    let len2 = dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2];
    if c0 == c1 || len2 == 0.0 {
        let mut err = 0f32;
        for j in 0..16 {
            let (dr, dg, db) = (px.r[j] - p1[0], px.g[j] - p1[1], px.b[j] - p1[2]);
            err += dr * dr + dg * dg + db * db;
        }
        return (0, err);
    }
    let inv = 3.0 / len2;
    let third = [dir[0] / 3.0, dir[1] / 3.0, dir[2] / 3.0];
    let mut steps = [0i32; 16];
    let mut errs = [0f32; 16];
    for j in 0..16 {
        // position along the line in thirds: 0 = c1, 1 = the 1/3 mix (index 3), 2 = the 2/3 mix (index 2), 3 = c0
        let (dr, dg, db) = (px.r[j] - p1[0], px.g[j] - p1[1], px.b[j] - p1[2]);
        let t = (dr * dir[0] + dg * dir[1] + db * dir[2]) * inv;
        let st = (t + 0.5).max(0.0).min(3.0) as i32;
        steps[j] = st;
        let sf = st as f32;
        let (er, eg, eb) = (dr - third[0] * sf, dg - third[1] * sf, db - third[2] * sf);
        errs[j] = er * er + eg * eg + eb * eb;
    }
    let mut bits = 0u32;
    // steps 0..3 are the indices 1, 3, 2, 0 (two bits each in 0x2D)
    for (j, &st) in steps.iter().enumerate() { bits |= ((0x2Du32 >> (st * 2)) & 3) << (j * 2); }
    let err = errs.iter().sum();
    (bits, err)
}

struct Try { c0: u16, c1: u16, bits: u32, err: f32 }

fn attempt(px: &Block, a: u16, b: u16) -> Try {
    let (c0, c1) = if a >= b { (a, b) } else { (b, a) };
    let (bits, err) = indices(px, c0, c1);
    Try { c0, c1, bits, err }
}

/// Least-squares ends for the given indices.
fn refine(px: &Block, t: &Try) -> Option<Try> {
    if t.c0 == t.c1 { return None; }
    const ALPHA: [f32; 4] = [1.0, 0.0, 2.0 / 3.0, 1.0 / 3.0];
    let mut a = [0f32; 16];
    for (j, v) in a.iter_mut().enumerate() { *v = ALPHA[((t.bits >> (j * 2)) & 3) as usize]; }
    let (mut aa, mut ab, mut bb) = (0f32, 0f32, 0f32);
    let (mut ax, mut bx) = ([0f32; 3], [0f32; 3]);
    for j in 0..16 {
        let (x, y) = (a[j], 1.0 - a[j]);
        aa += x * x; ab += x * y; bb += y * y;
        ax[0] += x * px.r[j]; ax[1] += x * px.g[j]; ax[2] += x * px.b[j];
        bx[0] += y * px.r[j]; bx[1] += y * px.g[j]; bx[2] += y * px.b[j];
    }
    let det = aa * bb - ab * ab;
    if det.abs() < 1e-6 { return None; }
    let mut e0 = [0f32; 3];
    let mut e1 = [0f32; 3];
    for c in 0..3 {
        e0[c] = (bb * ax[c] - ab * bx[c]) / det;
        e1[c] = (aa * bx[c] - ab * ax[c]) / det;
    }
    Some(attempt(px, quant(e0), quant(e1)))
}

fn polish(px: &Block, mut best: Try, rounds: usize) -> Try {
    for _ in 0..rounds {
        match refine(px, &best) {
            Some(t) if t.err < best.err => best = t,
            _ => break,
        }
    }
    best
}

/// For one 8-bit value: the 5-bit (or 6-bit) pair whose 2:1 mix is nearest.
fn single_table(bits: u32) -> [(u8, u8); 256] {
    let levels = 1u32 << bits;
    let ex = |v: u32| if bits == 5 { (v << 3) | (v >> 2) } else { (v << 2) | (v >> 4) } as f32;
    let mut t = [(0u8, 0u8); 256];
    for (v, slot) in t.iter_mut().enumerate() {
        let mut bd = f32::MAX;
        for a in 0..levels {
            for b in 0..levels {
                let d = ((2.0 * ex(a) + ex(b)) / 3.0 - v as f32).abs();
                if d < bd { bd = d; *slot = (a as u8, b as u8); }
            }
        }
    }
    t
}

fn tables() -> &'static ([(u8, u8); 256], [(u8, u8); 256]) {
    static T: OnceLock<([(u8, u8); 256], [(u8, u8); 256])> = OnceLock::new();
    T.get_or_init(|| (single_table(5), single_table(6)))
}

fn solid(px: &Block) -> Try {
    let (t5, t6) = tables();
    let (r, g, b) = (px.r[0] as usize, px.g[0] as usize, px.b[0] as usize);
    let a = ((t5[r].0 as u16) << 11) | ((t6[g].0 as u16) << 5) | t5[b].0 as u16;
    let z = ((t5[r].1 as u16) << 11) | ((t6[g].1 as u16) << 5) | t5[b].1 as u16;
    let mixed = attempt(px, a, z);
    // the plain nearest colour can be as good (or the mix may need c0 == c1)
    let c = quant([px.r[0], px.g[0], px.b[0]]);
    let plain = attempt(px, c, c);
    if plain.err <= mixed.err { plain } else { mixed }
}

fn bounds(v: &[f32; 16]) -> (f32, f32) {
    v.iter().fold((255f32, 0f32), |(lo, hi), &x| (lo.min(x), hi.max(x)))
}

fn bounding_box(px: &Block) -> Try {
    let (r, g, b) = (bounds(&px.r), bounds(&px.g), bounds(&px.b));
    let inset = |(lo, hi): (f32, f32)| { let i = ((hi - lo) / 16.0).floor(); (lo + i, hi - i) };
    let (r, g, b) = (inset(r), inset(g), inset(b));
    attempt(px, quant([r.1, g.1, b.1]), quant([r.0, g.0, b.0]))
}

fn principal(px: &Block) -> Option<Try> {
    let mean = |v: &[f32; 16]| v.iter().sum::<f32>() / 16.0;
    let m = [mean(&px.r), mean(&px.g), mean(&px.b)];
    let mut cov = [0f32; 6]; // rr rg rb gg gb bb
    for j in 0..16 {
        let (r, g, b) = (px.r[j] - m[0], px.g[j] - m[1], px.b[j] - m[2]);
        cov[0] += r * r; cov[1] += r * g; cov[2] += r * b;
        cov[3] += g * g; cov[4] += g * b; cov[5] += b * b;
    }
    let mut v = [cov[0] + cov[1] + cov[2], cov[1] + cov[3] + cov[4], cov[2] + cov[4] + cov[5]];
    for _ in 0..6 {
        let n = [
            cov[0] * v[0] + cov[1] * v[1] + cov[2] * v[2],
            cov[1] * v[0] + cov[3] * v[1] + cov[4] * v[2],
            cov[2] * v[0] + cov[4] * v[1] + cov[5] * v[2],
        ];
        let len = (n[0] * n[0] + n[1] * n[1] + n[2] * n[2]).sqrt();
        if len < 1e-8 { break; }
        v = [n[0] / len, n[1] / len, n[2] / len];
    }
    let len = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
    if !(len > 1e-6) { return None; }
    let v = [v[0] / len, v[1] / len, v[2] / len];
    let (mut lo, mut hi) = (f32::MAX, f32::MIN);
    for j in 0..16 {
        let t = (px.r[j] - m[0]) * v[0] + (px.g[j] - m[1]) * v[1] + (px.b[j] - m[2]) * v[2];
        lo = lo.min(t); hi = hi.max(t);
    }
    let at = |t: f32| [m[0] + v[0] * t, m[1] + v[1] * t, m[2] + v[2] * t];
    Some(attempt(px, quant(at(hi)), quant(at(lo))))
}

#[inline]
fn pack(t: &Try) -> [u8; 8] {
    let mut o = [0u8; 8];
    o[0..2].copy_from_slice(&t.c0.to_le_bytes());
    o[2..4].copy_from_slice(&t.c1.to_le_bytes());
    o[4..8].copy_from_slice(&t.bits.to_le_bytes());
    o
}

pub fn encode_block(px: &Block) -> [u8; 8] {
    let same = |v: &[f32; 16]| v.iter().all(|&x| x == v[0]);
    if same(&px.r) && same(&px.g) && same(&px.b) { return pack(&solid(px)); }
    let best = match principal(px) { Some(t) => polish(px, t, 3), None => polish(px, bounding_box(px), 1) };
    pack(&best)
}

fn block_at(px: &Planes, w: usize, bx: usize, by: usize) -> Block {
    let mut b = Block { r: [0.0; 16], g: [0.0; 16], b: [0.0; 16] };
    for row in 0..4 {
        let p = ((by << 2) + row) * w + (bx << 2);
        b.r[row * 4..row * 4 + 4].copy_from_slice(&px.r[p..p + 4]);
        b.g[row * 4..row * 4 + 4].copy_from_slice(&px.g[p..p + 4]);
        b.b[row * 4..row * 4 + 4].copy_from_slice(&px.b[p..p + 4]);
    }
    b
}

/// A whole picture (w and h multiples of 4) as DXT1, block rows top to bottom.
pub fn encode(rgb: &Planes, w: usize, h: usize) -> Vec<u8> {
    let (bw, bh) = (w / 4, h / 4);
    let mut out = Vec::with_capacity(bw * bh * 8);
    for by in 0..bh {
        for bx in 0..bw { out.extend_from_slice(&encode_block(&block_at(rgb, w, bx, by))); }
    }
    out
}

/// The converter before 2.0.14 (bounding box only), for `vpcodec bench`.
pub fn encode_old(rgb: &Planes, w: usize, h: usize) -> Vec<u8> {
    let (bw, bh) = (w / 4, h / 4);
    let mut out = Vec::with_capacity(bw * bh * 8);
    for by in 0..bh {
        for bx in 0..bw {
            let px = block_at(rgb, w, bx, by);
            let (mut mn, mut mx) = ([0i32; 3], [0i32; 3]);
            for (c, v) in [&px.r, &px.g, &px.b].into_iter().enumerate() {
                let (lo, hi) = bounds(v);
                let i = (hi as i32 - lo as i32) >> 4;
                mn[c] = lo as i32 + i; mx[c] = hi as i32 - i;
            }
            let mut c0 = (((mx[0] >> 3) << 11) | ((mx[1] >> 2) << 5) | (mx[2] >> 3)) as u16;
            let mut c1 = (((mn[0] >> 3) << 11) | ((mn[1] >> 2) << 5) | (mn[2] >> 3)) as u16;
            if c0 < c1 { std::mem::swap(&mut c0, &mut c1); }
            let (bits, _) = indices(&px, c0, c1);
            out.extend_from_slice(&pack(&Try { c0, c1, bits, err: 0.0 }));
        }
    }
    out
}

/// DXT1 back to RGB (w x h), for `vpcodec bench`.
pub fn decode(dxt: &[u8], w: usize, h: usize) -> Vec<u8> {
    let mut out = vec![0u8; w * h * 3];
    let bw = w / 4;
    for (i, b) in dxt.chunks_exact(8).enumerate() {
        let (bx, by) = (i % bw, i / bw);
        let c0 = u16::from_le_bytes([b[0], b[1]]);
        let c1 = u16::from_le_bytes([b[2], b[3]]);
        let bits = u32::from_le_bytes([b[4], b[5], b[6], b[7]]);
        let pal = if c0 > c1 { palette(c0, c1) } else {
            let (a, z) = (expand(c0), expand(c1));
            [a, z, [(a[0] + z[0]) / 2.0, (a[1] + z[1]) / 2.0, (a[2] + z[2]) / 2.0], [0.0; 3]]
        };
        for j in 0..16 {
            let c = pal[((bits >> (j * 2)) & 3) as usize];
            let p = (((by << 2) + (j >> 2)) * w + (bx << 2) + (j & 3)) * 3;
            for k in 0..3 { out[p + k] = (c[k] + 0.5) as u8; }
        }
    }
    out
}

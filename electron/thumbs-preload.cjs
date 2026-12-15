// The thumbnail helper (electron/thumbs.cjs): a hidden window whose own process makes the file manager's thumbnails, so
// the time it takes never holds up the app or Project Output. It answers "vp:thumb-job" with "vp:thumb-done".
const { ipcRenderer, nativeImage } = require("electron");
const fs = require("node:fs");
const zlib = require("node:zlib");

const VPC_MAGIC = 0x31435056, VPC_HDR = 36, VPC_DXT1 = 0x31545844;

function readAt(fd, pos, len) {
  const buf = Buffer.alloc(len);
  let got = 0;
  while (got < len) {
    const n = fs.readSync(fd, buf, got, len - got, pos + got);
    if (!n) break;
    got += n;
  }
  if (got < len) throw new Error("short file");
  return buf;
}

// A .vpc loop (vPresenter's own format: DXT1 frames, each maybe deflated): the frame a quarter of the way in (the first one
// is often a fade from black), decoded only at the thumbnail's size (2 × 2 samples per pixel).
function vpcThumb(file, size) {
  const fd = fs.openSync(file, "r");
  try {
    const head = readAt(fd, 0, VPC_HDR);
    if (head.readUInt32LE(0) !== VPC_MAGIC || head.readUInt32LE(24) !== VPC_DXT1) throw new Error("not a .vpc");
    const w = head.readUInt32LE(8), h = head.readUInt32LE(12), fps = head.readFloatLE(16), n = head.readUInt32LE(20), deflated = head.readUInt32LE(28) & 1;
    if (!w || !h || w % 4 || h % 4 || w > 16384 || h > 16384 || !n || n > 1e6) throw new Error("bad .vpc size");
    const lens = readAt(fd, VPC_HDR, n * 4), pick = Math.floor(n / 4);
    let off = VPC_HDR + n * 4;
    for (let i = 0; i < pick; i++) off += lens.readUInt32LE(i * 4);
    let frame = readAt(fd, off, lens.readUInt32LE(pick * 4));
    if (deflated) frame = zlib.inflateRawSync(frame);
    if (frame.length < w * h / 2) throw new Error("short frame");
    const k = Math.min(1, size / Math.max(w, h)), tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
    const out = Buffer.alloc(tw * th * 4), bw = w >> 2;
    const texel = (x, y, rgb) => { // one DXT1 texel
      const b = ((y >> 2) * bw + (x >> 2)) * 8, c0 = frame.readUInt16LE(b), c1 = frame.readUInt16LE(b + 2);
      const sel = (frame[b + 4 + (y & 3)] >> ((x & 3) * 2)) & 3;
      const r0 = (c0 >> 11) * 255 / 31, g0 = ((c0 >> 5) & 63) * 255 / 63, b0 = (c0 & 31) * 255 / 31;
      const r1 = (c1 >> 11) * 255 / 31, g1 = ((c1 >> 5) & 63) * 255 / 63, b1 = (c1 & 31) * 255 / 31;
      let f0, f1;
      if (sel === 0) { f0 = 1; f1 = 0; } else if (sel === 1) { f0 = 0; f1 = 1; }
      else if (c0 > c1) { f0 = sel === 2 ? 2 / 3 : 1 / 3; f1 = 1 - f0; }
      else if (sel === 2) { f0 = f1 = .5; } else { f0 = f1 = 0; }
      rgb[0] += r0 * f0 + r1 * f1; rgb[1] += g0 * f0 + g1 * f1; rgb[2] += b0 * f0 + b1 * f1;
    };
    const rgb = [0, 0, 0];
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      rgb[0] = rgb[1] = rgb[2] = 0;
      const sx = (x + .25) * w / tw, sy = (y + .25) * h / th, dx = .5 * w / tw, dy = .5 * h / th;
      for (const [ox, oy] of [[0, 0], [dx, 0], [0, dy], [dx, dy]]) texel(Math.min(w - 1, sx + ox | 0), Math.min(h - 1, sy + oy | 0), rgb);
      const o = (y * tw + x) * 4; // BGRA
      out[o] = rgb[2] / 4; out[o + 1] = rgb[1] / 4; out[o + 2] = rgb[0] / 4; out[o + 3] = 255;
    }
    const img = nativeImage.createFromBitmap(out, { width: tw, height: th });
    return { data: img.toJPEG(82), w: tw, h: th, info: { w, h, fps: Math.round(fps * 100) / 100, frames: n } };
  } finally { fs.closeSync(fd); }
}

ipcRenderer.on("vp:thumb-job", async (event, id, file, size) => {
  let result = null;
  try {
    size = Math.max(16, Math.min(512, size | 0));
    if (/\.vpc$/i.test(file)) result = vpcThumb(file, size);
    else {
      const img = await nativeImage.createThumbnailFromPath(file, { width: size, height: size });
      if (!img.isEmpty()) { const s = img.getSize(); result = { data: img.toJPEG(82), w: s.width, h: s.height }; }
    }
  } catch { result = null; }
  ipcRenderer.send("vp:thumb-done", id, result);
});

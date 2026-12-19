// Reads the bars of the flash clips (vPresenter\EFFECTS\FLASH) into flash.json: for each clip the bar edges (pixels of
// 1920) and, per frame, one digit 0-8 per bar (its brightness in eighths). The bars are full-height, so one row is read.
// flash1 = Flash (flash2 is the same clip, flash3 its first 2.25 s), flash4 / 5 / 6 = Fade Flash Fast / Medium / Slow.
// node flash.mjs <FLASH folder> [ffmpeg]
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), dir = process.argv[2], ff = process.argv[3] || "ffmpeg", W = 1920, out = {};
if (!dir) throw new Error("usage: node flash.mjs <FLASH folder> [ffmpeg]");
for (const n of [1, 4, 5, 6]) {
  const row = execFileSync(ff, ["-v", "error", "-i", path.join(dir, `flash${n}_00000000.mov`), "-vf", "format=gray,crop=1920:1:0:540", "-fps_mode", "passthrough", "-f", "rawvideo", "-"], { maxBuffer: 1 << 28 });
  const F = row.length / W, frames = [];
  for (let f = 0; f < F; f++) { const r = row.subarray(f * W, (f + 1) * W); let runs = [], s = 0;
    for (let x = 1; x <= W; x++) if (x === W || Math.abs(r[x] - r[s]) > 6) { runs.push([s, x, r[s + ((x - s) >> 1)]]); s = x; }
    frames.push(runs.filter(q => q[1] - q[0] > 2)); }
  // edges a pixel or two apart (anti-aliasing) are one edge
  let all = [...new Set(frames.flat().flatMap(q => [q[0], q[1]]))].sort((a, b) => a - b); const cl = [];
  for (const e of all) { const c = cl[cl.length - 1]; if (c && e - c[c.length - 1] <= 4) c.push(e); else cl.push([e]); }
  const E = cl.map(c => c.includes(0) ? 0 : c.includes(W) ? W : Math.round(c.reduce((a, b) => a + b, 0) / c.length));
  const snap = x => E.reduce((b, e) => Math.abs(e - x) < Math.abs(b - x) ? e : b, E[0]);
  out[n] = { E, f: frames.map(fr => { const lv = new Array(E.length - 1).fill(0); for (const [a, b, v] of fr) for (let i = E.indexOf(snap(a)); i < E.indexOf(snap(b)); i++) lv[i] = Math.round(v / 253 * 8); return lv.join(""); }) };
  console.log("flash" + n, F, "frames,", E.length - 1, "bars");
}
fs.writeFileSync(path.join(here, "flash.json"), JSON.stringify(out));

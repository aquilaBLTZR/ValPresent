// Writes the Flash video effects as VJ loops (assets/visuals/<type>-<speed>.mp4): the bars of flash.json drawn in grey on
// black (grey k/8 for a bar at k eighths), 1920 x 1080, 24 fps (Medium / Slow repeat each frame 2 / 4 times), H.264.
// A layer set to Screen shows them exactly as the effect over the outputs (white at k/8 over the picture).
// node fx-videos.mjs [ffmpeg]
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), ff = process.argv[2] || "ffmpeg", W = 1920;
const F = JSON.parse(fs.readFileSync(path.join(here, "flash.json"), "utf8")), PAT = { hard: F[1], fade1: F[4], fade2: F[5], fade3: F[6] };
const FX = [["flash-fast", "hard", 1], ["flash-medium", "hard", 2], ["flash-slow", "hard", 4], ["fade-fast", "fade1", 1], ["fade-medium", "fade2", 1], ["fade-slow", "fade3", 1]];
const out = path.join(here, "..", "..", "assets", "visuals"); fs.mkdirSync(out, { recursive: true });
for (const [name, pat, rep] of FX) {
  const P = PAT[pat], rows = [];
  for (const f of P.f) { const r = Buffer.alloc(W); for (let i = 0; i < f.length; i++) r.fill(Math.round(+f[i] * 255 / 8), P.E[i], P.E[i + 1]); for (let k = 0; k < rep; k++) rows.push(r); }
  const file = path.join(out, name + ".mp4");
  const r = spawnSync(ff, ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", W + "x1", "-r", "24", "-i", "-", "-vf", "scale=1920:1080:flags=neighbor,format=yuv420p",
    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-g", "24", "-an", "-movflags", "+faststart", file], { input: Buffer.concat(rows), maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(name + ": " + r.stderr);
  console.log(name, rows.length + " frames", (rows.length / 24).toFixed(2) + " s", fs.statSync(file).size + " bytes");
}

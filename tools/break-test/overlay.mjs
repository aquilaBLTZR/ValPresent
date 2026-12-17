// Loads the lyrics overlay the way OBS / vMix do: in a separate Chromium (Microsoft Edge, headless, so nothing opens
// on screen) with its own throw-away profile, from the address the app serves (http://127.0.0.1:<port>/overlay).
// The page is a different origin from the app, so it shares no storage or BroadcastChannel with it, as in OBS.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { DIR, connect, isOverlay, sleep, targets } from './bt.mjs';

export const OVERLAY_PORT = Number(process.env.OVERLAY_PORT || 7391);
export const overlayUrl = (port = OVERLAY_PORT) => `http://127.0.0.1:${port}/overlay`;
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));

// One headless browser per test batch. Width x height: the browser source size set in OBS / vMix.
export async function startBrowser({ cdpPort = 9341, profile = path.join(DIR, '.overlay-browser'), width = 1920, height = 1080, fresh = true } = {}) {
  if (!EDGE) throw new Error('Microsoft Edge not found (needed to load the overlay like OBS does)');
  if (fresh) fs.rmSync(profile, { recursive: true, force: true });
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-sync', '--disable-extensions', '--mute-audio', '--hide-scrollbars', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await targets(cdpPort); break; } catch { await sleep(250); } }
  // Edge's first process can hand over to another one, which taskkill of the first pid misses (its pages then stay
  // connected to the app): also end the headless browser that owns this DevTools port.
  const stop = () => {
    try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
    try {
      execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -match 'headless' -and $_.CommandLine -match '--remote-debugging-port=${cdpPort}( |$)' } | ForEach-Object { taskkill /PID $_.ProcessId /T /F | Out-Null }`], { stdio: 'ignore' });
    } catch {}
  };
  // Opens the overlay in a new tab with a transparent page background, as OBS renders a browser source.
  async function open(url = overlayUrl()) {
    await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURI(url)}`, { method: 'PUT' });
    const c = await connect(u => u === url || isOverlay(u) && u.startsWith(url.replace(/\/overlay$/, '')), cdpPort);
    await c.call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    await c.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    return c;
  }
  // The same in its own window: a second tab in one window is a hidden page, where the browser pauses animations
  // (each OBS / vMix browser source is its own visible page). Used when Lyrics Output and Subtitle Output run together.
  async function openWindow(url) {
    const first = (await targets(cdpPort)).find(t => t.type === 'page');
    const b = await connect(u => u === first.url, cdpPort);
    await b.call('Target.createTarget', { url, newWindow: true });
    b.close();
    const c = await connect(u => u === url, cdpPort);
    await c.call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    await c.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    return c;
  }
  return { proc, open, openWindow, stop, cdpPort, profile };
}

// Alpha of the overlay picture: a PNG screenshot with a transparent background, decoded here (no image library).
// Returns {w, h, at(x,y) -> [r,g,b,a], count(fn)} .
export async function alphaShot(c) {
  const r = await c.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  return decodePng(Buffer.from(r.result.data, 'base64'));
}

import zlib from 'zlib';
export function decodePng(buf) {
  let pos = 8, w = 0, h = 0, depth = 0, type = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), name = buf.toString('ascii', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (name === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; }
    else if (name === 'IDAT') idat.push(data);
    else if (name === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || (type !== 6 && type !== 2)) throw new Error(`PNG type ${type}/${depth} not handled`);
  const bpp = type === 6 ? 4 : 3, stride = w * bpp, raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = px.subarray(y * stride, (y + 1) * stride), prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[x - bpp] : 0, b = prev ? prev[x] : 0, c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[x] = v & 255;
    }
  }
  const at = (x, y) => { const i = y * stride + x * bpp; return [px[i], px[i + 1], px[i + 2], bpp === 4 ? px[i + 3] : 255]; };
  const count = fn => { let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fn(...at(x, y), x, y)) n++; return n; };
  return { w, h, at, count };
}

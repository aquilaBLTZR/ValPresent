// File manager thumbnails (2.0): pictures and videos show what is in them, as in Explorer. Windows makes them (its own
// thumbnail cache, the same pictures Explorer shows: .mp4, .mov, .png, .jpg, ...); .vpc loops are decoded here (DXT1).
// Making a thumbnail can take most of a second and blocks the thread that does it, so it never runs in the app's main
// process (which also feeds OBS / vMix and the phones) or in the main window's process (which also draws Project
// Output): a hidden helper window with its own process does it (electron/thumbs-preload.cjs). It starts when the first
// thumbnail is asked for and closes after a minute without work; one that hangs or crashes is replaced.
const { BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");

const IDLE_MS = 60000; // the helper closes after this long without work
const JOB_MS = 10000; // a thumbnail that takes longer than this: the helper is replaced and the file gets its icon
const CACHE = 600; // thumbnails kept (about 5–15 KB each)

function createThumbs() {
  let win = null, ready = null, idleT = 0, seq = 0;
  const waiting = new Map(); // job id -> { resolve, timer }
  const queue = []; // { key, file, size, mtime, resolvers }
  const byKey = new Map(); // key -> queued or running job (requests for the same file share it)
  const cache = new Map(); // key -> result (Map order = least recently used first)
  let busy = 0;

  function helper() {
    if (win && !win.isDestroyed()) return ready;
    win = new BrowserWindow({
      show: false, skipTaskbar: true, focusable: false, width: 64, height: 64,
      webPreferences: {
        preload: path.join(__dirname, "thumbs-preload.cjs"),
        sandbox: false, // Windows' thumbnails and reading .vpc files need the file system
        contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false
      }
    });
    const w = win;
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    w.webContents.on("will-navigate", event => event.preventDefault());
    w.webContents.on("render-process-gone", () => drop(w));
    w.on("closed", () => drop(w));
    ready = w.loadURL("about:blank").then(() => w, () => w);
    return ready;
  }
  function drop(w) {
    if (win === w) { win = null; ready = null; }
    try { if (!w.isDestroyed()) w.destroy(); } catch {}
    for (const [id, job] of waiting) { clearTimeout(job.timer); waiting.delete(id); job.resolve(undefined); } // not the file's fault: asked again later
  }
  function idle() {
    clearTimeout(idleT);
    idleT = setTimeout(() => { if (!busy && !queue.length && win) drop(win); }, IDLE_MS);
  }

  ipcMain.on("vp:thumb-done", (event, id, result) => {
    if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
    const job = waiting.get(id);
    if (!job) return;
    clearTimeout(job.timer);
    waiting.delete(id);
    job.resolve(result && result.data ? result : null);
  });

  function run(file, size) {
    return helper().then(w => new Promise(resolve => {
      if (!w || w.isDestroyed()) return resolve(null);
      const id = ++seq;
      const timer = setTimeout(() => { waiting.delete(id); resolve(null); drop(w); }, JOB_MS); // a file that hangs Windows' thumbnailer
      waiting.set(id, { resolve, timer });
      w.webContents.send("vp:thumb-job", id, file, size);
    }));
  }

  // Two at a time: the helper does one while the next one's file is read.
  function pump() {
    while (busy < 2 && queue.length) {
      const job = queue.pop(); // the newest first: the items just scrolled to
      busy++;
      run(job.file, job.size).catch(() => null).then(result => {
        busy--;
        byKey.delete(job.key);
        if (result === undefined) { for (const r of job.resolvers) r(null); pump(); idle(); return; }
        const out = result ? { type: "image/jpeg", data: Buffer.from(result.data), w: result.w, h: result.h, info: result.info || null } : null;
        cache.set(job.key, out);
        while (cache.size > CACHE) cache.delete(cache.keys().next().value);
        for (const r of job.resolvers) r(out);
        pump();
        idle();
      });
    }
  }

  return {
    // file: full path; mtime: its last change (a new version gets a new thumbnail); size: the longest side in pixels
    get(file, mtime, size) {
      const key = file.toLowerCase() + "|" + mtime + "|" + size;
      if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return Promise.resolve(v); }
      return new Promise(resolve => {
        const job = byKey.get(key);
        if (job) { job.resolvers.push(resolve); return; }
        const next = { key, file, size, resolvers: [resolve] };
        byKey.set(key, next);
        queue.push(next);
        if (queue.length > 200) { const old = queue.shift(); byKey.delete(old.key); for (const r of old.resolvers) r(null); }
        pump();
      });
    },
    stop() { clearTimeout(idleT); queue.length = 0; byKey.clear(); if (win) drop(win); }
  };
}

module.exports = { createThumbs };

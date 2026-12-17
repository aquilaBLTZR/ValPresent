// VPCodec (2.0): the MP4 / MOV -> .vpc converter runs in its own window, which is its own process. A conversion
// therefore does not slow the main window or the output windows, and it keeps going when the converter is closed:
// CLOSE only hides the window. Each video is written while it converts, into a "vpcodecs" folder next to the video
// (like DaVinci Resolve's proxy files), first as "<name>.vpc.part", renamed to "<name>.vpc" when it is complete.
// If that folder cannot be written (a read-only drive, or a folder Windows Security's Controlled folder access guards:
// Desktop, Documents, Pictures, Videos, Music), the file goes to C:\Users\<name>\vPresenter\vpcodecs instead.
// The converter page is the one built into index.html (VPCODEC_SRC); the main window sends it when VPCodec opens.
const { BrowserWindow, ipcMain, shell, app } = require("electron");
const fs = require("node:fs");
const fsp = fs.promises;
const path = require("node:path");

function createCodec({ getMainWindow, icon, preload, fallbackDir }) {
  let win = null;
  let quitting = false;
  let seq = 0;
  const jobs = new Map(); // id -> { fh, part, out }
  const mainWin = () => { const w = getMainWindow(); return w && !w.isDestroyed() ? w : null; };
  const toMain = (channel, data) => { const w = mainWin(); if (w) w.webContents.send(channel, data); };
  const fromCodec = event => !!win && !win.isDestroyed() && event.sender === win.webContents;
  const isVpc = file => typeof file === "string" && /\.vpc$/i.test(file) && path.isAbsolute(file);

  function open(html) {
    if (win && !win.isDestroyed()) {
      if (!win.isVisible()) win.show();
      win.focus();
      return;
    }
    const main = mainWin();
    const b = main ? main.getBounds() : { x: 0, y: 0, width: 1280, height: 860 };
    const width = Math.max(720, Math.min(1040, b.width - 80));
    const height = Math.max(520, Math.min(820, b.height - 80));
    win = new BrowserWindow({
      parent: main || undefined,
      x: b.x + Math.round((b.width - width) / 2),
      y: b.y + Math.round((b.height - height) / 2),
      width, height, minWidth: 640, minHeight: 460,
      frame: false,
      show: false,
      icon,
      title: "VPCodec",
      backgroundColor: "#101216",
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload,
        // keep converting at full speed while the window is hidden
        backgroundThrottling: false
      }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", event => event.preventDefault());
    win.on("close", event => {
      if (quitting) return;
      event.preventDefault();
      win.hide();
    });
    win.on("closed", () => { win = null; });
    win.once("ready-to-show", () => win && win.show());
    win.loadURL("data:text/html;charset=utf-8;base64," + Buffer.from(String(html || ""), "utf8").toString("base64"));
  }

  // The .part file is opened here: a folder can pass an access check and still refuse the write (Controlled folder
  // access answers only when a file is written), so the spare folder is used whenever opening it next to the video fails.
  async function outFolder(src) {
    const name = path.basename(src, path.extname(src)) + ".vpc";
    const local = path.join(path.dirname(src), "vpcodecs");
    try {
      await fsp.mkdir(local, { recursive: true });
      const fh = await fsp.open(path.join(local, name + ".part"), "w");
      return { dir: local, fallback: false, fh };
    } catch {
      const dir = path.join(fallbackDir(), "vpcodecs");
      await fsp.mkdir(dir, { recursive: true });
      const fh = await fsp.open(path.join(dir, name + ".part"), "w");
      return { dir, fallback: true, fh };
    }
  }

  ipcMain.handle("vp:codec-begin", async (event, src) => {
    if (!fromCodec(event)) throw new Error("not allowed");
    src = String(src || "");
    if (!path.isAbsolute(src) || !(await fsp.stat(src)).isFile()) throw new Error("The video file was not found.");
    const { dir, fallback, fh } = await outFolder(src);
    const out = path.join(dir, path.basename(src, path.extname(src)) + ".vpc");
    const part = out + ".part";
    const id = ++seq;
    jobs.set(id, { fh, part, out });
    return { id, out, dir, fallback };
  });
  ipcMain.handle("vp:codec-write", async (event, id, data) => {
    const job = fromCodec(event) && jobs.get(id);
    if (!job) throw new Error("no such job");
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    await job.fh.write(buf, 0, buf.length, null);
    return true;
  });
  ipcMain.handle("vp:codec-finish", async (event, id, head) => {
    const job = fromCodec(event) && jobs.get(id);
    if (!job) throw new Error("no such job");
    jobs.delete(id);
    const buf = Buffer.from(head.buffer, head.byteOffset, head.byteLength);
    await job.fh.write(buf, 0, buf.length, 0); // the frame table at the start of the file
    await job.fh.close();
    await fsp.rename(job.part, job.out);
    const st = await fsp.stat(job.out);
    return { out: job.out, size: st.size };
  });
  async function abort(id) {
    const job = jobs.get(id);
    if (!job) return;
    jobs.delete(id);
    try { await job.fh.close(); } catch {}
    try { await fsp.unlink(job.part); } catch {}
  }
  ipcMain.handle("vp:codec-abort", (event, id) => fromCodec(event) ? abort(id) : null);
  ipcMain.handle("vp:codec-read", async (event, file) => {
    if (!fromCodec(event) || !isVpc(file)) throw new Error("not allowed");
    return fsp.readFile(file);
  });
  ipcMain.handle("vp:codec-show", (event, file) => { if (fromCodec(event) && isVpc(file)) shell.showItemInFolder(file); });
  ipcMain.handle("vp:codec-add", async (event, files) => {
    if (!fromCodec(event) || !Array.isArray(files)) return 0;
    const ok = [];
    for (const f of files.slice(0, 50)) {
      try { if (isVpc(f) && (await fsp.stat(f)).isFile()) ok.push(f); } catch {}
    }
    if (ok.length) toMain("vp:codec-add", ok);
    return ok.length;
  });
  ipcMain.on("vp:codec-status", (event, status) => { if (fromCodec(event)) toMain("vp:codec-status", status); });
  ipcMain.on("vp:codec-hide", event => { if (fromCodec(event)) win.hide(); });

  // Conversions still running when vPresenter closes: their unfinished files are removed.
  function stopAll() {
    quitting = true;
    for (const [id, job] of jobs) {
      jobs.delete(id);
      try { fs.closeSync(job.fh.fd); } catch {}
      try { fs.unlinkSync(job.part); } catch {}
    }
  }
  app.on("before-quit", () => { quitting = true; });

  return {
    open,
    window: () => win,
    busy: () => jobs.size,
    stopAll
  };
}

module.exports = { createCodec };

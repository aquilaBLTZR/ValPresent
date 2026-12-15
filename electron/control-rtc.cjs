// Wireless Control's live preview (2.0): Project Output, or the stage while it is closed, as WebRTC video to the phones
// (30 frames a second instead of the picture stream's 3). The capture and the encoding run in a hidden helper window with
// a process of its own (electron/control-rtc-preload.cjs), started for the first phone and closed a minute after the last.
// The phones send an offer through the control server (POST /<key>/rtc) and get the answer back; nothing goes through
// an outside server. A phone that cannot connect keeps the picture stream.
const { BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");

const IDLE_MS = 60000;

// getSource(webContents) -> { key, id (a capture id for that webContents, only when key is new), crop, maxWidth, maxHeight } or null
function createControlRtc({ getSource }) {
  let win = null, ready = null, viewers = 0, idleT = 0, pollT = 0, sentKey = "", seq = 0;
  const asks = new Map();

  function helper() {
    if (win && !win.isDestroyed()) return ready;
    win = new BrowserWindow({
      show: false, skipTaskbar: true, focusable: false, width: 64, height: 64,
      webPreferences: { preload: path.join(__dirname, "control-rtc-preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false }
    });
    const w = win;
    // every network the computer is on (the phones may not be on the one with the default route); real addresses, so a
    // phone on a network without multicast can reach it (main.cjs turns off the .local names)
    try { w.webContents.setWebRTCIPHandlingPolicy("default_public_and_private_interfaces"); } catch {}
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    w.webContents.on("will-navigate", event => event.preventDefault());
    w.webContents.on("render-process-gone", () => drop(w));
    w.on("closed", () => drop(w));
    sentKey = "";
    ready = w.loadFile(path.join(__dirname, "control-rtc.html")).then(() => w, () => w); // a local file: capture needs a secure page
    return ready;
  }
  function drop(w) {
    if (win === w) { win = null; ready = null; viewers = 0; sentKey = ""; clearInterval(pollT); pollT = 0; }
    try { if (!w.isDestroyed()) w.destroy(); } catch {}
    for (const [id, a] of asks) { clearTimeout(a.timer); asks.delete(id); a.resolve(null); }
  }
  function ask(channel, ...args) {
    return helper().then(w => new Promise(resolve => {
      if (!w || w.isDestroyed()) return resolve(null);
      const id = ++seq, timer = setTimeout(() => { asks.delete(id); resolve(null); }, 8000);
      asks.set(id, { resolve, timer });
      w.webContents.send(channel, id, ...args);
    }));
  }
  ipcMain.on("vp:rtc-answer", (event, id, value) => {
    if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
    const a = asks.get(id);
    if (!a) return;
    clearTimeout(a.timer); asks.delete(id); a.resolve(value);
  });
  ipcMain.on("vp:rtc-viewers", (event, n) => {
    if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
    viewers = Math.max(0, n | 0);
    clearTimeout(idleT);
    if (!viewers) idleT = setTimeout(() => { if (!viewers && win) drop(win); }, IDLE_MS);
  });

  // What to capture: checked whenever the main process learns of a change, and every 2 s while phones watch (a Screen
  // Output that went away, the main window minimized, ...). A new source gets a new capture; a new crop only the crop.
  function update() {
    if (!win || win.isDestroyed()) return;
    let src = null;
    try { src = getSource(win.webContents, sentKey); } catch { src = null; }
    if (!src) { win.webContents.send("vp:rtc-source", { key: sentKey, crop: "hold" }); return; }
    if (src.id) sentKey = src.key;
    win.webContents.send("vp:rtc-source", src);
  }

  return {
    // an offer from a phone -> the answer (SDP), or null
    async offer(key, sdp) {
      await helper();
      update();
      if (!pollT) pollT = setInterval(update, 2000);
      return ask("vp:rtc-offer", key, sdp);
    },
    close(key) { if (win && !win.isDestroyed()) win.webContents.send("vp:rtc-close", key); },
    closeAll() { if (win && !win.isDestroyed()) win.webContents.send("vp:rtc-close", "*"); },
    update,
    viewers: () => viewers,
    stats: () => win && !win.isDestroyed() ? ask("vp:rtc-stats") : Promise.resolve(null),
    stop() { clearTimeout(idleT); if (win) drop(win); }
  };
}

module.exports = { createControlRtc };

// vPresenter Pro: Feed Layers. Screens and windows to capture (desktopCapturer; the page then calls getDisplayMedia, which gets
// the source chosen here) and NDI (electron/ndi-worker.cjs, a process of its own).
const { ipcMain, desktopCapturer, session, utilityProcess, MessageChannelMain } = require("electron");
const path = require("node:path");
function createFeeds({ getMainWindow, isMainSender }) {
  let next = null, worker = null, seq = 0;
  const asks = new Map();
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    const want = next; next = null;
    const w = getMainWindow();
    if (!want || !w || request.frame !== w.webContents.mainFrame) return callback({});
    try {
      const list = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 0, height: 0 } });
      const video = list.find(s => s.id === want.id);
      if (!video) return callback({});
      callback(want.audio === "mute" ? { video, audio: "loopbackWithMute" } : want.audio ? { video, audio: "loopback" } : { video });
    } catch { callback({}); }
  });
  ipcMain.handle("feed:sources", async (event, thumbs) => {
    if (!isMainSender(event)) return [];
    const list = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: thumbs ? { width: 320, height: 180 } : { width: 0, height: 0 } });
    const own = new Set(require("electron").BrowserWindow.getAllWindows().map(w => w.getMediaSourceId()));
    return list.map(s => ({ id: s.id, name: s.name, display: s.display_id, own: own.has(s.id), thumb: thumbs && !s.thumbnail.isEmpty() ? s.thumbnail.toDataURL() : "" }));
  });
  // getDisplayMedia needs a click in the page; a feed that comes back by itself (start, a window reopened) has none, so
  // the page asks here and the capture is opened as if from one
  ipcMain.handle("feed:open", async (event, id, source, audio) => {
    if (!isMainSender(event) || !/^[a-z0-9_-]{1,40}$/i.test(String(id))) return false;
    next = { id: String(source), audio };
    return getMainWindow().webContents.executeJavaScript("window.vpFeeds.__grab(" + JSON.stringify(String(id)) + ")", true);
  });
  function ask(msg, ports) {
    if (!worker) {
      worker = utilityProcess.fork(path.join(__dirname, "ndi-worker.cjs"), [], { serviceName: "vPresenter Pro NDI" });
      worker.on("message", m => { const f = asks.get(m.ask); asks.delete(m.ask); if (f) f(m); });
      worker.on("exit", () => { worker = null; for (const f of asks.values()) f({ ok: false, error: "NDI stopped" }); asks.clear(); });
    }
    const id = ++seq;
    return new Promise(resolve => {
      const t = setTimeout(() => { asks.delete(id); resolve({ ok: false, error: "NDI did not answer" }); }, 8000);
      asks.set(id, m => { clearTimeout(t); resolve(m); });
      worker.postMessage({ ...msg, ask: id }, ports || []);
    });
  }
  ipcMain.handle("ndi:list", (event, ips) => isMainSender(event) ? ask({ op: "list", ips: String(ips || "") }) : { ok: false });
  ipcMain.handle("ndi:start", async (event, id, cfg) => {
    if (!isMainSender(event)) return { ok: false };
    const { port1, port2 } = new MessageChannelMain();
    const r = await ask({ op: "start", id: String(id), cfg: { source: String(cfg.source || ""), low: cfg.low === true, fps: Number(cfg.fps) || 0, ips: String(cfg.ips || "") } }, [port1]);
    if (r.ok) event.sender.postMessage("ndi:port", String(id), [port2]);
    return r;
  });
  ipcMain.handle("ndi:stop", (event, id) => isMainSender(event) && worker ? ask({ op: "stop", id: String(id) }) : { ok: true });
  return { stop() { if (worker) worker.kill(); } };
}
module.exports = { createFeeds };

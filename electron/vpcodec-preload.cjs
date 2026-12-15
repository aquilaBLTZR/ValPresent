// Bridge for the VPCodec window (2.0, see vpcodec.cjs): the path of a dropped or chosen video, writing the converted
// file in pieces, and sending finished files to the main window's VJ loops.
const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("vpCodecHost", {
  pathFor: file => { try { return webUtils.getPathForFile(file) || ""; } catch { return ""; } },
  begin: src => ipcRenderer.invoke("vp:codec-begin", String(src || "")),
  write: (id, data) => ipcRenderer.invoke("vp:codec-write", id, data),
  finish: (id, head) => ipcRenderer.invoke("vp:codec-finish", id, head),
  abort: id => ipcRenderer.invoke("vp:codec-abort", id),
  read: file => ipcRenderer.invoke("vp:codec-read", String(file || "")),
  show: file => ipcRenderer.invoke("vp:codec-show", String(file || "")),
  add: files => ipcRenderer.invoke("vp:codec-add", Array.isArray(files) ? files.map(String) : []),
  status: status => ipcRenderer.send("vp:codec-status", status),
  hide: () => ipcRenderer.send("vp:codec-hide")
});

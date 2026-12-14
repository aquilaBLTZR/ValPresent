// Main window bridge to the desktop shell: the lyrics overlay for OBS / vMix (electron/overlay-server.cjs),
// copying text, the operator's preview of Project Output and Project Output's fullscreen.
// The page sees window.vpDesktop only when it runs inside the desktop app.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vpDesktop", {
  overlay: {
    publish: message => ipcRenderer.send("overlay:publish", message),
    status: () => ipcRenderer.invoke("overlay:status"),
    setLan: on => ipcRenderer.invoke("overlay:set-lan", on === true),
    onStatus: callback => { ipcRenderer.on("overlay:status", (event, status) => callback(status)); }
  },
  copyText: text => ipcRenderer.invoke("vp:copy-text", String(text)),
  // Operator's preview: {id, width, height} for capturing the open Project Output page (null when none is open).
  outputPreview: { source: () => ipcRenderer.invoke("vp:output-preview-source") },
  // Project Output's real (window) fullscreen: true, false or "toggle"; used by the output page through window.opener.
  outputFullscreen: on => ipcRenderer.invoke("vp:output-fullscreen", on === "toggle" ? "toggle" : on === true)
});

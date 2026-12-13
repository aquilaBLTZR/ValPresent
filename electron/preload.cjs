// Main window bridge to the desktop shell: the lyrics overlay for OBS / vMix (electron/overlay-server.cjs).
// The page sees window.vpDesktop only when it runs inside the desktop app.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vpDesktop", {
  overlay: {
    publish: message => ipcRenderer.send("overlay:publish", message),
    status: () => ipcRenderer.invoke("overlay:status"),
    setLan: on => ipcRenderer.invoke("overlay:set-lan", on === true),
    onStatus: callback => { ipcRenderer.on("overlay:status", (event, status) => callback(status)); }
  },
  copyText: text => ipcRenderer.invoke("vp:copy-text", String(text))
});

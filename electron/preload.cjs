// Main window bridge to the desktop shell: Lyrics Output for OBS / vMix (electron/overlay-server.cjs), copying text,
// the operator's preview of Project Output, Project Output's fullscreen, the window buttons and the performance check;
// 2.0: VPCodec in its own window, reading a file the app was given (converted loops, files dropped from Explorer).
// The page sees window.vpDesktop only when it runs inside the desktop app.
const { contextBridge, ipcRenderer, webFrame, webUtils } = require("electron");

contextBridge.exposeInMainWorld("vpDesktop", {
  overlay: {
    publish: message => ipcRenderer.send("overlay:publish", message),
    status: () => ipcRenderer.invoke("overlay:status"),
    setLan: on => ipcRenderer.invoke("overlay:set-lan", on === true),
    // OBS text file (C:\Users\<name>\vPresenter\vPresenter Lyrics.txt) on / off, and show it in Explorer.
    setTextFile: on => ipcRenderer.invoke("overlay:set-text-file", on === true),
    showTextFile: () => ipcRenderer.invoke("vp:show-text-file"),
    onStatus: callback => { ipcRenderer.on("overlay:status", (event, status) => callback(status)); }
  },
  // Before the main window closes: the page is asked (cost: what closing interrupts, or null), says it has the question, and answers.
  close: {
    onAsk: callback => { ipcRenderer.on("vp:close-ask", (event, cost) => callback(cost)); },
    ack: () => ipcRenderer.send("vp:close-ack"),
    answer: ok => ipcRenderer.send("vp:close-answer", ok === true)
  },
  copyText: text => ipcRenderer.invoke("vp:copy-text", String(text)),
  // Operator's preview: {id, width, height} for capturing the open Project Output page (null when none is open).
  outputPreview: { source: () => ipcRenderer.invoke("vp:output-preview-source") },
  // Project Output's real (window) fullscreen: true, false or "toggle"; used by the output page through window.opener.
  outputFullscreen: on => ipcRenderer.invoke("vp:output-fullscreen", on === "toggle" ? "toggle" : on === true),
  // The page's own minimize / maximize / close buttons (the window has no frame) and full screen.
  win: {
    action: name => ipcRenderer.invoke("vp:win", String(name)),
    onState: callback => { ipcRenderer.on("vp:win-state", (event, state) => callback(state)); }
  },
  // Settings > UI Size: the size of this window's page only (Project Output and the other windows keep theirs).
  uiSize: factor => webFrame.setZoomFactor(Math.max(0.5, Math.min(2, Number(factor) || 1))),
  // Performance check: {cpu %, ram bytes, ramTotal, vram bytes or null, vramTotal, processes}.
  perf: () => ipcRenderer.invoke("vp:perf"),
  gpu: () => ipcRenderer.invoke("vp:gpu"),
  setGpu: choice => ipcRenderer.invoke("vp:gpu-set", choice),
  // VPCodec (2.0): open its window with the converter page; its progress; finished .vpc files to add as VJ loops.
  codecOpen: html => ipcRenderer.invoke("vp:codec-open", String(html || "")),
  onCodecStatus: callback => { ipcRenderer.on("vp:codec-status", (event, status) => callback(status)); },
  onCodecAdd: callback => { ipcRenderer.on("vp:codec-add", (event, files) => callback(files)); },
  // The bytes of a file on this computer (a converted loop, a file from the file manager).
  readFile: file => ipcRenderer.invoke("vp:read-file", String(file || "")),
  // 2.0.9 Broadcast Link (electron/broadcast.cjs): on / off, a new link (new key), the own Cloudflare tunnel
  // ({use, host, token} or {clear: true}). Its state is in the overlay status (status.broadcast).
  broadcast: {
    set: on => ipcRenderer.invoke("broadcast:set", on === true),
    newLink: () => ipcRenderer.invoke("broadcast:new-link"),
    low: on => ipcRenderer.invoke("broadcast:low", on === true),
    own: cfg => ipcRenderer.invoke("broadcast:own", cfg && typeof cfg === "object" ? { use: cfg.use === true, host: String(cfg.host || ""), token: String(cfg.token || ""), clear: cfg.clear === true } : null)
  },
  // 2.0 browser Project Output / VJ Loop Output (served by overlay-server.cjs): the output messages for them, their
  // requests for the current state, and loop videos they ask for (answer(ask) returns {size, type[, data]} or null).
  web: {
    publish: message => ipcRenderer.send("web:publish", message),
    onRequest: callback => { ipcRenderer.on("vp:web-request", () => callback()); },
    onMedia: answer => {
      ipcRenderer.on("vp:web-media", async (event, q) => {
        let value = null;
        try { value = await answer({ id: String(q.id || ""), start: q.start, end: q.end, low: q.low === true }); } catch {}
        ipcRenderer.send("vp:answer", q.ask, value);
      });
    }
  },
  // File manager (2.0, electron/files.cjs): Desktop and C:\Users\<name>\vPresenter\Project.
  files: {
    roots: () => ipcRenderer.invoke("vp:fm-roots"),
    // the open playlist's own folder in the Project folder (made when make; renamed from old)
    project: (name, old, make) => ipcRenderer.invoke("vp:fm-project", String(name || ""), old ? String(old) : "", make !== false),
    list: dir => ipcRenderer.invoke("vp:fm-list", String(dir || "")),
    watch: dirs => ipcRenderer.invoke("vp:fm-watch", Array.isArray(dirs) ? dirs.map(String) : []),
    onChanged: callback => { ipcRenderer.on("vp:fm-changed", (event, dir) => callback(dir)); },
    mkdir: (dir, name) => ipcRenderer.invoke("vp:fm-mkdir", String(dir || ""), name ? String(name) : ""),
    rename: (file, name) => ipcRenderer.invoke("vp:fm-rename", String(file || ""), String(name || "")),
    remove: list => ipcRenderer.invoke("vp:fm-delete", Array.isArray(list) ? list.map(String) : []),
    copy: (list, dir, move) => ipcRenderer.invoke("vp:fm-copy", Array.isArray(list) ? list.map(String) : [], String(dir || ""), move === true),
    // undo / redo of file actions
    restore: tokens => ipcRenderer.invoke("vp:fm-restore", Array.isArray(tokens) ? tokens.map(String) : []),
    moveTo: (pairs, copy) => ipcRenderer.invoke("vp:fm-move-to", Array.isArray(pairs) ? pairs.map(p => ({ from: String(p && p.from || ""), to: String(p && p.to || "") })) : [], copy === true),
    rmdir: dir => ipcRenderer.invoke("vp:fm-rmdir", String(dir || "")),
    // a picture of a file (JPEG bytes, made by a helper process), or null
    thumb: (file, size) => ipcRenderer.invoke("vp:fm-thumb", String(file || ""), Number(size) || 256),
    walk: dir => ipcRenderer.invoke("vp:fm-walk", String(dir || "")),
    open: file => ipcRenderer.invoke("vp:fm-open", String(file || "")),
    reveal: file => ipcRenderer.invoke("vp:fm-reveal", String(file || ""))
  },
  // Wireless Control (2.0, electron/control-server.cjs): on / off, its links and devices, the state the phones see,
  // and their commands.
  control: {
    status: () => ipcRenderer.invoke("control:status"),
    setOn: on => ipcRenderer.invoke("control:set-on", on === true),
    release: role => ipcRenderer.invoke("control:release", String(role)),
    renew: role => ipcRenderer.invoke("control:renew", String(role)),
    publish: json => ipcRenderer.send("control:publish", String(json)),
    thumbs: list => ipcRenderer.send("control:thumbs", Array.isArray(list) ? list : []),
    stage: places => ipcRenderer.send("control:stage", places || null),
    rtcStats: () => ipcRenderer.invoke("control:rtc-stats"),
    onStatus: callback => { ipcRenderer.on("control:status", (event, status) => callback(status)); },
    onCommand: callback => { ipcRenderer.on("control:command", (event, command) => callback(command)); },
    // 2.0.18: a question from a phone (callback returns or resolves to the answer), and a VJ loop a phone sent, in pieces
    onAsk: callback => {
      ipcRenderer.on("control:ask", async (event, ask) => {
        let answer;
        try { answer = await callback(ask.command); } catch (e) { answer = { ok: false, error: "vPresenter could not do that." }; }
        ipcRenderer.send("control:answer", ask.id, answer || null);
      });
    },
    readUpload: (id, off, len) => ipcRenderer.invoke("control:upload-read", String(id), Number(off), Number(len))
  },
  // Screen Output (2.0, electron/screens.cjs): the screens, and Project Output / VJ Loop Output sent to one of them
  // (kind "project" or "vjloop"; send() asks for the screen, the page then opens the output with screen=1).
  screens: {
    status: () => ipcRenderer.invoke("vp:screens"),
    send: (kind, id) => ipcRenderer.invoke("vp:screen-send", String(kind), Number(id)),
    off: kind => ipcRenderer.invoke("vp:screen-off", String(kind)),
    test: cmd => ipcRenderer.invoke("vp:screens-test", cmd && typeof cmd === "object" ? { op: String(cmd.op || ""), id: Number(cmd.id) || 0, kind: String(cmd.kind || ""), width: Number(cmd.width) || 0, height: Number(cmd.height) || 0 } : null),
    onStatus: callback => { ipcRenderer.on("vp:screens", (event, status) => callback(status)); }
  },
  // Feed Layers (Pro, electron/feeds.cjs): screens, windows, NDI. NDI frames come over a port handed to the page.
  feeds: {
    sources: thumbs => ipcRenderer.invoke("feed:sources", thumbs === true),
    open: (id, source, audio) => ipcRenderer.invoke("feed:open", String(id), String(source), audio === "mute" ? "mute" : audio === true),
    ndiList: ips => ipcRenderer.invoke("ndi:list", String(ips || "")),
    ndiStart: (id, cfg) => ipcRenderer.invoke("ndi:start", String(id), cfg && typeof cfg === "object" ? cfg : {}),
    ndiStop: id => ipcRenderer.invoke("ndi:stop", String(id))
  },
  // Recording (Pro 1.3, electron/recorder.cjs).
  recorder: {
    folder: () => ipcRenderer.invoke("rec:folder"),
    pick: now => ipcRenderer.invoke("rec:pick", now),
    open: (dir, name, ext) => ipcRenderer.invoke("rec:open", dir, name, ext),
    write: (id, data) => ipcRenderer.invoke("rec:write", id, data),
    close: id => ipcRenderer.invoke("rec:close", id),
    space: dir => ipcRenderer.invoke("rec:space", dir),
    show: file => ipcRenderer.invoke("rec:show", file),
    source: n => ipcRenderer.invoke("rec:source", n)
  },
  // New songs from DHPrompter (electron/dhprompter.cjs). state: {on, at, count, busy, signing, error}
  songs: {
    state: () => ipcRenderer.invoke("songs:do", "state"),
    list: () => ipcRenderer.invoke("songs:do", "songs"),
    check: () => ipcRenderer.invoke("songs:do", "check"),
    signIn: () => ipcRenderer.invoke("songs:do", "signIn"),
    signOut: () => ipcRenderer.invoke("songs:do", "signOut"),
    onState: callback => { ipcRenderer.on("songs:state", (event, state) => callback(state)); }
  },
  // Updates (2.0, electron/updates.cjs). state: idle | checking | latest | available (portable, or waiting for Download Now) | downloading | ready | error | unsupported
  update: {
    state: () => ipcRenderer.invoke("vp:update-state"),
    check: () => ipcRenderer.invoke("vp:update-check"),
    install: () => ipcRenderer.invoke("vp:update-install"), // quit, install, open again
    page: () => ipcRenderer.invoke("vp:update-page"),       // the download page in the browser
    download: () => ipcRenderer.invoke("vp:update-download"), // 2.0.3: Download Now (when "Update automatically" is off)
    prefs: p => ipcRenderer.invoke("vp:update-prefs", p),     // { auto } | { skip: version } | { remind: true / false }
    test: what => ipcRenderer.invoke("vp:update-test", what), // test copies only (--vp-update-feed): "reset"
    busy: () => ipcRenderer.invoke("vp:update-busy"),       // what a restart would interrupt: { message, detail[] } or null
    onState: callback => { ipcRenderer.on("vp:update", (event, state) => callback(state)); }
  },
  // The path of a file dropped from Explorer ("" when it has none).
  pathFor: file => { try { return webUtils.getPathForFile(file) || ""; } catch { return ""; } }
});

ipcRenderer.on("ndi:port", (event, id) => window.postMessage({ vpNdi: id }, "*", event.ports));

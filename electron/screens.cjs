// Screen Output (2.0): Project Output or VJ Loop Output sent straight to a screen (an LED wall's processor, a projector,
// a TV), the way vMix's External Output and OBS's Fullscreen Projector do it: no window to move or resize, no title
// bar, not in the taskbar or Alt-Tab, never takes the focus, always on top on that screen, no rounded corners. The
// output page hides the mouse pointer there.
//
// The page still opens it with window.open (the output page needs window.opener for the operator's preview), with
// "screen=1" in its address: the main window first asks for the screen here (vp:screen-send, which closes the same
// output's ordinary window), and the window opened next gets that screen's bounds.
//
// When the screen goes away (cable pulled, the LED processor restarted or switched to another input), Windows would
// move the output onto the screen with vPresenter's controls; it is hidden instead and comes back on the same screen
// (same id, else same name) when that returns. The main window cannot be put on a screen that shows an output: it is
// moved back. vPresenter's drawing keeps time with the main (primary) screen, so a screen whose refresh rate differs
// from it is reported (loops judder there).
//
// Test switch --vp-test-screens: three stand-in screens inside the screen where the main window is (no real screen is
// covered), and vp:screens-test to take one away, bring it back, change its size, put the main window on it, or read an
// output window's bounds.
const { BrowserWindow, ipcMain, screen } = require("electron");

const KINDS = { project: "Project Output", vjloop: "VJ Loop Output", scroll: "Scrolling Output" };
const kindOf = p => p.get("scroll") === "1" ? "scroll" : p.get("vj") === "1" ? "vjloop" : "project";

function createScreens({ getMainWindow, isMainSender, icon, testMode }) {
  const outputs = {}; // kind -> { win, id, label, name, waiting }
  const pending = {}; // kind -> display, until the page opens the window
  let fakes = null;   // test stand-ins: [{ id, label, internal, primary, bounds, workArea, scaleFactor, displayFrequency, gone }]

  const main = () => { const w = getMainWindow(); return w && !w.isDestroyed() ? w : null; };

  function makeFakes() {
    const mw = main();
    const base = mw ? screen.getDisplayMatching(mw.getBounds()) : screen.getPrimaryDisplay();
    const D = base.bounds;
    const r = (x, y, w, h) => ({ x: Math.round(D.x + D.width * x), y: Math.round(D.y + D.height * y), width: Math.round(D.width * w), height: Math.round(D.height * h) });
    const one = (id, label, internal, primary, bounds, hz) => ({ id, label, internal, primary, bounds, workArea: bounds, scaleFactor: 1, displayFrequency: hz, gone: false });
    fakes = [
      one(9001, "", true, true, r(0, 0, 0.6, 1), 60),
      one(9002, "Test LED", false, false, r(0.62, 0, 0.38, 0.45), 60),
      one(9003, "Test TV", false, false, r(0.62, 0.5, 0.38, 0.45), 75)
    ];
  }
  function displays() {
    if (testMode) { if (!fakes) makeFakes(); return fakes.filter(d => !d.gone); }
    const primary = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map(d => ({ ...d, primary: d.id === primary }));
  }
  const byId = id => displays().find(d => d.id === id) || null;
  const centerOf = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  const holds = (d, p) => p.x >= d.bounds.x && p.x < d.bounds.x + d.bounds.width && p.y >= d.bounds.y && p.y < d.bounds.y + d.bounds.height;
  // the screen with vPresenter's controls: where the main window's centre is (else the one it overlaps most)
  function controlsDisplay() {
    const mw = main();
    if (!mw) return null;
    const b = mw.getBounds(), list = displays();
    const c = centerOf(b);
    let hit = list.find(d => holds(d, c));
    if (!hit) {
      let best = 0;
      for (const d of list) {
        const w = Math.min(b.x + b.width, d.bounds.x + d.bounds.width) - Math.max(b.x, d.bounds.x);
        const h = Math.min(b.y + b.height, d.bounds.y + d.bounds.height) - Math.max(b.y, d.bounds.y);
        if (w > 0 && h > 0 && w * h > best) { best = w * h; hit = d; }
      }
    }
    return hit || null;
  }
  function nameOf(d) {
    if (!d) return "";
    if (d.label) return d.label;
    if (d.internal) return "Laptop screen";
    return "Screen " + (displays().indexOf(d) + 1);
  }
  const live = o => o && o.win && !o.win.isDestroyed();

  function status() {
    const list = displays(), ctl = controlsDisplay(), primary = list.find(d => d.primary) || list[0] || null;
    const on = {};
    for (const k of Object.keys(KINDS)) if (live(outputs[k]) && !outputs[k].waiting) on[outputs[k].id] = k;
    return {
      test: !!testMode,
      primaryHz: primary ? Math.round(primary.displayFrequency || 0) : 0,
      primaryName: primary ? nameOf(primary) : "",
      displays: list.map((d, i) => ({
        id: d.id, n: i + 1, name: nameOf(d), label: d.label || "", internal: !!d.internal, primary: !!d.primary,
        w: Math.round(d.bounds.width * (d.scaleFactor || 1)), h: Math.round(d.bounds.height * (d.scaleFactor || 1)),
        hz: Math.round(d.displayFrequency || 0), controls: !!ctl && ctl.id === d.id, output: on[d.id] || null
      })),
      outputs: Object.fromEntries(Object.keys(KINDS).map(k => [k, live(outputs[k]) ? { id: outputs[k].id, name: outputs[k].name, waiting: !!outputs[k].waiting } : null]))
    };
  }
  function send(event, extra) {
    const mw = main();
    if (mw) mw.webContents.send("vp:screens", { ...status(), event: event || null, ...(extra || {}) });
  }

  // windows of one output kind (ordinary or on a screen), from their address
  function windowsOf(kind) {
    const mw = main();
    return BrowserWindow.getAllWindows().filter(w => {
      if (w.isDestroyed() || w === mw) return false;
      try {
        const p = new URL(w.webContents.getURL()).searchParams;
        return p.get("output") === "1" && kindOf(p) === kind;
      } catch { return false; }
    });
  }

  function place(o, d) {
    if (!live(o) || !d) return;
    const b = d.bounds;
    o.win.setBounds(b);
    // across screens with different scaling Windows can size a window by the old screen's scale on the first move
    setTimeout(() => {
      if (!live(o) || o.waiting) return;
      const now = o.win.getBounds();
      if (now.x !== b.x || now.y !== b.y || now.width !== b.width || now.height !== b.height) o.win.setBounds(b);
    }, 300);
  }
  function show(o, d) {
    o.id = d.id; o.label = d.label || ""; o.name = nameOf(d); o.waiting = false;
    place(o, d);
    o.win.setAlwaysOnTop(true, "screen-saver");
    o.win.showInactive();
  }

  // window.open of an output page with screen=1: the bounds of the screen asked for, or no window at all
  function windowOptions(url) {
    let kind = null;
    try {
      const p = new URL(url).searchParams;
      if (p.get("screen") !== "1" || p.get("output") !== "1") return null;
      kind = kindOf(p);
    } catch { return null; }
    const d = pending[kind] && byId(pending[kind].id);
    if (!d) return { deny: true };
    return {
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      show: false, frame: false, thickFrame: false, roundedCorners: false, hasShadow: false,
      resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
      skipTaskbar: true, focusable: false, alwaysOnTop: true,
      title: "vPresenter " + KINDS[kind] + " · " + nameOf(d),
      backgroundColor: "#000000", icon, autoHideMenuBar: true,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
    };
  }
  function created(win, url) {
    let kind = null;
    try {
      const p = new URL(url).searchParams;
      if (p.get("screen") !== "1") return false;
      kind = kindOf(p);
    } catch { return false; }
    const d = pending[kind] && byId(pending[kind].id);
    delete pending[kind];
    const o = { win, id: null, label: "", name: "", waiting: false };
    win.__vpScreen = kind;
    outputs[kind] = o;
    win.on("closed", () => { if (outputs[kind] === o) { delete outputs[kind]; send("closed", { kind }); } });
    win.setMenuBarVisibility(false);
    if (d) show(o, d); else win.close();
    send("on", { kind });
    return true;
  }

  // the screen went away: hide the output (Windows would move it over the controls) until it is back
  function lost(id) {
    for (const k of Object.keys(KINDS)) {
      const o = outputs[k];
      if (live(o) && !o.waiting && o.id === id) { o.waiting = true; o.win.hide(); send("lost", { kind: k, name: o.name }); }
    }
  }
  function found() {
    const ctl = controlsDisplay();
    for (const k of Object.keys(KINDS)) {
      const o = outputs[k];
      if (!live(o) || !o.waiting) continue;
      const list = displays().filter(d => !ctl || d.id !== ctl.id);
      const d = list.find(x => x.id === o.id) || (o.label ? list.find(x => x.label === o.label) : null);
      if (d) { show(o, d); send("back", { kind: k, name: o.name }); }
    }
  }
  function changed(id) {
    for (const k of Object.keys(KINDS)) {
      const o = outputs[k];
      if (live(o) && !o.waiting && o.id === id) place(o, byId(id));
    }
    send("changed");
  }
  if (!testMode) {
    screen.on("display-removed", (e, d) => { lost(d.id); send("removed"); });
    screen.on("display-added", () => { found(); send("added"); });
    screen.on("display-metrics-changed", (e, d) => changed(d.id));
  }

  // the controls never go behind an output: the main window is moved back to a screen without one
  let guardTimer = 0;
  function guardMain() {
    clearTimeout(guardTimer);
    guardTimer = setTimeout(() => {
      const mw = main(), ctl = controlsDisplay();
      if (!mw || !ctl) return;
      const busy = Object.values(outputs).some(o => live(o) && !o.waiting && o.id === ctl.id);
      if (!busy) { send("changed"); return; }
      const used = new Set(Object.values(outputs).filter(o => live(o) && !o.waiting).map(o => o.id));
      const free = displays().filter(d => !used.has(d.id));
      const to = free.find(d => d.primary) || free[0];
      if (!to) return;
      const a = to.workArea || to.bounds, b = mw.getBounds();
      const width = Math.min(b.width, a.width), height = Math.min(b.height, a.height);
      if (mw.isFullScreen()) mw.setFullScreen(false);
      if (mw.isMaximized()) mw.unmaximize();
      mw.setBounds({ x: a.x + Math.round((a.width - width) / 2), y: a.y + Math.round((a.height - height) / 2), width, height });
      mw.maximize();
      send("guard", { name: nameOf(ctl) });
    }, 150);
  }
  function watchMain(mw) {
    for (const ev of ["moved", "maximize", "restore", "enter-full-screen"]) mw.on(ev, guardMain);
  }

  ipcMain.handle("vp:screens", event => isMainSender(event) ? status() : null);
  // ask for a screen; the page then opens the output with screen=1
  ipcMain.handle("vp:screen-send", (event, kind, id) => {
    if (!isMainSender(event) || !KINDS[kind]) return { ok: false, why: "Not allowed." };
    const d = byId(Number(id));
    if (!d) return { ok: false, why: "That screen is not connected any more." };
    const ctl = controlsDisplay();
    if (ctl && ctl.id === d.id) return { ok: false, why: "vPresenter's controls are on that screen. Move vPresenter to another screen first." };
    for (const k of Object.keys(KINDS)) {
      const o = outputs[k];
      if (k !== kind && live(o) && !o.waiting && o.id === d.id) return { ok: false, why: KINDS[k] + " is already on " + nameOf(d) + "." };
    }
    // already on a screen (or waiting for one): moved there, not opened again (no reload, no black frame)
    const cur = outputs[kind];
    if (live(cur)) { show(cur, d); send("moved", { kind, name: nameOf(d) }); return { ok: true, moved: true, name: nameOf(d), hz: Math.round(d.displayFrequency || 0) }; }
    for (const w of windowsOf(kind)) { try { w.destroy(); } catch {} }
    delete outputs[kind];
    pending[kind] = { id: d.id };
    return { ok: true, name: nameOf(d), hz: Math.round(d.displayFrequency || 0) };
  });
  ipcMain.handle("vp:screen-off", (event, kind) => {
    if (!isMainSender(event) || !KINDS[kind]) return status();
    const o = outputs[kind];
    delete pending[kind];
    if (live(o)) o.win.destroy();
    delete outputs[kind];
    return status();
  });
  ipcMain.handle("vp:screens-test", (event, cmd) => {
    if (!testMode || !isMainSender(event) || !cmd) return null;
    if (!fakes) makeFakes();
    if (cmd.op === "bounds") {
      const o = outputs[cmd.kind];
      return live(o) ? { bounds: o.win.getBounds(), visible: o.win.isVisible(), top: o.win.isAlwaysOnTop(), focusable: o.win.isFocusable(), want: byId(o.id) ? byId(o.id).bounds : null } : null;
    }
    const d = fakes.find(x => x.id === Number(cmd.id));
    if (!d) return status();
    if (cmd.op === "remove" && !d.gone) { d.gone = true; lost(d.id); send("removed"); }
    else if (cmd.op === "add" && d.gone) { d.gone = false; found(); send("added"); }
    else if (cmd.op === "move-main" && main()) { const c = centerOf(d.bounds); main().setBounds({ x: Math.round(c.x - 450), y: Math.round(c.y - 300), width: 900, height: 600 }); guardMain(); }
    else if (cmd.op === "resize" && cmd.width > 50 && cmd.height > 50) { d.bounds = { ...d.bounds, width: Math.round(cmd.width), height: Math.round(cmd.height) }; d.workArea = d.bounds; changed(d.id); }
    return status();
  });

  return {
    windowOptions,
    created,
    watchMain,
    isScreenWindow: win => !!(win && win.__vpScreen),
    count: () => Object.values(outputs).filter(live).length,
    stop: () => { for (const o of Object.values(outputs)) if (live(o)) o.win.destroy(); }
  };
}

module.exports = { createScreens };

// Test-only. run.mjs loads this with `electron -r <full path>` so every VPresenter window opens on a screen other
// than the primary one and never takes keyboard focus. That way the tests do not interrupt someone working on the
// main screen. With a single screen, windows still open without focus.
//
// Layout on that screen: the main window fills the left part; Project Output (top) and Chroma Output (below) sit in
// a column on the right, so the main window never covers them, as at an event where the outputs are on the projector.
// Check G8 covers them on purpose (cover.ps1) to test that covered outputs keep drawing.
// This file is not part of the app and is not packaged.
const { app, screen, dialog } = require("electron");
const fs = require("fs");
const path = require("path");

// Message boxes would take focus, so they are not shown: each one is written to bt-dialogs.json in the test profile
// (checks read it) and answered with its default button, e.g. "Keep VPresenter open" for the close warning.
dialog.showMessageBoxSync = (win, options) => {
  const o = options || win || {};
  const file = path.join(app.getPath("userData"), "bt-dialogs.json");
  let list = [];
  try { list = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  list.push({ message: o.message, detail: o.detail, buttons: o.buttons, at: Date.now() });
  try { fs.writeFileSync(file, JSON.stringify(list)); } catch {}
  return o.defaultId || 0;
};

// The splash stays 7 s in normal use (its loading lines); tests open the main window as soon as it is ready.
if (!app.commandLine.hasSwitch("vp-splash-ms")) app.commandLine.appendSwitch("vp-splash-ms", "0");

function targetArea() {
  const primary = screen.getPrimaryDisplay();
  const other = screen.getAllDisplays().find(display => display.id !== primary.id);
  if (OFF) return OFF_AREA;
  return (other || primary).workArea;
}

// Output column width: the main window gets 1120 px where it can (its file manager needs 1100), outputs at least 640 x 360.
function outputWidth(area) {
  return Math.max(640, Math.min(800, area.width - 1120));
}

function center(win) {
  const area = targetArea();
  const bounds = win.getBounds();
  const width = Math.min(bounds.width, area.width);
  const height = Math.min(bounds.height, area.height);
  win.setBounds({ x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height });
}

app.on("browser-window-created", (event, win) => {
  win.show = win.showInactive; // the app calls show() on ready-to-show
  win.focus = () => {};
  // The app maximizes its main window; here it takes the left part of the screen instead.
  win.maximize = () => {
    const area = targetArea();
    if (win.isMinimized()) win.showInactive(); // batch V minimizes it: back without taking the focus
    win.setBounds({ x: area.x, y: area.y, width: area.width - outputWidth(area), height: area.height });
  };
  center(win);
  if (OFF) { // no taskbar button, and back when Win+D minimizes it (a minimized window draws nothing); a test's own minimize stays
    let own = false; const mini = win.minimize.bind(win); win.setSkipTaskbar(true);
    win.minimize = () => { own = true; mini(); }; win.on("restore", () => { own = false; });
    win.on("minimize", () => { if (!own) setTimeout(() => { if (!win.isDestroyed()) win.showInactive(); }, 60); });
  }
});

// Output windows are opened from the page with window.open: create them hidden, move them into the
// right-hand column, then show them without focus.
app.on("web-contents-created", (event, contents) => {
  const setHandler = contents.setWindowOpenHandler.bind(contents);
  contents.setWindowOpenHandler = handler => setHandler(details => {
    const result = handler(details);
    if (result && result.action === "allow") {
      result.overrideBrowserWindowOptions = { ...(result.overrideBrowserWindowOptions || {}), show: false };
    }
    return result;
  });
  contents.on("did-create-window", (win, details) => {
    const area = targetArea();
    const width = outputWidth(area);
    const height = Math.round(width * 9 / 16);
    const isChroma = /[?&]chroma=1/.test(details.url || "");
    win.setBounds({ x: area.x + area.width - width, y: area.y + (isChroma ? height + 10 : 0), width, height });
    win.showInactive();
  });
});

// BT_OFFSCREEN=1: every test window stays left of all screens, where nobody sees it; the stand-in screens (electron/screens.cjs) too.
const OFF = process.env.BT_OFFSCREEN === "1", OFF_AREA = { x: -5200, y: 0, width: 2720, height: 1040 };
if (OFF) app.whenReady().then(() => {
  const { screen } = require("electron"), real = screen.getDisplayMatching.bind(screen);
  screen.getDisplayMatching = r => r && r.x < -2400 ? { ...real(r), bounds: OFF_AREA, workArea: OFF_AREA, size: { width: OFF_AREA.width, height: OFF_AREA.height }, scaleFactor: 1 } : real(r);
});

const { app, BrowserWindow, dialog, ipcMain, clipboard } = require("electron");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { createOverlayServer } = require("./overlay-server.cjs");

const APP_ID = "com.valpresent.desktop";
const INDEX_FILE = path.join(__dirname, "..", "index.html");
let splashWindow;
let mainWindow;
let allowMainClose = false;
let overlay = null;
// The open Project Output window, for the operator's preview (a live copy of it on the main window's stage).
let outputWindow = null;

app.setAppUserModelId(APP_ID);

// Keep drawing a window that another window covers completely. Chromium on Windows otherwise treats it as hidden:
// VJ loops pause and lyric changes are not drawn, so an output captured in OBS behind the operator's window
// (or an output on the same screen as the main window) would freeze.
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");

// Only one copy may run. A second copy cannot open the saved playlist and VJ videos
// (they are locked by the first one), so it would start empty. Bring the running one forward instead.
const isPrimaryInstance = app.requestSingleInstanceLock();
if (!isPrimaryInstance) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

// VPresenter 1.3 and older have no lock, so the check above cannot see them. Look for their
// program by name ("VPresenter 1.3.exe", ...). Installers ("...Setup.exe") do not match.
function findOlderVPresenter() {
  if (process.platform !== "win32") return Promise.resolve(null);
  const own = path.basename(process.execPath).toLowerCase();
  const tasklist = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tasklist.exe");
  return new Promise(resolve => {
    execFile(tasklist, ["/FO", "CSV", "/NH"], { windowsHide: true, timeout: 5000 }, (error, stdout) => {
      if (error) return resolve(null);
      for (const line of String(stdout).split(/\r?\n/)) {
        const name = (line.match(/^"([^"]+)"/) || [])[1];
        if (name && name.toLowerCase() !== own && /^(vpresenter|valpresent)( [\d.]+)?\.exe$/i.test(name)) {
          return resolve(name.replace(/\.exe$/i, ""));
        }
      }
      resolve(null);
    });
  });
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 960,
    height: 375,
    frame: false,
    resizable: false,
    show: false,
    backgroundColor: "#0a62c8",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  splashWindow.once("ready-to-show", () => splashWindow.show());
  splashWindow.on("closed", () => { splashWindow = null; });
  splashWindow.loadFile(path.join(__dirname, "splash.html"));
}

function outputWindowsOpen() {
  return BrowserWindow.getAllWindows().some(win =>
    win !== mainWindow && win !== splashWindow && !win.isDestroyed() && win.isVisible());
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#0b111b",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "preload.cjs")
    }
  });

  mainWindow.maximize();
  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    mainWindow.show();
  });
  mainWindow.loadFile(INDEX_FILE);

  // Closing the main window also closes Project Output and stops the lyrics overlay in OBS / vMix.
  // Ask first while an output window is open or an overlay is connected.
  mainWindow.on("close", event => {
    if (allowMainClose) return;
    const windowOpen = outputWindowsOpen();
    const overlays = overlay ? overlay.clientCount() : 0;
    if (!windowOpen && !overlays) return;
    const detail = [];
    if (windowOpen) detail.push("Closing VPresenter also closes the Project Output window, and the screen will go dark.");
    if (overlays) detail.push("The lyrics overlay in OBS / vMix (" + overlays + " connected) will stop showing lyrics.");
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: "warning",
      buttons: ["Keep VPresenter open", "Close VPresenter"],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: "VPresenter",
      message: windowOpen ? "An output window is still open." : "The lyrics overlay is still in use.",
      detail: detail.join("\n")
    });
    if (choice === 0) event.preventDefault();
  });
  // Windows shutdown / sign-out must not be blocked by the question above.
  mainWindow.on("session-end", () => { allowMainClose = true; });
  mainWindow.on("closed", () => { mainWindow = null; });

  // Allow the app's local Project Output window as a native Electron window.
  // (The lyrics overlay for OBS / vMix is not a window: see electron/overlay-server.cjs.)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      const isLocalApp = target.protocol === "file:";
      const isProjectOutput = target.searchParams.get("output") === "1";

      if (isLocalApp && isProjectOutput) {
        return {
          action: "allow",
          overrideBrowserWindowOptions: {
            width: 1280,
            height: 720,
            minWidth: 640,
            minHeight: 360,
            backgroundColor: "#000000",
            autoHideMenuBar: true,
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true
            }
          }
        };
      }
    } catch (error) {
      console.error("Unable to open requested window:", error);
    }

    // Do not allow arbitrary popups from the app.
    return { action: "deny" };
  });
  mainWindow.webContents.on("did-create-window", (win, details) => {
    try {
      if (new URL(details.url).searchParams.get("output") !== "1") return;
    } catch (error) { return; }
    outputWindow = win;
    win.on("closed", () => { if (outputWindow === win) outputWindow = null; });
  });

  return mainWindow;
}

// The main window and its output windows share one renderer process, so a single crash
// (for example a video decoder failure) freezes the controls and the projector together.
// Reload any window whose page died; the playlist, live lyric and VJ loop come back from saved state.
const recentReloads = new WeakMap();
app.on("render-process-gone", (event, contents, details) => {
  if (details.reason === "clean-exit") return;
  const win = BrowserWindow.fromWebContents(contents);
  if (!win || win.isDestroyed() || win === splashWindow) return;
  const now = Date.now();
  const times = (recentReloads.get(contents) || []).filter(t => now - t < 60000);
  if (times.length >= 3) {
    console.error("Window keeps crashing; not reloading again:", details.reason);
    return;
  }
  times.push(now);
  recentReloads.set(contents, times);
  console.error("Renderer gone (" + details.reason + "), reloading window.");
  setTimeout(() => {
    if (!win.isDestroyed() && !contents.isDestroyed()) contents.reload();
  }, 300);
});

if (isPrimaryInstance) {
  // Started before "ready" so the process check runs while Electron is still starting up.
  const olderCheck = findOlderVPresenter();
  app.whenReady().then(async () => {
    const older = await olderCheck;
    if (older) {
      dialog.showMessageBoxSync({
        type: "warning",
        buttons: ["OK"],
        noLink: true,
        title: "VPresenter",
        message: older + " is already open.",
        detail: "Only one VPresenter can run at a time. Use the one that is open, or close it and then open VPresenter again."
      });
      app.quit();
      return;
    }
    // Lyrics overlay for OBS / vMix. Started with the app so a source in OBS connects without opening anything.
    // --vp-overlay-port=N picks another port (the break tests use their own).
    overlay = createOverlayServer({
      indexFile: INDEX_FILE,
      settingsFile: path.join(app.getPath("userData"), "overlay.json"),
      port: Number(app.commandLine.getSwitchValue("vp-overlay-port")) || 0,
      onStatus: status => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("overlay:status", status);
      }
    });
    const fromMainWindow = event => mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents;
    ipcMain.on("overlay:publish", (event, message) => { if (fromMainWindow(event)) overlay.publish(message); });
    ipcMain.handle("overlay:status", () => overlay.status());
    ipcMain.handle("overlay:set-lan", (event, on) => fromMainWindow(event) ? overlay.setLan(on === true) : overlay.status());
    ipcMain.handle("vp:copy-text", (event, text) => { if (fromMainWindow(event)) clipboard.writeText(String(text).slice(0, 1000)); });
    // Operator's preview: a capture id for the Project Output page that only the main window can use (valid 10 s),
    // with the page size, so the capture is never larger than the page (a larger one makes Chromium render it at a higher
    // resolution just for the capture).
    // Project Output fullscreen. The output page sends its own fullscreen requests (double-click) here, through the main
    // window's bridge: while the operator's preview captures the window, Chromium would show the page's HTML fullscreen
    // "within the tab", drawn at the capture's small size and stretched over the screen. The window's real fullscreen
    // (the same as F11) keeps the page at the screen's full resolution.
    ipcMain.handle("vp:output-fullscreen", (event, on) => {
      if (!fromMainWindow(event) || !outputWindow || outputWindow.isDestroyed()) return null;
      const want = on === "toggle" ? !outputWindow.isFullScreen() : on === true;
      if (outputWindow.isFullScreen() !== want) outputWindow.setFullScreen(want);
      return want;
    });
    ipcMain.handle("vp:output-preview-source", event => {
      if (!fromMainWindow(event) || !outputWindow || outputWindow.isDestroyed()) return null;
      try {
        const [width, height] = outputWindow.getContentSize();
        return { id: outputWindow.webContents.getMediaSourceId(mainWindow.webContents), width, height };
      } catch (error) { return null; }
    });
    overlay.start();

    createSplashWindow();
    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });
}

app.on("will-quit", () => { if (overlay) overlay.close(); });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

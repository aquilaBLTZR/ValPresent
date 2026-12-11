const { app, BrowserWindow, dialog } = require("electron");
const path = require("node:path");

const APP_ID = "com.valpresent.desktop";
const INDEX_FILE = path.join(__dirname, "..", "index.html");
let splashWindow;
let mainWindow;
let allowMainClose = false;

app.setAppUserModelId(APP_ID);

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
      sandbox: true
    }
  });

  mainWindow.maximize();
  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    mainWindow.show();
  });
  mainWindow.loadFile(INDEX_FILE);

  // Closing the main window also closes Project Output / Chroma Output. Ask first while one is open.
  mainWindow.on("close", event => {
    if (allowMainClose || !outputWindowsOpen()) return;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: "warning",
      buttons: ["Keep VPresenter open", "Close VPresenter"],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: "VPresenter",
      message: "An output window is still open.",
      detail: "Closing VPresenter also closes the Project Output / Chroma Output, and the screen will go dark."
    });
    if (choice === 0) event.preventDefault();
  });
  // Windows shutdown / sign-out must not be blocked by the question above.
  mainWindow.on("session-end", () => { allowMainClose = true; });
  mainWindow.on("closed", () => { mainWindow = null; });

  // Allow the app's two local output windows as native Electron windows.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      const isLocalApp = target.protocol === "file:";
      const isProjectOutput = target.searchParams.get("output") === "1";
      const isChromaOutput = target.searchParams.get("chroma") === "1";

      if (isLocalApp && (isProjectOutput || isChromaOutput)) {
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
  app.whenReady().then(() => {
    createSplashWindow();
    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

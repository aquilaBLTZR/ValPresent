const { app, BrowserWindow } = require("electron");
const path = require("node:path");

const APP_ID = "com.valpresent.desktop";
const INDEX_FILE = path.join(__dirname, "..", "index.html");
let splashWindow;

app.setAppUserModelId(APP_ID);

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

function createMainWindow() {
  const mainWindow = new BrowserWindow({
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

app.whenReady().then(() => {
  createSplashWindow();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

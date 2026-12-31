const { app, BrowserWindow, dialog, ipcMain, clipboard, shell, screen, safeStorage, protocol, net } = require("electron");
const path = require("node:path");
const os = require("node:os");
const { execFile, spawn } = require("node:child_process");
const { createOverlayServer } = require("./overlay-server.cjs");
const { createScrollFonts } = require("./scroll-fonts.cjs");
protocol.registerSchemesAsPrivileged([{ scheme: "vp-font", privileges: { standard: true, supportFetchAPI: true, corsEnabled: true } }]);
const { createBroadcast } = require("./broadcast.cjs");
const { createDhPrompter } = require("./dhprompter.cjs");
const { createCodec } = require("./vpcodec.cjs");
const { createFiles } = require("./files.cjs");
// vPresenter's own folder for files it makes (playlist folders, the OBS text file, VPCodec's spare folder):
// C:\Users\<name>\vPresenter. Not Documents: Windows Security's Controlled folder access (ransomware protection)
// stops apps it does not know from writing into Documents, Desktop, Pictures, Videos and Music, and the user's own
// folder itself is not one of those.
const vpHomeDir = () => path.join(app.getPath("home"), "vPresenter Pro");
const { createControlServer } = require("./control-server.cjs");
const { createControlRtc } = require("./control-rtc.cjs");
const { createScreens } = require("./screens.cjs");
const { createUpdates } = require("./updates.cjs");
const fsp = require("node:fs").promises;

const APP_ID = "com.valpresent.vpresenterpro";
const { createFeeds } = require("./feeds.cjs");
const { createRecorder } = require("./recorder.cjs");
const { bringLibrary } = require("./bring-library.cjs");
let feeds = null, recorder = null;
const INDEX_FILE = path.join(__dirname, "..", "index.html");
// The vPresenter icon on every window (taskbar, Alt-Tab, the output windows). Without it a copy run from the source
// (npm start) shows Electron's logo; the installed app has the icon in its program file as well.
const APP_ICON = path.join(__dirname, "..", "assets", "icon.ico");
const APP_TITLE = "vPresenter Pro 2.0";
// The credits' links (feature file credits.js): they open in the computer's own browser.
const CREDIT_SITES = ["https://dhnprompter.web.app/", "https://eclyrics.web.app/"];
// Taskbar details on Windows: the name and icon a pinned button or the jump list shows. A copy run from the source
// otherwise shows "Electron" there (the name of electron.exe); the installed app gets them from its shortcut.
function brandWindow(win) {
  if (process.platform !== "win32" || !win || win.isDestroyed()) return;
  try {
    const details = { appId: APP_ID, appIconPath: APP_ICON, appIconIndex: 0 };
    if (!app.isPackaged) {
      details.relaunchCommand = '"' + process.execPath + '" "' + app.getAppPath() + '"';
      details.relaunchDisplayName = APP_TITLE;
    }
    win.setAppDetails(details);
  } catch {}
}
app.on("browser-window-created", (event, win) => brandWindow(win));
let closeAsk = 0, closeLate = false; // the timer of the question the page was asked before closing; it did not take it
let splashWindow;
// The splash (2.0) stays 7 s: its pictures fade every 2 s and its loading lines name what really starts behind it.
// --vp-splash-ms=N changes that (the break tests' second-screen.cjs passes 0, so a test start is not slowed down).
const SPLASH_MS = (() => { const v = app.commandLine.getSwitchValue("vp-splash-ms"); return v !== "" && Number.isFinite(+v) ? Math.max(0, +v) : 7000; })();
let splashShownAt = 0;
let overlayStarting = null; // Lyrics Output's start (its port goes to the splash)
let mainWindow;
let allowMainClose = false;
let overlay = null;
let broadcast = null; // 2.0.9 Broadcast Link (electron/broadcast.cjs)
let dhPrompter = null; // new songs from DHPrompter (electron/dhprompter.cjs)
// The open Project Output window, for the operator's preview (a live copy of it on the main window's stage).
let outputWindow = null;
// VPCodec's own window (2.0, electron/vpcodec.cjs); set up when the app is ready.
let codec = null;
let files = null;
// Wireless Control (2.0, electron/control-server.cjs) and the stage's place in the main window (preview without Project Output).
let control = null;
let controlStageRect = null;
let controlOutputRect = null;
// Screen Output (2.0, electron/screens.cjs): Project Output / VJ Loop Output straight on a screen, like vMix / OBS.
let screens = null;
// The phones' preview: Project Output when it is open, else the stage of the main window; small and low quality.
// Wireless Control's live preview: what the helper captures (Project Output's picture, else the stage in the main window;
// "hold" keeps the last frame while a dialog covers the stage). A new capture id only for a new source.
function rtcSource(wc, sentKey) {
  let w = null, r = null;
  if (outputWindow && !outputWindow.isDestroyed() && outputWindow.isVisible()) { w = outputWindow; r = controlOutputRect; }
  else if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMinimized()) { w = mainWindow; r = controlStageRect; }
  if (!w) return null;
  const out = w === outputWindow, key = (out ? "out:" : "main:") + w.id, [cw, ch] = w.getContentSize();
  let z = 1;
  try { z = w.webContents.getZoomFactor() || 1; } catch {}
  const W = cw / z, H = ch / z;
  const crop = r && W > 0 && H > 0 ? { x: r.x / W, y: r.y / H, w: r.width / W, h: r.height / H } : out ? null : "hold";
  // Project Output at up to 1280 x 720 (plenty for a phone); the main window at its own size, so the stage keeps its detail
  const src = { key, crop, maxWidth: Math.max(160, Math.min(out ? 1280 : 1920, cw)), maxHeight: Math.max(90, Math.min(out ? 720 : 1080, ch)) };
  if (key !== sentKey) src.id = w.webContents.getMediaSourceId(wc);
  return src;
}
let controlRtc = null;
async function capturePreview() {
  let img = null;
  try {
    if (outputWindow && !outputWindow.isDestroyed() && outputWindow.isVisible()) img = await (controlOutputRect ? outputWindow.webContents.capturePage(controlOutputRect) : outputWindow.webContents.capturePage());
    else if (mainWindow && !mainWindow.isDestroyed() && controlStageRect && !mainWindow.isMinimized()) {
      // the page reports the stage in its own pixels: UI Size makes them larger or smaller than the window's
      const z = mainWindow.webContents.getZoomFactor() || 1, q = controlStageRect, n = v => Math.round(v * z);
      img = await mainWindow.webContents.capturePage({ x: n(q.x), y: n(q.y), width: n(q.width), height: n(q.height) });
    }
  } catch { img = null; }
  if (!img || img.isEmpty()) return null;
  if (img.getSize().width > 480) img = img.resize({ width: 480, quality: "good" });
  return img.toJPEG(55);
}
// Questions to the main window's page that it answers through "vp:answer" (2.0: loop videos for the browser outputs).
const pendingAsks = new Map();
let askSeq = 0;
function askMainWindow(channel, data, timeout = 20000) {
  if (!mainWindow || mainWindow.isDestroyed()) return Promise.resolve(null);
  const id = ++askSeq;
  return new Promise(resolve => {
    const timer = setTimeout(() => { pendingAsks.delete(id); resolve(null); }, timeout);
    pendingAsks.set(id, value => { clearTimeout(timer); pendingAsks.delete(id); resolve(value); });
    mainWindow.webContents.send(channel, { ask: id, ...data });
  });
}

// Performance check (Show > Performance Check): CPU and memory of all vPresenter processes from Electron, and the video
// memory they use from the Windows "GPU Process Memory" counters (dedicated = on a graphics card, shared = integrated
// graphics, which has no memory of its own), read by a PowerShell helper that runs only while the check is on (it stops
// 6 s after the page stops asking). On Windows in another language the counters have other names and VRAM shows as unknown.
const perfGpu = { proc: null, pids: null, total: 0, asked: 0, timer: 0 };
const GPU_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  "$t=[int64]0;try{Get-ChildItem 'HKLM:\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}' -EA SilentlyContinue|%{$m=(Get-ItemProperty $_.PSPath -EA SilentlyContinue).'HardwareInformation.qwMemorySize';if($m -and [int64]$m -gt $t){$t=[int64]$m}}}catch{}",
  "[Console]::Out.WriteLine((@{total=$t}|ConvertTo-Json -Compress));[Console]::Out.Flush()",
  "Get-Counter -Counter '\\GPU Process Memory(*)\\Dedicated Usage','\\GPU Process Memory(*)\\Shared Usage' -Continuous -SampleInterval 2|%{$o=@{};foreach($c in $_.CounterSamples){if($c.CookedValue -gt 0 -and $c.InstanceName -match 'pid_(\\d+)_'){$k=$matches[1]+$(if($c.Path -like '*shared usage'){'s'}else{'d'});$o[$k]=[int64]$o[$k]+[int64]$c.CookedValue}};[Console]::Out.WriteLine((@{pids=$o}|ConvertTo-Json -Compress));[Console]::Out.Flush()}"
].join(";");
function stopGpuReader() {
  clearInterval(perfGpu.timer);
  perfGpu.timer = 0;
  if (perfGpu.proc) { try { perfGpu.proc.kill(); } catch {} }
  perfGpu.proc = null;
  perfGpu.pids = null;
}
function startGpuReader() {
  if (perfGpu.proc || process.platform !== "win32") return;
  let buffer = "";
  const ps = spawn(path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", GPU_SCRIPT], { windowsHide: true });
  perfGpu.proc = ps;
  ps.stdout.setEncoding("utf8");
  ps.stdout.on("data", chunk => {
    buffer += chunk;
    let i;
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      try {
        const data = JSON.parse(line);
        if (data.total) perfGpu.total = Number(data.total) || 0;
        if (data.pids) perfGpu.pids = data.pids;
      } catch {}
    }
  });
  ps.on("error", () => { if (perfGpu.proc === ps) perfGpu.proc = null; });
  ps.on("exit", () => { if (perfGpu.proc === ps) perfGpu.proc = null; });
  ps.stderr.on("data", () => {});
  perfGpu.timer = setInterval(() => { if (Date.now() - perfGpu.asked > 6000) stopGpuReader(); }, 2000);
}
function perfSnapshot() {
  perfGpu.asked = Date.now();
  startGpuReader();
  const metrics = app.getAppMetrics();
  const cores = Math.max(1, os.cpus().length);
  let cpu = 0, ram = 0, vram = null, shared = null;
  for (const m of metrics) {
    cpu += (m.cpu && m.cpu.percentCPUUsage) || 0;
    ram += ((m.memory && m.memory.workingSetSize) || 0) * 1024;
  }
  if (perfGpu.pids) {
    vram = 0;
    shared = 0;
    for (const m of metrics) {
      vram += Number(perfGpu.pids[m.pid + "d"]) || 0;
      shared += Number(perfGpu.pids[m.pid + "s"]) || 0;
    }
  }
  return {
    cpu: Math.min(100, cpu / cores),
    ram, ramTotal: os.totalmem(),
    vram, vramTotal: perfGpu.total || 0,
    // Windows lets integrated graphics use up to half of the RAM.
    shared, sharedTotal: Math.round(os.totalmem() / 2),
    processes: metrics.length,
    gpu: gpuNow ? gpuNow.name : ""
  };
}

app.setAppUserModelId(APP_ID);

// Keep drawing a window that another window covers completely. Chromium on Windows otherwise treats it as hidden:
// VJ loops pause and lyric changes are not drawn, so an output captured in OBS behind the operator's window
// (or an output on the same screen as the main window) would freeze.
// WebRtcHideLocalIpsWithMdns: Wireless Control's live preview (electron/control-rtc.cjs) offers the computer's real
// network addresses, not .local names, which a phone on a network that blocks multicast could not look up.
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion,WebRtcHideLocalIpsWithMdns");

// Computers with two graphics chips (most gaming / creator laptops): draw on the faster one, as VJ software asks for.
// Windows otherwise gives an app like this the power-saving chip (on the test laptop: Intel UHD instead of an
// RTX 2070, which is also the one that drives the external screen with Project Output). Settings > High-Performance
// Graphics (gpu.json in the profile) or --vp-gpu=saving leaves the choice to Windows; it applies at the next start.
const GPU_FILE = path.join(app.getPath("userData"), "gpu.json");
const gpuChoice = (() => {
  const sw = app.commandLine.getSwitchValue("vp-gpu");
  if (sw) return sw === "saving" ? "saving" : "performance";
  try { return JSON.parse(require("node:fs").readFileSync(GPU_FILE, "utf8")).gpu === "saving" ? "saving" : "performance"; } catch { return "performance"; }
})();
if (gpuChoice === "performance") app.commandLine.appendSwitch("force_high_performance_gpu");
let gpuNow = null; // { name, count } of the graphics chip in use, read once
async function gpuInfo() {
  if (!gpuNow) {
    try {
      const g = await app.getGPUInfo("complete");
      const devices = (g.gpuDevice || []).filter(d => d.vendorId !== 0x1414); // not "Microsoft Basic Render Driver"
      const active = devices.find(d => d.active);
      const m = String((g.auxAttributes && g.auxAttributes.glRenderer) || "").match(/^ANGLE \([^,]+, (.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D| OpenGL| Vulkan|,|\))/i);
      gpuNow = { name: (active && active.deviceString) || (m && m[1]) || "", count: devices.length };
    } catch { gpuNow = { name: "", count: 0 }; }
  }
  let next = gpuChoice;
  try { next = JSON.parse(await fsp.readFile(GPU_FILE, "utf8")).gpu === "saving" ? "saving" : "performance"; } catch {}
  return { ...gpuNow, choice: gpuChoice, next };
}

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
        // 2.0 and later share the profile and the lock, so only 1.x names count ("vPresenter 2.0.exe" is not older)
        const major = +((String(name).match(/ (\d+)\./) || [])[1] || 1);
        if (name && name.toLowerCase() !== own && major < 2 && /^(vpresenter|valpresent)( [\d.]+)?\.exe$/i.test(name)) {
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
    icon: APP_ICON,
    backgroundColor: "#f59a0a",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  splashWindow.once("ready-to-show", () => { splashShownAt = Date.now(); splashWindow.show(); });
  splashWindow.on("closed", () => { splashWindow = null; });
  // what the loading lines report: songs in the lyrics library, the graphics chip, Lyrics Output's port, the screens
  splashWindow.webContents.once("did-finish-load", async () => {
    const info = {};
    try { info.screens = screen.getAllDisplays().length; } catch {}
    try { info.songs = require("node:fs").readdirSync(path.join(__dirname, "..", "assets", "library")).filter(f => /\.vplyrics$/i.test(f)).length; } catch {}
    try { const g = await gpuInfo(); info.gpu = { name: g.name, count: g.count, choice: g.choice }; } catch {}
    try { const st = await overlayStarting; info.overlay = (st && st.port) || 0; } catch { info.overlay = 0; }
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.webContents.executeJavaScript("window.vpSplashInfo && vpSplashInfo(" + JSON.stringify(info) + ")").catch(() => {});
  });
  splashWindow.loadFile(path.join(__dirname, "splash.html"));
}

function outputWindowsOpen() {
  const codecWin = codec && codec.window();
  return BrowserWindow.getAllWindows().some(win =>
    win !== mainWindow && win !== splashWindow && win !== codecWin && !win.isDestroyed() && win.isVisible()) ||
    !!(screens && screens.count()); // a screen output waiting for its screen to come back counts too
}

function winState() {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  return { maximized: mainWindow.isMaximized(), fullscreen: mainWindow.isFullScreen() };
}

// What closing vPresenter would interrupt (null: nothing): asked before closing the main window, and by the page before
// Restart & Update (the update then closes without asking again).
function closeCost() {
  const windowOpen = outputWindowsOpen();
  const overlays = overlay ? overlay.clientCount() + overlay.webCount() : 0;
  const bc = overlay ? overlay.status().broadcast : null;
  const watching = bc && bc.viewers ? Object.values(bc.viewers).reduce((a, n) => a + n, 0) : 0;
  const converting = codec ? codec.busy() : 0;
  const remotes = control ? control.connected() : 0;
  const recording = recorder ? recorder.busy() : 0;
  if (!windowOpen && !overlays && !converting && !remotes && !recording) return null;
  const detail = [];
  if (recording) detail.push("The recording stops here; what is recorded so far is kept.");
  if (remotes) detail.push("Wireless Control: " + remotes + " device" + (remotes === 1 ? " is" : "s are") + " connected and will be disconnected.");
  if (converting) detail.push("VPCodec is still converting a video; closing stops it and removes the unfinished file.");
  if (windowOpen) detail.push("Closing vPresenter also closes its output windows (Project Output, VJ Loop Output, Chroma Output, Scrolling Output), and the screen will go dark.");
  if (overlays - watching > 0) detail.push("Browser sources in OBS / vMix (" + (overlays - watching) + " connected: Lyrics, Subtitle, Project, VJ Loop or Scrolling Output) will stop showing.");
  if (watching) detail.push("Broadcast Link: " + watching + (watching === 1 ? " page is" : " pages are") + " watching over the internet and will stop showing.");
  const message = recording ? "A recording is running." : windowOpen ? "An output window is still open." : overlays ? "A browser source is still connected." : converting ? "VPCodec is still converting." : "Devices are connected through Wireless Control.";
  return { message, detail };
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#0b111b",
    show: false,
    icon: APP_ICON,
    autoHideMenuBar: true,
    // vPresenter draws its own menu bar and minimize / maximize / close buttons (they stay on screen in full screen).
    frame: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "preload.cjs")
    }
  });

  // It loads hidden behind the splash, already at its final size (maximize() would show it now), and is maximized and
  // shown once it is ready and the splash has had its 7 s; then the splash closes.
  try { mainWindow.setBounds(screen.getDisplayMatching(mainWindow.getBounds()).workArea); } catch {}
  if (screens) screens.watchMain(mainWindow);
  mainWindow.once("ready-to-show", () => {
    const left = splashWindow && !splashWindow.isDestroyed() ? SPLASH_MS - (Date.now() - (splashShownAt || Date.now())) : 0;
    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      mainWindow.maximize();
      mainWindow.show();
      if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    }, Math.max(0, left));
  });
  mainWindow.loadFile(INDEX_FILE);

  // Closing the main window also closes Project Output and stops the lyrics overlay in OBS / vMix.
  // Ask first while an output window is open or an overlay is connected.
  // Pro 1.2: the page asks (its own box: save or discard the project, and what closing would interrupt) and answers with
  // vp:close-answer. When it does not take the question within 3 s (busy, crashed), the system's box asks as before.
  mainWindow.on("close", event => {
    if (allowMainClose) return;
    const page = mainWindow.webContents;
    if (closeAsk && !closeLate) { event.preventDefault(); return; }
    if (!closeLate && !page.isCrashed() && !page.isLoadingMainFrame()) {
      event.preventDefault();
      if (mainWindow.isMinimized()) mainWindow.restore();
      closeAsk = setTimeout(() => { closeLate = true; if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close(); closeAsk = 0; closeLate = false; }, 3000);
      page.send("vp:close-ask", closeCost());
      return;
    }
    const cost = closeCost();
    if (!cost) return;
    const { message, detail } = cost;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: "warning",
      buttons: ["Keep vPresenter open", "Close vPresenter"],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: "vPresenter",
      message,
      detail: detail.join("\n")
    });
    if (choice === 0) event.preventDefault();
  });
  // Windows shutdown / sign-out must not be blocked by the question above.
  mainWindow.on("session-end", () => { allowMainClose = true; });
  mainWindow.on("closed", () => {
    mainWindow = null;
    stopGpuReader();
    if (screens) screens.stop(); // a hidden screen output (its screen gone) would keep the app running
    if (files) files.stopThumbs(); // so would the file manager's hidden thumbnail helper
    if (controlRtc) controlRtc.stop(); // and Wireless Control's live preview helper
    if (dhPrompter) dhPrompter.close(); // and DHPrompter's page
    // VPCodec only hides when it is closed; with the main window gone it must close for real, or the app keeps running.
    if (codec) {
      codec.stopAll();
      const w = codec.window();
      if (w && !w.isDestroyed()) w.destroy();
    }
  });
  // The page's own window buttons show maximized / full screen.
  for (const name of ["maximize", "unmaximize", "enter-full-screen", "leave-full-screen", "restore"]) {
    mainWindow.on(name, () => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("vp:win-state", winState()); });
  }

  // Allow the app's local Project Output, VJ Loop Output (?output=1&vj=1: Project Output without the lyrics) and
  // Chroma Output windows as native Electron windows.
  // (Lyrics Output and Subtitle Output for OBS / vMix are not windows: see electron/overlay-server.cjs.)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (CREDIT_SITES.includes(url)) { shell.openExternal(url); return { action: "deny" }; }
    try {
      const target = new URL(url);
      const isLocalApp = target.protocol === "file:";
      const isProjectOutput = target.searchParams.get("output") === "1";
      const isChromaOutput = target.searchParams.get("chroma") === "1";

      if (isLocalApp && (isProjectOutput || isChromaOutput)) {
        if (isProjectOutput && target.searchParams.has("rec")) return recorder ? { action: "allow", overrideBrowserWindowOptions: recorder.options(url) } : { action: "deny" };
        // Screen Output: only the screen asked for just before (vp:screen-send), with no frame and that screen's bounds
        const onScreen = isProjectOutput && screens ? screens.windowOptions(url) : null;
        if (onScreen) return onScreen.deny ? { action: "deny" } : { action: "allow", overrideBrowserWindowOptions: onScreen };
        return {
          action: "allow",
          overrideBrowserWindowOptions: {
            width: 1280,
            height: 720,
            minWidth: 640,
            minHeight: 360,
            backgroundColor: isChromaOutput ? "#00ff00" : target.searchParams.get("scroll") === "1" ? "#ffffff" : "#000000",
            icon: APP_ICON,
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
    if (recorder && /[?&]output=1&rec=/.test(details.url)) { recorder.created(win, details.url); return; }
    if (screens) screens.created(win, details.url);
    // Only Project Output is "the" output window (operator's preview capture, its full screen); not VJ Loop Output.
    try {
      const params = new URL(details.url).searchParams;
      if (params.get("output") !== "1" || params.get("vj") === "1" || params.get("scroll") === "1") return;
    } catch (error) { return; }
    outputWindow = win;
    win.on("closed", () => { if (outputWindow === win) outputWindow = null; if (controlRtc) controlRtc.update(); });
    if (controlRtc) setTimeout(() => controlRtc.update(), 700); // the phones' live preview moves to it
  });

  return mainWindow;
}

// Pro 1.4: other programs that keep the processor busy took the turns of the pictures (measured with 6 of 8 threads busy: a
// column change at 31 pictures a second, 82 with this). The shell, the page's process (all windows) and the graphics process
// go one step above normal, as other live video programs do. Chromium sets the page's back when a window is covered or
// shown again, so it is looked at every few seconds. The helper windows (thumbnails, VPCodec) stay normal.
function keepAhead() {
  const above = os.constants.priority.PRIORITY_ABOVE_NORMAL, pids = [process.pid];
  try { if (mainWindow && !mainWindow.isDestroyed()) pids.push(mainWindow.webContents.getOSProcessId()); } catch {}
  for (const m of app.getAppMetrics()) if (m.type === "GPU" || m.serviceName === "audio.mojom.AudioService") pids.push(m.pid);
  for (const pid of pids) try { if (pid && os.getPriority(pid) > above) os.setPriority(pid, above); } catch {}
}
app.whenReady().then(() => { keepAhead(); setInterval(keepAhead, 4000); });
// Chromium holds saved settings back from the disk for minutes when a page saves often: a power cut lost all of it.
const keepSaved = () => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.session.flushStorageData(); } catch {} };
app.whenReady().then(() => setInterval(keepSaved, 5000));

// The main window and its output windows share one renderer process, so a single crash
// (for example a video decoder failure) freezes the controls and the projector together.
// Reload any window whose page died; the playlist, live lyric and VJ loop come back from saved state.
const recentReloads = new WeakMap();
app.on("render-process-gone", (event, contents, details) => {
  if (recorder && mainWindow && !mainWindow.isDestroyed() && contents === mainWindow.webContents) recorder.endAll(); // keep what was recorded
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
  const olderCheck = Promise.resolve(null); // Pro has its own profile, so 2.0 (or older) may be open beside it
  app.whenReady().then(async () => {
    gpuInfo().catch(() => {}); // the graphics chip's name, for Performance Check
    const older = await olderCheck;
    if (older) {
      dialog.showMessageBoxSync({
        type: "warning",
        buttons: ["OK"],
        noLink: true,
        title: "vPresenter",
        message: older + " is already open.",
        detail: "Only one vPresenter can run at a time. Use the one that is open, or close it and then open vPresenter again."
      });
      app.quit();
      return;
    }
    await bringLibrary({ home: app.getPath("home"), proHome: vpHomeDir() });
    // The scrolling lyrics' font (scroll-fonts.cjs), fetched now so it is there before the first song scrolls
    const scrollFonts = createScrollFonts({ dir: path.join(app.getPath("userData"), "scroll-fonts"), fetch: (url, o) => net.fetch(url, o) });
    protocol.handle("vp-font", async req => {
      const data = await scrollFonts.read(new URL(req.url).pathname.slice(1));
      return new Response(data, { status: data ? 200 : 404, headers: { "Content-Type": "font/ttf", "Access-Control-Allow-Origin": "*" } });
    });
    scrollFonts.read("bold.ttf"); scrollFonts.read("regular.ttf");
    // Lyrics overlay for OBS / vMix. Started with the app so a source in OBS connects without opening anything.
    // --vp-overlay-port=N picks another port (the break tests use their own).
    overlay = createOverlayServer({
      scrollFont: scrollFonts.serve,
      indexFile: INDEX_FILE,
      settingsFile: path.join(app.getPath("userData"), "overlay.json"),
      // OBS text file (Lyrics Output > OBS text): written only after it is turned on. --vp-text-dir moves it (tests).
      textDir: app.commandLine.getSwitchValue("vp-text-dir") || vpHomeDir(),
      port: Number(app.commandLine.getSwitchValue("vp-overlay-port")) || 0,
      onStatus: status => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("overlay:status", status);
      },
      // 2.0 browser Project Output / VJ Loop Output: a page asks for the current state; loop videos come from the
      // main window's loop store (IndexedDB), one piece at a time.
      onWebRequest: () => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("vp:web-request");
      },
      readMedia: (id, start, end, low) => askMainWindow("vp:web-media", { id, start, end, low: low === true })
    });
    // 2.0.9 Broadcast Link: the same outputs over the internet through a Cloudflare Tunnel (electron/broadcast.cjs).
    // Test switches: --vp-broadcast-test (no tunnel: the link is a local stand-in), --vp-broadcast-port=N (7360 by default).
    broadcast = createBroadcast({
      overlay,
      settingsFile: path.join(app.getPath("userData"), "broadcast.json"),
      configFile: path.join(app.getPath("userData"), "broadcast-cloudflared.yml"),
      binary: app.isPackaged ? path.join(process.resourcesPath, "cloudflared", "cloudflared.exe") : path.join(__dirname, "..", "vendor", "cloudflared", "cloudflared.exe"),
      port: Number(app.commandLine.getSwitchValue("vp-broadcast-port")) || 0,
      test: app.commandLine.hasSwitch("vp-broadcast-test"),
      safeStorage
    });
    // New songs from DHPrompter
    dhPrompter = createDhPrompter({
      file: path.join(app.getPath("userData"), "dhn-songs.json"),
      libraryFile: path.join(__dirname, "..", "assets", "library-index.js"),
      version: app.getVersion(),
      onState: state => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("songs:state", state); }
    });
    ipcMain.handle("songs:do", (event, what) => fromMainWindow(event) && ["state", "songs", "check", "signIn", "signOut"].includes(what) ? dhPrompter[what]() : null);
    const fromMainWindow = event => mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents;
    ipcMain.handle("broadcast:set", (event, on) => !fromMainWindow(event) ? broadcast.info() : on === true ? broadcast.start() : broadcast.stop());
    ipcMain.handle("broadcast:new-link", event => fromMainWindow(event) ? broadcast.newLink() : broadcast.info());
    ipcMain.handle("broadcast:low", (event, on) => fromMainWindow(event) ? broadcast.setLow(on === true) : broadcast.info());
    ipcMain.handle("broadcast:own", (event, cfg) => fromMainWindow(event) && cfg && typeof cfg === "object"
      ? broadcast.setOwn({ use: cfg.use === true, host: String(cfg.host || "").slice(0, 260), token: String(cfg.token || "").slice(0, 4000), clear: cfg.clear === true })
      : broadcast.info());
    ipcMain.on("vp:close-ack", event => { if (fromMainWindow(event)) { clearTimeout(closeAsk); closeAsk = 0; } });
    ipcMain.on("vp:close-answer", (event, ok) => { if (fromMainWindow(event) && ok === true) { allowMainClose = true; mainWindow.close(); } });
    ipcMain.on("overlay:publish", (event, message) => { if (fromMainWindow(event)) overlay.publish(message); });
    ipcMain.on("web:publish", (event, message) => { if (fromMainWindow(event)) overlay.publishOutput(message); });
    ipcMain.on("vp:answer", (event, id, value) => {
      const done = fromMainWindow(event) && pendingAsks.get(id);
      if (done) done(value);
    });
    ipcMain.handle("overlay:status", () => overlay.status());
    ipcMain.handle("overlay:set-lan", (event, on) => fromMainWindow(event) ? overlay.setLan(on === true) : overlay.status());
    ipcMain.handle("vp:copy-text", (event, text) => { if (fromMainWindow(event)) clipboard.writeText(String(text).slice(0, 1000)); });
    ipcMain.handle("overlay:set-text-file", (event, on) => fromMainWindow(event) ? overlay.setTextFile(on === true) : overlay.status());
    ipcMain.handle("vp:show-text-file", event => {
      const file = overlay.status().textFilePath;
      if (fromMainWindow(event) && file) shell.showItemInFolder(file);
    });
    // The page's own window buttons.
    ipcMain.handle("vp:win", (event, action) => {
      if (!fromMainWindow(event)) return null;
      if (action === "minimize") mainWindow.minimize();
      else if (action === "maximize") {
        if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
        else if (mainWindow.isMaximized()) mainWindow.unmaximize();
        else mainWindow.maximize();
      } else if (action === "fullscreen") mainWindow.setFullScreen(!mainWindow.isFullScreen());
      else if (action === "close") mainWindow.close();
      return winState();
    });
    ipcMain.handle("vp:perf", event => fromMainWindow(event) ? perfSnapshot() : null);
    ipcMain.handle("vp:gpu", event => fromMainWindow(event) ? gpuInfo() : null);
    ipcMain.handle("vp:gpu-set", async (event, choice) => {
      if (!fromMainWindow(event)) return null;
      await fsp.writeFile(GPU_FILE, JSON.stringify({ gpu: choice === "saving" ? "saving" : "performance" }));
      return gpuInfo();
    });
    // Operator's preview: a capture id for the Project Output page that only the main window can use (valid 10 s),
    // with the page size, so the capture is never larger than the page (a larger one makes Chromium render it at a higher
    // resolution just for the capture).
    // Project Output fullscreen. The output page sends its own fullscreen requests (double-click) here, through the main
    // window's bridge: while the operator's preview captures the window, Chromium would show the page's HTML fullscreen
    // "within the tab", drawn at the capture's small size and stretched over the screen. The window's real fullscreen
    // (the same as F11) keeps the page at the screen's full resolution.
    ipcMain.handle("vp:output-fullscreen", (event, on) => {
      if (!fromMainWindow(event) || !outputWindow || outputWindow.isDestroyed()) return null;
      if (screens && screens.isScreenWindow(outputWindow)) return true; // on a screen it already fills that screen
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
    overlayStarting = overlay.start();
    broadcast.boot().catch(() => {});

    // VPCodec (2.0) in its own window, and files the main window reads (converted loops, the file manager).
    codec = createCodec({
      getMainWindow: () => mainWindow,
      icon: APP_ICON,
      preload: path.join(__dirname, "vpcodec-preload.cjs"),
      fallbackDir: vpHomeDir,
      // vpcodec.exe (2.0.14, native/vpcodec): bundled by build.extraResources; in the source folder,
      // vendor/vpcodec (tools/vpcodec/build.mjs) or cargo's own output
      binary: () => app.isPackaged
        ? path.join(process.resourcesPath, "vpcodec", "vpcodec.exe")
        : [path.join(__dirname, "..", "vendor", "vpcodec", "vpcodec.exe"), path.join(__dirname, "..", "native", "vpcodec", "target", "release", "vpcodec.exe")].find(f => require("node:fs").existsSync(f)) || ""
    });
    ipcMain.handle("vp:codec-open", (event, html) => { if (fromMainWindow(event)) codec.open(html); });
    // File manager (2.0): the Desktop and the vPresenter Project folder in the panel under the playlist.
    files = createFiles({ getMainWindow: () => mainWindow, isMainSender: fromMainWindow, homeDir: vpHomeDir });
    ipcMain.handle("vp:read-file", async (event, file) => {
      if (!fromMainWindow(event)) throw new Error("not allowed");
      file = String(file || "");
      if (!path.isAbsolute(file)) throw new Error("not a full path");
      return fsp.readFile(file);
    });

    // Wireless Control (2.0): off until the operator turns it on (Control menu); tests keep it on this computer.
    controlRtc = createControlRtc({ getSource: rtcSource });
    // 2.0.18: what a phone asks the main window for (songs, presets, adding a VJ loop it sent), with an answer
    const asks = new Map();
    let askId = 0;
    const askForPhone = (command, ms = 20000) => new Promise(resolve => {
      if (!mainWindow || mainWindow.isDestroyed()) return resolve({ ok: false, error: "vPresenter is not ready. Try again." });
      const id = ++askId;
      const timer = setTimeout(() => { asks.delete(id); resolve({ ok: false, error: "vPresenter did not answer. Try again." }); }, ms);
      asks.set(id, answer => { clearTimeout(timer); asks.delete(id); resolve(answer); });
      mainWindow.webContents.send("control:ask", { id, command });
    });
    ipcMain.on("control:answer", (event, id, answer) => {
      const done = fromMainWindow(event) && asks.get(id);
      if (done) done(answer && typeof answer === "object" ? answer : { ok: false, error: "vPresenter could not do that." });
    });
    ipcMain.handle("control:upload-read", (event, id, off, len) => { if (!fromMainWindow(event)) throw new Error("not allowed"); return control.readUpload(id, off, len); });
    control = createControlServer({
      scrollFont: scrollFonts.serve,
      settingsFile: path.join(app.getPath("userData"), "control.json"),
      pageFile: path.join(__dirname, "control.html"),
      iconFile: APP_ICON,
      port: Number(app.commandLine.getSwitchValue("vp-control-port")) || 0,
      host: app.commandLine.getSwitchValue("vp-control-host") || "0.0.0.0",
      onStatus: status => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("control:status", status); },
      onCommand: command => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("control:command", command); },
      onAsk: askForPhone,
      low: () => !!(broadcast && broadcast.info().low),
      uploadDir: path.join(app.getPath("userData"), "control-uploads"),
      capture: capturePreview,
      rtc: controlRtc
    });
    ipcMain.handle("control:status", () => control.status());
    // the live preview's connections (frame rate, size, codec per phone): for Performance Check and the tests
    ipcMain.handle("control:rtc-stats", event => fromMainWindow(event) && controlRtc ? controlRtc.stats() : null);
    ipcMain.handle("control:set-on", (event, on) => fromMainWindow(event) ? control.setOn(on === true) : control.status());
    ipcMain.handle("control:release", (event, role) => fromMainWindow(event) ? control.release(String(role)) : control.status());
    ipcMain.handle("control:renew", (event, role) => fromMainWindow(event) ? control.renew(String(role)) : control.status());
    ipcMain.on("control:publish", (event, json) => { if (fromMainWindow(event)) control.publish(json); });
    ipcMain.on("control:thumbs", (event, list) => { if (fromMainWindow(event)) control.setThumbs(list); });
    // where the picture is: the stage in the main window, and the 16:9 screen inside the Project Output window
    ipcMain.on("control:stage", (event, places) => {
      if (!fromMainWindow(event)) return;
      const rect = r => r && r.width > 10 && r.height > 10 ? { x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.round(r.width), height: Math.round(r.height) } : null;
      controlStageRect = rect(places && places.stage);
      controlOutputRect = rect(places && places.output);
      if (controlRtc) controlRtc.update();
    });
    control.start();
    // Broadcast Link (2.0.10): the same control links from anywhere, at <link>/control/<key>
    overlay.setControlLink((req, res, p) => control.handleLink(req, res, p));

    // Screen Output (2.0). --vp-test-screens: stand-in screens inside the main window's screen (tests).
    screens = createScreens({ getMainWindow: () => mainWindow, isMainSender: fromMainWindow, icon: APP_ICON, testMode: app.commandLine.hasSwitch("vp-test-screens") });

    feeds = createFeeds({ getMainWindow: () => mainWindow, isMainSender: fromMainWindow });
    recorder = createRecorder({ getMainWindow: () => mainWindow, isMainSender: fromMainWindow, homeDir: vpHomeDir });
    app.on("will-quit", () => recorder.endAll());

    // Updates (2.0): GitHub releases, downloaded in the background, installed on Restart & Update or at the next close.
    let updatePage = "";
    try { updatePage = require("../package.json").updatePage || ""; } catch (e) {}
    createUpdates({
      getMainWindow: () => mainWindow, isMainSender: fromMainWindow, page: updatePage,
      feed: app.commandLine.getSwitchValue("vp-update-feed"), cacheDir: app.commandLine.getSwitchValue("vp-update-cache"),
      beforeInstall: () => { allowMainClose = true; }, getBusy: closeCost
    });

    createSplashWindow();
    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });
}

app.on("will-quit", () => { stopGpuReader(); if (feeds) feeds.stop(); if (broadcast) broadcast.close(); if (overlay) overlay.close(); if (control) control.close(); if (codec) codec.stopAll(); if (files) files.stop(); });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

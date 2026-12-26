"use strict";
// vPresenter updates (2.0), as vSplits does it: new versions are GitHub releases of aquilaBLTZR/ValPresent, with the
// files electron-builder makes for its "publish" setting (latest.yml, the installer and its .blockmap).
// The installed app checks 8 s after it opens and every 4 hours, downloads a new version in the background (only the
// changed parts when it can) and installs it when the operator clicks Restart & Update, or by itself the next time
// vPresenter is closed. The portable .exe cannot replace itself: it only says a new version is out and links to the
// download page. Run from the source folder (npm start) there is nothing to update.
// 2.0.3: "Update automatically" (the update window's checkbox, Settings > Update Automatically), update.json in the profile:
// { auto, skip, remindAt }. auto (the default, as in 2.0) downloads by itself; off, a new version only says it is there
// (state "available", the page's pop-up: Download Now / Remind Me Tomorrow / Skip This Version); skip is a version not to
// offer again, remindAt the time before which nothing is offered. A manual check still finds a skipped version.
// Test switches: --vp-update-feed=<url> (a local feed, also from the source folder) with --vp-update-cache=<dir> (where its
// download goes). A test copy never installs: Restart & Update only records the request, and nothing installs on quit.
const { app, ipcMain, shell } = require("electron");
const fs = require("fs");
const path = require("path");

// GitHub release notes arrive as HTML: plain text only (the page shows them with textContent).
function plainNotes(n) {
  if (Array.isArray(n)) n = n.map(x => (x && x.note) || "").join("\n");
  return String(n || "")
    .replace(/^#+ +/gm, "").replace(/^- +/gm, "• ").replace(/\*\*/g, "") // Pro's notes come as Markdown, in latest.yml
    .replace(/<li[^>]*>/gi, "• ").replace(/<br\s*\/?>|<\/(p|li|h\d|div|ul|ol)>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
}
const firstLine = e => String((e && e.message) || e || "").split("\n")[0].slice(0, 300);

function createUpdates({ getMainWindow, isMainSender, page, feed, cacheDir, beforeInstall, getBusy }) {
  const TEST = !!feed;
  const PORTABLE = !!process.env.PORTABLE_EXECUTABLE_FILE;
  let updater = null, checking = null, sentAt = 0;
  const PREFS = path.join(app.getPath("userData"), "update.json");
  const prefs = { auto: true, skip: "", remindAt: 0 };
  try {
    const p = JSON.parse(fs.readFileSync(PREFS, "utf8"));
    if (typeof p.auto === "boolean") prefs.auto = p.auto;
    if (typeof p.skip === "string") prefs.skip = p.skip.slice(0, 40);
    if (Number.isFinite(p.remindAt)) prefs.remindAt = p.remindAt;
  } catch (e) {}
  const savePrefs = () => { try { fs.writeFileSync(PREFS, JSON.stringify(prefs)); } catch (e) { console.error("update.json", e); } };
  // state: idle | checking | latest | available (portable, or waiting for Download Now) | downloading | ready | error | unsupported
  const upd = { supported: false, portable: PORTABLE, test: TEST, current: app.getVersion(), state: "idle", version: null, notes: "",
    percent: 0, size: 0, error: "", page: page || "", checkedAt: 0, installRequested: false,
    auto: prefs.auto, skip: prefs.skip, remindAt: prefs.remindAt };
  const syncPrefs = () => { upd.auto = prefs.auto; upd.skip = prefs.skip; upd.remindAt = prefs.remindAt; };

  function send(force) {
    const now = Date.now();
    if (!force && now - sentAt < 250) return; // progress comes many times a second
    sentAt = now;
    const w = getMainWindow();
    if (w && !w.isDestroyed()) w.webContents.send("vp:update", upd);
  }

  function setup() {
    // Pro's own feed (package.json build.publish): the release "pro-update", which holds only the newest Pro installer and its
    // latest.yml. Never the repository's latest release: that is vPresenter 2.0's, and neither may replace the other.
    if (!app.isPackaged && !TEST) { upd.state = "unsupported"; return; }
    try { updater = require("electron-updater").autoUpdater; } catch (e) { console.error("updater", e); upd.state = "unsupported"; return; }
    if (TEST) {
      // the test feed and its own download folder, inside the test profile (never %LOCALAPPDATA%\vpresenter-updater)
      const dir = cacheDir || path.join(app.getPath("userData"), "updater-test");
      fs.mkdirSync(dir, { recursive: true });
      const yml = path.join(dir, "app-update-test.yml");
      fs.writeFileSync(yml, "provider: generic\nurl: " + JSON.stringify(String(feed)) + "\nupdaterCacheDirName: cache\n");
      updater.forceDevUpdateConfig = true;
      updater.updateConfigPath = yml;
      Object.defineProperty(updater.app, "baseCachePath", { value: dir, configurable: true });
    }
    upd.supported = true;
    updater.autoDownload = !PORTABLE && prefs.auto;
    updater.autoInstallOnAppQuit = !PORTABLE && !TEST;
    updater.allowPrerelease = false;
    updater.allowDowngrade = false;
    updater.logger = null;
    updater.on("checking-for-update", () => { if (upd.state !== "downloading" && upd.state !== "ready") { upd.state = "checking"; upd.error = ""; send(true); } });
    updater.on("update-available", info => {
      upd.version = info.version; upd.notes = plainNotes(info.releaseNotes); upd.percent = 0; upd.error = "";
      upd.size = (info.files || []).reduce((a, f) => a + (f.size || 0), 0);
      // without "Update automatically" it waits for the operator's Download Now
      upd.state = PORTABLE || !updater.autoDownload ? "available" : "downloading";
      send(true);
    });
    updater.on("update-not-available", () => { upd.state = "latest"; upd.version = null; upd.error = ""; send(true); });
    updater.on("download-progress", p => { upd.state = "downloading"; upd.percent = Math.max(0, Math.min(100, p.percent || 0)); if (p.total) upd.size = p.total; send(false); });
    updater.on("update-downloaded", info => {
      upd.state = "ready"; upd.percent = 100; upd.version = info.version;
      if (info.releaseNotes) upd.notes = plainNotes(info.releaseNotes);
      send(true);
    });
    updater.on("error", e => {
      // a failed download is tried again at the next check; say so only while the operator is looking (the dialog)
      upd.state = "error"; upd.error = firstLine(e); send(true);
    });
    setTimeout(() => check(false), TEST ? 1500 : 8000);
    setInterval(() => check(false), 4 * 3600 * 1000);
  }

  async function check(manual) {
    if (!updater) { upd.state = "unsupported"; return upd; }
    if (upd.state === "ready" || upd.state === "downloading") return upd; // already on its way
    if (checking) { await checking; return upd; }
    checking = (async () => {
      try { await updater.checkForUpdates(); } catch (e) {
        // offline or GitHub out of reach: an error only when the operator asked, otherwise quiet until the next check
        upd.state = manual ? "error" : "idle";
        upd.error = firstLine(e);
        send(true);
      } finally { upd.checkedAt = Date.now(); checking = null; }
    })();
    await checking;
    return upd;
  }

  ipcMain.handle("vp:update-state", event => isMainSender(event) ? upd : null);
  ipcMain.handle("vp:update-check", async event => isMainSender(event) ? check(true) : null);
  // Download Now (without "Update automatically")
  ipcMain.handle("vp:update-download", event => {
    if (!isMainSender(event) || !updater || PORTABLE || upd.state !== "available") return false;
    upd.state = "downloading"; upd.percent = 0; upd.error = ""; send(true);
    updater.downloadUpdate().catch(e => { upd.state = "error"; upd.error = firstLine(e); send(true); });
    return true;
  });
  // the operator's choices: { auto: bool } | { skip: version } | { remind: true (24 h) | false }
  ipcMain.handle("vp:update-prefs", (event, p) => {
    if (!isMainSender(event)) return null;
    p = p && typeof p === "object" ? p : {};
    if (typeof p.auto === "boolean") { prefs.auto = p.auto; if (updater) updater.autoDownload = !PORTABLE && p.auto; }
    if (typeof p.skip === "string") prefs.skip = p.skip.slice(0, 40);
    if (p.remind === true) prefs.remindAt = Date.now() + 24 * 3600 * 1000;
    else if (p.remind === false) prefs.remindAt = 0;
    savePrefs(); syncPrefs(); send(true);
    return upd;
  });
  // tests only (the stand-in feed): back to before any check, so one run can try both ways
  if (TEST) ipcMain.handle("vp:update-test", (event, what) => {
    if (!isMainSender(event)) return null;
    if (what === "reset" && upd.state !== "downloading") {
      Object.assign(upd, { state: "idle", version: null, notes: "", percent: 0, size: 0, error: "", installRequested: false }); send(true);
    }
    return upd;
  });
  ipcMain.handle("vp:update-install", event => {
    if (!isMainSender(event) || upd.state !== "ready" || !updater) return false;
    if (TEST) { upd.installRequested = true; send(true); return "test"; }
    if (beforeInstall) beforeInstall(); // the operator has agreed in the page: no second "are you sure" on close
    // silent install, then vPresenter opens again
    setImmediate(() => updater.quitAndInstall(true, true));
    return true;
  });
  // what a restart would interrupt now (outputs, OBS / vMix sources, VPCodec, phones), so the page can ask first
  ipcMain.handle("vp:update-busy", event => isMainSender(event) && getBusy ? getBusy() : null);
  ipcMain.handle("vp:update-page", event => { if (isMainSender(event) && upd.page) shell.openExternal(upd.page); return !!upd.page; });

  setup();
  return { state: () => upd, check };
}

module.exports = { createUpdates };

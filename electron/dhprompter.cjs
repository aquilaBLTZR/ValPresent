// New songs from DHPrompter (with their team's OK): each person signs in once, on DHPrompter's own page, in a window of its own.
// From then on that page is opened out of sight at the start and every 15 minutes. It brings its own copy of the songs up to date,
// as it does in a browser; the song texts are read from that copy, the window is closed, and what differs from the library that
// comes with vPresenter is kept in the profile (dhn-songs.json) for the song search (feature file songsync.js).
// Nothing is written to DHPrompter, vPresenter never sees the password, and a check does not show the person as online there.
// --vp-dhp-url=<address> (tests): a stand-in page.
// shortcut: this needs DHPrompter's page as it is now (READ below); if their site changes, checks end with an error until this file follows.
const { app, BrowserWindow, session } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { songsOf, tagger } = require("./dhn-songs.cjs");

const SITE = app.commandLine.getSwitchValue("vp-dhp-url") || "https://dhnprompter.web.app/";
const EVERY = 15 * 60000, LIMIT = 90000;
const FIELDS = ["id", "title", "content", "english_content", "portuguese_content", "spanish_content", "multi_content"];
// Runs in DHPrompter's song page: {user, sig, rows}. Its listener for new changes starts when its songs are up to date.
const READ = old => `(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), all = (db, store) => new Promise((ok, no) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  try { if (await Promise.race([authReady.then(() => 1), wait(5000)]) !== 1) return {}; if (!firebase.auth().currentUser) return { user: false }; if (!changelogUnsubscribe) return {}; } catch { return {}; }
  if (!(await indexedDB.databases()).some(d => d.name === "prompterDB")) return {};
  const db = await new Promise((ok, no) => { const r = indexedDB.open("prompterDB"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  try {
    const songs = await all(db, "prompters"), at = v => v && v.seconds != null ? new Date(v.seconds * 1000).toISOString() : null;
    const rows = songs.map(s => ({ ...Object.fromEntries(${JSON.stringify(FIELDS)}.filter(k => typeof s[k] === "string").map(k => [k, s[k]])), modified: at(s.modification_date) }));
    const sig = rows.length + " " + (await crypto.subtle.digest("SHA-1", new TextEncoder().encode(JSON.stringify(rows))).then(b => [...new Uint8Array(b)].join("")));
    return { user: true, sig, rows: sig === ${JSON.stringify(old)} ? null : rows };
  } finally { db.close(); }
})()`;

function createDhPrompter({ file, libraryFile, version, onState }) {
  let kept = { on: false, at: 0, sig: "", version: "", count: 0, songs: [] };
  try { kept = { ...kept, ...JSON.parse(fs.readFileSync(file, "utf8")) }; } catch {}
  let win = null, busy = false, error = "";
  const state = () => ({ on: kept.on, at: kept.at, count: kept.count, busy, signing: !!win && win.isVisible(), error });
  const tell = () => onState(state());
  const keep = () => { try { fs.writeFileSync(file + ".part", JSON.stringify(kept)); fs.renameSync(file + ".part", file); } catch (e) { console.error("DHPrompter songs:", e.message); } };
  const own = () => {
    const s = session.fromPartition("persist:dhprompter");
    s.setPermissionRequestHandler((contents, permission, answer) => answer(false));
    s.removeAllListeners("will-download"); s.on("will-download", event => event.preventDefault());
    s.webRequest.onBeforeRequest({ urls: ["*://*.firebasedatabase.app/*", "ws://*.firebasedatabase.app/*", "wss://*.firebasedatabase.app/*"] }, (details, answer) => answer({ cancel: true })); // who is online there
    return s;
  };

  // What the library that comes with the app does not have, or has with other words.
  function compare(rows) {
    const library = JSON.parse(fs.readFileSync(libraryFile, "utf8").replace(/^[^[]*/, "").replace(/;\s*$/, ""));
    const have = new Map(library.map(x => [x.title.toUpperCase(), x.lines.join("\n")])), songs = new Set();
    let tag = null;
    kept.songs = songsOf(rows).filter(x => have.get(x.title.toUpperCase()) !== x.lines.join("\n")).map(({ title, lines, g, song, language }) => {
      songs.add(song.id);
      if (language === "multi") g ||= (tag ||= tagger(library))(lines, title);
      return { title, lines, ...(g ? { g } : {}) };
    });
    kept.count = songs.size;
  }

  async function run(show) {
    if (win) { if (show) { win.show(); win.focus(); } } else await open(show);
    return state();
  }
  async function open(show) {
    error = "";
    const w = win = new BrowserWindow({ show, width: 1000, height: 760, title: "DHPrompter", autoHideMenuBar: true, webPreferences: { session: own(), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    const page = w.webContents, inside = url => url.startsWith(SITE);
    w.setMenu(null); page.setAudioMuted(true);
    page.setWindowOpenHandler(() => ({ action: "deny" }));
    page.on("will-navigate", (event, url) => { if (!inside(url)) event.preventDefault(); });
    busy = !show; tell();
    const end = Date.now() + LIMIT; let late = end;
    try {
      await w.loadURL(SITE + (show ? "" : "text-prompter/")).catch(e => { if (!/ERR_ABORTED/.test(e.message)) throw new Error("offline"); }); // aborted: the page went on to another one
      for (;;) {
        await new Promise(r => setTimeout(r, 1500));
        if (w.isDestroyed()) return; // closed by the person
        const songPage = page.getURL().startsWith(SITE + "text-prompter");
        if (w.isVisible() && songPage) { w.hide(); busy = true; late = Date.now() + LIMIT; tell(); }
        if (!w.isVisible() && Date.now() > late) throw new Error("late");
        const r = songPage ? await page.executeJavaScript(READ(kept.version === version ? kept.sig : "")).catch(() => ({})) : {};
        if (r.user === false) { if (kept.on) { kept.on = false; keep(); error = "signed out"; } return; }
        if (!r.sig) continue;
        if (r.rows) { compare(r.rows); kept.sig = r.sig; kept.version = version; }
        kept.on = true; kept.at = Date.now(); keep();
        return;
      }
    } catch (e) { error = e.message === "offline" ? "offline" : "late"; if (error === "late") console.error("DHPrompter songs:", e.message); }
    finally { if (!w.isDestroyed()) w.destroy(); win = null; busy = false; tell(); }
  }

  const check = () => kept.on ? run(false) : Promise.resolve(state());
  setTimeout(check, 20000); setInterval(check, EVERY);
  return {
    state, check, signIn: () => { run(true); return state(); }, songs: () => kept.songs,
    // The songs stay; the sign-in and DHPrompter's own copy go.
    signOut: async () => { if (win && !win.isDestroyed()) win.destroy(); kept.on = false; kept.sig = ""; error = ""; keep(); await session.fromPartition("persist:dhprompter").clearStorageData(); tell(); return state(); },
    close: () => { if (win && !win.isDestroyed()) win.destroy(); }
  };
}

module.exports = { createDhPrompter };

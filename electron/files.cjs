// File manager (2.0): the panel under the playlist. Its DESKTOP side starts on the computer's drives: the Desktop folder
// first, then every drive (C:, D:, and any SSD, HDD, USB disk or stick or SD card, which show up within about 3 s of being
// plugged in and go when removed; network drives are left out). Its PROJECT side is the open playlist's own folder in the
// vPresenter Project folder (C:\Users\<name>\vPresenter\Project\<playlist name>, vp:fm-project; those folders are made, and
// renamed with their playlist, only from there, never by the file manager's own actions). The main window lists, watches, renames, copies and moves files there; deleting sends them
// to the Recycle Bin (a removable drive has none: the panel warns first), and Undo puts them back from there. Changes stay on those drives and folders, and
// never touch Windows, the program folders, AppData, a drive itself, the system items at a drive's top, or the user's
// own folders themselves (Users, the profile, Desktop, Documents, Downloads, Music, Pictures, Videos). Items Windows
// hides (hidden attribute) are not listed, as in Explorer.
const { ipcMain, shell, app } = require("electron");
const fs = require("node:fs");
const fsp = fs.promises;
const path = require("node:path");
const os = require("node:os");
const { execFile } = require("node:child_process");
const { createThumbs } = require("./thumbs.cjs");

const PC = "::pc"; // the DESKTOP side's top: the Desktop folder and the drives
const DRIVE_TYPES = { 2: "removable", 3: "fixed", 5: "cd", 6: "ram" }; // Win32_LogicalDisk.DriveType (4 = network: left out)
const DRIVE_NAMES = { fixed: "Local Disk", external: "External Disk", removable: "Removable Disk", cd: "CD / DVD", ram: "RAM Disk" };
// at the top of a drive: Windows' own items, which are never renamed, moved or deleted from here
const SYSTEM_TOP = /^(\$.*|system volume information|recovery|boot|bootmgr|bootnxt|bootsect\.bak|pagefile\.sys|hiberfil\.sys|swapfile\.sys|dumpstack\.log(\.tmp)?|config\.msi|documents and settings|perflogs|users|windows|program files|program files \(x86\)|programdata|onedrivetemp|msocache)$/i;

const BAD_NAME = /[\\/:*?"<>|\u0000-\u001f]/;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const HIDDEN = /^(desktop\.ini|thumbs\.db|\.ds_store)$/i;

function createFiles({ getMainWindow, isMainSender, homeDir }) {
  // Test switches (tests use folders inside their own profile): --vp-desktop-dir is the Desktop folder,
  // --vp-project-dir the Project folder, --vp-drives-dir a folder whose folders stand in for drives (a name with "SD" or
  // "USB" in it is a removable drive). With --vp-desktop-dir alone the DESKTOP side is that one folder, as before 2.0's
  // drive list.
  const sw = name => app.commandLine.getSwitchValue(name);
  const fixed = {
    desktop: sw("vp-desktop-dir") ? path.resolve(sw("vp-desktop-dir")) : "",
    project: sw("vp-project-dir") ? path.resolve(sw("vp-project-dir")) : "",
    drives: sw("vp-drives-dir") ? path.resolve(sw("vp-drives-dir")) : ""
  };
  const driveMode = !!fixed.drives || !fixed.desktop;
  const deskDir = () => fixed.desktop || app.getPath("desktop");
  // The Project folder is in C:\Users\<name>\vPresenter (main.cjs, vpHomeDir), not Documents, where Windows Security's
  // Controlled folder access refuses the writes of apps it does not know (moveProject copies the old one over).
  const vpHome = homeDir || (() => path.join(app.getPath("home"), "vPresenter"));
  const projectDir = () => fixed.project || path.join(vpHome(), "Project");
  const roots = () => ({ desktop: driveMode ? PC : deskDir(), project: projectDir() });
  const norm = p => path.resolve(String(p || "")).replace(/[\\/]+$/, "").toLowerCase();
  const within = (p, dir) => { const n = norm(p), d = norm(dir); return n === d || n.startsWith(d + path.sep); };

  // ---- drives (the DESKTOP side's list) ----
  let drives = []; // { name, path, dir:true, drive:type, size, free, mtime:0 }
  let present = new Set(), sig = null;
  const details = new Map(); // "C:\\" -> { type, label }, from Windows when the set of drives changes
  const network = new Set(), checking = new Set(); // letters not polled: network drives, and checks still running
  async function driveRoots() {
    if (fixed.drives) {
      let ents = [];
      try { ents = await fsp.readdir(fixed.drives, { withFileTypes: true }); } catch {}
      return ents.filter(e => e.isDirectory()).map(e => path.join(fixed.drives, e.name)).sort();
    }
    // each letter gets 1.5 s: a drive that is slow to answer (a sleeping disk, a card reader) keeps its place until it does
    const found = [];
    await Promise.all("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(L => new Promise(done => {
      const r = L + ":\\";
      if (network.has(L)) return done();
      if (checking.has(L)) { if (present.has(r)) found.push(r); return done(); }
      checking.add(L);
      let over = false;
      const timer = setTimeout(() => { over = true; if (present.has(r)) found.push(r); done(); }, 1500);
      fsp.access(r).then(() => { if (!over) found.push(r); }, () => {}).finally(() => {
        checking.delete(L); clearTimeout(timer); if (!over) done();
      });
    })));
    return found.sort();
  }
  // drive types and labels from Windows (PowerShell, about a second; only when drives come or go). Windows calls a USB
  // hard disk or SSD "fixed": the letters on a USB disk (BusType 7) come back too, and show as "External Disk".
  function windowsDrives() {
    return new Promise(resolve => {
      execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
        "[Console]::OutputEncoding=[Text.Encoding]::UTF8;$d=@(Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,DriveType,VolumeName);" +
        "$u=@();try{$k=@{};Get-CimInstance -Namespace root/Microsoft/Windows/Storage MSFT_Disk | ForEach-Object {$k[[int]$_.Number]=[int]$_.BusType};" +
        "$u=@(Get-CimInstance -Namespace root/Microsoft/Windows/Storage MSFT_Partition | Where-Object {$_.DriveLetter -and $k[[int]$_.DiskNumber] -eq 7} | ForEach-Object {[string]$_.DriveLetter})}catch{};" +
        "@{d=$d;usb=$u} | ConvertTo-Json -Compress -Depth 3"],
        { windowsHide: true, timeout: 15000 }, (err, out) => {
          try {
            const j = JSON.parse(String(out || "").trim() || "{}"), d = j.d || [];
            resolve({ list: Array.isArray(d) ? d : [d], usb: new Set([].concat(j.usb || []).map(x => String(x).toUpperCase())) });
          } catch { resolve({ list: [], usb: new Set() }); }
        });
    });
  }
  async function loadDetails() {
    const { list, usb } = await windowsDrives();
    if (list.length) details.clear();
    for (const x of list) {
      const L = String(x.DeviceID || "").charAt(0).toUpperCase();
      if (!L) continue;
      if (x.DriveType === 4) network.add(L);
      let type = DRIVE_TYPES[x.DriveType] || "";
      if (type === "fixed" && usb.has(L)) type = "external";
      details.set(L + ":\\", { type, label: String(x.VolumeName || "").trim() });
    }
  }
  // the drive list with sizes; true if the set of drives changed. The first time, Windows is asked first, so that a
  // mapped network drive (which can take 20 s to answer when its server is away) is never touched.
  async function refreshDrives() {
    const first = sig === null && !fixed.drives;
    if (first) await loadDetails();
    const rs = await driveRoots(), now = rs.join("|");
    if (now !== sig && !first && !fixed.drives) await loadDetails();
    const changed = now !== sig;
    sig = now; present = new Set(rs);
    const out = [];
    for (const r of rs) {
      let type, name;
      if (fixed.drives) { name = path.basename(r); type = /\b(sd|usb)\b/i.test(name) ? "removable" : /\bexternal\b/i.test(name) ? "external" : "fixed"; }
      else {
        const d = details.get(r);
        if (d && !d.type) continue; // network or unknown
        type = d ? d.type : "fixed";
        name = (d && d.label || DRIVE_NAMES[type]) + " (" + r.slice(0, 2) + ")";
      }
      let size = 0, free = 0;
      try { const st = await fsp.statfs(r); size = st.blocks * st.bsize; free = st.bavail * st.bsize; } catch {}
      out.push({ name, path: r, dir: true, drive: type, size, free, mtime: 0 });
    }
    drives = out;
    return changed;
  }
  let refreshing = null;
  const refresh = () => refreshing || (refreshing = refreshDrives().finally(() => { refreshing = null; }));
  const changedSet = async () => !refreshing && (await driveRoots()).join("|") !== sig;
  const driveOf = p => drives.find(d => within(p, d.path)) || null;
  const isDriveRoot = p => drives.some(d => norm(d.path) === norm(p)) || /^[a-z]:\\?$/i.test(String(p || ""));

  // the side ("desktop" / "project") that holds this path, or "" (the folders and drives themselves count)
  function rootOf(p) {
    if (!p || !path.isAbsolute(String(p))) return "";
    if (within(p, projectDir())) return "project";
    if (within(p, deskDir())) return "desktop";
    if (driveMode && driveOf(p)) return "desktop";
    return "";
  }
  const inside = p => !!rootOf(p);
  // a playlist's own folder (directly in the Project folder) counts as a top folder too
  const isPlaylistDir = p => { try { return norm(path.dirname(path.resolve(String(p)))) === norm(projectDir()); } catch { return false; } };
  const isRoot = p => norm(p) === norm(deskDir()) || norm(p) === norm(projectDir()) || isPlaylistDir(p) || (driveMode && isDriveRoot(p));
  const isTest = p => ["desktop", "project", "drives"].some(k => fixed[k] && within(p, fixed[k]));
  // never changed from here: Windows, the program folders, AppData; and these folders themselves (their contents are fine)
  const env = process.env;
  const PROTECT = () => [env.SystemRoot || env.windir, env.ProgramFiles, env["ProgramFiles(x86)"], env.ProgramW6432, env.ProgramData,
    path.join(os.homedir(), "AppData")].filter(Boolean);
  const KEEP = () => [path.dirname(os.homedir()), os.homedir(), ...["desktop", "documents", "downloads", "music", "pictures", "videos"]
    .map(k => { try { return app.getPath(k); } catch { return ""; } })].filter(Boolean).map(norm);
  const canWriteIn = dir => inside(dir) && !PROTECT().some(d => within(dir, d));
  const canChange = p => inside(p) && !isRoot(p) && !PROTECT().some(d => within(p, d)) && !KEEP().includes(norm(p)) &&
    !(isDriveRoot(path.dirname(p)) && SYSTEM_TOP.test(path.basename(p)));
  // names Windows hides in a folder (hidden attribute), as Explorer leaves them out; dir /a:h in Unicode
  function hiddenIn(dir) {
    if (process.platform !== "win32") return Promise.resolve(new Set());
    return new Promise(resolve => {
      execFile(env.ComSpec || "cmd.exe", ['/d /u /c dir /a:h /b "' + dir + '"'], // a name cannot contain "
        { windowsHide: true, windowsVerbatimArguments: true, encoding: "buffer", timeout: 5000 }, (err, out) => {
          resolve(new Set(out && out.length ? out.toString("utf16le").split(/\r?\n/).map(s => s.trim().toLowerCase()).filter(Boolean) : []));
        });
    });
  }
  const must = (cond, message) => { if (!cond) throw new Error(message); };
  const checkName = name => {
    name = String(name || "").trim();
    must(name && name !== "." && name !== ".." && !BAD_NAME.test(name) && !RESERVED.test(name) && !/[. ]$/.test(name) && name.length <= 200,
      'A name cannot be empty, end with a dot, or contain \\ / : * ? " < > |');
    return name;
  };
  async function exists(p) { try { await fsp.lstat(p); return true; } catch { return false; } }
  // "name - Copy", "name - Copy (2)" ... or "New folder (2)" ..., as Explorer names them
  async function freeName(dir, name, copy) {
    if (!(await exists(path.join(dir, name)))) return name;
    const ext = copy && !name.startsWith(".") ? path.extname(name) : "";
    const base = ext ? name.slice(0, -ext.length) : name;
    for (let i = 1; i < 1000; i++) {
      const n = copy ? base + " - Copy" + (i > 1 ? " (" + i + ")" : "") + ext : base + " (" + (i + 1) + ")";
      if (!(await exists(path.join(dir, n)))) return n;
    }
    throw new Error("Too many copies of " + name);
  }

  const from = event => isMainSender(event);
  const handle = (channel, fn) => ipcMain.handle(channel, async (event, ...args) => {
    if (!from(event)) throw new Error("not allowed");
    return fn(...args);
  });

  handle("vp:fm-roots", async () => {
    const r = roots();
    await fsp.mkdir(r.project, { recursive: true });
    if (fixed.desktop) await fsp.mkdir(fixed.desktop, { recursive: true });
    if (driveMode) await refresh();
    return { ...r, drives: driveMode, desktopDir: deskDir() };
  });

  // 2.0: the open playlist's folder, Project\<name> (made when make is true; a folder already there is used). With old
  // (the folder's name so far) that folder is renamed to name first, or to "name (2)" ... when another folder has that
  // name; when Windows refuses (a file in it is open) the old one stays, and the answer says so (kept).
  handle("vp:fm-project", async (name, old, make) => {
    const base = projectDir();
    await fsp.mkdir(base, { recursive: true });
    name = checkName(name);
    let p = path.join(base, name);
    if (old && old !== name) {
      const o = path.join(base, checkName(old));
      if (await exists(o)) {
        const same = old.toLowerCase() === name.toLowerCase();
        if (!same && (await exists(p))) { name = await freeName(base, name, false); p = path.join(base, name); }
        {
          try {
            if (same) { // only the case changes: through a passing name, put back if the second step fails
              const tmp = o + ".vp-rename"; await fsp.rename(o, tmp);
              try { await fsp.rename(tmp, p); } catch (e) { await fsp.rename(tmp, o).catch(() => {}); throw e; }
            }
            else await fsp.rename(o, p);
          } catch { return { path: o, name: old, kept: true }; }
        }
      }
    }
    if (make) await fsp.mkdir(p, { recursive: true });
    return { path: p, name };
  });

  handle("vp:fm-list", async dir => {
    if (dir === PC) { // the Desktop folder, then the drives
      must(driveMode, "Outside the file manager's folders");
      await refresh();
      let mtime = 0;
      try { mtime = (await fsp.stat(deskDir())).mtimeMs; } catch {}
      return [{ name: "Desktop", path: deskDir(), dir: true, desk: true, size: 0, mtime }, ...drives];
    }
    must(inside(dir), "Outside the file manager's folders");
    const [entries, hidden] = await Promise.all([fsp.readdir(dir, { withFileTypes: true }), hiddenIn(dir)]);
    const top = isDriveRoot(dir);
    const out = [];
    await Promise.all(entries.map(async d => {
      if (HIDDEN.test(d.name) || d.name.startsWith("~$") || hidden.has(d.name.toLowerCase())) return;
      if (top && /^(\$.*|system volume information|pagefile\.sys|hiberfil\.sys|swapfile\.sys|dumpstack\.log(\.tmp)?|config\.msi|documents and settings)$/i.test(d.name)) return;
      const full = path.join(dir, d.name);
      let st;
      try { st = await fsp.stat(full); } catch { return; }
      out.push({ name: d.name, path: full, dir: st.isDirectory(), size: st.isDirectory() ? 0 : st.size, mtime: st.mtimeMs });
    }));
    const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    out.sort((a, b) => (b.dir - a.dir) || coll.compare(a.name, b.name));
    return out;
  });

  // Live updates: the folders the panel shows now are watched; a change sends "vp:fm-changed" with the folder.
  const watchers = new Map();
  const send = d => { const win = getMainWindow(); if (win && !win.isDestroyed()) win.webContents.send("vp:fm-changed", d); };
  let pollTimer = 0, polling = false, wantPC = false;
  // the drive list: checked every 2 s while it, or a folder on a drive, is shown; a change is sent as "::pc", and every
  // shown folder on a drive that went away is sent too (the panel then goes back to the drive list)
  function pollDrives(on) {
    if (!driveMode || !on) { clearInterval(pollTimer); pollTimer = 0; return; }
    if (pollTimer) return;
    pollTimer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const before = new Set(drives.map(d => norm(d.path)));
        if (await changedSet() && await refresh()) {
          send(PC);
          const now = new Set(drives.map(d => norm(d.path)));
          for (const d of watchers.keys()) if ([...before].some(r => !now.has(r) && within(d, r))) send(d);
        }
      } finally { polling = false; }
    }, 2000);
  }
  handle("vp:fm-watch", async dirs => {
    dirs = Array.isArray(dirs) ? dirs : [];
    wantPC = dirs.includes(PC);
    pollDrives(wantPC || dirs.some(d => d !== PC && driveMode && !!driveOf(d)));
    const want = new Set(dirs.filter(d => d !== PC && inside(d)).map(d => path.resolve(d)));
    for (const [d, w] of watchers) if (!want.has(d)) { try { w.close(); } catch {} watchers.delete(d); }
    for (const d of want) {
      if (watchers.has(d)) continue;
      try {
        let timer = 0;
        const w = fs.watch(d, { persistent: false }, () => {
          clearTimeout(timer);
          timer = setTimeout(() => send(d), 200);
        });
        w.on("error", () => { try { w.close(); } catch {} watchers.delete(d); send(d); });
        watchers.set(d, w);
      } catch {}
    }
    return [...watchers.keys()];
  });

  // a new folder ("New folder", "New folder (2)" ...), or one with this exact name (Redo of a new folder)
  handle("vp:fm-mkdir", async (dir, name) => {
    must(canWriteIn(dir), "vPresenter does not change this folder (a Windows or program folder)");
    if (name) {
      name = checkName(name);
      must(!(await exists(path.join(dir, name))), "There is already an item named " + name);
    } else name = await freeName(dir, "New folder", false);
    await fsp.mkdir(path.join(dir, name));
    return name;
  });
  // Undo of a new folder: removed only while it is still empty
  handle("vp:fm-rmdir", async dir => {
    must(canChange(dir), "This item cannot be changed here (a drive, a Windows or program folder, or one of your main folders)");
    try { await fsp.rmdir(path.resolve(dir)); }
    catch (e) {
      if (e.code === "ENOENT") return true;
      if (e.code === "ENOTEMPTY" || e.code === "EEXIST") throw new Error("“" + path.basename(dir) + "” is not empty any more, so it was left");
      throw e;
    }
    return true;
  });

  handle("vp:fm-rename", async (file, name) => {
    must(canChange(file), "This item cannot be renamed here (a drive, a Windows or program folder, or one of your main folders)");
    name = checkName(name);
    const to = path.join(path.dirname(file), name);
    if (norm(to) !== norm(file)) must(!(await exists(to)), "There is already an item named " + name);
    await fsp.rename(file, to);
    return to;
  });

  // rename, or copy and remove across drives (the source then goes where Delete sends it)
  async function moveAcross(src, to) {
    try { await fsp.rename(src, to); }
    catch (e) {
      if (e.code !== "EXDEV") throw e;
      await fsp.cp(src, to, { recursive: true, errorOnExist: true, force: false });
      await trash(src, false);
    }
  }

  // Delete = Recycle Bin, as Explorer does, and Undo puts an item back from there (vp:fm-restore). The bin's own record
  // of the item ($I file: where it came from) is found right after Windows puts it there, so only an item this app
  // deleted is put back, and only to the place it came from. A removable drive has no Recycle Bin: deleted for good.
  // Inside a test folder (--vp-desktop-dir / --vp-project-dir / --vp-drives-dir) items go to a stand-in bin in the
  // profile (fm-test-bin) instead, so test files never land in the user's Recycle Bin (on a stand-in SD card or USB stick
  // they are removed directly, as on a real one). This is decided per item: with only one folder moved (a test Project
  // and the real Desktop, say), the real one still uses the Recycle Bin.
  const binned = new Map(); // token -> { path, r: the item in the bin, i: its record ($I) }
  let binN = 0, testN = 0;
  const remember = b => { const t = "b" + (++binN); binned.set(t, b); if (binned.size > 5000) binned.delete(binned.keys().next().value); return t; };
  // the $I records in each Recycle Bin folder of a drive that this user can read (their own)
  async function binNames(root) {
    const bin = path.join(root, "$Recycle.Bin"), out = new Map();
    let sids = [];
    try { sids = await fsp.readdir(bin); } catch {}
    for (const s of sids) {
      if (!/^S-1-/i.test(s)) continue;
      try { out.set(path.join(bin, s), new Set((await fsp.readdir(path.join(bin, s))).filter(n => /^\$I/i.test(n)))); } catch {}
    }
    return out;
  }
  // a $I record: version 2 (Windows 10 and later) has the path's length, version 1 a fixed 260 characters
  function binRecord(b) {
    if (b.length < 28) return "";
    const ver = Number(b.readBigInt64LE(0));
    if (ver === 2) { const len = b.readInt32LE(24); return b.toString("utf16le", 28, Math.min(b.length, 28 + Math.max(0, len - 1) * 2)); }
    if (ver === 1) return b.toString("utf16le", 24, Math.min(b.length, 24 + 520)).replace(/\0[\s\S]*$/, "");
    return "";
  }
  async function trash(p, keep) {
    if (isTest(p)) {
      const d = fixed.drives && within(p, fixed.drives) ? driveOf(p) : null;
      if (!keep || (d && d.drive === "removable")) { await fsp.rm(p, { recursive: true, force: true }); return null; }
      const dir = path.join(app.getPath("userData"), "fm-test-bin");
      await fsp.mkdir(dir, { recursive: true });
      const r = path.join(dir, Date.now().toString(36) + "-" + (++testN) + "-" + path.basename(p));
      await moveAcross(p, r);
      return remember({ path: p, r, i: "" });
    }
    if (!keep) { await shell.trashItem(p); return null; }
    const root = path.parse(p).root, before = await binNames(root);
    await shell.trashItem(p);
    for (const [dir, names] of await binNames(root)) {
      const old = before.get(dir) || new Set();
      for (const n of names) {
        if (old.has(n)) continue;
        let rec = "";
        try { rec = binRecord(await fsp.readFile(path.join(dir, n))); } catch {}
        if (!rec || norm(rec) !== norm(p)) continue;
        const r = path.join(dir, "$R" + n.slice(2));
        if (await exists(r)) return remember({ path: p, r, i: path.join(dir, n) });
      }
    }
    return null; // deleted for good (a removable drive, or too big for the bin)
  }
  // { n, items: [{ path, token }], failed: [{ path, why }] }: token is null when the item cannot be put back
  handle("vp:fm-delete", async files => {
    const items = [], failed = [];
    for (const f of (Array.isArray(files) ? files : []).slice(0, 500)) {
      const p = path.resolve(String(f || ""));
      if (!canChange(p)) { failed.push({ path: p, why: "vPresenter does not delete Windows or program folders, or your main folders." }); continue; }
      if (!(await exists(p))) { failed.push({ path: p, why: "“" + path.basename(p) + "” is not there any more." }); continue; }
      try { items.push({ path: p, token: await trash(p, true) }); }
      catch { failed.push({ path: p, why: "Could not delete “" + path.basename(p) + "”: is it open in another program?" }); }
    }
    return { n: items.length, items, failed };
  });
  // Undo of Delete: back to where each item was, never over an item that has its name now
  handle("vp:fm-restore", async tokens => {
    const back = [], failed = [];
    for (const t of (Array.isArray(tokens) ? tokens : []).slice(0, 500)) {
      const b = binned.get(String(t));
      if (!b) { failed.push({ path: "", why: "It is not in the Recycle Bin any more" }); continue; }
      const name = path.basename(b.path), why = w => failed.push({ path: b.path, why: w });
      if (!canWriteIn(path.dirname(b.path))) { why("vPresenter does not change this folder"); continue; }
      if (!(await exists(path.dirname(b.path)))) { why("The folder “" + name + "” was in is not there any more"); continue; }
      if (await exists(b.path)) { why("There is already an item named " + name); continue; }
      if (!(await exists(b.r))) { binned.delete(String(t)); why("“" + name + "” is not in the Recycle Bin any more"); continue; }
      try {
        await fsp.rename(b.r, b.path).catch(async e => {
          if (e.code !== "EXDEV") throw e;
          await fsp.cp(b.r, b.path, { recursive: true, errorOnExist: true, force: false });
          await fsp.rm(b.r, { recursive: true, force: true });
        });
        if (b.i) await fsp.rm(b.i, { force: true });
        binned.delete(String(t));
        back.push(b.path);
      } catch { why("Could not put back “" + name + "”"); }
    }
    return { back, failed };
  });

  // Copy (or move) into a folder of the file manager. A folder is never put inside itself.
  // [{ from, to, moved }] for Undo: moved is false where a move had to copy (an item that is not changed from here).
  handle("vp:fm-copy", async (files, destDir, move) => {
    must(canWriteIn(destDir), "vPresenter does not change this folder (a Windows or program folder)");
    const done = [];
    for (const f of (Array.isArray(files) ? files : []).slice(0, 500)) {
      const src = path.resolve(String(f || ""));
      if (!path.isAbsolute(src) || !(await exists(src))) continue;
      const dn = norm(destDir), sn = norm(src);
      if (dn === sn || dn.startsWith(sn + path.sep)) continue;
      const sameDir = norm(path.dirname(src)) === dn;
      if (move && sameDir) continue; // moving into the folder it is already in
      const canMove = move && canChange(src);
      const name = await freeName(destDir, path.basename(src), true);
      const to = path.join(destDir, name);
      if (canMove) await moveAcross(src, to);
      else await fsp.cp(src, to, { recursive: true, errorOnExist: true, force: false });
      done.push({ from: src, to, moved: canMove });
    }
    return done;
  });

  // Undo / Redo of a rename, a move or a copy: each item to an exact place (the name it had), never over another item.
  // { done: [{ from, to }], failed: [{ from, to, why }] }
  handle("vp:fm-move-to", async (pairs, copy) => {
    const done = [], failed = [];
    for (const pr of (Array.isArray(pairs) ? pairs : []).slice(0, 500)) {
      const f = String(pr && pr.from || ""), t = String(pr && pr.to || "");
      const src = path.resolve(f), to = path.resolve(t), why = w => failed.push({ from: src, to, why: w });
      if (!f || !t || !path.isAbsolute(f) || !path.isAbsolute(t)) { why("Not a place on this computer"); continue; }
      try { checkName(path.basename(to)); } catch (e) { why(e.message); continue; }
      if (!canWriteIn(path.dirname(to))) { why("vPresenter does not change this folder (a Windows or program folder)"); continue; }
      if (!copy && !canChange(src)) { why("This item cannot be changed here"); continue; }
      if (!(await exists(src))) { why("“" + path.basename(src) + "” is not there any more"); continue; }
      if (norm(to) !== norm(src) && await exists(to)) { why("There is already an item named " + path.basename(to)); continue; }
      if (norm(to).startsWith(norm(src) + path.sep)) { why("A folder cannot go inside itself"); continue; }
      if (!(await exists(path.dirname(to)))) { why("The folder “" + path.basename(to) + "” goes in is not there any more"); continue; }
      try {
        if (copy) await fsp.cp(src, to, { recursive: true, errorOnExist: true, force: false });
        else await moveAcross(src, to);
        done.push({ from: src, to });
      } catch (e) { why("Could not " + (copy ? "copy" : "move") + " “" + path.basename(src) + "”"); }
    }
    return { done, failed };
  });

  // The files in a folder and its folders (3 levels), for dropping a folder into the app.
  handle("vp:fm-walk", async dir => {
    must(inside(dir), "Outside the file manager's folders");
    const out = [];
    const walk = async (d, depth) => {
      let list;
      try { list = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        if (out.length >= 500) return;
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (depth < 3) await walk(p, depth + 1); }
        else if (e.isFile()) out.push(p);
      }
    };
    await walk(dir, 0);
    return out;
  });

  handle("vp:fm-open", async file => {
    must(inside(file), "Outside the file manager's folders");
    const error = await shell.openPath(path.resolve(file));
    if (error) throw new Error(error);
    return true;
  });
  handle("vp:fm-reveal", async file => {
    must(inside(file), "Outside the file manager's folders");
    shell.showItemInFolder(path.resolve(file));
    return true;
  });

  // Thumbnails of pictures, videos and .vpc loops (electron/thumbs.cjs: made in a helper process of their own).
  const thumbs = createThumbs();
  handle("vp:fm-thumb", async (file, size) => {
    if (typeof file !== "string" || !path.isAbsolute(file) || !inside(file)) return null;
    let st;
    try { st = await fsp.stat(file); } catch { return null; }
    if (!st.isFile() || !st.size) return null;
    return thumbs.get(path.resolve(file), Math.round(st.mtimeMs), Math.max(16, Math.min(512, Number(size) | 0 || 256)));
  });

  if (driveMode) refresh().catch(() => {}); // ready by the time the window asks (Windows takes about a second)
  // The Project folder was Documents\vPresenter\Project until it moved (see projectDir). Its playlist folders are copied
  // over once, in the background, file by file: a file already there with the same size is not copied again, so a copy
  // cut off by closing the app goes on at the next start. The old folder is left as it was (only read: Controlled folder
  // access allows that, and nothing of the user's is deleted). files.json in the profile marks it done (projectMoved).
  // Not with --vp-project-dir (tests).
  async function copyTree(from, to) {
    await fsp.mkdir(to, { recursive: true });
    for (const d of await fsp.readdir(from, { withFileTypes: true })) {
      const a = path.join(from, d.name), b = path.join(to, d.name);
      if (d.isDirectory()) await copyTree(a, b);
      else if (d.isFile()) {
        const sa = await fsp.stat(a), sb = await fsp.stat(b).catch(() => null);
        if (!sb || sb.size !== sa.size) await fsp.copyFile(a, b);
      }
    }
  }
  function moveProject() {
    if (fixed.project) return;
    const stateFile = path.join(app.getPath("userData"), "files.json");
    let st = {};
    try { st = JSON.parse(fs.readFileSync(stateFile, "utf8")) || {}; } catch {}
    if (st.projectMoved) return;
    const old = path.join(app.getPath("documents"), "vPresenter", "Project");
    (async () => {
      if (norm(old) !== norm(projectDir()) && (await exists(old))) await copyTree(old, projectDir());
      st.projectMoved = Date.now();
      await fsp.writeFile(stateFile, JSON.stringify(st));
    })().catch(e => console.warn("vPresenter: copying the old Project folder:", e && e.message));
  }
  moveProject();

  return {
    stopThumbs() { thumbs.stop(); },
    stop() { thumbs.stop(); pollDrives(false); for (const w of watchers.values()) { try { w.close(); } catch {} } watchers.clear(); }
  };
}

module.exports = { createFiles };

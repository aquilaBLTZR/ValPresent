// First start of 3.0 on a computer that had the 3.0 beta: the beta was an app of its own, with its own library (%APPDATA%\vpresenter-3-beta).
// Offers to go on with that one. A copy: the beta keeps its own, and the library that is here (2.0's) moves to "library-before-3.0" in the profile.
const { app, dialog } = require("electron");
const fs = require("node:fs"), fsp = fs.promises, path = require("node:path");
const PARTS = ["Local Storage", "IndexedDB"];
async function size(p) {
  let st; try { st = await fsp.stat(p); } catch { return 0; }
  if (!st.isDirectory()) return st.size;
  let n = 0; for (const f of await fsp.readdir(p)) n += await size(path.join(p, f)); return n;
}
async function bringBetaLibrary({ home, newHome }) {
  if (app.commandLine.hasSwitch("user-data-dir")) return; // tests and private copies
  const to = app.getPath("userData"), from = path.join(app.getPath("appData"), "vpresenter-3-beta"), done = path.join(to, "beta-library-brought.json");
  if (fs.existsSync(done) || !fs.existsSync(path.join(from, "Local Storage"))) return;
  let bytes = 0; for (const p of PARTS) bytes += await size(path.join(from, p));
  const gb = bytes / 1073741824, text = gb >= 1 ? gb.toFixed(1) + " GB" : Math.max(1, Math.round(bytes / 1048576)) + " MB";
  for (;;) {
    const c = dialog.showMessageBoxSync({ type: "question", noLink: true, title: "vPresenter 3.0", buttons: ["Use the beta's library", "Keep the one here"], defaultId: 0, cancelId: 1,
      message: "Go on with the library of your vPresenter 3.0 beta?", detail: "Its songs, playlists, VJ loops and settings are copied (" + text + ") and take the place of the ones from vPresenter 2.0. Nothing is lost: the 2.0 library is kept in a folder of its own.\n\nClose the 3.0 beta first if it is open." });
    if (c !== 0) break;
    let old = path.join(to, "library-before-3.0"); if (fs.existsSync(old)) old += "-" + Date.now();
    try {
      const disk = await fsp.statfs(to);
      if (disk.bavail * disk.bsize < bytes + 1073741824) throw new Error("There is not enough free space on the drive.");
      // copied beside first, so a copy that stops halfway never becomes the library
      for (const p of PARTS) { await fsp.rm(path.join(to, p + ".new"), { recursive: true, force: true }); if (fs.existsSync(path.join(from, p))) await fsp.cp(path.join(from, p), path.join(to, p + ".new"), { recursive: true, filter: f => path.basename(f) !== "LOCK" }); }
      await fsp.mkdir(old);
      for (const p of PARTS) if (fs.existsSync(path.join(to, p))) await fsp.rename(path.join(to, p), path.join(old, p));
      for (const p of PARTS) if (fs.existsSync(path.join(to, p + ".new"))) await fsp.rename(path.join(to, p + ".new"), path.join(to, p));
      // the playlists' own folders; one that is here already stays as it is
      const pf = path.join(home, "vPresenter 3.0 Beta", "Project");
      if (fs.existsSync(pf)) await fsp.cp(pf, path.join(newHome, "Project"), { recursive: true, force: false });
      break;
    } catch (e) {
      for (const p of PARTS) if (!fs.existsSync(path.join(to, p)) && fs.existsSync(path.join(old, p))) await fsp.rename(path.join(old, p), path.join(to, p)).catch(() => {}); // back as it was
      dialog.showMessageBoxSync({ type: "warning", noLink: true, title: "vPresenter 3.0", buttons: ["OK"], message: "The library could not be copied.", detail: String(e && e.message || e) + "\n\nClose the 3.0 beta and try again." });
    }
  }
  try { await fsp.writeFile(done, JSON.stringify({ at: Date.now() })); } catch {}
}
module.exports = { bringBetaLibrary };

// First start of the 3.0 beta on a computer with vPresenter 2.0: offers to copy its songs, playlists, loops and settings.
// A copy: 2.0 keeps its own profile (%APPDATA%\vpresenter) and folder, and nothing in them is changed. (From vPresenter Pro.)
// The final 3.0 updates 2.0 in place and does not need this file.
const { app, dialog } = require("electron");
const fs = require("node:fs"), fsp = fs.promises, path = require("node:path");
const PARTS = ["Local Storage", "IndexedDB"];
async function size(p) {
  let st; try { st = await fsp.stat(p); } catch { return 0; }
  if (!st.isDirectory()) return st.size;
  let n = 0; for (const f of await fsp.readdir(p)) n += await size(path.join(p, f)); return n;
}
async function bringLibrary({ home, newHome }) {
  if (app.commandLine.hasSwitch("user-data-dir")) return; // tests and private copies
  const to = app.getPath("userData"), from = path.join(app.getPath("appData"), "vpresenter"), done = path.join(to, "library-brought.json");
  if (path.resolve(from) === path.resolve(to) || fs.existsSync(done) || !fs.existsSync(path.join(from, "Local Storage"))) return;
  let bytes = 0; for (const p of PARTS) bytes += await size(path.join(from, p));
  const gb = bytes / 1073741824, text = gb >= 1 ? gb.toFixed(1) + " GB" : Math.max(1, Math.round(bytes / 1048576)) + " MB";
  for (;;) {
    const c = dialog.showMessageBoxSync({ type: "question", noLink: true, title: "vPresenter 3.0 Beta", buttons: ["Copy my library", "Start empty"], defaultId: 0, cancelId: 1,
      message: "Bring your vPresenter 2.0 library into the 3.0 beta?", detail: "Your songs, playlists, VJ loops and settings are copied (" + text + "). vPresenter 2.0 keeps its own and is not changed.\n\nClose vPresenter 2.0 first if it is open." });
    if (c !== 0) break;
    try {
      const disk = await fsp.statfs(to);
      if (disk.bavail * disk.bsize < bytes + 1073741824) throw new Error("There is not enough free space on the drive.");
      // copied beside first, so a copy that stops halfway never becomes the library
      for (const p of PARTS) { await fsp.rm(path.join(to, p + ".new"), { recursive: true, force: true }); if (fs.existsSync(path.join(from, p))) await fsp.cp(path.join(from, p), path.join(to, p + ".new"), { recursive: true, filter: f => path.basename(f) !== "LOCK" }); }
      for (const p of PARTS) if (fs.existsSync(path.join(to, p + ".new"))) { await fsp.rm(path.join(to, p), { recursive: true, force: true }); await fsp.rename(path.join(to, p + ".new"), path.join(to, p)); }
      const pf = path.join(home, "vPresenter", "Project");
      if (fs.existsSync(pf) && !fs.existsSync(path.join(newHome, "Project"))) await fsp.cp(pf, path.join(newHome, "Project"), { recursive: true });
      break;
    } catch (e) {
      dialog.showMessageBoxSync({ type: "warning", noLink: true, title: "vPresenter 3.0 Beta", buttons: ["OK"], message: "The library could not be copied.", detail: String(e && e.message || e) + "\n\nClose vPresenter 2.0 and try again." });
    }
  }
  try {
    // files.json: the old Documents\vPresenter\Project (files.cjs, moveProject) is 2.0's business
    if (!fs.existsSync(path.join(to, "files.json"))) await fsp.writeFile(path.join(to, "files.json"), JSON.stringify({ projectMoved: Date.now() }));
    await fsp.writeFile(done, JSON.stringify({ at: Date.now() }));
  } catch {}
}
module.exports = { bringLibrary };

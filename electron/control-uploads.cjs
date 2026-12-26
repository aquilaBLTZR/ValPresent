// VJ loops sent from another computer or a phone through Wireless Control (2.0.18).
//
// The page (electron/control.html) sends a video in pieces of 4 MB, one after the other, so it works the same on the same
// network and over Broadcast Link (Cloudflare refuses a request over 100 MB), and a dropped connection only repeats the last
// piece. The pieces go into one file in the profile (control-uploads\), the main window reads it from there, stores it with
// the other loops, and the file is deleted.
//
//   POST /<key>/upload               {device, name, size, layer} -> {ok, id, piece, song} or {ok:false, error}
//   POST /<key>/upload/<id>          ?device=&off=N, the bytes from N on -> {ok, got} (ok:false: send from `got`)
//   POST /<key>/upload/<id>/done     ?device=: add it to the song -> {ok, state}
//   GET  /<key>/upload/<id>          ?device= -> {ok, state: up | adding | added | failed, got, error, info}
//   POST /<key>/upload/<id>/cancel   ?device=
//
// Adding can take longer than a request over the link may wait, so `done` answers at once and the page asks how it goes.
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const PIECE = 4 << 20;
const MAX_BYTES = 1024 * 1024 * 1024; // the app's own limit for a VJ loop
const KEEP_MS = 30 * 60 * 1000; // an upload nobody goes on with
const FREE_AFTER = 300 * 1024 * 1024; // room that must stay on the disk

// a file name without path or control characters, ending in the video type it says it is
function cleanVideoName(raw) {
  const name = String(raw || "").split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*]/g, "").trim();
  const m = /^(.*)\.(mp4|mov|vpc)$/i.exec(name);
  return m ? (m[1].trim().slice(0, 120) || "VJ loop") + "." + m[2].toLowerCase() : "";
}

function createUploads({ dir, ask }) {
  const list = new Map(); // id -> {id, role, device, by, name, size, got, file, state, error, info, token, at, busy, cut}
  // whatever an earlier run left behind
  try { for (const f of fs.readdirSync(dir)) if (/^up-[a-f0-9]+\.part$/.test(f)) fs.rmSync(path.join(dir, f), { force: true }); } catch {}

  const status = u => ({ ok: true, state: u.state, got: u.got, size: u.size, error: u.error || "", info: u.info || null });
  async function discard(u) {
    if (!list.delete(u.id)) return;
    if (u.cut) u.cut();
    if (u.token) Promise.resolve(ask({ action: "loopdrop", token: u.token })).catch(() => {});
    try { await u.busy; } catch {}
    await fsp.rm(u.file, { force: true }).catch(() => {});
  }

  async function begin({ role, device, by, name, size, layer }) {
    name = cleanVideoName(name);
    if (!name) return { ok: false, error: "Only MP4, MOV or VPC videos can be VJ loops." };
    if (!Number.isInteger(size) || size < 12) return { ok: false, error: "This file is empty." };
    if (size > MAX_BYTES) return { ok: false, error: "This video is over 1 GB." };
    // the page sends one at a time: another one still coming in from this device was left behind (a reloaded page)
    for (const u of [...list.values()]) if (u.device === device && u.state === "up") await discard(u);
    await fsp.mkdir(dir, { recursive: true });
    try {
      const s = await fsp.statfs(dir);
      if (s.bavail * s.bsize < size * 2 + FREE_AFTER) return { ok: false, error: "The vPresenter computer has too little disk space for this video." };
    } catch {}
    const a = await ask({ action: "loopstart", by, name, size, layer });
    if (!a || !a.ok) return { ok: false, error: a && a.error || "vPresenter did not answer. Try again." };
    const id = crypto.randomBytes(12).toString("hex"), file = path.join(dir, `up-${id}.part`);
    await fsp.writeFile(file, "");
    list.set(id, { id, role, device, by, name, size, got: 0, file, state: "up", error: "", info: null, token: String(a.token || ""), at: Date.now(), busy: null, cut: null });
    return { ok: true, id, piece: PIECE, song: String(a.song || "") };
  }

  // one piece: it counts only when all of it is here, so a cut connection sends the same piece again
  async function piece(u, off, req) {
    if (u.state !== "up") { req.resume(); return status(u); }
    if (u.busy) { if (u.cut) u.cut(); try { await u.busy; } catch {} } // the same piece on a dead connection
    if (off !== u.got || !list.has(u.id)) { req.resume(); return { ok: false, got: u.got }; }
    const want = Math.min(PIECE, u.size - off);
    const write = (async () => {
      let n = 0;
      const fh = await fsp.open(u.file, "r+");
      try {
        for await (const part of req) {
          if (n + part.length > want) throw new Error("too much");
          await fh.write(part, 0, part.length, off + n);
          n += part.length;
        }
      } finally { await fh.close(); }
      return n;
    })();
    u.busy = write; u.cut = () => req.destroy();
    let n = -1;
    try { n = await write; } catch {}
    u.busy = null; u.cut = null; u.at = Date.now();
    if (n !== want) return { ok: false, got: u.got };
    u.got = off + n;
    return { ok: true, got: u.got };
  }

  function done(u) {
    if (u.state === "adding" || u.state === "added") return status(u);
    if (u.got !== u.size) return { ok: false, got: u.got };
    u.state = "adding"; u.error = ""; u.at = Date.now();
    Promise.resolve(ask({ action: "loopadd", by: u.by, upload: u.id, token: u.token, name: u.name, size: u.size }, 10 * 60 * 1000)).then(async a => {
      u.at = Date.now();
      if (a && a.ok) {
        u.state = "added"; u.info = { song: String(a.song || ""), layer: String(a.layer || ""), number: Number(a.number) || 0 }; u.token = "";
        await fsp.rm(u.file, { force: true }).catch(() => {});
      } else { u.state = "failed"; u.error = a && a.error || "vPresenter could not add this video."; }
    }, () => { u.state = "failed"; u.error = "vPresenter could not add this video."; });
    return status(u);
  }

  const sweep = setInterval(() => { for (const u of [...list.values()]) if (u.state !== "adding" && !u.busy && Date.now() - u.at > KEEP_MS) discard(u); }, 60000);
  sweep.unref();

  return {
    begin, piece, done, status, discard,
    // an upload belongs to the device and the link it came from
    find(id, role, device) { const u = list.get(id); return u && u.role === role && u.device === device ? u : null; },
    // the operator let the device go, or turned Wireless Control off
    async dropRole(role) { for (const u of [...list.values()]) if (u.role === role && u.state !== "adding") await discard(u); },
    // the main window reads the finished file from here
    async read(id, off, len) {
      const u = list.get(String(id));
      if (!u || u.state !== "adding") throw new Error("no such upload");
      off = Math.max(0, Math.trunc(Number(off)) || 0); len = Math.min(32 << 20, Math.max(0, Math.trunc(Number(len)) || 0), Math.max(0, u.size - off));
      const buf = Buffer.allocUnsafe(len), fh = await fsp.open(u.file, "r");
      try { let n = 0; while (n < len) { const r = await fh.read(buf, n, len - n, off + n); if (!r.bytesRead) break; n += r.bytesRead; } return buf.subarray(0, n); } finally { await fh.close(); }
    },
    active: () => [...list.values()].filter(u => u.state === "up" && Date.now() - u.at < 20000 || u.state === "adding").length,
    close() { clearInterval(sweep); for (const u of list.values()) { try { if (u.cut) u.cut(); fs.rmSync(u.file, { force: true }); } catch {} } list.clear(); }
  };
}

module.exports = { createUploads, cleanVideoName, PIECE };

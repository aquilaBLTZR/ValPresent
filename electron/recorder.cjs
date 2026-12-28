// vPresenter Pro 1.3: recording. The page (pro/feat/recorder.js) encodes with MediaRecorder; here are the hidden windows
// it records (the output page again, ?output=1&rec=1, at the recording's own size) and the files on disk.
// An MP4 is written in pieces ("fragmented": it survives a crash); when it ends, one index is added so that editors know
// its length and jump in it. If that fails, the file stays as it was: still playable.
const fs = require("node:fs");
const path = require("node:path");
const { ipcMain, dialog, shell, screen } = require("electron");

const box = (type, ...parts) => {
  const body = Buffer.concat(parts);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8, 0);
  head.write(type, 4, "latin1");
  return Buffer.concat([head, body]);
};
const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v >>> 0, i * 4)); return b; };
const u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(Math.max(0, Math.round(n)))); return b; };
function* boxes(b, at = 0, end = b.length) {
  while (at + 8 <= end) {
    let size = b.readUInt32BE(at), head = 8;
    if (size === 1) { size = Number(b.readBigUInt64BE(at + 8)); head = 16; }
    if (size === 0) size = end - at;
    if (size < head || at + size > end) return;
    yield { type: b.toString("latin1", at + 4, at + 8), at, body: at + head, end: at + size };
    at += size;
  }
}
const child = (b, p, type) => { for (const c of boxes(b, p.body, p.end)) if (c.type === type) return c; return null; };

function indexMp4(file) {
  const fd = fs.openSync(file, "r+");
  try {
    const size = fs.fstatSync(fd).size, head = Buffer.alloc(16);
    const read = (at, n) => { const b = Buffer.alloc(n); if (fs.readSync(fd, b, 0, n, at) !== n) throw new Error("short read"); return b; };
    let moov = null, moovAt = -1;
    const old = [], tracks = new Map();
    for (let at = 0; at + 8 <= size;) {
      if (fs.readSync(fd, head, 0, 16, at) < 8) break;
      let n = head.readUInt32BE(0);
      const type = head.toString("latin1", 4, 8);
      if (n === 1) n = Number(head.readBigUInt64BE(8));
      if (n < 8 || at + n > size) break; // the last piece was cut off
      if (type === "moov") { moov = read(at, n); moovAt = at; }
      if (type === "mfra") old.push(at);
      if (type === "moof") {
        // the piece counts only when its data is all there
        if (at + n + 8 > size) break;
        const dn = read(at + n, 16); let dl = dn.readUInt32BE(0); if (dl === 1) dl = Number(dn.readBigUInt64BE(8));
        if (at + n + dl > size) break;
        old.push(at);
        const b = read(at, n), root = [...boxes(b)][0];
        for (const traf of boxes(b, root.body, root.end)) if (traf.type === "traf") {
          const h = child(b, traf, "tfhd"), flags = b.readUInt32BE(h.body) & 0xffffff, id = b.readUInt32BE(h.body + 4);
          let p = h.body + 8, base = at, dur = 0, len = 0, fl = 0;
          if (flags & 1) { base = Number(b.readBigUInt64BE(p)); p += 8; }
          if (flags & 2) p += 4;
          if (flags & 8) { dur = b.readUInt32BE(p); p += 4; } if (flags & 16) { len = b.readUInt32BE(p); p += 4; } if (flags & 32) { fl = b.readUInt32BE(p); p += 4; }
          const t = tracks.get(id) || { size: [], dur: [], cto: [], sync: [], chunk: [], total: 0, start: null };
          tracks.set(id, t);
          const d = child(b, traf, "tfdt");
          if (d) {
            const time = b[d.body] === 1 ? Number(b.readBigUInt64BE(d.body + 4)) : b.readUInt32BE(d.body + 4);
            if (t.start === null) t.start = time;
            else if (t.dur.length) { const gap = time - t.start - t.total; const l = t.dur.length - 1; if (gap && t.dur[l] + gap > 0) { t.dur[l] += gap; t.total += gap; } } // keeps the times exact
          }
          for (const r of boxes(b, traf.body, traf.end)) if (r.type === "trun") {
            const f = b.readUInt32BE(r.body) & 0xffffff, count = b.readUInt32BE(r.body + 4); let q = r.body + 8, off = base, first = null;
            if (f & 1) { off = base + b.readInt32BE(q); q += 4; } if (f & 4) { first = b.readUInt32BE(q); q += 4; }
            if (count) t.chunk.push([off, count]);
            for (let i = 0; i < count; i++) {
              let sd = dur, ss = len, sf = i === 0 && first !== null ? first : fl, sc = 0;
              if (f & 0x100) { sd = b.readUInt32BE(q); q += 4; } if (f & 0x200) { ss = b.readUInt32BE(q); q += 4; }
              if (f & 0x400) { sf = b.readUInt32BE(q); q += 4; } if (f & 0x800) { sc = b.readInt32BE(q); q += 4; }
              t.size.push(ss); t.dur.push(sd); t.cto.push(sc); t.total += sd; if (!(sf & 0x10000)) t.sync.push(t.size.length);
            }
          }
        }
      }
      at += n;
    }
    if (!moov || ![...tracks.values()].some(t => t.size.length)) return false;
    const root = [...boxes(moov)][0], mv = child(moov, root, "mvhd"), v1 = moov[mv.body] === 1;
    const scale = moov.readUInt32BE(mv.body + (v1 ? 20 : 12)), rest = moov.subarray(mv.body + (v1 ? 32 : 20), mv.end);
    const pack = l => { const o = []; for (const v of l) { const e = o[o.length - 1]; if (e && e[1] === v) e[0]++; else o.push([1, v]); } return o; };
    let longest = 0;
    const traks = [];
    for (const k of boxes(moov, root.body, root.end)) if (k.type === "trak") {
      const tk = child(moov, k, "tkhd"), t1 = moov[tk.body] === 1, id = moov.readUInt32BE(tk.body + (t1 ? 20 : 12)), t = tracks.get(id);
      if (!t || !t.size.length) continue;
      const mdia = child(moov, k, "mdia"), mh = child(moov, mdia, "mdhd"), m1 = moov[mh.body] === 1, ts = moov.readUInt32BE(mh.body + (m1 ? 20 : 12));
      const lang = moov.subarray(mh.body + (m1 ? 32 : 20), mh.end), minf = child(moov, mdia, "minf"), stbl = child(moov, minf, "stbl"), stsd = child(moov, stbl, "stsd");
      const lead = Math.round((t.start || 0) / ts * scale), long = Math.round(t.total / ts * scale);
      longest = Math.max(longest, lead + long);
      const stts = pack(t.dur), stsc = []; t.chunk.forEach(([, n], i) => { if (!stsc.length || stsc[stsc.length - 1][1] !== n) stsc.push([i + 1, n]); });
      const list = (type, rows, ...flat) => box(type, u32(0, rows, ...[]), ...flat);
      const many = nums => { const b = Buffer.alloc(nums.length * 4); nums.forEach((n, i) => b.writeUInt32BE(n >>> 0, i * 4)); return b; };
      const parts = [moov.subarray(stsd.at, stsd.end), list("stts", stts.length, many(stts.flat())), box("stsc", u32(0, stsc.length), many(stsc.flatMap(([a, n]) => [a, n, 1]))), box("stsz", u32(0, 0, t.size.length), many(t.size)),
        box("co64", u32(0, t.chunk.length), Buffer.concat(t.chunk.map(([o]) => u64(o))))];
      if (t.sync.length && t.sync.length < t.size.length) parts.push(list("stss", t.sync.length, many(t.sync)));
      if (t.cto.some(Boolean)) { const c = pack(t.cto); parts.push(box("ctts", u32(0x01000000, c.length), many(c.flat()))); }
      const keep = (p, skip) => [...boxes(moov, p.body, p.end)].filter(x => !skip.includes(x.type)).map(x => moov.subarray(x.at, x.end));
      traks.push(box("trak",
        box("tkhd", u32(0x01000003), u64(0), u64(0), u32(id, 0), u64(lead + long), moov.subarray(tk.body + (t1 ? 36 : 24), tk.end)),
        ...(lead ? [box("edts", box("elst", u32(0x01000000, 2), u64(lead), Buffer.from("ffffffffffffffff", "hex"), u32(0x10000), u64(long), u64(0), u32(0x10000)))] : []),
        box("mdia", box("mdhd", u32(0x01000000), u64(0), u64(0), u32(ts), u64(t.total), lang), ...[...boxes(moov, mdia.body, mdia.end)].filter(x => x.type === "hdlr").map(x => moov.subarray(x.at, x.end)),
          box("minf", ...keep(minf, ["stbl"]), box("stbl", ...parts)))));
    }
    const made = box("moov", box("mvhd", u32(0x01000000), u64(0), u64(0), u32(scale), u64(longest), rest), ...traks);
    fs.writeSync(fd, made, 0, made.length, size);
    fs.fsyncSync(fd);
    const free = Buffer.from("free", "latin1");
    for (const at of [moovAt, ...old]) fs.writeSync(fd, free, 0, 4, at + 4);
    return true;
  } finally { fs.closeSync(fd); }
}

function createRecorder({ getMainWindow, isMainSender, homeDir }) {
  const files = new Map(), windows = new Map();
  let seq = 0;
  const folder = () => path.join(homeDir(), "Recordings");
  const clean = s => String(s || "").replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim().slice(0, 120) || "Recording";
  const end = id => {
    const f = files.get(id);
    if (!f) return null;
    files.delete(id);
    try { fs.closeSync(f.fd); } catch {}
    if (!f.size) { try { fs.unlinkSync(f.path); } catch {} return null; }
    if (/\.mp4$/i.test(f.path)) { try { indexMp4(f.path); } catch (error) { console.error("Recording index:", error.message); } }
    return f.path;
  };
  const endAll = () => { for (const id of [...files.keys()]) end(id); };
  const on = (name, fn) => ipcMain.handle("rec:" + name, async (event, ...a) => {
    if (!isMainSender(event)) return null;
    try { return await fn(...a); } catch (error) { return { error: error.code === "ENOSPC" ? "The disk is full" : error.code === "EPERM" || error.code === "EACCES" ? "Windows does not allow saving in this folder" : error.message }; }
  });
  on("folder", () => folder());
  on("pick", async now => {
    const start = String(now || "") || path.join(folder(), "Recording.mp4");
    fs.mkdirSync(folder(), { recursive: true });
    const r = await dialog.showSaveDialog(getMainWindow(), { title: "Recording file", defaultPath: start, properties: ["dontAddToRecent"], filters: [{ name: "Video", extensions: ["mp4", "mkv", "webm"] }] });
    return r.canceled ? null : r.filePath;
  });
  on("open", (dir, name, ext) => {
    dir = dir && path.isAbsolute(String(dir)) ? path.normalize(String(dir)) : folder();
    if (!["mp4", "mkv", "webm"].includes(ext)) throw new Error("Unknown format");
    fs.mkdirSync(dir, { recursive: true });
    name = clean(name);
    for (let i = 1; i < 1000; i++) {
      const file = path.join(dir, name + (i > 1 ? " (" + i + ")" : "") + "." + ext);
      try { const fd = fs.openSync(file, "wx"), id = ++seq; files.set(id, { fd, path: file, size: 0 }); return { id, path: file }; } catch (error) { if (error.code !== "EEXIST") throw error; }
    }
    throw new Error("Too many files with this name");
  });
  on("write", (id, data) => {
    const f = files.get(id);
    if (!f) throw new Error("The file is closed");
    const b = Buffer.from(data.buffer || data, data.byteOffset || 0, data.byteLength);
    return new Promise((ok, no) => fs.write(f.fd, b, 0, b.length, f.size, error => { if (error) no(error); else { f.size += b.length; ok({ size: f.size }); } }));
  });
  on("close", id => ({ path: end(id) }));
  on("space", async dir => { let d = dir && path.isAbsolute(String(dir)) ? String(dir) : homeDir(); while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d); const s = await fs.promises.statfs(d); return s.bavail * s.bsize; });
  on("show", file => { if (file && fs.existsSync(String(file))) shell.showItemInFolder(path.normalize(String(file))); else { fs.mkdirSync(folder(), { recursive: true }); shell.openPath(folder()); } });
  on("source", n => { const w = windows.get(Number(n)); return w && !w.isDestroyed() ? w.webContents.getMediaSourceId(getMainWindow().webContents) : null; });
  return {
    // the hidden window's options, for a page address with rec=1|2 & w & h (pixels of the recording)
    options(url) {
      const q = new URL(url).searchParams, d = screen.getPrimaryDisplay(), n = (k, a) => Math.max(160, Math.min(3840, Number(q.get(k)) || a)) / d.scaleFactor;
      return { width: Math.round(n("w", 1920)), height: Math.round(n("h", 1080)), x: d.bounds.x, y: d.bounds.y, useContentSize: true, show: false, frame: false, thickFrame: false, focusable: false, skipTaskbar: true, enableLargerThanScreen: true, paintWhenInitiallyHidden: true, backgroundColor: "#000000",
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } };
    },
    created(win, url) { const n = Number(new URL(url).searchParams.get("rec")); windows.set(n, win); win.on("closed", () => { if (windows.get(n) === win) windows.delete(n); }); },
    owns: win => [...windows.values()].includes(win),
    busy: () => files.size, endAll
  };
}
module.exports = { createRecorder, indexMp4 };

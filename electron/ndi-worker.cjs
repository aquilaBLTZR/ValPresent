// vPresenter Pro: NDI receiving, in its own process (electron/feeds.cjs starts it when the app has an NDI feed, or the first time NDI is
// looked at). It loads the NDI runtime that is installed on this computer (NDI Tools, or the one inside Resolume); vPresenter does not
// ship it. Frames go over a MessagePort straight to a Web Worker of the page (feeds.js) as UYVY (BGRA from a source with
// transparency); at most two are on their way at a time, so a busy computer drops frames, never lags behind.
// 1.0.2: one finder runs from the start and knows every IP typed in any feed, and a receiver is opened with the address it found: by
// name alone NDI never reaches a computer that is only known by its IP. feeds.cjs sets NDI to plain TCP (NDI_CONFIG_DIR).
const path = require("node:path"), fs = require("node:fs");
const koffi = require("koffi");
let N = null, finder = null;
const recvs = new Map();
function dll() {
  const dirs = [];
  for (const v of [6, 5, 4, 3, 2]) if (process.env["NDI_RUNTIME_DIR_V" + v]) dirs.push(process.env["NDI_RUNTIME_DIR_V" + v]);
  const pf = process.env.ProgramFiles || "C:\\Program Files";
  dirs.push(path.join(pf, "NDI", "NDI 6 Tools", "Runtime"), path.join(pf, "NDI", "NDI 6 Runtime", "v6"), path.join(pf, "Resolume Arena"), path.join(pf, "Resolume Avenue"));
  return dirs.map(d => path.join(d, "Processing.NDI.Lib.x64.dll")).find(f => fs.existsSync(f)) || null;
}
function load() {
  if (N) return N;
  const file = dll();
  if (!file) throw new Error("NO_RUNTIME");
  const lib = koffi.load(file);
  koffi.struct("NDIsource", { p_ndi_name: "const char *", p_url_address: "const char *" });
  koffi.struct("NDIfind", { show_local_sources: "bool", p_groups: "const char *", p_extra_ips: "const char *" });
  koffi.struct("NDIrecv", { source: "NDIsource", color_format: "int", bandwidth: "int", allow_video_fields: "bool", p_ndi_recv_name: "const char *" });
  koffi.struct("NDIvideo", { xres: "int", yres: "int", FourCC: "int", frame_rate_N: "int", frame_rate_D: "int", picture_aspect_ratio: "float", frame_format_type: "int", timecode: "int64", p_data: "void *", line_stride: "int", p_metadata: "void *", timestamp: "int64" });
  const f = s => lib.func(s);
  N = {
    init: f("bool NDIlib_initialize()"),
    findCreate: f("void *NDIlib_find_create_v2(const NDIfind *s)"),
    findGet: f("void *NDIlib_find_get_current_sources(void *f, _Out_ uint32_t *n)"),
    findDestroy: f("void NDIlib_find_destroy(void *f)"),
    recvCreate: f("void *NDIlib_recv_create_v3(const NDIrecv *s)"),
    recvCapture: f("int NDIlib_recv_capture_v2(void *r, _Out_ NDIvideo *v, void *a, void *m, uint32_t ms)"),
    recvCount: f("int NDIlib_recv_get_no_connections(void *r)"),
    recvFree: f("void NDIlib_recv_free_video_v2(void *r, const NDIvideo *v)"),
    recvDestroy: f("void NDIlib_recv_destroy(void *r)")
  };
  if (!N.init()) { N = null; throw new Error("NDI could not start on this computer"); }
  return N;
}
const ips = new Set(), known = new Map(); // known: source name -> address, as last seen
function look(extra) {
  load();
  const n = ips.size;
  // whole addresses only: a new finder starts empty, so one for every half-typed address made every feed wait for it
  for (const x of String(extra || "").split(/[\s,;]+/)) if (/^\d{1,3}(\.\d{1,3}){3}$/.test(x) && x.split(".").every(n => n < 256)) ips.add(x);
  if (!finder || ips.size !== n) {
    const old = finder;
    finder = N.findCreate({ show_local_sources: true, p_groups: null, p_extra_ips: ips.size ? [...ips].join(",") : null });
    if (old) N.findDestroy.async(old, () => {});
  }
  const c = [0], p = N.findGet(finder, c);
  const list = p && c[0] ? koffi.decode(p, koffi.array("NDIsource", c[0])).map(s => ({ name: s.p_ndi_name, url: s.p_url_address })) : [];
  for (const s of list) known.set(s.name, s.url);
  return list;
}
const nap = ms => new Promise(r => setTimeout(r, ms));
// the first look finds nothing yet: give the network a moment
async function sources(extra) {
  let list = look(extra);
  for (let t = Date.now(); !list.length && Date.now() - t < 1200;) { await nap(40); list = look(); }
  return list;
}
function receiver(r) {
  r.url = known.get(r.name) || null; r.tried = Date.now();
  return N.recvCreate({ source: { p_ndi_name: r.name, p_url_address: r.url }, color_format: 1, bandwidth: r.low ? 0 : 100, allow_video_fields: false, p_ndi_recv_name: "vPresenter Pro" });
}
async function start(id, cfg, port) {
  stop(id);
  look(cfg.ips);
  const r = { h: null, port, name: cfg.source, url: null, out: 0, n: 0, stop: false, fps: cfg.fps || 0, due: 0, seen: Date.now(), quiet: false, timer: 0, low: cfg.low, tried: 0, wait: 1800, again: false };
  recvs.set(id, r);
  const say = m => { try { port.postMessage(m); } catch {} };
  port.on("message", e => { if (e.data === "ack") r.out--; });
  port.on("close", () => { r.stop = true; });
  port.start();
  // an address seen before is used at once (when it has changed, the check below opens the feed again at the new one)
  for (let t = Date.now(); !r.stop && !known.has(r.name) && Date.now() - t < 5000;) { look(); if (!known.has(r.name)) await nap(30); }
  if (r.stop) return;
  r.h = receiver(r);
  if (!r.h) { recvs.delete(id); say({ error: "NDI source could not be opened" }); return; }
  // no picture. Not connected: open it again, at the address it has now (a connection to another network sometimes fails, and NDI does
  // not try again; or its program was started again). Connected: it has none to show (vMix's "Audio" sources).
  r.timer = setInterval(() => {
    const now = Date.now();
    if (r.stop || r.again || now - r.seen < 700) return;
    const on = N.recvCount(r.h) > 0;
    if (!on) look();
    const moved = !on && (known.get(r.name) || null) !== r.url;
    if (!moved && (now - r.seen < 1500 || now - r.tried < r.wait)) return;
    if (!on) { r.wait = Math.min(5000, r.wait * 1.4); r.tried = now; r.again = true; }
    if ((on || r.wait > 2600) && r.quiet !== on + 1) { r.quiet = on + 1; say({ state: on ? "No picture from this source (sound only?)" : "No signal, trying again" }); }
  }, 250);
  const next = () => {
    if (r.stop) { clearInterval(r.timer); N.recvDestroy.async(r.h, () => {}); if (recvs.get(id) === r) recvs.delete(id); return; } // (it can take a second: not on this thread)
    if (r.again) { r.again = false; const old = r.h, h = receiver(r); if (h) { r.h = h; N.recvDestroy.async(old, () => {}); } }
    const v = {};
    N.recvCapture.async(r.h, v, null, null, 100, (err, type) => {
      if (!err && type === 1) {
        try {
          const now = performance.now(), step = r.fps ? 1000 / r.fps : 0;
          r.seen = Date.now(); r.n++; r.wait = 1800;
          if (r.quiet) { r.quiet = false; say({ state: "" }); }
          // the frame rate limit: only for a source that is faster, and by a steady clock (a frame that is a little early still counts)
          const slow = !step || v.frame_rate_N / (v.frame_rate_D || 1) <= r.fps * 1.02 || now >= r.due - 3;
          if (!r.stop && r.out < 2 && slow) {
            if (step) r.due = Math.max(r.due + step, now - step);
            r.out++;
            const data = koffi.decode(v.p_data, koffi.array("uint8_t", v.line_stride * v.yres, "Typed")); // a copy: the frame goes back to NDI below
            port.postMessage({ n: r.n, w: v.xres, h: v.yres, stride: v.line_stride, yuv: v.FourCC === 0x59565955, data });
          }
        } catch (e) { say({ error: String(e && e.message || e) }); }
        N.recvFree(r.h, v);
      }
      setImmediate(next);
    });
  };
  next();
}
function stop(id) { const r = recvs.get(id); if (r) { r.stop = true; recvs.delete(id); } }
process.parentPort.on("message", async e => {
  const m = e.data || {}, reply = x => process.parentPort.postMessage({ ask: m.ask, ...x });
  try {
    if (m.op === "list") reply({ ok: true, list: await sources(m.ips) });
    else if (m.op === "start") { load(); reply({ ok: true }); await start(m.id, m.cfg || {}, e.ports[0]); }
    else if (m.op === "stop") { stop(m.id); reply({ ok: true }); }
  } catch (err) { reply({ ok: false, error: String(err && err.message || err) }); }
});

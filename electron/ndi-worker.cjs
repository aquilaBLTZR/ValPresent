// vPresenter Pro: NDI receiving, in its own process (electron/feeds.cjs starts it the first time NDI is used). It loads the NDI runtime
// that is installed on this computer (NDI Tools, or the one inside Resolume); vPresenter does not ship it. Frames go to
// the page over a MessagePort as BGRX / BGRA; at most two are on their way at a time, so a busy page drops frames, never lags.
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
    recvFree: f("void NDIlib_recv_free_video_v2(void *r, const NDIvideo *v)"),
    recvDestroy: f("void NDIlib_recv_destroy(void *r)")
  };
  if (!N.init()) { N = null; throw new Error("NDI could not start on this computer"); }
  return N;
}
function sources(ips) {
  load();
  if (!finder || finder.ips !== ips) { if (finder) N.findDestroy(finder.h); finder = { ips, h: N.findCreate({ show_local_sources: true, p_groups: null, p_extra_ips: ips || null }) }; }
  const n = [0], p = N.findGet(finder.h, n);
  return p && n[0] ? koffi.decode(p, koffi.array("NDIsource", n[0])).map(s => ({ name: s.p_ndi_name, url: s.p_url_address })) : [];
}
function start(id, cfg, port) {
  stop(id);
  load();
  const src = sources(cfg.ips || "").find(s => s.name === cfg.source);
  const h = N.recvCreate({ source: { p_ndi_name: cfg.source, p_url_address: src ? src.url : null }, color_format: 0, bandwidth: cfg.low ? 0 : 100, allow_video_fields: false, p_ndi_recv_name: "vPresenter Pro" });
  if (!h) throw new Error("NDI source could not be opened");
  const r = { h, port, out: 0, stop: false, last: 0, gap: cfg.fps ? 1000 / cfg.fps - 4 : 0 };
  recvs.set(id, r);
  port.on("message", e => { if (e.data === "ack") r.out--; });
  port.on("close", () => { r.stop = true; });
  port.start();
  const next = () => {
    if (r.stop) { N.recvDestroy(h); if (recvs.get(id) === r) recvs.delete(id); return; }
    const v = {};
    N.recvCapture.async(h, v, null, null, 200, (err, type) => {
      if (!err && type === 1) {
        try {
          const now = Date.now();
          if (!r.stop && r.out < 2 && now - r.last >= r.gap) {
            r.last = now; r.out++;
            const size = v.line_stride * v.yres;
            const data = koffi.decode(v.p_data, koffi.array("uint8_t", size, "Typed")); // a copy: the frame goes back to NDI below
            port.postMessage({ w: v.xres, h: v.yres, stride: v.line_stride, data });
          }
        } catch (e) { try { port.postMessage({ error: String(e && e.message || e) }); } catch {} }
        N.recvFree(h, v);
      }
      setImmediate(next);
    });
  };
  next();
}
function stop(id) { const r = recvs.get(id); if (r) { r.stop = true; recvs.delete(id); } }
process.parentPort.on("message", e => {
  const m = e.data || {}, reply = x => process.parentPort.postMessage({ ask: m.ask, ...x });
  try {
    if (m.op === "list") reply({ ok: true, list: sources(m.ips || "") });
    else if (m.op === "start") { start(m.id, m.cfg || {}, e.ports[0]); reply({ ok: true }); }
    else if (m.op === "stop") { stop(m.id); reply({ ok: true }); }
  } catch (err) { reply({ ok: false, error: String(err && err.message || err) }); }
});

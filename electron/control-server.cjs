// Wireless Control (2.0): phones, tablets or other computers control vPresenter through a link.
//
// Three links, each with its own secret word in the address, for three people at once:
//   Full Control     lyrics and VJ loops
//   Lyric Control    lyrics only
//   VJ Loop Control  VJ loops only
// Everyone can switch songs and playlists, add and delete songs (2.0.18), and sees a live preview of Project Output (WebRTC video, 30 frames a second;
// a phone that cannot connect that way gets a picture stream instead).
//
// One device per link: the first device that opens a link holds it (while it is connected, and 2 minutes after it
// goes away, so a phone whose screen locked gets it back). Another device sees "in use by ...". A device holds one link
// at most. The operator (admin) sees who holds each link, can let it go (DISCONNECT), or make a new link (the old one
// stops working).
//
// This server is separate from the read-only browser-source server (overlay-server.cjs) because it takes commands.
// It runs only while Wireless Control is on, and listens on the network (phones are other devices), so Windows may ask
// once to allow vPresenter on the network. Tests pass --vp-control-host=127.0.0.1.
//
//   GET  /<key>              the control page (electron/control.html)
//   POST /<key>/hello        {device, name}: take the link -> {ok, role} or {ok:false, reason, by}
//   GET  /<key>/events       state from the main window (Server-Sent Events), ?device=
//   POST /<key>/cmd          {device, action, ...} -> the main window (only the actions of that link)
//   POST /<key>/rtc          {device, sdp}: a WebRTC offer for the live preview -> {ok, sdp} (the answer; electron/control-rtc.cjs)
//   GET  /<key>/preview      Project Output as a JPEG stream (multipart/x-mixed-replace), ?device= (for a phone without WebRTC)
//   GET  /<key>/thumb/<id>   a VJ loop's thumbnail
//   POST /<key>/ask          {device, action, ...} -> the main window's answer (2.0.18: search the song library, add or delete
//                            a song, the presets and using one; only the actions of that link)
//        /<key>/upload...    VJ loops sent from the device (2.0.18, Full and VJ Loop Control): electron/control-uploads.cjs
//
// 2.0.10 Broadcast Link: the same links also work from anywhere over the internet, at
// <Broadcast Link>/control/<key> (overlay-server.cjs hands those requests to handleLink, only while Wireless Control is
// on). Cloudflare's quick tunnels carry no event streams, so a page there asks for the state instead:
//   GET  /<key>/poll         ?device=&since=N: waits up to 20 s for a state newer than N -> {v, state}, or {released: why}
//   GET  /<key>/frame        ?device=: one JPEG of the preview (the page asks about 3 a second)
// and gets no WebRTC preview (/rtc answers 404 there): it would need the computer's local addresses, which a phone
// elsewhere cannot reach.
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { createUploads } = require("./control-uploads.cjs");

const DEFAULT_PORT = 7380;
const PORT_TRIES = 10;
const GRACE_MS = 2 * 60 * 1000;
const POLL_WAIT = 20000;
const POLL_SEEN = 30000; // a page over the link that asked in the last 30 s counts as connected
const ROLES = ["full", "lyrics", "vj", "scroll"];
const ROLE_NAME = { full: "Full Control", lyrics: "Lyric Control", vj: "VJ Loop Control", scroll: "Scrolling Control" };
const COMMON = ["song", "playlist"];
const LYRICS = ["lyric", "next", "prev", "show", "hide"];
const VJ = ["loop", "vjstop", "vjnext", "vjprev", "cell", "column", "clearlayer"];
const SCROLL = ["scrollon", "scrollplay", "scrollspeed", "scrollmove", "scrolltop", "scrollto", "scrollmulti", "scrollsync"]; // 3.0 the scrolling lyrics
const ALLOWED = {
  scroll: new Set([...COMMON, ...SCROLL]),
  full: new Set([...COMMON, ...LYRICS, ...VJ, ...SCROLL]),
  lyrics: new Set([...COMMON, ...LYRICS]),
  vj: new Set([...COMMON, ...VJ])
};
const SONGS = ["library", "librarysong", "songadd", "songdelete"];
const PRESETS = ["presets", "preset"];
const ASKS = { full: new Set([...SONGS, ...PRESETS]), lyrics: new Set([...SONGS, ...PRESETS]), vj: new Set(SONGS), scroll: new Set(SONGS) };
const SENDS_LOOPS = new Set(["full", "vj"]);
const newKey = () => {
  // 10 letters and digits (no look-alikes), easy to type on a phone
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(10);
  let s = "";
  for (const b of bytes) s += abc[b % abc.length];
  return s;
};

function lanAddresses() {
  const list = [];
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const a of addresses || []) {
      if ((a.family !== "IPv4" && a.family !== 4) || a.internal || a.address.startsWith("169.254.")) continue;
      if (!list.includes(a.address)) list.push(a.address);
    }
  }
  const rank = ip => /^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
  return list.sort((a, b) => rank(a) - rank(b));
}

// "iPhone", "Android phone (SM-S918B)", "Windows computer" ... when the device gives no name of its own
function deviceKind(ua) {
  ua = String(ua || "");
  if (/iPad/.test(ua) || /Macintosh/.test(ua) && /Mobile/.test(ua)) return "iPad";
  if (/iPhone/.test(ua)) return "iPhone";
  const a = /Android[^;)]*;\s*([^;)]+?)(?:\sBuild|\))/.exec(ua);
  if (/Android/.test(ua)) return (/Mobile/.test(ua) ? "Android phone" : "Android tablet") + (a && a[1] && !/^(K|wv)$/.test(a[1].trim()) ? " (" + a[1].trim() + ")" : "");
  if (/Windows/.test(ua)) return "Windows computer";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Linux/.test(ua)) return "Linux computer";
  return "Device";
}
const cleanName = s => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);

function createControlServer({ settingsFile, pageFile, iconFile, port, host, onStatus, onCommand, onAsk, uploadDir, capture, rtc, low, scrollFont }) {
  const preferredPort = port || DEFAULT_PORT;
  let settings = { on: false, keys: {} };
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, "utf8")) }; } catch {}
  settings.on = settings.on === true;
  settings.keys = settings.keys && typeof settings.keys === "object" ? settings.keys : {};
  for (const r of ROLES) if (typeof settings.keys[r] !== "string" || !/^[a-z0-9]{10}$/.test(settings.keys[r])) settings.keys[r] = newKey();
  const saveSettings = () => { try { fs.writeFileSync(settingsFile, JSON.stringify(settings)); } catch {} };
  saveSettings();

  let server = null, boundPort = 0, error = "";
  let state = "{}", stateV = 1;
  const gone = new Map(); // device -> why it was let go (told to a page over the link at its next poll)
  const thumbs = new Map(); // loop id -> {type, data}
  // role -> {device, name, since, lastSeen, events:Set(res), previews:Set(res), polls:Set(fn), polledAt, link}
  const holders = new Map();
  const roleOfKey = key => ROLES.find(r => settings.keys[r] === key) || "";

  // a question to the main window; its answer is an object ({ok:false, error} when something went wrong)
  const askMain = async (q, ms) => { try { return onAsk ? await onAsk(q, ms) : null; } catch { return null; } };
  const uploads = createUploads({ dir: uploadDir, ask: askMain });

  const polling = h => h.polls.size > 0 || Date.now() - h.polledAt < POLL_SEEN;
  const online = h => h.events.size > 0 || polling(h);
  const alive = h => !!h && (h.events.size > 0 || h.previews.size > 0 || h.polls.size > 0 || Date.now() - h.lastSeen < GRACE_MS);
  function status() {
    const ips = boundPort && host !== "127.0.0.1" ? lanAddresses() : [];
    const urls = {};
    for (const r of ROLES) {
      const k = settings.keys[r];
      urls[r] = boundPort ? (ips.length ? ips : ["127.0.0.1"]).map(ip => `http://${ip}:${boundPort}/${k}`) : [];
    }
    const devices = {};
    for (const r of ROLES) {
      const h = holders.get(r);
      devices[r] = h && alive(h) ? { name: h.name, online: online(h), since: h.since, link: !!h.link } : null;
    }
    return { on: settings.on, running: !!boundPort, port: boundPort, preferredPort, local: host === "127.0.0.1", urls, keys: { ...settings.keys }, devices, error };
  }
  const changed = () => { try { onStatus && onStatus(status()); } catch {} };

  function sse(res, data) {
    if (res.writableLength > 4 << 20) { try { res.destroy(); } catch {} return; }
    res.write(`data: ${data}\n\n`);
  }
  function release(role, why) {
    const h = holders.get(role);
    if (!h) return;
    holders.delete(role);
    for (const res of h.events) { try { sse(res, JSON.stringify({ type: "released", why })); res.end(); } catch {} }
    if (h.link) {
      gone.set(h.device, why);
      if (gone.size > 50) gone.delete(gone.keys().next().value);
      for (const w of [...h.polls]) w({ released: why });
    }
    for (const res of h.previews) { try { res.end(); } catch {} }
    if (rtc) rtc.close(role + ":" + h.device);
    uploads.dropRole(role).catch(() => {});
    changed();
  }

  function readBody(req, max = 16384) {
    return new Promise((resolve, reject) => {
      let size = 0; const parts = [];
      req.on("data", c => { size += c.length; if (size > max) { reject(new Error("too large")); req.destroy(); } else parts.push(c); });
      req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(parts).toString("utf8") || "{}")); } catch (e) { reject(e); } });
      req.on("error", reject);
    });
  }
  const json = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
  const holds = (role, device) => { const h = holders.get(role); return !!h && h.device === device; };

  // previews: one capture loop for everyone (about 3 frames a second) while a preview is open
  let previewTimer = 0, capturing = false;
  const previewClients = () => [...holders.values()].reduce((n, h) => n + h.previews.size, 0);
  function previewLoop() {
    if (previewTimer || !capture) return;
    const tick = async () => {
      previewTimer = 0;
      if (!previewClients()) return;
      if (!capturing) {
        capturing = true;
        let jpg = null;
        try { jpg = await capture(); } catch {}
        capturing = false;
        if (jpg && jpg.length) {
          const head = `--vpframe\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpg.length}\r\n\r\n`;
          for (const h of holders.values()) for (const res of h.previews) {
            if (res.writableLength > 1 << 20) continue; // a slow phone skips frames
            res.write(head); res.write(jpg); res.write("\r\n");
          }
        }
      }
      previewTimer = setTimeout(tick, 330);
    };
    previewTimer = setTimeout(tick, 0);
  }

  // one JPEG of the preview for pages over the link; a page asking within 250 ms of another gets the same picture
  let frame = null, frameAt = 0, framePending = null, frameAsked = 0;
  function frameNow() {
    frameAsked = Date.now();
    if (frame && Date.now() - frameAt < 250) return Promise.resolve(frame);
    if (!framePending) {
      framePending = Promise.resolve().then(() => capture ? capture() : null)
        .then(jpg => { if (jpg && jpg.length) { frame = jpg; frameAt = Date.now(); } return frame; }, () => frame)
        .finally(() => { framePending = null; });
    }
    return framePending;
  }
  const quiet = { "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };

  async function handle(req, res, link) {
    let url;
    try { url = new URL(req.url, "http://control"); } catch { res.writeHead(400); return res.end(); }
    const parts = url.pathname.split("/").filter(Boolean);
    if (url.pathname === "/favicon.ico" && iconFile) {
      return fs.readFile(iconFile, (err, ico) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "Content-Type": "image/x-icon", "Cache-Control": "max-age=86400" }); res.end(ico);
      });
    }
    const role = parts.length ? roleOfKey(parts[0]) : "";
    if (!role) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>vPresenter</title><body style="font:16px system-ui;background:#101216;color:#e6e9ee;display:grid;place-items:center;height:90vh;margin:0;text-align:center"><p>This vPresenter link does not work (any more).<br>Ask the operator for the current one.</p>');
    }
    const sub = parts[1] || "", device = String(url.searchParams.get("device") || "").slice(0, 64);
    if (!sub && req.method === "GET") {
      return fs.readFile(pageFile, (err, html) => {
        if (err) { res.writeHead(500); return res.end(); }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...quiet });
        res.end(String(html).split("__VP_ROLE_NAME__").join(ROLE_NAME[role]).split("__VP_ROLE__").join(role).split("__VP_VIA__").join(link ? "link" : ""));
      });
    }
    if (sub === "hello" && req.method === "POST") {
      let body;
      try { body = await readBody(req); } catch { return json(res, 400, { ok: false }); }
      const dev = String(body.device || "").slice(0, 64);
      if (!/^[\w-]{8,64}$/.test(dev)) return json(res, 400, { ok: false });
      const name = cleanName(body.name) || deviceKind(req.headers["user-agent"]);
      for (const r of ROLES) {
        const h = holders.get(r);
        if (r !== role && h && h.device === dev && alive(h)) return json(res, 409, { ok: false, reason: "other", by: ROLE_NAME[r] });
      }
      const h = holders.get(role);
      if (h && h.device !== dev && alive(h)) return json(res, 409, { ok: false, reason: "busy", by: h.name });
      gone.delete(dev);
      if (h && h.device === dev) { h.name = name; h.lastSeen = Date.now(); h.link = !!link; }
      else holders.set(role, { device: dev, name, since: Date.now(), lastSeen: Date.now(), events: new Set(), previews: new Set(), polls: new Set(), polledAt: 0, link: !!link });
      changed();
      return json(res, 200, { ok: true, role, name, roleName: ROLE_NAME[role], kind: deviceKind(req.headers["user-agent"]) });
    }
    if (sub === "events" && req.method === "GET") {
      if (!holds(role, device)) return json(res, 409, { ok: false, reason: "released" });
      const h = holders.get(role);
      req.socket.setNoDelay(true); req.socket.setKeepAlive(true, 10000); req.socket.setTimeout(0);
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive" });
      res.write("retry: 1500\n\n");
      sse(res, state);
      h.events.add(res); h.lastSeen = Date.now();
      const gone = () => { if (h.events.delete(res)) { h.lastSeen = Date.now(); changed(); } };
      req.on("close", gone); res.on("error", gone);
      changed();
      return;
    }
    if (sub === "poll" && req.method === "GET") {
      if (!holds(role, device)) {
        const why = gone.get(device);
        if (why) { gone.delete(device); return json(res, 200, { released: why }); }
        return json(res, 409, { ok: false, reason: "released" });
      }
      const h = holders.get(role);
      const wasOnline = online(h);
      h.lastSeen = h.polledAt = Date.now();
      const since = Number(url.searchParams.get("since")) || 0;
      let done = false, timer = 0;
      const answer = extra => {
        if (done) return;
        done = true; clearTimeout(timer); h.polls.delete(answer);
        h.lastSeen = h.polledAt = Date.now();
        try {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
          res.end(extra ? JSON.stringify(extra) : '{"v":' + stateV + ',"state":' + state + "}");
        } catch {}
      };
      if (!wasOnline) changed();
      if (since !== stateV) return answer();
      h.polls.add(answer);
      timer = setTimeout(() => answer(), POLL_WAIT);
      req.on("close", () => { if (!done) { done = true; clearTimeout(timer); h.polls.delete(answer); } });
      return;
    }
    if (sub === "frame" && req.method === "GET") {
      if (!holds(role, device)) { res.writeHead(409, { "Cache-Control": "no-store" }); return res.end(); }
      holders.get(role).lastSeen = Date.now();
      if (low && low()) await new Promise(r => setTimeout(r, 700)); // 2.0.20 Low bandwidth: about one picture a second
      const jpg = await frameNow();
      if (!jpg) { res.writeHead(204, { "Cache-Control": "no-store" }); return res.end(); }
      res.writeHead(200, { "Content-Type": "image/jpeg", "Content-Length": jpg.length, "Cache-Control": "no-store" });
      return res.end(jpg);
    }
    if (sub === "cmd" && req.method === "POST") {
      let body;
      try { body = await readBody(req); } catch { return json(res, 400, { ok: false }); }
      if (!holds(role, String(body.device || ""))) return json(res, 409, { ok: false, reason: "released" });
      const action = String(body.action || "");
      if (!ALLOWED[role].has(action)) return json(res, 403, { ok: false, reason: "not this link" });
      holders.get(role).lastSeen = Date.now();
      const num = v => Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : -1;
      try { onCommand && onCommand({ role, by: holders.get(role).name, action, index: num(body.index), layer: num(body.layer), col: num(body.col), id: String(body.id || "").slice(0, 120) }); } catch {}
      res.writeHead(204, { "Cache-Control": "no-store" });
      return res.end();
    }
    if (sub === "ask" && req.method === "POST") {
      let body;
      try { body = await readBody(req, 400000); } catch { return json(res, 400, { ok: false, error: "That is too long." }); }
      if (!holds(role, String(body.device || ""))) return json(res, 409, { ok: false, reason: "released" });
      const action = String(body.action || "");
      if (!ASKS[role].has(action)) return json(res, 403, { ok: false, error: "Not allowed on this link." });
      const h = holders.get(role), text = (v, n) => String(v === undefined || v === null ? "" : v).slice(0, n);
      h.lastSeen = Date.now();
      const a = await askMain({ action, by: h.name, role, q: text(body.q, 200), index: Number.isInteger(body.index) ? body.index : -1, name: text(body.name, 300), lyrics: text(body.lyrics, 200000), kind: body.kind === "m" ? "m" : "t", ref: text(body.ref, 80) });
      return json(res, 200, a && typeof a === "object" ? a : { ok: false, error: "vPresenter did not answer. Try again." });
    }
    if (sub === "upload") {
      if (!SENDS_LOOPS.has(role)) return json(res, 403, { ok: false, error: "Not allowed on this link." });
      if (!parts[2]) {
        if (req.method !== "POST") { res.writeHead(405); return res.end(); }
        let body;
        try { body = await readBody(req); } catch { return json(res, 400, { ok: false }); }
        const dev = String(body.device || "");
        if (!holds(role, dev)) return json(res, 409, { ok: false, reason: "released" });
        const h = holders.get(role); h.lastSeen = Date.now();
        return json(res, 200, await uploads.begin({ role, device: dev, by: h.name, name: body.name, size: Number(body.size), layer: Number.isInteger(body.layer) ? body.layer : -1 }));
      }
      if (!holds(role, device)) { req.resume(); return json(res, 409, { ok: false, reason: "released" }); }
      holders.get(role).lastSeen = Date.now();
      const up = uploads.find(parts[2], role, device);
      if (!up) { req.resume(); return json(res, 404, { ok: false, reason: "gone" }); }
      if (req.method === "GET") return json(res, 200, uploads.status(up));
      if (req.method !== "POST") { res.writeHead(405); return res.end(); }
      if (parts[3] === "done") return json(res, 200, uploads.done(up));
      if (parts[3] === "cancel") { if (up.state !== "adding") await uploads.discard(up); return json(res, 200, { ok: true }); }
      const answer = await uploads.piece(up, Number(url.searchParams.get("off")), req);
      const h = holders.get(role); if (h) h.lastSeen = Date.now();
      if (!res.destroyed) json(res, 200, answer);
      return;
    }
    if (sub === "rtc" && req.method === "POST") {
      if (!rtc || link) return json(res, 404, { ok: false });
      let body;
      try { body = await readBody(req, 65536); } catch { return json(res, 400, { ok: false }); }
      const dev = String(body.device || "");
      if (!holds(role, dev)) return json(res, 409, { ok: false, reason: "released" });
      const sdp = String(body.sdp || "");
      if (!/^v=0\r?\n/.test(sdp)) return json(res, 400, { ok: false });
      holders.get(role).lastSeen = Date.now();
      let answer = null;
      try { answer = await rtc.offer(role + ":" + dev, sdp); } catch { answer = null; }
      if (!holds(role, dev)) { rtc.close(role + ":" + dev); return json(res, 409, { ok: false, reason: "released" }); }
      return json(res, 200, answer ? { ok: true, sdp: answer } : { ok: false });
    }
    if (sub === "preview" && req.method === "GET") {
      if (!holds(role, device)) { res.writeHead(409); return res.end(); }
      const h = holders.get(role);
      req.socket.setNoDelay(true); req.socket.setTimeout(0);
      res.writeHead(200, { "Content-Type": "multipart/x-mixed-replace; boundary=vpframe", "Cache-Control": "no-store", Connection: "close" });
      h.previews.add(res);
      const gone = () => { h.previews.delete(res); };
      req.on("close", gone); res.on("error", gone);
      previewLoop();
      return;
    }
    if (sub === "font" && parts[2] && scrollFont && req.method === "GET") return scrollFont(req, res, parts[2], quiet);
    if (sub === "thumb" && parts[2] && req.method === "GET") {
      const t = thumbs.get(decodeURIComponent(parts[2]));
      if (!t) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": t.type, "Cache-Control": "max-age=3600" });
      return res.end(t.data);
    }
    res.writeHead(404); res.end();
  }

  function listen() {
    const ports = [];
    if (boundPort) ports.push(boundPort);
    for (let p = preferredPort; p < preferredPort + PORT_TRIES; p++) if (!ports.includes(p)) ports.push(p);
    return new Promise(resolve => {
      const tryPort = i => {
        if (i >= ports.length) { error = `Ports ${preferredPort}-${preferredPort + PORT_TRIES - 1} are all in use.`; return resolve(false); }
        const s = http.createServer((req, res) => { handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }); });
        s.keepAliveTimeout = 5000;
        s.once("error", e => {
          s.close();
          if (e.code === "EADDRINUSE" || e.code === "EACCES") return tryPort(i + 1);
          error = e.message; resolve(false);
        });
        s.listen(ports[i], host || "0.0.0.0", () => { server = s; boundPort = ports[i]; error = ""; resolve(true); });
      };
      tryPort(0);
    });
  }
  function stop() {
    for (const r of [...holders.keys()]) release(r, "off");
    clearTimeout(previewTimer); previewTimer = 0;
    if (rtc) rtc.closeAll();
    if (!server) return Promise.resolve();
    const s = server; server = null; boundPort = 0;
    return new Promise(resolve => { s.close(() => resolve()); try { s.closeAllConnections(); } catch {} });
  }
  const ping = setInterval(() => {
    for (const h of holders.values()) for (const res of h.events) { try { res.write(": ping\n\n"); } catch {} }
    // a holder that has been away longer than the grace time lets go of the link
    let drop = false;
    for (const [r, h] of holders) {
      if (!alive(h)) { holders.delete(r); drop = true; continue; }
      // a page over the link that stopped asking shows as away
      const on = online(h);
      if (h.link && h.wasOnline !== undefined && h.wasOnline !== on) drop = true;
      h.wasOnline = on;
    }
    if (drop) changed();
  }, 5000);
  ping.unref();

  return {
    status,
    async setOn(on) {
      settings.on = on === true; saveSettings();
      if (settings.on && !server) await listen();
      if (!settings.on) await stop();
      changed();
      return status();
    },
    async start() { if (settings.on && !server) await listen(); changed(); return status(); },
    release(role) { if (ROLES.includes(role)) release(role, "admin"); return status(); },
    renew(role) {
      if (!ROLES.includes(role)) return status();
      release(role, "renewed");
      settings.keys[role] = newKey(); saveSettings(); changed();
      return status();
    },
    // the main window's state (JSON text), sent to every controller when it changes
    publish(json) {
      if (typeof json !== "string" || json === state) return;
      state = json; stateV++;
      for (const h of holders.values()) {
        for (const res of h.events) sse(res, json);
        for (const w of [...h.polls]) w();
      }
    },
    // a request over Broadcast Link (path = /<key>/...), only while Wireless Control is on
    handleLink(req, res, p) {
      if (!settings.on) {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...quiet });
        return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>vPresenter</title><body style="font:16px system-ui;background:#101216;color:#e6e9ee;display:grid;place-items:center;height:90vh;margin:0;text-align:center"><p>Wireless control is off.<br>Ask the operator to turn it on.</p>');
      }
      const q = req.url.indexOf("?");
      req.url = p + (q >= 0 ? req.url.slice(q) : "");
      handle(req, res, true).catch(() => { try { res.writeHead(500); res.end(); } catch {} });
    },
    setThumbs(list) {
      thumbs.clear();
      for (const t of Array.isArray(list) ? list : []) {
        const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(t.thumbnail || ""));
        if (m && t.id) thumbs.set(String(t.id), { type: m[1], data: Buffer.from(m[2], "base64") });
      }
    },
    readUpload: (id, off, len) => uploads.read(id, off, len),
    connected: () => [...holders.values()].filter(online).length,
    previewing: () => previewClients() > 0 || !!(rtc && rtc.viewers() > 0) || Date.now() - frameAsked < 5000,
    async close() { clearInterval(ping); uploads.close(); await stop(); }
  };
}

module.exports = { createControlServer, DEFAULT_PORT, ROLES };

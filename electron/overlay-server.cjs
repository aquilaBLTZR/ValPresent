// Lyrics overlay for OBS and vMix: a small read-only web server in the desktop shell.
//
//   GET /overlay          Lyrics Output: index.html, which sees this address and runs as a lyrics-only output
//                         with a truly transparent background (OBS Browser Source, vMix Web Browser input), in the
//                         lyric's own style
//   GET /subtitle         Subtitle Output: the same page, always in subtitle mode (Arial, hard drop shadow, plain fade)
//   GET /overlay/events   lyric updates from the main window, as Server-Sent Events (the page reconnects by itself;
//                         the subtitle page adds ?kind=subtitle, so the two are counted apart)
//   GET /overlay-sw.js    service worker: keeps a copy of the page so OBS can load it while vPresenter is closed;
//                         the page then waits and connects when vPresenter starts
//   GET /data/lyrics.json the lyric on screen now (empty while lyrics are hidden), for a vMix Data Source (JSON):
//   GET /data/lyrics.xml    [{"Lyric": "..."}], the same as XML (rows //row) and as plain text
//   GET /data/lyrics.txt
//   (The matching vMix title, Arial with a hard drop shadow, is saved from the Subtitle Output window.)
//   GET /project          2.0: Project Output in a browser (lyrics and VJ loops), the same page as the Project Output
//   GET /vjloop             window; /vjloop is VJ Loop Output (no lyrics). The main window's output messages reach them
//   GET /output/events      as Server-Sent Events (?kind=project or vjloop); /output/request asks the main window to
//   GET /output/request     send everything again (as an output window does when it opens)
//   GET /media/<id>       a VJ loop's video, read from the main window's loop store (Range requests for <video>)
//
// OBS text: with "OBS text file" on (Subtitle Output window, saved in overlay.json) the lyric on screen is also written to
// C:\Users\<name>\vPresenter\vPresenter Lyrics.txt (it was in Documents\vPresenter before: see main.cjs, vpHomeDir) for an OBS Text (GDI+) source with "Read from file".
//
// It serves nothing else and accepts no commands (/output/request only asks for the current state again). By default it listens on this computer only (127.0.0.1).
// "Allow other computers" (saved in overlay.json in the profile folder) makes it listen on the network as well.
//
// 2.0.9 Broadcast Link: the same pages from anywhere, through a tunnel to the internet (electron/broadcast.cjs runs
// cloudflared). The tunnel reaches a second server here (broadcastListen, 127.0.0.1 only, never the network), which
// answers only under the link's secret key: /<key>/overlay, /subtitle, /project, /vjloop, /media/<id>, /data/lyrics.*,
// /output/request, and /<key>/poll instead of the event streams (Cloudflare's quick tunnels do not carry Server-Sent
// Events): ?ch=overlay|output&kind=..&id=<page>&since=<seq> waits up to 20 s and returns {seq, reset, msgs} (reset: the
// page missed messages or is new, msgs is then the latest state, as an event stream sends on connect). A page that
// polled in the last 30 s counts as connected (with the local pages in clients / projectClients / vjloopClients).
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TEXT_FILE_NAME = "vPresenter Lyrics.txt";
const xmlEscape = s => String(s).replace(/[<>&'"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

const DEFAULT_PORT = 7350;
const PORT_TRIES = 10;
const MAX_BACKLOG = 1 << 20; // a client that has not read 1 MB of updates is gone; drop it
const WEB_BACKLOG = 8 << 20; // the browser Project Output gets larger messages (the layer composition)
const MEDIA_CHUNK = 4 << 20; // a loop's video is read from the main window in pieces of 4 MB
const BC_WAIT = 20000; // Broadcast Link: a poll waits this long for news (Cloudflare closes an answer after 100 s)
const BC_SEEN = 30000; // a page that has not polled for this long is gone
const BC_KEEP = 4 << 20; // messages kept per channel for pages that poll again (bytes)
const BC_KEY = /^[a-z0-9]{20}$/;

const SERVICE_WORKER = `// vPresenter Lyrics / Subtitle Output: network first, the last good copy of the page when vPresenter is closed
// (both addresses are the same page, which reads its own address).
const CACHE = 'vpresenter-overlay';
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request('/overlay', { cache: 'no-store' }))));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !/^\\/(overlay|subtitle)\\/?$/.test(url.pathname)) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put('/overlay', copy)); }
    return response;
  }).catch(() => caches.match('/overlay').then(cached => cached || Response.error())));
});
`;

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

function createOverlayServer({ indexFile, settingsFile, port, onStatus, textDir, onWebRequest, readMedia, scrollFont }) {
  const preferredPort = port || DEFAULT_PORT;
  let settings = { lan: false, textFile: false };
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, "utf8")) }; } catch {}
  settings.lan = settings.lan === true;
  settings.textFile = settings.textFile === true && !!textDir;
  const textFilePath = textDir ? path.join(textDir, TEXT_FILE_NAME) : "";
  let lyric = "";
  let textWritten = null;
  let textError = "";
  const saveSettings = () => { try { fs.writeFileSync(settingsFile, JSON.stringify(settings)); } catch {} };
  function writeTextFile() {
    if (!settings.textFile || textWritten === lyric) return;
    const value = lyric;
    try {
      fs.mkdirSync(textDir, { recursive: true });
      fs.writeFileSync(textFilePath, value, "utf8");
      textWritten = value;
      if (textError) { textError = ""; changed(); }
    } catch (e) {
      if (textError !== e.message) { textError = e.message; changed(); }
    }
  }

  let server = null;
  let boundPort = 0;
  let error = "";
  let lastSync = null;
  const clients = new Set();
  const subtitleClients = new Set(); // the ones that are Subtitle Output pages (also in clients)
  // 2.0 browser Project Output / VJ Loop Output pages (not in clients: they are not lyric overlays)
  const webClients = new Map(); // res -> "project" | "vjloop" | "scroll"
  const lastScroll = new Map(); // 3.0 the scrolling lyrics (messages "vp-scroll-…"): the latest text and place, always kept, only for /scroll pages
  const scrollPage = path.join(__dirname, "scroll.html");
  const FONT = /^\/scroll\/font\/([a-z]+\.ttf)$/; // the scrolling lyrics' font (scroll-fonts.cjs)
  const lastWeb = new Map(); // message type -> its latest JSON, for a page that connects later
  const webCount = kind => [...webClients.values()].filter(k => k === kind).length;

  // Broadcast Link (see the top): its server, key, the pages polling it and the messages kept for them
  let bcServer = null, bcPort = 0, bcKey = "", bcWord = "", bcInfo = null, bcAsked = 0, bcAskTimer = 0;
  let bcControl = null; // Wireless Control's requests over the link: (req, res, "/<control key>/...")
  const bcViewers = new Map(); // page id -> { kind: lyrics | subtitle | project | vjloop, at }
  const bcChan = () => ({ seq: 1, list: [], bytes: 0, waiters: new Set(), syncAt: 0, syncData: "" }); // seq starts at 1: since=0 means a new page
  const bcChans = { overlay: bcChan(), output: bcChan(), scroll: bcChan() };
  const bcCount = kind => { let n = 0; for (const v of bcViewers.values()) if (v.kind === kind) n++; return n; };
  const bcOutputs = () => bcCount("project") + bcCount("vjloop");
  const bcLow = () => { try { return !!(bcInfo && bcInfo().low); } catch { return false; } }; // 2.0.20 Low bandwidth

  function status() {
    const local = boundPort ? `http://127.0.0.1:${boundPort}/overlay` : "";
    const subtitle = boundPort ? `http://127.0.0.1:${boundPort}/subtitle` : "";
    const base = boundPort ? `http://127.0.0.1:${boundPort}/data/` : "";
    return {
      data: base ? { json: base + "lyrics.json", xml: base + "lyrics.xml", text: base + "lyrics.txt" } : null,
      textFile: settings.textFile,
      textFilePath,
      textError,
      running: !!boundPort,
      port: boundPort,
      preferredPort,
      local,
      subtitle,
      network: boundPort && settings.lan ? lanAddresses().map(ip => `http://${ip}:${boundPort}/overlay`) : [],
      networkSubtitle: boundPort && settings.lan ? lanAddresses().map(ip => `http://${ip}:${boundPort}/subtitle`) : [],
      project: boundPort ? `http://127.0.0.1:${boundPort}/project` : "",
      vjloop: boundPort ? `http://127.0.0.1:${boundPort}/vjloop` : "",
      networkProject: boundPort && settings.lan ? lanAddresses().map(ip => `http://${ip}:${boundPort}/project`) : [],
      networkVjloop: boundPort && settings.lan ? lanAddresses().map(ip => `http://${ip}:${boundPort}/vjloop`) : [],
      // connected pages, Broadcast Link's included (its own counts are in broadcast.viewers)
      scroll: boundPort ? `http://127.0.0.1:${boundPort}/scroll` : "",
      networkScroll: boundPort && settings.lan ? lanAddresses().map(ip => `http://${ip}:${boundPort}/scroll`) : [],
      scrollClients: webCount("scroll") + bcCount("scroll"),
      projectClients: webCount("project") + bcCount("project"),
      vjloopClients: webCount("vjloop") + bcCount("vjloop"),
      lan: settings.lan,
      clients: clients.size + bcCount("lyrics") + bcCount("subtitle"), // every connected page (Lyrics Output and Subtitle Output)
      lyricsClients: clients.size - subtitleClients.size + bcCount("lyrics"),
      subtitleClients: subtitleClients.size + bcCount("subtitle"),
      broadcast: broadcastStatus(),
      error
    };
  }
  // Broadcast Link's part of the status: broadcast.cjs gives its state (on, state, base address ...); the links and
  // the pages watching them are added here.
  function broadcastStatus() {
    let b = null;
    try { b = bcInfo ? bcInfo() : null; } catch {}
    if (!b) return null;
    const base = b.base || "";
    const at = p => base ? base + p : "";
    return {
      ...b,
      links: { overlay: at("/overlay"), subtitle: at("/subtitle"), project: at("/project"), vjloop: at("/vjloop"), scroll: at("/scroll"),
        json: at("/data/lyrics.json"), xml: at("/data/lyrics.xml"), text: at("/data/lyrics.txt") },
      viewers: { lyrics: bcCount("lyrics"), subtitle: bcCount("subtitle"), project: bcCount("project"), vjloop: bcCount("vjloop"), scroll: bcCount("scroll") }
    };
  }
  const changed = () => { try { onStatus && onStatus(status()); } catch {} };

  function dropClient(res) {
    if (webClients.delete(res)) {
      try { res.end(); } catch {}
      // The main window sends to the web only while a page is connected, so what is kept here gets old once the last
      // page goes; a page that connects later would start the old loop. It asks the main window for the state anyway.
      if (!webClients.size && !bcOutputs()) lastWeb.clear();
      changed();
      return;
    }
    if (!clients.delete(res)) return;
    subtitleClients.delete(res);
    try { res.end(); } catch {}
    changed();
  }

  function send(res, data) {
    if (res.writableLength > (webClients.has(res) ? WEB_BACKLOG : MAX_BACKLOG)) { res.destroy(); dropClient(res); return; }
    res.write(data);
  }

  function handle(req, res) {
    let url;
    try { url = new URL(req.url, "http://overlay"); } catch { res.writeHead(400); return res.end(); }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      return res.end();
    }
    if (url.pathname === "/") {
      res.writeHead(302, { Location: "/overlay" });
      return res.end();
    }
    if (/^\/(overlay|subtitle|project|vjloop)\/?$/.test(url.pathname)) return serveIndex(req, res);
    if (/^\/scroll\/?$/.test(url.pathname)) return serveIndex(req, res, null, scrollPage);
    if (scrollFont && FONT.test(url.pathname)) return scrollFont(req, res, FONT.exec(url.pathname)[1]);
    if (url.pathname === "/favicon.ico") return serveIcon(req, res);
    if (url.pathname === "/overlay-sw.js") {
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(req.method === "HEAD" ? undefined : SERVICE_WORKER);
    }
    if (url.pathname.startsWith("/data/") && serveData(req, res, url.pathname.slice(6))) return;
    if (url.pathname === "/output/events" && req.method === "GET") {
      req.socket.setNoDelay(true);
      req.socket.setKeepAlive(true, 10000);
      req.socket.setTimeout(0);
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive" });
      res.write("retry: 1000\n\n");
      const kind = ["vjloop", "scroll"].includes(url.searchParams.get("kind")) ? url.searchParams.get("kind") : "project";
      for (const data of (kind === "scroll" ? lastScroll : lastWeb).values()) res.write(`data: ${data}\n\n`);
      webClients.set(res, kind);
      req.on("close", () => dropClient(res));
      res.on("error", () => dropClient(res));
      changed();
      try { onWebRequest && onWebRequest(); } catch {}
      return;
    }
    if (url.pathname === "/output/request") {
      try { onWebRequest && onWebRequest(); } catch {}
      res.writeHead(204, { "Cache-Control": "no-store" });
      return res.end();
    }
    if (url.pathname.startsWith("/media/") && readMedia) {
      serveMedia(req, res, decodeURIComponent(url.pathname.slice(7)));
      return;
    }
    if (url.pathname === "/overlay/events" && req.method === "GET") {
      req.socket.setNoDelay(true);
      req.socket.setKeepAlive(true, 10000);
      req.socket.setTimeout(0);
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive" });
      res.write("retry: 1000\n\n");
      if (lastSync) res.write(`data: ${lastSync}\n\n`);
      clients.add(res);
      if (url.searchParams.get("kind") === "subtitle") subtitleClients.add(res);
      req.on("close", () => dropClient(res));
      res.on("error", () => dropClient(res));
      changed();
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }

  function serveIndex(req, res, headers, file) {
    fs.readFile(file || indexFile, (err, html) => {
      if (err) { res.writeHead(500); return res.end(); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...(headers || {}) });
      res.end(req.method === "HEAD" ? undefined : html);
    });
  }
  function serveIcon(req, res) {
    // the vPresenter icon for browsers that ask for it (the page itself also names an SVG icon)
    fs.readFile(path.join(path.dirname(indexFile), "assets", "icon.ico"), (err, ico) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": "image/x-icon", "Cache-Control": "max-age=86400" });
      res.end(req.method === "HEAD" ? undefined : ico);
    });
  }
  // vMix Data Source: the lyric on screen now. False when the name is not one of these.
  function serveData(req, res, name) {
    const types = {
      "lyrics.json": ["application/json", () => JSON.stringify([{ Lyric: lyric }])],
      "lyrics.xml": ["application/xml", () => `<?xml version="1.0" encoding="utf-8"?>\n<lyrics><row><Lyric>${xmlEscape(lyric)}</Lyric></row></lyrics>\n`],
      "lyrics.txt": ["text/plain", () => lyric]
    };
    const t = types[name];
    if (!t) return false;
    res.writeHead(200, { "Content-Type": t[0] + "; charset=utf-8", "Cache-Control": "no-store" });
    res.end(req.method === "HEAD" ? undefined : t[1]());
    return true;
  }

  // ---------- Broadcast Link (see the top) ----------
  const bcSame = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  // A page asks for the current state (a new page, one that missed messages, or /output/request): at most every 0.5 s,
  // so the link cannot keep the main window busy.
  function bcAsk() {
    if (!onWebRequest || bcAskTimer) return;
    const wait = Math.max(0, bcAsked + 500 - Date.now());
    bcAskTimer = setTimeout(() => { bcAskTimer = 0; bcAsked = Date.now(); try { onWebRequest(); } catch {} }, wait);
  }
  function bcPush(name, data, type) {
    if (!bcServer) return;
    const c = bcChans[name];
    // The main window sends the lyric's snapshot again every 300 ms while a page is connected: over the internet the
    // same one goes at most once a second (it still corrects a page after a transition).
    if (type === "sync") {
      const now = Date.now();
      if (data === c.syncData && now - c.syncAt < (bcLow() ? 4000 : 1000)) return;
      c.syncData = data; c.syncAt = now;
    }
    c.list.push({ seq: ++c.seq, data });
    c.bytes += data.length;
    while (c.list.length > 1 && (c.bytes > BC_KEEP || c.list.length > 2000)) c.bytes -= c.list.shift().data.length;
    if (c.waiters.size && !c.due) {
      c.due = true;
      setTimeout(() => { c.due = false; for (const w of [...c.waiters]) w(); }, 12); // a burst goes in one answer
    }
  }
  // What a poll gets now, or null to wait. A page that is new or missed messages gets the latest state.
  function bcAnswer(name, since) {
    const c = bcChans[name];
    const first = c.list.length ? c.list[0].seq : c.seq + 1;
    if (!since || since > c.seq || since < first - 1) {
      const state = name === "overlay" ? (lastSync ? [lastSync] : []) : [...(name === "scroll" ? lastScroll : lastWeb).values()];
      return { reset: true, msgs: state };
    }
    const msgs = [];
    for (const m of c.list) if (m.seq > since) msgs.push(m.data);
    return msgs.length ? { reset: false, msgs } : null;
  }
  function bcReply(res, name, a) {
    if (res.writableEnded || res.destroyed) return;
    const body = `{"seq":${bcChans[name].seq},"reset":${a.reset},"msgs":[${a.msgs.join(",")}]}`;
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(body);
  }
  function bcPoll(req, res, q) {
    const name = ["output", "scroll"].includes(q.get("ch")) ? q.get("ch") : "overlay";
    const kinds = name === "scroll" ? ["scroll"] : name === "output" ? ["project", "vjloop"] : ["lyrics", "subtitle"];
    const kind = kinds.includes(q.get("kind")) ? q.get("kind") : kinds[0];
    const id = String(q.get("id") || "").replace(/[^\w-]/g, "").slice(0, 40);
    const since = Math.max(0, Math.floor(Number(q.get("since")) || 0));
    const seen = () => {
      if (!id) return;
      const was = bcViewers.get(id);
      if (!was && bcViewers.size >= 500) return; // counts up to 500 pages (the link's holder cannot grow this without end)
      bcViewers.set(id, { kind, at: Date.now() });
      if (!was || was.kind !== kind) { changed(); if (name === "output") bcAsk(); }
    };
    seen();
    const now = bcAnswer(name, since);
    if (now) {
      if (now.reset && name === "output" && since) bcAsk();
      return bcReply(res, name, now);
    }
    const c = bcChans[name];
    let timer = 0;
    const done = a => { clearTimeout(timer); c.waiters.delete(wake); seen(); bcReply(res, name, a); };
    const wake = () => { const a = bcAnswer(name, since); if (a) done(a); };
    timer = setTimeout(() => done({ reset: false, msgs: [] }), BC_WAIT);
    c.waiters.add(wake);
    req.on("close", () => { clearTimeout(timer); c.waiters.delete(wake); });
  }
  // Pages that stopped polling are gone.
  const bcSweep = setInterval(() => {
    const now = Date.now();
    let gone = false;
    for (const [id, v] of bcViewers) if (now - v.at > BC_SEEN) { bcViewers.delete(id); gone = true; }
    if (!gone) return;
    if (!webClients.size && !bcOutputs()) lastWeb.clear();
    changed();
  }, 5000);
  bcSweep.unref();

  function bcHandle(req, res) {
    let url;
    try { url = new URL(req.url, "http://broadcast"); } catch { res.writeHead(400); return res.end(); }
    // Wireless Control over the link (2.0.10) also takes commands (POST); everything else only reads
    if (req.method !== "GET" && req.method !== "HEAD" && !/^\/[a-z0-9]{20}\/control\//.test(url.pathname)) { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
    if (url.pathname === "/robots.txt") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("User-agent: *\nDisallow: /\n");
    }
    if (url.pathname === "/favicon.ico") return serveIcon(req, res);
    const m = /^\/([a-z0-9]{20})(\/.*)?$/.exec(url.pathname);
    if (!m || !bcKey || !bcSame(m[1], bcKey)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      return res.end("Not found. This Broadcast Link may have been replaced by a new one: ask for the new link.");
    }
    const rest = m[2] || "/";
    // the key never leaves in a Referer, and search engines keep out
    const quiet = { "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };
    if (rest === "/") { res.writeHead(302, { Location: `/${m[1]}/overlay`, ...quiet }); return res.end(); }
    // broadcast.cjs asks its own link for this word: it answers, so the address works from outside
    if (rest === "/up") { res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...quiet }); return res.end(req.method === "HEAD" ? undefined : bcWord); }
    if (rest.startsWith("/control/") && bcControl) return bcControl(req, res, rest.slice(8));
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
    if (/^\/(overlay|subtitle|project|vjloop)\/?$/.test(rest)) return serveIndex(req, res, quiet);
    if (/^\/scroll\/?$/.test(rest)) return serveIndex(req, res, quiet, scrollPage);
    if (scrollFont && FONT.test(rest)) return scrollFont(req, res, FONT.exec(rest)[1], quiet);
    if (rest === "/poll" && req.method === "GET") return bcPoll(req, res, url.searchParams);
    if (rest === "/output/request") { bcAsk(); res.writeHead(204, { "Cache-Control": "no-store" }); return res.end(); }
    if (rest.startsWith("/media/") && readMedia) return serveMedia(req, res, decodeURIComponent(rest.slice(7)), bcLow());
    if (rest.startsWith("/data/") && serveData(req, res, rest.slice(6))) return;
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
  // The Broadcast Link server: this computer only (the tunnel program connects to it here). Port tries port.. +9;
  // resolves the port it got, or 0.
  function broadcastListen(port) {
    if (bcServer) return Promise.resolve(bcPort);
    const first = port || 7360;
    return new Promise(resolve => {
      const tryPort = p => {
        if (p >= first + PORT_TRIES) return resolve(0);
        const s = http.createServer(bcHandle);
        // longer than cloudflared keeps an idle connection (90 s), so it never sends a request on one that is just being
        // closed here (the viewer would get a 502)
        s.keepAliveTimeout = 120000;
        s.headersTimeout = 125000;
        s.requestTimeout = 0;
        s.once("error", e => { s.close(); if (e.code === "EADDRINUSE" || e.code === "EACCES") return tryPort(p + 1); resolve(0); });
        s.listen(p, "127.0.0.1", () => { bcServer = s; bcPort = p; resolve(p); });
      };
      tryPort(first);
    });
  }
  function broadcastClose() {
    for (const c of Object.values(bcChans)) { for (const w of [...c.waiters]) w(); c.list = []; c.bytes = 0; c.seq += 1; }
    bcViewers.clear();
    if (!bcServer) return Promise.resolve();
    const s = bcServer;
    bcServer = null; bcPort = 0;
    if (!webClients.size) lastWeb.clear();
    changed();
    return new Promise(resolve => { s.close(() => resolve()); try { s.closeAllConnections(); } catch {} });
  }

  // A loop's video, piece by piece from the main window. Answers Range requests, so a <video> can start before the
  // whole file has arrived.
  // low (Broadcast Link with Low bandwidth on): the loop's small copy; 503 while the main window is still making it.
  async function serveMedia(req, res, id, low) {
    if (!/^[\w.-]{1,120}$/.test(id)) { res.writeHead(404); return res.end(); }
    let info;
    try { info = await readMedia(id, undefined, undefined, low); } catch { info = null; }
    if (info && info.wait) { res.writeHead(503, { "Cache-Control": "no-store", "Retry-After": "2" }); return res.end(); }
    if (!info || !(info.size >= 0)) { res.writeHead(404, { "Cache-Control": "no-store" }); return res.end(); }
    const size = info.size;
    let start = 0, end = size - 1, code = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (range && size) {
      if (range[1] === "") { start = Math.max(0, size - Number(range[2])); }
      else { start = Number(range[1]); if (range[2] !== "") end = Math.min(size - 1, Number(range[2])); }
      if (start > end || start >= size) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
      code = 206;
    }
    const headers = { "Content-Type": info.type || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-store", "Content-Length": size ? end - start + 1 : 0 };
    if (info.low) headers["X-VP-Low"] = "1";
    if (code === 206) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    res.writeHead(code, headers);
    if (req.method === "HEAD" || !size) return res.end();
    let gone = false;
    res.on("close", () => { gone = true; });
    for (let at = start; at <= end && !gone;) {
      let part;
      try { part = await readMedia(id, at, Math.min(end + 1, at + MEDIA_CHUNK), low);
        if (part && !!part.low !== !!info.low) part = null; /* the option changed meanwhile */ } catch { part = null; }
      if (!part || !part.data || !part.data.byteLength) break;
      const buf = Buffer.from(part.data.buffer, part.data.byteOffset, part.data.byteLength);
      at += buf.length;
      if (!res.write(buf)) await new Promise(r => { res.once("drain", r); res.once("close", r); });
    }
    res.end();
  }

  function listen(host, ports) {
    return new Promise(resolve => {
      const tryPort = i => {
        if (i >= ports.length) return resolve(false);
        const s = http.createServer(handle);
        s.keepAliveTimeout = 5000;
        s.once("error", e => {
          s.close();
          if (e.code === "EADDRINUSE" || e.code === "EACCES") return tryPort(i + 1);
          error = e.message;
          resolve(false);
        });
        s.listen(ports[i], host, () => {
          server = s;
          boundPort = ports[i];
          resolve(true);
        });
      };
      tryPort(0);
    });
  }

  async function start() {
    const host = settings.lan ? "0.0.0.0" : "127.0.0.1";
    const ports = [];
    if (boundPort) ports.push(boundPort);
    for (let p = preferredPort; p < preferredPort + PORT_TRIES; p++) if (!ports.includes(p)) ports.push(p);
    error = "";
    const ok = await listen(host, ports);
    if (!ok && !error) error = `Ports ${preferredPort}-${preferredPort + PORT_TRIES - 1} are all in use.`;
    changed();
    return status();
  }

  function stop() {
    for (const res of [...clients, ...webClients.keys()]) { try { res.end(); } catch {} }
    clients.clear();
    webClients.clear();
    subtitleClients.clear();
    if (!server) return Promise.resolve();
    const s = server;
    server = null;
    return new Promise(resolve => {
      s.close(() => resolve());
      try { s.closeAllConnections(); } catch {}
    });
  }

  // Keep-alive comments: a client that went away is noticed when a write fails.
  const ping = setInterval(() => { for (const res of [...clients, ...webClients.keys()]) send(res, ": ping\n\n"); }, 15000);
  ping.unref();

  return {
    start,
    status,
    clientCount: () => clients.size + bcCount("lyrics") + bcCount("subtitle"),
    webCount: () => webClients.size + bcOutputs(),
    // Project Output messages for the browser pages (the latest of each kind is kept for pages that connect later)
    publishOutput(message) {
      if (!message || typeof message !== "object" || typeof message.type !== "string") return;
      let data;
      try { data = JSON.stringify(message); } catch { return; }
      if (message.type.startsWith("vp-scroll-")) {
        lastScroll.set(message.type, data);
        for (const [res, kind] of [...webClients]) if (kind === "scroll") send(res, `data: ${data}\n\n`);
        if (bcCount("scroll")) bcPush("scroll", data, message.type);
        return;
      }
      if (message.type === "sync" || message.type === "vp-layers") lastWeb.set(message.type, data);
      for (const [res, kind] of [...webClients]) if (kind !== "scroll") send(res, `data: ${data}\n\n`);
      if (bcOutputs()) bcPush("output", data, message.type);
    },
    publish(message) {
      if (!message || typeof message !== "object") return;
      let data;
      try { data = JSON.stringify(message); } catch { return; }
      if (message.type === "sync") {
        lastSync = data;
        lyric = message.visible ? String(message.text || "").replace(/[ \t]+/g, " ").trim() : "";
        writeTextFile();
      }
      for (const res of [...clients]) send(res, `data: ${data}\n\n`);
      bcPush("overlay", data, message.type);
    },
    // Broadcast Link (electron/broadcast.cjs): the server the tunnel reaches, its key and its part of the status
    broadcastListen,
    broadcastClose,
    broadcastPort: () => bcPort,
    setBroadcast({ key, info, word }) {
      if (key !== undefined) {
        const next = BC_KEY.test(key || "") ? key : "";
        if (next !== bcKey) {
          bcKey = next;
          // pages on the old link stop counting (their polls now get "not found")
          bcViewers.clear();
          for (const c of Object.values(bcChans)) c.waiters.clear();
          if (!webClients.size) lastWeb.clear();
        }
      }
      if (info !== undefined) bcInfo = info;
      if (word !== undefined) bcWord = String(word);
      changed();
    },
    notify: changed,
    setControlLink(fn) { bcControl = typeof fn === "function" ? fn : null; },
    // OBS text file on / off. Turning it on writes the lyric on screen now, so OBS finds the file at once.
    setTextFile(on) {
      settings.textFile = on === true && !!textDir;
      saveSettings();
      textWritten = null;
      textError = "";
      writeTextFile();
      changed();
      return status();
    },
    async setLan(on) {
      on = on === true;
      if (on === settings.lan && server) return status();
      settings.lan = on;
      saveSettings();
      const keep = boundPort;
      await stop();
      boundPort = keep;
      return start();
    },
    async close() {
      clearInterval(ping);
      clearInterval(bcSweep);
      await broadcastClose();
      await stop();
      boundPort = 0;
    }
  };
}

module.exports = { createOverlayServer, DEFAULT_PORT };

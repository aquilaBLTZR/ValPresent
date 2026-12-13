// Lyrics overlay for OBS and vMix: a small read-only web server in the desktop shell.
//
//   GET /overlay          the overlay page: index.html, which sees this address and runs as a lyrics-only output
//                         with a truly transparent background (OBS Browser Source, vMix Web Browser input)
//   GET /overlay/events   lyric updates from the main window, as Server-Sent Events (the page reconnects by itself)
//   GET /overlay-sw.js    service worker: keeps a copy of the page so OBS can load it while VPresenter is closed;
//                         the page then waits and connects when VPresenter starts
//
// It serves nothing else and accepts no commands. By default it listens on this computer only (127.0.0.1).
// "Allow other computers" (saved in overlay.json in the profile folder) makes it listen on the network as well.
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");

const DEFAULT_PORT = 7350;
const PORT_TRIES = 10;
const MAX_BACKLOG = 1 << 20; // a client that has not read 1 MB of updates is gone; drop it

const SERVICE_WORKER = `// VPresenter lyrics overlay: network first, the last good copy of the page when VPresenter is closed.
const CACHE = 'vpresenter-overlay';
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request('/overlay', { cache: 'no-store' }))));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !/^\\/overlay\\/?$/.test(url.pathname)) return;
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

function createOverlayServer({ indexFile, settingsFile, port, onStatus }) {
  const preferredPort = port || DEFAULT_PORT;
  let settings = { lan: false };
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, "utf8")) }; } catch {}
  settings.lan = settings.lan === true;

  let server = null;
  let boundPort = 0;
  let error = "";
  let lastSync = null;
  const clients = new Set();

  function status() {
    const local = boundPort ? `http://127.0.0.1:${boundPort}/overlay` : "";
    return {
      running: !!boundPort,
      port: boundPort,
      preferredPort,
      local,
      network: boundPort && settings.lan ? lanAddresses().map(ip => `http://${ip}:${boundPort}/overlay`) : [],
      lan: settings.lan,
      clients: clients.size,
      error
    };
  }
  const changed = () => { try { onStatus && onStatus(status()); } catch {} };

  function dropClient(res) {
    if (!clients.delete(res)) return;
    try { res.end(); } catch {}
    changed();
  }

  function send(res, data) {
    if (res.writableLength > MAX_BACKLOG) { res.destroy(); dropClient(res); return; }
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
    if (url.pathname === "/overlay" || url.pathname === "/overlay/") {
      fs.readFile(indexFile, (err, html) => {
        if (err) { res.writeHead(500); return res.end(); }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(req.method === "HEAD" ? undefined : html);
      });
      return;
    }
    if (url.pathname === "/overlay-sw.js") {
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(req.method === "HEAD" ? undefined : SERVICE_WORKER);
    }
    if (url.pathname === "/overlay/events" && req.method === "GET") {
      req.socket.setNoDelay(true);
      req.socket.setKeepAlive(true, 10000);
      req.socket.setTimeout(0);
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive" });
      res.write("retry: 1000\n\n");
      if (lastSync) res.write(`data: ${lastSync}\n\n`);
      clients.add(res);
      req.on("close", () => dropClient(res));
      res.on("error", () => dropClient(res));
      changed();
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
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
    for (const res of [...clients]) { try { res.end(); } catch {} }
    clients.clear();
    if (!server) return Promise.resolve();
    const s = server;
    server = null;
    return new Promise(resolve => {
      s.close(() => resolve());
      try { s.closeAllConnections(); } catch {}
    });
  }

  // Keep-alive comments: a client that went away is noticed when a write fails.
  const ping = setInterval(() => { for (const res of [...clients]) send(res, ": ping\n\n"); }, 15000);
  ping.unref();

  return {
    start,
    status,
    clientCount: () => clients.size,
    publish(message) {
      if (!message || typeof message !== "object") return;
      let data;
      try { data = JSON.stringify(message); } catch { return; }
      if (message.type === "sync") lastSync = data;
      for (const res of [...clients]) send(res, `data: ${data}\n\n`);
    },
    async setLan(on) {
      on = on === true;
      if (on === settings.lan && server) return status();
      settings.lan = on;
      try { fs.writeFileSync(settingsFile, JSON.stringify(settings)); } catch {}
      const keep = boundPort;
      await stop();
      boundPort = keep;
      return start();
    },
    async close() {
      clearInterval(ping);
      await stop();
      boundPort = 0;
    }
  };
}

module.exports = { createOverlayServer, DEFAULT_PORT };

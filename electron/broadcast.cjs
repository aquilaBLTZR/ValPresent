// Broadcast Link (2.0.9): Lyrics Output, Subtitle Output and the browser Project Output / VJ Loop Output from anywhere,
// over the internet, without being on the same network. A Cloudflare Tunnel, run by Cloudflare's own program cloudflared
// (bundled in resources\cloudflared, fetched by tools/cloudflared/get.mjs), carries them from Cloudflare to the
// Broadcast Link server on this computer (overlay-server.cjs, broadcastListen: 127.0.0.1 only, never the network, so
// Windows Firewall never asks; the tunnel only connects out).
//
//   Quick tunnel (no sign-up): cloudflared tunnel --url http://127.0.0.1:<port>. Cloudflare gives a new
//   https://<words>.trycloudflare.com address each time it starts; Cloudflare offers it for testing, without an uptime
//   guarantee. It is never started by itself: off at each start of vPresenter.
//   Own tunnel: a tunnel made on the user's own Cloudflare account (Zero Trust > Networks > Tunnels), run with its token
//   (cloudflared tunnel run, the token in TUNNEL_TOKEN so it is not on the command line), its public hostname pointed at
//   http://localhost:<port> (7360 unless busy): a fixed address. It reconnects at the next start if it was on.
//
// Every address carries the link's secret key: https://<host>/<key>/overlay and so on. NEW LINK makes a new key (the old
// link stops working). broadcast.json in the profile: key, own (use the own tunnel), host, token (encrypted with
// Windows' DPAPI through safeStorage when it can be), on (own tunnel only), pid (a cloudflared left running by a vPresenter
// that crashed is stopped at the next start).
// The link counts as live only once its address works from outside (2.0.15). Cloudflare publishes a quick link's address up
// to half a minute after the tunnel is connected; who opens it before that gets "site can't be reached" or a Cloudflare
// error (530 / 1016), and that answer is remembered for another minute. So the address is asked for (/<key>/up, answered
// with this run's own word) straight at Cloudflare's servers, never through this computer's DNS, which would remember a
// "no such address"; Cloudflare's own name servers must know it too. While it is live it is checked again every 20 s: a
// quick link that Cloudflare no longer connects is replaced by a new one (renewed: the dialogs say to copy it again).
// Test switch: --vp-broadcast-test runs no tunnel; the link is the Broadcast Link server's own local address (a stand-in).
const { spawn, execFile } = require("node:child_process");
const crypto = require("node:crypto");
const dns = require("node:dns");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");

const KEY_CHARS = "abcdefghijkmnpqrstuvwxyz23456789"; // no l / 1 / o / 0 to mix up when a link is read out
const newKey = () => { const b = crypto.randomBytes(20); let k = ""; for (const x of b) k += KEY_CHARS[x & 31]; return k; };
const HOST = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// a tunnel token is base64 of {"a": account, "t": tunnel id, "s": secret}
function tokenOk(token) {
  try {
    const j = JSON.parse(Buffer.from(String(token).trim(), "base64").toString("utf8"));
    return !!(j && j.a && j.t && j.s);
  } catch { return false; }
}

// GET a link's address: {code, body}, code 0 when nothing answered. ip: the server to ask, instead of a DNS lookup.
function ask(url, ip, timeout) {
  return new Promise(resolve => {
    const u = new URL(url), web = u.protocol === "https:" ? https : http;
    const q = web.get({ host: ip || u.hostname, port: u.port || undefined, path: u.pathname, servername: web === https ? u.hostname : undefined,
      headers: { Host: u.host, "Cache-Control": "no-cache" }, agent: false, timeout }, r => {
      let body = "";
      r.setEncoding("utf8");
      r.on("data", d => { if (body.length < 2000) body += d; });
      r.on("end", () => resolve({ code: r.statusCode, body }));
      r.on("error", () => resolve({ code: 0, body: "" }));
    });
    q.on("timeout", () => q.destroy());
    q.on("error", () => resolve({ code: 0, body: "" }));
  });
}
// Cloudflare's name servers know a quick link's address? null when they cannot be asked (DNS blocked on this network).
async function published(host) {
  try {
    const ns = await dns.promises.resolveNs("trycloudflare.com");
    const ip = (await dns.promises.lookup(ns[0], { family: 4 })).address;
    const r = new dns.promises.Resolver({ timeout: 2500, tries: 1 });
    r.setServers([ip]);
    return await r.resolve4(host).then(a => a.length > 0, e => e.code === "ENOTFOUND" || e.code === "ENODATA" ? false : null);
  } catch { return null; }
}
// Does the link work from outside? "ok"; "dns" (the address is not published yet); "off" (Cloudflare cannot be reached:
// no internet); or the number Cloudflare answered with (530, 502 ...).
async function probe({ url, word, quick }) {
  const u = new URL(url);
  let ip = "";
  if (quick) {
    try { ip = (await dns.promises.lookup("trycloudflare.com", { family: 4 })).address; } catch { return "off"; }
  }
  const r = await ask(url, ip, 8000);
  if (!r.code) return "off";
  if (r.code !== 200 || r.body.trim() !== word) return r.code === 200 ? "other" : r.code;
  if (quick && await published(u.hostname) === false) return "dns";
  return "ok";
}

function createBroadcast({ overlay, settingsFile, binary, port, test, safeStorage, configFile, launch = spawn, check = probe, every = 20000, step = 1000, giveUp = 120000 }) {
  let settings = { key: "", low: false, own: false, host: "", token: "", tokenEnc: "", on: false, pid: 0 };
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, "utf8")) }; } catch {}
  if (!/^[a-z0-9]{20}$/.test(settings.key)) settings.key = newKey();
  let token = "";
  try {
    if (settings.tokenEnc && safeStorage && safeStorage.isEncryptionAvailable()) token = safeStorage.decryptString(Buffer.from(settings.tokenEnc, "base64"));
    else token = settings.token || "";
  } catch { token = ""; }
  const save = () => {
    const out = { key: settings.key, low: settings.low === true, own: settings.own, host: settings.host, on: settings.on, pid: settings.pid };
    try {
      if (token && safeStorage && safeStorage.isEncryptionAvailable()) out.tokenEnc = safeStorage.encryptString(token).toString("base64");
      else if (token) out.token = token;
    } catch { if (token) out.token = token; }
    try { fs.writeFileSync(settingsFile, JSON.stringify(out)); } catch {}
  };
  save();

  let want = false, state = "off", address = "", error = "", child = null, connected = 0, tries = 0, again = 0, lastErr = "";
  // the check of the address: watch (its timer), turn (a newer run makes an older check stop), since (when it began or when
  // the address last worked), wait (what it waits for: tunnel | address | internet), gave (a link was shown in this run),
  // renewed (it was replaced by a new address)
  let watch = 0, turn = 0, since = 0, wait = "", gave = "", renewed = false;
  const word = crypto.randomBytes(12).toString("hex");
  const available = () => test || (!!binary && fs.existsSync(binary));
  const ownReady = () => settings.own && !!token && HOST.test(settings.host);
  const info = () => ({
    on: want,
    state, // off | starting | live | error
    mode: ownReady() ? "own" : "quick",
    base: state === "live" && address ? address + "/" + settings.key : "",
    error,
    wait: state === "starting" ? wait : "",
    renewed: state === "live" && renewed,
    port: overlay.broadcastPort(),
    available: available(),
    test: !!test,
    low: settings.low === true, // 2.0.20 Low bandwidth: small copies of the VJ loops, fewer repeats (overlay-server.cjs, low.js)
    own: { use: settings.own, host: settings.host, token: !!token }
  });
  overlay.setBroadcast({ key: settings.key, info, word });
  const changed = () => overlay.notify();

  // a cloudflared left running by a vPresenter that did not close properly
  function stopLeftOver() {
    const pid = Number(settings.pid) || 0;
    if (!pid || test) return Promise.resolve();
    settings.pid = 0; save();
    return new Promise(resolve => {
      execFile("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { windowsHide: true }, (e, out) => {
        if (!e && /"cloudflared\.exe"/i.test(String(out))) { try { process.kill(pid); } catch {} }
        resolve();
      });
    });
  }

  // Checks the address until it works (live), then every 20 s.
  function verify() {
    clearTimeout(watch);
    const mine = ++turn, own = ownReady();
    since = Date.now();
    const look = async () => {
      if (mine !== turn || !want || !address) return;
      const got = await check({ url: address + "/" + settings.key + "/up", word, quick: !own && !test });
      if (mine !== turn || !want) return;
      const now = Date.now();
      if (got === "ok") {
        since = now; tries = 0;
        if (state !== "live") {
          renewed = !!gave && gave !== address;
          gave = address; state = "live"; error = ""; wait = ""; changed();
        }
        watch = setTimeout(look, every);
        return;
      }
      const late = now - since;
      if (state === "live") {
        // one failed check is asked again at once; the link only stops being live when it keeps failing
        if (late < every * 1.5) { watch = setTimeout(look, step * 3); return; }
        state = "starting"; changed();
      }
      const w = got === "off" ? "internet" : "address";
      if (w !== wait) { wait = w; changed(); }
      if (got !== "off" && late > (own ? giveUp / 4 : giveUp)) {
        if (!own) { restart(); return; } // Cloudflare dropped it: a new quick link
        const text = `Connected to Cloudflare, but https://${settings.host} does not reach vPresenter (Cloudflare answers ${got}). In Cloudflare, set the public hostname's service to HTTP localhost:${overlay.broadcastPort()}.`;
        if (state !== "error" || error !== text) { state = "error"; error = text; changed(); }
      }
      watch = setTimeout(look, got === "off" ? step * 3 : late > 60000 ? step * 5 : step);
    };
    look();
  }
  async function restart() {
    turn++; clearTimeout(watch);
    await kill();
    if (want) run();
  }

  function run() {
    clearTimeout(again); again = 0;
    turn++; clearTimeout(watch);
    if (!want) return;
    wait = "tunnel";
    if (test) { address = `http://127.0.0.1:${overlay.broadcastPort()}`; state = "starting"; error = ""; verify(); return; }
    const own = ownReady();
    // An empty config file of our own: a config.yaml in the user's .cloudflared folder would stop a quick tunnel.
    try { if (!fs.existsSync(configFile)) fs.writeFileSync(configFile, "# vPresenter Broadcast Link\n"); } catch {}
    const args = ["tunnel", "--no-autoupdate", "--config", configFile, "--loglevel", "info"];
    if (own) args.push("run"); else args.push("--url", `http://127.0.0.1:${overlay.broadcastPort()}`);
    const env = { ...process.env, NO_AUTOUPDATE: "true" };
    delete env.TUNNEL_TOKEN; delete env.TUNNEL_URL;
    if (own) env.TUNNEL_TOKEN = token;
    address = own ? "https://" + settings.host : "";
    connected = 0; lastErr = "";
    let p;
    try { p = launch(binary, args, { windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { state = "error"; error = "Could not start the tunnel: " + e.message; changed(); return; }
    child = p;
    settings.pid = p.pid || 0; save();
    let buf = "";
    const line = text => {
      const url = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i.exec(text);
      if (url && !own && !/api\.trycloudflare/i.test(url[0])) address = url[0].toLowerCase();
      if (/Registered tunnel connection/i.test(text)) {
        connected++;
        if (address && connected === 1) verify();
      }
      // errors only (cloudflared also warns about harmless things, such as a small UDP buffer)
      if (/\bERR\b|failed to request quick tunnel/i.test(text)) {
        lastErr = text.replace(/^\S+\s+(ERR|WRN|INF)\s+/, "").trim().slice(0, 300);
      }
      // every connection to Cloudflare lost: cloudflared reconnects by itself (the check above follows it)
      if (/Unregistered tunnel connection/i.test(text) && connected > 0) connected--;
    };
    const feed = d => { buf += d.toString(); let i; while ((i = buf.indexOf("\n")) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); } };
    p.stdout.on("data", feed);
    p.stderr.on("data", feed);
    p.on("error", e => {
      lastErr = e.message;
      if (p.pid) return;
      // it never started (blocked, for example by an antivirus): no "exit" follows
      if (child === p) child = null;
      state = "error"; error = "Could not start the tunnel program (cloudflared): " + e.message; changed();
    });
    p.on("exit", code => {
      if (child === p) child = null;
      if (settings.pid === p.pid) { settings.pid = 0; save(); }
      if (p.vpStopped) return; // stopped here (off, or started again with other settings)
      if (!want) { state = "off"; address = ""; changed(); return; }
      // stopped by itself: try again (a quick tunnel then gets a new address)
      turn++; clearTimeout(watch);
      tries++;
      state = "error";
      error = friendly(lastErr) || `The tunnel stopped (code ${code}). Trying again…`;
      address = own ? address : "";
      changed();
      again = setTimeout(run, Math.min(30000, 2000 * tries));
    });
    state = "starting"; error = ""; changed();
  }

  function friendly(text) {
    if (!text) return "";
    if (/429|Too Many Requests/i.test(text)) return "Cloudflare is not giving out new quick links right now (too many requests). Trying again…";
    if (/Unauthorized|invalid token|token.*(invalid|not valid)|tunnel credentials/i.test(text)) return "Cloudflare did not accept the tunnel token. Check the token in Own domain.";
    if (/no such host|dial tcp|lookup|i\/o timeout|network is unreachable|context deadline/i.test(text)) return "Cannot reach Cloudflare. Check this computer's internet connection. Trying again…";
    return text;
  }

  async function start() {
    if (want) return info();
    if (!available()) { state = "error"; error = "The tunnel program (cloudflared) is missing from this copy of vPresenter."; changed(); return info(); }
    want = true; tries = 0; error = ""; state = "starting"; wait = "tunnel"; gave = ""; renewed = false; changed();
    const p = await overlay.broadcastListen(port);
    if (!p) { want = false; state = "error"; error = "No free port for the Broadcast Link (7360–7369 are in use)."; changed(); return info(); }
    if (settings.own) { settings.on = true; save(); }
    await stopLeftOver();
    run();
    return info();
  }

  function kill() {
    const p = child;
    child = null;
    if (!p) return Promise.resolve();
    p.vpStopped = true;
    return new Promise(resolve => {
      const t = setTimeout(resolve, 3000);
      p.once("exit", () => { clearTimeout(t); resolve(); });
      try { p.kill(); } catch { clearTimeout(t); resolve(); }
    });
  }

  async function stop(keepOn) {
    want = false;
    clearTimeout(again); again = 0;
    turn++; clearTimeout(watch);
    if (!keepOn && settings.on) { settings.on = false; save(); }
    await kill();
    settings.pid = 0; save();
    state = "off"; address = ""; error = "";
    await overlay.broadcastClose();
    changed();
    return info();
  }

  return {
    info,
    start,
    stop: () => stop(false),
    // at quit: the own tunnel stays "on" for the next start
    close: () => stop(true),
    // at start: the own tunnel reconnects if it was on; a quick tunnel never starts by itself
    async boot() {
      await stopLeftOver();
      if (settings.on && ownReady()) return start();
      return info();
    },
    setLow(on) {
      settings.low = on === true; save();
      changed();
      return info();
    },
    async newLink() {
      settings.key = newKey(); save();
      overlay.setBroadcast({ key: settings.key });
      gave = address; renewed = false;
      changed();
      return info();
    },
    // {use, host, token}: token "" keeps the one saved; clear: true forgets it
    async setOwn(cfg) {
      cfg = cfg || {};
      if (cfg.clear) { token = ""; settings.own = false; settings.host = ""; }
      else {
        const host = String(cfg.host || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        const tok = String(cfg.token || "").trim().replace(/^.*--token\s+/, "").replace(/^cloudflared\.exe\s+service\s+install\s+/i, "").trim();
        if (cfg.use) {
          if (!HOST.test(host)) return { ...info(), problem: "Type the public hostname you made in Cloudflare, for example live.yourchurch.org." };
          if (tok && !tokenOk(tok)) return { ...info(), problem: "That does not look like a tunnel token. Copy the token from the tunnel's install command in Cloudflare." };
          if (!tok && !token) return { ...info(), problem: "Paste the tunnel's token from Cloudflare." };
        }
        settings.own = !!cfg.use;
        if (host) settings.host = host;
        if (tok) token = tok;
      }
      save();
      if (want) { await kill(); tries = 0; gave = ""; renewed = false; state = "starting"; run(); changed(); } else changed();
      return info();
    }
  };
}

module.exports = { createBroadcast };

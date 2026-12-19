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
// Test switch: --vp-broadcast-test runs no tunnel; the link is the Broadcast Link server's own local address (a stand-in).
const { spawn, execFile } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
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

function createBroadcast({ overlay, settingsFile, binary, port, test, safeStorage, configFile }) {
  let settings = { key: "", own: false, host: "", token: "", tokenEnc: "", on: false, pid: 0 };
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile, "utf8")) }; } catch {}
  if (!/^[a-z0-9]{20}$/.test(settings.key)) settings.key = newKey();
  let token = "";
  try {
    if (settings.tokenEnc && safeStorage && safeStorage.isEncryptionAvailable()) token = safeStorage.decryptString(Buffer.from(settings.tokenEnc, "base64"));
    else token = settings.token || "";
  } catch { token = ""; }
  const save = () => {
    const out = { key: settings.key, own: settings.own, host: settings.host, on: settings.on, pid: settings.pid };
    try {
      if (token && safeStorage && safeStorage.isEncryptionAvailable()) out.tokenEnc = safeStorage.encryptString(token).toString("base64");
      else if (token) out.token = token;
    } catch { if (token) out.token = token; }
    try { fs.writeFileSync(settingsFile, JSON.stringify(out)); } catch {}
  };
  save();

  let want = false, state = "off", address = "", error = "", child = null, connected = 0, tries = 0, again = 0, lastErr = "";
  const available = () => test || (!!binary && fs.existsSync(binary));
  const ownReady = () => settings.own && !!token && HOST.test(settings.host);
  const info = () => ({
    on: want,
    state, // off | starting | live | error
    mode: ownReady() ? "own" : "quick",
    base: state === "live" && address ? address + "/" + settings.key : "",
    error,
    port: overlay.broadcastPort(),
    available: available(),
    test: !!test,
    own: { use: settings.own, host: settings.host, token: !!token }
  });
  overlay.setBroadcast({ key: settings.key, info });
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

  function run() {
    clearTimeout(again); again = 0;
    if (!want) return;
    if (test) { address = `http://127.0.0.1:${overlay.broadcastPort()}`; state = "live"; error = ""; changed(); return; }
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
    try { p = spawn(binary, args, { windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { state = "error"; error = "Could not start the tunnel: " + e.message; changed(); return; }
    child = p;
    settings.pid = p.pid || 0; save();
    let buf = "";
    const line = text => {
      const url = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i.exec(text);
      if (url && !own && !/api\.trycloudflare/i.test(url[0])) address = url[0].toLowerCase();
      if (/Registered tunnel connection/i.test(text)) {
        connected++;
        if (address) { state = "live"; error = ""; tries = 0; changed(); }
      }
      // errors only (cloudflared also warns about harmless things, such as a small UDP buffer)
      if (/\bERR\b|failed to request quick tunnel/i.test(text)) {
        lastErr = text.replace(/^\S+\s+(ERR|WRN|INF)\s+/, "").trim().slice(0, 300);
      }
      // every connection to Cloudflare lost: cloudflared reconnects by itself; until then the link is not live
      if (/Unregistered tunnel connection/i.test(text) && connected > 0 && --connected === 0 && state === "live") { state = "starting"; changed(); }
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
    want = true; tries = 0; error = ""; state = "starting"; changed();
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
    async newLink() {
      settings.key = newKey(); save();
      overlay.setBroadcast({ key: settings.key });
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
      if (want) { await kill(); tries = 0; run(); } else changed();
      return info();
    }
  };
}

module.exports = { createBroadcast };

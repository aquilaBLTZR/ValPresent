// The font of the scrolling lyrics: DHN Prompter's two Garamond files, so the same song looks the same in both apps. They are
// Monotype's, so they are not in this public project: the app gets them from DHN Prompter once, when it is online, and keeps
// them in its profile. Without them the scrolling lyrics use EB Garamond. The app's own windows ask for vp-font://f/<name>.ttf
// (main.cjs), pages on other devices for /scroll/font/<name>.ttf (overlay-server.cjs) or /<key>/font/<name>.ttf (control-server.cjs).
const fs = require("node:fs").promises;
const path = require("node:path");

const SITE = "https://dhnprompter.web.app/text-prompter/fonts/";
const FILES = { "bold.ttf": "prompter-default16.ttf", "regular.ttf": "Garamond.ttf" };

function createScrollFonts({ dir, fetch }) {
  const busy = {};
  async function load(name) {
    const file = path.join(dir, name);
    try { return await fs.readFile(file); } catch {}
    const r = await fetch(SITE + FILES[name], { signal: AbortSignal.timeout(30000) });
    const data = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
    if (data.length < 20000 || data.readUInt32BE(0) !== 0x00010000) return null; // not a font: a Wi-Fi sign-in page answers everything
    try { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(file + ".part", data); await fs.rename(file + ".part", file); } catch {}
    return data;
  }
  const read = name => !Object.hasOwn(FILES, name) ? Promise.resolve(null)
    : busy[name] ??= load(name).catch(() => null).finally(() => { delete busy[name]; });
  async function serve(req, res, name, headers) {
    const data = await read(name);
    if (!data) { res.writeHead(404, { "Cache-Control": "no-store" }); return res.end(); }
    res.writeHead(200, { "Content-Type": "font/ttf", "Content-Length": data.length, "Cache-Control": "private, max-age=31536000, immutable", ...(headers || {}) });
    res.end(req.method === "HEAD" ? undefined : data);
  }
  return { read, serve };
}

module.exports = { createScrollFonts };

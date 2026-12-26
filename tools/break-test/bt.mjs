// Break-test harness: drives VPresenter windows over the Chrome DevTools Protocol.
// Start it with run.mjs: that launches the app with its OWN throw-away profile (tools/break-test/.profile).
// The tests replace the playlist and VJ loops of whatever profile the app uses, so never point them at a real one.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
export const DIR = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
export const REPO = path.resolve(DIR, '..', '..').replace(/\\/g, '/');
if (process.env.BT_SAFE !== '1') { console.error('Run the break tests through run.mjs (it uses a separate test profile).'); process.exit(2); }
fs.mkdirSync(DIR + '/results', { recursive: true });
export const PORT = process.env.PORT || 9333;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function targets(port = PORT) { return (await fetch(`http://127.0.0.1:${port}/json`)).json(); }
// Waits until the main page is there and has finished starting (a slow start used to run past the tests' fixed waits).
// fresh: only a page loaded after a reload counts (set window.__btOld before the reload).
export async function ready(port = PORT, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const page = (await targets(port)).find(p => p.type === 'page' && isMain(p.url));
      if (page) {
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        const ok = await new Promise(r => {
          const t = setTimeout(() => r(false), 4000), done = v => { clearTimeout(t); r(v); };
          ws.onerror = () => done(false); ws.onclose = () => done(false); ws.onmessage = e => done(JSON.parse(e.data).result?.result?.value === true);
          ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, expression: "document.readyState==='complete'&&!window.__btOld&&typeof vpBooted!=='undefined'&&!!vpBooted&&!!window.vpPlaylistManager&&!!window.vpWalkthrough" } }));
        });
        try { ws.close(); } catch {}
        if (ok) { await sleep(500); return true; }
      }
    } catch {}
    await sleep(250);
  }
  throw new Error('vPresenter did not finish starting in ' + ms / 1000 + ' s');
}
// port: another DevTools port, e.g. the headless browser that loads the overlay (overlay.mjs).
export async function connect(match, port = PORT) {
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    const list = await targets(port);
    page = list.find(p => p.type === 'page' && match(p.url));
    if (!page) await sleep(250);
  }
  if (!page) throw new Error('no page for matcher');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = {}; const logs = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    else if (m.method === 'Page.javascriptDialogOpening') { logs.push('DIALOG ' + m.params.message); ws.send(JSON.stringify({ id: 999999 + (++id), method: 'Page.handleJavaScriptDialog', params: { accept: true } })); }
    else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  };
  // A closed connection (window or tab gone) answers every pending and later call with {closed: true}.
  ws.onclose = () => { for (const k of Object.keys(pend)) { pend[k]({ closed: true }); delete pend[k]; } };
  const call = (method, params = {}) => new Promise(r => { if (ws.readyState > 1) return r({ closed: true }); const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await call('Runtime.enable'); await call('Page.enable');
  const ev = async expr => {
    const r = await call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.closed) throw new Error('eval: connection closed');
    if (r.result?.exceptionDetails) throw new Error('eval: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result?.result?.value;
  };
  const KEYS = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27, ' ': 32, Tab: 9, Delete: 46, Backspace: 8 };
  const key = async (k, mods = 0) => {
    const vk = KEYS[k] || k.toUpperCase().charCodeAt(0);
    const code = k === ' ' ? 'Space' : KEYS[k] ? k : /\d/.test(k) ? 'Digit' + k : 'Key' + k.toUpperCase();
    const text = k.length === 1 && !(mods & 2) ? ((mods & 8) ? k.toUpperCase() : k) : undefined;
    const keyName = k.length === 1 && (mods & 8) ? k.toUpperCase() : k;
    await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: keyName, code, windowsVirtualKeyCode: vk, text, modifiers: mods });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, modifiers: mods });
  };
  const click = async (x, y, opts = {}) => {
    const b = opts.button || 'left', n = opts.count || 1;
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (let c = 1; c <= n; c++) {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: b, clickCount: c, modifiers: opts.mods || 0 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: b, clickCount: c, modifiers: opts.mods || 0 });
    }
  };
  const clickSel = async (sel, opts) => {
    const r = await ev(`(()=>{let e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest'});let b=e.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    if (!r) throw new Error('no element ' + sel);
    await click(r[0], r[1], opts);
  };
  const shot = async file => { const s = await call('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(s.result.data, 'base64')); };
  return { ws, call, ev, key, click, clickSel, shot, logs, url: page.url, close: () => ws.close() };
}
export const isMain = u => u.endsWith('index.html') || /index\.html(\?|#|$)/.test(u) && !/output=1|chroma=1/.test(u);
export const isChroma = u => /index\.html\?(.*&)?chroma=1/.test(u);
export const isOut = u => u.includes('output=1') && !/[?&]vj=1/.test(u); // Project Output (not VJ Loop Output)
export const isVJ = u => u.includes('output=1') && /[?&]vj=1/.test(u);
export const isOverlay = u => /^https?:\/\/[^/]+\/overlay\/?$/.test(u);
export const isSubtitle = u => /^https?:\/\/[^/]+\/subtitle\/?$/.test(u);

// result recording
export const results = [];
export function rec(id, title, pass, detail = '') {
  results.push({ id, title, pass, detail });
  console.log((pass === true ? 'PASS' : pass === false ? 'FAIL' : 'NOTE') + ' ' + id + ' ' + title + (detail ? ' :: ' + detail : ''));
}
export function saveResults(file) { fs.writeFileSync(DIR + '/results/' + file, JSON.stringify(results, null, 1)); }

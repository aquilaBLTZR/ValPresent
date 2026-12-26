// Batch O: the lyrics overlay for OBS / vMix (it replaced Chroma Output). This batch runs its OWN VPresenter
// (own throw-away profile, DevTools port and overlay port) so it can close and reopen the app. The overlay is loaded
// the way OBS / vMix load it: in a separate headless browser (overlay.mjs). Lyric text comes from the bundled library.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { ready, connect, isMain, sleep, rec, saveResults, DIR, REPO } from './bt.mjs';
import { startBrowser, alphaShot, overlayUrl } from './overlay.mjs';

const CDP = 9335, OPORT = 7392, PROFILE = path.join(DIR, '.profile-overlay');
const URL = overlayUrl(OPORT);
const exe = path.join(REPO, 'node_modules', 'electron', 'dist', 'electron.exe');
const SONGS = ['LAHAT NG BAGAY', 'HIMNO #000 - DOXOLOGIA'];
const W = `(()=>{let t=$('#outputText');return {op:Number(getComputedStyle(t).opacity).toFixed(2),text:t.textContent,title:document.title}})()`;
const M = `(()=>{let t=$('#outputText');return {op:Number(getComputedStyle(t).opacity).toFixed(2),text:t.textContent,badge:$('#lyricsState').textContent,clients:overlayStatus?overlayStatus.clients:-1,port:overlayStatus?overlayStatus.port:0,connected:$('#overlayOutput').classList.contains('connected')}})()`;
let app = null;
const setup = m => m.ev(fs.readFileSync(DIR + '/setup.js', 'utf8'));
async function launch() {
  app = spawn(exe, ['-r', path.join(DIR, 'second-screen.cjs'), REPO, `--remote-debugging-port=${CDP}`, `--user-data-dir=${PROFILE}`, `--vp-overlay-port=${OPORT}`, '--vp-broadcast-test', '--vp-broadcast-port=7482'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${CDP}/json`); break; } catch { await sleep(500); } }
  await ready(CDP); await sleep(500);
  const m = await connect(isMain, CDP);
  await setup(m);
  // 2.0: every start opens the Playlist Manager first; back to the open playlist, as its close button does
  await m.ev("window.vpPlaylistManager&&vpPlaylistManager.close();1");
  return m;
}
// VPresenter closed (or crashed): the whole app process tree ends.
function quit() { if (!app) return; try { execFileSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} app = null; }
const dialogs = () => { try { return JSON.parse(fs.readFileSync(path.join(PROFILE, 'bt-dialogs.json'), 'utf8')); } catch { return []; } };
async function waitFor(fn, ms) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn().catch(() => null); if (v && v.ok) return { ...v, ms: Date.now() - t0 }; await sleep(200); } return { ...(v || {}), ok: false, ms: Date.now() - t0 }; }

fs.rmSync(PROFILE, { recursive: true, force: true });
let m = await launch();
await m.ev("localStorage.setItem('vp-walk-2.0',JSON.stringify({basic:'test',full:'test',start:false}));setTimeout(()=>location.reload(),50);1"); m.close(); await sleep(3500);
m = await connect(isMain, CDP); await setup(m);
await m.ev(`__bt.load(${JSON.stringify(SONGS)})`); await m.ev('document.activeElement?.blur?.()');
const keepLogs = [];
const browser = await startBrowser({ cdpPort: 9343 });

// O1 the server: only the overlay page, its updates and its service worker; read-only; this computer only by default
{
  const st = async (p, opt = {}) => { const r = await fetch(`http://127.0.0.1:${OPORT}${p}`, { redirect: 'manual', ...opt }); return r.status + (r.headers.get('location') ? '>' + r.headers.get('location') : ''); };
  const got = { overlay: await st('/overlay'), root: await st('/'), index: await st('/index.html'), asset: await st('/assets/splash.png'), up: await st('/..%2Fpackage.json'), post: await st('/overlay', { method: 'POST' }) };
  const ac = new AbortController(); const ev = await fetch(`http://127.0.0.1:${OPORT}/overlay/events`, { signal: ac.signal }); got.events = ev.headers.get('content-type'); ac.abort();
  const listen = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-NetTCPConnection -State Listen -LocalPort ${OPORT} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty LocalAddress) -join ','`], { encoding: 'utf8' }).trim();
  const s = await m.ev('overlayStatus');
  rec('O1', 'Overlay server: page, updates and service worker only; read-only; listens on this computer only', got.overlay === '200' && got.root === '302>/overlay' && got.index === '404' && got.asset === '404' && got.up === '404' && got.post === '405' && /event-stream/.test(got.events) && listen === '127.0.0.1' && s.lan === false && s.local === URL, JSON.stringify({ ...got, listen, lan: s.lan }));
}
// O2 an overlay added while the lyrics are hidden shows nothing (no placeholder, no stale text) until Z.
// (The first samples can be empty while the page is still loading.)
await m.key('ArrowDown'); await sleep(800); await m.key('x'); await sleep(1200);
const o = await browser.open(URL);
{
  const samples = []; for (let i = 0; i < 10; i++) { samples.push(await o.ev(W).catch(() => null)); await sleep(200); }
  await m.key('z'); const shown = await waitFor(async () => { const a = await o.ev(W), b = await m.ev(M); return { ok: a.op === '1.00' && a.text === b.text, a }; }, 3000);
  rec('O2', 'Overlay added while hidden: nothing shows until Z, then the live line', samples.filter(Boolean).length >= 7 && samples.filter(Boolean).every(x => x.op === '0.00' && !/ADD A SONG/.test(x.text)) && shown.ok, JSON.stringify({ samples: [...new Set(samples.map(x => x && x.op + ':' + x.text.slice(0, 12)))], shownAfterMs: shown.ms }));
}
// O3 true transparency: nothing but the lyric is drawn; soft glow / shadow edges are partly transparent
{
  await m.ev(`(()=>{Object.assign(S.style,{glow:true,glowStrength:16,glowColor:'#4aa3ff',shadow:true,shadowStrength:12,outlineSize:3,outlineColor:'#000000'});applyStyle();save();return 1})()`); await sleep(1500);
  const box = await o.ev(`(()=>{let r=$('#outputText').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})()`);
  const bg = await o.ev(`[document.documentElement,document.body,$('#outputScreen'),document.querySelector('.stage')].map(e=>getComputedStyle(e).backgroundColor)`);
  const a = await alphaShot(o), pad = 80;
  const outside = a.count((r, g, b, al, x, y) => al > 0 && (x < box[0] - pad || x > box[2] + pad || y < box[1] - pad || y > box[3] + pad));
  const opaque = a.count((r, g, b, al) => al === 255), soft = a.count((r, g, b, al) => al > 0 && al < 255);
  rec('O3', 'Transparent background: only the lyric is drawn, with soft (partly transparent) glow and shadow', a.w === 1920 && a.h === 1080 && outside === 0 && opaque > 2000 && soft > 2000 && bg.every(c => c === 'rgba(0, 0, 0, 0)') && a.at(0, 0)[3] === 0 && a.at(1919, 1079)[3] === 0, JSON.stringify({ size: a.w + 'x' + a.h, drawnOutsideLyric: outside, opaque, soft, bg: [...new Set(bg)] }));
  await m.ev(`(()=>{Object.assign(S.style,{glow:false,shadow:false,outlineSize:0});applyStyle();save();return 1})()`);
}
// O4 the main window shows how many overlays are connected
let o2;
{
  const one = await m.ev(M);
  o2 = await browser.open(URL); await sleep(1500); const two = await m.ev(M);
  for (let i = 0; i < 2; i++) { await m.key('ArrowDown'); await sleep(900); }
  await sleep(800); const mm = await m.ev(M), a = await o.ev(W), b = await o2.ev(W);
  const stores = [await o.ev('localStorage.length'), await o2.ev('localStorage.length')];
  rec('O5', 'Two overlays at once both follow the lyric and keep nothing in their own storage', a.text === mm.text && b.text === mm.text && a.op === '1.00' && b.op === '1.00' && stores.every(n => n === 0), JSON.stringify({ main: mm.text.slice(0, 25), o1: a.text.slice(0, 25), o2: b.text.slice(0, 25), stores }));
  const id = (await o2.call('Target.getTargetInfo')).result.targetInfo.targetId;
  o2.close(); await fetch(`http://127.0.0.1:9343/json/close/${id}`); await sleep(1500); const back = await m.ev(M);
  rec('O4', 'Main window shows the number of connected overlays (button lights up)', one.clients === 1 && one.connected && two.clients === 2 && back.clients === 1 && back.connected, JSON.stringify({ one: one.clients, two: two.clients, afterClose: back.clients }));
}
// O6 main window restart (crash recovery, Ctrl+R): the overlay stays connected, keeps the line on screen, then follows
{
  const before = await o.ev(W); keepLogs.push(...m.logs);
  await m.ev('setTimeout(()=>location.reload(),20);1'); m.close();
  const during = []; for (let i = 0; i < 12; i++) { during.push(await o.ev(W)); await sleep(250); }
  m = await connect(isMain, CDP); await setup(m); await sleep(800);
  const st = await m.ev(M); await m.key('ArrowDown'); await sleep(1500); const after = await o.ev(W), mm = await m.ev(M);
  rec('O6', 'Main window restart: overlay keeps the line on screen, then follows the next one', during.every(x => x.op === '1.00' && x.text === before.text) && st.clients === 1 && after.text === mm.text && after.op === '1.00' && after.text !== before.text, JSON.stringify({ during: [...new Set(during.map(x => x.op))], clients: st.clients, follows: after.text === mm.text, kept: during.every(x => x.text === before.text), moved: after.text !== before.text, afterOp: after.op }));
}
// O7 closing VPresenter while an overlay is connected asks first (answered "Keep VPresenter open" by the test launcher)
{
  const n = dialogs().length;
  const sent = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DIR, 'cover.ps1'), '-Title', 'main', '-Mode', 'close', '-ProcessId', String(app.pid)], { encoding: 'utf8' }).trim();
  await sleep(1500);
  const d = dialogs().slice(n), still = await m.ev('1').catch(() => 0);
  rec('O7', 'Closing VPresenter with an overlay connected asks first; Keep leaves it running', d.length === 1 && /overlay|browser source/i.test(d[0].message) && /1 connected/.test(d[0].detail) && still === 1, JSON.stringify({ sent, dialogs: d.map(x => x.message + ' / ' + x.detail) }));
}
// O8 VPresenter closes (or crashes): the overlay fades the lyric out instead of freezing on it
{
  keepLogs.push(...m.logs); m.close(); quit();
  const gone = await waitFor(async () => { const a = await o.ev(W); return { ok: a.op === '0.00', a }; }, 4000);
  rec('O8', 'VPresenter closed: overlay fades the lyric out (no frozen line on the stream)', gone.ok && gone.ms < 3500, JSON.stringify({ fadedAfterMs: gone.ms }));
}
// O9 VPresenter opens again: the overlay reconnects by itself (no refresh in OBS / vMix) and shows the live line
{
  m = await launch();
  const back = await waitFor(async () => { const a = await o.ev(W), b = await m.ev(M); return { ok: a.op === '1.00' && a.text === b.text && b.clients === 1, a, b }; }, 10000);
  rec('O9', 'VPresenter reopened: overlay reconnects by itself and shows the live line', back.ok, JSON.stringify({ afterMs: back.ms, overlay: back.a?.text?.slice(0, 25), main: back.b?.text?.slice(0, 25) }));
}
// O10 OBS / vMix starts while VPresenter is closed: the page still loads (saved copy) and connects when VPresenter opens
{
  keepLogs.push(...m.logs); m.close(); quit(); await sleep(1500);
  await o.call('Page.navigate', { url: URL }); await sleep(2500);
  const offline = await o.ev(W).catch(e => ({ error: String(e) }));
  m = await launch();
  const back = await waitFor(async () => { const a = await o.ev(W), b = await m.ev(M); return { ok: a.op === '1.00' && a.text === b.text, a, b }; }, 10000);
  rec('O10', 'Overlay loaded while VPresenter is closed: blank (transparent), then connects when VPresenter opens', offline.title === 'vPresenter Lyrics Output' && offline.op === '0.00' && back.ok, JSON.stringify({ offline, connectedAfterMs: back.ms }));
}
// O11 the overlay port is taken by another program: VPresenter uses the next one and says so in the setup panel
{
  keepLogs.push(...m.logs); m.close(); quit(); await sleep(1000);
  const blocker = http.createServer((q, r) => r.end('other program')); await new Promise(r => blocker.listen(OPORT, '127.0.0.1', r));
  m = await launch(); await sleep(1500);
  const s = await m.ev(M); await m.ev('openOverlaySetup();1'); await sleep(300);
  const panel = await m.ev(`({state:$('#overlayState').textContent,url:$('#overlayUrl').value})`); await m.ev(`$('#overlayModal').classList.remove('open');1`);
  const o3 = await browser.open(overlayUrl(OPORT + 1)); await sleep(2500); const a = await o3.ev(W), mm = await m.ev(M);
  rec('O11', 'Overlay port busy: the next port is used, the panel says so, and the overlay works there', s.port === OPORT + 1 && panel.url === overlayUrl(OPORT + 1) && /busy/.test(panel.state) && a.text === mm.text && a.op === mm.op, JSON.stringify({ port: s.port, panel }));
  o3.close(); keepLogs.push(...m.logs); m.close(); quit(); blocker.close();
}
const errs = [...keepLogs, ...o.logs].filter(l => !/Electron Security Warning|ERR_CONNECTION_REFUSED|net::ERR_|Failed to load resource/.test(l));
rec('O12', 'No errors in the main window or the overlay', !errs.length, errs.join(' | ').slice(0, 300));
o.close(); browser.stop();
saveResults('resO.json');

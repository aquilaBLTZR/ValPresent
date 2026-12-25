// Broadcast Link's link check (2.0.15), without a tunnel: electron/broadcast.cjs with a stand-in cloudflared and stand-in
// answers. Used by batch R (R12); also runs alone: node tools/break-test/broadcast-unit.mjs
import { createRequire } from 'module';
import { EventEmitter } from 'events';
import { PassThrough } from 'stream';
import fs from 'fs';
import os from 'os';
import path from 'path';
const { createBroadcast } = createRequire(import.meta.url)('../../electron/broadcast.cjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 4000) => { for (let t = Date.now(); Date.now() - t < ms; await sleep(5)) if (f()) return true; return false; };

function make(file, own) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-bc-'));
  const settingsFile = path.join(dir, file);
  if (own) fs.writeFileSync(settingsFile, JSON.stringify({ own: true, host: 'live.example.org', token: Buffer.from('{"a":"a","t":"t","s":"s"}').toString('base64') }));
  const t = { dir, answer: 'ok', asked: [], runs: 0, shown: [] };
  const overlay = { broadcastPort: () => 7361, setBroadcast() {}, notify() { const i = t.b && t.b.info(); if (i) t.shown.push(i); }, broadcastListen: async () => 7361, broadcastClose: async () => {} };
  t.b = createBroadcast({ overlay, settingsFile, binary: process.execPath, port: 7361, test: false, safeStorage: null, configFile: path.join(dir, 'c.yml'),
    every: 60, step: 5, giveUp: 200,
    check: async q => { t.asked.push(q); return typeof t.answer === 'function' ? t.answer(q) : t.answer; },
    launch: () => {
      const p = new EventEmitter(); p.stdout = new PassThrough(); p.stderr = new PassThrough(); p.pid = 0; const n = ++t.runs;
      p.kill = () => setImmediate(() => p.emit('exit', 0));
      setImmediate(() => { if (!own) p.stderr.write(`INF |  https://link-number-${n}.trycloudflare.com  |\n`); p.stderr.write('INF Registered tunnel connection connIndex=0\n'); });
      return p;
    } });
  t.end = async () => { await t.b.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return t;
}

export async function unit() {
  const out = [];
  { // the link shows only when its address works
    const t = make('a.json'); let left = 6; t.answer = () => left-- > 0 ? 530 : 'ok';
    await t.b.start(); await until(() => t.b.info().state === 'live');
    const early = t.shown.filter(i => i.state !== 'live'), i = t.b.info();
    out.push(['The link is shown only once its address answers from outside', i.state === 'live' && /link-number-1/.test(i.base) && early.every(x => !x.base) && early.some(x => x.wait === 'address') && t.asked.every(q => q.quick && /\/up$/.test(q.url)), JSON.stringify([i.base.slice(0, 40), early.length])]);
    // Cloudflare dropped it: a new one, and the dialogs say so
    t.answer = q => /link-number-1\./.test(q.url) ? 530 : 'ok';
    await until(() => /link-number-2/.test(t.b.info().base));
    const j = t.b.info();
    out.push(['A quick link that Cloudflare dropped is replaced, and said to be new', j.state === 'live' && j.renewed === true && t.runs === 2, JSON.stringify([j.state, j.renewed, t.runs])]);
    // one missed answer changes nothing; no internet: waits, keeps the same link
    let miss = 1; const seen = t.shown.length; t.answer = () => miss-- > 0 ? 'off' : 'ok'; await sleep(160);
    const quiet = t.shown.length === seen;
    t.answer = 'off'; await until(() => t.b.info().state === 'starting'); await sleep(300); const k = t.b.info();
    t.answer = 'ok'; await until(() => t.b.info().state === 'live'); const l = t.b.info();
    out.push(['One missed check changes nothing; without internet it waits and comes back with the same link', quiet && k.wait === 'internet' && !k.base && t.runs === 2 && /link-number-2/.test(l.base), JSON.stringify([quiet, k.wait, t.runs, l.state])]);
    await t.b.stop(); out.push(['Off: no more checks', await (async () => { const n = t.asked.length; await sleep(150); return t.asked.length === n && t.b.info().state === 'off'; })(), '']);
    await t.end();
  }
  { // own domain pointed at the wrong port: says what to change, and goes live when it is right
    const t = make('b.json', true); t.answer = 502; await t.b.start(); await until(() => t.b.info().state === 'error');
    const e = t.b.info(); t.answer = 'ok'; await until(() => t.b.info().state === 'live'); const l = t.b.info();
    out.push(['Own domain that does not reach vPresenter: says so with the port to use, then goes live', /502/.test(e.error) && /localhost:7361/.test(e.error) && l.state === 'live' && l.base.startsWith('https://live.example.org/') && t.runs === 1 && t.asked.every(q => !q.quick), e.error]);
    await t.end();
  }
  return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const r = await unit(); for (const [t, ok, d] of r) console.log(ok ? 'PASS' : 'FAIL', t, ok ? '' : d); process.exit(r.every(x => x[1]) ? 0 : 1);
}

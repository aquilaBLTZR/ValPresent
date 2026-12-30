// Pro 1.8 (from 3.0) Scrolling Control (Wireless Control's link for the scrolling lyrics), and scrolling while the window is minimized.
// PORT=<DevTools port> node tools/break-test/scroll-control.mjs [folder for pictures], against a running test copy (its own profile).
import fs from 'fs';
import { DIR, PORT, connect, isMain, sleep } from './bt.mjs';
const PICS = process.argv[2] || '';
setTimeout(() => { console.log('FAILED: no answer in 80 s'); process.exit(2); }, 80000).unref();
let bad = 0; const ok = (name, v, info = '') => { if (!v) bad++; console.log((v ? 'pass ' : 'FAIL ') + name + (info === '' ? '' : '  · ' + JSON.stringify(info))); };
const m = await connect(isMain, PORT), st = () => m.ev(`(()=>{let s=vpScroller.state();return{...s,doc:s.doc&&{multi:s.doc.multi,n:s.doc.ps.length},live:pendingLyric!==null?pendingLyric:S.live}})()`);
await m.ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await m.ev(`if(window.vpPlaylistManager?.isOpen())vpPlaylistManager.close();1`);
await m.ev(`(()=>{const L=t=>libraryEntries.find(e=>e.title===t);vpScroller.set(false);Object.assign(S.scroller,{sync:false,multi:false,sp:1});S.songs=['LAHAT NG BAGAY','AMA'].map(t=>({name:t,lines:standardSongLines(t,L(t).lines.join('\\n')),settings:defaultSongSettings()}));S.song=0;S.live=0;restoreSongSettings(0);render();save();return 1})()`);
const c = await m.ev(`vpDesktop.control.setOn(true)`); const url = r => c.urls[r][0], phone = r => { const device = 'test' + r + 'device00000001'; const post = (p, b) => fetch(url(r) + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device, ...b }) }); return { hello: () => post('/hello', { name: 'Test ' + r }), cmd: (action, index) => post('/cmd', { action, index }), device }; };
ok('its own link', !!c.urls.scroll?.[0] && new Set(Object.values(c.keys)).size === 4);
const s = phone('scroll'), l = phone('lyrics'); ok('both links at the same time', (await s.hello()).ok && (await l.hello()).ok);
ok('the page', /Scrolling Control/.test(await (await fetch(url('scroll'))).text()));
ok('it cannot change the lyrics; Lyric Control cannot scroll', (await s.cmd('next')).status === 403 && (await l.cmd('scrollplay', 1)).status === 403);
let r = await s.cmd('scrollplay', 1); await sleep(700); let a = await st(); ok('play opens the mode and plays', a.on && a.play && r.status === 204);
await s.cmd('scrollspeed', 6); await s.cmd('scrollmulti', 1); await sleep(400); a = await st(); ok('speed and multilanguage', a.sp === 6 && a.doc.multi && a.play);
await l.cmd('next'); await sleep(700); let b = await st(); ok('the other device runs the lyrics by themselves', b.live === 1 && b.play);
await s.cmd('scrollto', 12); await s.cmd('scrollplay', 0); await sleep(300); b = await st(); ok('a tap goes there', b.lyric === 12, b.lyric); ok('and leaves the lyrics alone', b.live === 1);
await s.cmd('scrollsync', 1); await sleep(700); b = await st(); ok('sync', b.sync && b.live === 1 && b.lyric === 1, [b.live, b.lyric]); await s.cmd('scrollto', 14); await sleep(700); ok('synced: a tap moves the lyrics too', (await st()).live === 14);
const state = JSON.parse(await m.ev(`vpcState()`)); ok('what the phone sees', state.scroll.on && state.scroll.has && state.scroll.at === 14 && state.scroll.ps.length === b.doc.n, [state.scroll.at, JSON.stringify(state).length]);

// minimized: the scroll and the lyrics go on
await m.ev(`vpScroller.go(9);vpScroller.play(true);vpDesktop.win?.action('minimize');1`); await sleep(1500); a = await st(); const hid = await m.ev('document.hidden'); await sleep(3500); b = await st();
if (hid) ok('minimized: it goes on, with the lyrics', b.y - a.y > 1000 && b.live > a.live && b.live === b.lyric, [Math.round(b.y - a.y), a.live, b.live, b.lyric]); else console.log('skip minimized (this copy cannot be minimized)');
await m.ev(`vpScroller.play(false);vpDesktop.win?.action('maximize');1`); await sleep(600);
await m.ev(`Object.assign(S.scroller,{sync:false,sp:1});vpScroller.set(false);vpDesktop.control.setOn(false)`);
ok('no errors', !m.logs.filter(x => /EXC|Scrolling mode/.test(x)).length, m.logs.filter(x => /EXC|Scrolling mode/.test(x)).slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);

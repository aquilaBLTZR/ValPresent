// Pro 1.8 (from 3.0) Scrolling Control (Wireless Control's link for the scrolling lyrics), and scrolling while the window is minimized.
// PORT=<DevTools port> node tools/break-test/scroll-control.mjs [folder for pictures], against a running test copy (its own profile).
import fs from 'fs';
import { DIR, PORT, connect, isMain, sleep } from './bt.mjs';
import { startBrowser } from './overlay.mjs';
const PICS = process.argv[2] || '';
setTimeout(() => { console.log('FAILED: no answer in 100 s'); process.exit(2); }, 100000).unref();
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

// the page itself, in a browser: the scroll's own picture, its keys, nothing of the lyrics or the loops
await m.ev(`vpScroller.sync(false);vpScroller.text(false);vpScroller.reset();vpDesktop.control.setOn(false)`); await sleep(400); const u2 = (await m.ev(`vpDesktop.control.setOn(true)`)).urls.scroll[0], B = await startBrowser({ width: 390, height: 780, profile: DIR + '/.control-browser', cdpPort: 9343 });
try { const g = await B.open(u2); await sleep(1500); await g.ev(`document.querySelector('#go').offsetWidth&&document.querySelector('#go').click();1`); await sleep(1200);
 const see = () => g.ev(`(()=>{let q=s=>{let e=document.querySelector(s);return e?e.offsetWidth*e.offsetHeight:0};return{view:q('#sView'),play:q('#sPlay'),pv:q('.pv'),song:q('#song'),lines:q('#lines'),text:document.querySelector('#sView p')?.textContent}})()`); let v = await see(); ok('the page shows the scroll and its controls, nothing else', v.view > 60000 && v.play && !v.pv && !v.song && !v.lines && v.text === 'LAHAT NG BAGAY', v);
 await g.key('6'); await sleep(200); await g.key(' '); await sleep(1500); let q = await st(); ok('its keys: 6 and Space', q.play && q.sp === 6, [q.play, q.sp]);
 const F = `JSON.stringify([performance.timeOrigin+performance.now(),(window.vpScroller?vpScroller.view:SV_).y])`; await g.ev(`window.SV_={get y(){let m=new DOMMatrix(getComputedStyle(document.querySelector('#sView .vpsv-doc')).transform),r=document.querySelector('#sView').getBoundingClientRect(),u=r.width/1920;return(r.height*.5-m.m42)/u}};1`);
 let dif = 0; for (let i = 0; i < 6; i++) { const [a, b] = (await Promise.all([m.ev(F), g.ev(F)])).map(JSON.parse); dif = Math.max(dif, Math.abs(b[1] - a[1] - 240 * (b[0] - a[0]) / 1000)); await sleep(200); } ok('its picture is where the app is (240 px a second)', dif < 25, dif.toFixed(1));
 for (const [n, w, h] of [['phone', 390, 780], ['tablet', 1024, 700], ['laptop', 1366, 650]]) { await g.call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(500); const z = await g.ev(`(()=>{let v=document.querySelector('#sView').getBoundingClientRect(),b=[...document.querySelectorAll('#scroll button')].filter(b=>b.offsetWidth).map(b=>b.getBoundingClientRect());return[v.width,v.height,Math.max(...b.map(r=>r.bottom)),innerHeight,b.length]})()`); ok(n + ': everything fits', z[1] > 200 && z[2] <= z[3] && z[4] === 16, z.map(Math.round)); if (PICS) await g.shot(PICS + '/control-' + n + '.png'); }
 await g.key('9', 1); await sleep(300); q = await st(); ok('Alt+9: backwards', q.play && q.dir === -1 && q.sp === 9, [q.dir, q.sp]); await g.key('0'); await sleep(400); q = await st(); ok('0 stops', !q.play); const y0 = q.y; await g.key('ArrowDown'); await sleep(300); ok('down 50', Math.abs((await st()).y - y0 - 50) < 1, (await st()).y - y0); await g.key('0', 1); await sleep(300); q = await st(); ok('Alt+0: the top', q.y < 560 && q.dir === 1, q.y);
 const c = JSON.parse(await g.ev(`(()=>{let r=document.querySelector('#sView').getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2,r.width])})()`)), mo = (type, y) => g.call('Input.dispatchMouseEvent', { type, x: c[0], y, button: 'left', buttons: 1, clickCount: 1 }); const y1 = (await st()).y; await mo('mousePressed', c[1]); for (let i = 1; i < 9; i++) { await mo('mouseMoved', c[1] - i * 10); await sleep(20); } await mo('mouseReleased', c[1] - 80); await sleep(500); const moved = (await st()).y - y1; ok('dragging the picture moves the text with it', Math.abs(moved - 80 / (c[2] / 1920)) < 4, moved);
 ok('the page has no errors', !g.logs.filter(x => /EXC|^error/i.test(x)).length, g.logs.slice(0, 3)); g.close(); } finally { B.stop(); fs.rmSync(DIR + '/.control-browser', { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); }

// minimized: the scroll and the lyrics go on
await m.ev(`vpScroller.text(true);vpPickLyric(0);1`); await sleep(500); await m.ev(`vpScroller.sync(true);vpScroller.go(8);vpScroller.play(true);vpDesktop.win?.action('minimize');1`); await sleep(1500); a = await st(); const hid = await m.ev('document.hidden'); await sleep(3500); b = await st();
if (hid) ok('minimized: it goes on, with the lyrics', b.y - a.y > 1000 && b.live > a.live && b.live === b.lyric, [Math.round(b.y - a.y), a.live, b.live, b.lyric]); else console.log('skip minimized (this copy cannot be minimized)');
await m.ev(`vpScroller.play(false);vpDesktop.win?.action('maximize');1`); await sleep(600);
await m.ev(`Object.assign(S.scroller,{sync:false,sp:1});vpScroller.set(false);vpDesktop.control.setOn(false)`);
ok('no errors', !m.logs.filter(x => /EXC|Scrolling mode/.test(x)).length, m.logs.filter(x => /EXC|Scrolling mode/.test(x)).slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);

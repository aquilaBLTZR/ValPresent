// Batch W (2.0.16): the zoom goes on without a jump as a line leaves, highlighted text and .txt files are not dragged into the app,
// 30 more animation presets, My Presets, and presets dragged onto lyrics (a look from that lyric on, for medleys).
// Song text from the bundled library.
import fs from 'fs';
import path from 'path';
import { connect, isMain, isOut, sleep, rec, saveResults, targets, DIR, PORT } from './bt.mjs';
import { startBrowser, OVERLAY_PORT } from './overlay.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s), evj = async s => JSON.parse(await m.ev(`(async()=>JSON.stringify(await (${s})))()`));
for (const t of (await targets()).filter(t => t.type === 'page' && isOut(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); }
const setup = async () => { await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(`window.__dl=[];if(!window.__dlHooked){window.__dlHooked=1;let c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){let d={n:this.download};d.b=fetch(this.href).then(r=>r.blob());__dl.push(d);return}return c.call(this)}}vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`); };
await setup();
await ev(`vlibAdd('W Medley',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
await ev(`S.myPresets={t:[],m:[]};if(S.vjLayout==='layers')vpLayers.setLayout('single');if(!lyricsVisible)showLyrics();showLyric(1);openProjectOutput();1`); await sleep(3000);
let o = await connect(isOut);
const base = { font: 'Montserrat', bold: true, italic: false, color: '#ffffff', gradient: false, size: 100, x: 0, y: 0, glow: false, shadow: false, outlineSize: 0, in: 'FADE', out: 'FADE', revealIn: 'FULL', revealOut: 'FULL', inDur: 300, outDur: 300, movement: 'STILL', movSpeed: 1 };
const style = async s => { await ev(`Object.assign(S.style,${J(s)});applyStyle();save();1`); await sleep(250); };
const show = i => ev(`showLyric(${i});1`), settle = async (i, ms = 1500) => { await show(i); await sleep(ms); };
const line = await evj(`song().lines`);
const T = n => `vpStylePreset(VP_STYLE_PRESETS.find(p=>p[0]===${J(n)}))`, M = n => `vpMotionPreset(VP_MOTION_PRESETS.find(p=>p[0]===${J(n)}))`;
const at = async sel => { const r = await evj(`(()=>{let e=document.querySelector(${J(sel)});e.scrollIntoView({block:'nearest'});let b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); await sleep(120); return r; };
// a drag with the mouse, as a person does it: Chromium hands the drag to us instead of to Windows (Input.setInterceptDrags)
const drag = async (from, to, modifiers = 0) => {
  const pg = (await targets()).find(t => t.type === 'page' && isMain(t.url)), ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0, data = null; const pend = {}; ws.onmessage = e => { const x = JSON.parse(e.data); if (x.id) pend[x.id]?.(x); else if (x.method === 'Input.dragIntercepted') data = x.params.data; };
  const call = (method, params) => new Promise(r => { pend[++id] = r; ws.send(J({ id, method, params })); });
  await call('Input.setInterceptDrags', { enabled: true }); const a = await at(from);
  const mouse = (type, x, y, buttons) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  await mouse('mouseMoved', a[0], a[1], 0); await mouse('mousePressed', a[0], a[1], 1); for (let i = 1; i < 5; i++) { await mouse('mouseMoved', a[0] + i * 5, a[1] + i * 3, 1); await sleep(30); }
  for (let i = 0; i < 10 && !data; i++) await sleep(50);
  let lit = null;
  if (data && to) { const b = await at(to); for (const type of ['dragEnter', 'dragOver']) await call('Input.dispatchDragEvent', { type, x: b[0], y: b[1], data, modifiers }); await sleep(60);
    lit = await evj(`[...document.querySelectorAll('#lyriclist .lyric.drop-over')].map(e=>+e.dataset.line)`); await call('Input.dispatchDragEvent', { type: 'drop', x: b[0], y: b[1], data, modifiers }); await mouse('mouseReleased', b[0], b[1], 0); }
  else await mouse('mouseReleased', a[0], a[1], 0);
  await call('Input.setInterceptDrags', { enabled: false }); ws.close(); await sleep(350); return { started: !!data, lit }; };
// text, font and opacity of the line on every frame for ms
const frames = (c, ms) => c.ev(`new Promise(done=>{let a=[],t0=performance.now();const f=now=>{let t=$('#outputText'),l=t.querySelector('.lyric-split')?[...t.querySelectorAll('.lyric-split-face .lyric-piece')].map(p=>+getComputedStyle(p).opacity):[],s=getComputedStyle(t);a.push([Math.round(now-t0),t.textContent,s.fontFamily.replace(/"/g,'').split(',')[0],+(+s.opacity*(l.length?Math.max(...l):1)).toFixed(3),+s.scale||1]);if(now-t0<${ms})requestAnimationFrame(f);else done(JSON.stringify(a))};requestAnimationFrame(f)})`).then(JSON.parse);
const looks = () => evj(`Object.fromEntries(Object.entries(song().lyricLooks||{}).map(([k,x])=>[k,(x.t?'t:'+vpLookName('t',x.t):'')+(x.m?' m:'+vpLookName('m',x.m):'')]))`);
const br = await startBrowser({ cdpPort: 9357, profile: path.join(DIR, 'results', '.w-web') });
try {
  // W1 zoom
  const z = {};
  for (const mv of ['ZOOM IN', 'ZOOM OUT']) {
    await style({ ...base, outDur: 600, movement: mv }); await settle(2, 2600); const p = frames(o, 900); await sleep(220); await show(3); const a = (await p).filter((x, i, q) => x[1] === q[0][1]);
    let k = a.findIndex(x => x[3] < 0.995); const pre = a.slice(0, k), out = a.slice(k), rate = q => Math.abs(q[q.length - 1][4] - q[0][4]) / (q[q.length - 1][0] - q[0][0]) * 1000;
    z[mv] = { shown: +rate(pre).toFixed(4), leaving: +rate(out.filter(x => x[0] - out[0][0] < 250)).toFixed(4), n: [pre.length, out.length] };
  }
  rec('W1', 'Zoom In and Zoom Out go on at the same pace while the line leaves: no jump in size at the start of the transition out', Object.values(z).every(x => x.n[0] > 5 && x.n[1] > 10 && x.leaving < x.shown * 1.25 && x.leaving > x.shown * 0.4), J(z));

  // W2 text is not dragged, and dropped text or a .txt does nothing
  await style(base);
  const n0 = await ev(`S.songs.length`);
  await ev(`getSelection().selectAllChildren(document.querySelector('.panel.songlines h3,.panel.songlines .lyrics-header'));1`);
  const d1 = await drag('.panel.songlines h3', null), sel1 = await ev(`String(getSelection())`);
  await ev(`beginNewSong();$('#name').value=${J(line[0])};$('#lyrics').value=${J(line.slice(1, 5).join('\n'))};$('#lyrics').focus();$('#lyrics').select();1`); await sleep(200);
  const d2 = await drag('#lyrics', null);
  const dropAt = async (sel, data) => { const p = await at(sel); for (const type of ['dragEnter', 'dragOver', 'drop']) await m.call('Input.dispatchDragEvent', { type, x: p[0], y: p[1], data: { dragOperationsMask: 1, ...data } }); await sleep(500); };
  const text = { items: [{ mimeType: 'text/plain', data: line[6] }] }; await dropAt('#lyrics', text);
  const box = await evj(`[$('#name').value,$('#lyrics').value]`); await ev(`$('#cancel').click();1`);
  await dropAt('.stage', text); await dropAt('.panel.songlines', text);
  const f = path.join(DIR, 'results', 'w-lyrics.txt').replace(/\//g, '\\'); fs.writeFileSync(f, line.slice(1, 6).join('\r\n'));
  const file = { items: [], files: [f] }; await dropAt('.panel.songlines', file); await dropAt('.stage', file);
  const none = await evj(`({open:$('#modal').classList.contains('open'),n:S.songs.length})`);
  await ev(`(()=>{let d=new DataTransfer();d.items.add(new File([${J(line.slice(1, 6).join('\n'))}],'w.txt',{type:'text/plain'}));beginNewSong();$('#lyricsFile').files=d.files;$('#lyricsFile').dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); await sleep(500);
  const imp = await ev(`$('#lyrics').value.includes(${J(line[2])})`); await ev(`$('#cancel').click();1`);
  rec('W2', 'Highlighted text cannot be dragged (on the page or in the song editor), and text or a .txt file dropped anywhere opens nothing and changes nothing; IMPORT .TXT still reads a text file', !d1.started && sel1 === '' && !d2.started && box[0] === line[0] && box[1] === line.slice(1, 5).join('\n') && !none.open && none.n === n0 && imp, J({ d1, d2, sel1, none, imp }));

  // W3 the new animation presets
  const pr = await evj(`(async()=>{let w=t=>new Promise(r=>setTimeout(r,t)),P=VP_MOTION_PRESETS,bad=P.filter(p=>!STYLE_MOTIONS.includes(p[1])||!STYLE_MOTIONS.includes(p[3])||!REVEAL_MODES.includes(p[2])||!REVEAL_MODES.includes(p[4])||!STYLE_MOVES.includes(p[5])).map(p=>p[0]);
    document.querySelector('[data-pt=motion]').click();let tile=n=>[...document.querySelectorAll('.vp-pre-motion .vp-pre-tile')].find(t=>t.__it.n===n),look=async n=>{let t=tile(n);t.dispatchEvent(new PointerEvent('pointerenter'));await w(60);let l=[...t.querySelectorAll('.vp-pre-abc>span')],a=l.map(e=>e.getAnimations().length),x=l.map(e=>getComputedStyle(e).transform);t.dispatchEvent(new PointerEvent('pointerleave'));return [a.join(),x[0]!==x[2],t.getAnimations({subtree:true}).filter(q=>!(q instanceof CSSTransition)).length]};
    let r={n:P.length,names:new Set(P.map(p=>p[0])).size,combos:new Set(P.map(p=>p.slice(1).join())).size,bad,track:P.filter(p=>/TRACKING/.test(p[1]+p[3])).length,wave:P.filter(p=>p[5]==='WAVE').length,gather:await look('Gather'),water:await look('Still Waters'),fade:await look('Simple Fade')};tile('Gather and Release').click();await w(100);r.used=[S.style.in,S.style.out,document.querySelector('.vp-pre-name').textContent,tile('Gather and Release').classList.contains('on')];return r})()`);
  rec('W3', '80 animation presets, all different, 30 of them new with Tracking or Wave; their tiles show the letters closing in and the wave, and stop when the pointer leaves', pr.n === 80 && pr.names === 80 && pr.combos === 80 && !pr.bad.length && pr.track >= 15 && pr.wave === 15 && pr.gather[1] === true && pr.water[0] === '2,2,2' && pr.fade[0] === '1,1,1' && pr.gather[2] === 0 && J(pr.used) === J(['TRACKING IN', 'TRACKING OUT', 'Gather and Release', true]), J(pr));

  // W4 My Presets
  await style({ ...base, font: 'Cinzel', color: '#ffcc33', size: 120, y: 10 });
  const save = async (k, name, place) => { await ev(`document.querySelector('[data-pt=mine]').click();document.querySelector('.vp-pre-mine .vp-my-save[data-my=${k}]').click();1`); await sleep(150); await ev(`(()=>{let b=document.querySelector('.vp-confirm');b.querySelector('.vpk-name').value=${J(name)};let c=b.querySelector('.vp-my-place input');if(c)c.checked=${!!place};b.querySelector('[data-ok]').click();return 1})()`); await sleep(200); };
  await save('t', 'Awit', false); await save('t', 'Awit Big', true); await style({ in: 'TRACKING IN', movement: 'WAVE', movSpeed: 2, inDur: 900 }); await save('m', 'Slow Wave');
  await style(base); await ev(`location.reload();1`).catch(() => {}); await sleep(3500); m.close(); m = await connect(isMain); await setup(); await sleep(300);
  const mine = `[...document.querySelectorAll('.vp-pre-mine .vp-pre-tile')]`, menu = async (n, label) => { await ev(`(()=>{let t=${mine}.find(t=>t.__it.n===${J(n)});t.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:300,clientY:300}));return 1})()`); await sleep(80); await ev(`[...document.querySelectorAll('#vpMenu button')].find(b=>b.textContent.startsWith(${J(label)})).click();1`); await sleep(150); };
  const kept = await evj(`({tab:$('#lyricPresets').dataset.tab,names:${mine}.map(t=>t.__it.k+':'+t.__it.n),icon:(b=>!b.textContent.trim()&&!!b.querySelector('svg path')&&/^My presets/.test(b.title)&&b.getAttribute('aria-label'))(document.querySelector('[data-pt=mine]'))})`);
  const use = async n => { await ev(`${mine}.find(t=>t.__it.n===${J(n)}).click();1`); await sleep(200); return evj(`({font:S.style.font,color:S.style.color,size:S.style.size,y:S.style.y,in:S.style.in,mv:S.style.movement,sp:S.style.movSpeed,inDur:S.style.inDur,name:document.querySelector('.vp-pre-name').textContent})`); };
  const u1 = await use('Awit'), u2 = await use('Awit Big'), u3 = await use('Slow Wave');
  await menu('Awit', 'Rename'); await ev(`(()=>{let b=document.querySelector('.vp-confirm');b.querySelector('input').value='Awit Gold';b.querySelector('[data-ok]').click();return 1})()`); await sleep(150);
  await style({ color: '#33ccff' }); await menu('Awit Gold', 'Update'); const upd = await evj(`S.myPresets.t.map(e=>[e.n,e.v.color,'size' in e.v])`);
  await menu('Awit Big', 'Delete'); await ev(`document.querySelector('.vp-confirm [data-ok]').click();1`); await sleep(150); const left = await evj(`${mine}.map(t=>t.__it.n)`);
  await ev(`vpPresetBrowser.open('mine');1`); await sleep(300); const big = await evj(`({tab:document.querySelector('[data-pbt=mine]').textContent,tiles:[...document.querySelectorAll('#vpPreBrowser .vp-pb-tile')].map(t=>t.__it.n)})`); await ev(`vpPresetBrowser.close();1`);
  rec('W4', 'My Presets (its tab is an icon): the text look (its size and position only when asked) and the animation with its speeds are saved under a name and are there after a restart; a click uses one; right-click renames, updates and deletes; the big view has the tab too',
    kept.tab === 'mine' && kept.icon === 'My presets' && J(kept.names) === J(['t:Awit', 't:Awit Big', 'm:Slow Wave']) && u1.font === 'Cinzel' && u1.color === '#ffcc33' && u1.size === 100 && u2.size === 120 && u2.y === 10 && u3.in === 'TRACKING IN' && u3.mv === 'WAVE' && u3.sp === 2 && u3.inDur === 900 && u3.font === 'Cinzel' && u3.name === 'Awit Big / Slow Wave'
    && J(upd) === J([['Awit Gold', '#33ccff', false], ['Awit Big', '#ffcc33', true]]) && J(left) === J(['Awit Gold', 'Slow Wave']) && J(big) === J({ tab: 'MY PRESETS', tiles: ['Awit Gold', 'Slow Wave'] }), J({ kept, u1, u2, u3, upd, left, big }));

  // W5 dragged onto lyrics with the mouse: LIST, GRID, from the panel, My Presets and the big view
  o.close(); if (!(await targets()).some(t => isOut(t.url))) { await ev(`openProjectOutput();1`); await sleep(3000); } o = await connect(isOut);
  await style(base); await settle(1, 900);
  await ev(`document.querySelector('[data-pt=style]').click();1`); await sleep(150);
  const g1 = await drag('.vp-pre-style .vp-pre-tile[data-sp="26"]', '#lyriclist .lyric[data-line="4"]');
  await ev(`document.querySelector('[data-pt=mine]').click();document.querySelector('#lyricViewToggle [data-view=grid]').click();1`); await sleep(300);
  const g2 = await drag('.vp-pre-mine .vp-pre-mtile', '#lyriclist .lyric[data-line="4"]');
  await ev(`document.querySelector('#lyricViewToggle [data-view=list]').click();vpPresetBrowser.open('style');1`); await sleep(400);
  const g3 = await drag('#vpPreBrowser .vp-pb-tile[data-pbs="12"]', '#lyriclist .lyric[data-line="8"]');
  const bigStays = await ev(`!!vpPresetBrowser.el()&&!vpPresetBrowser.el().classList.contains('vp-pb-away')`); await ev(`vpPresetBrowser.close();1`);
  const names = await evj(`[VP_STYLE_PRESETS[26][0],VP_STYLE_PRESETS[12][0]]`), lk = await looks(), marks = await evj(`[4,8].map(i=>[...document.querySelectorAll('#lyriclist .lyric[data-line="'+i+'"] .lyric-look')].map(e=>e.title))`), after = await evj(`({font:S.style.font,live:S.live,cls:document.body.classList.contains('vp-dragging-preset')})`);
  rec('W5', 'Presets are dragged onto lyrics with the mouse from the panel, My Presets and the big view, in LIST and GRID; the lyric under the pointer lights up and gets a mark; the live lyric (before it) does not change', g1.started && g2.started && g3.started && J(g1.lit) === '[4]' && J(g2.lit) === '[4]' && J(g3.lit) === '[8]' && lk[4] === 't:' + names[0] + ' m:Slow Wave' && lk[8] === 't:' + names[1] && marks[0].length === 2 && marks[1].length === 1 && after.font === 'Montserrat' && after.live === 1 && !after.cls && bigStays, J({ g1, g2, g3, lk, marks, after, bigStays }));

  // W6 the look is that of the lyric shown, on every output, and the old line never shows in the new look
  await ev(`S.subMirror=true;save();1`); const web = {}; for (const n of ['overlay', 'subtitle']) web[n] = await br.openWindow(`http://127.0.0.1:${OVERLAY_PORT}/${n}`); await sleep(1500);
  const ready = await evj(`lyricLookFonts()`), warm = {}; for (const [n, c] of [['output', o], ['overlay', web.overlay], ['subtitle', web.subtitle]]) warm[n] = await c.ev(`JSON.stringify([${J(ready)}.every(f=>lyricFontsAsked.has(f)),[...document.fonts].filter(f=>/Cinzel$|Cinzel"$/.test(f.family)&&f.status==='loaded').length>0])`);
  const now = () => evj(`[S.live,S.style.font,S.style.movement]`), seq = []; const F = await evj(`[VP_STYLE_PRESETS[26][1],VP_STYLE_PRESETS[12][1]]`);
  for (const i of [3, 4, 5, 8, 9, 6, 2]) { await settle(i, 2100); seq.push([...(await now()), await o.ev(`S.style.font`), await web.overlay.ev(`S.style.font`), await web.subtitle.ev(`S.style.font`)]); }
  const want = [[3, base.font, 'STILL'], [4, F[0], 'WAVE'], [5, F[0], 'WAVE'], [8, F[1], 'WAVE'], [9, F[1], 'WAVE'], [6, F[0], 'WAVE'], [2, base.font, 'STILL']].map(x => [...x, x[1], x[1], x[1]]);
  // (without Wave: two full HD browser pages and Project Output rippling at once fill the processor, and few frames get drawn)
  await settle(3, 2100); await ev(`song().lyricLooks[4].m.v.movement='STILL';1`); const mix = {};
  for (const [n, c] of [['output', o], ['overlay', web.overlay], ['subtitle', web.subtitle], ['main', m]]) {
    await settle(3, 2100); const p = frames(c, 2000); await sleep(150); await show(4); const a = await p, t0 = a[0][1], seen = a.filter(x => x[3] > 0.02);
    mix[n] = { old: seen.filter(x => x[1] === t0).length, oldNew: seen.filter(x => x[1] === t0 && x[2] !== base.font).length, new: seen.filter(x => x[1] !== t0).length, newOld: seen.filter(x => x[1] !== t0 && x[2] !== F[0]).length };
  }
  await ev(`(()=>{lyricLookKeep();song().lyricLooks[4].m=cleanLook('m',S.myPresets.m[0]);lyricLookSync();save();return 1})()`);
  rec('W6', 'A lyric takes the look of the last marked lyric above it, also when going back or jumping; the lines before the first mark keep the song\'s own look. The same on Project Output, Lyrics Output and a mirrored Subtitle Output, where the look changes with the line: never the old line in the new look or the new line in the old one; their fonts are loaded before that', J(seq) === J(want) && Object.values(warm).every(x => x === '[true,true]') && ['output', 'overlay', 'subtitle'].every(n => mix[n].old > 15 && mix[n].new > 15 && !mix[n].oldNew && !mix[n].newOld) && !mix.main.oldNew && !mix.main.newOld, J({ warm, seq, mix }));

  // W7 what is changed while a marked part is live belongs to that part
  await settle(5, 1500); await style({ color: '#12ab34' }); const part = await evj(`[song().lyricLooks[4].t.v.color,document.querySelector('.vp-pre-name').textContent,document.querySelector('#lyriclist .lyric[data-line="4"] .look-t em').textContent,song().settings.style.color,song().settings.style.font]`);
  await settle(1, 1500); await style({ color: '#fedcba' }); const own = await evj(`[song().settings.style.color,song().lyricLooks[4].t.v.color,S.style.color]`); await settle(4, 1500); const back = await ev(`S.style.color`);
  await ev(`location.reload();1`).catch(() => {}); await sleep(3500); m.close(); m = await connect(isMain); await setup(); const re = await evj(`[S.live,S.style.color,song().settings.style.color]`);
  await settle(1, 1500); const re1 = await ev(`S.style.color`);
  rec('W7', 'A change made while a marked part is live belongs to that part (its mark then says Custom), a change before it to the song; both are kept after a restart', part[0] === '#12ab34' && /^Slow Wave|Custom/.test(part[1]) && part[2] === 'Custom' && part[3] === '#ffffff' && part[4] === base.font && J(own) === J(['#fedcba', '#12ab34', '#fedcba']) && back === '#12ab34' && J(re) === J([4, '#12ab34', '#fedcba']) && re1 === '#fedcba', J({ part, own, back, re, re1 }));

  // W8 the marks go with their lines: move, copy, undo, redo, song editor, removing
  const L0 = await looks(), hist = {};
  await ev(`(()=>{let s=song(),e=lyricEntries(s),x=e.splice(4,1)[0];e.splice(6,0,x);commitLyricEntries(s,e,6,1);return 1})()`); hist.moved = await looks(); await ev(`vpHistory.undo();1`); hist.undo = await looks(); await ev(`vpHistory.redo();1`); hist.redo = await looks(); await ev(`vpHistory.undo();1`);
  await ev(`document.querySelector('#lyriclist .lyric[data-line="8"] .look-t i').click();1`); await sleep(100); hist.gone = await looks(); await ev(`vpHistory.undo();1`); hist.back = await looks();
  await ev(`assignLyricLook(2,'m','Gather',${M('Gather')});1`); hist.add = await looks(); await ev(`vpHistory.undo();1`); hist.addUndo = await looks();
  await ev(`(()=>{editingSong=S.song;$('#name').value=song().name;$('#lyrics').value=song().lines.filter((x,i)=>i!==2).join('\\n');saveSong();return 1})()`); await sleep(300); hist.edit = await looks(); hist.lines = await ev(`song().lines.length`);
  rec('W8', 'The marks go with their lines when lyrics are moved or edited in the song editor; moving, adding and removing a mark can be undone and redone', hist.moved[6] === L0[4] && !hist.moved[4] && J(hist.undo) === J(L0) && hist.redo[6] === L0[4] && !hist.gone[8] && hist.gone[4] === L0[4] && J(hist.back) === J(L0) && /m:Gather/.test(hist.add[2]) && J(hist.addUndo) === J(L0) && hist.edit[3] === L0[4] && hist.edit[7] === L0[8] && hist.lines === line.length - 1, J({ L0, ...hist }));

  // W9 files: .vpsong, .vplyrics, .vplibrary; broken marks are dropped
  const E = J(await looks()), files = {};
  await ev(`__dl.length=0;exportSong(S.song);1`); await sleep(900); files.song = await evj(`(async()=>{let d=__dl.pop();await importSongPackage(new File([await d.b],d.n));return 1})()`).then(() => looks()); files.style = await evj(`[S.live,S.style.color]`);
  await ev(`__dl.length=0;exportLyrics(S.song);1`); await sleep(400); files.lyrics = await evj(`(async()=>{let d=__dl.pop();await importLyricsPackage(new File([await d.b],d.n));return 1})()`).then(() => looks());
  files.lib = await evj(`(async()=>{__dl.length=0;await vlibExport(S.playlistId);let d=__dl.pop();if(!d)return null;let id=await vpLibrary.importFile(new File([await d.b],d.n)),r=await vlibGet(id);return Object.keys(r.songs[0].settings.lyricLooks||{})})()`);
  files.clean = await evj(`cleanLyricLooks({2:{t:{n:'x',v:{font:'Nope',color:'red',outlineSize:99}}},a:{t:{n:1,v:{}}},3:{m:5},4:{m:{n:'<b>',v:{in:'SPIN',movSpeed:50}}}})`);
  rec('W9', 'The marks are saved with .vpsong, .vplyrics and .vplibrary files; broken ones in a file are left out or put right', J(files.song) === E && J(files.lyrics) === E && files.style[1] === '#fedcba' && J(files.lib) === '["3","7"]' && J(Object.keys(files.clean)) === '["2","4"]' && files.clean[2].t.v.font === 'Montserrat' && files.clean[2].t.v.color === '#ffffff' && files.clean[2].t.v.outlineSize === 10 && files.clean[4].m.v.in === 'FADE' && files.clean[4].m.v.movSpeed === 4, J(files).slice(0, 700));

  // W10 a song without marks is as before, and the look does not run into the next song
  await ev(`(()=>{let e=__bt.pick('PANANAMPALATAYA')||libraryEntries[3];S.songs.push({name:e.title,lines:standardSongLines(e.title,e.lines.join('\\n')),settings:defaultSongSettings()});render();save();return 1})()`);
  await settle(5, 1500); const lookIn = await ev(`S.style.font`); await ev(`document.querySelector('[data-song-index="'+(S.songs.length-1)+'"]').click();1`); await sleep(600); const other = await evj(`[S.style.font,S.style.color,Object.keys(song().lyricLooks||{}).length,'lyricLooks' in song().settings,document.querySelectorAll('#lyriclist .lyric-look').length]`);
  const errs = m.logs.filter(x => x.startsWith('EXC')).concat(o.logs.filter(x => x.startsWith('EXC')));
  rec('W10', 'Another song opens in its own look, without marks and without anything added to it; no script errors in this batch', lookIn !== 'Montserrat' && other[0] === 'Montserrat' && other[1] === '#ffffff' && other[2] === 0 && other[3] === false && other[4] === 0 && !errs.length, J({ lookIn, other, errs: errs.slice(0, 3) }));

  // W11 a clip dragged onto another in VJ LAYERS: the two change places
  await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
  await ev(`(async()=>{for(const l of S.vjLoops.slice())await vpDeleteLoops([l.id],false);await __addLoop('W Blue.mp4','#1d4ed8');await __addLoop('W Green.mp4','#15803d');vpLayers.setLayout('layers');return 1})()`); await sleep(900);
  await ev(`(()=>{let C=S.comp,l=S.vjLoops;C.layers.forEach(L=>{L.cells=L.cells.map(()=>null);L.liveCol=null;L.liveId=null;L.blend='normal'});C.fx={};while(C.layers.length<3)vplAddLayer();C.sel=0;C.layers[0].cells[0]=l[0].id;C.layers[0].cells[1]=l[1].id;vplCommit();vpEffects.add(0,0,'glow');return 1})()`); await sleep(300);
  const cell = (l, c) => `#vplGrid .vpl-cell[data-layer="${l}"][data-col="${c}"] .vpl-hit`;
  const grid = () => ev(`(()=>{let C=S.comp,n=id=>id?S.vjLoops.findIndex(l=>l.id===id)+1:0;return C.layers.map(L=>L.cells.slice(0,3).map(n).join('')).join(' ')+' live '+C.layers.map(L=>L.liveCol==null?'-':L.liveCol).join('')+'/'+C.layers.map(L=>n(L.liveId)).join('')+' fx '+Object.keys(C.fx||{}).map(k=>{let [a,b]=k.split('|');return C.layers.findIndex(L=>L.id===a)+''+C.colIds.indexOf(b)+(C.fx[k].list||[]).map(x=>x.t)}).sort().join()})()`);
  const sw = { start: await grid() };
  await drag(cell(0, 0), cell(0, 1)); sw.swap = await grid();
  await ev(`vplTrigger(0,1);1`); await sleep(900); sw.play = await grid();
  await drag(cell(0, 1), cell(0, 0)); sw.live = await grid(); // the playing clip keeps playing
  await drag(cell(0, 1), cell(1, 2)); sw.empty = await grid();
  await drag(cell(1, 2), cell(0, 0)); sw.across = await grid();
  await ev(`vpHistory.undo();1`); await sleep(300); sw.undo = await grid();
  await drag(cell(1, 2), cell(0, 0), 2); sw.copy = await grid();
  rec('W11', 'In VJ LAYERS a clip dragged onto another changes places with it (in its layer and across layers), each with its effects, and the one that plays goes on playing; an empty slot just takes it, one undo puts both back, Ctrl+drag still copies over the clip there',
    sw.start === '120 000 000 live ---/000 fx 00glow' && sw.swap === '210 000 000 live ---/000 fx 01glow' && sw.play === '210 000 000 live 1--/100 fx 01glow' && sw.live === '120 000 000 live 0--/100 fx 00glow' && sw.empty === '100 002 000 live 0--/100 fx 00glow'
    && sw.across.startsWith('200 001 000 ') && sw.across.endsWith(' fx 12glow') && sw.undo.startsWith('100 002 000 ') && sw.undo.endsWith(' fx 00glow') && sw.copy.startsWith('200 002 000 '), J(sw));

  // W12 My effects: the user's own overlay videos, in the EFFECTS tab
  const ovf = path.join(DIR, 'results', 'W Light Leak.mp4').replace(/\//g, '\\');
  fs.writeFileSync(ovf, Buffer.from(await ev(`__mkvid('#000000').then(b=>b.arrayBuffer()).then(a=>{let s='',u=new Uint8Array(a);for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s)})`), 'base64'));
  await ev(`(()=>{let C=S.comp,l=S.vjLoops;C.layers.forEach(L=>{L.cells=L.cells.map(()=>null);L.liveCol=null;L.liveId=null});C.fx={};C.layers[0].cells[0]=l[0].id;C.layers[1].cells[1]=l[1].id;C.sel=0;vplCommit();document.querySelector('.vpf-tabs [data-root=effects]').click();return 1})()`); await sleep(200);
  const me = { built: await evj(`[getComputedStyle(document.querySelector('.vfx-lib')).display!=='none',document.querySelectorAll('.vfx-lib .vfx-item').length]`) }; await m.clickSel('[data-fxv=mine]'); await sleep(200);
  me.empty = await ev(`document.querySelector('.mfx-none')?.textContent||''`); me.loops0 = await ev(`S.vjLoops.length`);
  await dropAt('.mfx-grid', { items: [], files: [ovf] }); for (let i = 0; i < 40 && !await ev(`vpMyEffects.list().length`); i++) await sleep(150);
  await ev(`(async()=>{let b=await loadVJMedia(S.myEffects[0].id);await vpMyEffects.add([new File([b],'W Light Leak.mp4',{type:'video/mp4'}),new File(['x'],'Broken.mp4'),new File(['x'],'notes.txt')]);window.__t=$('#toast').textContent;await vpMyEffects.add([new File([b,'pad'],'W Particles.mp4',{type:'video/mp4'})]);return 1})()`); await sleep(200);
  Object.assign(me, await evj(`({names:vpMyEffects.list().map(e=>e.n),toast:window.__t,pics:[...document.querySelectorAll('.mfx-tile img')].map(i=>i.naturalWidth),loops:S.vjLoops.length,tab:document.querySelector('[data-fxv=mine]').classList.contains('on')&&getComputedStyle(document.querySelector('.vfx-lib')).display==='none'})`));
  await drag('.mfx-tile:nth-child(1)', cell(0, 0)); await sleep(400);
  const lay = () => evj(`({c:S.comp.layers.map(L=>L.cells.slice(0,2).map(id=>id?S.vjLoops.find(l=>l.id===id)?.name:'-').join('|')),b:S.comp.layers.map(L=>L.blend),ids:S.vjLoops.filter(l=>l.group==='MY EFFECTS').map(l=>l.id===S.myEffects.find(e=>l.name.startsWith(e.n))?.id),live:S.comp.layers.map(L=>L.liveId?1:0).join('')})`);
  me.over = await lay();
  await ev(`vpLayers.triggerColumn(0);1`); await sleep(1800);
  me.out = JSON.parse(await o.ev(`JSON.stringify([...document.querySelectorAll('#outputScreen .vpl-layer')].map(w=>{let v=[...w.querySelectorAll('video')].find(v=>!v.paused&&v.currentTime>0&&+getComputedStyle(v).opacity>.5);return v?getComputedStyle(w).mixBlendMode:'-'}))`));
  await ev(`vpHistory.undo();1`); await sleep(300); me.undo = await lay(); await ev(`vpHistory.redo();1`); await sleep(300);
  await drag('.mfx-tile:nth-child(2)', cell(0, 0)); await sleep(400); me.next = await lay();
  rec('W12', 'My effects (EFFECTS tab, next to BUILT-IN): videos dropped there are kept with a picture, not added to the VJ loops; an unreadable file and a repeated one are left out; dragged onto a clip one goes over it in the same column, on a free layer above set to Screen, and the clip stays; Project Output blends it; undo takes it off',
    J(me.built) === '[true,34]' && /Drop your overlay videos here/.test(me.empty) && J(me.names) === J(['W Light Leak', 'W Particles']) && /Broken\.mp4 could not be read/.test(me.toast) && J(me.pics) === '[240,240]' && me.loops === me.loops0 && me.tab
    && J(me.over.c) === J(['W Blue.mp4|-', '-|W Green.mp4', 'W Light Leak.mp4|-']) && J(me.over.b) === J(['normal', 'normal', 'screen']) && J(me.over.ids) === '[true]' && me.over.live === '000' && J(me.out.filter(x => x !== '-')) === J(['normal', 'screen'])
    && J(me.undo.c) === J(['W Blue.mp4|-', '-|W Green.mp4', '-|-']) && me.undo.b[2] === 'normal' && me.next.c.length === 4 && me.next.c[3] === 'W Particles.mp4|-' && me.next.c[0] === 'W Blue.mp4|-' && me.next.b[3] === 'screen', J(me));

  // W13 they stay: after their VJ loop is deleted, after a restart; rename, search, SINGLE; removed, their video goes unless a loop uses it
  const ids = await evj(`vpMyEffects.list().map(e=>e.id)`), size = id => ev(`loadVJMedia(${J(id)}).then(b=>b?b.size:0)`), st = {};
  await ev(`vpDeleteLoops([${J(ids[0])}],false).then(()=>1)`); await sleep(300); st.kept = await size(ids[0]) > 0;
  const mfm = async (n, label) => { await ev(`(()=>{let t=document.querySelector('.mfx-tile:nth-child(${n})');t.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:300,clientY:700}));return 1})()`); await sleep(100); const all = await ev(`[...document.querySelectorAll('#vpMenu button')].map(b=>b.textContent).join('|')`); await ev(`[...document.querySelectorAll('#vpMenu button')].find(b=>b.textContent.startsWith(${J(label)})).click();1`); await sleep(200); return all; };
  st.menu = await mfm(2, 'Rename'); await ev(`(()=>{let b=document.querySelector('.vp-confirm');b.querySelector('input').value='W Snow';b.querySelector('[data-ok]').click();return 1})()`); await sleep(200);
  await ev(`location.reload();1`).catch(() => {}); await sleep(3500); m.close(); m = await connect(isMain); await setup(); await sleep(500);
  st.after = await evj(`({n:vpMyEffects.list().map(e=>e.n),pics:document.querySelectorAll('.mfx-tile img').length})`);
  await ev(`(()=>{document.querySelector('.vpf-tabs [data-root=effects]').click();vpMyEffects.show(true);let s=document.querySelector('.vfx-libpane .vfx-search');s.value='snow';s.dispatchEvent(new Event('input'));return 1})()`); st.search = await ev(`[...document.querySelectorAll('.mfx-tile')].map(t=>t.textContent).join()`); await ev(`vpMyEffects.show(false);vpMyEffects.show(true);1`);
  await ev(`vpLayers.setLayout('single');1`); await sleep(600); await mfm(1, 'Add to the VJ loops'); await sleep(400); st.single = await evj(`[S.vjLoops.at(-1).name,S.vjLoops.at(-1).group,document.querySelector('.mfx-tile').classList.contains('used')]`);
  const gone = async n => { await mfm(n, 'Remove from'); await ev(`document.querySelector('.vp-confirm [data-ok]').click();1`); await sleep(400); };
  await gone(1); st.used = [await size(ids[0]) > 0, await ev(`S.vjLoops.some(l=>l.id===${J(ids[0])})`)];
  await ev(`vpDeleteLoops([${J(ids[1])}],false).then(()=>1)`); await sleep(200); st.before = await size(ids[1]) > 0; await gone(1); st.unused = await size(ids[1]); st.left = await ev(`vpMyEffects.list().length`);
  const errs2 = m.logs.filter(x => x.startsWith('EXC')).concat(o.logs.filter(x => x.startsWith('EXC')));
  rec('W13', 'My effects stay when their VJ loop is deleted and after a restart; right-click renames, adds to the VJ loops in SINGLE and removes; the search finds them; a removed one\'s video is deleted only when no VJ loop uses it; no script errors',
    st.kept && /^Put (over|in) .+\|Rename…\|Remove from My effects…$/.test(st.menu) && J(st.after) === J({ n: ['W Light Leak', 'W Snow'], pics: 2 }) && /W Snow/.test(st.search) && !/Light/.test(st.search) && J(st.single) === J(['W Light Leak.mp4', 'MY EFFECTS', true]) && J(st.used) === '[true,true]' && st.before && st.unused === 0 && st.left === 0 && !errs2.length, J({ ...st, errs2 }));
} finally { try { await ev(`S.subMirror=false;S.myPresets={t:[],m:[]};S.myEffects=[];save();1`); } catch {} br.stop(); await o.ev('setTimeout(()=>window.close(),20);1').catch(() => {}); saveResults('resW.json'); }
process.exit(0);

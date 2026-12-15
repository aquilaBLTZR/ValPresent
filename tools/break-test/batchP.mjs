// Batch P (2.0): the Walkthrough — the hands-on run-through of the real app (Basic and Full). Started from its menu and
// driven with real clicks, keys and a real file drop, as a new user would: Basic runs one song from start to finish (a new
// playlist, a song from the library, a folder opened in the file manager and a video dragged from it onto the loop panel and
// played, Project Output from the Window menu, going live, the
// lyric keys, a look, then saving the song, the lyrics and the playlist). The spotlight lets clicks (and drops) through only
// on the lit part, steps that wait for the user move on by themselves, a cancelled dialog goes back a step, a dialog the
// user opens lifts the spotlight, the card keeps clear of the menus it asks for, Full's chapters, stopping it, and when it
// starts by itself (each start until it is finished, unless its box says not to; never after a reload). Songs come from the bundled library; the loop is a test video
// made in the page and written to the test profile's desktop folder; saving is caught before the Save As box.
import fs from 'fs'; import path from 'path';
import { connect, isMain, isOut, isVJ, sleep, rec, saveResults, targets, DIR } from './bt.mjs';
const SONGS = ['LAHAT NG BAGAY', 'HIMNO #000 - DOXOLOGIA'], TITLE = 'A SONG IN OUR HEARTS', PLAYLIST = 'Walkthrough Test';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
const closeWins = async match => { for (const t of (await targets()).filter(t => t.type === 'page' && match(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); } };
await closeWins(isOut); await closeWins(isVJ);
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);vpLayers.setLayout('single');if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
await ev(`__bt.load(${J(SONGS)})`); await ev('document.activeElement?.blur?.()');
// saving: the file names are kept and the Save As box never opens
await ev(`window.__dl=[];if(!window.__dlStub){window.__dlStub=1;const oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){__dl.push(this.download);return}return oc.call(this)}}1`);
// a test video in the file manager's desktop folder (inside the test profile)
const roots = await ev(`window.vpDesktop.files.roots()`);
const DESK = roots.desktopDir || roots.desktop;
if (!/bt-profile|break-test/i.test(DESK)) { rec('P0', 'File manager folders are in the test profile', false, DESK); saveResults('resP.json'); process.exit(1); }
const VDIR = path.join(DESK, 'Walkthrough Videos'), VID = path.join(VDIR, 'Walkthrough Loop.mp4');
fs.rmSync(VDIR, { recursive: true, force: true }); fs.mkdirSync(VDIR, { recursive: true });
{ const b64 = await ev(`(async()=>{let b=await __mkvid('#15803d',1200);let a=new Uint8Array(await b.arrayBuffer()),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)})()`); fs.writeFileSync(VID, Buffer.from(b64, 'base64')); }
// the file manager shows the test desktop folder, in LIST
await ev(`(()=>{document.querySelector('#vpFiles .vpf-tabs [data-root=desktop]')?.click();document.querySelector('#vpFiles [data-view=list]')?.click();return 1})()`);
await ev(`vpFiles.go('desktop',${J(DESK)})`); await sleep(600);
m.logs.length = 0; await sleep(400);
const logs = [];

const W = async () => JSON.parse(await ev('JSON.stringify(vpWalkthrough.state())'));
// the centre of the first element that matches and can really be clicked there (not scrolled out of its panel)
const at = async sel => JSON.parse(await ev(`JSON.stringify((()=>{let all=[...document.querySelectorAll(${J(sel)})].filter(x=>{let r=x.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(x).visibility!=='hidden'});
 let e=all.find(x=>{let r=x.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!h&&(x.contains(h)||h.contains(x))})||all[0];
 if(!e)return null;let r=e.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]})())`));
const rect = sel => ev(`(()=>{let e=[...document.querySelectorAll(${J(sel)})].find(x=>x.getBoundingClientRect().width>1);if(!e)return null;let r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}})()`);
const clickAt = async (sel, o) => { const p = await at(sel); if (!p) throw new Error('nothing on screen for ' + sel); await m.click(p[0], p[1], o); return p; };
// the card glides to its place beside each new step: wait until it stands still
const settle = async () => { let p = null; for (let i = 0; i < 20; i++) { const q = J(await rect('#vpWalk .vpw-card')); if (q === p) break; p = q; await sleep(120); } };
const card = async a => { await settle(); return clickAt('#vpWalk .vpw-card [data-a=' + a + ']'); };
// what a click at x, y reaches: the walkthrough's guard, its card, or (closest) the given part of the app
const hit = (x, y, sel) => ev(`(()=>{let e=document.elementFromPoint(${x},${y});if(!e)return'';if(e.closest('.vpw-block'))return'guard';if(e.closest('.vpw-card'))return'card';return ${J(sel || '')}&&e.closest(${J(sel || 'x')})?'target':(e.id||e.tagName)})()`);
const until = async (fn, ms = 4000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v) return v; await sleep(150); } return v; };
const stepIs = (title, ms) => until(async () => { const w = await W(); return w.title === title ? w : null; }, ms);
const near = (a, b, d = 14) => !!a && !!b && ['l', 't', 'r', 'b'].every(k => Math.abs(a[k] - b[k]) <= d);
const apart = (a, b) => !!a && !!b && (a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t);
const act = () => ev(`document.querySelector('#vpWalk .vpw-do')?.textContent||''`);
// an item of the open menu bar menu, by the start of its label
const item = async label => JSON.parse(await ev(`JSON.stringify((()=>{let b=[...document.querySelectorAll('.vpm-panel.vpm-root .vpm-item')].find(b=>(b.querySelector('.vpm-label')?.textContent||'').trim().startsWith(${J(label)}));if(!b)return null;let r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})())`));
const vpItem = async label => JSON.parse(await ev(`JSON.stringify((()=>{let b=[...document.querySelectorAll('.vp-menu button')].find(b=>b.textContent.trim().startsWith(${J(label)})&&b.getBoundingClientRect().width>1);if(!b)return null;let r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})())`));
// a real file drop (as from Explorer) at the middle of an element
const drop = async (sel, files) => { const p = await at(sel); if (!p) return null; const data = { items: [], files, dragOperationsMask: 1 };
  for (const type of ['dragEnter', 'dragOver']) await m.call('Input.dispatchDragEvent', { type, x: p[0], y: p[1], data });
  await m.call('Input.dispatchDragEvent', { type: 'drop', x: p[0], y: p[1], data }); await sleep(2500); return p; };
const dropFm = async (sel, paths) => { const p = await at(sel); if (!p) return null; const data = { items: [{ mimeType: 'application/x-vp-files', data: J(paths) }], dragOperationsMask: 3 };
  for (const type of ['dragEnter', 'dragOver']) await m.call('Input.dispatchDragEvent', { type, x: p[0], y: p[1], data });
  await m.call('Input.dispatchDragEvent', { type: 'drop', x: p[0], y: p[1], data }); await sleep(2500); return p; };
const loops = () => ev('S.vjLoops.length');

// P1 the Walkthrough menu (between Show and Help) starts Basic: a welcome card in the middle whose buttons line up (same
// top, same height, the arrow beside the word); the guard covers the app, the window's own buttons stay usable
{
  const bar = await ev(`[...document.querySelectorAll('.vpm-bar .vpm-top')].map(t=>t.textContent.trim()).join('|')`);
  await clickAt('.vpm-top[data-menu="walk"] .vpm-title'); await sleep(400);
  const items = await ev(`[...document.querySelectorAll('.vpm-panel.vpm-root .vpm-item .vpm-label')].map(x=>x.textContent.trim()).join('|')`);
  await clickAt('.vpm-panel.vpm-root .vpm-item'); await sleep(900);
  const w = await W(), c = await rect('#vpWalk .vpw-card'), vw = await ev('innerWidth'), vh = await ev('innerHeight');
  const centred = !!c && Math.abs((c.l + c.r) / 2 - vw / 2) < 3 && Math.abs((c.t + c.b) / 2 - vh / 2) < 3;
  const btns = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('#vpWalk .vpw-foot button')].map(b=>{let r=b.getBoundingClientRect(),s=b.querySelector('svg')?.getBoundingClientRect();return {t:Math.round(r.top),h:Math.round(r.height),svg:s?Math.abs((s.top+s.bottom)/2-(r.top+r.bottom)/2)<2:null}}))`));
  const lined = btns.length === 2 && btns.every(b => b.t === btns[0].t && b.h === 36) && btns[1].svg === true;
  const guards = [await hit(120, 300), await hit(vw / 2, 60), await hit(vw - 150, vh - 80)];
  const mn = await at('.vpm-x:not(.vpm-title)'), winBtn = await hit(mn[0], mn[1], '.vpm-x');
  rec('P1', 'Walkthrough menu (between Show and Help: Basic / Full Walkthrough) starts Basic: welcome card in the middle, its buttons line up (same top, 36 px, Start\'s arrow beside the word), the app behind is guarded, the window buttons stay usable',
    /Show\|Walkthrough\|Help/.test(bar) && items === 'Basic Walkthrough|Full Walkthrough' && w.running === 'basic' && w.step === 0 && centred && lined && guards.every(g => g === 'guard') && winBtn === 'target',
    J({ bar, items, w: [w.running, w.step], centred, btns, guards, winBtn }));
}
// P2 "Open your playlists" lights the books icon: a click elsewhere is caught; clicking it opens the Playlist Manager and
// the walkthrough moves on to "Make a playlist", which lights NEW PLAYLIST (the rest of the manager stays usable)
{
  await card('next'); await stepIs('Open your playlists'); await sleep(500);
  const b = await at('.vlib-btn'), inHole = await hit(b[0], b[1], '.vlib-btn'), out = await hit(b[0] + 320, b[1] + 320);
  await m.click(b[0] + 320, b[1] + 320); await sleep(300);
  const stayed = (await W()).title === 'Open your playlists' && !(await ev('vpPlaylistManager.isOpen()'));
  await m.click(b[0], b[1]);
  const w2 = await stepIs('Make a playlist'); await settle();
  const ring = await rect('#vpWalk .vpw-ring'), nb = await rect('#vpPM [data-a=new]'), s = await at('#vpPM input[placeholder^="Search"]');
  const inPM = await hit(s[0], s[1], '#vpPM');
  rec('P2', 'Step "Open your playlists": only the books icon takes the click (elsewhere is caught); clicking it opens the Playlist Manager and moves on to "Make a playlist", which rings NEW PLAYLIST while the rest of the manager still takes clicks',
    inHole === 'target' && out === 'guard' && stayed && !!w2 && near(ring, nb, 10) && inPM === 'target', J({ inHole, out, stayed, w2: !!w2, ring, nb, inPM }));
}
// P3 NEW PLAYLIST asks for the name ("Name it"); CANCEL goes back a step; then a name and CREATE make the playlist, the
// manager closes and the walkthrough moves on to "Find a song" with the focus in the library search
{
  const n0 = await ev('vpLibrary.list().length');
  await settle(); await clickAt('#vpPM [data-a=new]');
  const nm = await stepIs('Name it'); await settle();
  await clickAt('#vpPM .vppm-askbox [data-no]');
  const back = await stepIs('Make a playlist'); await settle();
  await clickAt('#vpPM [data-a=new]'); await stepIs('Name it'); await settle();
  await ev(`(()=>{let i=document.querySelector('#vpPM .vppm-askbox input[type=text]');i.focus();i.select();return 1})()`);
  await m.call('Input.insertText', { text: PLAYLIST });
  await clickAt('#vpPM .vppm-askbox button[type=submit]');
  const f = await stepIs('Find a song', 6000); await sleep(400);
  const n1 = await ev('vpLibrary.list().length'), name = await ev(`(vpLibrary.list().find(p=>p.id===S.playlistId)||{}).name`), focus = await ev('document.activeElement.id'), pm = await ev('vpPlaylistManager.isOpen()');
  rec('P3', 'NEW PLAYLIST asks for the name ("Name it"); CANCEL goes back to "Make a playlist"; a name and CREATE make and open the playlist, the manager closes and "Find a song" starts with the focus in the search',
    !!nm && !!back && !!f && n1 === n0 + 1 && name === PLAYLIST && focus === 'librarySearch' && !pm, J({ nm: !!nm, back: !!back, f: !!f, n0, n1, name, focus, pm }));
}
// P4 typing a title opens the results and the lit part grows over them; the song opens in the editor ("Check the lyrics");
// CANCEL goes back to "Find a song" (nothing added); SAVE AND EXIT adds it and moves on to "Your files"
{
  const n0 = await ev('S.songs.length');
  await m.call('Input.insertText', { text: 'song in our hearts' });
  await until(() => ev(`!!document.querySelector('#libraryResults.open .library-result')`)); await sleep(800);
  const ring = await rect('#vpWalk .vpw-ring'), res = await rect('#libraryResults'), a = await act();
  await clickAt('#libraryResults .library-result');
  const ed = await stepIs('Check the lyrics');
  await clickAt('#cancel');
  const wf = await stepIs('Find a song'), n1 = await ev('S.songs.length');
  await clickAt('#librarySearch'); await m.call('Input.insertText', { text: 'song in our hearts' });
  await until(() => ev(`!!document.querySelector('#libraryResults.open .library-result')`)); await sleep(300);
  await clickAt('#libraryResults .library-result'); await stepIs('Check the lyrics');
  await clickAt('#save');
  const wl = await stepIs('Your files', 5000), n2 = await ev('S.songs.length'), name = await ev('S.songs[S.song]?.name');
  rec('P4', 'Typing a title opens the results and the lit part grows over them (the card says to click a song); the song opens in the editor ("Check the lyrics"); CANCEL goes back with nothing added; SAVE AND EXIT adds it and moves on to "Your files"',
    !!ring && !!res && ring.b >= res.b - 2 && /Click a song/.test(a) && !!ed && !!wf && n1 === n0 && !!wl && n2 === n0 + 1 && name === TITLE, J({ ring, res, a, ed: !!ed, wf: !!wf, n0, n1, n2, name, wl: !!wl }));
}
// P5 "Your files" lights the file manager (before the loop): opening a folder in it (a double-click; in LIST it opens in
// place) moves on to "Add a VJ loop", whose card says to drag a video from the file manager
{
  await settle();
  const ring = await rect('#vpWalk .vpw-ring'), fm = await rect('#vpFiles'), a0 = await act();
  const row = JSON.parse(await ev(`JSON.stringify((()=>{let e=[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=desktop] .vpf-item')].find(x=>/Walkthrough Videos/.test(x.textContent));if(!e)return null;let r=e.getBoundingClientRect();return [r.left+Math.min(60,r.width/2),r.top+r.height/2]})())`));
  if (row) await m.click(row[0], row[1], { count: 2 });
  const al = await stepIs('Add a VJ loop', 5000); await settle();
  const a1 = await act(), shown = await ev(`[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=desktop] .vpf-item')].some(x=>/Walkthrough Loop/.test(x.textContent))`);
  rec('P5', 'Step "Your files" (before the loop) lights the file manager; double-clicking a folder in it opens it (in place, LIST) and moves on to "Add a VJ loop", whose card says to drag a video from the file manager',
    near(ring, fm, 12) && /double-click/.test(a0) && !!row && !!al && shown && /Drag a video from the file manager onto the VJ loop panel/.test(a1), J({ ring, fm, a0, row: !!row, al: !!al, shown, a1 }));
}
// P6 a video dropped on a guarded part is refused; a video dragged from the file manager onto the loop panel (lit) is added
// and the walkthrough moves on to "Play it"; clicking the loop plays it and moves on to "Put it on the big screen"
{
  const l0 = await loops();
  await drop('#lyriclist', [VID]); const l1 = await loops(), still = (await W()).title === 'Add a VJ loop';
  await dropFm('.panel.controls', [VID]);
  const pl = await stepIs('Play it', 5000), l2 = await loops(), nm = await ev('S.vjLoops[S.vjLoops.length-1]?.name');
  await settle(); await clickAt(`#loopGroups .loop[data-loop="${l2}"]`);
  const big = await stepIs('Put it on the big screen', 5000), live = await ev(`S.liveLoop===${l2}`);
  rec('P6', 'A video dropped on a guarded part (the slides) is refused; a video dragged from the file manager onto the loop panel is added and the walkthrough moves on to "Play it"; clicking the loop plays it and moves on to "Put it on the big screen"',
    l1 === l0 && still && l2 === l0 + 1 && /Walkthrough Loop/.test(nm || '') && !!pl && !!big && live, J({ l0, l1, still, l2, nm, pl: !!pl, big: !!big, live }));
}
// P7 the Window menu: its items are ringed above the menu while the card sits beside it; Project Output opens the output
// and the walkthrough moves on to "Go live"
{
  await settle(); await clickAt('.vpm-top[data-menu="window"] .vpm-title'); await sleep(600); await settle();
  const ring = await rect('#vpWalk .vpw-ring'), panel = await rect('.vpm-panel.vpm-root'), c = await rect('#vpWalk .vpw-card');
  const zr = await ev(`+getComputedStyle(document.querySelector('#vpWalk .vpw-ring')).zIndex>+getComputedStyle(document.querySelector('.vpm-layer')).zIndex`);
  const p = await item('Project Output'); await m.click(p[0], p[1]);
  const gl = await stepIs('Go live', 8000), on = await ev(`document.body.classList.contains('output-connected')`);
  rec('P7', 'Opening the Window menu rings its items above the menu and the card stays clear of it; Project Output opens the output and the walkthrough moves on to "Go live"',
    !!ring && !!panel && ring.t >= panel.t - 8 && ring.b <= panel.b + 8 && zr && apart(c, panel) && !!gl && on, J({ ring, panel, c, zr, gl: !!gl, on }));
}
// P8 going live: a click on a slide, then ↓, then X and Z; each moves the walkthrough on by itself
{
  await settle(); await clickAt('#lyriclist .lyric:nth-child(3)');
  const k = await stepIs('Next line'), live0 = await ev('S.live');
  await m.key('ArrowDown');
  const h = await stepIs('Hide and show'), live1 = await ev('S.live');
  await m.key('x'); await sleep(700);
  const hid = !(await ev('lyricsVisible'));
  await m.key('z');
  const lk = await stepIs('Pick a look', 5000);
  rec('P8', 'Going live: a click on a slide, then ↓, then X and Z; each one moves the walkthrough on by itself (the slide goes live, the next one, hidden and shown again)',
    !!k && live0 === 2 && !!h && live1 === 3 && hid && !!lk, J({ k: !!k, live0, h: !!h, live1, hid, lk: !!lk }));
}
// P9 a dialog the user opens lifts the spotlight (the dialog takes clicks); closing it brings the spotlight back
{
  await ev(`document.querySelector('#outputSettings').click();1`); await sleep(600);
  const w = await W(), p = await at('#outputSettingsDialog .vp-dlg'), inDlg = await hit(p[0], p[1], '.vp-dlg');
  await clickAt('#outputSettingsDialog .vp-dlg-head button'); await sleep(700);
  const w2 = await W(), closed = !(await ev(`!!document.querySelector('#outputSettingsDialog.open')`));
  rec('P9', 'A dialog opened during a step (Output Settings) lifts the spotlight and takes clicks; closing it brings the spotlight back on the same step',
    w.mode === 'lift' && inDlg === 'target' && closed && w2.mode === 'spot' && w2.title === 'Pick a look', J({ mode: w.mode, inDlg, closed, w2: [w2.mode, w2.title] }));
}
// P10 a preset moves on to saving: right-click the song (the card keeps clear of its menu), Save song, then Save lyrics;
// each saves its file and moves on
{
  await clickAt('#lyricPresets .vp-pre-tile:not(.on)');
  const ss = await stepIs('Save the song'); await settle();
  await clickAt('#songs .song.active', { button: 'right' }); await sleep(500); await settle();
  const menu = await rect('#songMenu.open'), c = await rect('#vpWalk .vpw-card');
  await clickAt('#songMenu [data-song-action=save]');
  const sl = await stepIs('Save the lyrics'); await settle();
  await clickAt('#songs .song.active', { button: 'right' }); await sleep(500);
  await clickAt('#songMenu [data-song-action=saveLyrics]');
  const sp = await stepIs('Save the playlist'), dl = JSON.parse(await ev('JSON.stringify(__dl)'));
  rec('P10', 'A preset moves on to "Save the song": the song\'s right-click menu opens clear of the card; Save song saves the .vpsong and moves on; Save lyrics saves the .vplyrics and moves on to "Save the playlist"',
    !!ss && apart(menu, c) && !!sl && !!sp && dl[0] === TITLE + '.vpsong' && dl[1] === TITLE + '.vplyrics', J({ ss: !!ss, menu, c, sl: !!sl, sp: !!sp, dl }));
}
// P11 saving the playlist: the books icon opens the manager (the card now says to right-click the playlist); its menu's
// Save Playlist… saves the .vplibrary and shows the end card, with the manager closed
{
  await settle(); await clickAt('.vlib-btn'); await until(() => ev('vpPlaylistManager.isOpen()')); await sleep(600);
  const a = await act();
  await clickAt('#vpPM .vppm-tile.cur', { button: 'right' }); await sleep(400);
  const p = await vpItem('Save Playlist'); if (p) await m.click(p[0], p[1]);
  const end = await stepIs('You ran a whole song!', 6000), dl = JSON.parse(await ev('JSON.stringify(__dl)')), pm = await ev('vpPlaylistManager.isOpen()');
  rec('P11', 'Save the playlist: the books icon opens the manager (the card then says to right-click the playlist); Save Playlist… saves the .vplibrary and the end card shows, the manager closed',
    /Right-click your playlist/.test(a) && !!p && !!end && dl.length === 3 && /^Walkthrough Test.*\.vplibrary$/.test(dl[2]) && !pm, J({ a, p: !!p, end: !!end, dl, pm }));
}
// P12 the end card offers the Full Walkthrough: Basic is saved as done and Full starts
{
  await card('full'); await sleep(900);
  const w = await W(), h3 = await ev(`document.querySelector('#vpWalk .vpw-card h3')?.textContent`);
  rec('P12', 'The end card\'s "Full Walkthrough ›" saves Basic as done and starts the Full Walkthrough', w.basic === 'done' && w.running === 'full' && w.step === 0 && h3 === 'Full Walkthrough', J({ w, h3 }));
}
// P13 Full: chapters (1 / 9), Skip chapter jumps to the next one, Back returns to the end of the chapter before
{
  await card('next'); await stepIs('The Playlist Manager');
  const n1 = await ev(`document.querySelector('#vpWalk .vpw-n')?.textContent`), k1 = await ev(`document.querySelector('#vpWalk .vpw-k')?.textContent`);
  await card('chapter');
  const e = await stepIs('The song library'), n2 = await ev(`document.querySelector('#vpWalk .vpw-n')?.textContent`);
  await card('back');
  const p = await stepIs('Import and save');
  rec('P13', 'Full Walkthrough: chapters (Playlists 1 / 9); Skip chapter jumps to the next chapter (Songs 2 / 9); Back returns to the last step of the chapter before',
    n1 === '1 / 9' && /Playlists/.test(k1) && !!e && n2 === '2 / 9' && !!p, J({ n1, k1, e: !!e, n2, p: !!p }));
}
// P14 the card's × stops it: saved as skipped (Basic stays done), nothing left over, the app takes clicks again
{
  await sleep(300); await settle(); await clickAt('#vpWalk .vpw-x'); await sleep(700);
  const w = await W(), left = await ev(`!!document.getElementById('vpWalk')||document.documentElement.classList.contains('vpw-on')`), menu = await ev('!!vpmTop');
  const b = await at('.vlib-btn'), books = await hit(b[0], b[1], '.vlib-btn');
  rec('P14', 'The card\'s × stops the walkthrough: Full saved as skipped, Basic stays done, no overlay or open menu left, the app takes clicks again',
    w.full === 'skipped' && w.basic === 'done' && !w.running && !left && !menu && books === 'target', J({ w, left, menu, books }));
}
await closeWins(isOut);
// P15 Basic starts by itself at each start of the app until it is finished (a start is stood in for by a reload with the
// run's sessionStorage mark cleared): with nothing saved and after a skip it starts; once done, or with "Don't show this
// when vPresenter opens" ticked, it does not; a plain reload in the same run never starts it
{
  const startWith = async (val, fresh = true) => { logs.push(...m.logs);
    await ev(`localStorage.setItem('vp-walk-2.0',${J(J(val))});${fresh ? "sessionStorage.removeItem('vp-walk-shown');" : ''}setTimeout(()=>location.reload(),50);1`); m.close(); await sleep(4500);
    m = await connect(isMain); const w = await until(async () => { const w = await W(); return w.running ? w : null; }, 2500) || await W(); return w; };
  const none = await startWith({}), skipped = await startWith({ basic: 'skipped' }), reload = await startWith({ basic: 'skipped' }, false);
  const done = await startWith({ basic: 'done' }), off = await startWith({ basic: 'skipped', start: false });
  await ev(`vpWalkthrough.stop();localStorage.setItem('vp-walk-2.0',JSON.stringify({basic:'test',full:'test',start:false}));1`);
  rec('P15', 'Basic starts by itself at a start with nothing saved and after a skip (on its welcome card), but not once it is done or with "Don\'t show this when vPresenter opens" ticked, and never on a plain reload',
    none.running === 'basic' && none.step === 0 && skipped.running === 'basic' && !reload.running && !done.running && !off.running,
    J({ none: [none.running, none.step], skipped: skipped.running, reload: reload.running, done: done.running, off: off.running }));
}
logs.push(...m.logs);
fs.rmSync(VDIR, { recursive: true, force: true });
const errs = logs.filter(l => !/Electron Security Warning/.test(l));
rec('P16', 'No errors in the control window', !errs.length, errs.join(' | ').slice(0, 300));
saveResults('resP.json'); m.close(); process.exit(0);

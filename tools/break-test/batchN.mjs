// Batch N: the Playlist Manager, vPresenter's start screen (2.0). Like batch O this batch runs its OWN vPresenter (own
// throw-away profile, DevTools port, overlay port and Wireless Control port, on the second screen) so it can test real
// starts: a fresh profile, a reload, a renderer crash and closing and opening the app again. Songs come from the bundled
// library; playlist names are plain service names.
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { connect, isMain, sleep, rec, saveResults, DIR, REPO } from './bt.mjs';

const CDP = 9337, OPORT = 7393, PROFILE = path.join(DIR, '.profile-start');
const exe = path.join(REPO, 'node_modules', 'electron', 'dist', 'electron.exe');
let app = null;
const setup = m => m.ev(fs.readFileSync(DIR + '/setup.js', 'utf8'));
async function launch() {
  app = spawn(exe, ['-r', path.join(DIR, 'second-screen.cjs'), REPO, '--vp-test-screens', `--remote-debugging-port=${CDP}`, `--user-data-dir=${PROFILE}`, `--vp-overlay-port=${OPORT}`,
    `--vp-text-dir=${path.join(PROFILE, 'text')}`, `--vp-desktop-dir=${path.join(PROFILE, 'fm-desktop')}`, `--vp-project-dir=${path.join(PROFILE, 'fm-project')}`, `--vp-drives-dir=${path.join(PROFILE, 'fm-drives')}`,
    '--vp-control-host=127.0.0.1', '--vp-control-port=7386', `--vp-update-cache=${path.join(PROFILE, 'updater-test')}`, '--vp-broadcast-test', '--vp-broadcast-port=7483'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${CDP}/json`); break; } catch { await sleep(500); } }
  await sleep(2500);
  const m = await connect(isMain, CDP);
  await setup(m);
  return m;
}
function quit() { if (!app) return; try { execFileSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} app = null; }
// keys the shared helper does not know
const VK = { ArrowRight: [39, 'ArrowRight'], ArrowLeft: [37, 'ArrowLeft'], ArrowDown: [40, 'ArrowDown'], ArrowUp: [38, 'ArrowUp'], Home: [36, 'Home'], End: [35, 'End'], F2: [113, 'F2'], Delete: [46, 'Delete'], Enter: [13, 'Enter'], Escape: [27, 'Escape'] };
// Enter carries its "\r" so it also submits a form, as a real key does
const press = async (m, k, mods = 0) => { const [vk, code] = VK[k]; await m.call('Input.dispatchKeyEvent', { type: k === 'Enter' ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers: mods, ...(k === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}) }); await m.call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers: mods }); };
const typeText = (m, t) => m.call('Input.insertText', { text: t });
const ST = `JSON.stringify((()=>{let s=vpPlaylistManager.state(),g=document.getElementById('vpGuide');return {...s,pmOn:document.documentElement.classList.contains('vp-pm-on'),
  guideOn:document.documentElement.classList.contains('vp-guide-on'),guideShown:!!g&&getComputedStyle(g).display!=='none',guideEl:!!g,layout:S.vjLayout,walk:vpWalkthrough.state().running,cur:S.playlistId,curName:(S.playlists.find(p=>p.id===S.playlistId)||{}).name,
  names:s.shown.map(id=>(S.playlists.find(p=>p.id===id)||{}).name),songs:S.songs.map(x=>x.name),live:S.live,inert:!!document.querySelector('.app>main.main[inert]'),focus:document.activeElement?.closest?.('[data-id]')?.dataset.id||document.activeElement?.className||''}})())`;
const st = async m => JSON.parse(await m.ev(ST));
const nameOf = (s, id) => s.names[s.shown.indexOf(id)];

fs.rmSync(PROFILE, { recursive: true, force: true });
for (const d of ['Local Disk (C)']) fs.mkdirSync(path.join(PROFILE, 'fm-drives', d), { recursive: true });
let m = await launch();
const logs = [];
const keepLogs = () => logs.push(...m.logs);

// N1 a fresh start: the Playlist Manager is the first thing shown, a fixed window in the middle over the dimmed app, and the
// Basic Walkthrough starts on top of it (its welcome card, with an unticked "Don't show this when vPresenter opens"); 1.3's starting
// guide is gone (the walkthrough replaces it)
{
  await sleep(800);
  const s = await st(m);
  const w = JSON.parse(await m.ev('JSON.stringify(vpWalkthrough.state())'));
  const welcome = await m.ev(`document.querySelector('#vpWalk .vpw-card h3')?.textContent||''`);
  const box = await m.ev(`(()=>{let i=document.querySelector('#vpWalk .vpw-start input[data-start]');return !!i&&!i.checked})()`);
  // 2.0: a new library is empty: nothing listed, its message, OPEN off, no name next to PLAYLIST
  const empty = JSON.parse(await m.ev(`JSON.stringify({n:vpLibrary.list().length,none:document.querySelector('#vpPM .vppm-none')?.textContent||'',noneShown:!document.querySelector('#vpPM .vppm-none')?.hidden,open:!!document.querySelector('#vpPM [data-a=open]')?.disabled,side:document.querySelector('.vlib-name')?.textContent,count:document.querySelector('#vpPM .vppm-count')?.textContent})`));
  // Skip walkthrough, with a real click on the card (its message, where to find it again, is not part of the manager check)
  await m.clickSel('#vpWalk .vpw-card .vpw-foot [data-a=skip]'); await sleep(600);
  const w2 = JSON.parse(await m.ev('JSON.stringify(vpWalkthrough.state())')), gone = await m.ev(`!document.getElementById('vpWalk')&&!document.documentElement.classList.contains('vpw-on')`);
  const g = JSON.parse(await m.ev(`JSON.stringify((()=>{let w=document.querySelector('.vppm-win').getBoundingClientRect(),b=document.getElementById('vpPM').getBoundingClientRect(),hd=document.querySelector('.app-header').getBoundingClientRect().bottom,through=new Set();
    for(let x=4;x<innerWidth;x+=30)for(let y=hd+4;y<innerHeight;y+=30){if(x>w.left&&x<w.right&&y>w.top&&y<w.bottom)continue;let el=document.elementFromPoint(x,y);if(el&&el.id!=='vpPM'&&!el.closest('.toast'))through.add(el.id||el.className||el.tagName)}
    let hit=document.elementFromPoint(innerWidth-20,Math.round(hd/2));
    return {l:Math.round(w.left-b.left),r:Math.round(b.right-w.right),t:Math.round(w.top-b.top),bo:Math.round(b.bottom-w.bottom),w:Math.round(w.width),h:Math.round(w.height),top:Math.round(b.top),hd:Math.round(hd),through:[...through],titleBar:!!hit&&!!hit.closest('.app-header'),
      buttons:[...document.querySelectorAll('#vpPM .vppm-foot button.action')].map(x=>x.textContent.trim()),resize:getComputedStyle(document.querySelector('.vppm-win')).resize}})())`));
  const ok = s.open && s.pmOn && s.inert && Math.abs(g.l - g.r) <= 2 && Math.abs(g.t - g.bo) <= 2 && g.top === g.hd && !g.through.length && g.titleBar && g.resize === 'none' &&
    JSON.stringify(g.buttons) === JSON.stringify(['IMPORT…', 'NEW PLAYLIST', 'OPEN']) && !s.guideOn && !s.guideEl && box && empty.n === 0 && !s.shown.length && empty.noneShown && /^No playlists yet/.test(empty.none) && empty.open && empty.side === '' && empty.count === '0 playlists' &&
    w.running === 'basic' && w.step === 0 && welcome === 'Welcome to vPresenter' && w2.basic === 'skipped' && !w2.running && gone;
  rec('N1', 'First start: the Playlist Manager is shown first, a fixed window in the middle over the dimmed (inert) app, under the title bar; only IMPORT / NEW PLAYLIST / OPEN; the library is empty ("No playlists yet", 0 playlists, OPEN off, no name next to PLAYLIST); the Basic Walkthrough starts on top of it (welcome card, "Don\'t show this when vPresenter opens" unticked) and Skip walkthrough ends it (saved as skipped); the old 1.3 starting guide is gone', ok, JSON.stringify({ s, g, w: { running: w.running, step: w.step, welcome }, box, empty, w2: { basic: w2.basic, running: w2.running }, gone }));
}
// N2 closing it (Esc) goes back to the open playlist; neither the walkthrough nor the old starting guide comes up afterwards
{
  await press(m, 'Escape'); await sleep(700);
  const s = await st(m);
  const w = JSON.parse(await m.ev('JSON.stringify(vpWalkthrough.state())')), root = await m.ev(`!!document.getElementById('vpWalk')`);
  rec('N2', 'Esc closes the manager (back to the open playlist, the app no longer inert); no walkthrough and no starting guide come up afterwards', !s.open && !s.pmOn && !s.inert && !s.guideShown && !w.running && !root, JSON.stringify({ s, w: w.running, root }));
}
// three playlists with songs from the library: N Sunday Service (open), N Midweek Service, N Thanksgiving Service
const titles = JSON.parse(await m.ev(`JSON.stringify(libraryEntries.filter(e=>e.lines.length>8&&!/LAHAT NG BAGAY|DOXOLOGIA/i.test(e.title)).slice(20,23).map(e=>e.title))`));
const ids = JSON.parse(await m.ev(`(async()=>{let a=S.playlistId;vlibRename(a,'N Sunday Service');__bt.load(['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA']);
  let b=await vlibAdd('N Midweek Service',true);__bt.load(${JSON.stringify(titles.slice(0, 2))});
  let c=await vlibAdd('N Thanksgiving Service',true);__bt.load(${JSON.stringify(titles.slice(2))});
  await vlibSwitch(a);return JSON.stringify({a,b,c})})()`));
// N3 Shift+P opens it again; the app's keys do nothing while it is open; Shift+P closes it
{
  await m.ev(`document.activeElement?.blur?.();1`);
  await m.key('p', 8); await sleep(500);
  const s0 = await st(m);
  const live0 = s0.live, vis0 = await m.ev('lyricsVisible');
  await press(m, 'ArrowDown'); await m.key('x'); await m.key('1'); await sleep(300);
  const s1 = await st(m), vis1 = await m.ev('lyricsVisible');
  await m.key('p', 8); await sleep(400);
  const s2 = await st(m);
  rec('N3', 'Shift+P opens the manager (File > Playlist Manager); the lyric and loop keys (ArrowDown, X, 1) do nothing behind it; Shift+P closes it again', s0.open && s1.open && s1.live === live0 && vis1 === vis0 && s1.cur === ids.a && !s2.open, JSON.stringify({ s0, s1, vis0, vis1, open2: s2.open }));
}
// N4 every playlist, the open one first (Last Opened), with its songs and loops and the CURRENT mark
await m.ev(`vpPlaylistManager.open();1`); await sleep(500);
{
  const s = await st(m);
  const tiles = JSON.parse(await m.ev(`JSON.stringify([...document.querySelectorAll('#vpPM .vppm-tile')].map(t=>({name:t.querySelector('.vppm-name').textContent,meta:t.querySelector('.vppm-meta').textContent,cur:!!t.querySelector('.vppm-badge'),line:t.querySelector('.vppm-line').textContent,when:t.querySelector('.vppm-when')?.textContent||''})))`));
  const t0 = tiles[0];
  const ok = tiles.length === 3 && t0.name === 'N Sunday Service' && t0.cur && t0.meta === '2 songs · 0 loops · 16:9' && t0.line === 'LAHAT NG BAGAY' && tiles.filter(t => t.cur).length === 1 &&
    tiles.some(t => t.name === 'N Midweek Service' && t.meta.startsWith('2 songs')) && tiles.some(t => t.name === 'N Thanksgiving Service' && t.meta.startsWith('1 song ')) && tiles.every(t => /^Opened Today/.test(t.when));
  rec('N4', 'Every playlist as a tile: its first song\'s first line, songs, loops and aspect ratio, "Opened Today"; the open one first and marked CURRENT', ok, JSON.stringify(tiles));
}
// N5 search finds a playlist by one of its songs; Esc clears the search
{
  const want = titles[2];
  await m.ev(`(()=>{let i=document.querySelector('.vppm-search input');i.focus();return 1})()`);
  await typeText(m, want); await sleep(300);
  const s = await st(m);
  const hit = await m.ev(`document.querySelector('#vpPM .vppm-hit')?.textContent||''`);
  await press(m, 'Escape'); await sleep(200);
  const s2 = await st(m);
  rec('N5', 'Search by song title shows only the playlist that has it (with the song named on its tile); Esc clears the search', s.shown.length === 1 && s.shown[0] === ids.c && hit === want && s2.shown.length === 3 && s2.query === '', JSON.stringify({ s, hit, after: s2.shown.length }));
}
// N6 the pointer across a tile's picture goes through its songs
{
  const r = JSON.parse(await m.ev(`JSON.stringify((()=>{let t=document.querySelector('#vpPM .vppm-tile[data-id="${ids.a}"] .vppm-cover').getBoundingClientRect();return [t.left,t.top,t.width,t.height]})())`));
  const at = async f => { await m.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r[0] + r[2] * f, y: r[1] + r[3] / 2 }); await sleep(120); return m.ev(`(()=>{let c=document.querySelector('#vpPM .vppm-tile[data-id="${ids.a}"] .vppm-cover');return c.querySelector('.vppm-cap').textContent+' | '+c.querySelector('.vppm-line').textContent+' | '+c.classList.contains('scrub')})()`); };
  const left = await at(0.2), right = await at(0.8);
  await m.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 300 }); await sleep(150);
  const back = await m.ev(`document.querySelector('#vpPM .vppm-tile[data-id="${ids.a}"] .vppm-cover .vppm-line').textContent`);
  rec('N6', 'Moving the pointer across a playlist\'s picture goes through its songs (1 / 2, then 2 / 2), and back to the first when it leaves', left.startsWith('1 / 2') && left.includes('LAHAT NG BAGAY | true') && right.startsWith('2 / 2') && right.includes('HIMNO #000 - DOXOLOGIA | true') && back === 'LAHAT NG BAGAY', JSON.stringify({ left, right, back }));
}
// N7 arrows move the selection, Enter opens that playlist and closes the manager
{
  await m.ev(`document.querySelector('#vpPM .vppm-tile.sel')?.focus();1`);
  const s0 = await st(m);
  await press(m, 'ArrowRight'); await sleep(150);
  const s1 = await st(m);
  await press(m, 'Enter'); await sleep(900);
  const s2 = await st(m);
  rec('N7', 'Arrow keys move the selection; Enter opens the selected playlist (its songs in the app) and closes the manager', s1.sel === s0.shown[s0.shown.indexOf(s0.sel) + 1] && !s2.open && s2.cur === s1.sel && s2.songs.length > 0, JSON.stringify({ sel: s1.sel, s2 }));
}
// N8 double-click opens a playlist; clicks around the window do nothing
{
  await m.ev(`vpPlaylistManager.open();1`); await sleep(500);
  await m.click(12, 300); await sleep(200);
  const still = (await st(m)).open;
  await m.clickSel(`#vpPM .vppm-tile[data-id="${ids.a}"] .vppm-name`, { count: 2 }); await sleep(900);
  const s = await st(m);
  rec('N8', 'A click on the dimmed app around the window does nothing; double-clicking a playlist opens it', still && !s.open && s.cur === ids.a && s.songs[0] === 'LAHAT NG BAGAY', JSON.stringify({ still, s }));
}
// N9 the right-click menu holds Open, Rename, Duplicate, Save and Delete; F2 renames in place
{
  await m.ev(`vpPlaylistManager.open();1`); await sleep(500);
  await m.clickSel(`#vpPM .vppm-tile[data-id="${ids.b}"] .vppm-cover`, { button: 'right' }); await sleep(250);
  const items = JSON.parse(await m.ev(`JSON.stringify([...document.querySelectorAll('#vpMenu button')].map(b=>b.firstChild.textContent+(b.disabled?' (off)':'')))`));
  await press(m, 'Escape'); await sleep(150);
  const menuGone = await m.ev(`!document.getElementById('vpMenu')&&vpPlaylistManager.isOpen()`);
  await m.ev(`document.querySelector('#vpPM .vppm-tile[data-id="${ids.b}"]').focus();1`);
  await press(m, 'F2'); await sleep(200);
  await m.ev(`(()=>{let i=document.querySelector('#vpPM .vlib-input');i.select();return 1})()`);
  await typeText(m, 'N Wednesday Service'); await press(m, 'Enter'); await sleep(400);
  const s = await st(m);
  const rname = await m.ev(`vlibGet('${ids.b}').then(r=>r&&r.name)`);
  rec('N9', 'Right-click a playlist: Open, Rename, Duplicate, Save Playlist…, Delete Playlist… (Esc closes only the menu); F2 renames it in place (the stored playlist too)',
    JSON.stringify(items) === JSON.stringify(['Open', 'Rename', 'Duplicate', 'Save Playlist…', 'Delete Playlist…']) && menuGone && nameOf(s, ids.b) === 'N Wednesday Service' && rname === 'N Wednesday Service' && s.open, JSON.stringify({ items, menuGone, names: s.names, rname }));
}
// N10 Duplicate (from the menu) copies the songs under a new name; Delete asks first (Cancel keeps it, DELETE removes it)
{
  await m.clickSel(`#vpPM .vppm-tile[data-id="${ids.b}"] .vppm-cover`, { button: 'right' }); await sleep(200);
  await m.ev(`[...document.querySelectorAll('#vpMenu button')].find(b=>b.firstChild.textContent==='Duplicate').click();1`); await sleep(700);
  const s = await st(m);
  const copy = JSON.parse(await m.ev(`(async()=>{let p=S.playlists.find(x=>x.name==='N Wednesday Service (copy)');if(!p)return 'null';let r=await vlibGet(p.id),o=await vlibGet('${ids.b}');return JSON.stringify({id:p.id,songs:r.songs.map(x=>x.name),orig:o.songs.map(x=>x.name),sel:vpPlaylistManager.state().sel})})()`));
  await m.ev(`document.querySelector('#vpPM .vppm-tile.sel').focus();1`);
  await press(m, 'Delete'); await sleep(300);
  const ask1 = await m.ev(`document.getElementById('vpmConfirm')?.classList.contains('open')&&document.querySelector('#vpmConfirm .vpm-q').textContent`);
  await m.clickSel('#vpmConfirm [data-no]'); await sleep(300);
  const kept = await m.ev(`S.playlists.some(p=>p.id==='${copy.id}')`);
  await m.ev(`document.querySelector('#vpPM .vppm-tile.sel').focus();1`);
  await press(m, 'Delete'); await sleep(300);
  await m.clickSel('#vpmConfirm [data-yes]'); await sleep(700);
  const s2 = await st(m);
  const gone = await m.ev(`!S.playlists.some(p=>p.id==='${copy.id}')&&vlibGet('${copy.id}').then(r=>!r)`);
  rec('N10', 'Duplicate makes "… (copy)" with the same songs (selected); Delete asks first (Cancel keeps it, DELETE removes it and its stored songs); the manager stays open',
    copy.songs.join() === copy.orig.join() && copy.songs.length === 2 && copy.sel === copy.id && /N Wednesday Service \(copy\)/.test(ask1 || '') && kept && gone && s2.open && s2.shown.length === 3, JSON.stringify({ copy, ask1, kept, gone, shown: s2.names }));
}
// N11 NEW PLAYLIST: Ctrl+N asks for the name (Playlist N), Enter makes it and opens it
{
  await m.ev(`document.querySelector('#vpPM .vppm-tile.sel').focus();1`);
  await m.key('n', 2); await sleep(300);
  const ask = await m.ev(`(()=>{let a=document.querySelector('#vpPM .vppm-ask');return a.classList.contains('open')+' '+a.querySelector('input').value+' '+(document.activeElement===a.querySelector('input'))})()`);
  await m.ev(`document.querySelector('#vpPM .vppm-ask input').select();1`);
  await typeText(m, 'N Youth Fellowship'); await press(m, 'Enter'); await sleep(900);
  const s = await st(m);
  rec('N11', 'NEW PLAYLIST (Ctrl+N) asks for a name first ("Playlist 4", selected); Enter makes it, opens it (no songs yet) and closes the manager', /^true Playlist \d+ true$/.test(ask) && !s.open && s.curName === 'N Youth Fellowship' && s.songs.length === 0, JSON.stringify({ ask, s }));
}
// N12 list view, sorting, thumbnail size; remembered
{
  await m.ev(`vpPlaylistManager.open();1`); await sleep(500);
  await m.clickSel('#vpPM .vppm-views [data-view="list"]'); await sleep(250);
  const rows = JSON.parse(await m.ev(`JSON.stringify({head:[...document.querySelectorAll('#vpPM .vppm-head>*')].map(x=>x.textContent),rows:[...document.querySelectorAll('#vpPM .vppm-row')].map(r=>[...r.children].slice(1).map(c=>c.textContent))})`));
  await m.clickSel('#vpPM .vppm-head [data-sort="name"]'); await sleep(250);
  const byName = (await st(m)).names;
  await m.clickSel('#vpPM .vppm-views [data-view="grid"]'); await sleep(250);
  const r = JSON.parse(await m.ev(`JSON.stringify((()=>{let t=document.querySelector('#vpPM .vppm-grid').getBoundingClientRect();return [t.left+t.width/2,t.top+t.height-40]})())`));
  const w0 = await m.ev(`document.querySelector('#vpPM .vppm-tile').getBoundingClientRect().width`);
  await m.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: r[0], y: r[1], deltaX: 0, deltaY: -120, modifiers: 2 }); await sleep(250);
  const w1 = await m.ev(`document.querySelector('#vpPM .vppm-tile').getBoundingClientRect().width`);
  const saved = JSON.parse(await m.ev(`localStorage.getItem('vp-pm-2.0')`));
  const sorted = [...byName].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  rec('N12', 'LIST shows Name, Songs, Loops, Aspect, Last Opened, Modified (today\'s dates); its headers sort (Name); Ctrl + wheel makes the thumbnails bigger; all remembered',
    rows.head.join('|') === '|Name|Songs|Loops|Aspect|Last Opened|Modified' && rows.rows.length === 4 && rows.rows.some(x => x[0].startsWith('N Sunday Service') && x[1] === '2' && x[3] === '16:9' && /^Today/.test(x[4])) && rows.rows.every(x => /^Today/.test(x[4]) && /^Today/.test(x[5])) && JSON.stringify(byName) === JSON.stringify(sorted) && w1 > w0 + 40 && saved.sort === 'name' && saved.view === 'grid' && saved.size === 'l',
    JSON.stringify({ rows, byName, w0, w1, saved }));
}
// N13 a .vplibrary dropped on the manager goes into the library (selected); dialogs and messages show above the manager
{
  const res = JSON.parse(await m.ev(`(async()=>{let h={format:'VPresenterLibrary',version:1,app:VP_VERSION,playlist:{name:'N Prayer Meeting',res:{preset:'square'},stretch:true},songs:[{song:{name:'LAHAT NG BAGAY',lines:standardSongLines('LAHAT NG BAGAY',libraryEntries.find(e=>e.title==='LAHAT NG BAGAY').lines.join('\\n'))},settings:defaultSongSettings()}],media:[]},
    hb=new TextEncoder().encode(JSON.stringify(h)),pre=new Uint8Array(12);pre.set(new TextEncoder().encode('VPLIB001'));new DataView(pre.buffer).setUint32(8,hb.byteLength,true);
    let f=new File([pre,hb],'N Prayer Meeting.vplibrary'),dt=new DataTransfer();dt.items.add(f);let g=document.querySelector('#vpPM .vppm-grid');
    g.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));g.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
    await new Promise(r=>setTimeout(r,900));let s=vpPlaylistManager.state(),p=S.playlists.find(x=>x.id===s.sel);
    let mo=document.getElementById('vpmAbout');return JSON.stringify({sel:p&&p.name,n:p&&p.n,open:s.open,ar:document.querySelector('#vpPM .vppm-tile[data-id="'+s.sel+'"] .vppm-ar')?.textContent,res:p&&p.res&&p.res.preset,st:p&&p.stretch,cur:S.resolution.preset})})()`));
  await m.ev(`vpmAbout();1`); await sleep(300);
  const about = await m.ev(`(()=>{let d=document.querySelector('#vpmAbout .modal');if(!d)return 'none';let r=d.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!e&&!!e.closest('#vpmAbout')})()`);
  await m.ev(`document.getElementById('vpmAbout')?.classList.remove('open');1`);
  // the message box lets clicks through (pointer-events: none), so it is made hittable for the check only
  const toast = await m.ev(`(async()=>{msg('N toast check');await new Promise(r=>setTimeout(r,80));let el=document.getElementById('toast'),pe=el.style.pointerEvents;el.style.setProperty('pointer-events','auto','important');let t=el.getBoundingClientRect(),e=document.elementFromPoint(t.left+t.width/2,t.top+t.height/2);el.style.pointerEvents=pe;return !!e&&!!e.closest('#toast')})()`);
  rec('N13', 'A .vplibrary dropped on the manager is added to the library and selected, with the aspect ratio it was saved with (the open playlist keeps its own); Help > About and messages show above the manager', res.sel === 'N Prayer Meeting' && res.n === 1 && res.open && res.ar === '1:1' && res.res === 'square' && res.st === true && res.cur === 'auto' && about === true && toast === true, JSON.stringify({ res, about, toast }));
}
// N14 the books icon next to PLAYLIST opens the manager (right-click: the short list); File > New Playlist asks in the manager
{
  await m.ev(`vpPlaylistManager.close();1`); await sleep(300);
  await m.clickSel('.vlib-btn'); await sleep(400);
  const a = await st(m);
  await press(m, 'Escape'); await sleep(300);
  await m.clickSel('.vlib-btn', { button: 'right' }); await sleep(300);
  const quick = await m.ev(`!!document.querySelector('.vlib-pop.open')&&!vpPlaylistManager.isOpen()`);
  await m.ev(`vpLibrary.close();1`); await sleep(150);
  const pt = async js => JSON.parse(await m.ev(`JSON.stringify((()=>{let r=(${js}).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})())`));
  const [fx, fy] = await pt(`[...document.querySelectorAll('.vpm-title')].find(b=>b.textContent==='File')`); await m.click(fx, fy); await sleep(250);
  const [nx, ny] = await pt(`[...document.querySelectorAll('.vpm-layer .vpm-panel.open .vpm-item')].find(b=>b.querySelector('.vpm-label').textContent.startsWith('New Playlist'))`); await m.click(nx, ny); await sleep(400);
  const ask = await m.ev(`vpPlaylistManager.isOpen()+' '+document.querySelector('#vpPM .vppm-ask').classList.contains('open')+' '+(document.activeElement===document.querySelector('#vpPM .vppm-ask input'))+' '+document.querySelector('#vpPM .vppm-ratio').value`);
  await press(m, 'Escape'); await sleep(200); await press(m, 'Escape'); await sleep(300);
  const after = await st(m);
  rec('N14', 'A click on the books icon next to PLAYLIST opens the Playlist Manager, a right-click the short library list; File > New Playlist opens the manager\'s NEW PLAYLIST box (on the open playlist\'s aspect ratio)',
    a.open && quick === true && ask === 'true true true auto' && !after.open, JSON.stringify({ open: a.open, quick, ask, after: after.open }));
}
// N15 each playlist keeps its own aspect ratio: Square LED (stretched) in one, the others untouched; NEW PLAYLIST asks for one
{
  const ar = id => `document.querySelector('#vpPM .vppm-tile[data-id="${id}"] .vppm-ar')?.textContent`;
  const shape = `S.resolution.preset+'/'+S.outStretch+'/'+(getComputedStyle(document.getElementById('outputScreen')).getPropertyValue('--res-ar').trim()||'-')`;
  await m.ev(`vlibSwitch('${ids.a}')`); await sleep(500);
  // the way Output Settings sets it
  await m.ev(`S.resolution={preset:'square',w:1080,h:1080};S.outStretch=true;outputSettingsChanged();1`); await sleep(300);
  const inA = await m.ev(shape);
  await m.ev(`vlibSwitch('${ids.c}')`); await sleep(500);
  const inC = await m.ev(shape);
  await m.ev(`vlibSwitch('${ids.a}')`); await sleep(500);
  const backA = await m.ev(shape);
  await m.ev(`vpPlaylistManager.open();1`); await sleep(500);
  const tiles = await m.ev(`${ar(ids.a)}+' '+${ar(ids.c)}`);
  await m.ev(`vpPlaylistManager.newPlaylist();1`); await sleep(300);
  await m.ev(`(()=>{let s=document.querySelector('#vpPM .vppm-ratio');s.value='port';s.dispatchEvent(new Event('change',{bubbles:true}));let i=document.querySelector('#vpPM .vppm-ask input');i.focus();i.select();return 1})()`);
  await typeText(m, 'N Vertical Screen'); await press(m, 'Enter'); await sleep(900);
  const made = JSON.parse(await m.ev(`JSON.stringify({name:(S.playlists.find(p=>p.id===S.playlistId)||{}).name,shape:${shape},a:(S.playlists.find(p=>p.id==='${ids.a}')||{}).res?.preset,c:(S.playlists.find(p=>p.id==='${ids.c}')||{}).res?.preset,open:vpPlaylistManager.isOpen()})`));
  const dup = await m.ev(`vlibDuplicate('${ids.a}').then(id=>{let p=S.playlists.find(x=>x.id===id);return p.res.preset+'/'+p.stretch})`);
  rec('N15', 'Each playlist keeps its own aspect ratio: Square LED (stretched) set in one stays there, another opens on its own 16:9 and back again on 1:1; the tiles show 1:1 / 16:9; NEW PLAYLIST with Portrait opens on 9:16 and leaves the others alone; Duplicate keeps the ratio',
    inA === 'square/true/1080/1080' && inC === 'auto/false/-' && backA === inA && tiles === '1:1 16:9' && made.name === 'N Vertical Screen' && made.shape.startsWith('port/') && made.shape.endsWith('/1080/1920') && made.a === 'square' && made.c === 'auto' && !made.open && dup === 'square/true',
    JSON.stringify({ inA, inC, backA, tiles, made, dup }));
}
// N16 the file manager's PROJECT side is the open playlist's own folder, named after it in the tab
{
  const PROJ = path.join(PROFILE, 'fm-project');
  const fm = async () => JSON.parse(await m.ev(`JSON.stringify({tab:document.querySelector('#vpFiles .vpf-tabs [data-root=project]')?.textContent,base:vpFiles.pane('project').base,dir:vpFiles.pane('project').dir,root:vpFiles.roots().project,items:vpFiles.pane('project').items.map(x=>x.name)})`));
  // only the side that is showing is watched, as in the app: show PROJECT
  await m.ev(`document.querySelector('#vpFiles .vpf-tabs [data-root=project]').click();1`); await sleep(500);
  const vid = await m.ev(`S.playlistId`), v0 = await fm();
  const line = await m.ev(`libraryEntries.find(e=>e.title==='LAHAT NG BAGAY').lines.slice(0,2).join('\\n')`);
  fs.writeFileSync(path.join(v0.base, 'N Order of Service.txt'), line);
  await sleep(900);
  const v1 = await fm();
  await m.ev(`vlibSwitch('${ids.a}')`); await sleep(900);
  const a1 = await fm();
  await m.ev(`vlibSwitch('${vid}')`); await sleep(900);
  const v2 = await fm();
  rec('N16', 'The file manager\'s PROJECT tab carries the open playlist\'s name and shows its own folder (Project\\<playlist name>, made when it opens): a file put in one playlist\'s folder is not in another\'s, and is there again on going back',
    v0.tab === 'N Vertical Screen' && path.normalize(v0.base) === path.join(PROJ, 'N Vertical Screen') && v0.root === v0.base && v1.items.includes('N Order of Service.txt') &&
    a1.tab === 'N Sunday Service' && path.normalize(a1.base) === path.join(PROJ, 'N Sunday Service') && !a1.items.includes('N Order of Service.txt') && fs.existsSync(path.join(PROJ, 'N Sunday Service')) &&
    v2.tab === 'N Vertical Screen' && v2.items.includes('N Order of Service.txt'), JSON.stringify({ v0, v1, a1, v2 }));
}
// N17 renaming a playlist renames its folder (files kept); deleting it keeps the folder and says so
{
  const PROJ = path.join(PROFILE, 'fm-project');
  await m.ev(`vlibRename(S.playlistId,'N Vertical LED');1`); await sleep(900);
  const r = JSON.parse(await m.ev(`JSON.stringify({tab:document.querySelector('#vpFiles .vpf-tabs [data-root=project]')?.textContent,base:vpFiles.pane('project').base,items:vpFiles.pane('project').items.map(x=>x.name),dir:S.playlists.find(p=>p.id===S.playlistId).dir})`));
  const onDisk = { old: fs.existsSync(path.join(PROJ, 'N Vertical Screen')), now: fs.existsSync(path.join(PROJ, 'N Vertical LED', 'N Order of Service.txt')) };
  await m.ev(`vlibRemove('${ids.a}');1`); await sleep(400);
  const ask = await m.ev(`document.querySelector('#vpmConfirm .vpm-q')?.textContent||''`);
  await m.clickSel('#vpmConfirm [data-no]'); await sleep(300);
  rec('N17', 'Renaming a playlist renames its folder with it (its files kept, the tab and the side follow); deleting a playlist asks first and says its folder of files stays',
    r.tab === 'N Vertical LED' && path.normalize(r.base) === path.join(PROJ, 'N Vertical LED') && r.items.includes('N Order of Service.txt') && r.dir === 'N Vertical LED' && !onDisk.old && onDisk.now &&
    /Its folder of files \(N Sunday Service\) stays in the Project folder/.test(ask), JSON.stringify({ r, onDisk, ask }));
}
// N18 a reload and a renderer crash (the app reloads itself) do not bring the manager back; only a new start does. The VJ
// layout stays LAYERS through a reload, a crash and a new start (2.0.1: LAYERS stays on in the playlist). Basic was skipped, not finished, so the new
// start brings it back; ticking "Don't show this when vPresenter opens" is saved
{
  await m.ev(`vpPlaylistManager.close();vpLayers.setLayout('layers');1`); await sleep(300);
  const cur = (await st(m)).cur;
  await m.ev(`setTimeout(()=>location.reload(),30);1`); keepLogs(); m.close(); await sleep(3500);
  m = await connect(isMain, CDP); await setup(m);
  const afterReload = await st(m);
  keepLogs(); m.call('Page.crash'); await sleep(9000); m.close();
  m = await connect(isMain, CDP); await setup(m);
  const afterCrash = await st(m);
  await sleep(2500); keepLogs(); m.close(); quit(); await sleep(1500);
  m = await launch();
  await sleep(800);
  const afterStart = await st(m);
  await m.clickSel('#vpWalk .vpw-start input[data-start]'); await sleep(200);
  const optOut = await m.ev(`vpWalkthrough.state().start===false`);
  await m.clickSel('#vpWalk .vpw-card .vpw-foot [data-a=skip]'); await sleep(600);
  const keptFiles = JSON.parse(await m.ev(`JSON.stringify({tab:document.querySelector('#vpFiles .vpf-tabs [data-root=project]')?.textContent,base:vpFiles.pane('project').base})`));
  const keptShape = await m.ev(`S.resolution.preset+'/'+(S.playlists.find(p=>p.id===S.playlistId)||{}).res?.preset+'/'+(S.playlists.find(p=>p.id==='${ids.a}')||{}).res?.preset`);
  rec('N18', 'A reload or a renderer crash (automatic reload) goes straight back to the playlist; closing and opening vPresenter shows the manager again, with the last opened playlist selected and CURRENT (and its own aspect ratio and folder); LAYERS stays through the reload, the crash and a new start (it stays on in the playlist); the new start brings back the skipped Basic Walkthrough and its "Don\'t show" box is saved',
    !afterReload.open && !afterCrash.open && afterCrash.cur === cur && afterReload.layout === 'layers' && afterCrash.layout === 'layers' && afterStart.layout === 'layers' && afterStart.walk === 'basic' && optOut && afterStart.open && afterStart.cur === cur && afterStart.sel === cur && afterStart.focus === cur && !afterStart.guideOn && keptShape === 'port/port/square' && keptFiles.tab === 'N Vertical LED' && path.normalize(keptFiles.base) === path.join(PROFILE, 'fm-project', 'N Vertical LED'), JSON.stringify({ keptShape, keptFiles, afterReload: [afterReload.open, afterReload.layout], afterCrash: [afterCrash.open, afterCrash.cur, afterCrash.layout], optOut, afterStart, cur }));
}
// N19 the layout on a 1920 × 1080 screen: Playlist, Lyrics Settings and Presets side by side on top, the file manager under
// them (half the window, LIST), the preview 40% of the right side and the VJ loops and lyrics 60%; LAYERS keeps the three
// columns (the stage after Presets); on a narrow window the presets go back into Lyrics Settings
{
  const G = `JSON.stringify((()=>{let r=s=>{let e=document.querySelector(s);if(!e)return null;let b=e.getBoundingClientRect();return {l:Math.round(b.left),r:Math.round(b.right),t:Math.round(b.top),h:Math.round(b.height)}};
    return {col:document.documentElement.classList.contains('vpp-col'),inPanel:!!document.querySelector('#vpPresetsPanel #lyricPresets'),inSettings:!!document.querySelector('aside.settings:not(#vpPresetsPanel) #lyricPresets'),
      side:r('aside.sidebar'),set:r('aside.settings:not(#vpPresetsPanel)'),pre:r('#vpPresetsPanel'),main:r('main.main'),stage:r('main.main>section.stage'),lower:r('main.main>section.lower'),files:r('#vpFiles'),
      list:!!document.querySelector('#vpFiles .vpf-pane[data-root=desktop] .vpf-list.rows'),ih:innerHeight}})())`;
  await m.ev(`vpLayers.setLayout('single');1`);
  await m.call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1032, deviceScaleFactor: 1, mobile: false }); await sleep(1000);
  const a = JSON.parse(await m.ev(G));
  await m.ev(`vpLayers.setLayout('layers');1`); await sleep(800);
  const L = JSON.parse(await m.ev(G));
  await m.ev(`vpLayers.setLayout('single');1`);
  await m.call('Emulation.setDeviceMetricsOverride', { width: 1120, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(1000);
  const n = JSON.parse(await m.ev(G));
  await m.call('Emulation.clearDeviceMetricsOverride', {}); await sleep(700);
  const three = x => !!(x.side && x.set && x.pre && x.side.r < x.set.l && x.set.r < x.pre.l && x.pre.t === x.set.t);
  const share = a.stage.h / a.main.h, low = a.lower.h / a.main.h;
  const ok = a.col && a.inPanel && three(a) && a.pre.r < a.main.l && a.files.l === a.side.l && Math.abs(a.files.r - a.pre.r) <= 2 && Math.abs(a.files.h - a.ih / 2) <= 4 && a.list &&
    share > 0.35 && share < 0.42 && low > 0.56 && low < 0.63 && L.col && L.inPanel && three(L) && L.stage.l > L.pre.r && !n.col && n.inSettings && !(n.pre && n.pre.h);
  rec('N19', 'At 1920 × 1080: Playlist, Lyrics Settings and Presets are three columns on top, the file manager under them is half the window high and in LIST, the preview takes 40% of the right side and the VJ loops and lyrics 60%; LAYERS keeps the three columns (its stage after Presets); a narrow window puts the presets back into Lyrics Settings', ok, JSON.stringify({ a, L, n, share: +share.toFixed(3), low: +low.toFixed(3) }));
}
// N20 no script errors
{
  keepLogs();
  const errs = logs.filter(l => /^EXC|^error/.test(l) && !/favicon|net::ERR/.test(l));
  rec('N20', 'No script errors', errs.length === 0, errs.join(' | ').slice(0, 600));
}
m.close(); quit(); await sleep(1000);
fs.rmSync(PROFILE, { recursive: true, force: true });
saveResults('resN.json');
process.exit(0);

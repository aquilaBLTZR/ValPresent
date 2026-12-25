// Batch S (2.0.11): Visuals. The file manager's VISUALS tab (between the playlist and EFFECTS) with its VIDEO EFFECTS:
// Flash and Fade Flash at three speeds, the tiles only dragged (2.0.15), the tab's keys, the effect
// over the stage and Project Output (under the lyric, at the speed of each), the commands and MIDI Hold. 2.0.12: each
// effect as a VJ loop, dropped on a layer slot (the layer set to Screen when it holds nothing else) or added from the menu.
// Song text from the bundled library.
import fs from 'fs';
import { connect, isMain, isOut, isVJ, sleep, rec, saveResults, targets, DIR } from './bt.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
const until = async (fn, ms = 6000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v) return v; await sleep(150); } return v; };
const closeWins = async match => { for (const t of (await targets()).filter(t => t.type === 'page' && match(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); } };
await closeWins(isOut); await closeWins(isVJ);
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
await ev(`vlibAdd('S Visuals',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
await ev(`if(vpLayers&&S.vjLayout==='layers')vpLayers.setLayout('single');if(!lyricsVisible)showLyrics();showLyric(1);document.activeElement?.blur?.();1`); await sleep(500);

// S1 the tab, between the playlist and EFFECTS: VIDEO EFFECTS > FLASH, Flash and Fade Flash, each Fast / Medium / Slow
{ await ev(`if(vpfState.folded){vpfState.folded=false;vpfLayout()}document.querySelector('#vpFiles .vpf-tabs [data-root=visuals]').click();1`); await sleep(600);
  const r = JSON.parse(await ev(`J=JSON.stringify,J({tabs:[...document.querySelectorAll('#vpFiles .vpf-tabs [data-root]')].map(b=>b.dataset.root),on:document.querySelector('#vpFiles .vpf-tabs [data-root=visuals]').classList.contains('on'),
    shown:document.querySelector('.vpf-pane[data-root=visuals]').offsetHeight>100,title:document.querySelector('.vis-pane .vis-title')?.textContent,cat:[...document.querySelectorAll('.vis-pane .vis-cat')].map(c=>c.textContent),
    rows:[...document.querySelectorAll('.vis-fxrow')].map(x=>x.querySelector('.vis-fxname b').textContent+': '+[...x.querySelectorAll('.vis-ftile .vis-name')].map(n=>n.textContent).join('/')),
    pat:[...document.querySelectorAll('.vis-fpat')].every(p=>/linear-gradient/.test(p.style.backgroundImage)),loops:document.querySelectorAll('.vis-tile,.vis-search,.vis-seg').length,shownFiles:vpfShown().length,foot:document.querySelector('.vis-foot').textContent})`));
  rec('S1', 'VISUALS sits between the playlist and EFFECTS and holds VIDEO EFFECTS > FLASH: Flash and Fade Flash, each Fast / Medium / Slow, with their bars on the tiles',
    J(r.tabs) === J(['desktop', 'project', 'visuals', 'effects']) && r.on && r.shown && r.title === 'VIDEO EFFECTS' && J(r.cat) === J(['FLASH']) &&
    J(r.rows) === J(['Flash: Fast/Medium/Slow', 'Fade Flash: Fast/Medium/Slow']) && r.pat && r.loops === 0 && r.shownFiles === 0 && /Drag to a layer slot/.test(r.foot), J(r)); }

// S2 (2.0.15) a tile only drags: a click, a press held or the right-click menu never plays it over the output; the mark still follows its command
{ const pos = JSON.parse(await ev(`J=JSON.stringify,J((r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('.vis-ftile[data-vfx="fade.fast"]').getBoundingClientRect()))`));
  await m.click(pos[0], pos[1]); await sleep(250);
  const click = await ev(`vpVisuals.playing()`), sel = await ev(`document.querySelector('.vis-ftile[data-vfx="fade.fast"]').classList.contains('sel')`);
  await m.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos[0], y: pos[1], button: 'left', clickCount: 1 }); await sleep(800);
  const held = await ev(`vpVisuals.playing()`);
  await m.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos[0], y: pos[1], button: 'left', clickCount: 1 }); await sleep(250);
  const texts = JSON.parse(await ev(`(()=>{let t=document.querySelector('.vis-ftile[data-vfx="fade.fast"]'),r=t.getBoundingClientRect();t.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+9,clientY:r.top+9}));let menu=[...document.querySelectorAll('#vpMenu button')].map(b=>b.textContent);document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));return JSON.stringify({menu,tip:t.title,drag:t.draggable,foot:document.querySelector('.vis-foot').textContent})})()`));
  await ev(`vpkRun?.('vis.fade.fast');1`).catch(() => {}); if (!(await ev(`vpVisuals.playing()`))) await ev(`VPK_BY['vis.fade.fast'].set(true);1`); await sleep(250);
  const cmd = await ev(`vpVisuals.playing()`), mark = await ev(`(t=>t.classList.contains('on')&&getComputedStyle(t.querySelector('.vis-on')).display!=='none'&&/^ON: Fade Flash · Fast/.test(document.querySelector('.vis-foot').textContent))(document.querySelector('.vis-ftile[data-vfx="fade.fast"]'))`), stage = JSON.parse(await ev(`JSON.stringify((e=>e&&{on:e.classList.contains('on'),bg:/linear-gradient/.test(e.style.backgroundImage)})(document.getElementById('vpVis')))`));
  await ev(`vpVisuals.fx();1`); await sleep(150);
  rec('S2', '2.0.15: an effect tile only drags: a click selects it, and neither a click, a press held nor its menu plays it over the output; its command still does, and the tile then shows ON',
    click === null && held === null && sel && texts.drag && !texts.menu.some(t => /Turn on/.test(t)) && !/click|hold/i.test(texts.tip + texts.foot) && cmd === 'fade.fast' && mark && stage.on && stage.bg,
    J({ click, held, sel, texts, cmd, mark, stage })); }

// S3 the tab's keys: arrows move between the tiles, Enter does nothing, Escape stops an effect that plays
{ const k = async key => { await m.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode: { ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27 }[key] }); await m.call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: { ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27 }[key] }); await sleep(150); };
  await ev(`(t=>{t.classList.add('sel');t.focus()})(document.querySelector('.vis-ftile[data-vfx="flash.fast"]'));1`);
  await k('ArrowRight'); const a = await ev(`document.activeElement.dataset.vfx`);
  await k('ArrowDown'); const b = await ev(`document.activeElement.dataset.vfx`);
  const lyr0 = await ev(`S.live`);
  await k('Enter'); const ent = await ev(`vpVisuals.playing()`); await ev(`vpVisuals.fx('fade.medium',true);1`); const on = await ev(`vpVisuals.playing()`);
  await k('Escape'); const off = await ev(`vpVisuals.playing()`); const lyr1 = await ev(`S.live`);
  await ev(`document.activeElement?.blur?.();1`);
  rec('S3', "The tab's keys: the arrows move from Flash Fast to Flash Medium and down to Fade Flash Medium, Enter does not play it (2.0.15), Escape stops one that plays (the lyric does not move)",
    a === 'flash.medium' && b === 'fade.medium' && ent === null && on === 'fade.medium' && off === null && lyr0 === lyr1, J({ a, b, on, off, lyr0, lyr1 })); }

// S4 Project Output: the bars over the VJ picture and under the lyric, at each effect's speed; one at a time; off with the command
let o = null;
try {
  await ev(`openProjectOutput();1`);
  const t = await until(async () => (await targets()).find(t => t.type === 'page' && isOut(t.url)), 8000);
  o = await connect(u => u === t.url); await sleep(2500);
  const rate = async id => { await ev(`vpVisuals.fx('${id}',true);1`); await sleep(700);
    return JSON.parse(await o.ev(`new Promise(r=>{let s=new Set(),t0=performance.now();(function f(){s.add(VISP.last);if(performance.now()-t0<1500)requestAnimationFrame(f);else r(JSON.stringify({id:VISP.id,n:s.size,on:document.getElementById('vpVis')?.classList.contains('on')}))})()})`)); };
  const fast = await rate('fade.fast'), slow = await rate('flash.slow'), med = await rate('flash.medium');
  const order = await o.ev(`(()=>{let v=document.getElementById('vpVis'),f=document.getElementById('vpFxo'),t=document.getElementById('outputText');return !!(v&&t&&(v.compareDocumentPosition(t)&4)&&(!f||(f.compareDocumentPosition(v)&4))&&getComputedStyle(v).pointerEvents==='none')})()`);
  await ev(`VPK_BY['vis.off'].run();1`); await sleep(500);
  const offOut = await o.ev(`J=JSON.stringify,J({id:VISP.id,on:document.getElementById('vpVis')?.classList.contains('on')})`);
  rec('S4', 'Project Output plays the effect over the VJ picture and under the lyric: Fade Flash Fast at 24 frames a second, Flash Slow at 6, Flash Medium at 12; one at a time; "Video effects off" stops it',
    fast.id === 'fade.fast' && fast.on && fast.n >= 30 && fast.n <= 38 && slow.id === 'flash.slow' && slow.n >= 8 && slow.n <= 11 && med.id === 'flash.medium' && med.n >= 16 && med.n <= 20 && order === true &&
    J(JSON.parse(offOut)) === J({ id: null, on: false }) && (await ev(`vpVisuals.playing()`)) === null,
    J({ fast, slow, med, order, offOut })); }
catch (e) { rec('S4', 'Project Output plays the effect', false, String(e && e.message || e)); }

// S5 the commands (keys, MIDI): six effects learned as Hold by default, and a pad held plays it while held
{ const cmds = JSON.parse(await ev(`J=JSON.stringify,J(Object.keys(VPK_BY).filter(k=>/^vis\\./.test(k)).map(k=>[k,!!VPK_BY[k].hold]))`));
  await ev(`VPK_BY['vis.flash.medium'].run();1`); const k1 = await ev(`vpVisuals.playing()`); await ev(`VPK_BY['vis.flash.medium'].run();1`); const k2 = await ev(`vpVisuals.playing()`);
  const send = async b => { await ev(`window.__sv.send(${J(b)});1`); await sleep(80); };
  await ev(`S.midi={device:'',map:{}};save();vpOpenMidi();window.__sv=vpMidi.testDevice('Test Pad S');1`); await sleep(300);
  await send([0x90, 40, 100]); await send([0x80, 40, 0]); await sleep(100);
  await ev(`document.querySelector('#vpMidiModal [data-use="Test Pad S"]')?.click();1`); await sleep(200);
  await ev(`(()=>{let q=document.querySelector('#vpMidiModal .vpmi-q');q.value='Fade Flash';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#vpMidiModal .vpmi-row[data-id="vis.fade.slow"] [data-learn]').click();return 1})()`); await sleep(100);
  await send([0x90, 41, 100]); await send([0x80, 41, 0]); await sleep(200);
  const mp = await ev(`J=JSON.stringify,J(vpMidi.state().map['vis.fade.slow']||null)`);
  await send([0x90, 41, 100]); await sleep(300); const p1 = await ev(`vpVisuals.playing()`); await send([0x80, 41, 0]); await sleep(300); const p2 = await ev(`vpVisuals.playing()`);
  await ev(`window.__sv.remove();S.midi={device:'',map:{}};save();document.getElementById('vpMidiModal')?.classList.remove('open');1`);
  rec('S5', 'Commands: the six effects (MIDI: Hold) and "Video effects off"; a key switches one on and off; a learned MIDI pad is Hold and plays it while held',
    cmds.length === 7 && cmds.filter(c => c[1]).length === 6 && cmds.some(c => c[0] === 'vis.off' && !c[1]) && k1 === 'flash.medium' && k2 === null &&
    JSON.parse(mp)?.s === 'hold' && p1 === 'fade.slow' && p2 === null, J({ cmds, k1, k2, mp, p1, p2 })); }

// S6 2.0.12: an effect dropped on a layer slot becomes a VJ loop there; its layer is set to Screen
await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
const drop = (id, li, col) => ev(`(()=>{let c=document.querySelector('#vplGrid .vpl-cell[data-layer="${li}"][data-col="${col}"]');if(!c)return 'no cell';let dt=new DataTransfer();dt.setData('application/x-vp-visual','${id}');
  let o=new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt});c.dispatchEvent(o);let lit=c.classList.contains('vp20-drop');c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));return lit&&o.defaultPrevented?'ok':'not lit'})()`);
const fxLoops = () => ev(`J=JSON.stringify,J(S.vjLoops.filter(l=>l.vis).map(l=>({id:l.id,name:l.name,group:l.group,vis:l.vis,th:/^data:image\\/jpeg/.test(l.thumbnail||'')})))`).then(JSON.parse);
{ await ev(`vpLayers.setLayout('layers');1`); await sleep(900);
  const pic = await ev(`__addLoop('S Blue.mp4','#1d4ed8').then(()=>{let l=S.vjLoops.at(-1);vplSetCell(0,0,l.id);vplCommit();return l.id})`);
  const drag = await ev(`(t=>{let dt=new DataTransfer(),e=new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt});t.dispatchEvent(e);return t.draggable&&dt.getData('application/x-vp-visual')})(document.querySelector('.vis-ftile[data-vfx="fade.fast"]'))`);
  const n0 = await ev(`S.vjLoops.length`), d = await drop('fade.fast', 1, 0);
  const left = await ev(`(t=>{t.focus();let a=!!document.activeElement.closest('.vis-pane');t.dispatchEvent(new DragEvent('dragend',{bubbles:true}));return a&&!document.activeElement?.closest?.('.vis-pane')})(document.querySelector('.vis-ftile[data-vfx="fade.fast"]'))`);
  const cell = await until(async () => (await ev(`S.comp.layers[1].cells[0]`)) || null, 6000); await sleep(300);
  const L = await fxLoops(), blend = await ev(`S.comp.layers[1].blend`), toast = await ev(`$('#toast').textContent`), used = await ev(`document.querySelector('.vis-ftile[data-vfx="fade.fast"]').classList.contains('used')`);
  rec('S6', '2.0.12: Fade Flash Fast dragged onto an empty layer\'s slot becomes VJ loop "Fade Flash · Fast" in the group VISUALS (with its picture) in that slot; the layer is set to Screen and the tile is marked IN LOOPS; after the drop the arrow keys are the lyrics\' again (2.0.15)',
    !!pic && drag === 'fade.fast' && d === 'ok' && L.length === 1 && cell === L[0].id && L[0].name === 'Fade Flash · Fast.mp4' && L[0].group === 'VISUALS' && L[0].vis === 'fade.fast' && L[0].th &&
    blend === 'screen' && /now blends with Screen/.test(toast) && used && left && (await ev(`S.vjLoops.length`)) === n0 + 1, J({ drag, d, cell, L, blend, toast, used, left })); }

// S7 the same effect again goes in as the same loop; on a layer with a picture clip the blend stays and the message says what to set
{ const n0 = await ev(`S.vjLoops.length`), d1 = await drop('fade.fast', 1, 1); await sleep(600);
  const c1 = await ev(`S.comp.layers[1].cells[1]`), first = (await fxLoops())[0].id, n1 = await ev(`S.vjLoops.length`);
  const d2 = await drop('flash.slow', 0, 1); const c2 = await until(async () => (await ev(`S.comp.layers[0].cells[1]`)) || null, 6000); await sleep(300);
  const blend0 = await ev(`S.comp.layers[0].blend`), toast = await ev(`$('#toast').textContent`);
  rec('S7', 'The same effect dropped again goes in as the same VJ loop (no copy); Flash Slow dropped on a layer that has a picture clip keeps its blend (Alpha) and the message says to set Screen or Add',
    d1 === 'ok' && c1 === first && n1 === n0 && d2 === 'ok' && !!c2 && blend0 === 'normal' && /blend to Screen or Add/.test(toast), J({ d1, c1, first, n0, n1, d2, c2, blend0, toast })); }

// S8 Project Output plays the effect clip on its Screen layer over the picture clip under it
let o2 = null;
try {
  await ev(`openProjectOutput();1`);
  const t = await until(async () => (await targets()).find(t => t.type === 'page' && isOut(t.url)), 8000);
  o2 = await connect(u => u === t.url); await sleep(2000);
  await ev(`vpLayers.triggerColumn(0);1`); await sleep(2000);
  const r = JSON.parse(await o2.ev(`new Promise(res=>{let vs=[...document.querySelectorAll('#outputScreen video')].filter(v=>v.currentTime>0&&!v.paused),info=vs.map(v=>{let w=v.parentElement;while(w&&!w.style.mixBlendMode)w=w.parentElement;return{blend:w&&w.style.mixBlendMode,t:v.currentTime,h:v.videoHeight}});
    setTimeout(()=>res(JSON.stringify(info.map((x,i)=>({...x,moved:vs[i].currentTime!==x.t})))),600)})`));
  rec('S8', 'Project Output plays column 1: the picture clip and, over it, the effect clip on its Screen layer (1080 px high), both moving',
    r.length >= 2 && r.some(x => x.blend === 'screen' && x.h === 1080 && x.moved) && r.some(x => x.blend === 'normal' && x.moved), J(r)); }
catch (e) { rec('S8', 'Project Output plays the effect clip', false, String(e && e.message || e)); }
if (o2) o2.close();

// S9 SINGLE: the right-click menu adds an effect to the VJ loops, once
{ await ev(`vpLayers.setLayout('single');1`); await sleep(700);
  const menu = async id => { await ev(`(t=>{let r=t.getBoundingClientRect();t.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+20,clientY:r.top+20}))})(document.querySelector('.vis-ftile[data-vfx="${id}"]'))`); await sleep(200);
    return JSON.parse(await ev(`J=JSON.stringify,J([...document.querySelectorAll('#vpMenu button')].map(b=>[b.textContent,b.disabled]))`)); };
  const m1 = await menu('flash.fast'), n0 = await ev(`S.vjLoops.length`);
  await ev(`[...document.querySelectorAll('#vpMenu button')].find(b=>b.textContent==='Add to the VJ loops').click();1`);
  await until(async () => (await ev(`S.vjLoops.length`)) > n0, 6000); await sleep(300);
  const n1 = await ev(`S.vjLoops.length`), toast = await ev(`$('#toast').textContent`), m2 = await menu('flash.fast'); await ev(`vpMenuClose&&vpMenuClose();1`);
  rec('S9', 'SINGLE: right-click > Add to the VJ loops adds Flash Fast as a VJ loop; its menu then says it is already one',
    m1.some(x => x[0] === 'Add to the VJ loops' && !x[1]) && n1 === n0 + 1 && /Flash · Fast added as VJ loop/.test(toast) && m2.some(x => /^Already VJ loop \d+$/.test(x[0]) && x[1]), J({ m1, n0, n1, toast, m2 })); }

if (o) o.close();
await closeWins(isOut);
await ev(`vpVisuals.fx(null);document.activeElement?.blur?.();1`);
saveResults('resS.json');
m.close();
process.exit(0);

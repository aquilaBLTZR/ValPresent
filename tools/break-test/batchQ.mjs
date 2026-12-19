// Batch Q (2.0.1): the Output menu (was Window); the file manager drags a selection of several rows from anywhere on a
// selected row; LAYERS stays on in a playlist once chosen (a small box at the click asks every time, SINGLE is gone, a new
// playlist starts in SINGLE, going back brings LAYERS); EFFECTS: the library tab, a drop on a clip, Effects Settings, the
// effects drawn in Project Output (and see-through where keyed), effects that go with a dragged clip, undo; Flash / Blackout
// in the output; MIDI: Note, Momentary, Toggle, fader and Program Change on on / off commands; Alpha output of the browser
// Project Output (loaded in headless Edge, as OBS would). Songs from the bundled library; loops are test videos made in the page.
import fs from 'fs'; import path from 'path';
import { connect, isMain, isOut, isVJ, sleep, rec, saveResults, targets, DIR } from './bt.mjs';
import { startBrowser, OVERLAY_PORT } from './overlay.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
const closeWins = async match => { for (const t of (await targets()).filter(t => t.type === 'page' && match(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); } };
await closeWins(isOut); await closeWins(isVJ);
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
// a playlist of its own, in SINGLE
await ev(`vlibAdd('Q Effects',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
for (const [n, c] of [['Q Blue.mp4', '#1d4ed8'], ['Q Red.mp4', '#b91c1c']]) await ev(`__addLoop(${J(n)},${J(c)})`);
await ev('document.activeElement?.blur?.()'); await sleep(300);

// Q1 the menu is called Output
{ const t = await ev(`[...document.querySelectorAll('.vpm-bar .vpm-title,.vpm-bar>button')].map(b=>b.textContent.trim()).join(',')`);
  rec('Q1', 'The menu bar says Output where it said Window', /,Output,/.test(t) && !/Window/.test(t), t); }

// Q2 the file manager: with several rows selected, a press on a selected row's size or date makes the row draggable
{ const roots = await ev(`window.vpDesktop.files.roots()`), DESK = roots.desktopDir || roots.desktop;
  if (!/bt-profile|break-test/i.test(DESK)) { rec('Q0', 'File manager folders are in the test profile', false, DESK); saveResults('resQ.json'); process.exit(1); }
  const QD = path.join(DESK, 'Q Drag'); fs.rmSync(QD, { recursive: true, force: true }); fs.mkdirSync(QD, { recursive: true });
  for (const f of ['one.txt', 'two.txt', 'three.txt']) fs.writeFileSync(path.join(QD, f), 'vPresenter test ' + f);
  await ev(`(()=>{document.querySelector('#vpFiles .vpf-tabs [data-root=desktop]')?.click();document.querySelector('#vpFiles .vpf-pane[data-root=desktop] [data-view=list]')?.click();return 1})()`);
  await ev(`vpFiles.go('desktop',${J(QD)})`); await sleep(900);
  const rowAt = name => ev(`(()=>{let r=[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=desktop] .vpf-row')].find(x=>x.textContent.includes(${J(name)}));if(!r)return null;r.scrollIntoView({block:'nearest'});let g=r.querySelector('.vpf-grab').getBoundingClientRect(),b=r.getBoundingClientRect();return {grab:[g.left+g.width/2,b.top+b.height/2],far:[b.right-20,b.top+b.height/2]}})()`);
  const a = await rowAt('one.txt'), b = await rowAt('two.txt');
  await m.click(a.grab[0], a.grab[1]); await m.click(b.grab[0], b.grab[1], { mods: 2 }); await sleep(200);
  const selN = await ev(`vpFiles.pane('desktop').sel.size`);
  await m.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b.far[0], y: b.far[1] });
  await m.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: b.far[0], y: b.far[1], button: 'left', clickCount: 1 });
  const drag = await ev(`(()=>{let r=[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=desktop] .vpf-row')].find(x=>x.textContent.includes('two.txt'));return r.draggable})()`);
  const keptSel = await ev(`vpFiles.pane('desktop').sel.size`);
  await m.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b.far[0], y: b.far[1], button: 'left', clickCount: 1 });
  await sleep(150);
  const after = await ev(`(()=>{let r=[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=desktop] .vpf-row')].find(x=>x.textContent.includes('two.txt'));return r.draggable})()`);
  // a press on an unselected row's date still starts a selection box (and does not drag)
  const c = await rowAt('three.txt');
  await m.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.far[0], y: c.far[1], button: 'left', clickCount: 1 });
  const other = await ev(`(()=>{let r=[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=desktop] .vpf-row')].find(x=>x.textContent.includes('three.txt'));return r.draggable})()`);
  await m.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.far[0], y: c.far[1], button: 'left', clickCount: 1 });
  rec('Q2', 'File manager LIST: with two rows selected, pressing a selected row away from its icon and name keeps the selection and makes the row draggable (only while pressed); an unselected row there still starts a selection box', selN === 2 && drag === true && keptSel === 2 && after === false && other === false, J({ selN, drag, keptSel, after, other }));
  fs.rmSync(QD, { recursive: true, force: true }); }

// Q3 LAYERS stays on in the playlist
{ const r = await ev(`(()=>{let b=document.querySelector('.vp-layout-toggle [data-layout=layers]');b.scrollIntoView({block:'nearest'});let q=b.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2]})()`);
  await m.click(r[0], r[1]); await sleep(250);
  const box = await ev(`(()=>{let a=document.getElementById('vplLockAsk');if(!a)return null;let q=a.getBoundingClientRect();return {x:q.left+q.width/2,y:q.top,h:q.height,focus:document.activeElement?.className,dont:/don.t (show|ask)/i.test(a.textContent)||!!a.querySelector('input[type=checkbox]')}})()`);
  await m.key('Escape'); await sleep(150);
  const cancelled = await ev(`S.vjLayout+'|'+!!document.getElementById('vplLockAsk')`);
  await m.click(r[0], r[1]); await sleep(250);
  await m.clickSel('#vplLockAsk .vpl-lock-yes'); await sleep(500);
  const on = await ev(`J=JSON.stringify,J({l:S.vjLayout,meta:vlibMeta(S.playlistId).layers===true,single:document.querySelector('.vp-layout-toggle [data-layout=single]').hidden})`);
  await m.key('L', 8); await sleep(200);
  const shiftL = await ev(`S.vjLayout+'|'+/stays in LAYERS/.test(document.getElementById('toast').textContent)`);
  const qid = await ev('S.playlistId');
  await ev(`vlibAdd('Q New',true)`); await sleep(500);
  const fresh = await ev(`S.vjLayout+'|'+document.querySelector('.vp-layout-toggle [data-layout=single]').hidden`);
  await ev(`vlibSwitch(${J(qid)})`); await sleep(600);
  const back = await ev(`S.vjLayout+'|'+document.querySelector('.vp-layout-toggle [data-layout=single]').hidden+'|'+S.vjLoops.length`);
  const near = box && Math.abs(box.x - r[0]) < 160 && box.y > r[1] - box.h - 40 && box.y < r[1] + 40;
  rec('Q3', 'LAYERS asks every time in a small box at the click (focus on CANCEL, no "don\'t show again"; Esc cancels); once switched it stays on in the playlist: SINGLE button gone, Shift+L says so, a new playlist starts in SINGLE and going back brings LAYERS',
    near && box.focus === 'vpl-lock-no' && !box.dont && cancelled === 'single|false' && on === J({ l: 'layers', meta: true, single: true }) && shiftL === 'layers|true' && fresh === 'single|false' && back === 'layers|true|2', J({ r, box, cancelled, on, shiftL, fresh, back })); }

// Q3b going between a SINGLE playlist and a LAYERS one keeps each one's loops, and the SINGLE one's live loop plays again
{ const qid = await ev('S.playlistId');
  await ev(`vlibAdd('Q Single',true)`); await sleep(500);
  await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
  await ev(`__addLoop('Q Green.mp4','#15803d')`); await ev(`changeVJLoop(1);1`); await sleep(800);
  const sid = await ev('S.playlistId');
  await ev(`vlibSwitch(${J(qid)})`); await sleep(800);
  const inLayers = await ev(`S.vjLayout+'|'+S.vjLoops.length`);
  await ev(`vlibSwitch(${J(sid)})`); await sleep(1200);
  const single = await ev(`(()=>{let v=[...document.querySelectorAll('.vj-output')].find(x=>x.dataset.loopId);return S.vjLayout+'|'+S.vjLoops.length+'|'+S.liveLoop+'|'+(!!v&&v.dataset.loopId===S.vjLoops[0].id)})()`);
  await ev(`vlibSwitch(${J(qid)})`); await sleep(800);
  const again = await ev(`S.vjLayout+'|'+S.vjLoops.length`);
  rec('Q3b', 'Going from a SINGLE playlist to a LAYERS one and back keeps each one\'s loops, and the SINGLE one\'s live loop plays again', inLayers === 'layers|2' && single === 'single|1|1|true' && again === 'layers|2', J({ inLayers, single, again })); }

// Q4 effects: the library tab, a drop on a clip, Effects Settings
await ev(`(()=>{let ids=S.vjLoops.map(l=>l.id);vplSetCell(0,0,ids[0]);vplSetCell(0,1,ids[1]);vplCommit();return 1})()`); await sleep(300);
await m.clickSel('#vpFiles .vpf-tabs [data-root=effects]'); await sleep(300);
{ const lib = await ev(`J=JSON.stringify,J({tab:vpFiles.state().root,items:document.querySelectorAll('.vpf-pane[data-root=effects] .vfx-item').length,shown:getComputedStyle(document.querySelector('.vpf-pane[data-root=effects]')).display})`);
  // drag Invert onto Layer 1, column 1 (HTML drag events, as the mouse would send them)
  await ev(`(()=>{let it=document.querySelector('.vpf-pane[data-root=effects] .vfx-item[data-fx=invert]'),t=document.querySelector('#vplGrid .vpl-cell[data-layer="0"][data-col="0"] .vpl-hit'),dt=new DataTransfer();it.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));t.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));t.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));it.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));return 1})()`);
  await sleep(300);
  const st = await ev(`J=JSON.stringify,J({fx:(vplFxOf(S.comp.layers[0],0)||[]).map(x=>x.t),panel:!document.getElementById('vpFxPanel').hidden,cards:document.querySelectorAll('#vpFxPanel .vfx-card').length,badge:document.querySelector('#vplGrid .vpl-cell[data-layer="0"][data-col="0"] .vpl-fxb')?.textContent})`);
  rec('Q4', 'EFFECTS tab in the file manager lists the effects; dropping one on a clip adds it, marks the clip FX and shows Effects Settings', JSON.parse(lib).items >= 30 && JSON.parse(lib).root !== 'x' && JSON.parse(lib).shown === 'flex' && st === J({ fx: ['invert'], panel: true, cards: 1, badge: 'FX' }), lib + ' ' + st); }

// Q5 the effects in Project Output: Invert of the blue loop is yellow; a chroma key on that yellow makes it see-through
await ev(`vplTrigger(0,0);1`); await sleep(1200);
await ev(`openProjectOutput();1`); await sleep(3500);
{ let o = await connect(isOut);
  const px = async () => JSON.parse(await o.ev(`(()=>{let c=[...document.querySelectorAll('#vpLayers .vpl-fxc')].find(x=>x.style.opacity!=='0'&&x.width>0);if(!c)return 'null';let g=c.getContext('2d'),d=g.getImageData(c.width>>1,c.height>>3,1,1).data,row=g.getImageData(0,c.height>>1,c.width,1).data,op=0;for(let x=0;x<c.width;x++)if(row[x*4+3]>200)op++;return JSON.stringify([...d,op,c.width])})()`));
  const until = async (ok, ms) => { let v; for (let t = 0; t < ms; t += 150) { v = await px(); if (ok(v)) return v; await sleep(150); } return v; };
  const inv = await until(v => Array.isArray(v) && v[3] === 255, 6000);
  await ev(`vpEffects.add(0,0,'chroma');vpEffects.set(0,0,1,'color','#e3b029');vpEffects.set(0,0,1,'similarity',0.2);1`); await sleep(900);
  const keyed = await until(v => Array.isArray(v) && v[3] === 0 && v[4] > 0, 4000);
  const eng = await o.ev(`J=JSON.stringify,J({gl:!!VFXE.gl,running:!!VFXE.raf})`);
  const diag = (inv && keyed && inv[3] === 255) ? '' : await o.ev(`JSON.stringify([...document.querySelectorAll('#vpLayers .vpl-fxc')].map(c=>{let v=c.previousElementSibling;return [c.width,c.height,c.style.opacity,v&&v.tagName,v&&v.dataset.loopId,v&&v.readyState,v&&v.paused,v&&+(v.currentTime||0).toFixed(2)]}))+' map:'+[...VPL.map.values()].map(s=>s.mode+':'+s.id+':'+s.fx.size+':'+s.fxOff).join(',')+' vis:'+document.visibilityState+' main:'+JSON.stringify(window.opener&&window.opener.S.comp.layers.map(l=>[l.liveId,l.liveCol,!!l.fxOff]))`);
  // Flash and Blackout
  /* 2.0.4: the box is the Blackout (black), its ::after the white of Flash and Strobe */
  const fxo = `(()=>{let X=document.getElementById('vpFxo');return getComputedStyle(X).backgroundColor+' '+getComputedStyle(X,'::after').opacity})()`;
  await ev(`vpEffects.flash(true);1`); await sleep(250); const fl = await o.ev(fxo);
  await ev(`vpEffects.flash(false);vpEffects.blackout(true);1`); await sleep(400); const bk = await o.ev(fxo);
  await ev(`vpEffects.blackout(false);1`); await sleep(400); const off = await o.ev(fxo);
  rec('Q5', 'Project Output draws the live clip\'s effects (Invert: blue becomes yellow; a Chroma Key on that yellow makes it see-through and keeps the box); Flash and Blackout cover the VJ picture and go away',
    Array.isArray(inv) && inv[0] > 200 && inv[1] > 150 && inv[2] < 80 && Array.isArray(keyed) && keyed[3] === 0 && keyed[4] > 0 && keyed[4] < keyed[5] / 2 && eng === J({ gl: true, running: true }) && fl === 'rgba(0, 0, 0, 0) 1' && bk === 'rgb(0, 0, 0) 0' && off === 'rgba(0, 0, 0, 0) 0', J({ inv, keyed, eng, fl, bk, off, diag }));
  o.close(); }

// Q6 effects go with a dragged clip (Ctrl copies them), another loop in the slot drops them, undo brings them back
{ const r = await ev(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));const drag=(a,b,ctrl)=>{let s=document.querySelector('#vplGrid .vpl-cell[data-layer="'+a[0]+'"][data-col="'+a[1]+'"]'),t=document.querySelector('#vplGrid .vpl-cell[data-layer="'+b[0]+'"][data-col="'+b[1]+'"] .vpl-hit'),dt=new DataTransfer();s.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));t.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,ctrlKey:!!ctrl}));t.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,ctrlKey:!!ctrl}));s.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}))};
   const at=(l,c)=>(vplFxOf(S.comp.layers[l],c)||[]).map(x=>x.t).join('+')||'-';vpEffects.add(0,1,'glow');let o={};
   drag([0,1],[1,2]);await W(80);o.moved=at(0,1)+','+at(1,2);drag([1,2],[1,3],true);await W(80);o.copied=at(1,2)+','+at(1,3);
   vplSetCell(1,3,S.vjLoops[0].id);vplCommit();await W(50);o.replaced=at(1,3);vpHistory.undo();await W(80);o.undo=at(1,3);return JSON.stringify(o)})()`);
  rec('Q6', 'A clip\'s effects go with it when it is dragged, Ctrl+drag copies them, another loop in the slot drops them, undo brings them back', r === J({ moved: '-,glow', copied: 'glow,glow', replaced: '-', undo: 'glow' }), r); }

// Q7 MIDI: on / off commands follow the control (Note once, Momentary while held, Toggle on / off, fader past the middle, Program Change)
{ const r = await ev(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));let d=vpMidi.testDevice('Q Pads'),keep=JSON.stringify(S.midi||{});
   S.midi={device:'Q Pads',map:{'fx.flash':{k:'c:0:20',s:'btn'},'fx.blackout':{k:'c:0:21',s:'tog'},'fx.strobe':{k:'n:0:36',s:'note'},'layers.L1.bypass':{k:'c:0:22',s:'abs'},'layers.column.2':{k:'p:0:7',s:'pc'}},pcPlay:true};let o={};
   d.send([0xB0,20,127]);await W(30);o.hold=VFXO.flash;d.send([0xB0,20,0]);await W(30);o.let=VFXO.flash;
   d.send([0xB0,21,127]);await W(30);o.t1=VFXO.black;d.send([0xB0,21,0]);await W(30);o.t2=VFXO.black;
   d.send([0x90,36,100]);await W(30);o.n1=VFXO.strobe;d.send([0x80,36,0]);await W(30);o.nOff=VFXO.strobe;d.send([0x90,36,100]);await W(30);o.n2=VFXO.strobe;
   d.send([0xB0,22,100]);await W(30);o.fUp=S.comp.layers[0].bypass;d.send([0xB0,22,10]);await W(30);o.fDown=S.comp.layers[0].bypass;
   d.send([0xC0,7]);await W(150);o.pcSet=S.comp.liveCol;d.send([0xC0,0]);await W(150);o.pcFree=S.comp.liveCol;
   S.midi=JSON.parse(keep);d.remove();vpEffects.strobe(false);vpEffects.blackout(false);return JSON.stringify(o)})()`);
  rec('Q7', 'MIDI on / off commands: Momentary is on while held, Toggle follows the control, a Note switches once per press, a fader switches past the middle; a Program Change runs its command, one set to nothing plays the column of its number',
    r === J({ hold: true, let: false, t1: true, t2: false, n1: true, nOff: true, n2: false, fUp: true, fDown: false, pcSet: 1, pcFree: 0 }), r); }

// Q8 Alpha output: the browser Project Output (headless Edge, like an OBS browser source) is see-through with it on
{ let b = null, p = null;
  try {
    const prof = path.join(DIR, '.overlay-browser-q'); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { }
    b = await startBrowser({ cdpPort: 9347, profile: prof, fresh: false, width: 640, height: 360 });
    p = await b.open(`http://127.0.0.1:${OVERLAY_PORT}/project`); await sleep(4000);
    const look = () => p.ev(`JSON.stringify([document.documentElement.classList.contains('vp-alpha'),getComputedStyle(document.body).backgroundColor,getComputedStyle(document.getElementById('outputScreen')).backgroundColor,document.querySelectorAll('.vpl-fxc').length>0])`);
    const before = await look();
    await ev(`vpOpenWebOutput('project');1`); await sleep(300);
    await m.clickSel('#vp20WebAlpha'); await sleep(900);
    const on = await look(), saved = await ev(`J=JSON.stringify,J(S.webAlpha)`);
    await m.clickSel('#vp20WebAlpha'); await sleep(900);
    const after = await look();
    await ev(`document.querySelector('#vp20WebModal')?.classList.remove('open');1`);
    rec('Q8', 'Alpha output (Output > Project Output · web browser): the browser page turns see-through (and draws the effects); off again: black',
      JSON.parse(before)[0] === false && JSON.parse(on)[0] === true && JSON.parse(on)[1] === 'rgba(0, 0, 0, 0)' && JSON.parse(on)[2] === 'rgba(0, 0, 0, 0)' && JSON.parse(on)[3] === true && saved === J({ project: true, vjloop: false }) && JSON.parse(after)[0] === false, J({ before, on, saved, after }));
  } catch (e) { rec('Q8', 'Alpha output in the browser Project Output', false, String(e && e.message || e)); }
  finally {
    try { p?.close() } catch { }
    try { b?.stop() } catch { } } }

// Q9 (2.0.3) the FX mark on a clip is its effects' on / off switch: off keeps each effect's own on / off and the outputs drop
// them; on again; on a layer whose effects are off it turns them back on; CLIP EFFECTS in Effects Settings does the same; undo
{ const sel = '#vplGrid .vpl-cell[data-layer="0"][data-col="0"] .vpl-fxb';
  await ev(`(()=>{if(!(vplFxOf(S.comp.layers[0],0)||[]).length)vpEffects.add(0,0,'invert');S.comp.layers[0].fxOff=false;vplCommit();vplTrigger(0,0);return 1})()`); await sleep(600);
  const st = async () => JSON.parse(await ev(`JSON.stringify((()=>{let b=document.querySelector(${J(sel)}),e=S.comp.fx[vplFxKey(S.comp.layers[0],0)];return{b:b.className,a:b.getAttribute('aria-checked'),fx:!!vplPayload().layers[0].fx,off:!!e.off,each:e.list.map(x=>x.on).join(),clip:document.querySelector('#vpFxPanel [data-fa=clipoff]')?.textContent||'',layerOff:!!S.comp.layers[0].fxOff}})())`));
  const o = { start: await st() };
  await m.clickSel(sel); await sleep(300); o.off = await st();
  await m.clickSel(sel); await sleep(300); o.on = await st();
  await ev(`S.comp.layers[0].fxOff=true;vplCommit();1`); await sleep(300); o.layerOff = await st();
  await m.clickSel(sel); await sleep(300); o.layerBack = await st();
  await m.clickSel('#vpFxPanel [data-fa=clipoff]'); await sleep(300); o.panel = await st();
  await ev(`vpHistory.undo();1`); await sleep(300); o.undo = await st();
  rec('Q9', 'The FX mark on a clip switches its effects off and on (each effect keeps its own on / off, the outputs drop them); on a layer with its effects off it turns them back on; CLIP EFFECTS in Effects Settings does the same; undo brings it back',
    o.start.fx && o.start.a === 'true' && o.start.b === 'vpl-fxb' && /\boff\b/.test(o.off.b) && o.off.a === 'false' && !o.off.fx && o.off.off && o.off.each === o.start.each && o.off.clip === 'CLIP EFFECTS OFF'
    && o.on.fx && !o.on.off && o.on.b === 'vpl-fxb' && o.on.clip === 'CLIP EFFECTS ON' && o.layerOff.layerOff && /\boff\b/.test(o.layerOff.b) && !o.layerBack.layerOff && o.layerBack.b === 'vpl-fxb'
    && o.panel.off && /\boff\b/.test(o.panel.b) && !o.panel.fx && !o.undo.off && o.undo.fx && o.undo.b === 'vpl-fxb', J(o)); }

// Q10 (2.0.4) MIDI Hold: a Note pad on Hold keeps Flash on while held; Hold leaves on what was on; letting go while LEARN
// waits still lets go; LEARN + holding the pad learns Hold (a tap: Press; Flash: Hold); a CC held 2 s while learning waits
// for its 0; Flash and Blackout together; Strobe still flickers after a Flash pulse; a controller that goes away lets go
{ const r = await ev(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));let d=vpMidi.testDevice('Q Pads'),keep=JSON.stringify(S.midi||{});
   S.midi={device:'Q Pads',map:{'fx.flash':{k:'n:0:40',s:'hold'},'fx.blackout':{k:'c:0:21',s:'tog'},'fx.strobe':{k:'n:0:36',s:'note'}},pcPlay:true,v204:1};
   let o={},X=document.getElementById('vpFxo'),af=()=>getComputedStyle(X,'::after');vpEffects.flash(false);vpEffects.blackout(false);vpEffects.strobe(false);
   d.send([0x90,40,100]);await W(40);o.nHold=VFXO.flash;await W(700);o.nStill=VFXO.flash;d.send([0x80,40,0]);await W(40);o.nLet=VFXO.flash;
   vpEffects.blackout(true);S.midi.map['fx.blackout']={k:'n:0:44',s:'hold'};d.send([0x90,44,90]);await W(30);o.wasOn1=VFXO.black;d.send([0x90,44,0]);await W(30);o.wasOn2=VFXO.black;vpEffects.blackout(false);
   vpEffects.blackout(true);vpEffects.flash(true);await W(300);o.both=getComputedStyle(X).backgroundColor+' '+af().opacity;vpEffects.flash(false);await W(400);o.after=getComputedStyle(X).backgroundColor+' '+af().opacity;vpEffects.blackout(false);
   vpEffects.flash();await W(700);vpEffects.strobe(true);await W(50);o.strobe=af().animationName+' '+X.classList.contains('pulse');vpEffects.strobe(false);
   vpMidi.open();await W(100);vpmiGroup='@set';vpmiQuery='';vpmiPaint();let M=document.getElementById('vpMidiModal'),learn=id=>M.querySelector('.vpmi-row[data-id="'+id+'"] [data-learn]').click();
   o.noteKinds=[...M.querySelectorAll('.vpmi-row[data-id="fx.flash"] select.vpmi-kind option')].map(x=>x.value).join(',');
   d.send([0x90,40,100]);await W(30);learn('fx.strobe');await W(30);d.send([0x80,40,0]);await W(30);o.letLearn=VFXO.flash+' '+vpMidi.held().length+' '+!!vpMidi.learning();vpmiLearnStop();vpmiPaint();
   learn('fx.blackout');await W(30);d.send([0x90,41,100]);await W(900);d.send([0x80,41,0]);await W(100);o.learnHold=JSON.stringify(vpMidi.state().map['fx.blackout']);let sel=M.querySelector('.vpmi-row[data-id="fx.blackout"] select.vpmi-kind');o.holdSel=sel?sel.value+' '+sel.classList.contains('hold'):'';
   learn('fx.strobe');await W(30);d.send([0x90,42,100]);await W(60);d.send([0x80,42,0]);await W(800);o.learnTap=JSON.stringify(vpMidi.state().map['fx.strobe']);
   learn('fx.flash');await W(30);d.send([0x90,43,100]);await W(60);d.send([0x80,43,0]);await W(800);o.learnFlash=JSON.stringify(vpMidi.state().map['fx.flash']);
   learn('fx.blackout');await W(30);d.send([0xB0,23,127]);await W(2000);o.ccWait=!!vpMidi.learning();d.send([0xB0,23,0]);await W(80);o.learnCC=JSON.stringify(vpMidi.state().map['fx.blackout']);
   M.classList.remove('open');await W(30);
   d.send([0x90,43,100]);await W(30);o.preRemove=VFXO.flash;d.remove();await W(30);o.removed=VFXO.flash+' '+vpMidi.held().length;
   S.midi=JSON.parse(keep);vpEffects.flash(false);vpEffects.blackout(false);vpEffects.strobe(false);return JSON.stringify(o)})()`);
  rec('Q10', 'MIDI Hold: a Note pad on Hold keeps Flash on while held and lets go on release (also while LEARN waits, and when the controller goes away); Hold leaves on what was already on; LEARN + holding the pad learns Hold, a tap learns Press (Flash: Hold); a CC held 2 s while learning waits for its 0 (Hold); Flash shows over Blackout; Strobe flickers after a Flash pulse',
    r === J({ nHold: true, nStill: true, nLet: false, wasOn1: true, wasOn2: true, both: 'rgb(0, 0, 0) 1', after: 'rgb(0, 0, 0) 0', strobe: 'vpFxoStrobe false', noteKinds: 'note,hold,tog', letLearn: 'false 0 true',
      learnHold: J({ k: 'n:0:41', s: 'hold' }), holdSel: 'hold true', learnTap: J({ k: 'n:0:42', s: 'note' }), learnFlash: J({ k: 'n:0:43', s: 'hold' }), ccWait: true, learnCC: J({ k: 'c:0:23', s: 'btn' }), preRemove: true, removed: 'false 0' }), r); }

// Q11 (2.0.5) "Layer 1: effects while held": once it has a control, layer 1's effects reach the outputs only while that
// control is on (a learned pad: Hold by default; a toggle CC); the FX mark is grey and dashed while waiting, Effects
// Settings says WHILE HELD / HELD; nothing is saved into the layer (fxOff stays false); without a control it does nothing
{ const r = await ev(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));let d=vpMidi.testDevice('Q Pads'),keep=JSON.stringify(S.midi||{});
   S.midi={device:'Q Pads',map:{},pcPlay:true,v204:1};if(!(vplFxOf(S.comp.layers[0],0)||[]).length)vpEffects.add(0,0,'invert');let C=S.comp,k=vplFxKey(C.layers[0],0);delete C.fx[k].off;C.layers[0].fxOff=false;C.fxSel=k;vplCommit();vplTrigger(0,0);await W(400);
   let o={},st=()=>{let b=document.querySelector('#vplGrid .vpl-cell[data-layer="0"][data-col="0"] .vpl-fxb'),p=vplPayload().layers[0];return [!!p.fx,p.fxOff,b?b.className:'',document.querySelector('#vpFxPanel .vfx-held')?.textContent||'',C.layers[0].fxOff].join('|')};
   o.free=st();
   vpMidi.open();await W(100);vpmiGroup='@set';vpmiQuery='while held';vpmiPaint();let M=document.getElementById('vpMidiModal');o.rows=M.querySelectorAll('.vpmi-row[data-id^="fx.L"][data-id$=".hold"]').length;
   M.querySelector('.vpmi-row[data-id="fx.L1.hold"] [data-learn]').click();await W(30);d.send([0x90,45,100]);await W(60);d.send([0x80,45,0]);await W(800);o.learned=JSON.stringify(vpMidi.state().map['fx.L1.hold']);M.classList.remove('open');await W(50);
   o.wait=st();d.send([0x90,45,100]);await W(80);o.held=st();d.send([0x80,45,0]);await W(80);o.let=st();
   S.midi.map['fx.L1.hold']={k:'c:0:24',s:'tog'};vpmiMapped();await W(50);d.send([0xB0,24,127]);await W(80);o.togOn=st();d.send([0xB0,24,0]);await W(80);o.togOff=st();
   vpMidiRemove('fx.L1.hold');await W(80);o.removed=st();
   d.remove();S.midi=JSON.parse(keep);vfxHoldSet(0,false);vpmiMapped();return JSON.stringify(o)})()`);
  const free = 'true|false|vpl-fxb||false', wait = 'true|true|vpl-fxb off held|WHILE HELD|false', held = 'true|false|vpl-fxb|HELD|false';
  rec('Q11', 'Layer 1: effects while held: learned from a pad tap as Hold; layer 1\'s effects then reach the outputs only while the pad is held (or a toggle CC is on); the FX mark waits grey and dashed, Effects Settings says WHILE HELD / HELD; the layer\'s own switch is not changed; without a control nothing is held back',
    r === J({ free, rows: 8, learned: J({ k: 'n:0:45', s: 'hold' }), wait, held, let: wait, togOn: held, togOff: wait, removed: free }), r); }

// Q12 (2.0.6) vPresenter starts whole on a playlist that opens in LAYERS with an effect on a clip and a pad saved for
// "Layer 1: effects while held" (2.0.5 stopped there: the grid, drawn while starting, read the held layers before they
// existed, and the rest of the 2.0 code never ran: no menu bar, file manager or grid)
{ await ev(`(()=>{if(!(vplFxOf(S.comp.layers[0],0)||[]).length)vpEffects.add(0,0,'invert');let k=vplFxKey(S.comp.layers[0],0);delete S.comp.fx[k].off;S.comp.layers[0].fxOff=false;vplCommit();
   sessionStorage.setItem('bt-q12-midi',JSON.stringify(S.midi||{}));S.midi={device:'Q Pads',map:{'fx.L1.hold':{k:'n:0:46',s:'hold'}},pcPlay:true,v204:1};save();setTimeout(()=>location.reload(),50);return 1})()`);
  m.close(); await sleep(5000); m = await connect(isMain); await sleep(1500);
  const r = await ev(`JSON.stringify({layout:S.vjLayout,menu:!!document.querySelector('nav.vpm-bar'),files:!!document.getElementById('vpFiles'),cells:document.querySelectorAll('#vplGrid .vpl-cell').length>0,fx:document.querySelector('#vplGrid .vpl-cell[data-layer="0"][data-col="0"] .vpl-fxb')?.className||'',gated:vplPayload().layers[0].fxOff,songs:document.querySelectorAll('#songs .song').length>0})`);
  await ev(`S.midi=JSON.parse(sessionStorage.getItem('bt-q12-midi')||'{}');sessionStorage.removeItem('bt-q12-midi');save();vpmiMapped();1`);
  rec('Q12', 'vPresenter starts whole on a playlist that opens in LAYERS with an effect on a clip and a pad saved for Layer 1: effects while held (menu bar, file manager, layer grid, songs), and layer 1 waits for its pad',
    r === J({ layout: 'layers', menu: true, files: true, cells: true, fx: 'vpl-fxb off held', gated: true, songs: true }), r); }


// Q13 (2.0.7) deleting a VJ loop that plays on a layer takes it off Project Output and the stage at once (it stayed there
// until another clip was played)
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
{ const live = async (w, id) => w.ev(`[...document.querySelectorAll('#vpLayers video')].some(v=>v.dataset.loopId===${J(id)}&&!v.paused)`);
  const addPlay = async n => { await ev(`__addLoop(${J(n)},'#15803d')`); const id = await ev(`(()=>{let id=S.vjLoops.find(l=>l.name.startsWith(${J(n.replace('.mp4', ''))})).id;vplSetCell(0,2,id);vplCommit();vplTrigger(0,2);return id})()`); await sleep(1800); return id; };
  if (!(await targets()).some(t => t.type === 'page' && isOut(t.url))) { await ev(`openProjectOutput();1`); await sleep(3500); }
  let o = await connect(isOut);
  const id1 = await addPlay('Q Gone.mp4'), outBefore = await live(o, id1);
  await ev(`vpDeleteLoops([${J(id1)}],false)`); await sleep(1200);
  const outAfter = await live(o, id1), pay = await ev(`vplPayload().layers[0].liveId`);
  o.close(); await closeWins(isOut); await sleep(1500);
  const id2 = await addPlay('Q Gone 2.mp4'), stageBefore = await live(m, id2);
  await ev(`vpDeleteLoops([${J(id2)}],false)`); await sleep(1200);
  const stageAfter = await live(m, id2);
  const r = J({ outBefore, outAfter, pay, stageBefore, stageAfter });
  rec('Q13', 'Deleting a VJ loop that plays on a layer takes it off Project Output and the stage at once',
    r === J({ outBefore: true, outAfter: false, pay: null, stageBefore: true, stageAfter: false }), r); }

// Q14 (2.0.7) a VJ loop that stops dead (its time stands still while the file is loaded) is started again by a tiny seek
// after 1.2 s; loops that play are left alone
{ await ev(`vplTrigger(0,0);1`); await sleep(2000);
  const r = await ev(`(async()=>{let W=ms=>new Promise(r=>setTimeout(r,ms)),v=[...document.querySelectorAll('#vpLayers video')].find(v=>v.dataset.loopId&&!v.paused&&v.readyState>=2);if(!v)return 'no video';
    let n0=vpLoopWatch.nudged;await W(2000);let idle=vpLoopWatch.nudged-n0,fz=v.currentTime;Object.defineProperty(v,'currentTime',{configurable:true,get(){return fz},set(x){delete v.currentTime;v.currentTime=x}});
    await W(800);let early=vpLoopWatch.nudged-n0;await W(1800);let nudged=vpLoopWatch.nudged-n0,at=vpLoopWatch.last&&vpLoopWatch.last.at===+fz.toFixed(2),t1=v.currentTime;await W(600);
    if(Object.getOwnPropertyDescriptor(v,'currentTime'))delete v.currentTime;return JSON.stringify({idle,early,nudged,at,moving:v.currentTime!==t1})})()`);
  rec('Q14', 'A VJ loop that stops dead is started again by a tiny seek after 1.2 s; loops that play are left alone',
    r === J({ idle: 0, early: 0, nudged: 1, at: true, moving: true }), r); }


// Q15 (2.0.8) a playing clip taken off the grid stops on the stage: Remove clip, Remove all clips in column, Delete column,
// Remove all clips from layer, Delete layer (2.0.7 kept playing it, off the grid, until another clip was played); undo
// brings the grid back each time
{ await ev(`__addLoop('Q Stop.mp4','#7e22ce')`);
  const r = await ev(`(async()=>{let W=ms=>new Promise(r=>setTimeout(r,ms)),C=S.comp,id=S.vjLoops.find(l=>l.name.startsWith('Q Stop')).id;
    while(C.layers.length<2)vplAddLayer(C.layers.length);let grid=()=>JSON.stringify(C.layers.map(L=>L.cells)),out={};
    const playing=()=>[...document.querySelectorAll('#vpLayers video')].some(v=>v.dataset.loopId===id&&!v.paused&&getComputedStyle(v).opacity!=='0');
    for(const [k,li,sel,label] of [['clip',0,'cell','Remove clip'],['colClips',0,'col','Remove all clips in column'],['delCol',0,'cell','Delete column'],['layerClips',0,'head','Remove all clips from layer'],['delLayer',1,'head','Delete layer']]){
     vplSetCell(li,3,id);vplCommit();let g0=grid();vplTrigger(li,3);await W(1500);let before=playing();
     let el=sel==='cell'?document.querySelector('#vplGrid .vpl-cell[data-layer="'+li+'"][data-col="3"]'):sel==='col'?document.querySelector('#vplGrid .vpl-col[data-col="3"]'):document.querySelector('#vplGrid .vpl-head[data-layer="'+li+'"]');
     el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:300,clientY:300}));await W(150);
     let b=[...document.querySelectorAll('#vpMenu button')].find(b=>b.textContent.trim().startsWith(label));if(!b){out[k]='no item';continue}b.click();await W(350);
     let ok=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='DELETE'&&b.offsetParent);if(ok){ok.click();await W(300)}await W(1000);
     let after=playing();for(let i=0;i<3&&grid()!==g0;i++){vpHistory.undo();await W(200)}out[k]=before+'|'+after+'|'+(grid()===g0)}
    return JSON.stringify(out)})()`);
  rec('Q15', 'A playing clip taken off the grid stops on the stage (Remove clip, Remove all clips in column, Delete column, Remove all clips from layer, Delete layer), and undo brings the grid back',
    r === J({ clip: 'true|false|true', colClips: 'true|false|true', delCol: 'true|false|true', layerClips: 'true|false|true', delLayer: 'true|false|true' }), r); }

await closeWins(isOut);
saveResults('resQ.json');
m.close(); process.exit(0);

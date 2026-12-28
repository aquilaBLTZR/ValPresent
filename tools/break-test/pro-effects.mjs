// vPresenter Pro: an effect is drawn once for each new frame of its loop, never for every screen refresh, and not at all on the
// main window's hidden stage while Project Output is open (more than that starved the loops: 0 to 10 pictures a second).
// Needs a running test copy with its own profile: BT_SAFE=1 PORT=9371 node tools/break-test/pro-effects.mjs
import { connect, isMain, isOut, sleep } from './bt.mjs';
const m = await connect(isMain), PV = `[...document.querySelectorAll('iframe')].map(f=>f.contentWindow).find(w=>/pv=1/.test(w.location.search))`;
let bad = 0; const ok = (name, pass, d) => { if (!pass) bad++; console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(d)); };
await m.ev(`(async()=>{if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();vpInp.mode(false);vpLayers.setLayout('layers',true);
  let b=await(await fetch('assets/visuals/flash-slow.mp4')).blob();await vpLayers.importFiles([new File([b],'Effects test.mp4',{type:'video/mp4'})],0,2);
  vpEffects.clear(0,2);vpEffects.add(0,2,'huesat');vpLayers.triggerColumn(2);return 1})()`);
await sleep(2500);
// draws and new frames in 2 s, in window w
const count = w => `(async w=>{let R=w.vfxRun,n=0,f=0,v=[...w.document.querySelectorAll('#vpLayers video')].find(v=>v.dataset.loopId);
  w.vfxRun=function(){n++;return R.apply(this,arguments)};let q=()=>v?v.getVideoPlaybackQuality().totalVideoFrames:0,q0=q();
  await new Promise(r=>setTimeout(r,2000));w.vfxRun=R;f=q()-q0;let c=v?.__fxc,t=c?.at;await new Promise(r=>setTimeout(r,300));return{draws:n,frames:f,shared:!!c?.__got,moves:c?.at>t}})(${w})`;
const each = r => r.frames > 20 && r.draws >= r.frames * .8 && r.draws <= r.frames * 1.2 + 3;
let r = await m.ev(count('window')); ok('Output closed: one draw for each frame', each(r), r);
await m.ev(`openProjectOutput();1`); await sleep(4500);
const o = await connect(isOut);
const [a, b, c] = await Promise.all([o.ev(count('window')), m.ev(count(PV)), m.ev(`(async()=>{let R=window.vfxRun,n=0;window.vfxRun=function(){n++;return R.apply(this,arguments)};await new Promise(r=>setTimeout(r,2500));window.vfxRun=R;return n})()`)]);
ok('Project Output: one draw for each frame', each(a), a); ok('Preview: shows the pictures Output drew, draws none itself', b.shared && b.moves && b.draws === 0, b); ok('Main window: none while Project Output is open', c === 0, c);
await o.ev(`document.querySelectorAll('#vpLayers video').forEach(v=>v.dataset.loopId&&v.pause());1`); await sleep(300);
r = await o.ev(count('window')); ok('Paused loop: about 10 draws a second', r.draws >= 10 && r.draws <= 24, r);
await o.ev('setTimeout(()=>window.close(),20);1'); await m.ev(`vpEffects.clear(0,2);1`);
process.exit(bad ? 1 : 0);

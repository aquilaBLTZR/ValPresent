// Batch V (2.0.15): the lyric motions Tracking In / Tracking Out (letters closing in / spreading out), the Movement speed slider,
// the Wave movement, LAYERS columns that change at once (clips kept ready, all layers in the same frame), and line changes while
// vPresenter is minimized (lyrics run from a phone or MIDI). Song text from the bundled library.
import fs from 'fs';
import path from 'path';
import { connect, isMain, isOut, sleep, rec, saveResults, targets, DIR } from './bt.mjs';
import { startBrowser, OVERLAY_PORT } from './overlay.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
for (const t of (await targets()).filter(t => t.type === 'page' && isOut(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); }
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
await ev(`vlibAdd('V Motion',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
await ev(`if(S.vjLayout==='layers')vpLayers.setLayout('single');if(!lyricsVisible)showLyrics();showLyric(1);openProjectOutput();1`); await sleep(3000);
let o = await connect(isOut);
const style = async s => { await ev(`Object.assign(S.style,${J(s)});applyStyle();renderLyricMotionControls();save();1`); await sleep(250); };
const base = { font: 'Montserrat', size: 100, x: 0, y: 0, glow: false, outlineSize: 0, in: 'FADE', out: 'FADE', revealIn: 'FULL', revealOut: 'FULL', inDur: 300, outDur: 300, movement: 'STILL', movSpeed: 1 };
const next = () => ev(`showLyric((S.live+1)%song().lines.length);1`);
// the width of the line, first letter to last, on every frame until ms have passed (null while the letters are not split up)
const widths = (c, ms) => c.ev(`new Promise(done=>{let a=[],t0=performance.now();const f=now=>{let t=$('#outputText'),l=[...t.querySelectorAll('.lyric-split-face .lyric-piece')],w=null;
  if(l.length>4){let b=l.map(e=>e.getBoundingClientRect());w=Math.max(...b.map(x=>x.right))-Math.min(...b.map(x=>x.left))}
  a.push([Math.round(now-t0),t.textContent,w===null?null:Math.round(w*10)/10,Math.round(t.getBoundingClientRect().width*10)/10]);if(now-t0<${ms})requestAnimationFrame(f);else done(JSON.stringify(a))};requestAnimationFrame(f)})`).then(JSON.parse);
const br = await startBrowser({ cdpPort: 9356, profile: path.join(DIR, 'results', '.v-web') });
let pages = [];
// V7 minimizes the main window: the batches after this one need it back
const restore = async () => { await ev(`vpDesktop.win.action('maximize').then(()=>1)`); await sleep(800); const h = await ev(`document.hidden`); if (h) console.error('The main window is still minimized'); return !h; };
try {
  await style(base); await next(); await sleep(1200);

  // V1 Tracking In as the transition in, Tracking Out as the transition out
  await style({ in: 'TRACKING IN', out: 'TRACKING OUT', inDur: 700, outDur: 500 }); await sleep(200);
  let p = widths(o, 1900); await sleep(60); await next(); let a = await p;
  const split = w => { const first = w[0][1], out = w.filter(x => x[1] === first && x[2]), inn = w.filter(x => x[1] !== first && x[2]); return { out: out.map(x => x[2]), inn: inn.map(x => x[2]) }; };
  let s = split(a); const grow = q => q[q.length - 1] / q[0];
  const v1 = s.out.length > 8 && s.inn.length > 8 && grow(s.out) > 1.12 && grow(s.inn) < 0.9;
  const lastSteps = s.inn.slice(-6), jump = Math.max(...lastSteps.slice(1).map((x, i) => Math.abs(x - lastSteps[i])));
  rec('V1', 'Tracking: with Tracking Out the letters of the old line spread out as it leaves; with Tracking In those of the new one come in from apart and close up to their places, ending without a jump', v1 && jump < 6, J({ outGrow: grow(s.out), inShrink: grow(s.inn), jump }));

  // V2 the other way round
  await style({ in: 'TRACKING OUT', out: 'TRACKING IN' }); p = widths(o, 1900); await sleep(60); await next(); a = await p; s = split(a);
  const tiles = await ev(`JSON.stringify(['in','out'].map(k=>[...document.querySelectorAll('#lyricMotionControls [data-motion='+k+']')].filter(b=>/^TRACKING (IN|OUT)$/.test(b.dataset.value)).length))`);
  rec('V2', 'The other way round too: Tracking Out as the transition in opens the letters up to their places, Tracking In as the transition out closes them together; both are offered for in and out', s.out.length > 8 && s.inn.length > 8 && grow(s.out) < 0.92 && grow(s.inn) > 1.08 && tiles === '[2,2]', J({ outShrink: grow(s.out), inGrow: grow(s.inn), tiles }));

  // V3 Movement speed: Zoom In twice as fast at 2x, half as fast at 0.5x, changed while it runs without a jump; double-click = 1x; off on STILL
  const scale = c => c.ev(`Number(getComputedStyle($('#outputText')).scale)||1`);
  const speedOf = async v => { await style({ ...base, movement: 'ZOOM IN', movSpeed: v }); await next(); await sleep(1000); return JSON.parse(await o.ev(`(async()=>{let z=$('#outputText').__lyricZoomState.animation,g=()=>Number(getComputedStyle($('#outputText')).scale)||1,a=g(),c=z.currentTime,t=performance.now();await new Promise(r=>setTimeout(r,900));return JSON.stringify([(z.currentTime-c)/(performance.now()-t),g()-a])})()`)); };/* how fast its clock runs, how much larger the line got */
  const half = await speedOf(0.5), one = await speedOf(1), two = await speedOf(2);
  const live = await o.ev(`(async()=>{let g=()=>Number(getComputedStyle($('#outputText')).scale)||1,a=[],t0=performance.now();return await new Promise(done=>{const f=now=>{a.push(g());if(now-t0<900)requestAnimationFrame(f);else done(Math.max(...a.slice(1).map((x,i)=>Math.abs(x-a[i]))))};requestAnimationFrame(f);window.opener.document.getElementById('movSpeed').value=20;window.opener.document.getElementById('movSpeed').dispatchEvent(new window.opener.Event('input',{bubbles:true}))})})()`);
  const four = await ev(`JSON.stringify([S.style.movSpeed,$('#movSpeedValue').textContent])`);
  await ev(`$('#movSpeed').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));1`); const reset = await ev(`S.style.movSpeed`);
  await style({ movement: 'STILL' }); const off = await ev(`$('#movSpeed').disabled`);
  rec('V3', 'Movement speed: Zoom In runs half as fast at 0.5×, twice as fast at 2×; moving the slider while a line zooms changes its speed at once without a jump (up to 4×); a double-click goes back to 1×; off on Still',
    Math.abs(half[0] - 0.5) < 0.05 && Math.abs(one[0] - 1) < 0.1 && Math.abs(two[0] - 2) < 0.2 && half[1] > 0 && half[1] < one[1] && one[1] < two[1] && live < 0.01 && JSON.parse(four)[0] === 4 && reset === 1 && off === true, J({ half, one, two, live, four, reset, off }));

  // V4 the speed and the new motions are saved with songs and lyrics files, and values out of range are put right
  const rt = JSON.parse(await ev(`JSON.stringify((()=>{let c=cleanStyle({...S.style,movSpeed:99,movement:'WAVE',in:'TRACKING IN',out:'TRACKING OUT'}),d=cleanStyle({...S.style,movSpeed:'x',movement:'SPIN',in:'NOPE'});return{a:[c.movSpeed,c.movement,c.in,c.out],b:[d.movSpeed,d.movement,STYLE_MOTIONS.includes(d.in)]}})())`));
  await style({ in: 'TRACKING IN', out: 'TRACKING OUT', movement: 'WAVE', movSpeed: 2 }); await ev(`location.reload();1`).catch(() => {}); await sleep(3500); m.close(); m = await connect(isMain); await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
  const kept = await ev(`JSON.stringify([S.style.in,S.style.out,S.style.movement,S.style.movSpeed])`);
  rec('V4', 'Tracking, Wave and the movement speed are kept after a restart; a speed out of range is limited to 4×, a broken one becomes 1×, an unknown movement or transition is replaced', J(rt.a) === J([4, 'WAVE', 'TRACKING IN', 'TRACKING OUT']) && rt.b[0] === 1 && rt.b[1] === 'STILL' && rt.b[2] === true && kept === J(['TRACKING IN', 'TRACKING OUT', 'WAVE', 2]), J({ rt, kept }));
  await ev(`if(vpPlaylistManager.isOpen())vpPlaylistManager.close();openProjectOutput();1`); await sleep(2500); o.close(); o = await connect(isOut);

  // V5 Wave: the picture of the line keeps moving (Project Output and the Lyrics Output page), at a good frame rate; not a second time in the main window; stops on STILL; plain subtitles keep still
  await style({ ...base, movement: 'WAVE', movSpeed: 1, size: 130 });
  for (const n of ['overlay', 'subtitle']) { const c = await br.openWindow(`http://127.0.0.1:${OVERLAY_PORT}/${n}`); pages.push(c); }
  await sleep(1500); await next(); await sleep(2500);
  const pic = async c => { const r = await c.call('Page.captureScreenshot', { format: 'png' }); return r.result.data; };
  const on = c => c.ev(`JSON.stringify([$('#outputText').classList.contains('vp-wave'),!!document.getElementById('vpWave')&&Math.max(0,...[...document.querySelectorAll('#vpWave feDisplacementMap')].map(e=>+e.getAttribute('scale')))>1])`);
  const moves = async c => { const x = await pic(c); await sleep(500); return x !== await pic(c); };
  const w = { out: [await on(o), await moves(o)], web: [await on(pages[0]), await moves(pages[0])], sub: [await on(pages[1]), await moves(pages[1])], main: await ev(`$('#outputText').classList.contains('vp-wave')&&!document.body.classList.contains('vp-proxy-on')`) };
  const fps = await o.ev(`new Promise(r=>{let n=0,t0=performance.now();const f=t=>{n++;if(t-t0>1200)r(Math.round(n/(t-t0)*1000));else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
  await ev(`document.querySelector('#lyricMotionControls [data-motion=movement][data-value=STILL]').click();1`); await sleep(1800);
  const still = [await on(o), await moves(o)], T = '[true,true]';
  rec('V5', 'Wave: the line ripples on Project Output and the Lyrics Output page, at 30 frames a second or more, only once in the main window (its preview shows the output); Still stops it; a plain subtitle does not move', w.out[0] === T && w.out[1] && w.web[0] === T && w.web[1] && w.sub[1] === false && JSON.parse(w.sub[0])[0] === false && w.main === false && fps >= 30 && JSON.parse(still[0])[0] === false && still[1] === false, J({ w, fps, still }));

  // V6 LAYERS: the clips of the next column are ready before it is played, and all layers change in the same frame
  const cols = ['#1d4ed8', '#b91c1c', '#15803d', '#7e22ce', '#d97706', '#0891b2'];
  for (const [i, c] of cols.entries()) await ev(`__addLoop('V ${i + 1}.mp4','${c}')`);
  await ev(`(()=>{vpLayers.setLayout('layers');while(S.comp.layers.length<2)vplAddLayer();while(S.comp.cols<3)vplInsertColumn(S.comp.cols);let id=n=>S.vjLoops.find(l=>l.name.startsWith('V '+n)).id;for(let c=0;c<3;c++)for(let l=0;l<2;l++)vplSetCell(l,c,id(c*2+l+1));S.comp.layers[1].opacity=.6;vplCommit();S.transition='FADE';vplTriggerColumn(0);return 1})()`); await sleep(3500);
  const col = async c => { const q = o.ev(`new Promise(done=>{let old=new Set([...document.querySelectorAll('#vpLayers video')].filter(v=>+getComputedStyle(v).opacity>.05).map(v=>v.dataset.loopId)),seen=[],t0=performance.now();const f=now=>{document.querySelectorAll('#vpLayers .vpl-layer').forEach((w,i)=>{if(seen[i]===undefined)w.querySelectorAll('video').forEach(v=>{if(v.dataset.loopId&&!old.has(v.dataset.loopId)&&+getComputedStyle(v).opacity>.01)seen[i]=performance.timeOrigin+now})});if(now-t0<1800)requestAnimationFrame(f);else done(JSON.stringify(seen))};requestAnimationFrame(f)})`); await sleep(120); const t = await ev(`(()=>{let t=performance.timeOrigin+performance.now();vplTriggerColumn(${c});return t})()`); return JSON.parse(await q).map(x => Math.round(x - t)); };
  const ready = await o.ev(`(()=>{let n=[...VPLP.map.values()].filter(e=>e.v&&e.v.readyState>=2).length;return n})()`);
  const runs = []; for (const c of [1, 2, 0]) { runs.push(await col(c)); await sleep(900); }
  const okRun = r => r.length === 2 && r.every(x => x < 400) && Math.abs(r[0] - r[1]) < 1;
  rec('V6', 'LAYERS: clips of the other columns are loaded and waiting, and a column change starts on every layer in the same frame, within 0.4 s of the click', ready >= 2 && runs.every(okRun), J({ ready, 'ms after the click, per layer': runs }));
  await ev(`vpLayers.setLayout('single');1`); await sleep(500);

  // V7 vPresenter minimized: lines still change on time on Project Output (they never came before), Hide and Show work
  await style({ ...base, inDur: 400, outDur: 400 }); await next(); await sleep(1200);
  await ev(`vpDesktop.win.action('minimize');1`); await sleep(1500);
  const hidden = await ev(`document.hidden`);
  const change = async st => { await style(st); await sleep(900); const q = o.ev(`(async()=>{let a=$('#outputText').textContent,t0=performance.now();while(performance.now()-t0<4000){if($('#outputText').textContent!==a)return performance.timeOrigin+performance.now();await new Promise(r=>setTimeout(r,8))}return 0})()`); await sleep(100); const t = await ev(`(()=>{let t=performance.timeOrigin+performance.now();showLyric((S.live+1)%song().lines.length);return t})()`); const e = await q; await sleep(700); return e ? Math.round(e - t) : 'never'; };
  const mn = { fade: await change({}), letters: await change({ revealIn: 'CHARACTER', revealOut: 'CHARACTER' }), blur: await change({ in: 'BLUR', out: 'BLUR' }), tracking: await change({ in: 'TRACKING IN', out: 'TRACKING OUT' }) };
  await ev(`hideLyrics();1`); await sleep(1200); const hid = [await ev(`lyricsVisible`), await o.ev(`Number(getComputedStyle($('#outputText')).opacity)`)];
  await ev(`showLyrics();1`); await sleep(1200); const shown = await o.ev(`Number(getComputedStyle($('#outputText')).opacity)`);
  // MIDI faders and VJ loops there too (SINGLE, and LAYERS on the output)
  await ev(`changeVJLoop(1);1`); await sleep(1300); await ev(`changeVJLoop(2);1`); await sleep(1300); const loop = [await ev(`S.liveLoop`), await o.ev(`activeVJId()`) === await ev(`S.vjLoops[1].id`)];
  await ev(`vpLayers.setLayout('layers');vplTriggerColumn(1);vpmiFader('fader.L2.opacity',.35,0);1`); await sleep(1300); const fader = [await ev(`S.comp.layers[1].opacity`), await o.ev(`Math.round(Number(getComputedStyle(document.querySelectorAll('#vpLayers .vpl-layer')[1]).opacity)*100)/100`)];
  await ev(`vpLayers.setLayout('single');1`);
  rec('V7', 'With vPresenter minimized (run from a phone or MIDI) the next line comes on time on Project Output with every kind of transition, Hide and Show finish, the VJ loop changes and a MIDI fader sets a layer\'s opacity', loop[0] === 2 && loop[1] && fader[0] === 0.35 && fader[1] === 0.35 && hidden === true && Object.values(mn).every(x => typeof x === 'number' && x > 300 && x < 800) && hid[0] === false && hid[1] === 0 && shown === 1, J({ hidden, 'ms to the next line': mn, hid, shown, loop, fader }));
} catch (e) { rec('V0', 'Motion checks ran', false, String(e && e.stack || e)); }
finally {
  for (const c of pages) c.close(); br.stop();
  await restore();
  await style(base).catch(() => {});
  await o.ev('setTimeout(()=>window.close(),20);1').catch(() => {}); o.close();
}
saveResults('resV.json');
m.close();
process.exit(0);

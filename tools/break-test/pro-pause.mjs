// vPresenter Pro 1.5: paused inputs, every type, in Output and Preview. Run against a running TEST copy only (it changes the open song):
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-pause.mjs <folder with h1.mp4, h2.mp4, v1.vpc> [--ndi: "ProClock" of the skill's ndi-source.cjs is running]
import { connect, isMain, isOut, targets, sleep } from './bt.mjs';
const NDI = process.argv.includes('--ndi'), DIR = process.argv[2].replace(/\\/g, '/').replace(/\/?$/, '/'), PORT = +process.env.PORT || 9371;
const m = await connect(isMain, PORT), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(await (${s})))()`));
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, v ? '' : JSON.stringify(x ?? '')); };
await ev(`(async()=>{vpPlaylistManager.close();vpWalkthrough.stop();if(S.songs.length<2){S.songs=VPRESENTER_LIBRARY.filter(s=>s.lines.length>4).slice(0,2).map(s=>({name:s.title,lines:[s.title,...s.lines.filter(Boolean)]}));S.song=0;restoreSongSettings(0);save();render()}
 for(const n of['h1.mp4','h2.mp4','v1.vpc'])if(!S.vjLoops.some(l=>l.name.startsWith(n.slice(0,2)))){let u=await vpDesktop.readFile('${DIR}'+n);await vp20AddLoops([new File([u],n,{type:n.endsWith('mp4')?'video/mp4':''})])}})()`);
await ev(`window.L=n=>S.vjLoops.find(l=>l.name.startsWith(n)).id;vpInp.mode(false);S.inp.ov.forEach(o=>o.id=null);S.inp.pgm='in-layers';S.inp.pv='in-blank';[...S.inp.list].forEach(x=>{delete x.psd;delete x.pst;if(x.id!=='in-layers'&&x.id!=='in-blank')vpInp.remove(x.id)});(()=>{let C=vplDefaultComp();C.layers[0].cells[0]=L('h2');C.layers[0].cells[1]=L('h1');S.comp=vplClean(C);S.comp.fx={};vplCommit()})();vpLayers.triggerColumn(0);vpInp.mode(true);1`);
const isO = t => isOut(t.url) && t.type === 'page' && !/pv=1|rec=/.test(t.url); if (!(await targets(PORT)).some(isO)) { await ev('openProjectOutput();1'); await sleep(4500); }
const o = await connect(u => isOut(u) && !/pv=1|rec=/.test(u), PORT);
// the picture an input shows in a window, small; how far two pictures are apart (0..255)
const PIC = `(w,src)=>{let v=w.vpInpVid?.(src);if(!v)return null;let c=new OffscreenCanvas(48,27),x=c.getContext('2d');x.drawImage(v.__fxc||v,0,0,48,27);return[...x.getImageData(0,0,48,27).data]}`;
const PV = `[...document.querySelectorAll('iframe')].map(f=>f.contentWindow).find(w=>{try{return /pv=1/.test(w.location.search)}catch(e){}})`;
const pic = (src, pv) => pv ? J(`(${PIC})(${PV},${JSON.stringify(src)})`) : o.ev(`JSON.stringify((${PIC})(window,${JSON.stringify(src)}))`).then(JSON.parse);
const far = (a, b) => a && b ? a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length : 999;
const moves = async (src, pv, ms = 700) => { const a = await pic(src, pv); await sleep(ms); return far(a, await pic(src, pv)); };
const add = async src => { await ev(`vpInp.add([${JSON.stringify(src)}]);1`); return ev(`S.inp.list.at(-1).id`); };
const show = async id => { await ev(`vpInp.cut('${id}');vpInp.preview('${id}');1`); await sleep(1500); };
// every type that moves
async function type(name, src, live) {
  const id = await add(src); await show(id); await sleep(live ? 2500 : 300);
  const play0 = await moves(src); await ev(`vpInp.pause('${id}')`); await sleep(live ? 2200 : 500);
  const a = await pic(src), p = await pic(src, true), still = await moves(src, false, 1200), stillP = await moves(src, true, 300);
  ok(`${name}: moves, then stands still in Output`, play0 > .3 && still < .3, [play0, still]);
  ok(`${name}: the same picture in Preview`, stillP < .3 && far(a, p) < 4, [stillP, far(a, p)]);
  ok(`${name}: the picture is not empty`, a && a.some((x, i) => i % 4 < 3 && x > 12), a?.slice(0, 8));
  if (live) ok(`${name}: the source is closed`, !(await J('vpFeeds.open()')).includes(src));
  // away and back: a new video of it stands on the same picture
  await ev(`vpInp.cut('in-blank');vpInp.preview('in-blank');1`); await sleep(1200); await show(id);
  // 1.6: a video that comes to Output plays, from where it stood; a source stays as it was
  if (!live && await ev(`!S.inp.list.find(x=>x.id==='${id}').psd`)) { ok(`${name}: comes back playing`, await moves(src) > .3); return id; }
  ok(`${name}: comes back on the same picture`, far(a, await pic(src)) < 4, far(a, await pic(src)));
  const step = await J('vpHistory.state?.()??null'); await ev(`vpInp.pause('${id}')`); await sleep(live ? 3500 : 700);
  ok(`${name}: goes on`, await moves(src) > .3 && await moves(src, true) > .3, [await moves(src), await moves(src, true)]);
  return id;
}
const v = await type('MP4', await ev(`L('h1')`)), vsrc = await ev(`L('h1')`);
// goes on from where it stood, not from the start
await show(v); await ev(`vpInp.quick('${v}');1`); await sleep(1800); await ev(`vpInp.pause('${v}')`); await sleep(400); const t0 = await o.ev(`vpInpVid(${JSON.stringify(vsrc)}).currentTime`); await sleep(800); await ev(`vpInp.pause('${v}')`); await sleep(300); const t1 = await o.ev(`vpInpVid(${JSON.stringify(vsrc)}).currentTime`);
ok('MP4: goes on from where it stood', t0 > 1 && t1 >= t0 - .05 && t1 - t0 < 1.2, [t0, t1]);
await ev(`vpInp.pause('${v}')`); await sleep(400); await ev(`vpInp.quick('${v}');1`); await sleep(700); ok('Quick Play ends the pause, from the first frame', !(await ev(`!!S.inp.list.find(x=>x.id==='${v}').psd`)) && await o.ev(`(v=>!v.paused&&v.currentTime<1.4)(vpInpVid(${JSON.stringify(vsrc)}))`));
await type('VPC', await ev(`L('v1')`));
const title = await ev(`(async()=>{const b=(n,x)=>'<Rectangle Name="r'+n+'" />';let g=await vpGtTitle();return vpFeeds.title.add(new File([g],'Lyric title.gtzip'))})()`);
{ const id = await add(title); await show(id); await ev(`vpInp.pause('${id}')`); await sleep(2500); ok('title: paused and closed', !(await J('vpFeeds.open()')).includes(title) && await ev(`!!vpFeeds.stream('${title}')`)); await ev(`vpInp.pause('${id}')`); await sleep(2500); ok('title: open again', (await J('vpFeeds.open()')).includes(title)); }
if (NDI) { const n = await ev(`(async()=>{for(let i=0;i<20;i++){let r=await vpDesktop.feeds.ndiList(''),x=(r.list||[]).find(x=>/ProClock/.test(x.name));if(x)return x.name;await new Promise(r=>setTimeout(r,500))}return ''})()`); ok('NDI: test source there', !!n);
  if (n) { const src = await ev(`(()=>{let id='feed-'+vplUid();vpFeeds.load([...S.feeds.src,{id,kind:'ndi',name:'NDI',dev:${JSON.stringify(n)},fps:60}],true);return S.feeds.src.at(-1).id})()`); await type('NDI', src, true); } }
// colour with a moving effect
{ const src = await ev(`(()=>{let id='feed-'+vplUid();vpFeeds.load([...S.feeds.src,{id,kind:'color',name:'Colour',color:'#20c040'}],true);return S.feeds.src.at(-1).id})()`), id = await add(src); await show(id);
  ok('Color: can be paused', await ev(`vpInp.pause('${id}').then(()=>S.inp.list.find(x=>x.id==='${id}').psd===true)`)); await sleep(300); const a = await pic(src); ok('Color: stays on', a && a[1] > 100, a?.slice(0, 4)); }
// Presentation: the loops stand, the lyrics go on; a clip played meanwhile stands too
{ await show('in-layers'); const all = `[...VPL.map.values()].flatMap(s=>s.vids).filter(v=>v.dataset.loopId).map(v=>[v.paused,+v.currentTime.toFixed(3)])`, get = async () => JSON.parse(await o.ev(`JSON.stringify(${all})`));
  const r0 = await get(); await ev(`vpInp.pause('in-layers')`); await sleep(500); const a = await get(); await sleep(700); const b = await get(); ok('Presentation: the loops stand', r0.some(x => !x[0]) && a.length && a.every(x => x[0]) && JSON.stringify(a) === JSON.stringify(b), [r0, a, b]);
  await ev(`vpPickLyric(1);if(!S.visible)toggleLyric?.();1`).catch(() => {}); await sleep(900); ok('Presentation: the lyric still changes', await ev(`S.live===1`));
  await ev(`vpLayers.triggerColumn(1);1`); await sleep(1500); const c = await get(); ok('Presentation: a new clip stands on its first picture', c.length && c.every(x => x[0] && x[1] < .3), c);
  await ev(`vpInp.pause('in-layers')`); await sleep(700); ok('Presentation: goes on', (await get()).some(x => !x[0] && x[1] > .2), await get()); }
// it is not a change of the project: no undo step
{ await ev(`vpHistory.flush?.();1`); const u = `document.querySelector('#vpUndo,[data-undo]')?.disabled+'|'+JSON.stringify(vpHistory.info?.()??vpHistory.size?.()??null)`, a = await ev(u); await ev(`vpInp.pause('${v}')`); await ev(`vpHistory.flush?.();1`); await sleep(1200); ok('no undo step', a === await ev(u), [a, await ev(u)]);
  await ev(`vpInp.pause('${v}',true)`); await ev(`saveFlush?.();1`); ok('kept with the project', await ev(`S.inp.list.find(x=>x.id==='${v}').psd===true&&vpInp.clean(JSON.parse(JSON.stringify(S.inp))).list.find(x=>x.id==='${v}').psd===true`)); }
// the buttons
{ const q = `.inp-i[data-id="${v}"],[data-id="${v}"]`; await show('in-layers'); ok('tile says PAUSED', await ev(`/PAUSED/.test(document.querySelector('#vpInputsPanel').textContent)`)); await ev(`document.querySelector('#vpInputsPanel [data-i=pause].on').click();1`); await sleep(400); ok('the button on the tile plays it', await ev(`!S.inp.list.find(x=>x.id==='${v}').psd`));
  await ev(`document.querySelector('[data-i=rest]').click();1`); await sleep(1500); const l = await J(`S.inp.list.map(x=>[x.kind,x.id===S.inp.pgm||x.id===S.inp.pv,!!x.psd])`); ok('PAUSE OTHERS: what shows plays, the clips wait', l.every(x => !x[1] || !x[2]) && l.filter(x => x[0] === 'clip' && !x[1]).some(x => x[2]), l);
  await ev(`document.querySelector('[data-i=rest]').click();1`); await sleep(500); ok('PLAY ALL: what PAUSE OTHERS stopped plays again', await ev(`!S.inp.list.find(x=>x.id==='${v}').psd`)); }
const er = m.logs?.filter(l => /error/i.test(JSON.stringify(l)) && !/favicon/.test(JSON.stringify(l))) || []; ok('no errors', !er.length, er.slice(0, 4));
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);

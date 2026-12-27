// vPresenter Pro 1.1: sources in the layers, Clip Settings, Space, movable panels, Input mode. Run against a running TEST copy only (it changes the open song):
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-inputs.mjs
import { connect, isMain, isOut, sleep } from './bt.mjs';
const PORT = +process.env.PORT || 9371, m = await connect(isMain, PORT), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`JSON.stringify(${s})`));
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, v ? '' : JSON.stringify(x ?? '')); };
const right = (l, c) => ev(`document.querySelector('#vplGrid .vpl-cell[data-layer="${l}"][data-col="${c}"] .vpl-hit').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:700,clientY:500,button:2}))`);
const click = q => ev(`document.querySelector(${JSON.stringify(q)}).click()`);
await ev(`vpPlaylistManager.close();vpInp.mode(false);S.proLive=false;S.inp.ov.forEach(o=>o.id=null);[...S.inp.list].forEach(x=>{if(x.id!=='in-layers'&&x.id!=='in-blank'){S.inp.pgm='in-layers';vpInp.remove(x.id)}});S.inp.pgm='in-layers';S.inp.pv='in-blank';(()=>{let C=vplDefaultComp();C.layers[0].cells[0]=S.vjLoops[0].id;C.layers[0].cells[1]=S.vjLoops[1].id;S.comp=vplClean(C);vplCommit()})()`);
let d;
// clips
await right(0, 0); await sleep(400); ok('right click: Preview only', (d = await J(`[proS().next.size,S.comp.layers[0].liveCol]`))[0] === 1 && d[1] === null, d);
await ev(`vpClip.edit(0,0,o=>{o.op=40;o.mask={s:'ellipse',x:0,y:0,w:50,h:50,f:10}});document.activeElement.blur()`); await m.key(' '); await sleep(700);
ok('Space: to Output with its settings', (d = await J(`[S.comp.layers[0].liveCol,vplPayload().layers[0].cs]`))[0] === 0 && d[1]?.op === 40 && d[1].mask.s === 'ellipse', d);
await ev(`vpClip.edit(0,0,o=>{o.op=90})`); ok('a change of what plays waits in Preview', (d = await J(`[vplPayload().layers[0].cs.op,proPvLayers().layers[0].cs.op]`)).join() === '40,90', d);
await ev(`S.proLive=true;vpClip.edit(0,0,o=>{o.op=70});S.proLive=false`); ok('EDIT LIVE: at once', await ev(`vplPayload().layers[0].cs.op===70`));
await ev(`vpClip.copy(0,0);vpClip.paste(0,1)`); ok('copy settings', await ev(`vplCsOf(S.comp.layers[0],1,'set').op===70`)); await ev(`vpHistory.undo()`); ok('undo', await ev(`!vplCsOf(S.comp.layers[0],1,'set')`));
// a source
await ev(`vpAddSource({layer:1,col:0},'color')`); await sleep(400); await ev(`(()=>{let i=document.querySelector('#prfDlg [data-k=color]');i.value='#20c040';i.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(400); await click('#prfDlg [data-ok]'); await sleep(300);
const src = await ev(`S.comp.layers[1].cells[0]`); ok('Add Source fills the slot', /^feed-/.test(src || ''), src);
let n = await ev(`S.feeds.src.length`); await ev(`vpAddSource({layer:1,col:1},'image')`); await sleep(200); await click('#prfDlg footer [data-x]'); ok('CANCEL leaves nothing', await ev(`S.feeds.src.length`) === n);
// Input mode
await ev(`vpInp.mode(true)`); await sleep(900); ok('Input mode: Layers in Output, Blank in Preview', (d = await J(`[INP.cur?.__id,S.inp.pv,VPL.host===INP.cur]`)).join() === 'in-layers,in-blank,true' || await ev(`outputConnected`), d);
await ev(`vpInp.add([${JSON.stringify(src)}])`); const id = await ev(`S.inp.list.at(-1).id`);
for (const tr of ['FADE', 'CUT', 'WIPE', 'SLIDE', 'ZOOM']) { await ev(`proTake('${tr}')`); await sleep(tr === 'CUT' ? 300 : 900); }
ok('five transitions: every time they change places', (d = await J(`[S.inp.pgm,S.inp.pv,document.querySelectorAll('#vpInputs>.inp-c').length]`))[0] === id && d[1] === 'in-layers' && d[2] <= 1, d);
await ev(`for(let i=0;i<9;i++)proTake(['WIPE','CUT','FADE'][i%3])`); await sleep(1200); ok('sent nine times quickly: one picture left', (d = await J(`[S.inp.pgm,INP.cur?.__id??S.inp.pgm,INP.nxt]`))[0] === d[1] && !d[2], d);
await ev(`vpInp.remove(S.inp.pgm)`); ok('the input in Output is not closed', await ev(`S.inp.list.length===3`));
await ev(`if(S.inp.pgm!=='in-layers')vpInp.cut('in-layers')`); await sleep(300); await ev(`(()=>{let t=document.querySelector('.mix-t');t.value=t.value>500?0:1000;t.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(400); ok('T-Bar', await ev(`S.inp.pv==='in-layers'`), await J(`[S.inp.pgm,S.inp.pv]`));
await ev(`vpInp.cut('in-layers');for(let k=0;k<8;k++)vpInp.overlay(k,${JSON.stringify(id)})`); await sleep(900); ok('8 overlays', await ev(`S.inp.ov.every(o=>o.id===${JSON.stringify(id)})&&(outputConnected||INP.ov.filter(Boolean).length===8)`));
await click('[data-i=ovoff]'); await sleep(800); ok('overlays off', await ev(`INP.ov.every(x=>!x)`));
// inputs in inputs, also in a circle
await ev(`(()=>{let x=vpInp.by(${JSON.stringify(id)}),b=vpInp.by('in-blank');x.mv=[{i:'in-blank',on:true}];b.mv=[{i:x.id,on:true}];vpInp.cut('in-blank')})()`); await sleep(700); ok('inputs that show each other do not run on for ever', await ev(`document.querySelectorAll('#vpInputs .inp-c').length<10`)); await ev(`vpInp.by('in-blank').mv=[];vpInp.cut('in-layers')`);
ok('one Layers input; copies are virtual', await ev(`(()=>{let v=vpInp.virtual('in-layers');let r=S.inp.list.filter(x=>x.kind==='layers'&&!x.of).length===1&&vpInp.by(v).of==='in-layers';vpInp.preview('in-blank');vpInp.remove(v);return r})()`));
await ev(`vpInp.settings(${JSON.stringify(id)},'gen')`); for (const t of ['pos', 'crop', 'look', 'mv', 'border', 'mask', 'fx', 'gen']) await click(`#inpDlg [data-tab=${t}]`); await click('#inpDlg [data-x]'); ok('every settings tab opens', await ev(`!document.querySelector('#inpDlg')`));
// a source that goes away
await ev(`vpFeeds.dialog(${JSON.stringify(src)})`); await sleep(200); await click('#prfDlg [data-del]'); await sleep(300); ok('a deleted source leaves the slot and its input', await ev(`!S.comp.layers[1].cells[0]&&!vpInp.by(${JSON.stringify(id)})`));
// panels
await ev(`vpDock.move('clip','lyrics','mid');vpDock.move('preview','layers','right')`); ok('panels move', await ev(`JSON.stringify(vpDock.tree()).includes('["lyrics","clip"]')`)); await ev(`vpDock.reset();vpInp.mode(false)`); await sleep(400);
ok('Layer mode again: the layers alone', await ev(`document.querySelector('#vpLayers').parentNode.id==='outputScreen'&&document.querySelectorAll('.inp-c').length===0`));
const err = m.logs.filter(l => /^(error|exception)/i.test(l)); ok('no errors', !err.length, err.slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);

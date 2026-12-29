// vPresenter Pro 1.6: one clock for each video and sound. Whatever output opens or closes, it goes on from where it is. Run against a running TEST copy only:
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-playhead.mjs <folder with h1-h5 .mp4, v1.vpc, tone.mp3>
import { connect, isMain, sleep } from './bt.mjs';
const DIR = process.argv[2].replace(/\\/g, '/').replace(/\/?$/, '/'), m = await connect(isMain, +process.env.PORT || 9371), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(await (${s})))()`));
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(x ?? '')); };
// seconds between two places of a clip that goes round and round
const gap = (a, b, d) => { let x = ((a - b) % d + d) % d; return x > d / 2 ? x - d : x; };
await ev(`(async()=>{if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();window.__outWin&&!__outWin.closed&&__outWin.close();vpInp.mode(true);S.inp.ov.forEach(o=>o.id=null);vpInp.cut('in-blank');vpInp.preview('in-layers');[...S.inp.list].forEach(x=>{if(x.id!=='in-layers'&&x.id!=='in-blank')vpInp.remove(x.id)});if(S.audio.m.sp){window.__sp=1;S.audio.m.sp=false;vpAudio.levels()}
 window.PVW=()=>[...document.querySelectorAll('iframe')].map(f=>f.contentWindow).find(w=>{try{return/pv=1/.test(w.location.search)}catch(e){}});
 window.addF=async(n,t)=>{await vpInp.addFiles([new File([await vpDesktop.readFile('${DIR}'+n)],n,{type:t})]);return S.inp.list.at(-1).id};
 // where a window's video of input id is, and where the clock is
 window.at=async(w,id)=>{let x=S.inp.list.find(x=>x.id===id),v=w&&w.vpInpVid?.(x.src);if(!v)return null;let q=v.__from||v,p=q.__vpc?await q.__vpc.where()/q.__vpc.fps:q.currentTime;return{t:p,c:vpInp.at(id),run:!q.paused&&!q.__pz,d:vpInp.head('pv')?.d}}})()`); await sleep(1200);
const H = k => J(`vpInp.head('${k}')`), out = `(window.__outWin&&!__outWin.closed?__outWin:null)`, at = (w, id) => J(`at(${w},'${id}')`);
for (const [name, file, type] of [['MP4', 'h3.mp4', 'video/mp4'], ['VPC', 'v1.vpc', '']]) {
  const T = name === 'MP4' ? .1 : .13, id = await ev(`addF('${file}','${type}')`); await sleep(1800);
  let p = await H('pv'); const d = p.d; ok(`${name}: added, waits on its first frame, length known`, !p.on && p.t === 0 && d > 1, p);
  await ev(`vpInp.pause('${id}')`); await sleep(2600); let a = await at('PVW()', id); ok(`${name}: play works in Preview`, a?.run && a.c > 1.8 && Math.abs(gap(a.t, a.c, d)) < T, a);
  await ev(`vpInp.cut('${id}');1`); await sleep(1300); const w1 = await at('window', id); ok(`${name}: to Output, it goes on`, w1?.run && w1.c > 3.2 && w1.c < 5.5 && Math.abs(gap(w1.t, w1.c, d)) < T, w1);
  const c0 = await ev(`[vpInp.at('${id}'),performance.now()].join()`); await ev('openProjectOutput();1'); await sleep(4500); let o = await at(out, id), c1 = (await ev(`[vpInp.at('${id}'),performance.now()].join()`)).split(',').map(Number), c = c0.split(',').map(Number);
  ok(`${name}: Project Output opens, it goes on`, o?.run && Math.abs(gap(c1[0] - c[0], (c1[1] - c[1]) / 1000, d)) < .25 && Math.abs(gap(o.t, o.c, d)) < T, [o, gap(c1[0] - c[0], (c1[1] - c[1]) / 1000, d)]);
  if (name === 'MP4') {
    // the other outputs: VJ Loop Output, and a recording's window (their pictures may be Output's own)
    await ev(`window.__vj=vpOpenVJOutput()||null;1`).catch(() => {}); await sleep(3500);
    const vj = await J(`(async()=>{let l=[];for(const[v]of[[__outWin.vpInpVid(S.inp.list.find(x=>x.id==='${id}').src)]])l.push(v.currentTime);return l})()`); ok('MP4: VJ Loop Output opens, Output is not disturbed', vj.length === 1 && Math.abs(gap(vj[0], await ev(`vpInp.at('${id}')`), d)) < .15, vj);
    // the slider: Output jumps, sound and Preview with it
    await ev(`(()=>{let r=document.querySelector('.stage .pro-tl input');r.value=2;r.dispatchEvent(new Event('input'));1})()`); await sleep(400); let g = await at(out, id); ok('slider held: Output stands on that picture', !g.run && Math.abs(g.t - 2) < .06, g);
    await ev(`document.querySelector('.stage .pro-tl input').dispatchEvent(new Event('change'));1`); await sleep(1000); g = await at(out, id); ok('slider let go: it plays on from there', g.run && g.t > 2.5 && g.t < 3.3, g);
  }
  await ev(`(()=>{let w=__outWin;w.close()})()`); await sleep(2500); a = await at('window', id); const c2 = (await ev(`[vpInp.at('${id}'),performance.now()].join()`)).split(',').map(Number); ok(`${name}: Project Output closes, it goes on`, a?.run && Math.abs(gap(a.t, a.c, d)) < T, [a, d]);
  await ev(`vpInp.cut('in-blank');vpInp.preview('${id}');1`); await sleep(1500); p = await H('pv'); const p1 = p; await sleep(700); p = await H('pv'); ok(`${name}: it left Output: it stops where it was`, !p.on && p.t === p1.t && p.t > .05, p);
  await ev(`vpInp.cut('${id}');1`); await sleep(1000); a = await H('out'); ok(`${name}: back to Output: it goes on by itself`, a.on && Math.abs(gap(a.t, p.t + .9, d)) < .4, [p.t, a.t]);
  await ev(`vpInp.quick('${id}');1`); await sleep(900); a = await H('out'); ok(`${name}: Quick Play: from the first frame`, a.on && a.t < 1.1, a.t);
  // once: ends on its last frame, and Play starts again
  await ev(`S.inp.list.find(x=>x.id==='${id}').loop=false;vpInp.seek('${id}',${d - 1.2},false);1`); await sleep(2300); a = await H('out'); const e = await at('window', id); ok(`${name}: once: stands at its end`, !a.on && Math.abs(a.t - d) < .1 && !e.run, [a, e]);
  await ev(`vpInp.pause('${id}')`); await sleep(900); a = await H('out'); ok(`${name}: Play after the end: from the start`, a.on && a.t < 1.2 && a.t > .3, a.t); await ev(`delete S.inp.list.find(x=>x.id==='${id}').loop;vpInp.cut('in-blank');1`); await sleep(1300);
}
{ // a first showing loses nothing of the beginning
  const id = await ev(`addF('h4.mp4','video/mp4')`); await sleep(1500); const r = await J(`(async()=>{vpInp.cut('${id}');let s=S.inp.list.find(x=>x.id==='${id}').src,first=null;for(let i=0;i<120;i++){await new Promise(r=>requestAnimationFrame(r));let v=vpInpVid(s);if(v&&!v.paused&&v.currentTime>0){first=v.currentTime;break}}await new Promise(r=>setTimeout(r,600));return[first,vpInpVid(s).currentTime]})()`); ok('MP4: shown for the first time, it starts at its first frame', r[0] != null && r[0] < .06 && r[1] > .4, r); }
{ // sound
  const id = await ev(`addF('tone.mp3','audio/mpeg')`); await sleep(1200); let p = await H('pv'); ok('MP3: waits at its start, length known', !p.on && p.t === 0 && p.d > .5, p); await ev(`S.audio.l.at(-1).loop=true;vpAudio.el(S.audio.l.at(-1).id).loop=true;vpInp.pause('${id}')`); await sleep(1200); p = await H('pv'); ok('MP3: Play in Preview', p.on && p.t > .1, p.t);
  // every jump of the sound is noted from here on
  await ev(`(()=>{let e=vpAudio.el(S.audio.l.at(-1).id);window.__j=[];e.addEventListener('seeking',()=>__j.push('seek '+e.currentTime.toFixed(2)));e.addEventListener('pause',()=>__j.push('pause'));e.addEventListener('emptied',()=>__j.push('emptied'))})()`);
  await ev(`vpInp.cut('${id}');1`); await sleep(900); await ev('openProjectOutput();1'); await sleep(4000); await ev(`__outWin.close();1`); await sleep(1500); const j = await J('__j'); let a = await H('out'); ok('MP3: to Output, Project Output opens and closes: it plays on', a.on && !j.some(x => x === 'pause' || x === 'emptied' || x.startsWith('seek') && +x.slice(5) > .1), j);
  await ev(`vpInp.seek('${id}',.4,true);1`); await sleep(300); p = await H('out'); await ev(`vpInp.seek('${id}',.4,false);1`); await sleep(250); a = await H('out'); ok('MP3: the slider', !p.on && Math.abs(p.t - .4) < .05 && a.on, [p, a.t]); await ev(`vpInp.cut('in-blank');1`); await sleep(900); }
{ // the layers: a clip that plays goes on when Project Output opens and closes
  await ev(`(async()=>{let l=await vp20AddLoops([new File([await vpDesktop.readFile('${DIR}h5.mp4')],'h5.mp4',{type:'video/mp4'})]);let C=vplDefaultComp();C.layers[0].cells[0]=S.vjLoops.find(l=>/^h5/.test(l.name)).id;S.comp=vplClean(C);vplCommit();vpLayers.triggerColumn(0);vpInp.cut('in-layers')})()`); await sleep(5000);
  const L = w => J(`(async()=>{let w=${w},l=await w.vplSpots();return[l[0]?.[2]??null,performance.now(),w.document.querySelector('#vpLayers video[data-loop-id]')?.duration]})()`); const a = await L('window'); await ev('openProjectOutput();1'); await sleep(4000); const b = await L('__outWin'); ok('layers: Project Output opens, the clip goes on', b[0] != null && Math.abs(gap(b[0] - a[0], (b[1] - a[1]) / 1000, a[2])) < .2, [a, b]);
  await ev('__outWin.close();1'); await sleep(2500); const e = await L('window'); ok('layers: it closes, the clip goes on', e[0] != null && Math.abs(gap(e[0] - b[0], (e[1] - b[1]) / 1000, a[2])) < .25, [b, e]); }
const er = m.logs?.filter(l => /error/i.test(JSON.stringify(l)) && !/favicon/.test(JSON.stringify(l))) || []; ok('no errors', !er.length, er.slice(0, 4)); await ev(`if(window.__sp){S.audio.m.sp=true;vpAudio.levels()}1`);
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);

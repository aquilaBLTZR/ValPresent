// vPresenter Pro 1.7: Keep playing / Start from the beginning, in an input's General settings. Run against a running TEST copy only:
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-keep.mjs <folder with h1, h3, h4 .mp4, v1.vpc, tone.mp3>
import { connect, isMain, sleep } from './bt.mjs';
const DIR = process.argv[2].replace(/\\/g, '/').replace(/\/?$/, '/'), m = await connect(isMain, +process.env.PORT || 9371), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(await (${s})))()`));
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(x ?? '')); };
const gap = (a, b, d) => { let x = ((a - b) % d + d) % d; return x > d / 2 ? x - d : x; };
await ev(`(async()=>{if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();window.__outWin&&!__outWin.closed&&__outWin.close();vpInp.mode(true);S.inp.ov.forEach(o=>o.id=null);vpInp.cut('in-blank');vpInp.preview('in-layers');[...S.inp.list].forEach(x=>{if(x.id!=='in-layers'&&x.id!=='in-blank')vpInp.remove(x.id)});S.audio.m.sp=false;vpAudio.levels();
 window.addF=async(n,t)=>{await vpInp.addFiles([new File([await vpDesktop.readFile('${DIR}'+n)],n,{type:t})]);return S.inp.list.at(-1).id};
 window.X=id=>S.inp.list.find(x=>x.id===id);
 // through the real checkbox
 window.tick=(id,k,on)=>{vpInp.settings(id);[...document.querySelectorAll('[data-tab=gen]')].at(-1).click();let b=document.querySelector('[data-g='+k+']');if(!b)return'none';if(b.checked!==on)b.click();let r=b.checked;[...document.querySelectorAll('.inp-win [data-x]')].at(-1)?.click();return r};
 window.st=id=>({on:!X(id).psd,t:vpInp.at(id),n:performance.now()/1000});
 window.shown=async id=>{let w=window.__outWin&&!__outWin.closed?__outWin:window,v=w.vpInpVid(X(id).src);if(!v)return null;let p=v.__vpc?await v.__vpc.where()/v.__vpc.fps:v.currentTime;return{t:p,c:vpInp.at(id)}}})()`); await sleep(1000);
const st = id => J(`st('${id}')`), cut = id => ev(`vpInp.cut('${id}');1`), tick = (id, k, on) => ev(`tick('${id}','${k}',${on})`), went = (a, b) => (b.t - a.t) - (b.n - a.n);
for (const [N, f, t] of [['MP4', 'h3.mp4', 'video/mp4'], ['VPC', 'v1.vpc', '']]) for (const win of N === 'MP4' ? [false, true] : [false]) {
  const n = N + (win ? ' with Project Output' : ''), id = win ? await ev(`S.inp.list.at(-1).id`) : await ev(`addF('${f}','${t}')`); await sleep(win ? 100 : 1500);
  if (win) { await ev('openProjectOutput();1'); await sleep(3500); } await ev(`vpInp.preview('in-layers');1`);
  let a = await st(id); ok(`${n}: neither ticked: it waits`, !a.on, a);
  ok(`${n}: Keep playing ticked`, await tick(id, 'kp', true) === true); await sleep(300); a = await st(id); ok(`${n}: and it plays, out of sight`, a.on && a.t != null, a);
  await cut(id); await sleep(1300); let b = await st(id), s = await J(`shown('${id}')`); const d = await ev(`vpInp.head('out').d`);
  ok(`${n}: to Output: it goes on from there`, b.on && Math.abs(went(a, b)) < .3 && Math.abs(gap(s.t, s.c, d)) < .13, [went(a, b), s]);
  await cut('in-blank'); await sleep(2500); a = await st(id); ok(`${n}: it left Output 2.5 s ago: still playing`, a.on && Math.abs(gap(a.t - b.t, a.n - b.n, d)) < .3, [b, a]);
  ok(`${n}: Start from the beginning ticked too`, await tick(id, 'rs', true) === true); await cut(id); await sleep(900); b = await st(id); s = await J(`shown('${id}')`); ok(`${n}: both: shown again, from its first frame`, b.on && b.t < 1.05 && Math.abs(gap(s.t, s.c, d)) < .13, [b, s]);
  await sleep(700); await ev(`vpInp.preview('${id}');1`); await sleep(500); a = await st(id); ok(`${n}: also in Preview now: it does not start again`, a.t > 1.6 || a.t < .3 && d < 2, a); await ev(`vpInp.preview('in-layers');1`);
  await cut('in-blank'); await sleep(900); ok(`${n}: Keep playing off: it stops`, await tick(id, 'kp', false) === false); await sleep(300); ok(`${n}: stopped`, !(await st(id)).on);
  await cut(id); await sleep(1200); await cut('in-blank'); await sleep(1300); a = await st(id); ok(`${n}: only Start again: it left and stands on its first frame`, !a.on && a.t === 0, a);
  await cut(id); await sleep(900); b = await st(id); ok(`${n}: and starts there`, b.on && b.t < 1.05, b); await cut('in-blank'); await sleep(1200); await tick(id, 'rs', false);
  await cut(id); await sleep(900); await cut('in-blank'); await sleep(1300); a = await st(id); ok(`${n}: neither: it stops where it was, as before`, !a.on && a.t > .5, a);
  if (win) { await ev('__outWin.close();1'); await sleep(1500); }
}
{ // a virtual input shares it, undo knows it, a project that opens plays it
  const id = await ev(`S.inp.list.find(x=>/h3/.test(x.name)).id`), v = await ev(`vpInp.virtual('${id}')`); await tick(v, 'kp', true); ok('from a virtual input: the first one has it', await ev(`X('${id}').kp===true`)); await ev(`vpInp.remove('${v}')`);
  await sleep(900); await ev(`vpInp.load(JSON.parse(JSON.stringify(S.inp)));1`); await sleep(500); const a = await st(id); ok('a project opens: the option is kept, and it plays', a.on && await ev(`X('${id}').kp===true`), a); await tick(id, 'kp', false); }
{ const id = await ev(`addF('tone.mp3','audio/mpeg')`); await sleep(1200); await ev(`vpInp.preview('in-layers');S.audio.l.at(-1).loop=true;1`); const au = await ev(`S.audio.l.at(-1).id`), pl = () => ev(`vpAudio.playing('${au}')`), T = () => ev(`vpAudio.el('${au}').currentTime`);
  ok('MP3: Keep playing ticked: not heard before Output', await tick(id, 'kp', true) === true && !(await pl())); await cut(id); await sleep(700); ok('MP3: in Output it plays', await pl()); await cut('in-blank'); await sleep(900); ok('MP3: it left Output: it plays on', await pl());
  await tick(id, 'rs', true); await ev(`window.__sk=0;vpAudio.el('${au}').addEventListener('seeking',()=>__sk=vpAudio.el('${au}').currentTime<.05?1:2);1`); await cut(id); await sleep(400); ok('MP3: Start again: from its beginning', await pl() && await ev('__sk') === 1, await T());
  await tick(id, 'kp', false); await cut('in-blank'); await sleep(900); ok('MP3: Keep playing off: it stops', !(await pl())); }
ok('an input that is not a video or a sound has neither', await ev(`tick('in-layers','kp',true)`) === 'none');
const er = m.logs?.filter(l => /error/i.test(JSON.stringify(l)) && !/favicon/.test(JSON.stringify(l))) || []; ok('no errors', !er.length, er.slice(0, 4)); await ev(`S.audio.m.sp=true;1`);
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);

// vPresenter Pro 1.6: a video that already plays goes on, at the same place, in every other output that opens: a screen, VJ Loop Output, a recording, a web page (Edge).
// Run against a running TEST copy only:  BT_SAFE=1 PORT=9371 OVERLAY_PORT=7398 node tools/break-test/pro-playhead-outs.mjs <folder with h3.mp4, v1.vpc> <folder for the recording>
import { connect, isMain, isOut, isVJ, sleep, targets } from './bt.mjs'; import { startBrowser, OVERLAY_PORT } from './overlay.mjs';
const DIR = process.argv[2].replace(/\\/g, '/').replace(/\/?$/, '/'), REC = process.argv[3].replace(/\\/g, '/'), P = +process.env.PORT || 9371, m = await connect(isMain, P), ev = s => m.ev(s);
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(x ?? '')); }, gap = (a, b, d) => { let x = ((a - b) % d + d) % d; return x > d / 2 ? x - d : x; };
await ev(`(async()=>{if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();window.__outWin&&!__outWin.closed&&__outWin.close();vpInp.mode(true);vpInp.cut('in-blank');for(const x of[...S.inp.list])if(x.id!=='in-layers'&&x.id!=='in-blank')vpInp.remove(x.id)})()`); await sleep(500);
const HERE = `(async()=>{let v=vpInpVid(SRC);if(!v)return null;let q=v.__from||v,p=q.__vpc?await q.__vpc.where()/q.__vpc.fps:q.currentTime;return JSON.stringify({t:p,now:Date.now(),run:!q.paused&&!q.__pz,lent:!!v.__lend})})()`;
for (const [name, file] of [['MP4', 'h3.mp4'], ['VPC', 'v1.vpc']]) {
  const id = await ev(`(async()=>{await vpInp.addFiles([new File([await vpDesktop.readFile('${DIR}${file}')],'${file}')]);return S.inp.list.at(-1).id})()`), src = await ev(`vpInp.by('${id}').src`); await sleep(1500);
  await ev(`vpInp.cut('${id}');1`); await sleep(1500); const d = await ev(`vpInp.head('out').d`);
  // it must never have jumped: the clock against the real time since here
  const c0 = JSON.parse(await ev(`JSON.stringify([vpInp.at('${id}'),Date.now()])`)), same = async (what, find, tol, port = P) => { let c, r = null; for (let i = 0; i < 24 && !r?.run; i++) { try { c = c || await connect(find, port); r = JSON.parse(await c.ev(HERE.replace('SRC', JSON.stringify(src)))); } catch { } if (!r?.run) await sleep(250); }
    await sleep(2200); r = r && JSON.parse(await c.ev(HERE.replace('SRC', JSON.stringify(src)))); const g = r && gap(r.t, c0[0] + (r.now - c0[1]) / 1000, d); ok(`${name}: ${what}`, r?.run && Math.abs(g) < tol, r && { off: +g.toFixed(3), lent: r.lent }); return c; };
  await ev(`(async()=>{let s=await vpDesktop.screens.status();window.__scr=(s.screens||s.displays||s).at(-1).id;await vpScreenSend('project',__scr)})()`); await same('Output to a screen', isOut, .25);
  await ev('vpOpenVJOutput();1'); await same('VJ Loop Output', isVJ, .3);
  if (name === 'MP4') { await ev(`S.rec=vpRec.clean({every:5,r:[{dir:${JSON.stringify(REC)},name:'P'}]});vpRec.start()`); await same('a recording', u => /[?&]rec=1/.test(u), .3); await ev('vpRec.stop()'); }
  const b = await startBrowser({ cdpPort: name === 'MP4' ? 9342 : 9343, profile: REC + '/overlay-' + name, width: 1280, height: 720 }); try { const CP = name === 'MP4' ? 9342 : 9343, t = (await targets(CP)).find(t => t.type === 'page'), c = await connect(u => u === t.url, CP); await c.call('Page.navigate', { url: `http://127.0.0.1:${OVERLAY_PORT}/project` }); await sleep(1500); await same('the web page', u => /\/project$/.test(u), .6, CP); await same('Output, after all that', isOut, .3); } finally { b.stop(); }
  await ev(`(()=>{vpInp.cut('in-blank');for(const w of[window.__outWin])try{w.close()}catch(e){}})()`); for (const f of [isOut, isVJ]) try { const c = await connect(f, P); await c.ev('window.close();1'); } catch { } await sleep(800);
}
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);

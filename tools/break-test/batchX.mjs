// Batch X (2.0.17): hidden lyrics stay on the operator's stage at 30% (exactly where they will show, never on an output), and
// "show by itself": hidden lyrics show again when another lyric is chosen. Real clicks and keys; song text from the bundled library.
import fs from 'fs';
import path from 'path';
import { connect, isMain, isOut, sleep, rec, saveResults, targets, DIR, ready, PORT } from './bt.mjs';
import { startBrowser, OVERLAY_PORT } from './overlay.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s), evj = async s => JSON.parse(await m.ev(`(async()=>JSON.stringify(await (${s})))()`));
for (const t of (await targets()).filter(t => t.type === 'page' && isOut(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); }
const setup = async () => { await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8')); await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`); };
await setup();
await ev(`vlibAdd('X Hidden',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'])`); await sleep(300);
const OUTDUR = 400;
await ev(`(async()=>{if(S.vjLayout==='layers')vpLayers.setLayout('single');document.querySelectorAll('#songs .song')[0].click();S.subMirror=false;S.outStretch=false;S.resolution={preset:'auto',w:1920,h:1080};outputSettingsChanged();
 Object.assign(S.style,{font:'Montserrat',size:100,x:0,y:0,in:'FADE',out:'FADE',revealIn:'FULL',revealOut:'FULL',inDur:300,outDur:${OUTDUR},movement:'STILL'});applyStyle();await __addLoop('X Blue.mp4','#1d4ed8');changeVJLoop(1);if(!lyricsVisible)showLyrics();showLyric(1);save();return 1})()`); await sleep(1500);
const line = await evj(`song().lines`);
// the stage: the lyric and its faint copy, as parts of the stage's screen (percent)
const stage = () => evj(`(()=>{let S0=document.querySelector('#outputScreen').getBoundingClientRect(),q=e=>{let r=e.getBoundingClientRect();return[(r.left-S0.left)/S0.width,(r.top-S0.top)/S0.height,r.width/S0.width,r.height/S0.height].map(n=>+(n*100).toFixed(2))},g=document.querySelector('#vpGhost'),c=getComputedStyle(g),t=document.querySelector('#outputText');
 return{lyr:q(t),ghost:q(g.querySelector('.screen-text')),shown:c.visibility==='visible',op:+(+c.opacity).toFixed(2),text:g.querySelector('.lyric-face').textContent,color:getComputedStyle(g.querySelector('.lyric-face')).color,font:getComputedStyle(g.querySelector('.screen-text')).fontFamily.replace(/"/g,'').split(',')[0],real:+getComputedStyle(t).opacity,badge:document.querySelector('#lyricsState').textContent,live:S.live,proxy:document.body.classList.contains('vp-proxy-on')}})()`);
const near = (a, b, tol = .15) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
const slide = o => ev(`(()=>{for(const [i,v] of ${J(Object.entries(o))}){let e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}return 1})()`);
const key = async k => { await ev(`document.activeElement?.blur?.();1`); await m.key(k); };
const row = i => `#lyriclist .lyric[data-line="${i}"]`;
const state = () => evj(`({vis:lyricsVisible&&!lyricsHiding,live:S.live,badge:document.querySelector('#lyricsState').textContent,text:document.querySelector('#outputText').textContent,op:+getComputedStyle(document.querySelector('#outputText')).opacity})`);
const auto = async on => { if (await ev(`!!S.autoShow`) !== on) { await m.clickSel('#autoShowButton'); await sleep(150); } };
const hide = async () => { await ev(`if(lyricsVisible&&!lyricsHiding)hideLyrics();1`); await sleep(OUTDUR + 500); };
const at = async (i, vis) => { await ev(`showLyric(${i});1`); await sleep(900); if (vis) { await ev(`showLyrics();1`); await sleep(700); } else await hide(); };
let o = null, br = null;
try {
  // X1 Project Output closed: the lyric fades to 30%, exactly in its place, and follows position, size and look
  { await auto(false); const a = await stage(); await key('x'); await sleep(OUTDUR + 500); const b = await stage();
    await slide({ lyricX: 12, lyricY: -18, lyricSize: 150 }); await ev(`S.style.font='Georgia';S.style.color='#ffcc00';applyStyle();1`); await sleep(300); const c = await stage();
    await m.key('ArrowDown'); await sleep(400); const d = await stage(); await key('z'); await sleep(800); const e = await stage();
    await slide({ lyricX: 0, lyricY: 0, lyricSize: 100 }); await ev(`S.style.font='Montserrat';S.style.color='#ffffff';applyStyle();1`);
    rec('X1', 'Hiding leaves the lyric on the operator\'s stage at 30%, exactly in its place; Horizontal, Vertical, Size and the look move and change it while it is hidden; the next lyric takes its place (still hidden with Show by itself off); SHOW ends it',
      !a.shown && a.real === 1 && b.shown && b.op === .3 && b.real === 0 && b.badge === 'HIDDEN' && b.text === line[1] && near(b.ghost, a.lyr) && c.shown && near(c.ghost, c.lyr) && c.ghost[3] > b.ghost[3] * 1.4 && c.ghost[1] < b.ghost[1] - 15 && c.font === 'Georgia' && c.color === 'rgb(255, 204, 0)' && d.shown && d.text === line[2] && d.real === 0 && !e.shown && e.real === 1 && e.badge === 'ON OUTPUT', J({ a, b, c, d, e })); }

  // X2 over the preview of Project Output: the same place as on the output, at every output shape
  { await ev(`openProjectOutput();1`); await sleep(3000); o = await connect(isOut); for (let i = 0; i < 30 && !(await stage()).proxy; i++) await sleep(300); await sleep(600);
    const OQ = `JSON.stringify((()=>{let s=document.querySelector('#outputScreen').getBoundingClientRect(),t=document.querySelector('#outputText'),r=t.getBoundingClientRect();return{r:[(r.left-s.left)/s.width,(r.top-s.top)/s.height,r.width/s.width,r.height/s.height].map(n=>n*100),ar:s.width/s.height,op:+getComputedStyle(t).opacity,extra:!!document.querySelector('#vpGhost,#autoShowButton')}})())`;
    const res = {}; let ok = true; await slide({ lyricX: 8, lyricY: 14, lyricSize: 130 });
    for (const [n, js] of [['auto', '1'], ['fhd', `S.resolution={preset:'fhd',w:1920,h:1080};outputSettingsChanged();1`], ['square', `S.resolution={preset:'square',w:1080,h:1080};outputSettingsChanged();1`], ['square, stretched', `S.outStretch=true;outputSettingsChanged();1`]]) {
      await ev(js); await sleep(1000); await hide(); const s = await stage(), q = JSON.parse(await o.ev(OQ));
      // the picture's own part of the stage (letterboxed when the shapes differ); a stretched one fills the stage's box
      const box = await evj(`(()=>{let s=document.querySelector('#outputScreen');return s.clientWidth/s.clientHeight})()`), ar = n.includes('stretched') ? 1 : q.ar, pw = Math.min(1, ar / box), ph = Math.min(1, box / ar);
      const want = [(1 - pw) / 2 * 100 + q.r[0] * pw, (1 - ph) / 2 * 100 + q.r[1] * ph, q.r[2] * pw, q.r[3] * ph];
      const good = s.proxy && s.shown && s.op === .3 && q.op === 0 && !q.extra && near(s.ghost, want, .7); if (!good) ok = false; res[n] = { ghost: s.ghost, want: want.map(v => +v.toFixed(2)), box: +box.toFixed(2), out: q.op, good }; }
    await ev(`S.outStretch=false;S.resolution={preset:'auto',w:1920,h:1080};outputSettingsChanged();1`); await slide({ lyricX: 0, lyricY: 0, lyricSize: 100 }); await sleep(800);
    rec('X2', 'With Project Output open, the faint lyric lies over the live preview exactly where the output will show it (auto, Full HD, square, square stretched); the stage takes a new output shape at once; the output has neither it nor the icon', ok && Math.abs(res.square.box - 1) < .03 && Math.abs(res['square, stretched'].box - 1) < .03, J(res)); }

  // X3 no output shows it: Project Output's picture, Lyrics Output, Subtitle Output
  { br = await startBrowser({ cdpPort: 9358, profile: path.join(DIR, 'results', '.x-web') }); const web = {}; for (const n of ['overlay', 'subtitle']) web[n] = await br.openWindow(`http://127.0.0.1:${OVERLAY_PORT}/${n}`); await sleep(1500);
    const op = c => c.ev(`JSON.stringify({op:+getComputedStyle(document.querySelector('#outputText')).opacity,text:document.querySelector('#outputText').textContent,ghost:!!document.querySelector('#vpGhost')})`).then(JSON.parse);
    const all = async () => ({ out: await op(o), lyr: await op(web.overlay), sub: await op(web.subtitle) });
    await at(3, true); await sleep(500); const on = await all(); await hide(); await ev(`showLyric(4);1`); await sleep(900); const off = await all(), st = await stage();
    // X4 the icon: hidden lyrics come back on the next lyric, on every output, with the lyric's own animation
    rec('X3', 'While hidden (and after going to another lyric with Show by itself off), Project Output, Lyrics Output and Subtitle Output show nothing; only the stage has the faint line', Object.values(on).every(x => x.op === 1 && x.text === line[3] && !x.ghost) && Object.values(off).every(x => x.op === 0 && !x.ghost) && st.shown && st.op === .3 && st.text === line[4], J({ on, off, st }));
    await auto(true); const btn = await evj(`(()=>{let b=document.querySelector('#autoShowButton'),h=document.querySelector('#hideLyricsButton');return{next:h.nextElementSibling===b,on:b.getAttribute('aria-pressed'),act:b.classList.contains('active'),svg:!!b.querySelector('svg'),words:b.textContent.trim(),title:b.title}})()`);
    const still = await state(); await key('ArrowDown'); await sleep(120); const mid = await state(); await sleep(1300); const a = await all(), s1 = await state(), g1 = await stage(); await hide(); await m.clickSel(row(8)); await sleep(1400); const b = await all(), s2 = await state();
    rec('X4', 'The icon after HIDE turns Show by itself on; the hidden lyric stays hidden until another one is chosen, by key or by click, which then shows on every output with its own animation', btn.next && btn.on === 'true' && btn.act && btn.svg && !btn.words && /ON/.test(btn.title) && !still.vis && mid.vis && mid.op < 1 && s1.vis && s1.live === 5 && s1.badge === 'ON OUTPUT' && !g1.shown && Object.values(a).every(x => x.op === 1 && x.text === line[5]) && s2.vis && s2.live === 8 && Object.values(b).every(x => x.op === 1 && x.text === line[8]), J({ btn, still, mid, a, s1, b, s2 }));
    for (const c of Object.values(web)) c.close(); }

  // X5 quick hands: a lyric chosen while the old one is still going out
  { const r = {}; const keys = async (list, gap = 60) => { await at(5, true); await ev(`window.__xf=[];(function f(){let t=document.querySelector('#outputText');if(!window.__xf)return;__xf.push([t.textContent,+(+getComputedStyle(t).opacity).toFixed(2)]);requestAnimationFrame(f)})();1`); for (const k of list) { await key(k); await sleep(gap); } await sleep(OUTDUR + 1450);
      // the old line's opacity on the last frame before the new line's text came, and whether it only ever went down
      const early = await evj(`(()=>{let f=__xf;window.__xf=null;let i=f.findIndex(x=>x[0]!==f[0][0]),o=(i<0?f:f.slice(0,i)).map(x=>x[1]);return{frames:o.length,last:o.at(-1),down:o.every((v,k)=>!k||v<=o[k-1]+.02)}})()`); return { early, end: await state(), out: await o.ev(`document.querySelector('#outputText').textContent+'|'+getComputedStyle(document.querySelector('#outputText')).opacity`) }; };
    r.xd = await keys(['x', 'ArrowDown']); r.xdx = await keys(['x', 'ArrowDown', 'x']); r.xddd = await keys(['x', 'ArrowDown', 'ArrowDown', 'ArrowDown']); r.xdz = await keys(['x', 'ArrowDown', 'z']); r.xdu = await keys(['x', 'ArrowDown', 'ArrowUp']);
    const is = (x, vis, i) => x.end.vis === vis && x.end.live === i && x.out === (vis ? line[i] + '|1' : x.out.split('|')[0] + '|0');
    rec('X5', 'Fast keys: X then Down waits for the old line to go out, then shows the new one; X, Down, X ends hidden; X, Down ×3 shows the third; X, Down, Z shows it; Project Output ends the same',
      r.xd.early.frames > 5 && r.xd.early.last <= .1 && r.xd.early.down && is(r.xd, true, 6) && is(r.xdx, false, 6) && is(r.xddd, true, 8) && is(r.xdz, true, 6) && r.xdu.end.live === 5 && r.xdu.end.vis, J(r)); }

  // X6 the live line itself, selecting, the end of the song, another song
  { const r = {}, n = line.length; await at(3, false); await m.clickSel(row(3), { mods: 2 }); await sleep(700); r.ctrl = await state(); await key('Escape'); await m.clickSel(row(3)); await sleep(900); r.same = await state();
    await at(n - 1, false); await key('ArrowDown'); await sleep(700); r.end = await state();
    await m.clickSel('#songs .song[data-song-index="1"]'); await sleep(900); r.song = await state(); r.ghost = (await stage()).text; await m.clickSel(row(0)); await sleep(900); r.first = await state(); const l2 = await evj(`song().lines`);
    await key('x'); await sleep(80); await key('ArrowDown'); await sleep(40); await m.clickSel('#songs .song[data-song-index="0"]'); await sleep(1500); r.mid = await state();
    await auto(false); await m.clickSel(row(0)); await sleep(700); r.off = await state();
    rec('X6', 'Clicking the hidden live line shows it; selecting it (Ctrl + click), Down on the last line and opening another song do not; with Show by itself off a click shows nothing',
      !r.ctrl.vis && r.same.vis && r.same.live === 3 && !r.end.vis && r.end.live === n - 1 && !r.song.vis && r.song.live === 0 && r.ghost === l2[0] && r.first.vis && r.first.text === l2[0] && !r.mid.vis && !r.off.vis, J(r)); }

  // X7 the command (keys, MIDI, MAP MODE), Wireless Control, and a restart
  { const r = {}; await hide(); r.cmd = await evj(`(()=>{let c=VPK_BY['lyrics.auto'];return{group:c.group,label:c.label,get:c.get(),map:vpkCmdFor(document.querySelector('#autoShowButton')),maps:document.querySelector('#autoShowButton').matches(VPK_MAPPABLE)}})()`);
    await ev(`VPK_BY['lyrics.auto'].run();1`); r.run = await ev(`S.autoShow`); await ev(`VPK_BY['lyrics.auto'].set(true);1`); r.set = await ev(`S.autoShow`);
    await ev(`vpcCommand({action:'lyric',index:4});1`); await sleep(900); r.phone = await state(); await hide(); await ev(`vpcCommand({action:'lyric',index:4});1`); await sleep(900); r.phoneSame = await state(); await hide(); await ev(`VPK_BY['lyrics.first'].run();1`); await sleep(900); r.first = await state();
    o.close(); await (await connect(isOut)).ev('setTimeout(()=>window.close(),20);1').catch(() => {}); o = null; await sleep(1200); await hide(); await ev(`save();window.__btOld=1;setTimeout(()=>location.reload(),50);1`); m.close(); await sleep(800); await ready(PORT); m = await connect(isMain); await setup(); await sleep(500);
    r.back = await evj(`({auto:S.autoShow,on:document.querySelector('#autoShowButton').getAttribute('aria-pressed')})`); await hide(); const g = await stage(); r.ghost = [g.shown, g.op, g.text === (await evj(`song().lines[S.live]`))];
    const errs = m.logs.filter(x => x.startsWith('EXC'));
    rec('X7', 'Show by itself is a command (LYRICS; MAP MODE, keys, MIDI on / off); a phone\'s lyric shows by itself too, also the live one; the choice and the faint lyric are there after a restart; no script errors',
      r.cmd.group === 'LYRICS' && r.cmd.get === false && r.cmd.map === 'lyrics.auto' && r.cmd.maps && r.run === true && r.set === true && r.phone.vis && r.phone.live === 4 && r.phoneSame.vis && r.phoneSame.live === 4 && r.first.vis && r.first.live === 0 && r.back.auto === true && r.back.on === 'true' && J(r.ghost) === '[true,0.3,true]' && !errs.length, J({ ...r, errs })); }
} finally { try { await ev(`S.autoShow=false;S.outStretch=false;S.resolution={preset:'auto',w:1920,h:1080};outputSettingsChanged();save();if(!lyricsVisible)showLyrics();1`); } catch {} br?.stop(); await o?.ev('setTimeout(()=>window.close(),20);1').catch(() => {}); saveResults('resX.json'); }
process.exit(0);

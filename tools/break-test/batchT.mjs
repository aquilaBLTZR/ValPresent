// Batch T (2.0.13): subtitles. Subtitle Output (/subtitle, a 1920 x 1080 browser source in headless Edge) and Chroma
// Output's subtitle mode sit higher, their bottom edge at 70% of the picture, so lower thirds under them do not cover them
// (the vMix title too). Mirror presentation (Subtitle Output dialog, Chroma Output dialog, a command) gives them the
// lyric's own look and animation from the presentation, at the subtitle's place and size. Song text from the bundled library.
import fs from 'fs';
import path from 'path';
import { connect, isMain, isOut, isChroma, sleep, rec, saveResults, targets, DIR } from './bt.mjs';
import { startBrowser, OVERLAY_PORT } from './overlay.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
const closeWins = async match => { for (const t of (await targets()).filter(t => t.type === 'page' && match(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); } };
await closeWins(isOut); await closeWins(isChroma);
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
await ev(`vlibAdd('T Subtitles',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
await ev(`if(vpLayers&&S.vjLayout==='layers')vpLayers.setLayout('single');if(S.chromaGotham)vpToggleSubtitle(false);if(S.subMirror)vpSubMirror(false);if(!lyricsVisible)showLyrics();showLyric(1);1`); await sleep(500);
// a presentation look far from the subtitle's own: the second font of the list, yellow, a black outline, letters coming in from the left
const font = await ev(`document.querySelector('#font option:nth-child(2)').value`);
await ev(`(()=>{Object.assign(S.style,{font:${J(font)},color:'#ffd400',gradient:false,outlineSize:3,outlineColor:'#000000',in:'LEFT',revealIn:'CHARACTER',inDur:1200,out:'FADE',revealOut:'FULL',outDur:300,movement:'STILL'});applyStyle();renderLyricMotionControls();save();return 1})()`);
await sleep(400);

// what a page shows: the lyric's box (line: the bottom of its text, inside the box's bleed padding kept for outlines and glows), its look, whether it is being revealed letter by letter
const PG = `JSON.stringify((()=>{let t=document.querySelector('#outputText'),f=t.querySelector('.lyric-face')||t,r=t.getBoundingClientRect(),cs=getComputedStyle(t);
  let pb=parseFloat(cs.paddingBottom)||0;return{text:t.textContent,top:Math.round(r.top),bottom:Math.round(r.bottom),line:Math.round(r.bottom-pb),h:innerHeight,cx:Math.round(r.left+r.width/2),w:innerWidth,font:cs.fontFamily,size:cs.fontSize,color:cs.color,
  outline:cs.getPropertyValue('--lyric-outline-size').trim(),shadow:getComputedStyle(f).filter,split:!!t.querySelector('.lyric-split'),op:Number(cs.opacity).toFixed(2)}})())`;
const look = async c => JSON.parse(await c.ev(PG));
const line = () => ev('formatOutputLyric(song().lines[S.live])');
const at70 = x => Math.abs(x.line - x.h * 0.7) <= 2 && Math.abs(x.cx - x.w / 2) <= 2;

const br = await startBrowser({ cdpPort: 9356, profile: path.join(DIR, 'results', '.t-web') });
let sp = null, c = null;
try {
  sp = await br.openWindow(`http://127.0.0.1:${OVERLAY_PORT}/subtitle`); await sleep(2000);

  // T1 Subtitle Output sits higher: its bottom edge at 70% of the 1080 px picture, centred; still white Arial with a hard shadow
  await ev(`showLyric(2);1`); await sleep(1500);
  const a = await look(sp), l2 = await line();
  rec('T1', 'Subtitle Output (1920 × 1080): the lyric sits with its bottom edge at 70% of the picture (756 px), centred, so the bottom 30% stays free for lower thirds; still white Arial with a hard shadow',
    a.text === l2 && a.op === '1.00' && at70(a) && a.h === 1080 && /^Arial/.test(a.font) && a.color === 'rgb(255, 255, 255)' && /drop-shadow/.test(a.shadow), J(a));

  // T2 Chroma Output's subtitle mode: the same place in its own window
  await ev(`vpOpenChroma();1`);
  { const t0 = Date.now(); while (Date.now() - t0 < 8000 && !(await targets()).some(t => t.type === 'page' && isChroma(t.url))) await sleep(200); }
  c = await connect(isChroma); await sleep(1500);
  await ev(`vpToggleSubtitle(true);1`); await sleep(1200);
  const b = await look(c);
  await ev(`vpToggleSubtitle(false);1`); await sleep(1200);
  const b0 = await look(c);
  rec('T2', 'Chroma Output\'s subtitle mode puts the lyric at the same place (bottom edge at 70% of its window); with subtitle mode off it is back in the middle with the lyric\'s own look',
    b.text === l2 && at70(b) && /^Arial/.test(b.font) && !at70(b0) && Math.abs((b0.top + b0.bottom) / 2 - b0.h / 2) < b0.h * 0.1 && !/^Arial/.test(b0.font) && b0.color === 'rgb(255, 212, 0)', J({ b, b0 }));

  // T3 Mirror presentation, switched on in the Subtitle Output dialog: the lyric's own font, colour and outline, its letter-by-letter
  // entry from the left; the subtitle's place and size stay
  await ev(`vpToggleSubtitle(true);vpOpenSubtitleOutput();1`); await sleep(600);
  const box = JSON.parse(await ev(`J=JSON.stringify,J((i=>({there:!!i,checked:i&&i.checked,label:i&&i.parentElement.textContent.trim()}))(document.querySelector('#subtitleModal.open #vpSubMirror')))`));
  await ev(`document.querySelector('#subtitleModal.open #vpSubMirror').click();1`); await sleep(800);
  const on = await ev(`!!S.subMirror`), saved = await ev(`JSON.parse(localStorage.getItem('vp-html-1.3-v1')).subMirror===true`);
  await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());showLyric(3);1`); await sleep(450);
  const mid = await look(sp), cmid = await look(c); await sleep(2200);
  const d = await look(sp), cd = await look(c), l3 = await line();
  rec('T3', 'Mirror presentation (Subtitle Output dialog): Subtitle Output and Chroma Output\'s subtitle mode take the lyric\'s own look (font, yellow, black outline) and its animation (letters from the left), at the subtitle\'s place and size; saved',
    box.there && box.checked === false && /^Mirror presentation/.test(box.label) && on && saved && mid.split && d.split && cd.split &&
    d.text === l3 && d.op === '1.00' && d.font === b0.font && d.color === 'rgb(255, 212, 0)' && parseFloat(d.outline) > 0 && !/drop-shadow\(rgb\(0, 0, 0\) [\d.]+px [\d.]+px 0px\)/.test(d.shadow) &&
    at70(d) && d.size === a.size && cd.text === l3 && cd.font === b0.font && at70(cd), J({ box, on, saved, mid: [mid.split, cmid.split], d, cd }));

  // T4 off again from the Chroma Output dialog: plain subtitles (white Arial, a fade, no letter split); the command switches it too
  await ev(`vpChromaColors();1`); await sleep(500);
  const cbox = JSON.parse(await ev(`J=JSON.stringify,J((i=>({there:!!i,checked:i&&i.checked}))(document.querySelector('#chromaModal.open #vpChromaMirror')))`));
  await ev(`document.querySelector('#chromaModal.open #vpChromaMirror').click();1`); await sleep(600);
  await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());showLyric(4);1`); await sleep(450);
  const omid = await look(sp); await sleep(1500);
  const o = await look(sp), l4 = await line();
  const cmd = JSON.parse(await ev(`J=JSON.stringify,J((c=>{let r=[!!c,c&&c.get()];c.set(true);r.push(S.subMirror);c.set(false);r.push(S.subMirror);return r})(VPK_BY['output.subtitleMirror']))`));
  rec('T4', 'Switched off in the Chroma Output dialog: back to white Arial with a hard shadow and a plain fade (no letter split), same place; the command "Subtitles: Mirror presentation on / off" switches it (MIDI on / off)',
    cbox.there && cbox.checked === true && !omid.split && !o.split && o.text === l4 && /^Arial/.test(o.font) && o.color === 'rgb(255, 255, 255)' && /drop-shadow/.test(o.shadow) && at70(o) &&
    J(cmd) === J([true, false, true, false]), J({ cbox, omid: omid.split, o, cmd }));

  // T5 the vMix title is placed the same way (its text box ends at 70% of 1080)
  const gt = await ev(`(d=>/<TextBlock Name="Lyric" Dimensions="1680,170,0" Location="120,586,0"/.test(d))(vpGtDocument())`);
  rec('T5', 'SAVE THE vMIX TITLE: the title\'s lyric box ends at 70% of the height (586 + 170 = 756 px), like Subtitle Output', gt, String(gt));
} catch (e) { rec('T0', 'Subtitle checks ran', false, String(e && e.stack || e)); }
finally {
  if (sp) sp.close(); br.stop();
  await ev(`if(S.chromaGotham)vpToggleSubtitle(false);if(S.subMirror)vpSubMirror(false);1`);
  if (c) { await c.ev('setTimeout(()=>window.close(),20);1').catch(() => {}); c.close(); }
}
saveResults('resT.json');
m.close();
process.exit(0);

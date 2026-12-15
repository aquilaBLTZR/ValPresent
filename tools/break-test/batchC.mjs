import fs from 'fs';import {connect,isMain,isOut,sleep,rec,saveResults,targets} from './bt.mjs';import {startBrowser,overlayUrl} from './overlay.mjs';import {DIR,REPO} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA','MILLENIAL REIGN (Adaptation Have You Ever Seen The Rain)'];
let m=await connect(isMain);
const setup=async()=>{await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'))};
await setup();await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);
const outs=async()=>(await targets()).filter(t=>t.type==='page'&&isOut(t.url));
const closeOuts=async()=>{for(const t of (await targets()).filter(t=>t.type==='page'&&isOut(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(800)};
await closeOuts();
const outState=async o=>o.ev(`({text:$('#outputText').textContent,op:getComputedStyle($('#outputText')).opacity,italic:$('#outputText').style.fontStyle})`);
const cmp=async(o,label,extra=1500)=>{await sleep(extra);const a=await m.ev('__bt.state()'),b=await outState(o);return {a,b,same:a.text===b.text&&(a.visible?b.op==='1':b.op==='0')}};
// C1
await m.ev('openProjectOutput()');let o=await connect(isOut);await sleep(1500);
for(let i=0;i<5;i++){await m.key('ArrowDown');await sleep(500)}
let c=await cmp(o);rec('C1','Output follows lyric navigation',c.same,JSON.stringify({main:c.a.text.slice(0,30),out:c.b.text.slice(0,30),op:c.b.op}));
// C2 open twice
await m.key('F',8);await sleep(800);await m.key('F',8);await sleep(1500);
rec('C2','Shift+F pressed twice with output open',(await outs()).length===1,'output windows='+(await outs()).length);
o.close();o=await connect(isOut);
// C6 rapid nav with output open
for(let i=0;i<15;i++){await m.key(i%3==2?'ArrowUp':'ArrowDown');await sleep(35)}
c=await cmp(o,'',2000);rec('C6','Mash keys with output open, output ends on same lyric',c.same,JSON.stringify({main:c.a.text.slice(0,30),out:c.b.text.slice(0,30),op:c.b.op}));
// C8 style propagation
await m.clickSel('#italic');c=await cmp(o,'',800);
rec('C8','Italic toggle reaches output',c.b.italic==='italic',c.b.italic);await m.clickSel('#italic');
// C3 hide, close output, reopen -> must stay hidden
await m.key('x');await sleep(800);
await o.ev('setTimeout(()=>window.close(),20);1');o.close();await sleep(1000);
rec('C3a','Main notices output closed',!(await m.ev(`document.body.classList.contains('output-connected')`)),'');
await m.ev('openProjectOutput()');o=await connect(isOut);c=await cmp(o,'',2000);
rec('C3','Reopen output while lyrics hidden: nothing flashes on screen',c.b.op==='0',JSON.stringify({op:c.b.op,text:c.b.text.slice(0,30)}));
// watch the first frames after reopen for a flash
await m.key('z');await sleep(800);
// C4 main window reloads (crash recovery / Ctrl+R) while output is open
for(let i=0;i<2;i++){await m.key('ArrowDown');await sleep(500)}
await m.ev('setTimeout(()=>location.reload(),20);1');m.close();await sleep(4500);m=await connect(isMain);await setup();
let conn=await m.ev(`document.body.classList.contains('output-connected')`);
for(let i=0;i<2;i++){await m.key('ArrowDown');await sleep(500)}
c=await cmp(o,'',1200);
rec('C4','Main window restarts while output is open',conn&&c.same,JSON.stringify({mainKnowsOutput:conn,main:c.a.text.slice(0,30),out:c.b.text.slice(0,30)}));
// C5 open output when hidden from the start
await closeOuts();await m.key('x');await sleep(800);
await m.ev('openProjectOutput()');
const o2=await connect(isOut);let samples=[];for(let i=0;i<12;i++){samples.push(await o2.ev(`getComputedStyle($('#outputText')).opacity+':'+$('#outputText').textContent.slice(0,8)`).catch(()=>'-'));await sleep(100)}
rec('C5','Open output while lyrics hidden: no flash',samples.every(x=>x.startsWith('0')||x==='-'||x.endsWith(':')),samples.join(','));
await m.key('z');await sleep(600);
// C7 overlay (OBS / vMix, loaded in a separate browser) + Project Output together
const browser=await startBrowser();const ch=await browser.open();await sleep(2000);
for(let i=0;i<4;i++){await m.key('ArrowDown');await sleep(500)}
await sleep(1200);const a=await m.ev('__bt.state()');const co=await ch.ev(`({text:(document.querySelector('#outputText')||{}).textContent,op:getComputedStyle($('#outputText')).opacity})`);const oo=await outState(o2);
rec('C7','Overlay + Project Output both follow',co.text===a.text&&oo.text===a.text&&co.op==='1'&&oo.op==='1',JSON.stringify({main:a.text.slice(0,25),overlay:co.text?.slice(0,25),overlayOp:co.op,out:oo.text.slice(0,25)}));
// C9 song switch while output open
await m.clickSel('#songs .song[data-song-index="2"]');c=await cmp(o2,'',1200);
rec('C9','Switch song with output open',c.same,JSON.stringify({main:c.a.text.slice(0,30),out:c.b.text.slice(0,30),op:c.b.op}));
// C10-C15 X (hide) at awkward moments: main, Project Output and the overlay must all end hidden, never show the next
// line while fading out, and Z must bring back the live line everywhere.
{
const W=`(()=>{let t=$('#outputText');return {op:Number(getComputedStyle(t).opacity).toFixed(2),text:t.textContent}})()`;
const M=`(()=>{let t=$('#outputText'),c=song();return {op:Number(getComputedStyle(t).opacity).toFixed(2),text:t.textContent,live:S.live,liveText:formatOutputLyric(c.lines[S.live]),badge:$('#lyricsState').textContent}})()`;
const all3=async()=>({m:await m.ev(M),o:await o2.ev(W),c:await ch.ev(W)});
const setStyle=st=>m.ev(`(()=>{Object.assign(S.style,${JSON.stringify(st)});applyStyle();save();return 1})()`);
const top=()=>m.ev('(()=>{cancelLyricMotion();S.live=1;render();save();return 1})()');
const ensureShown=async()=>{if((await m.ev(M)).badge!=='ON OUTPUT'){await m.key('z');await sleep(2000)}};
const hiddenAll=s=>s.m.op==='0.00'&&s.m.badge==='HIDDEN'&&s.o.op==='0.00'&&s.c.op==='0.00';
const shownAll=s=>s.m.op==='1.00'&&s.o.op==='1.00'&&s.c.op==='1.00'&&s.m.text===s.m.liveText&&s.o.text===s.m.liveText&&s.c.text===s.m.liveText;
await m.clickSel('#songs .song[data-song-index="0"]');await sleep(500);
await setStyle({in:'BLUR',revealIn:'FULL',inDur:1200,out:'FADE',revealOut:'FULL',outDur:300,movement:'STILL'});
// C10 Down, then X at different moments of the line change
let rows=[],ok=true;
for(const d of [0,120,250,450]){
  await top();await ensureShown();await sleep(400);const before=await m.ev(M);
  const next=await m.ev(`formatOutputLyric(song().lines[${before.live+1}])`);
  await m.key('ArrowDown');await sleep(d);await m.key('x');await sleep(120);
  const mid=await all3();const ghost=d<300?['m','o','c'].filter(k=>mid[k].text===next&&Number(mid[k].op)>0.15):[];
  await sleep(2400);const end=await all3();await m.key('z');await sleep(2000);const z=await all3();
  const pass=hiddenAll(end)&&!ghost.length&&shownAll(z);ok=ok&&pass;
  rows.push(`X after ${d}ms: ${pass?'ok':JSON.stringify({end:[end.m.op,end.o.op,end.c.op],ghost,z:[z.m.op,z.o.op,z.c.op]})}`)}
rec('C10','Down then X during the line change: all hidden, no flash of the next line, Z shows it everywhere',ok,rows.join('; '));
// C11 X in the middle of a long entry (plain and letter-by-letter): every window hidden within 0.7 s
rows=[];ok=true;
for(const rv of ['FULL','CHARACTER']){
  await setStyle({in:'BLUR',revealIn:rv,inDur:2500,out:'FADE',revealOut:'FULL',outDur:300});
  await top();await ensureShown();await sleep(400);
  await m.key('ArrowDown');await sleep(1000);await m.key('x');await sleep(700);const s=await all3();
  const pass=s.m.op==='0.00'&&s.o.op==='0.00'&&s.c.op==='0.00';ok=ok&&pass;rows.push(`${rv}: ${[s.m.op,s.o.op,s.c.op].join('/')}`);
  await sleep(2500);await m.key('z');await sleep(3000)}
rec('C11','X during a long entry hides every output at once (the overlay does not wait for the entry)',ok,rows.join('; '));
await setStyle({in:'FADE',revealIn:'FULL',inDur:300,out:'FADE',outDur:800});
// C12 Down while the hide is still fading
await top();await ensureShown();await sleep(400);
await m.key('x');await sleep(300);await m.key('ArrowDown');await sleep(1800);let h12=await all3();
await m.key('z');await sleep(1500);let z12=await all3();
rec('C12','X, then Down while fading: stays hidden everywhere; Z shows the new line',hiddenAll(h12)&&shownAll(z12),JSON.stringify({hidden:[h12.m.op,h12.m.badge,h12.o.op,h12.c.op],z:[z12.m.op,z12.o.op,z12.c.op]}));
// C13 quick sequences: X then Z mid-fade; Down, X, Z; X, Down, Up mid-fade
await setStyle({outDur:600});rows=[];ok=true;
await top();await ensureShown();await sleep(400);
await m.key('x');await sleep(150);await m.key('z');await sleep(1200);let q=await all3();let p=shownAll(q)&&q.m.badge==='ON OUTPUT';ok=ok&&p;rows.push('X,Z '+(p?'ok':[q.m.op,q.o.op,q.c.op].join('/')));
await top();await ensureShown();await sleep(400);let b13=await m.ev(M);
await m.key('ArrowDown');await sleep(100);await m.key('x');await sleep(120);await m.key('z');await sleep(1500);q=await all3();p=shownAll(q)&&q.m.live===b13.live+1;ok=ok&&p;rows.push('Down,X,Z '+(p?'ok':[q.m.live,q.m.op,q.o.op,q.c.op].join('/')));
await top();await ensureShown();await sleep(400);b13=await m.ev(M);
await m.key('x');await sleep(100);await m.key('ArrowDown');await sleep(80);await m.key('ArrowUp');await sleep(1500);q=await all3();p=hiddenAll(q)&&q.m.live===b13.live&&q.o.text===q.m.liveText&&q.c.text===q.m.liveText;ok=ok&&p;rows.push('X,Down,Up '+(p?'ok':[q.m.live,q.m.op,q.o.op,q.c.op].join('/')));
await m.key('z');await sleep(1200);
rec('C13','Quick X/Z/Down/Up sequences end in the right state everywhere',ok,rows.join('; '));
// C14 Subtitle Output (/subtitle: subtitle mode, changes lines by itself) and Chroma Output's subtitle mode on: Down, X quickly.
// The subtitle page is its own window (each OBS / vMix browser source is its own visible page).
const sub=await browser.openWindow(overlayUrl().replace(/\/overlay$/,'/subtitle'));await sleep(1500);
await m.ev(`if(!S.chromaGotham){$('#chromaGothamToggle').click()};1`);await sleep(800);
await setStyle({in:'BLUR',inDur:1200,out:'FADE',outDur:300});
await top();await ensureShown();await sleep(500);
await m.key('ArrowDown');await sleep(80);await m.key('x');await sleep(1800);let g=await all3(),gs=await sub.ev(W);
rec('C14','Subtitle mode: Down then X hides every output, Subtitle Output too',hiddenAll(g)&&gs.op==='0.00',JSON.stringify([g.m.op,g.o.op,g.c.op,gs.op]));sub.close();
await m.key('z');await sleep(1500);await m.ev(`if(S.chromaGotham){$('#chromaGothamToggle').click()};1`);await sleep(500);
// C15 after the main window reloads (outputs stay open): X mid-entry still hides the overlay
const keepLogs=m.logs.slice();await m.ev('setTimeout(()=>location.reload(),20);1');m.close();await sleep(4500);
m=await connect(isMain);m.logs.push(...keepLogs);await setup();await m.ev('document.activeElement?.blur?.()');
await setStyle({in:'BLUR',revealIn:'FULL',inDur:2000,out:'FADE',outDur:300});await ensureShown();await sleep(500);
await m.key('ArrowDown');await sleep(800);await m.key('x');await sleep(1200);let r15=await all3();
await m.key('z');await sleep(2500);let z15=await all3();
rec('C15','After a main window reload: X mid-entry hides the overlay too, Z shows it again',r15.m.op==='0.00'&&r15.o.op==='0.00'&&r15.c.op==='0.00'&&shownAll(z15),JSON.stringify({hidden:[r15.m.op,r15.o.op,r15.c.op],z:[z15.m.op,z15.o.op,z15.c.op]}));
await setStyle({in:'FADE',inDur:300,out:'FADE',outDur:300});
}
rec('C_exc','No exceptions (main)',m.logs.filter(x=>x.startsWith('EXC')).length===0,m.logs.filter(x=>x.startsWith('EXC')).slice(0,3).join(' | '));
rec('C_exc2','No exceptions (output)',o2.logs.filter(x=>x.startsWith('EXC')).length===0,o2.logs.filter(x=>x.startsWith('EXC')).slice(0,3).join(' | '));
rec('C_exc3','No errors (overlay)',ch.logs.length===0,ch.logs.slice(0,3).join(' | '));
saveResults('resC.json');m.close();o2.close();ch.close();browser.stop();

import fs from 'fs';import {connect,isMain,isOut,isChroma,sleep,rec,saveResults,targets} from './bt.mjs';import {DIR,REPO} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA','MILLENIAL REIGN (Adaptation Have You Ever Seen The Rain)'];
let m=await connect(isMain);
const setup=async()=>{await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'))};
await setup();await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);
const outs=async()=>(await targets()).filter(t=>t.type==='page'&&isOut(t.url));
const closeOuts=async()=>{for(const t of (await targets()).filter(t=>t.type==='page'&&(isOut(t.url)||isChroma(t.url)))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(800)};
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
// C7 chroma + output together
await m.ev('openChromaOutput()');const ch=await connect(isChroma);await sleep(1500);
for(let i=0;i<4;i++){await m.key('ArrowDown');await sleep(500)}
await sleep(1200);const a=await m.ev('__bt.state()');const co=await ch.ev(`({text:(document.querySelector('#outputText')||{}).textContent,op:getComputedStyle($('#outputText')).opacity})`);const oo=await outState(o2);
rec('C7','Chroma + Project Output both follow',co.text===a.text&&oo.text===a.text&&co.op==='1'&&oo.op==='1',JSON.stringify({main:a.text.slice(0,25),chroma:co.text?.slice(0,25),cop:co.op,out:oo.text.slice(0,25)}));
// C9 song switch while output open
await m.clickSel('#songs .song[data-song-index="2"]');c=await cmp(o2,'',1200);
rec('C9','Switch song with output open',c.same,JSON.stringify({main:c.a.text.slice(0,30),out:c.b.text.slice(0,30),op:c.b.op}));
rec('C_exc','No exceptions (main)',m.logs.filter(x=>x.startsWith('EXC')).length===0,m.logs.filter(x=>x.startsWith('EXC')).slice(0,3).join(' | '));
rec('C_exc2','No exceptions (output)',o2.logs.filter(x=>x.startsWith('EXC')).length===0,o2.logs.filter(x=>x.startsWith('EXC')).slice(0,3).join(' | '));
saveResults('resC.json');m.close();o2.close();ch.close();

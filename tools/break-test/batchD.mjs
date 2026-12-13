import fs from 'fs';import {connect,isMain,isOut,sleep,rec,saveResults,targets} from './bt.mjs';import {DIR,REPO} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA','MILLENIAL REIGN (Adaptation Have You Ever Seen The Rain)'];
let m=await connect(isMain);
const closeOuts=async()=>{for(const t of (await targets()).filter(t=>t.type==='page'&&isOut(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(1000)};
await closeOuts();
await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'));await m.ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));
await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);m.logs.length=0;
const vj=()=>m.ev(`(()=>{let v=activeVJLayer();return {live:S.liveLoop,pending:vjPendingId,active:activeVJId(),want:S.vjLoops[S.liveLoop-1]?.id||null,playing:v&&!v.paused&&v.readyState>=2,op:v&&getComputedStyle(v).opacity,n:S.vjLoops.length,toast:$('#toast').textContent}})()`);
const okv=v=>v.pending===null&&v.active===v.want&&v.playing&&v.op==='1';
// add three loops
const colors=['#b00','#0a0','#00b'];
for(let i=0;i<3;i++)await m.ev(`__addLoop('LOOP${i+1}.mp4','${colors[i]}')`);
let v=await vj();rec('D0','Add 3 MP4 loops',v.n===3&&okv(v),JSON.stringify(v));
// D1 mash digits
await m.ev(`S.transition='FADE';S.durationIndex=1;save()`);
for(let i=0;i<20;i++){await m.key(String(1+i%3));await sleep(30)}
await sleep(2000);v=await vj();rec('D1','Mash 1/2/3 during FADE transitions',okv(v)&&v.live===((19%3)+1),JSON.stringify(v));
// D2 FTB long, interrupt
await m.ev(`S.transition='FTB';S.vjDurations=[300,500,3000];S.durationIndex=2;renderDurations();save()`);
await m.key('1');await sleep(1000);await m.key('3');await sleep(400);await m.key('2');await sleep(7000);v=await vj();
const bright=await m.ev(`getComputedStyle(activeVJLayer()).filter`);
rec('D2','Interrupt a 3 s fade-to-black twice',okv(v)&&v.live===2&&(bright==='none'||bright==='brightness(1)'),JSON.stringify({...v,filter:bright}));
await m.ev(`S.transition='FADE';S.durationIndex=0;save()`);
// D3 delete the live loop
await m.ev(`deleteVJLoop(S.liveLoop)`);await sleep(1500);v=await vj();
rec('D3','Delete the loop that is live',v.n===2&&okv(v),JSON.stringify(v));
// D4 corrupt MP4 (valid header, garbage body)
let r=await m.ev(`(async()=>{let b=await __mkvid('#333',600);let buf=new Uint8Array(await b.arrayBuffer());for(let i=40;i<buf.length;i++)buf[i]=i*7&255;let ok=await handleVJFile(new File([buf],'BROKEN.mp4',{type:'video/mp4'}));return {ok,toast:$('#toast').textContent,n:S.vjLoops.length}})()`);
v=await vj();rec('D4','Add a corrupted MP4',r.ok===false&&okv(v),JSON.stringify({...r,live:v.live}));
// D5 text file renamed to .mp4 / zero-byte
r=await m.ev(`(async()=>{let a=await handleVJFile(new File(['hello'],'NOTES.mp4',{type:'video/mp4'}));let t1=$('#toast').textContent;let b=await handleVJFile(new File([],'EMPTY.mp4',{type:'video/mp4'}));return {a,b,t1,t2:$('#toast').textContent,n:S.vjLoops.length}})()`);
rec('D5','Add a renamed text file and a 0-byte .mp4',r.a===false&&r.b===false,JSON.stringify(r));
// D6 fill to 50 (1.4.1 limit) then add a 51st; afterwards back to 10 loops for the checks below
for(let i=0;i<8;i++)await m.ev(`__addLoop('FILL${i}.mp4','#${(i+2)}${i}${i}')`);
r=await m.ev(`(async()=>{let b=await __mkvid('#345',500);while(S.vjLoops.length<50){if(!await handleVJFile(new File([b],'FILL '+(S.vjLoops.length+1)+'.mp4',{type:'video/mp4'}),'SINGLE LOOPS',true,false))break}let n50=S.vjLoops.length,ok=await __addLoop('FIFTY-ONE.mp4','#fff');let r={ok,n50,n:S.vjLoops.length,toast:$('#toast').textContent};S.vjLoops=S.vjLoops.slice(0,10);if(S.liveLoop>10)stopVJPlayback();renderLoops();save();return r})()`);
rec('D6','Add a 51st loop (a song holds 50)',r.ok===false&&r.n50===50&&r.n===50,JSON.stringify(r));
// D7 per-song loops: switch songs and back
await m.key('4');await sleep(1200);const loopIdSong0=await m.ev('activeVJId()');
await m.clickSel('#songs .song[data-song-index="1"]');await sleep(1500);
const s1=await vj();
await m.clickSel('#songs .song[data-song-index="0"]');await sleep(1500);v=await vj();
rec('D7','Switch to another song and back restores its loop',v.active===loopIdSong0&&okv(v),JSON.stringify({song1:{n:s1.n,live:s1.live},back:v}));
// D8 with output open
await m.ev('openProjectOutput()');const o=await connect(isOut);await sleep(2500);
const ovj=()=>o.ev(`(()=>{let v=activeVJLayer();return {active:activeVJId(),playing:v&&!v.paused&&v.readyState>=2,op:getComputedStyle(v).opacity,pending:vjPendingId}})()`);
for(let i=0;i<12;i++){await m.key(String(1+i%5));await sleep(60)}
await sleep(3000);v=await vj();let ov=await ovj();
rec('D8','Mash loop keys with Project Output open',ov.active===v.want&&ov.playing&&v.pending===null,JSON.stringify({main:{live:v.live,pending:v.pending},out:ov}));
const mainPlaying=await m.ev(`all('.vj-output').some(x=>!x.paused&&x.getAttribute('src'))`);
rec('D8b','Main window does not decode video while output is open',!mainPlaying,'main playing='+mainPlaying);
// D9 delete loop that is live on output
await m.ev(`deleteVJLoop(S.liveLoop)`);await sleep(2500);v=await vj();ov=await ovj();
rec('D9','Delete the live loop while output is open',ov.active===v.want&&ov.playing&&v.pending===null,JSON.stringify({main:{live:v.live,want:v.want},out:ov}));
rec('D_exc','No exceptions',m.logs.filter(x=>x.startsWith('EXC')).length+o.logs.filter(x=>x.startsWith('EXC')).length===0,[...m.logs,...o.logs].filter(x=>x.startsWith('EXC')).slice(0,3).join(' | '));
saveResults('resD.json');m.close();o.close();

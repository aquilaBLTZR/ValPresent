import fs from 'fs';import {execFileSync} from 'child_process';import {connect,isMain,isOut,sleep,rec,saveResults,targets} from './bt.mjs';import {DIR,REPO} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA','MILLENIAL REIGN (Adaptation Have You Ever Seen The Rain)'];
let m=await connect(isMain);
const setup=async()=>{await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'))};
const fresh=async()=>{await setup();await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);m.logs.length=0;await sleep(300)};
const closeOuts=async()=>{for(const t of (await targets()).filter(t=>t.type==='page'&&isOut(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(1000)};
const st=()=>m.ev('__bt.state()');
const editSong=async(idx,fn)=>{await m.ev(`openSongEditor(${idx})`);await sleep(150);await m.ev(`(()=>{let t=$('#lyrics');let L=t.value.split('\\n');(${fn})(L);t.value=L.join('\\n')})()`);await m.ev(`$('#save').click()`);await sleep(900)};
await closeOuts();await fresh();
// G1 fix a typo in the live line itself
for(let i=0;i<4;i++){await m.key('ArrowDown');await sleep(450)}
let s=await st();const pos=s.live;
await editSong(0,`L=>{let i=${pos}-1;L[i]=L[i]+' (ayos)'}`);s=await st();
rec('G1','Fix a typo in the live line: stays on that line, shows the correction',s.live===pos&&s.text.endsWith('(ayos)'),JSON.stringify({pos,live:s.live,text:s.text.slice(-30)}));
// G2 remove a line above live
s=await st();const t2=s.text;await editSong(0,`L=>{L.splice(0,1)}`);s=await st();
rec('G2','Remove a line above the live line',s.text===t2&&s.live===pos-1,JSON.stringify({live:s.live,same:s.text===t2}));
// G3 repeated lines: go to the second occurrence of a repeated line, insert above, should stay on 2nd occurrence
await fresh();
const rep=await m.ev(`(()=>{let L=song().lines;for(let i=0;i<L.length;i++){let j=L.indexOf(L[i],i+1);if(j>0)return [i,j,L[i]]}return null})()`);
if(rep){await m.ev(`showLyric(${rep[1]})`);await sleep(1000);await editSong(0,`L=>{L.splice(0,0,L[0])}`);s=await st();
rec('G3','Repeated chorus line: live stays on the same occurrence',s.live===rep[1]+1,JSON.stringify({first:rep[0],second:rep[1],live:s.live,text:rep[2].slice(0,30)}));}
else rec('G3','Repeated chorus line',null,'song has no repeated line');
// G4 edit another song while live
s=await st();const g4=[s.live,s.text];await editSong(1,`L=>{L.splice(0,0,L[0])}`);s=await st();
rec('G4','Edit a different song while one is live',s.live===g4[0]&&s.text===g4[1],JSON.stringify({live:s.live}));
// G5 style survives restart unchanged (cleanStyle must not alter valid user settings)
const custom={font:'Cinzel',bold:false,italic:true,shadow:true,shadowStrength:17,shadowColor:'#102030',glow:true,glowStrength:22,glowColor:'#aabbcc',outlineSize:4,outlineColor:'#ff0000',gradient:true,color:'#ffdf59',colorEnd:'#526bff',in:'POP',movement:'ZOOM OUT',out:'BLUR DESCEND',reveal:'FULL',revealIn:'CHARACTER',revealOut:'WORD',inDur:1200,movDur:2500,outDur:0,x:-33,y:27,size:185};
await m.ev(`Object.assign(S.style,${JSON.stringify(custom)});applyStyle();save()`);
await m.call('Page.reload');await sleep(4500);await setup();
const got=await m.ev('JSON.stringify(S.style)');const diff=Object.keys(custom).filter(k=>JSON.parse(got)[k]!==custom[k]);
rec('G5','Every custom lyric setting survives a restart unchanged',diff.length===0,diff.length?'changed: '+diff.join(','):'all '+Object.keys(custom).length+' keys equal');
// G5b switching songs keeps each song's own style
await m.clickSel('#songs .song[data-song-index="1"]');await sleep(500);await m.clickSel('#songs .song[data-song-index="0"]');await sleep(500);
const got2=await m.ev('JSON.stringify(S.style)');const diff2=Object.keys(custom).filter(k=>JSON.parse(got2)[k]!==custom[k]);
rec('G5b','Song switch away and back keeps its custom style',diff2.length===0,diff2.join(','));
// G6 main restart while lyrics hidden and output open
await fresh();await m.ev(`Object.assign(S.style,{inDur:300,outDur:300});save()`);
await m.ev('openProjectOutput()');let o=await connect(isOut);await sleep(1500);
await m.key('ArrowDown');await sleep(500);await m.key('x');await sleep(800);
await m.call('Page.reload');await sleep(4500);await setup();
s=await st();let op=await o.ev(`getComputedStyle($('#outputText')).opacity`);
rec('G6','Main restarts while lyrics are hidden: main shows HIDDEN, output stays dark',s.badge==='HIDDEN'&&op==='0',JSON.stringify({badge:s.badge,outOpacity:op}));
await m.key('z');await sleep(900);op=await o.ev(`getComputedStyle($('#outputText')).opacity`);s=await st();
rec('G6b','Z after that restart shows the lyric on the output',op==='1'&&s.badge==='ON OUTPUT',JSON.stringify({badge:s.badge,outOpacity:op}));
// G7 crash recovery: add a loop, crash the output renderer (kills both windows), expect both to come back in sync
await m.ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));await m.ev(`__addLoop('LOOP-A.mp4','#a50')`);await sleep(1500);
for(let i=0;i<3;i++){await m.key('ArrowDown');await sleep(450)}
const beforeCrash=await st();
o.call('Page.crash');await sleep(9000);m.close();o.close();
m=await connect(isMain);await setup();o=await connect(isOut);await sleep(2500);
s=await st();let os;for(let i=0;i<16;i++){os=await o.ev(`(()=>{const v=activeVJLayer();return {text:$('#outputText').textContent,op:getComputedStyle($('#outputText')).opacity,vj:activeVJId(),playing:!!v&&!v.paused,ready:v?v.readyState:-1,waitedMs:${i*500}}})()`);if(os.playing)break;await sleep(500)}
const conn=await m.ev(`document.body.classList.contains('output-connected')`);
rec('G7','Renderer crash: main and output reload and resume the same lyric and loop',s.text===beforeCrash.text&&os.text===s.text&&os.op==='1'&&os.playing&&!!os.vj&&conn,JSON.stringify({before:beforeCrash.text.slice(0,25),main:s.text.slice(0,25),out:os.text.slice(0,25),outOp:os.op,vj:!!os.vj,playing:os.playing,ready:os.ready,waitedMs:os.waitedMs,mainKnowsOutput:conn}));
// G8 an output completely covered by another window (e.g. Project Output captured in OBS while the operator's window
// is on top of it, or a single-screen setup) must keep playing the loop and follow lyric changes.
const coverPs=(...a)=>execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',DIR+'/cover.ps1',...a],{encoding:'utf8'}).trim();
const rOut=coverPs('-Title','vPresenter Project Output','-Mode','cover');await sleep(2500);
const cprobe=`(()=>{const v=typeof activeVJLayer==='function'?activeVJLayer():null;return {vis:document.visibilityState,frames:v?v.getVideoPlaybackQuality().totalVideoFrames:null,paused:v?v.paused:null,text:$('#outputText').textContent,op:getComputedStyle($('#outputText')).opacity}})()`;
const g8a=await o.ev(cprobe);await m.key('ArrowDown');await sleep(2500);
s=await st();const g8b=await o.ev(cprobe);
coverPs('-Title','vPresenter Project Output','-Mode','restore','-Rect',rOut);
rec('G8','Output completely covered by another window keeps playing and follows lyric changes',g8b.paused===false&&g8b.frames>g8a.frames&&g8b.text===s.text&&g8b.op==='1'&&s.badge==='ON OUTPUT',JSON.stringify({outVis:g8b.vis,loopPaused:g8b.paused,framesShown:g8b.frames-g8a.frames,badge:s.badge,main:s.text.slice(0,25),out:g8b.text.slice(0,25),outOp:g8b.op}));
saveResults('resG.json');m.close();o.close();

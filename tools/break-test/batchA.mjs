import fs from 'fs';import {connect,isMain,sleep,rec,saveResults,results} from './bt.mjs';import {DIR,REPO} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA','MILLENIAL REIGN (Adaptation Have You Ever Seen The Rain)','HIMNO #136 - AWIT SA ABULUYAN (PASALAMAT) (MULTI-LANGUAGE)',"PANANAMPALATAYA, PAG-ASA'T PAG-IBIG"];
let m=await connect(isMain);
const fresh=async()=>{await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'));await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);await m.ev(`document.activeElement?.blur?.()`);m.logs.length=0;await sleep(400)};
const st=()=>m.ev('__bt.state()');
const settled=async(ms=1200)=>{await sleep(ms);return st()};
const ok=s=>s.text===s.expect&&s.pending===null&&!s.wait&&!s.hiding;
await fresh();

// A1 rapid down mashing
for(let i=0;i<25;i++){await m.key('ArrowDown');await sleep(25)}
let s=await settled();rec('A1','Mash Down x25 at 25ms',ok(s)&&s.live===Math.min(25,0+25)&&s.visible&&s.opacity==='1',JSON.stringify({live:s.live,op:s.opacity,badge:s.badge,ok:ok(s)}));
// A2 alternate
for(let i=0;i<20;i++){await m.key(i%2?'ArrowUp':'ArrowDown');await sleep(40)}
s=await settled();rec('A2','Alternate Up/Down x20 mid-transition',ok(s)&&s.opacity==='1',JSON.stringify({live:s.live,op:s.opacity,badge:s.badge}));
// A3 hide then navigate then show
await m.key('x');await sleep(60);await m.key('ArrowDown');await m.key('ArrowDown');await sleep(60);await m.key('z');
s=await settled();rec('A3','Hide, move 2 down mid-fade, show',ok(s)&&s.visible&&s.opacity==='1',JSON.stringify({live:s.live,op:s.opacity,badge:s.badge}));
// A4 z/x spam ending on x
for(let i=0;i<21;i++){await m.key(i%2?'z':'x');await sleep(30)}
s=await settled();rec('A4','Z/X spam ending on X (hidden)',!s.visible&&s.opacity==='0'&&s.badge==='HIDDEN',JSON.stringify({vis:s.visible,op:s.opacity,badge:s.badge}));
await m.key('z');s=await settled();rec('A4b','Z after spam shows lyric',s.visible&&s.opacity==='1'&&s.text===s.expect,JSON.stringify({op:s.opacity,badge:s.badge}));
// A5 click a song then press Space (operator habit: Space = next)
await fresh();
await m.clickSel('#songs .song[data-song-index="1"]');await sleep(500);
for(let i=0;i<4;i++){await m.key('ArrowDown');await sleep(450)}
s=await settled(600);const before=s.live;
await m.key(' ');s=await settled();
rec('A5','Space after clicking a song (song button still focused)',s.live===before,'live before '+before+' after '+s.live+' focus='+await m.ev('document.activeElement.className'));
// A5b Enter
for(let i=0;i<3;i++){await m.key('ArrowDown');await sleep(450)}
s=await settled(600);const b2=s.live;await m.ev(`document.querySelector('#songs .song.active').focus()`);
await m.key('Enter');s=await settled();rec('A5b','Enter with playlist song focused',s.live===b2,'live before '+b2+' after '+s.live);
// A6 click hide button then space
await fresh();await m.key('ArrowDown');await sleep(500);
await m.clickSel('#hideLyricsButton');await sleep(500);await m.key(' ');s=await settled();
rec('A6','Space after clicking HIDE button',!s.visible,'visible='+s.visible);
// A7 edit live song, insert line above live
await fresh();
for(let i=0;i<5;i++){await m.key('ArrowDown');await sleep(450)}
s=await settled(500);const liveText=s.text;
await m.ev(`openSongEditor(0)`);await sleep(200);
await m.ev(`(()=>{let t=$('#lyrics');let L=t.value.split('\\n');L.splice(1,0,L[0]);t.value=L.join('\\n')})()`);
await m.ev(`$('#save').click()`);s=await settled();
rec('A7','Edit live song: duplicate a line ABOVE the live line, save',s.text===liveText,'before "'+liveText.slice(0,40)+'" after "'+s.text.slice(0,40)+'"');
// A8 delete live song mid transition
await fresh();await m.key('ArrowDown');await sleep(120);
await m.ev(`window.confirm=()=>true`);await m.ev(`deleteSong(0)`);s=await settled();
rec('A8','Delete live song mid-transition',s.song===0&&s.text===s.expect&&!s.wait,JSON.stringify({song:s.song,live:s.live,badge:s.badge,text:s.text.slice(0,30)}));
// A9 digits without loops
await fresh();for(const k of '1234567890')await m.key(k);s=await settled(300);
rec('A9','Press 0-9 with no VJ loops',m.logs.length===0,m.logs.join('|'));
// A10 type in library search (Up / Down there change lyrics since 1.4.1 unless it lists songs: see I37)
await fresh();await m.clickSel('#librarySearch');for(const k of 'zx12 ')await m.key(k);s=await settled(500);
rec('A10','Type z,x,1,2 in library search',s.live===0&&s.visible,JSON.stringify({live:s.live,vis:s.visible}));
await m.key('Escape');await m.ev(`$('#librarySearch').value='';$('#librarySearch').blur()`);
// A11 typing in editor while modal open: arrows should not move output
await m.ev(`beginNewSong()`);await sleep(100);for(const k of ['ArrowDown','ArrowDown','z','x'])await m.key(k);s=await settled(400);
rec('A11','Arrow/Z/X while typing in New Song name',s.live===0&&s.visible,JSON.stringify({live:s.live,vis:s.visible}));
await m.ev(`$('#cancel').click()`);
// A12 Escape key closes editor? (with typed text)
await m.ev(`beginNewSong();$('#name').value='x';$('#lyrics').value='y'`);await m.key('Escape');await sleep(200);
rec('A12','Escape in New Song editor with unsaved text',null,'modal open after Esc='+await m.ev(`$('#modal').classList.contains('open')`));
await m.ev(`$('#cancel').click()`);
// A13 Clicking the active song again
await fresh();for(let i=0;i<3;i++){await m.key('ArrowDown');await sleep(450)}await m.clickSel('#songs .song.active');s=await settled();
rec('A13','Click the already-live song in playlist',s.live===3,'live after='+s.live);
// A14 long song fast navigation to the end
await fresh();await m.clickSel('#songs .song[data-song-index="3"]');await sleep(300);
const n=await m.ev('song().lines.length');for(let i=0;i<n+5;i++){await m.key('ArrowDown');await sleep(8)}
s=await settled(1500);rec('A14','Hold Down through a '+n+'-line song',ok(s)&&s.live===n-1,JSON.stringify({live:s.live,badge:s.badge,op:s.opacity}));
// A15 long line display check
await m.clickSel('#songs .song[data-song-index="4"]');await sleep(300);
const li=await m.ev(`song().lines.findIndex(l=>l.length>90)`);await m.ev(`showLyric(${li})`);await sleep(1200);
const ov=await m.ev(`(()=>{let t=$('#outputText'),sc=$('#outputScreen').getBoundingClientRect(),r=t.querySelector('.lyric-face').getBoundingClientRect();return {sw:sc.width,sh:sc.height,l:r.left-sc.left,r:sc.right-r.right,t:r.top-sc.top,b:sc.bottom-r.bottom, lines:t.textContent.split('\\n').length}})()`);
rec('A15','Very long lyric line fits preview',ov.l>=0&&ov.r>=0&&ov.t>=0&&ov.b>=0,JSON.stringify(ov));
rec('A_exc','No exceptions in batch',m.logs.length===0,m.logs.slice(0,5).join(' | '));
saveResults('resA.json');m.close();

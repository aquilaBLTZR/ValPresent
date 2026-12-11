import fs from 'fs';import {connect,isMain,sleep,rec,saveResults} from './bt.mjs';import {DIR,REPO} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA','MILLENIAL REIGN (Adaptation Have You Ever Seen The Rain)'];
let m=await connect(isMain);
const setup=async()=>{await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'))};
const fresh=async()=>{await setup();await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);m.logs.length=0;await sleep(300)};
const reload=async()=>{await m.ev('setTimeout(()=>location.reload(),50);1');m.close();await sleep(4500);m=await connect(isMain);await setup()};
await fresh();
// capture downloads instead of saving
const hook=`(()=>{window.__dl=[];if(!window.__dlHooked){window.__dlHooked=1;let o=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){window.__dl.push({name:this.download,href:this.href});return}return o.call(this)}}})()`;
await m.ev(hook);

// B1 storage quota: realistic big playlist (every song has 10 loops w/ thumbnails)
const size=await m.ev(`(()=>{let thumb='data:image/jpeg;base64,'+'A'.repeat(7000);let base=S.songs[0];for(let i=0;i<220;i++){let e=libraryEntries[i];S.songs.push({name:e.title,lines:standardSongLines(e.title,e.lines.join('\\n')),settings:{...defaultSongSettings(),vjLoops:Array.from({length:10},(_,k)=>({id:'vj-x-'+i+'-'+k,name:'loop'+k+'.mp4',thumbnail:thumb,group:'G'}))}})}
let err=null;try{save()}catch(e){err=e.name+': '+e.message}return {err,len:JSON.stringify(S).length}})()`);
rec('B1','Save with a big playlist (220 songs x 10 loops)',!size.err,JSON.stringify(size));
await reload();
const after=await m.ev('S.songs.length');
rec('B1b','Big playlist survives restart',after>=223,'songs after restart='+after);
// what does the user see when a save fails? keep navigating
m.logs.length=0;await m.key('ArrowDown');await sleep(800);
rec('B1c','Lyric navigation after failed save',m.logs.length===0,m.logs.slice(0,3).join(' | '));

// B2 corrupt storage (truncated JSON) at startup
await fresh();
await m.ev(`(()=>{let raw=JSON.stringify(S);localStorage.setItem('__bt_backup',raw);localStorage.setItem(key,raw.slice(0,raw.length/2));})()`);
m.logs.length=0;await m.call("Page.reload");await sleep(4500);await setup();
let b2=await m.ev(`({songs:S.songs.length,title:$('#songtitle').textContent,backup:Object.keys(localStorage)})`);
b2.kept=await m.ev(`(localStorage.getItem(key+'-unreadable')||'').length`);b2.dialog=m.logs.filter(x=>x.startsWith('DIALOG')).join(' ').slice(0,90);rec('B2','Startup with truncated (corrupt) saved data: copy kept + warning',b2.kept>0&&!!b2.dialog,JSON.stringify(b2));await m.ev(`localStorage.removeItem(key+'-unreadable')`);
await m.ev(`localStorage.setItem(key,localStorage.getItem('__bt_backup'))`);await reload();

// B3 wrong shapes from an older/partial save
await m.ev(`(()=>{let o=JSON.parse(localStorage.getItem(key));o.songs.push({name:'BROKEN'});o.songs.push(null);o.song=o.songs.length-2;localStorage.setItem(key,JSON.stringify(o))})()`);
await reload();
b2=await m.ev(`({songs:S.songs.length,title:$('#songtitle').textContent,lyr:$('#lyriclist').children.length})`).catch(e=>({err:e.message}));
rec('B3','Startup with a malformed song entry in saved data',!!b2.title&&m.logs.filter(x=>x.startsWith('EXC')).length===0,JSON.stringify(b2)+' '+m.logs.slice(0,2).join('|'));
await m.ev(`localStorage.setItem(key,localStorage.getItem('__bt_backup'))`);await reload();await m.ev(hook);

// B4 .vplyrics with extreme timings
await fresh();await m.ev(hook);
await m.ev(`(async()=>{let e=__bt.pick('LAHAT NG BAGAY');let d={format:'VPresentLyrics',version:1,song:{name:'LAHAT NG BAGAY (edited)',lines:e.lines},lyricsSettings:{style:{inDur:600000,outDur:600000,outlineSize:500,glowStrength:9999,font:'Comic',size:'big',in:'SPIN'}}};await importLyricsPackage(new File([JSON.stringify(d)],'x.vplyrics'))})()`);
await sleep(300);await m.key('ArrowDown');await sleep(7000);let s=await m.ev('__bt.state()');
rec('B4','.vplyrics with out-of-range style values, then next lyric',s.text===s.expect&&s.opacity==='1',JSON.stringify({badge:s.badge,op:s.opacity,live:s.live,style:await m.ev('[S.style.inDur,S.style.outDur,S.style.outlineSize,S.style.glowStrength,S.style.font]')}));

// B5 .vpsong round trip keeps position, size and transitions
await fresh();await m.ev(hook);
await m.ev(`Object.assign(S.style,{x:12,y:-20,size:140,in:'DESCEND',out:'POP',movement:'ZOOM IN',italic:true,font:'Great Vibes',outlineSize:3});save()`);
const want=await m.ev(`JSON.stringify((({x,y,size,in:i,out,movement,italic,font,outlineSize})=>({x,y,size,in:i,out,movement,italic,font,outlineSize}))(S.style))`);
await m.ev(`exportSong(0)`);await sleep(300);
const got=await m.ev(`(async()=>{let d=__dl.pop();let b=await (await fetch(d.href)).blob();await importSongPackage(new File([b],d.name));let x=S.style;return JSON.stringify((({x,y,size,in:i,out,movement,italic,font,outlineSize})=>({x,y,size,in:i,out,movement,italic,font,outlineSize}))(x))})()`);
rec('B5','.vpsong save/load keeps lyric look',want===got,'saved '+want+' loaded '+got);

// B6 .vplyrics round trip
await fresh();await m.ev(hook);
await m.ev(`Object.assign(S.style,{x:-8,y:15,size:120,in:'BLUR',out:'DESCEND',italic:true});save()`);
const want6=await m.ev(`JSON.stringify([S.style.x,S.style.y,S.style.size,S.style.in,S.style.out,S.style.italic])`);
await m.ev(`exportLyrics(0)`);await sleep(300);
const got6=await m.ev(`(async()=>{let d=__dl.pop();let b=await (await fetch(d.href)).blob();await importLyricsPackage(new File([b],d.name));return JSON.stringify([S.style.x,S.style.y,S.style.size,S.style.in,S.style.out,S.style.italic])})()`);
rec('B6','.vplyrics save/load keeps lyric look',want6===got6,'saved '+want6+' loaded '+got6);

// B7 load a bundled library .vplyrics file from disk
const f=fs.readdirSync(REPO+'/assets/library').find(x=>x.startsWith('LAHAT NG BAGAY'));
const txt=fs.readFileSync(REPO+'/assets/library/'+f,'utf8');
const r7=await m.ev(`(async()=>{try{await importLyricsPackage(new File([${JSON.stringify(txt)}],${JSON.stringify(f)}));return song().name+' '+song().lines.length}catch(e){return 'ERR '+e.message}})()`);
rec('B7','Load bundled library file '+f,!r7.startsWith('ERR'),r7);

// B8 txt import with Windows line endings + BOM + section labels
const r8=await m.ev(`(()=>{let e=__bt.pick('LAHAT NG BAGAY');importLyricsText('\\uFEFFVERSE 1\\r\\n'+e.lines.slice(0,4).join('\\r\\n')+'\\r\\n\\r\\nCHORUS:\\r\\n'+e.lines.slice(4,6).join('\\r\\n'),'LAHAT NG BAGAY.txt');let v=$('#lyrics').value;$('#cancel').click();return {first:JSON.stringify(v.split('\\n')[0]),n:v.split('\\n').length,cr:v.includes('\\r'),bom:v.includes('\\uFEFF')}})()`);
rec('B8','Import .txt with CRLF, BOM and section labels',!r8.cr&&!r8.bom&&r8.n===5,JSON.stringify(r8));
rec('B_exc','No exceptions in batch',m.logs.length===0,m.logs.slice(0,5).join(' | '));
saveResults('resB.json');m.close();

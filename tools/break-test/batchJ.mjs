// Batch J (1.4.2): the menu bar (words, top-down menus and submenus, triangle rule, keyboard, commands, "are you sure"
// boxes), window buttons, the VPresenter Library (several playlists, click to open, right-click save / delete, double-click
// rename, reload, .vplibrary save / load),
// song files (.vpsong layout and presets, .vplyrics preset and animation), Subtitle mode (Arial, hard drop shadow),
// Chroma Output (window, colours, follows the lyrics), Lyrics Output data for vMix (JSON / XML / text), the OBS text file
// (in the test profile through --vp-text-dir) and the Performance Check. Song text comes from the bundled library.
import fs from 'fs';import {connect,isMain,isOut,isVJ,isChroma,sleep,rec,saveResults,targets,DIR} from './bt.mjs';import {startBrowser} from './overlay.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'];
const OV=process.env.OVERLAY_PORT||'7391';
let m=await connect(isMain);
const ev=s=>m.ev(s);
const VK={ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39,Escape:27,Enter:13};
async function key(code,mods=0){let k=code.startsWith('Key')?code.slice(3):code,vk=VK[code]||(k.length===1?k.toUpperCase().charCodeAt(0):0);
 const p={code,key:k.length===1?((mods&8)?k:k.toLowerCase()):code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,modifiers:mods};await m.call('Input.dispatchKeyEvent',{type:'rawKeyDown',...p});await m.call('Input.dispatchKeyEvent',{type:'keyUp',...p});await sleep(90)}
const mv=(x,y)=>m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
async function click(x,y){await mv(x,y);await m.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await m.call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(200)}
async function rclick(x,y){await mv(x,y);await m.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'right',buttons:2,clickCount:1});await m.call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'right',clickCount:1});await sleep(250)}
async function dbl(x,y){await click(x,y);await m.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:2});await m.call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:2});await sleep(250)}
const R=async sel=>JSON.parse(await ev(`JSON.stringify((()=>{let e=${sel};if(!e)return null;let r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height,r:r.right,b:r.bottom,cx:r.left+r.width/2,cy:r.top+r.height/2}})())`));
const TITLE=l=>`[...document.querySelectorAll('.vpm-title')].find(b=>b.textContent===${JSON.stringify(l)})`;
const ITEM=l=>`[...document.querySelectorAll('.vpm-layer .vpm-panel.open .vpm-item')].find(b=>b.querySelector('.vpm-label').textContent.startsWith(${JSON.stringify(l)}))`;
const openSub=()=>ev(`(()=>{let b=document.querySelector('.vpm-layer .vpm-item.vpm-sub-open');return b?b.querySelector('.vpm-label').textContent:''})()`);
const openTop=()=>ev(`document.querySelector('.vpm-top.open .vpm-title')?.textContent||''`);
async function menu(l){await ev(`vpmClose();1`);let t=await R(TITLE(l));await click(t.cx,t.cy);await sleep(150)}
async function swatch(){await menu('Output');let s=await R(`document.querySelector('.vpm-layer .vpm-panel.open .vpm-swatch')`);if(!s)return false;await click(s.cx,s.cy);await sleep(400);return true}
async function subtitleBox(){await swatch();let c=await R(`document.querySelector('#chromaModal.open #vpChromaSub')`);if(c)await click(c.cx,c.cy);await sleep(300);await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());1`);await sleep(200);return !!c}
/* a playlist row in the library panel (opens the panel first) */
async function libRow(id){if(!await ev(`!!document.querySelector('.vlib-pop.open')`)){let t=await R('document.querySelector(".vlib-btn")');await rclick(t.cx,t.cy);/* 2.0: the click opens the Playlist Manager */await sleep(250)}return R(`document.querySelector('.vlib-row[data-id="${id}"]')`)}
async function libMenu(id,label){let rw=await libRow(id);await rclick(rw.cx,rw.cy);let b=await R(`[...document.querySelectorAll('#vpMenu button')].find(b=>b.textContent.startsWith(${JSON.stringify(label)}))`);if(!b)return false;await click(b.cx,b.cy);return true}
async function pick(...path){await menu(path[0]);for(let i=1;i<path.length;i++){let it=await R(ITEM(path[i]));if(!it)return false;if(i<path.length-1){await mv(it.x+30,it.cy);await sleep(250)}else await click(it.x+30,it.cy)}await sleep(400);return true}
const hook=`(()=>{window.__dl=[];if(!window.__dlHooked){window.__dlHooked=1;let o=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){window.__dl.push({name:this.download,href:this.href});return}return o.call(this)}}})()`;
const closeWins=async(match)=>{for(const t of (await targets()).filter(t=>t.type==='page'&&match(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(1200)};
await closeWins(isOut);await closeWins(isVJ);await closeWins(isChroma);
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));await ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));await ev(hook);
await ev(`vpkClose&&vpkClose(true);vpLayers.setLayout('single');if(S.chromaGotham)vpToggleSubtitle(false);1`);
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await ev('document.activeElement?.blur?.()');m.logs.length=0;await sleep(400);

/* ---------- menu bar ---------- */
{let r=JSON.parse(await ev(`JSON.stringify({titles:[...document.querySelectorAll('.vpm-title')].map(b=>b.textContent),icons:document.querySelectorAll('.vpm-bar svg').length,
  oldHidden:getComputedStyle(document.querySelector('.top-actions')).display==='none',win:[...document.querySelectorAll('.vpm-win button')].map(b=>b.getAttribute('aria-label')||b.title),
  drag:getComputedStyle(document.querySelector('.app-header')).webkitAppRegion,barDrag:getComputedStyle(document.querySelector('.vpm-bar')).webkitAppRegion,winDrag:getComputedStyle(document.querySelector('.vpm-win')).webkitAppRegion,
  winRight:Math.round(innerWidth-document.querySelector('.vpm-win').getBoundingClientRect().right)})`));
 rec('J1','The header is a menu bar in words (File, Edit, Output, Control, Settings, Show, Walkthrough, Help; no icons), the old header buttons are gone, and the window has its own minimize / maximize / close at the right edge; the header drags the window, the menus and buttons do not',
  r.titles.join()==='File,Edit,Output,Control,Settings,Show,Walkthrough,Help'&&r.icons===0&&r.oldHidden&&r.win.length===3&&/Minimize/.test(r.win[0])&&/Close/.test(r.win[2])&&r.winRight<=2&&r.drag==='drag'&&r.barDrag==='no-drag'&&r.winDrag==='no-drag',JSON.stringify(r));}

{const want={File:['Playlist Manager…','New Playlist','Import','Save as..','Delete'],/* 2.0: the Playlist Manager first */Edit:['Edit Song…','Delete Song…'],Output:['Project Output','Project Output to Screen','VJ Loop Output','VJ Loop Output to Screen','Scrolling Output','Scrolling Output to Screen','Chroma Output','Lyrics Output','Subtitle Output'],
  Control:['Wireless Control…','Full Control','Lyric Control','VJ Loop Control','Scrolling Control'],Settings:['Output Settings','Keyboard Settings','MIDI Shortcuts','DHPrompter Songs…','Themes',...(await ev(`!!(window.vpUpdate&&vpUpdate.canAuto())`)?['Update Automatically']:[]),/* since 2.0.3 */...((await ev(`window.vpDesktop.gpu().then(g=>g.count)`))>1?['High-Performance Graphics']:[])],/* 2.0: MIDI MAP MODE is in MIDI Shortcuts; High-Performance Graphics with two graphics chips */Show:['Performance Check','Full Screen'],Help:['About vPresenter','Credits','Check for Updates…','Documentation','How to Use vPresenter']};
 const subs={Import:['Add Song…','Load Lyrics…','Load Playlist…'],'Save as..':['Save Song…','Save Lyric…'],Delete:['Delete Current Song…','Delete Playlist…']};
 let got={},bad=[];
 for(const t of Object.keys(want)){await menu(t);let r=JSON.parse(await ev(`JSON.stringify((()=>{let p=document.querySelector('.vpm-layer .vpm-root'),its=[...p.querySelectorAll(':scope>.vpm-item')],rs=its.map(b=>b.getBoundingClientRect()),t=document.querySelector('.vpm-top.open .vpm-title').getBoundingClientRect(),pr=p.getBoundingClientRect();
   return{labels:its.map(b=>b.querySelector('.vpm-label').childNodes[0].textContent.trim()),down:rs.every((r,i)=>!i||(r.top>=rs[i-1].bottom-1&&Math.abs(r.left-rs[0].left)<1)),under:pr.top>=t.bottom-1&&Math.abs(pr.left-t.left)<6,seps:p.querySelectorAll(':scope>.vpm-sep').length}})())`));
  got[t]=r.labels;if(r.labels.join('|')!==want[t].join('|')||!r.down||!r.under)bad.push(t+':'+JSON.stringify(r));
  if(t==='File')for(const s of Object.keys(subs)){let it=await R(ITEM(s));await mv(it.x+30,it.cy);await sleep(300);let q=JSON.parse(await ev(`JSON.stringify((()=>{let a=document.querySelector('.vpm-item.vpm-sub-open'),sp=document.querySelector('.vpm-subpanel.open');if(!a||!sp)return null;let its=[...sp.querySelectorAll(':scope>.vpm-item')],rs=its.map(b=>b.getBoundingClientRect()),ar=a.getBoundingClientRect(),sr=sp.getBoundingClientRect();
    return{labels:its.map(b=>b.querySelector('.vpm-label').childNodes[0].textContent.trim()),side:sr.left>=ar.right-6,level:Math.abs(sr.top-ar.top)<12,down:rs.every((r,i)=>!i||r.top>=rs[i-1].bottom-1)}})())`));
   got[s]=q&&q.labels;if(!q||q.labels.join('|')!==subs[s].join('|')||!q.side||!q.level||!q.down)bad.push(s+':'+JSON.stringify(q));}}
 await ev(`vpmClose();1`);
 rec('J2','Every menu lists its options top-down under its title, with the File categories (Import, Save as.., Delete) opening their own top-down submenus beside them',!bad.length,bad.length?bad.join(' ; ').slice(0,600):JSON.stringify(got).slice(0,400));}

{await menu('File');let a=await openTop();let e=await R(TITLE('Edit'));await mv(e.cx,e.cy);await sleep(250);let b=await openTop();let w=await R(TITLE('Output'));await mv(w.cx,w.cy);await sleep(250);let c=await openTop();
 await key('Escape');let d=await openTop();await menu('Help');let s=await R('[...document.querySelectorAll(".panel.settings h2,.panel.settings h3,.panel.settings .panel-title")][0]||document.querySelector(".panel.settings")');await click(s.x+8,s.y+6);let e2=await openTop();
 rec('J3','A click opens a menu; while one is open, hovering another title switches to it; Escape and a click outside close it',a==='File'&&b==='Edit'&&c==='Output'&&d===''&&e2==='',JSON.stringify({a,b,c,d,e2}));}

{await menu('File');let imp=await R(ITEM('Import'));await mv(imp.x+30,imp.cy);await sleep(250);let s1=await openSub();let sub=await R(`document.querySelector('.vpm-subpanel.open')`);
 let p0={x:imp.x+30,y:imp.cy},p1={x:sub.x+4,y:sub.b-6},crossed=[],held=true;
 for(let i=1;i<=12;i++){let x=p0.x+(p1.x-p0.x)*i/12,y=p0.y+(p1.y-p0.y)*i/12;await mv(x,y);await sleep(16);let under=await ev(`document.elementFromPoint(${x},${y})?.closest('.vpm-item')?.querySelector('.vpm-label')?.textContent||''`),o=await openSub();if(under&&!under.startsWith('Import')&&!under.startsWith('Add')&&!under.startsWith('Load'))crossed.push(under.slice(0,8));if(!o.startsWith('Import'))held=false}
 await sleep(300);let s2=await openSub();
 let sav=await R(ITEM('Save as'));await mv(imp.x+30,imp.cy);await sleep(250);await mv(imp.x+30,sav.cy-6);await sleep(40);await mv(imp.x+30,sav.cy);await sleep(300);let s3=await openSub();
 await ev(`vpmClose();1`);
 rec('J4','Triangle rule: moving diagonally from Import towards its submenu crosses "Save as.." without switching to it; moving straight down onto "Save as.." switches',s1.startsWith('Import')&&crossed.length>0&&held&&s2.startsWith('Import')&&s3.startsWith('Save as'),JSON.stringify({s1,crossed,held,s2,s3}));}

{await menu('File');await key('ArrowDown');let f1=await ev(`document.activeElement.querySelector?.('.vpm-label')?.textContent||''`);await key('ArrowDown');await key('ArrowDown');await key('ArrowRight');let f2=await ev(`document.activeElement.querySelector?.('.vpm-label')?.textContent||''`);let s=await openSub();
 await key('ArrowLeft');let f3=await ev(`document.activeElement.querySelector?.('.vpm-label')?.textContent||''`);await key('ArrowLeft');let t=await openTop();
 let live0=await ev('S.live');await key('ArrowDown');let live1=await ev('S.live');await key('Escape');let t2=await openTop();
 rec('J5','Menus work from the keyboard: arrows move through items, Right opens a submenu, Left goes back or to the menu beside, Escape closes; lyric keys do not change the lyric while a menu is open',
  f1==='Playlist Manager…'&&f2.startsWith('Add Song')&&s.startsWith('Import')&&f3==='Import'&&t==='Help'&&live0===live1&&t2==='',JSON.stringify({f1,f2,s,f3,t,live0,live1,t2}));}

{let r={};await pick('Help','About vPresenter');r.about=await ev(`(()=>{let m=document.querySelector('#vpmAbout.open');return m?m.textContent.match(/vPresenter \\d+\\.\\d+\\.\\d+/)?.[0]:null})()`);await ev(`document.querySelector('#vpmAbout [data-modal-close]')?.click();1`);
 for(const h of ['Check for Updates','Documentation','How to Use vPresenter']){await pick('Help',h);r[h]=await ev(`[...document.querySelectorAll('.modalbg.open')].map(x=>x.querySelector('.modalhead strong')?.textContent).join()`);await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());1`)}
 await pick('Settings','Keyboard Settings');r.keys=await ev(`!!document.querySelector('#shortcutsModal.open')`);await ev(`vpkClose(true);1`);await sleep(200);
 await pick('Settings','Output Settings');r.out=await ev(`!!document.querySelector('#outputSettingsDialog.open')`);await ev(`document.querySelector('#outputSettingsDialog')?.classList.remove('open');1`);
 await pick('Settings','Themes');r.themes=await ev(`[...document.querySelectorAll('.ui-pop')].some(p=>p.getBoundingClientRect().height>40&&getComputedStyle(p).visibility!=='hidden'&&getComputedStyle(p).display!=='none')`);await key('Escape');await ev(`document.body.click();1`);
 await pick('Output','Lyrics Output');r.lyr=await ev(`!!document.querySelector('#overlayModal.open')`);await ev(`document.querySelector('#overlayModal [data-modal-close]')?.click();document.querySelector('#overlayModal')?.classList.remove('open');1`);
 await pick('Output','Subtitle Output');r.sub=await ev(`!!document.querySelector('#subtitleModal.open')`);await ev(`document.querySelector('#subtitleModal')?.classList.remove('open');1`);
 rec('J6','Menu commands open their windows: About (shows the version), Check for Updates (the update window), the two Help placeholders, Keyboard Settings, Output Settings, Themes, Lyrics Output, Subtitle Output',r.about==='vPresenter '+await ev('VP_VERSION')&&r['Check for Updates']==='vPRESENTER UPDATE'&&r.Documentation&&r['How to Use vPresenter']&&r.keys&&r.out&&r.themes&&r.lyr&&r.sub,JSON.stringify(r));}

{await ev(`openOverlaySetup();1`);await sleep(500);let r=JSON.parse(await ev(`JSON.stringify((()=>{let m=document.querySelector('#overlayModal');return{steps:!!m.querySelector('.ov-steps'),help:[...m.querySelectorAll('p')].filter(p=>p.offsetParent&&p.textContent.trim()).length,extra:!!m.querySelector('#vpLyrSub,#vpLyrData,[type=checkbox]:not(#overlayLan):not([data-bc-on]):not([data-bc-use]):not([data-bc-low])'),url:m.querySelector('#overlayUrl').value,copy:!!m.querySelector('#overlayUrl').closest('.ov-url-row').querySelector('button'),lan:m.querySelector('#overlayLan').parentElement.innerText.trim(),state:m.querySelector('#overlayState').textContent,bc:!!m.querySelector('[data-bc-on]'),words:m.querySelector('.modal').innerText.split(/\\s+/).length-(m.querySelector('.vp-bc')?.innerText.trim().split(/\\s+/).length||0)}})())`));
 await ev(`document.querySelector('#overlayModal').classList.remove('open');vpOpenSubtitleOutput();1`);await sleep(500);
 r.st=JSON.parse(await ev(`JSON.stringify((()=>{let m=document.querySelector('#subtitleModal');return{head:m.querySelector('.modalhead strong').textContent,url:m.querySelector('#vpSubUrl').value,data:[...m.querySelectorAll('#vpLyrData [data-url] input')].map(i=>i.value.replace(/^https?:\\/\\/[^/]+/,'')),title:!!m.querySelector('#vpLyrData [data-title]'),text:!!m.querySelector('#vpLyrTextFile'),sub:!!m.querySelector('#vpLyrSub'),lan:m.querySelector('#vpSubLan').parentElement.innerText.trim(),help:[...m.querySelectorAll('p')].filter(p=>p.offsetParent&&p.textContent.trim()).length}})())`));
 await ev(`document.querySelector('#subtitleModal').classList.remove('open');vpChromaColors();1`);await sleep(300);r.chroma=await ev(`document.querySelector('#vpChromaSub').closest('label').innerText.replace(/\\s+/g,' ').trim()`);await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());1`);
 rec('J26','Lyrics Output shows only its browser-source address (with COPY), Allow other computers and, since 2.0.9, Broadcast Link: no subtitle switch, no vMix data, no how-to text. Subtitle Output has its own address (/subtitle) with the vMix data source, the vMix title and the OBS text file, and no switch of its own; the only Subtitle Mode box is Chroma Output\'s',
  !r.steps&&r.help===0&&!r.extra&&/\/overlay$/.test(r.url)&&r.copy&&r.lan==='Allow other computers'&&!/Add the address/.test(r.state)&&r.bc&&r.words<25&&r.st.head==='SUBTITLE OUTPUT · OBS / vMix'&&/\/subtitle$/.test(r.st.url)&&r.st.data.join()==='/data/lyrics.json,/data/lyrics.xml,/data/lyrics.txt'&&r.st.title&&r.st.text&&!r.st.sub&&r.st.lan==='Allow other computers'&&r.st.help===0&&r.chroma==='SUBTITLE MODE (G)',JSON.stringify(r));}

{let n0=await ev('S.songs.length'),name=await ev('S.songs[S.song].name');await pick('File','Delete','Delete Current Song');let shown=await ev(`(()=>{let c=document.querySelector('#vpmConfirm.open');return c?c.textContent.slice(0,160):''})()`);
 await ev(`document.querySelector('#vpmConfirm.open [data-no]').click();1`);await sleep(300);let n1=await ev('S.songs.length');
 await pick('Edit','Delete Song');let shown2=await ev(`!!document.querySelector('#vpmConfirm.open')`);await ev(`document.querySelector('#vpmConfirm.open [data-yes]').click();1`);await sleep(600);let n2=await ev('S.songs.length'),still=await ev(`S.songs.some(s=>s.name===${JSON.stringify(name)})`);
 rec('J7','Delete Current Song (File) and Delete Song (Edit) ask "are you sure" in the app first: Cancel keeps the song, Delete removes it',shown.includes(name)&&n1===n0&&shown2&&n2===n0-1&&!still,JSON.stringify({shown,n0,n1,n2,still}));
 await ev(`__bt.load(${JSON.stringify(SONGS)})`);await sleep(300);}

/* ---------- VPresenter Library ---------- */
await ev(`__addLoop('Blue.mp4','#1d4ed8')`);await sleep(600);
await ev(`(()=>{let L=S.vjLoops.at(-1);song().settings=song().settings||{};getLyricMap(song())[1]=L.id;persistSongSettings();Object.assign(S.style,{font:'Poppins',size:118});applyStyle();save();1})()`);
const firstId=await ev('S.playlistId');
const blueId=await ev('S.vjLoops.at(-1).id');
{let r={};let t=await R('document.querySelector(".vlib-btn")');await rclick(t.cx,t.cy);/* 2.0: the click opens the Playlist Manager */r.open=await ev(`!!document.querySelector('.vlib-pop.open')`);
 let a=await R(`document.querySelector('.vlib-pop [data-act=add]')||[...document.querySelectorAll('.vlib-pop button')].find(b=>/ADD PLAYLIST/.test(b.textContent))`);await click(a.cx,a.cy);await sleep(700);
 await ev(`document.activeElement?.classList?.contains('vlib-input')&&(document.activeElement.value='Youth Service',document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));1`);await sleep(300);
 r.list=await ev(`vpLibrary.list().map(p=>p.name+':'+p.n+(p.open?'*':'')).join(', ')`);r.songs=await ev('S.songs.length');r.loops=await ev('S.vjLoops.length');r.name=await ev(`document.querySelector('.vlib-name').textContent`);
 await ev(`vpLibrary.close();1`);
 await ev(`__bt.load(['MILLENIAL REIGN'])`);await sleep(400);r.loaded=await ev(`S.songs.map(s=>s.name).join()`);
 rec('J8','ADD PLAYLIST in the library (right-click on the books icon) adds a clean playlist with no songs and opens it (its name shows next to PLAYLIST); songs then load into it',r.open&&/Youth Service:0\*/.test(r.list)&&r.songs===0&&r.name==='Youth Service'&&/^MILLENIAL REIGN/.test(r.loaded),JSON.stringify(r));}
const secondId=await ev('S.playlistId');
{let rw=await libRow(firstId);await click(rw.cx,rw.cy);await sleep(1000);let stay=await ev(`!!document.querySelector('.vlib-pop.open')`);
 let r=JSON.parse(await ev(`JSON.stringify({songs:S.songs.map(s=>s.name),font:S.style.font,size:S.style.size,loop:getLyricMap(song())[1],media:S.vjLoops.some(l=>l.id===${JSON.stringify(blueId)})})`));
 rw=await libRow(secondId);await click(rw.cx,rw.cy);await sleep(1000);let back=await ev(`S.songs.map(s=>s.name).join()`);await ev(`vpLibrary.close();1`);
 await ev(`location.reload();1`);await sleep(5000);m.close();m=await connect(isMain);await ev(fs.readFileSync(DIR+'/setup.js','utf8'));await ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));await ev(hook);await ev(`vpLibrary.ready`);await sleep(500);
 let after=JSON.parse(await ev(`JSON.stringify({list:vpLibrary.list().map(p=>p.name+':'+p.n+(p.open?'*':'')),songs:S.songs.map(s=>s.name)})`));
 rec('J9','A click on a playlist in the library opens it (the library stays open, no OPEN button): each one\'s songs come back with their settings and loops; the playlists and the open one survive a reload',stay&&r.songs.join()===SONGS.join()&&r.font==='Poppins'&&r.size===118&&r.loop===blueId&&r.media&&/^MILLENIAL REIGN/.test(back)&&after.songs.length===1&&/^MILLENIAL REIGN/.test(after.songs[0])&&after.list.length===2&&after.list.some(x=>/Youth Service:1\*/.test(x)),JSON.stringify({stay,r,back,after}));}

{await ev(`vpLibrary.switchTo(${JSON.stringify(firstId)})`);await sleep(800);await ev(`__dl.length=0;1`);let saved=await libMenu(firstId,'Save Playlist');await sleep(1200);await ev(`vpLibrary.close();1`);
 let r=JSON.parse(await ev(`(async()=>{let d=__dl.pop();if(!d)return JSON.stringify({none:true});let b=await (await fetch(d.href)).blob();let head=await b.slice(0,8).text();window.__vlb=b;window.__vln=d.name;
  let id=await vlibImport(new File([b],d.name));let rec=await vlibGet(id);let meta=vpLibrary.list().find(p=>p.id===id);let s0=rec.songs[0];
  let mid=s0.settings&&s0.settings.vjLoops&&s0.settings.vjLoops[0]&&s0.settings.vjLoops[0].id;let blob=mid?await loadVJMedia(mid):null;
  return JSON.stringify({name:d.name,head,size:b.size,newName:meta&&meta.name,open:S.playlistId===id,songs:rec.songs.map(s=>s.name),lines:s0.lines.length,font:s0.settings.style.font,link:!!s0.settings.lyricLoops&&s0.settings.lyricLoops['1']===mid,media:!!(blob&&blob.size>1000)})})()`));
 rec('J10','Save Playlist (right-click on a playlist in the library) writes the whole playlist as one .vplibrary (songs, settings, loop links and loop videos); loading it adds it to the library as a new playlist with everything back',saved&&r.name==='Playlist 1.vplibrary'&&r.head==='VPLIB001'&&r.newName==='Playlist 1 (2)'&&!r.open&&r.songs.join()===SONGS.join()&&r.lines>10&&r.font==='Poppins'&&r.link&&r.media,JSON.stringify(r));}

{let r={};let imp=await ev(`vpLibrary.list().find(p=>p.name==='Playlist 1 (2)').id`);let mid=await ev(`(async()=>{let rec=await vlibGet(${JSON.stringify(imp)});return rec.songs[0].settings.vjLoops[0].id})()`);
 await ev(`vpLibrary.switchTo(${JSON.stringify(imp)})`);await sleep(800);
 await pick('File','Delete','Delete Playlist');r.ask=await ev(`(()=>{let c=document.querySelector('#vpmConfirm.open');return c?c.textContent.slice(0,120):''})()`);await ev(`document.querySelector('#vpmConfirm.open [data-no]').click();1`);await sleep(300);
 r.kept=await ev(`vpLibrary.list().some(p=>p.id===${JSON.stringify(imp)})`);
 await pick('File','Delete','Delete Playlist');await ev(`document.querySelector('#vpmConfirm.open [data-yes]').click();1`);await sleep(1200);
 r.list=await ev(`vpLibrary.list().map(p=>p.name+(p.open?'*':'')).join(', ')`);r.gone=await ev(`(async()=>!(await vlibGet(${JSON.stringify(imp)})))()`);
 r.mediaGone=await ev(`(async()=>{try{return !(await loadVJMedia(${JSON.stringify(mid)}))}catch(e){return true}})()`);r.blueKept=await ev(`(async()=>{try{return !!(await loadVJMedia(${JSON.stringify(blueId)}))}catch(e){return false}})()`);
 rec('J11','DELETE PLAYLIST asks first (Cancel keeps it); Delete removes the playlist and opens another, deletes its loop videos, and keeps the videos other playlists still use',r.ask.includes('Playlist 1 (2)')&&r.kept&&!/Playlist 1 \(2\)/.test(r.list)&&/\*/.test(r.list)&&r.gone&&r.mediaGone&&r.blueKept,JSON.stringify(r));}

{let r={};await ev(`vpLibrary.switchTo(${JSON.stringify(secondId)})`);await sleep(800);
 r.menuDel=await libMenu(firstId,'Delete Playlist');await sleep(400);r.ask=await ev(`!!document.querySelector('#vpmConfirm.open')`);await ev(`document.querySelector('#vpmConfirm.open [data-yes]')?.click();1`);await sleep(1200);await ev(`vpLibrary.close();1`);
 r.list=await ev(`vpLibrary.list().map(p=>p.name+(p.open?'*':'')).join(', ')`);r.blueGone=await ev(`(async()=>{try{return !(await loadVJMedia(${JSON.stringify(blueId)}))}catch(e){return true}})()`);
 await ev(`window.__d=vlibRemove(${JSON.stringify(secondId)});1`);await sleep(400);await ev(`document.querySelector('#vpmConfirm.open [data-yes]')?.click();1`);await sleep(1200);
 r.final=await ev(`vpLibrary.list().map(p=>p.name+':'+p.n+(p.open?'*':'')).join(', ')`);r.songs=await ev('S.songs.length');r.head=await ev(`document.querySelector('.vlib-name')?.textContent`);
 await ev(`__bt.load(${JSON.stringify(SONGS)})`);await sleep(500);r.after=await ev(`vpLibrary.list().map(p=>p.name+':'+p.n+(p.open?'*':'')).join(', ')`);
 rec('J12','Delete Playlist from the right-click menu asks first and deletes a closed playlist; it removes its loop videos once no other playlist uses them; deleting the last one leaves the library empty (2.0: no playlist listed, no name next to PLAYLIST), and a song added then makes "Playlist 1"',r.menuDel&&r.ask&&r.list==='Youth Service*'&&r.blueGone&&r.final===''&&r.songs===0&&r.head===''&&/^Playlist 1:\d+\*$/.test(r.after),JSON.stringify(r));}
{let r={};let t=await R('document.querySelector(".vlib-btn")');await rclick(t.cx,t.cy);/* 2.0: the click opens the Playlist Manager */await sleep(250);
 r.buttons=await ev(`[...document.querySelectorAll('.vlib-pop button')].map(b=>b.textContent.trim()).join('|')`);r.words=await ev(`document.querySelector('.vlib-pop').innerText.replace(/\\s+/g,' ').trim()`);
 let rw=await R(`document.querySelector('.vlib-row.active')`);await rclick(rw.cx,rw.cy);r.menu=await ev(`[...document.querySelectorAll('#vpMenu button')].map(b=>b.textContent).join('|')`);await ev(`vpMenuClose();1`);
 let n=await R(`document.querySelector('.vlib-row.active .vlib-n')`);await dbl(n.cx,n.cy);r.box=await ev(`!!(document.activeElement?.classList?.contains('vlib-input')&&document.activeElement.closest('.vlib-pop'))`);
 await ev(`(()=>{let i=document.activeElement;i.value='Choir Practice';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return 1})()`);await sleep(250);r.row=await ev(`document.querySelector('.vlib-row.active .vlib-n')?.textContent`);
 await ev(`vpLibrary.close();1`);await sleep(150);let h=await R(`document.querySelector('.vlib-name')`);await dbl(h.cx,h.cy);r.hbox=await ev(`!!(document.activeElement?.classList?.contains('vlib-input')&&document.activeElement.closest('.side-title'))`);
 await ev(`(()=>{let i=document.activeElement;i.value='Playlist 1';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return 1})()`);await sleep(250);r.head=await ev(`document.querySelector('.vlib-name')?.textContent+'|'+vpLibrary.list().map(p=>p.name).join()`);
 rec('J25','The library shows only ADD PLAYLIST (no other buttons or help text); right-click on a playlist gives Save Playlist / Delete Playlist; double-click on a playlist name, in the library or next to PLAYLIST, renames it in place',
  r.buttons==='×|＋ ADD PLAYLIST'&&!/OPEN|Click a playlist|double-click/i.test(r.words)&&r.menu==='Save Playlist…|Delete Playlist…'&&r.box&&r.row==='Choir Practice'&&r.hbox&&r.head==='Playlist 1|Playlist 1',JSON.stringify(r));}
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await sleep(400);

/* ---------- song files ---------- */
{await ev(`(()=>{let p=VP_STYLE_PRESETS.find(x=>x[0]==='Soft Shadow'),q=VP_MOTION_PRESETS.find(x=>x[0]==='Gentle Rise');Object.assign(S.style,vpStylePreset(p),vpMotionPreset(q),{revealIn:'WORD',inDur:900});applyStyle();save()})()`);await sleep(200);
 await ev(`__dl.length=0;exportLyrics(S.song)`);await sleep(400);
 let r=JSON.parse(await ev(`(async()=>{let d=__dl.pop();let j=JSON.parse(await (await fetch(d.href)).text());window.__lyr=j;return JSON.stringify({name:d.name,app:j.app,preset:j.lyricsSettings.preset,anim:j.lyricsSettings.animation})})()`));
 let back=JSON.parse(await ev(`(async()=>{Object.assign(S.style,{in:'FADE',out:'FADE',revealIn:'FULL',inDur:300,font:'Roboto'});let j=JSON.parse(JSON.stringify(__lyr));j.song.name='LAHAT NG BAGAY (lyrics)';
  await importLyricsPackage(new File([JSON.stringify(j)],'x.vplyrics'));let a=JSON.stringify({in:S.style.in,revealIn:S.style.revealIn,inDur:S.style.inDur,font:S.style.font});
  Object.assign(S.style,{in:'FADE',out:'FADE',revealIn:'FULL',inDur:300});let k=JSON.parse(JSON.stringify(__lyr));k.song.name='LAHAT NG BAGAY (anim only)';delete k.lyricsSettings.style;k.lyricsSettings.style={size:100};await importLyricsPackage(new File([JSON.stringify(k)],'y.vplyrics'));
  return JSON.stringify({a:JSON.parse(a),b:{in:S.style.in,out:S.style.out,revealIn:S.style.revealIn,inDur:S.style.inDur}})})()`));
 rec('J13','A .vplyrics names its look and animation presets and spells out the animation; loading it brings both back, and a file with only the animation block still gets that animation',
  r.app===await ev('VP_VERSION')&&r.preset.look==='Soft Shadow'&&r.preset.motion===null&&r.anim.in==='ASCEND'&&r.anim.revealIn==='WORD'&&r.anim.inDur===900&&back.a.in==='ASCEND'&&back.a.revealIn==='WORD'&&back.a.font==='Montserrat'&&back.b.in==='ASCEND'&&back.b.revealIn==='WORD'&&back.b.inDur===900,JSON.stringify({r,back}));}
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await sleep(400);

{await ev(`__addLoop('Red.mp4','#b91c1c')`);await sleep(600);await ev(`vpLayers.setLayout('layers');1`);await sleep(500);
 let colId=await ev(`(()=>{let L=S.vjLoops.at(-1);vplSetCell(0,0,L.id);vplCommit();getLyricMap(song())[2]='@col:'+S.comp.colIds[0];persistSongSettings();save();return S.comp.colIds[0]})()`);await sleep(300);
 let wantP=JSON.parse(await ev(`JSON.stringify(vpsPresetNames(S.style))`));await ev(`__dl.length=0;exportSong(S.song)`);await sleep(900);await ev(`vpLayers.setLayout('single');1`);await sleep(300);
 let r=JSON.parse(await ev(`(async()=>{let d=__dl.pop();let b=await (await fetch(d.href)).blob();let n=new DataView(await b.slice(8,12).arrayBuffer()).getUint32(0,true);let man=JSON.parse(await b.slice(12,12+n).text());
  await importSongPackage(new File([b],d.name));await new Promise(r=>setTimeout(r,250));let asked=!!document.getElementById('vplLockAsk');document.querySelector('#vplLockAsk .vpl-lock-yes')?.click();await new Promise(r=>setTimeout(r,400));let s=song();return JSON.stringify({fileLayout:man.settings.layout,filePreset:man.settings.preset,asked,layers:vpLayers.on(),name:s.name,slot:!!S.comp.layers[0].cells[0],col:String(getLyricMap(s)[2]||'').startsWith('@col:'),colOk:S.comp.colIds.includes(String(getLyricMap(s)[2]||'').slice(5))})})()`));
 await ev(`vpLayers.setLayout('single');1`);
 rec('J14','A .vpsong keeps the VJ layout it was made in (LAYERS; loading it in a SINGLE playlist asks first, then switches to LAYERS), the layer composition, column lyric links and the preset names',r.fileLayout==='layers'&&r.asked&&r.filePreset&&wantP.look&&r.filePreset.look===wantP.look&&r.filePreset.motion===wantP.motion&&r.layers&&r.slot&&r.col&&r.colOk,JSON.stringify(r));}
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await sleep(400);

/* ---------- Subtitle mode, Chroma Output ---------- */
const FACE=`JSON.stringify((()=>{let t=document.querySelector('#outputText'),f=t&&(t.querySelector('.lyric-face')||t);let cs=getComputedStyle(t),fl=getComputedStyle(f).filter;let n=(fl.match(/-?[\\d.]+px/g)||[]).map(parseFloat);return{text:t.textContent,font:cs.fontFamily,filter:fl,dx:n[0],dy:n[1],blur:n[2],op:cs.opacity,bg:getComputedStyle(document.body).backgroundColor,title:document.title}})())`;
{await ev(`persistSongSettings();S.song=0;S.live=1;cancelLyricMotion();restoreSongSettings(0);render();save();1`);await sleep(600);
 await pick('Output','Chroma Output');await sleep(3000);let c=await connect(isChroma);await sleep(1200);
 let a=JSON.parse(await c.ev(FACE));let line=await ev('song().lines[S.live]');
 await ev(`vpSetChromaColor('#0000ff');1`);await sleep(700);let b=JSON.parse(await c.ev(FACE));
 let sw=await swatch();await ev(`(()=>{let i=document.querySelector('#chromaHex');i.value='#ff00ff';i.dispatchEvent(new Event('change',{bubbles:true}))})();1`);await sleep(700);let cc=JSON.parse(await c.ev(FACE));await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());1`);
 await ev(`S.live=2;render();save();1`);await sleep(1500);let d=JSON.parse(await c.ev(FACE));let line2=await ev('song().lines[S.live]');
 await key('KeyX');await sleep(1500);let e=JSON.parse(await c.ev(FACE));await key('KeyZ');await sleep(1500);
 let ls0=await ev(`localStorage.getItem('vp-html-1.3-v1')`);await c.ev(`S.songs=[];save();1`);await sleep(300);let ls=(await ev(`localStorage.getItem('vp-html-1.3-v1')`))===ls0?'kept':'overwritten';
 rec('J15','Chroma Output opens from the Window menu: lyrics only on a flat colour (green, blue or a custom colour from the colour square on its menu item), following line changes and hide',sw&&a.title==='vPresenter Chroma Output'&&a.bg==='rgb(0, 255, 0)'&&a.text===line&&b.bg==='rgb(0, 0, 255)'&&cc.bg==='rgb(255, 0, 255)'&&d.text===line2&&+e.op<0.05,JSON.stringify({a,b:b.bg,cc:cc.bg,d:d.text,line2,eop:e.op}));
 await ev(`vpSetChromaColor('#00ff00');1`);
 let box=await subtitleBox();await sleep(900);let on=await ev('!!S.chromaGotham');let g=JSON.parse(await c.ev(FACE));
 await ev(`openProjectOutput();1`);await sleep(3500);let o=await connect(isOut);await sleep(800);let po=JSON.parse(await o.ev(FACE));
 let ovs=await ev(`overlayStatus&&overlayStatus.data?1:0`);
 rec('J16','Chroma Output\'s Subtitle Mode (G), in the colour square\'s box (not a Window menu item): Arial with a hard drop shadow to the lower right (no blur) on Chroma Output; Project Output keeps the normal look',on&&/^Arial/.test(g.font)&&g.dx>0&&g.dy>0&&g.dx===g.dy&&(g.blur===0||g.blur===undefined)&&!/^Arial/.test(po.font)&&box&&!(await ev(`[...document.querySelectorAll('.vpm-item .vpm-label')].some(l=>/Subtitle Mode|Chroma Color/i.test(l.textContent))`)),JSON.stringify({on,g,po:po.font}));
 await subtitleBox();
 await o.ev('setTimeout(()=>window.close(),20);1');o.close();await c.ev('setTimeout(()=>window.close(),20);1');c.close();await sleep(1200);
 let left=(await targets()).filter(t=>t.type==='page'&&(isChroma(t.url)||isOut(t.url))).length;
 rec('J17','Chroma Output closes cleanly and does not write the playlist to storage itself (only the main window saves)',left===0&&ls==='kept'&&await ev('S.songs.length')===2,JSON.stringify({left,ls}));}

/* ---------- Subtitle Output: vMix data, OBS text file, vMix title ---------- */
{const get=async p=>{let r=await fetch('http://127.0.0.1:'+OV+p);return{s:r.status,t:await r.text(),ct:r.headers.get('content-type')}};
 await ev(`S.live=3;render();save();1`);await sleep(1200);let line=await ev('song().lines[S.live]');
 let j=await get('/data/lyrics.json'),x=await get('/data/lyrics.xml'),t=await get('/data/lyrics.txt');
 await key('KeyX');await sleep(1200);let jh=await get('/data/lyrics.json'),th=await get('/data/lyrics.txt');await key('KeyZ');await sleep(1000);
 let amp=null;try{await ev(`(()=>{let s=song();s.lines=s.lines.slice();window.__keepLine=s.lines[4];s.lines[4]=s.lines[4]+' & <'+'b>';S.live=4;render();save()})();1`);await sleep(1200);amp=await get('/data/lyrics.xml')}finally{await ev(`(()=>{let s=song();s.lines[4]=window.__keepLine;render();save()})();1`)}
 let jv=JSON.parse(j.t);
 rec('J18','Subtitle Output gives vMix the current lyric as a data source (JSON / XML / text, column "Lyric"), empty while the lyrics are hidden; XML is escaped',
  j.s===200&&jv[0].Lyric===line&&x.t.includes('<Lyric>'+line+'</Lyric>')&&t.t===line&&JSON.parse(jh.t)[0].Lyric===''&&th.t===''&&/&amp; &lt;b&gt;/.test(amp&&amp.t),JSON.stringify({j:j.t,ct:j.ct,x:x.t.slice(-80),t:t.t,jh:jh.t,th:th.t,amp:amp&&amp.t.slice(-70)}));}

{await ev(`S.live=1;render();save();1`);await sleep(900);
 await ev(`vpOpenSubtitleOutput();1`);await sleep(500);await ev(`(()=>{let c=document.querySelector('#vpLyrTextFile');if(!c.checked)c.click()})();1`);await sleep(1200);
 let st=JSON.parse(await ev(`JSON.stringify((({textFile,textFilePath,textError})=>({textFile,textFilePath,textError}))(overlayStatus))`));
 let path=st.textFilePath,shown=await ev(`(()=>{let p=${JSON.stringify(path||'?')},b=document.querySelector('#vpLyrData');return b.textContent.includes(p)||[...b.querySelectorAll('input')].some(i=>i.value===p)})()`);
 await ev(`document.querySelector('#subtitleModal [data-modal-close]')?.click();document.querySelector('#subtitleModal')?.classList.remove('open');1`);await sleep(200);
 const read=()=>{try{return fs.readFileSync(path,'utf8')}catch(e){return 'missing'}};
 let a=read(),la=await ev('song().lines[S.live]');await ev(`S.live=2;render();save();1`);await sleep(1200);let b=read(),lb=await ev('song().lines[S.live]');
 await key('KeyX');await sleep(1200);let c=read();await key('KeyZ');await sleep(1000);
 await ev(`vpOpenSubtitleOutput();1`);await sleep(400);await ev(`(()=>{let c=document.querySelector('#vpLyrTextFile');if(c.checked)c.click()})();1`);await sleep(600);await ev(`document.querySelector('#subtitleModal [data-modal-close]')?.click();document.querySelector('#subtitleModal')?.classList.remove('open');1`);await sleep(200);await ev(`S.live=3;render();save();1`);await sleep(1200);let d=read();
 await ev(`vpOpenSubtitleOutput();1`);await sleep(400);let vx=JSON.parse(await ev(`(async()=>{__dl.length=0;[...document.querySelectorAll('#vpLyrData button')].find(b=>/vMIX TITLE/i.test(b.textContent)).click();await new Promise(r=>setTimeout(r,800));let d=__dl.pop();if(!d)return '{}';let b=new Uint8Array(await (await fetch(d.href)).arrayBuffer()),s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return JSON.stringify({name:d.name,b64:btoa(s)})})()`));
 await ev(`document.querySelector('#subtitleModal [data-modal-close]')?.click();document.querySelector('#subtitleModal')?.classList.remove('open');1`);
 let inProfile=!!path&&!/\\Documents\\/i.test(path)&&/break-test/i.test(path);
 rec('J19','OBS text file: when on, "vPresenter Lyrics.txt" follows the lyric (empty while hidden) and stops changing when off; in tests it is written inside the test profile (--vp-text-dir), never Documents',
  st.textFile&&!st.textError&&inProfile&&shown&&a===la&&b===lb&&c===''&&d===b,JSON.stringify({path,shown,a,b,c,d}));
 /* the .gtzip is read here with node's own CRC, not the app's: stored entries, in vMix's order, CRCs right */
 let gt={name:vx.name,entries:[]},doc='',okZip=false;try{const zlib=await import('zlib');const b=Buffer.from(vx.b64||'','base64');let o=0;
  while(o+30<=b.length&&b.readUInt32LE(o)===0x04034b50){let n=b.readUInt16LE(o+26),x=b.readUInt16LE(o+28),sz=b.readUInt32LE(o+18),name=b.toString('latin1',o+30,o+30+n),data=b.subarray(o+30+n+x,o+30+n+x+sz);
   gt.entries.push(name+(b.readUInt16LE(o+8)===0&&zlib.crc32(data)===b.readUInt32LE(o+14)&&b.readUInt32LE(o+22)===sz?'':'!BAD'));if(name==='document.xml')doc=data.toString('utf8');if(name==='thumbnail.png')gt.png=data.subarray(1,4).toString('latin1');if(name==='[Content_Types].xml')gt.ct=data[0]===0xEF&&/Extension="xml"/.test(data.toString('utf8'))&&/Extension="png"/.test(data.toString('utf8'));o+=30+n+x+sz}
  let e=b.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));okZip=e>0&&b.readUInt16LE(e+10)===gt.entries.length&&b.readUInt32LE(e+16)===o}catch(err){gt.err=String(err)}
 let sh=(doc.match(/<Effect Type="Shadow"[^>]*>/)||[''])[0],off=(sh.match(/Offset="(-?[\d.]+),(-?[\d.]+)"/)||[]).slice(1).map(Number),fade=t=>new RegExp('<Storyboard Type="'+t+'" DataName="Lyric\\.Text">\\s*<Storyboard\\.Animations>\\s*<Fade Object="Lyric" Duration="0\\.3" />').test(doc);
 gt.doc={field:/<TextBlock Name="Lyric"[^>]*FontFamily="Arial"[^>]*FontWeight="Bold"/.test(doc),shadow:sh,fadeIn:fade('DataChangeIn'),fadeOut:fade('DataChangeOut'),onAir:/<Storyboard>\s*<Storyboard\.Animations>\s*<Fade Object="Layer1"/.test(doc)&&/<Storyboard Type="TransitionOut">/.test(doc)};
 rec('J20','SAVE THE vMIX TITLE gives a vMix GT title (.gtzip, stored zip like vMix\'s own, CRCs right): a text field "Lyric" for the data source in Arial Bold with a hard drop shadow (no blur) down-right, fading out and in on every new line (DataChangeOut / DataChangeIn, 0.3 s) instead of cutting',
  gt.name==='vPresenter Lyrics.gtzip'&&gt.entries.join()==='resources.xml,document.xml,thumbnail.png,[Content_Types].xml'&&okZip&&gt.png==='PNG'&&gt.ct&&gt.doc.field&&!/BlurAmount/.test(sh)&&off.length===2&&off[0]>0&&off[0]===off[1]&&gt.doc.fadeIn&&gt.doc.fadeOut&&gt.doc.onAir,JSON.stringify(gt));}

/* ---------- Lyrics Output and Subtitle Output pages, loaded as OBS / vMix load them (headless Edge, each page its own window) ---------- */
{const br=await startBrowser({cdpPort:9345});let r={};
 const PG=`JSON.stringify((()=>{let t=document.querySelector('#outputText'),f=t.querySelector('.lyric-face')||t,n=(getComputedStyle(f).filter.match(/-?[\\d.]+px/g)||[]).map(parseFloat);return{title:document.title,text:t.textContent,op:Number(getComputedStyle(t).opacity).toFixed(2),font:getComputedStyle(t).fontFamily,dx:n[0],dy:n[1],blur:n[2]}})())`;
 const both=async(lp,sp)=>({lp:JSON.parse(await lp.ev(PG)),sp:JSON.parse(await sp.ev(PG)),line:await ev('formatOutputLyric(song().lines[S.live])'),font:await ev(`getComputedStyle(document.querySelector('#outputText')).fontFamily`)});
 const good=x=>x.lp.text===x.line&&x.sp.text===x.line&&x.lp.op==='1.00'&&x.sp.op==='1.00'&&x.lp.font===x.font&&/^Arial/.test(x.sp.font)&&x.sp.dx>0&&x.sp.dx===x.sp.dy&&!x.sp.blur;
 try{const base='http://127.0.0.1:'+OV,lp=await br.openWindow(base+'/overlay'),sp=await br.openWindow(base+'/subtitle');await sleep(2000);
  r.n=JSON.parse(await ev(`JSON.stringify({all:overlayStatus.clients,lyrics:overlayStatus.lyricsClients,subtitle:overlayStatus.subtitleClients})`));
  await menu('Output');r.dots=[await ev(`${ITEM('Lyrics Output')}?.querySelector('.vpm-dot')?.title`),await ev(`${ITEM('Subtitle Output')}?.querySelector('.vpm-dot')?.title`)];await ev(`vpmClose();1`);
  await ev(`vpToggleSubtitle(false);if(!lyricsVisible)showLyrics();showLyric(2);1`);await sleep(1800);r.off=await both(lp,sp);
  await ev(`vpToggleSubtitle(true);showLyric(3);1`);await sleep(1800);r.on=await both(lp,sp);
  await ev(`vpToggleSubtitle(false);1`);lp.close();sp.close()}finally{br.stop()}
 {let t0=Date.now();while(Date.now()-t0<8000){r.after=await ev('overlayStatus.clients');if(!r.after)break;await sleep(250)}r.afterMs=Date.now()-t0}
 rec('J27','Lyrics Output (/overlay) and Subtitle Output (/subtitle) run side by side: Lyrics Output keeps the lyric\'s own look and Subtitle Output is always Arial with a hard shadow, whether Chroma Output\'s Subtitle Mode is on or off; the Window menu dots and counts are per output',
  r.n.all===2&&r.n.lyrics===1&&r.n.subtitle===1&&r.dots.join()==='1 connected,1 connected'&&r.off.lp.title==='vPresenter Lyrics Output'&&r.off.sp.title==='vPresenter Subtitle Output'&&good(r.off)&&good(r.on)&&r.after===0,JSON.stringify(r));}

/* ---------- VJ Loop Output: Project Output without the lyrics ---------- */
{let r={};const VJS=`JSON.stringify((()=>{let t=document.querySelector('#outputText'),vs=[...document.querySelectorAll('#outputScreen video')].filter(v=>(v.src||v.srcObject)&&!v.paused&&v.readyState>=2);return{title:document.title,vis:getComputedStyle(t).visibility,text:t.textContent,playing:vs.length,ids:vs.map(v=>v.dataset.loopId||'').filter(Boolean),t:vs[0]?vs[0].currentTime:-1,layers:[...document.querySelectorAll('#vpLayers video')].filter(v=>v.dataset.loopId&&v.readyState>=2&&!v.paused).length}})())`;
 const mainSt=async()=>JSON.parse(await ev(`JSON.stringify({connected:document.body.classList.contains('output-connected'),lyric:!!lyricsVisible})`));
 /* two loops of its own (the library checks above delete the playlists that had loops) */
 await ev(`(async()=>{if(!S.songs.length)await __bt.load(${JSON.stringify(SONGS)});if(S.vjLoops.length<1)await __addLoop('Red.mp4','#b91c1c');if(S.vjLoops.length<2)await __addLoop('Green.mp4','#15803d');return S.vjLoops.length})()`);await sleep(600);
 await ev(`vpLayers.setLayout('single');if(!lyricsVisible)showLyrics();changeVJLoop(1);1`);await sleep(1500);/* (loop numbers start at 1) */
 await pick('Output','VJ Loop Output');await sleep(3500);let v=await connect(isVJ);await sleep(1500);
 r.a=JSON.parse(await v.ev(VJS));await sleep(700);r.moved=JSON.parse(await v.ev(VJS)).t!==r.a.t;r.mainA=await mainSt();
 r.loop0=await ev('S.vjLoops[0].id');await ev(`changeVJLoop(2);1`);await sleep(2500);r.sw=JSON.parse(await v.ev(VJS)).ids;r.loop1=await ev('S.vjLoops[1].id');
 await ev(`openProjectOutput();1`);await sleep(3500);let o=await connect(isOut);await sleep(1200);
 r.po={...await mainSt(),text:await o.ev(`document.querySelector('#outputText').textContent`),op:await o.ev(`getComputedStyle(document.querySelector('#outputText')).opacity`),line:await ev('formatOutputLyric(song().lines[S.live])'),vjText:JSON.parse(await v.ev(VJS)).text};
 await v.ev('setTimeout(()=>window.close(),20);1');v.close();await sleep(1500);
 r.afterVJ={...await mainSt(),po:(await targets()).some(t=>t.type==='page'&&isOut(t.url))};
 /* LAYERS: the layer composition plays there too */
 await ev(`(()=>{vpLayers.setLayout('layers');let C=S.comp,L=C.layers[0];C.layers.forEach(x=>{x.cells.fill(null);x.liveId=null;x.liveCol=null;x.opacity=1;x.blend='normal';x.bypass=false;x.solo=false});L.cells[0]=S.vjLoops[0].id;vplCommit();document.querySelector('#vplGrid .vpl-cell[data-layer="0"][data-col="0"] .vpl-hit').click();return 1})()`);await sleep(1500);
 await pick('Output','VJ Loop Output');await sleep(3500);v=await connect(isVJ);await sleep(2000);r.L=JSON.parse(await v.ev(VJS));
 await v.ev('setTimeout(()=>window.close(),20);1');v.close();await o.ev('setTimeout(()=>window.close(),20);1');o.close();await sleep(1500);
 await ev(`vpLayers.setLayout('single');1`);await sleep(500);r.left=(await targets()).filter(t=>t.type==='page'&&(isVJ(t.url)||isOut(t.url))).length;
 rec('J28','VJ Loop Output (Window menu) plays the VJ loop full screen without the lyrics, follows loop changes and LAYERS, and is not taken for Project Output: opening or closing it leaves Project Output and the lyrics as they were',
  r.a.title==='vPresenter VJ Loop Output'&&r.a.vis==='hidden'&&r.a.playing>=1&&r.a.ids.includes(r.loop0)&&r.moved&&!r.mainA.connected&&r.mainA.lyric&&r.sw.includes(r.loop1)&&r.po.connected&&r.po.text===r.po.line&&r.po.op==='1'&&r.po.vjText===r.po.line&&r.afterVJ.connected&&r.afterVJ.po&&r.L.layers>=1&&r.L.vis==='hidden'&&r.left===0,JSON.stringify(r));}

/* ---------- Performance Check ---------- */
{await pick('Show','Performance Check');await sleep(10500);
 let r=JSON.parse(await ev(`JSON.stringify({on:!!S.showPerf,chips:[...document.querySelectorAll('.vpm-p')].filter(e=>!e.hidden).map(e=>e.dataset.p+'='+e.querySelector('b').textContent),vis:getComputedStyle(document.querySelector('.vpm-perf')).display!=='none'})`));
 let vals=Object.fromEntries(r.chips.map(s=>s.split('=')));
 await pick('Show','Performance Check');await sleep(300);let off=await ev(`getComputedStyle(document.querySelector('.vpm-perf')).display==='none'&&!S.showPerf`);
 rec('J21','Show > Performance Check shows VPresenter\'s CPU, RAM and VRAM use in percent and its frames per second in the header; it hides again when unticked',r.on&&r.vis&&/^\d+%$/.test(vals.cpu)&&/^\d+%$/.test(vals.ram)&&/^\d+%$/.test(vals.vram)&&+vals.fps>10&&off,JSON.stringify({r,off}));}

/* ---------- light mode ---------- */
{const t0=await ev(`JSON.stringify(S.uiTheme)`);await ev(`S.uiTheme={...S.uiTheme,mode:'light'};applyUiTheme();1`);await sleep(400);
 await menu('File');let it=await R(ITEM('Import'));await mv(it.x+30,it.cy);await sleep(300);
 const L=`(e=>{let c=getComputedStyle(e).backgroundColor.match(/[\\d.]+/g).map(Number);return(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255})`;
 let r=JSON.parse(await ev(`JSON.stringify((()=>{let p=document.querySelector('.vpm-root'),s=document.querySelector('.vpm-subpanel.open'),t=getComputedStyle(p.querySelector('.vpm-label')).color.match(/\\d+/g).map(Number);return{root:${L}(p),sub:${L}(s),text:(t[0]+t[1]+t[2])/3}})())`));
 await ev(`vpmClose();vpLibrary.open();1`);await sleep(300);let lib=await ev(`${L}(document.querySelector('.vlib-pop'))`);await ev(`vpLibrary.close();S.uiTheme=${t0};applyUiTheme();save();1`);await sleep(300);
 rec('J22','Light mode: menus, submenus and the library panel are light with dark text',r.root>0.8&&r.sub>0.8&&r.text<90&&lib>0.8,JSON.stringify({r,lib}));}

/* ---------- MAP MODE on the menus ---------- */
{await ev(`S.keys={};vpkApplied();vpkMap(true);1`);await sleep(300);await menu('Output');let r={};let it=await R(ITEM('Chroma Output'));await click(it.x+30,it.cy);
 r.open=await openTop();r.armed=await ev(`document.querySelector('.vpk-armed')?.dataset.vpkCmd||''`);r.tag=await ev(`document.getElementById('vpkZoneTag')?.textContent||''`);r.win=(await targets()).filter(t=>t.type==='page'&&isChroma(t.url)).length;
 await key('KeyC');await sleep(300);r.key=await ev(`vpKeyLabel('output.chroma')`);r.shown=await ev(`${ITEM('Chroma Output')}?.querySelector('.vpm-key').textContent`);
 await menu('Help');let ab=await R(ITEM('About vPresenter'));await click(ab.x+30,ab.cy);r.plainRan=await ev(`!!document.querySelector('.modalbg.open')`);
 await ev(`document.querySelectorAll('.modalbg.open [data-modal-close]').forEach(b=>b.click());vpkMap(false);vpmClose();S.keys={};vpkApplied();save();1`);await sleep(200);
 rec('J24','MAP MODE works on the menus: a click on a menu command (Window > Chroma Output) arms it without running it, the next key is its new key and the menu shows it; plain menu items (Help > About) do nothing while mapping',
  r.open==='Output'&&r.armed==='output.chroma'&&r.tag==='MAPPING · MENUS'&&r.win===0&&r.key==='C'&&r.shown==='C'&&!r.plainRan,JSON.stringify(r));}

const errs=m.logs.filter(l=>!/Electron Security Warning/.test(l));
rec('J23','No errors in the control window',!errs.length,errs.join(' | ').slice(0,300));
saveResults('resJ.json');m.close();

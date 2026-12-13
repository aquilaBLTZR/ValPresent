// Batch I (1.4.1): lyric presets, letter previews, icon buttons, light-mode contrast, VJ loop tools (50 loops, multi-select,
// right-click menu, drag reorder, delete all), VJ LAYERS (layout, column / clip triggers, blend / opacity / bypass / solo on
// Project Output, drag into slots, per-song compositions) and the keyboard shortcut system (defaults, editor, conflicts,
// reserved keys, presets, map mode). Song text comes from the bundled library; test videos are drawn colour fields.
import fs from 'fs';import {connect,isMain,isOut,sleep,rec,saveResults,targets,DIR} from './bt.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'];
let m=await connect(isMain);
const ev=s=>m.ev(s);
const VK={ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39,Delete:46,Escape:27,Backspace:8,Enter:13};
// A real key press (CDP), mods: 1 Alt, 2 Ctrl, 8 Shift.
async function key(code,mods=0){let k=code.startsWith('Key')?code.slice(3):code.startsWith('Digit')?code.slice(5):code,vk=VK[code]||(k.length===1?k.toUpperCase().charCodeAt(0):0);
 const p={code,key:k.length===1?((mods&8)?k:k.toLowerCase()):code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,modifiers:mods};await m.call('Input.dispatchKeyEvent',{type:'rawKeyDown',...p});await m.call('Input.dispatchKeyEvent',{type:'keyUp',...p});await sleep(150)}
const closeOuts=async()=>{for(const t of (await targets()).filter(t=>t.type==='page'&&isOut(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(1200)};
await closeOuts();
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));await ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));
await ev(`vpkClose&&vpkClose(true);vpkMap&&vpkMap(false);S.keys={};S.keyPresets={};S.keyPreset='';vpkApplied();vpLayers.setLayout('single');1`);
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await ev('document.activeElement?.blur?.()');m.logs.length=0;await sleep(400);
// Adds n loops quickly: one recorded clip, saved under n names.
await ev(`window.__addMany=async(n,color='#1d4ed8')=>{let b=await __mkvid(color,700);for(let i=0;i<n;i++){let ok=false;for(let t=0;t<4&&ok===false;t++){if(t)await new Promise(r=>setTimeout(r,400));ok=await handleVJFile(new File([b],'Loop '+(S.vjLoops.length+1)+'.mp4',{type:'video/mp4'}),'SINGLE LOOPS',true,false)}if(ok===false)return S.vjLoops.length}return S.vjLoops.length};1`);

/* ---------- presets ---------- */
{let r=await ev(`(()=>{let x0={x:S.style.x,y:S.style.y,size:S.style.size,inDur:S.style.inDur,outDur:S.style.outDur};document.querySelector('[data-pt=style]').click();let t=document.querySelectorAll('.vp-pre-style .vp-pre-tile')[12];t.click();let p=VP_STYLE_PRESETS[12],ok=vpStyleMatches(p)&&t.classList.contains('on')&&S.style.x===x0.x&&S.style.y===x0.y&&S.style.size===x0.size;
 let face=document.querySelector('#outputText');return {ok,name:p[0],font:getComputedStyle(face).fontFamily.slice(0,30),nameShown:document.querySelector('.vp-pre-name').textContent}})()`);
 rec('I1','Style preset applies font, colours and effects, keeps position and size',r.ok&&r.nameShown===r.name,JSON.stringify(r));}
{let r=await ev(`(()=>{let d0=[S.style.inDur,S.style.outDur];document.querySelector('[data-pt=motion]').click();let t=document.querySelectorAll('.vp-pre-motion .vp-pre-tile')[27];t.click();let p=VP_MOTION_PRESETS[27],sp=document.querySelector('.vp-pre-speed');let shown=getComputedStyle(sp).display!=='none';
 let inp=sp.querySelector('[data-sp=inDur]');inp.value='900';inp.dispatchEvent(new Event('input',{bubbles:true}));return {match:vpMotionMatches(p),durKept:d0[1]===S.style.outDur,shown,inDur:S.style.inDur,orig:document.getElementById('inDur').value,on:t.classList.contains('on')}})()`);
 rec('I2','Animation preset sets in / out / reveal / movement, not speed; speed sliders appear and drive the transition speed',r.match&&r.durKept&&r.shown&&r.inDur===900&&r.orig==='900'&&r.on,JSON.stringify(r));}
{let r=await ev(`(()=>{let sk=new Set(VP_STYLE_PRESETS.map(p=>JSON.stringify(p.slice(1)))),mk=new Set(VP_MOTION_PRESETS.map(p=>p.slice(1).join('|'))),fonts=new Set([...document.querySelectorAll('#font option')].map(o=>o.value));
 let badS=VP_STYLE_PRESETS.filter(p=>!fonts.has(p[1])||!/^#[0-9a-f]{6}$/i.test(p[4])||p[5]&&!/^#[0-9a-f]{6}$/i.test(p[5])).map(p=>p[0]),badM=VP_MOTION_PRESETS.filter(p=>!STYLE_MOTIONS.includes(p[1])||!STYLE_MOTIONS.includes(p[3])||!REVEAL_MODES.includes(p[2])||!REVEAL_MODES.includes(p[4])||!['STILL','ZOOM IN','ZOOM OUT'].includes(p[5])).map(p=>p[0]);
 let covIn=new Set(VP_MOTION_PRESETS.map(p=>p[1])),covRv=new Set(VP_MOTION_PRESETS.flatMap(p=>[p[2],p[4]])),covMv=new Set(VP_MOTION_PRESETS.map(p=>p[5]));
 return {styles:VP_STYLE_PRESETS.length,uniqS:sk.size,motions:VP_MOTION_PRESETS.length,uniqM:mk.size,badS,badM,inCovered:STYLE_MOTIONS.filter(x=>!covIn.has(x)),rv:covRv.size,mv:covMv.size}})()`);
 rec('I3','50 distinct style presets and 50 distinct animation presets, all valid, every transition and reveal used',r.styles===50&&r.uniqS===50&&r.motions===50&&r.uniqM===50&&!r.badS.length&&!r.badM.length&&!r.inCovered.length&&r.rv===3&&r.mv===3,JSON.stringify(r));}
{await sleep(600);let idle=await ev(`[...document.querySelector('#lyricPresets').getAnimations({subtree:true}),...document.querySelector('#lyricMotionControls').getAnimations({subtree:true})].filter(a=>!(a instanceof CSSTransition)&&a.playState==='running').length`);
 let hov=await ev(`(()=>{let t=document.querySelectorAll('.vp-pre-motion .vp-pre-tile')[5];t.dispatchEvent(new PointerEvent('pointerenter'));let f=()=>t.getAnimations({subtree:true}).filter(a=>!(a instanceof CSSTransition)).length,n=f();t.dispatchEvent(new PointerEvent('pointerleave'));return [n,f()]})()`);
 rec('I4','Animation previews (letter tiles) only run while hovered',idle===0&&hov[0]>0&&hov[1]===0,JSON.stringify({idle,hover:hov[0],after:hov[1]}));}
/* ---------- icons + light mode ---------- */
{let r=await ev(`(()=>{let ids=['projectOutput','outputSettings','overlayOutput','openShortcuts'],icons=ids.map(id=>{let b=document.getElementById(id);return b&&b.querySelector('svg')&&!b.textContent.replace(/\\s/g,'')&&b.getAttribute('aria-label')?1:0});return {icons:icons.join(''),show:document.getElementById('showLyricsButton').textContent.trim(),hide:document.getElementById('hideLyricsButton').textContent.trim(),tip:document.getElementById('projectOutput').title}})()`);
 rec('I5','Header buttons are icons with names (Project Output says its key); SHOW / HIDE keep their text',r.icons==='1111'&&r.show==='SHOW'&&r.hide==='HIDE'&&/Shift\+F/.test(r.tip),JSON.stringify(r));}
{await ev(`S.uiTheme={...S.uiTheme,mode:'light'};applyUiTheme();save();1`);await sleep(1300);
 let r=await ev(`(()=>{const rgb=s=>{let m=s.match(/[\\d.]+/g);return m?m.map(Number):[0,0,0,0]},lum=c=>{let a=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]},bgOf=el=>{for(let e=el;e;e=e.parentElement){let c=rgb(getComputedStyle(e).backgroundColor);if(c[3]===undefined||c[3]>.6)return c}return[255,255,255]};
 let els=[...document.querySelectorAll('.panel button:not(.loop):not(.swatch):not(.vpl-cell):not(.vp-pre-tile),.panel .caption,.panel h3,.song,.lyric,.app-header button')].filter(e=>e.offsetParent&&e.textContent.trim()&&getComputedStyle(e).visibility==='visible'),low=[];
 els.forEach(e=>{let f=lum(rgb(getComputedStyle(e).color)),b=lum(bgOf(e)),ratio=(Math.max(f,b)+.05)/(Math.min(f,b)+.05);if(ratio<4.5)low.push(e.textContent.trim().slice(0,16)+':'+ratio.toFixed(2))});
 let btn=document.querySelector('#transitions [data-t]'),bw=parseFloat(getComputedStyle(btn).borderTopWidth);return {checked:els.length,low:low.slice(0,10),lowCount:low.length,border:bw,light:document.documentElement.getAttribute('data-theme-light')}})()`);
 rec('I6','Light mode: text on every visible control reads at 4.5:1 or better, controls have thick borders',r.light==='1'&&r.checked>40&&r.lowCount===0&&r.border>=1.5,JSON.stringify(r));
 await ev(`S.uiTheme={...S.uiTheme,mode:'dark'};applyUiTheme();save();1`);}
/* ---------- VJ loops ---------- */
{let n=await ev('__addMany(50)');let r=await ev(`(async()=>{let before=S.vjLoops.length,b=await __mkvid('#b91c1c',400),ok=await handleVJFile(new File([b],'Extra.mp4',{type:'video/mp4'}),'SINGLE LOOPS',true,false);return {before,extra:ok,after:S.vjLoops.length,add:document.getElementById('addloop').disabled,count:document.querySelector('#loopGroups .loop-group-title span:last-child')?.textContent,tiles:document.querySelectorAll('#loopGroups .loop').length}})()`);
 rec('I7','A song holds 50 VJ loops; the 51st is refused and ADD LOOP is disabled',n===50&&r.after===50&&r.extra===false&&r.add===true&&r.tiles===50&&/50 \/ 50/.test(r.count||''),JSON.stringify({n,...r}));}
{let r=await ev(`(async()=>{S.vjLoops=S.vjLoops.slice(0,8);renderLoops();save();await changeVJLoop(3);await new Promise(r=>setTimeout(r,900));let liveId=S.vjLoops[S.liveLoop-1]?.id,t=()=>[...document.querySelectorAll('#loopGroups .loop')],c=(el,o)=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,...o}));
 vpLoopSel.clear();c(t()[0],{ctrlKey:true});c(t()[1],{ctrlKey:true});c(t()[5],{shiftKey:true});let sel=[...vpLoopSel].map(id=>S.vjLoops.findIndex(l=>l.id===id)+1).sort((a,b)=>a-b).join(','),liveSame=S.vjLoops[S.liveLoop-1]?.id===liveId;
 t()[6].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:300,clientY:500}));await new Promise(r=>setTimeout(r,60));let menu=[...document.querySelectorAll('#vpMenu button')].map(b=>b.textContent);vpMenuClose();
 c(t()[6],{ctrlKey:true});c(t()[6],{ctrlKey:true});vpLoopSel=new Set([S.vjLoops[0].id,S.vjLoops[1].id]);vpPaintLoopSel();let ids=[...vpLoopSel],p=vpDeleteLoops(ids,true);await new Promise(r=>setTimeout(r,80));let dlg=!!document.querySelector('.vp-confirm');document.querySelector('.vp-confirm [data-ok]').click();await p;
 return {sel,liveSame,menu,dlg,left:S.vjLoops.length,gone:ids.every(id=>!S.vjLoops.some(l=>l.id===id)),liveKept:S.vjLoops[S.liveLoop-1]?.id===liveId}})()`);

 let selOk=r.sel==='2,3,4,5,6'||r.sel==='1,2,3,4,5,6';
 rec('I8','Loops: Ctrl / Shift selection like lyrics, right-click menu, delete selected keeps the live loop playing',selOk&&r.liveSame&&r.menu.some(x=>/Delete all VJ loops/.test(x))&&r.menu.some(x=>/Delete \d+ selected/.test(x))&&r.dlg&&r.left===6&&r.gone&&r.liveKept,JSON.stringify(r));}
{let r=await ev(`(async()=>{let t=()=>[...document.querySelectorAll('#loopGroups .loop')],liveId=S.vjLoops[S.liveLoop-1]?.id,names=()=>S.vjLoops.map(l=>l.name).join('|'),before=S.vjLoops.map(l=>l.id);vpLoopSel=new Set([before[3],before[4]]);vpPaintLoopSel();
 let dt=new DataTransfer(),src=t()[3];src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));let tg=t()[0],r=tg.getBoundingClientRect(),o={bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.left+2,clientY:r.top+4};tg.dispatchEvent(new DragEvent('dragover',o));tg.dispatchEvent(new DragEvent('drop',o));src.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));
 let after=S.vjLoops.map(l=>l.id);return {moved:after[0]===before[3]&&after[1]===before[4]&&after[2]===before[0],liveFollows:S.vjLoops[S.liveLoop-1]?.id===liveId,stuck:document.body.classList.contains('dragging-loop'),saved:JSON.parse(localStorage.getItem(key)).vjLoops.map(l=>l.id).join()===after.join()}})()`);
 rec('I9','Drag reorders loops (a selection moves together), the live loop follows, drag state clears',r.moved&&r.liveFollows&&!r.stuck&&r.saved,JSON.stringify(r));}
{let r=await ev(`(async()=>{let ids=S.vjLoops.map(l=>l.id),other=S.songs[1].settings.vjLoops.length;let p=vpDeleteLoops(ids);await new Promise(r=>setTimeout(r,80));let txt=document.querySelector('.vp-confirm')?.innerText||'';document.querySelector('.vp-confirm [data-ok]').click();await p;let media=await loadVJMedia(ids[0]).catch(()=>null);
 return {txt:txt.replace(/\\n+/g,' / ').slice(0,80),left:S.vjLoops.length,live:S.liveLoop,playing:[...document.querySelectorAll('.vj-output')].some(v=>v.dataset.loopId),mediaGone:!media,other}})()`);
 rec('I10','Delete all VJ loops asks first, then clears the song, stops playback and frees the videos',/Delete all VJ loops/.test(r.txt)&&r.left===0&&r.live===null&&!r.playing&&r.mediaGone,JSON.stringify(r));}
/* ---------- layers ---------- */
await ev(`__addMany(6,'#15803d')`);await ev(`(async()=>{let b=await __mkvid('#b91c1c',600);for(let i=0;i<3;i++)await handleVJFile(new File([b],'Red '+(i+1)+'.mp4',{type:'video/mp4'}),'SINGLE LOOPS',true,false);return 1})()`);
{let r=await ev(`(()=>{vpLayers.setLayout('layers');let deck=document.getElementById('vpDeck'),ctl=document.querySelector('.panel.controls'),lower=document.querySelector('section.lower'),dr=deck.getBoundingClientRect(),lr=lower.getBoundingClientRect(),sr=document.querySelector('.sidebar').getBoundingClientRect();
 let a={deck:getComputedStyle(deck).display,inDeck:deck.contains(ctl),deckBottom:Math.round(window.innerHeight-dr.bottom),fullWidth:dr.width>window.innerWidth*.9,lyricsAbove:lr.bottom<=dr.top+1,playlistAbove:sr.bottom<=dr.top+1,lyricsWide:document.querySelector('.panel.songlines').getBoundingClientRect().width>lr.width*.9};
 vpLayers.setLayout('single');let b={deck:getComputedStyle(deck).display,back:lower.contains(ctl)&&ctl.nextElementSibling?.id==='split-lower'};vpLayers.setLayout('layers');return {a,b}})()`);
 rec('I11','LAYERS layout: full-width VJ deck at the bottom, playlist / settings / lyrics above; SINGLE puts it back',r.a.deck==='grid'&&r.a.inDeck&&r.a.deckBottom<12&&r.a.fullWidth&&r.a.lyricsAbove&&r.a.playlistAbove&&r.a.lyricsWide&&r.b.deck==='none'&&r.b.back,JSON.stringify(r));}
{await ev(`(()=>{let C=S.comp;C.layers.forEach(L=>L.cells.fill(null));let g=S.vjLoops.slice(0,6).map(l=>l.id),red=S.vjLoops.slice(6).map(l=>l.id);C.layers[0].cells[0]=g[0];C.layers[0].cells[1]=g[1];C.layers[1].cells[0]=red[0];C.layers[2].cells[1]=red[1];C.layers.forEach(L=>{L.opacity=1;L.blend='normal';L.bypass=false;L.solo=false;L.liveId=null;L.liveCol=null});C.sel=0;vplCommit();return 1})()`);
 await ev(`document.getElementById('projectOutput').click();1`);await sleep(4000);let o=await connect(isOut);await sleep(1500);
 const stack=`(()=>{let r=document.getElementById('vpLayers');return r?{on:r.classList.contains('on'),layers:[...r.children].map(w=>({z:+w.style.zIndex,blend:w.style.mixBlendMode,op:w.style.opacity,vid:[...w.querySelectorAll('video')].filter(v=>v.dataset.loopId&&!v.paused&&v.readyState>=2).map(v=>v.dataset.loopId),img:!w.querySelector('img').hidden}))}:null})()`;
 await ev(`document.querySelector('.vpl-col[data-col="0"]').click();1`);await sleep(1600);let o1=await o.ev(stack),m1=await ev(stack),ids=await ev(`S.comp.layers.map(l=>l.liveId)`);
 await ev(`(()=>{let C=S.comp;C.layers[1].blend='screen';C.layers[1].opacity=.6;C.layers[0].bypass=true;vplCommit();return 1})()`);await sleep(500);let o2=await o.ev(stack);
 await ev(`(()=>{S.comp.layers[0].bypass=false;S.comp.layers[1].solo=true;vplCommit();return 1})()`);await sleep(400);let o3=await o.ev(stack);
 await ev(`(()=>{S.comp.layers[1].solo=false;vplCommit();document.querySelector('.vpl-col[data-col="1"]').click();return 1})()`);await sleep(1600);let o4=await o.ev(stack),ids4=await ev(`S.comp.layers.map(l=>l.liveId)`);
 let ok1=o1.on&&o1.layers[0].vid[0]===ids[0]&&o1.layers[1].vid[0]===ids[1]&&!o1.layers[2].vid.length&&m1.layers.every(l=>!l.vid.length)&&m1.layers[0].img;
 let ok2=o2.layers[1].blend==='screen'&&o2.layers[1].op==='0.6'&&o2.layers[0].op==='0';let ok3=o3.layers[0].op==='0'&&o3.layers[2].op==='0'&&o3.layers[1].op==='0.6';
 let ok4=o4.layers[0].vid[0]===ids4[0]&&!o4.layers[1].vid.length&&o4.layers[2].vid[0]===ids4[2]&&ids4[1]===null;
 rec('I12','Layers on Project Output: column plays every layer (empty slot clears), blend / opacity / bypass / solo; control window shows stills',ok1&&ok2&&ok3&&ok4,JSON.stringify({ok1,ok2,ok3,ok4,o1:o1.layers.map(l=>l.vid.length),m1:m1.layers.map(l=>l.img)}));
 globalThis.__out=o;}
{let r=await ev(`(()=>{let lib=document.querySelectorAll('#loopGroups .loop')[4],id=S.vjLoops[4].id,dt=new DataTransfer();lib.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));let cell=document.querySelector('.vpl-cell[data-layer="2"][data-col="4"]');cell.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));cell.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));lib.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));
 let placed=S.comp.layers[2].cells[4]===id;let src=document.querySelector('.vpl-cell[data-layer="2"][data-col="4"]'),dt2=new DataTransfer();src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt2}));let t2=document.querySelector('.vpl-cell[data-layer="1"][data-col="5"]');t2.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt2}));t2.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt2}));src.dispatchEvent(new DragEvent('dragend',{bubbles:true}));
 let moved=S.comp.layers[1].cells[5]===id&&S.comp.layers[2].cells[4]===null;let s3=document.querySelector('.vpl-cell[data-layer="1"][data-col="5"]'),dt3=new DataTransfer();s3.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt3}));let t3=document.querySelector('.vpl-cell[data-layer="0"][data-col="6"]');t3.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt3,ctrlKey:true}));t3.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt3,ctrlKey:true}));s3.dispatchEvent(new DragEvent('dragend',{bubbles:true}));
 let copied=S.comp.layers[0].cells[6]===id&&S.comp.layers[1].cells[5]===id;return {placed,moved,copied,stuck:document.body.classList.contains('dragging-loop')}})()`);
 rec('I13','Drag a loop from the library into a slot; drag slots to move them, Ctrl+drag copies',r.placed&&r.moved&&r.copied&&!r.stuck,JSON.stringify(r));}
{let r=await ev(`(async()=>{let a=JSON.stringify(S.comp.layers.map(l=>l.cells));document.querySelector('#songs .song[data-song-index="1"]').click();await new Promise(r=>setTimeout(r,500));let b=S.comp.layers.every(l=>l.cells.every(c=>!c))&&S.comp.layers.length===3;
 document.querySelector('#songs .song[data-song-index="0"]').click();await new Promise(r=>setTimeout(r,800));let back=JSON.stringify(S.comp.layers.map(l=>l.cells))===a;return {b,back}})()`);
 rec('I14','Each song keeps its own layer composition',r.b&&r.back,JSON.stringify(r));}
{let o=globalThis.__out;await o.ev('setTimeout(()=>window.close(),20);1');o.close();await sleep(1500);
 let r=await ev(`(()=>{let r=document.getElementById('vpLayers');return {connected:outputConnected,videos:[...r.querySelectorAll('video')].filter(v=>v.dataset.loopId).length,live:S.comp.layers.filter(l=>l.liveId).length}})()`);
 await ev('setTimeout(()=>location.reload(),30);1');m.close();await sleep(5000);m=await connect(isMain);await sleep(1500);
 let r2=await m.ev(`(()=>({layout:S.vjLayout,deck:getComputedStyle(document.getElementById('vpDeck')).display,live:S.comp.layers.filter(l=>l.liveId).length,cells:S.comp.layers.reduce((n,l)=>n+l.cells.filter(Boolean).length,0)}))()`);await sleep(1500);
 let v2=await m.ev(`[...document.querySelectorAll('#vpLayers video')].filter(v=>v.dataset.loopId&&v.readyState>=2).length`);
 rec('I15','Closing Project Output plays the layers in the control window; layout and composition survive a restart',!r.connected&&r.videos===r.live&&r.live>0&&r2.layout==='layers'&&r2.deck==='grid'&&r2.live===r.live&&r2.cells>=5&&v2===r.live,JSON.stringify({r,r2,v2}));}
/* ---------- shortcuts ---------- */
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));await ev('document.activeElement?.blur?.()');
{await ev(`vpLayers.setLayout('single');Object.assign(S.style,{inDur:300,outDur:300,in:'FADE',out:'FADE',revealIn:'FULL',revealOut:'FULL',movement:'STILL'});applyStyle();save();S.live=2;render();1`);await sleep(400);
 await key('ArrowDown');await sleep(500);let a=await ev('S.live');await key('ArrowUp');await sleep(500);let b=await ev('S.live');
 await key('KeyX');await sleep(700);let hid=await ev('lyricsVisible');await key('KeyZ');await sleep(700);let shown=await ev('lyricsVisible');
 await key('KeyW');let tr=await ev('S.transition');await key('KeyQ');await key('KeyS');let di=await ev('S.durationIndex');await key('KeyA');
 await key('Digit2');await sleep(900);let loop=await ev('S.liveLoop');
 rec('I16','Default keys: arrows move lyrics, Z / X show / hide, Q / W / E and A / S / D, digits play loops (SINGLE)',a===3&&b===2&&hid===false&&shown===true&&tr==='CUT'&&di===1&&loop===2,JSON.stringify({a,b,hid,shown,tr,di,loop}));}
{await ev(`vpkOpen();vpkEd.group='LYRICS';vpkPaintList();document.querySelector('.vpk-lbody [data-id="lyrics.show"] .vpk-chip').click();1`);await key('KeyK');
 await ev(`document.querySelector('.vpk-lbody [data-id="lyrics.hide"] .vpk-chip').click();1`);await key('KeyK');await sleep(150);let warn=await ev(`document.querySelector('.vp-confirm')?.innerText||''`);await ev(`document.querySelector('.vp-confirm [data-ok]').click();1`);await sleep(100);
 let staged=await ev(`JSON.stringify([vpkEd.map['lyrics.show'],vpkEd.map['lyrics.hide']])`);await ev(`document.querySelector('.vpk-lbody [data-id="lyrics.show"] .vpk-add').click();1`);await key('KeyJ');await ev(`document.querySelector('.vpk-save').click();vpkClose();1`);await sleep(200);
 await key('KeyZ');await sleep(600);let z=await ev('lyricsVisible');await key('KeyK');await sleep(700);let k=await ev('lyricsVisible');await key('KeyJ');await sleep(700);let j=await ev('lyricsVisible');

 let st=JSON.parse(staged);rec('I17','Editor: change a key, conflicts ask before moving it, SAVE applies; the old key does nothing',/already used/.test(warn)&&st[0].length===0&&st[1][0]==='KeyK'&&z===true&&k===false&&j===true,JSON.stringify({warn:warn.slice(0,40),staged,z,k,j}));}
{await ev(`vpkOpen();vpkEd.group='LYRICS';vpkPaintList();document.querySelector('.vpk-lbody [data-id="lyrics.toggle"] .vpk-add').click();1`);await key('KeyC',2);let held=await ev(`JSON.stringify(vpkEd.map['lyrics.toggle'])+' '+!!vpkEd.capture`);await key('Escape');await key('Escape');await sleep(150);await ev(`document.querySelector('.vp-confirm [data-ok]')?.click();1`);await sleep(150);
 let r=await ev(`(()=>({open:document.getElementById('shortcutsModal').classList.contains('open'),toggle:JSON.stringify(vpkGet(S.keys,'lyrics.toggle'))}))()`);
 rec('I18','Keys kept by the app (Ctrl+C) cannot be assigned; Esc cancels, then closes',/^\[\] /.test(held)&&!r.open&&r.toggle==='[]',JSON.stringify({held,r}));}
{await ev(`vpkOpen();1`);await ev(`vpkSaveAs();1`);await sleep(150);await ev(`(()=>{let i=document.querySelector('.vp-confirm .vpk-name');i.value='Worship night';document.querySelector('.vp-confirm [data-ok]').click();return 1})()`);await sleep(150);
 await ev(`(()=>{vpkLoadPreset('');document.querySelector('.vpk-save').click();vpkClose(true);return 1})()`);let def=await ev(`JSON.stringify(S.keys)+'|'+S.keyPreset+'|'+Object.keys(S.keyPresets).join()`);
 await ev(`(()=>{vpkOpen();vpkLoadPreset('Worship night');document.querySelector('.vpk-save').click();vpkClose(true);return 1})()`);let wn=await ev(`S.keyPreset+'|'+JSON.stringify(vpkGet(S.keys,'lyrics.show'))`);
 await ev('setTimeout(()=>location.reload(),30);1');m.close();await sleep(5000);m=await connect(isMain);await sleep(800);let after=await m.ev(`S.keyPreset+'|'+JSON.stringify(vpkGet(S.keys,'lyrics.show'))+'|'+window.vpKeyLabel('lyrics.show')`);
 rec('I19','Presets: save as, switch to the default and back; the chosen keys survive a restart',def==='{}||Worship night'&&wn==='Worship night|["KeyJ"]'&&after==='Worship night|["KeyJ"]|J',JSON.stringify({def,wn,after}));}
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));await ev('document.activeElement?.blur?.()');
{await ev(`vpLayers.setLayout('layers');S.comp.layers.forEach(l=>{l.opacity=1;l.bypass=false;l.solo=false});vpLayers.clearAll();1`);await sleep(400);
 await key('Digit1');await sleep(400);let col=await ev(`S.comp.liveCol+':'+S.comp.layers.map(l=>l.liveCol).join(',')`);
 await key('Digit3',1);let sel=await ev('S.comp.sel');await key('Digit2',8);await sleep(300);let clip=await ev('S.comp.layers[2].liveCol');
 await key('ArrowDown',2);let down=await ev('S.comp.sel');await key('ArrowLeft',2);await key('ArrowLeft',2);let op=await ev('S.comp.layers[1].opacity');await key('ArrowRight',2);await key('ArrowRight',2);
 await key('KeyB');let by=await ev('S.comp.layers[1].bypass');await key('KeyB');await key('KeyN');let so=await ev('S.comp.layers[1].solo');await key('KeyN');
 await key('Delete');let del=await ev('S.comp.layers[1].liveId');await key('Delete',8);let all=await ev('S.comp.layers.every(l=>!l.liveId)');
 await key('KeyL',8);let lay=await ev('S.vjLayout');await key('KeyL',8);
 rec('I20','LAYERS keys: digits play columns, Alt+digit selects a layer, Shift+digit plays on it, Ctrl+arrows, B, N, Del, Shift+Del, Shift+L',col.startsWith('0:0,0')&&sel===2&&clip===1&&down===1&&op===.8&&by===true&&so===true&&del===null&&all&&lay==='single',JSON.stringify({col,sel,clip,down,op,by,so,del,all,lay}));}
{await ev(`vpkMap(true);1`);await sleep(150);let bar=await ev(`!document.getElementById('vpkMapBar').hidden`);
 await ev(`document.querySelector('.vpk-route [data-route="sel"]').click();document.querySelector('.vpl-cell[data-layer="0"][data-col="1"]').click();1`);let armed=await ev('vpkArmed?.id');await key('KeyM');let badge=await ev(`document.querySelector('.vpl-cell[data-layer="0"][data-col="1"]').getAttribute('data-vpk-key')`);
 let playing=await ev('S.comp.layers[0].liveCol');await key('Escape');let off=await ev(`document.body.classList.contains('vp-map-mode')`);
 await ev(`vpLayers.select(0);1`);await key('KeyM');await sleep(300);let ran=await ev('S.comp.layers[0].liveCol');
 rec('I21','MAP MODE: click a control, press a key (selected-layer routing); controls do not fire while mapping; the key works afterwards',bar&&armed==='layers.sel.clip.2'&&badge==='M'&&playing!==1&&!off&&ran===1,JSON.stringify({bar,armed,badge,playing,off,ran}));}
await ev(`(()=>{vpLayers.clearAll();vpLayers.setLayout('single');S.keys={};S.keyPresets={};S.keyPreset='';vpkApplied();save();return 1})()`);
const errs=m.logs.filter(l=>!/Electron Security Warning/.test(l));
rec('I22','No errors in the control window',!errs.length,errs.join(' | ').slice(0,300));
saveResults('resI.json');m.close();

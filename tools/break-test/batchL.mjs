// Batch L (2.0 fixes): the file manager's LIST view (columns, sort, folders opened in place with their triangle, Right /
// Left keys, new folder, the watcher inside an open folder, saved view), its LAYERS place (bottom left, the VJ layers in
// the middle and the widest, the lyrics on the right; its splitter; the hidden rail), High-Performance Graphics (the
// faster graphics chip by default, the Settings item writes gpu.json, Performance Check names the chip), MIDI MAP MODE
// (a test controller: click a control, use the controller; a layer's opacity takes a fader; Backspace removes; the MIDI
// Shortcuts dialog's MIDI MAP MODE button, no Settings item) and web VJ Loop Output with .vpc loops (streamed while it plays, paced by the page,
// kept for switching back, a new page starts on the current loop), and the DESKTOP side's drive list (stand-in drives:
// This PC, a drive opened, an SD card plugged in and pulled out, what cannot be changed, delete on a card, hidden items),
// and the finishing touches: LIST opens folders in place on double-click / Enter, the selection box, undo / redo of
// file actions (new folder, rename, delete from the stand-in Recycle Bin, move, copy, a name taken meanwhile), and the
// file manager's own Ctrl+C / Ctrl+V / Ctrl+A.
// Everything stays in the test profile: the file manager's folders come from --vp-desktop-dir / --vp-project-dir and the
// drives from --vp-drives-dir (folders standing in for drives), gpu.json
// is written in the test profile. Song text comes from the bundled library; the .vpc loops are made here (solid colours).
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';import {connect,isMain,isOut,isVJ,sleep,rec,saveResults,targets,DIR} from './bt.mjs';import {startBrowser} from './overlay.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'];
const OV=process.env.OVERLAY_PORT||'7391';
let m=await connect(isMain);
const ev=s=>m.ev(s);
const closeWins=async(match)=>{for(const t of (await targets()).filter(t=>t.type==='page'&&match(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}};
await closeWins(isOut);await closeWins(isVJ);
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));
await ev(`vpkClose&&vpkClose(true);vpLayers.setLayout('single');1`);
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await ev('document.activeElement?.blur?.()');
m.logs.length=0;await sleep(400);
/* the PROJECT side is the open playlist's own folder (2.0; an empty library has none): a real playlist open, then its folder */
await ev(`(async()=>{if(!vpLibrary.list().some(p=>p.open))await vlibAdd('File Tests');await new Promise(r=>setTimeout(r,900));return 1})()`);
const roots=await ev(`window.vpDesktop.files.roots()`);
const DESK=roots.desktopDir||roots.desktop,PROJ=(await ev(`vpFiles.roots().project`))||roots.project,PROFILE=path.dirname(DESK),inProfile=p=>/bt-profile|break-test/i.test(p);
if(!inProfile(DESK)||!inProfile(PROJ)){rec('L0','File manager folders are in the test profile',false,DESK+' | '+PROJ);saveResults('resL.json');process.exit(1)}
const R=sel=>`(()=>{let e=document.querySelector(${JSON.stringify(sel)});if(!e||!e.offsetParent)return null;let r=e.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})()`;

/* test files: a folder with a folder inside, lyrics from the library */
const lyricOf=t=>ev(`(()=>{let e=__bt.pick(${JSON.stringify(t)});return e?e.title+'\\n\\n'+e.lines.join('\\n'):''})()`);
const SET=path.join(DESK,'L Songs'),WEEK=path.join(SET,'Week 1');
fs.rmSync(SET,{recursive:true,force:true});fs.mkdirSync(WEEK,{recursive:true});
fs.writeFileSync(path.join(SET,'LAHAT NG BAGAY.txt'),await lyricOf('LAHAT NG BAGAY'));
fs.writeFileSync(path.join(WEEK,'SA ISANG ARAW LANG.txt'),await lyricOf('SA ISANG ARAW LANG'));
/* two files of different sizes at the top, for sorting */
const TOP=[path.join(DESK,'L HIMNO #000 - DOXOLOGIA.txt'),path.join(DESK,'L LAHAT NG BAGAY.txt')];
fs.writeFileSync(TOP[0],await lyricOf('HIMNO #000 - DOXOLOGIA'));fs.writeFileSync(TOP[1],await lyricOf('LAHAT NG BAGAY'));
await sleep(800);

/* ---------- L1-L7 LIST view ---------- */
{const pane=`#vpFiles .vpf-pane[data-root=desktop]`;
 const rows=()=>ev(`[...document.querySelectorAll('${pane} .vpf-row')].map(r=>({name:r.querySelector('.vpf-name')?.textContent||'',lv:+r.getAttribute('aria-level'),open:r.getAttribute('aria-expanded'),i:+r.dataset.i,size:r.querySelector('.vpf-c-size')?.textContent||''}))`);
 const key=async(k,mods=0)=>{await m.key(k,mods);await sleep(300)};
 const focused=()=>ev(`(()=>{let P=vpFiles.pane('desktop');return P.items[P.focusI]?.name||''})()`);
 await ev(`(()=>{let f=document.getElementById('vpFiles');if(vpFiles.state().both)f.querySelector('.vpf-both').click();if(vpFiles.state().folded)f.querySelector('.vpf-fold').click();f.querySelector('.vpf-tabs [data-root=desktop]').click();return 1})()`);await sleep(500);
 await ev(`vpFiles.go('desktop',${JSON.stringify(DESK)});1`);await sleep(600);
 /* PROJECT in icons (LIST is the default since 2.0), so L7 can see each side keep its own view */
 await ev(`vpfSetZoom(vpFiles.pane('project'),'m');1`);await sleep(300);
 await ev(`(()=>{if(!document.querySelector('${pane} .vpf-list.rows'))document.querySelector('${pane} .vpf-views [data-view=list]').click();return 1})()`);await sleep(700);
 let r=await ev(`({rows:!!document.querySelector('${pane} .vpf-list.rows'),hdr:[...document.querySelectorAll('${pane} .vpf-hdr button')].filter(b=>getComputedStyle(b).display!=='none').map(b=>b.dataset.sort),on:document.querySelector('${pane} .vpf-views [data-view=list]').classList.contains('on')&&!document.querySelector('${pane} .vpf-views [data-view=icons]').classList.contains('on'),role:document.querySelector('${pane} .vpf-list').getAttribute('role')})`);
 let rs=await rows(),set=rs.find(x=>x.name==='L Songs'),lyr=rs.find(x=>x.name==='SA ISANG ARAW LANG.txt');
 rec('L1','LIST view: rows with Name / Size columns (Type / Modified when wide enough), folders with a closed triangle',r.rows&&r.on&&r.role==='tree'&&r.hdr.includes('name')&&r.hdr.includes('size')&&!!set&&set.open==='false'&&set.lv===1&&(!lyr||/B$/.test(lyr.size)),JSON.stringify({r,set,lyr}));
 await ev(`document.querySelector('${pane} .vpf-hdr [data-sort=size]').click();1`);await sleep(300);
 const bySize=await ev(`vpFiles.pane('desktop').items.filter(x=>x.depth===0).map(x=>({d:x.dir,s:x.size}))`);
 await ev(`document.querySelector('${pane} .vpf-hdr [data-sort=size]').click();1`);await sleep(300);
 const bySizeDown=await ev(`vpFiles.pane('desktop').items.filter(x=>x.depth===0&&!x.dir).map(x=>x.size)`);
 await ev(`document.querySelector('${pane} .vpf-hdr [data-sort=name]').click();1`);await sleep(300);
 const files=bySize.filter(x=>!x.d).map(x=>x.s),foldersFirst=bySize.findIndex(x=>!x.d)>=bySize.filter(x=>x.d).length;
 rec('L2','Clicking a column sorts by it (again: the other way), folders stay first',foldersFirst&&files.length>=2&&files.every((s,i)=>!i||files[i-1]<=s)&&bySizeDown.every((s,i)=>!i||bySizeDown[i-1]>=s),JSON.stringify({files,bySizeDown}));
 rs=await rows();set=rs.find(x=>x.name==='L Songs');
 await ev(`document.querySelector('${pane} .vpf-row[data-i="${set.i}"] .vpf-tw').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));1`);await sleep(800);
 rs=await rows();let at=rs.findIndex(x=>x.name==='L Songs'),inside=rs.slice(at+1,at+3);
 const saved=await ev(`JSON.parse(localStorage.getItem('vp-files-2.0')||'{}')`);
 rec('L3','The triangle opens the folder in place: its items follow it, indented, and it stays open (saved)',rs[at]?.open==='true'&&inside.length===2&&inside.every(x=>x.lv===2)&&inside.map(x=>x.name).sort().join('|')==='LAHAT NG BAGAY.txt|Week 1'&&(saved.view?.desktop||'list')==='list'&&(saved.open?.desktop||[]).some(p=>p.toLowerCase()===SET.toLowerCase()),JSON.stringify({rows:rs.slice(at,at+4),open:saved.open,view:saved.view}));
 const live0=await ev(`S.live`);
 const wi=rs.find(x=>x.name==='Week 1').i;
 await ev(`(()=>{let el=document.querySelector('${pane} .vpf-row[data-i="${wi}"]');for(const t of ['mousedown','mouseup','click'])el.dispatchEvent(new MouseEvent(t,{bubbles:true,button:0}));return 1})()`);await sleep(200);
 await key('ArrowRight');await sleep(400);const open1=(await rows()).find(x=>x.name==='SA ISANG ARAW LANG.txt'&&x.lv===3);
 await key('ArrowRight');const f1=await focused();await key('ArrowLeft');const f2=await focused();await key('ArrowLeft');await sleep(300);
 const closed=!(await rows()).some(x=>x.lv===3);await key('ArrowLeft');const f3=await focused();
 rec('L4','Right opens a folder, then steps into it; Left goes to its folder, then closes it (the lyric does not move)',!!open1&&f1==='SA ISANG ARAW LANG.txt'&&f2==='Week 1'&&closed&&f3==='L Songs'&&(await ev(`S.live`))===live0,JSON.stringify({open1:!!open1,f1,f2,closed,f3}));
 fs.writeFileSync(path.join(SET,'SA ISANG ARAW LANG copy.txt'),await lyricOf('SA ISANG ARAW LANG'));await sleep(1800);
 rs=await rows();const nw=rs.find(x=>x.name==='SA ISANG ARAW LANG copy.txt');
 rec('L5','A new file in an open folder shows up by itself, under its folder',!!nw&&nw.lv===2,JSON.stringify(nw||rs.map(x=>x.name)));
 await ev(`document.querySelector('${pane} .vpf-list').focus();1`);await key('N',10);await sleep(500);
 const inRow=await ev(`!!document.activeElement?.closest?.('.vpf-row')&&document.activeElement.classList.contains('vpf-rename')`);
 await ev(`document.activeElement.value='Rehearsal';1`);await key('Enter');await sleep(800);
 rec('L6','Ctrl+Shift+N in the list makes a folder, named in its row',inRow&&fs.existsSync(path.join(DESK,'Rehearsal'))&&(await rows()).some(x=>x.name==='Rehearsal'&&x.lv===1),JSON.stringify({inRow}));
 fs.rmSync(path.join(DESK,'Rehearsal'),{recursive:true,force:true});
 await ev(`document.querySelector('#vpFiles .vpf-tabs [data-root=project]').click();1`);await sleep(500);
 const proj=await ev(`({rows:!!document.querySelector('#vpFiles .vpf-pane[data-root=project] .vpf-list.rows'),icons:document.querySelectorAll('#vpFiles .vpf-pane[data-root=project] .vpf-item:not(.vpf-row)').length})`);
 rec('L7','Each side keeps its own view (Project, set to icons, still shows icons)',!proj.rows,JSON.stringify(proj));
 await ev(`document.querySelector('#vpFiles .vpf-tabs [data-root=desktop]').click();document.activeElement?.blur?.();1`);await sleep(400)}

/* ---------- L8-L10 LAYERS: file manager at the bottom left, layers in the middle (widest), lyrics on the right ---------- */
{await ev(`vpLayers.setLayout('layers');1`);await sleep(900);
 const g=async()=>({f:await ev(R('#vpFiles')),c:await ev(R('section.lower .panel.controls')),l:await ev(R('.panel.songlines')),b:await ev(R('aside.sidebar')),e:await ev(R('aside.settings')),s:await ev(R('section.stage')),W:await ev('innerWidth')});
 const near=(a,b)=>Math.abs(a-b)<2.5;
 let a=await g();
 const okA=!!a.f&&!!a.c&&!!a.l&&near(a.f.l,a.b.l)&&near(a.f.t,a.c.t)&&near(a.f.b,a.c.b)&&a.f.r<=a.c.l&&a.c.l-a.f.r<16&&a.c.r<=a.l.l&&near(a.c.t,a.l.t)&&a.c.w>a.f.w&&a.c.w>a.l.w&&near(a.b.b,a.s.b)&&a.e.b<=a.c.t;
 rec('L8','LAYERS: the file manager at the bottom left, the VJ layers next to it and the widest, the lyrics on the right; playlist and settings keep the stage height',okA,JSON.stringify(a));
 const sp=await ev(R('#vpFilesSplit')),drag=async(dx)=>{let x=sp.l+3,y=sp.t+sp.h/2;await m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});await m.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=10;i++)await m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx*i/10,y,button:'left',buttons:1});await m.call('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+dx,y,button:'left',buttons:0,clickCount:1});await sleep(400)};
 await drag(900);let w=await g();
 rec('L9','Its splitter sets its width, at most 30% of the window (the layers stay the widest)',!!w.f&&w.f.w>a.f.w&&w.f.w<=w.W*.3+1&&w.c.w>w.f.w&&w.c.w>w.l.w&&near(w.f.t,w.c.t),JSON.stringify({before:a.f.w,after:w.f.w,W:w.W,layers:w.c.w,lyrics:w.l.w}));
 const sp2=await ev(R('#vpFilesSplit'));sp.l=sp2.l;await drag(-1200);const h=await g(),folded=await ev(`vpFiles.state().folded`);
 await ev(`document.querySelector('#vpFiles .vpf-fold').click();1`);await sleep(500);const back=await g();
 rec('L10','Dragged to the edge it hides to a thin rail (the layers take the room); its button shows it again',folded&&!!h.f&&h.f.w<=40&&h.c.w>w.c.w&&!!back.f&&back.f.w>=220&&!(await ev(`vpFiles.state().folded`)),JSON.stringify({rail:h.f?.w,layers:h.c?.w,back:back.f?.w}));
 await ev(`vpLayers.setLayout('single');1`);await sleep(600)}

/* ---------- L11-L13 High-Performance Graphics ---------- */
{const gpu=await ev(`window.vpDesktop.gpu()`);
 const gl=await ev(`(()=>{let c=document.createElement('canvas').getContext('webgl'),d=c&&c.getExtension('WEBGL_debug_renderer_info');return d?c.getParameter(d.UNMASKED_RENDERER_WEBGL):''})()`);
 const two=gpu.count>1,vendor=(gpu.name.match(/^(NVIDIA|AMD|Radeon|Intel)/i)||[''])[0];
 rec('L11','With two graphics chips vPresenter draws on the faster one by default',!!gpu.name&&(!two||gpu.choice==='performance'&&(!vendor||gl.toLowerCase().includes(vendor.toLowerCase()))),JSON.stringify({gpu,gl}));
 const menu=async()=>{await ev(`(()=>{let b=[...document.querySelectorAll('nav.vpm-bar > *')].find(b=>/^\\s*settings\\s*$/i.test(b.textContent));b.dispatchEvent(new MouseEvent('click',{bubbles:true}));return 1})()`);await sleep(300);
  return ev(`[...document.querySelectorAll('.vpm-panel .vpm-item')].filter(b=>b.offsetParent).map(b=>({t:b.textContent.replace('✓','').trim(),on:b.getAttribute('aria-checked'),tip:b.title}))`)};
 const close=()=>ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.querySelector('.vpm-bar')&&document.body.click();1`);
 let items=await menu(),it=items.find(x=>/High-Performance Graphics/.test(x.t)),file=path.join(PROFILE,'gpu.json'),read=()=>{try{return JSON.parse(fs.readFileSync(file,'utf8')).gpu}catch{return''}};
 let ok=false,detail='';
 if(!two){ok=!it;detail='one chip: '+JSON.stringify(gpu)}
 else{await ev(`[...document.querySelectorAll('.vpm-panel .vpm-item')].find(b=>/High-Performance/.test(b.textContent)).click();1`);await sleep(500);const f1=read(),msg1=await ev(`document.getElementById('toast').textContent`);await close();await sleep(200);
  const it2=(await menu()).find(x=>/High-Performance Graphics/.test(x.t));await ev(`[...document.querySelectorAll('.vpm-panel .vpm-item')].find(b=>/High-Performance/.test(b.textContent)).click();1`);await sleep(500);const f2=read();
  ok=it.on==='true'&&/Now drawing on: /.test(it.tip)&&f1==='saving'&&/next time/.test(msg1)&&it2.on==='false'&&f2==='performance';detail=JSON.stringify({it,f1,msg1,it2:it2&&it2.on,f2})}
 await close();await sleep(200);
 rec('L12','Settings › High-Performance Graphics (two chips only) saves the choice for the next start',ok,detail);
 const perf=await ev(`window.vpDesktop.perf()`);
 rec('L13','Performance Check knows the graphics chip in use',!!perf&&perf.gpu===gpu.name,JSON.stringify(perf&&perf.gpu))}

/* ---------- L14-L19 MIDI MAP MODE ---------- */
{await ev(`window.__lm=vpMidi.testDevice('L Pad');S.midi={device:'L Pad',map:{}};save();hideLyrics&&lyricsVisible&&hideLyrics();1`);await sleep(300);
 const send=b=>ev(`__lm.send(${JSON.stringify(b)});1`);
 const bar=()=>ev(`(()=>{let b=document.getElementById('vpkMapBar');return b&&!b.hidden?{t:b.querySelector('b').textContent.trim(),m:b.querySelector('.vpk-mapmsg').textContent}:null})()`);
 const click=sel=>ev(`(()=>{let e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return true})()`);
 await ev(`vpOpenMidi();1`);await sleep(600);const btnText=await ev(`document.querySelector('#vpMidiModal [data-onscreen]')?.textContent.trim()`);await click('#vpMidiModal [data-onscreen]');await sleep(300);
 const b0=await bar(),cls=await ev(`document.body.classList.contains('vp-map-mode')&&document.body.classList.contains('vp-midimap')`);
 await click('#showLyricsButton');await sleep(150);const b1=await bar();
 await send([0x90,40,100]);await send([0x80,40,0]);await sleep(300);
 const mp=await ev(`JSON.stringify(vpMidi.state().map['lyrics.show']||null)`),b2=await bar(),badge=await ev(`document.getElementById('showLyricsButton').getAttribute('data-vpk-key')`);
 rec('L14','MIDI Shortcuts › MIDI MAP MODE: click a control, press a pad, it is learned (badge on the control)',btnText==='MIDI MAP MODE'&&cls&&b0?.t==='MIDI MAP MODE'&&/Show lyrics/i.test(b1?.m||'')&&mp==='{"k":"n:0:40","s":"note"}'&&/✓/.test(b2?.m||'')&&badge==='N40',JSON.stringify({btnText,b0,b1,mp,b2,badge}));
 const keys0=await ev(`JSON.stringify(S.keys||{})`);
 await click('#showLyricsButton');await sleep(150);await m.key('Q');await sleep(300);
 const still=await ev(`!!vpMidi.learning()`),keys1=await ev(`JSON.stringify(S.keys||{})`);
 await m.key('Backspace');await sleep(300);const gone=await ev(`!vpMidi.state().map['lyrics.show']`),b3=await bar();
 rec('L15','Keys do not map in MIDI MAP MODE; Backspace removes the control\'s MIDI',still&&keys0===keys1&&gone&&/MIDI removed/.test(b3?.m||''),JSON.stringify({still,keysSame:keys0===keys1,gone,b3}));
 await click('#showLyricsButton');await sleep(150);await send([0x90,41,100]);await send([0x80,41,0]);await sleep(300);
 await m.key('Escape');await sleep(200);await m.key('Escape');await sleep(300);
 const off=await ev(`!document.body.classList.contains('vp-map-mode')&&!document.body.classList.contains('vp-midimap')`);
 await send([0x90,41,100]);await send([0x80,41,0]);await sleep(500);
 rec('L16','After MAP MODE the learned pad runs its command',off&&await ev(`!!lyricsVisible`),JSON.stringify({off}));
 await ev(`vpLayers.setLayout('layers');1`);await sleep(900);
 await ev(`vpMidiMap(true);1`);await sleep(200);
 await click('.vpl-head[data-layer="0"] [data-a=opacity]');await sleep(150);const b4=await bar();
 for(let v=0;v<=127;v+=9){await send([0xB0,7,v]);await sleep(15)}await sleep(700);
 const fm=await ev(`JSON.stringify(vpMidi.state().map['fader.L1.opacity']||null)`);await m.key('Escape');await m.key('Escape');await sleep(200);
 await send([0xB0,7,64]);await sleep(300);const op=await ev(`S.comp.layers[0].opacity`);await send([0xB0,7,127]);await sleep(300);const op2=await ev(`S.comp.layers[0].opacity`);
 rec('L17','In LAYERS a layer\'s opacity slider takes a fader (it then moves that layer\'s opacity)',/Layer 1 opacity/.test(b4?.m||'')&&fm==='{"k":"c:0:7","s":"abs"}'&&Math.abs(op-.5)<.03&&op2===1,JSON.stringify({b4,fm,op,op2}));
 await ev(`vpLayers.setLayout('single');S.midi.device='';save();vpMidiMap(true);1`);await sleep(200);const b5=await bar();
 await click('#hideLyricsButton');await sleep(150);const armed=await ev(`!!vpMidi.learning()`);await m.key('Escape');await m.key('Escape');await sleep(200);
 rec('L18','Without a chosen controller MIDI MAP MODE asks for one first (nothing is armed)',/Choose your MIDI controller first/.test(b5?.m||'')&&!armed,JSON.stringify({b5,armed}));
 await ev(`S.midi.device='L Pad';save();vpOpenMidi();1`);await sleep(600);
 const hasBtn=await click('#vpMidiModal [data-onscreen]');await sleep(300);
 const r=await ev(`({dlg:document.getElementById('vpMidiModal').classList.contains('open'),map:document.body.classList.contains('vp-midimap')})`);await m.key('Escape');await sleep(200);
 await ev(`(()=>{let b=[...document.querySelectorAll('nav.vpm-bar > *')].find(b=>/^\\s*settings\\s*$/i.test(b.textContent));b.dispatchEvent(new MouseEvent('click',{bubbles:true}));return 1})()`);await sleep(300);
 r.menu=await ev(`[...document.querySelectorAll('.vpm-panel .vpm-item')].map(b=>b.textContent.trim())`);await m.key('Escape');await sleep(200);
 rec('L19','MIDI Shortcuts › MIDI MAP MODE closes the dialog and starts the mode; the Settings menu no longer has its own item',hasBtn&&!r.dlg&&r.map&&r.menu.some(t=>/MIDI Shortcuts/.test(t))&&!r.menu.some(t=>/MIDI Map Mode/i.test(t)),JSON.stringify({hasBtn,...r}));
 await ev(`if(document.body.classList.contains('vp-map-mode'))vpMidiMap(false);S.midi={device:'',map:{}};save();__lm.remove();delete window.__lm;1`)}

/* ---------- L20-L23 web VJ Loop Output with .vpc loops ---------- */
/* a VPC1 loop of one colour: DXT1 blocks, frames stored raw (flags 0) */
const mkvpc=([r,g,b],n=60,W=320,H=180)=>{const c=((r>>3)<<11)|((g>>2)<<5)|(b>>3),fsz=W*H/2,head=Buffer.alloc(36+n*4),frames=[];
 head.writeUInt32LE(0x31435056,0);head.writeUInt32LE(1,4);head.writeUInt32LE(W,8);head.writeUInt32LE(H,12);head.writeFloatLE(30,16);head.writeUInt32LE(n,20);head.writeUInt32LE(0x31545844,24);head.writeUInt32LE(0,28);head.writeUInt32LE(0,32);
 for(let f=0;f<n;f++){const fr=Buffer.alloc(fsz);for(let o=0;o<fsz;o+=8){fr.writeUInt16LE(c,o);fr.writeUInt16LE(c,o+2)}frames.push(fr);head.writeUInt32LE(fsz,36+f*4)}return Buffer.concat([head,...frames])};
{const add=async(name,rgb)=>ev(`(async()=>{let s=atob(${JSON.stringify(mkvpc(rgb).toString('base64'))}),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);await vp20AddLoops([new File([a],${JSON.stringify(name)})]);let i=S.vjLoops.findIndex(l=>l.name===${JSON.stringify(name)});return{i:i+1,id:S.vjLoops[i]?.id||''}})()`);
 await ev(`vpLayers.setLayout('single');1`);
 const A=await add('L Check A.vpc',[29,78,216]),B=await add('L Check B.vpc',[234,88,12]);
 const br=await startBrowser({cdpPort:9354,profile:path.join(DIR,'results','.l-web')});
 const ACT=`[...document.querySelectorAll('.vj-output')].find(x=>x.dataset.active==='true')`;
 const waitLoop=async(c,id,ms=6000)=>{const t0=Date.now();while(Date.now()-t0<ms){const r=await c.ev(`(()=>{let v=${ACT};return v&&v.dataset.loopId===${JSON.stringify(id)}&&v.readyState>=2})()`);if(r)return Date.now()-t0;await sleep(50)}return -1};
 const fps=c=>c.ev(`(async()=>{let v=${ACT};if(!v||!v.requestVideoFrameCallback)return -1;let n=0,on=true;const cb=()=>{n++;if(on)v.requestVideoFrameCallback(cb)};v.requestVideoFrameCallback(cb);await new Promise(r=>setTimeout(r,2000));on=false;return n/2})()`);
 try{const base='http://127.0.0.1:'+OV;
  await ev(`changeVJLoop(${A.i});1`);await sleep(500);
  let vp=await br.openWindow(base+'/vjloop');const tA=await waitLoop(vp,A.id,8000);await sleep(800);
  const s1=await vp.ev(`({stats:VPCLoop.stats?{remote:VPCLoop.stats.remote,kept:VPCLoop.stats.kept,paced:VPCLoop.stats.paced}:null,stream:(()=>{let v=${ACT};return!!v&&v.srcObject instanceof MediaStream})()})`),rate=await fps(vp);
  rec('L20','Web VJ Loop Output streams a .vpc (plays before the whole file is in), paced by the page, at the loop\'s rate',tA>=0&&s1.stream&&s1.stats?.remote>=1&&s1.stats?.paced>=1&&rate>=24,JSON.stringify({tA,...s1,fps:rate}));
  await ev(`changeVJLoop(${B.i});1`);const tB=await waitLoop(vp,B.id);await sleep(1200);
  await ev(`changeVJLoop(${A.i});1`);const tA2=await waitLoop(vp,A.id);await sleep(300);
  const s2=await vp.ev(`({kept:VPCLoop.stats.kept,keep:VPCLoop.stats.keep()})`);
  rec('L21','Switching loops in the web page is quick, and switching back uses the kept download',tB>=0&&tB<2000&&tA2>=0&&tA2<1500&&s2.kept>=1,JSON.stringify({tB,tA2,...s2}));
  await vp.call('Page.close').catch(()=>{});vp.close();await sleep(2000);
  const st=await ev(`vp20Web?.vjloopClients`);
  await ev(`changeVJLoop(${B.i});1`);await sleep(1200);
  /* a new page records every loop it shows from its first moment (the server must not replay the old loop) */
  const first=(await targets(9354)).find(t=>t.type==='page'),b0=await connect(u=>u===first.url,9354);const blank='data:text/html,<title>L22</title>';
  await b0.call('Target.createTarget',{url:blank,newWindow:true});b0.close();const nv=await connect(u=>u===blank,9354);
  await nv.call('Page.enable');await nv.call('Page.addScriptToEvaluateOnNewDocument',{source:`window.__seen=[];new MutationObserver(ms=>{for(const x of ms)if(x.attributeName==='data-loop-id'&&x.target.dataset.loopId)window.__seen.push(x.target.dataset.loopId)}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-loop-id']});`});
  await nv.call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
  await nv.call('Page.navigate',{url:base+'/vjloop'});await sleep(500);const tN=await waitLoop(nv,B.id,8000);const seen=await nv.ev(`window.__seen||[]`);
  rec('L22','A web page opened later starts on the current loop (not the one shown before it was closed)',st===0&&tN>=0&&seen.length>=1&&!seen.includes(A.id),JSON.stringify({clientsWhileClosed:st,tN,seen:seen.map(x=>x===A.id?'A':x===B.id?'B':x)}));
  nv.close()}finally{br.stop()}
 await ev(`(async()=>{await vpDeleteLoops(S.vjLoops.filter(l=>/^L Check [AB]\\.vpc$/.test(l.name)).map(l=>l.id),false);return 1})()`).catch(()=>{});
 await sleep(800)}

/* cleanup: icons again, the test folder removed */
await ev(`(()=>{let p='#vpFiles .vpf-pane[data-root=desktop]';if(document.querySelector(p+' .vpf-list.rows'))document.querySelector(p+' .vpf-views [data-view=icons]').click();return 1})()`);
fs.rmSync(SET,{recursive:true,force:true});for(const f of TOP)fs.rmSync(f,{force:true});await sleep(500);
/* ---------- L23-L28 the DESKTOP side's drive list (stand-in drives from --vp-drives-dir) ---------- */
{const DRIVES=path.join(PROFILE,'fm-drives'),C=path.join(DRIVES,'Local Disk (C)'),SD=path.join(DRIVES,'SD Card (E)');
 const pane='#vpFiles .vpf-pane[data-root=desktop]',P=x=>ev('(()=>{let P=vpFiles.pane("desktop");return '+x+'})()');
 const crumbs=()=>ev(`[...document.querySelectorAll('${pane} .vpf-crumbs button')].map(b=>b.textContent).join(' > ')`);
 const waitFor=async(js,ms=4000)=>{let t=Date.now();while(Date.now()-t<ms){if(await ev(js))return Date.now()-t;await sleep(100)}return -1};
 fs.rmSync(SD,{recursive:true,force:true});
 await ev(`(()=>{document.querySelector('#vpFiles .vpf-tabs [data-root=desktop]').click();let p='${pane}';if(!document.querySelector(p+' .vpf-list.rows'))document.querySelector(p+' .vpf-views [data-view=list]').click();return 1})()`);
 await ev(`vpFiles.go('desktop','::pc')`);await sleep(600);
 let a=await P('({dir:P.dir,items:P.items.map(i=>i.name+"|"+(i.drive||(i.desk?"desk":""))),up:P.el.querySelector(".vpf-up").disabled,nf:P.el.querySelector(".vpf-new").disabled,type:[...P.el.querySelectorAll(".vpf-row .vpf-c-type")].map(e=>e.textContent),drag:[...P.el.querySelectorAll(".vpf-item")].map(e=>(e.querySelector(".vpf-grab")||e).getAttribute("draggable"))})');
 rec('L23','DESKTOP starts on This PC: Desktop first, then every drive (type, no drag); Up and New folder are off there',a.dir==='::pc'&&a.items[0]==='Desktop|desk'&&a.items.includes('Local Disk (C)|fixed')&&a.items.includes('Data (D)|fixed')&&a.up&&a.nf&&a.type.includes('Local Disk')&&a.drag.every(d=>d==='false')&&(await crumbs())==='This PC',JSON.stringify(a));
 await ev(`vpFiles.go('desktop',${JSON.stringify(path.join(DRIVES,'Data (D)'))})`);await sleep(500);const c1=await crumbs();
 await ev(`document.querySelector('${pane} .vpf-up').click();1`);await sleep(600);const back=await P('P.dir');
 rec('L24','A drive opens (This PC > drive), and Up from the drive goes back to This PC',c1==='This PC > Data (D)'&&back==='::pc',c1+' | '+back);
 fs.mkdirSync(path.join(SD,'DCIM'),{recursive:true});
 const plug=await waitFor('vpFiles.pane("desktop").items.some(i=>i.drive==="removable"&&/SD Card/.test(i.name))');
 await ev(`vpFiles.go('desktop',${JSON.stringify(path.join(SD,'DCIM'))})`);await sleep(500);const inCard=await crumbs();
 fs.rmSync(SD,{recursive:true,force:true});
 const pull=await waitFor('vpFiles.pane("desktop").dir==="::pc"&&!vpFiles.pane("desktop").items.some(i=>/SD Card/.test(i.name))');
 rec('L25','An SD card plugged in shows up by itself (Removable Disk); pulled out while open, the panel goes back to This PC',plug>=0&&plug<3500&&inCard==='This PC > SD Card (E) > DCIM'&&pull>=0&&pull<3500,JSON.stringify({plugMs:plug,inCard,pullMs:pull}));
 const tries=await ev(`(async()=>{let F=window.vpDesktop.files,r={};for(const [n,f] of Object.entries({rename:()=>F.rename(${JSON.stringify(C)},'X'),mkdir:()=>F.mkdir('::pc'),remove:()=>F.remove([${JSON.stringify(C)}]),copyTo:()=>F.copy([],'::pc',false)}))try{r[n]=await f()}catch(e){r[n]='refused'}return r})()`);
 await ev(`(()=>{let P=vpFiles.pane('desktop'),i=P.items.findIndex(x=>x.drive);P.el.querySelector('.vpf-item[data-i="'+i+'"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:700}));return 1})()`);await sleep(250);
 const menu=await ev(`[...document.querySelectorAll('.vpf-menu button')].map(b=>b.textContent.trim().replace(/\\s+/g,' '))`);await m.key('Escape');await sleep(200);
 rec('L26','A drive cannot be renamed, deleted or given a folder at This PC; its menu has only Open (Expand in LIST) / Show in Explorer',tries.rename==='refused'&&tries.mkdir==='refused'&&tries.remove?.n===0&&tries.copyTo==='refused'&&fs.existsSync(C)&&menu.length===2&&/^(Open|Expand)/.test(menu[0])&&/Show in Explorer/.test(menu[1]),JSON.stringify({tries,menu}));
 fs.mkdirSync(path.join(SD,'DCIM'),{recursive:true});fs.writeFileSync(path.join(SD,'DCIM','SA ISANG ARAW LANG.txt'),await lyricOf('SA ISANG ARAW LANG'));
 await waitFor('vpFiles.pane("desktop").items.some(i=>/SD Card/.test(i.name))');
 await ev(`vpFiles.go('desktop',${JSON.stringify(path.join(SD,'DCIM'))})`);await sleep(500);
 await ev(`(()=>{let P=vpFiles.pane('desktop');P.sel=new Set([P.items[0].path]);P.anchor=0;document.querySelector('${pane} .vpf-list').focus();return 1})()`);
 await m.key('Delete');await sleep(300);const ask=await ev(`document.querySelector('.vp-confirm')?.innerText||''`);
 await ev(`document.querySelector('.vp-confirm [data-ok]').click();1`);await sleep(900);
 rec('L27','Delete on an SD card warns that it has no Recycle Bin, then deletes',/no Recycle Bin/.test(ask)&&!fs.existsSync(path.join(SD,'DCIM','SA ISANG ARAW LANG.txt')),ask.replace(/\s+/g,' '));
 fs.mkdirSync(path.join(C,'System Volume Information'),{recursive:true});fs.mkdirSync(path.join(C,'$RECYCLE.BIN'),{recursive:true});fs.mkdirSync(path.join(C,'Media'),{recursive:true});fs.mkdirSync(path.join(C,'Hidden Folder'),{recursive:true});
 execFileSync('attrib',['+h',path.join(C,'Hidden Folder')]);
 await ev(`vpFiles.go('desktop',${JSON.stringify(C)})`);await sleep(700);const top=await P('P.items.map(i=>i.name)');
 const sys=await ev(`window.vpDesktop.files.rename(${JSON.stringify(path.join(C,'System Volume Information'))},'X').then(()=>'renamed',()=>'refused')`);
 rec('L28','At a drive\'s top, Windows\' own items and hidden items are not listed, and cannot be renamed',top.includes('Media')&&!top.includes('System Volume Information')&&!top.includes('$RECYCLE.BIN')&&!top.includes('Hidden Folder')&&sys==='refused'&&fs.existsSync(path.join(C,'System Volume Information')),JSON.stringify({top,sys}));
 for(const d of ['System Volume Information','$RECYCLE.BIN','Media','Hidden Folder'])fs.rmSync(path.join(C,d),{recursive:true,force:true});fs.rmSync(SD,{recursive:true,force:true});
 await ev(`vpFiles.go('desktop','::pc')`);await sleep(400)}

/* ---------- L29-L34 LIST opens folders in place, the selection box, undo / redo of file actions ---------- */
{const pj='#vpFiles .vpf-pane[data-root=project]',J=JSON.stringify;
 const st=root=>ev(`(()=>{let P=vpFiles.pane(${J(root)});return {dir:P.dir,base:P.base,rows:P.items.map(it=>it.name+'@'+it.depth),sel:P.items.filter(it=>P.sel.has(it.path)).map(it=>it.name),open:P.open.size}})()`);
 const rowAt=(root,name,sel)=>ev(`(()=>{let P=vpFiles.pane(${J(root)}),i=P.items.findIndex(it=>it.name===${J(name)});if(i<0)return null;let el=P.el.querySelector('.vpf-item[data-i="'+i+'"]'+${J(sel?' '+sel:'')});if(!el)return null;el.scrollIntoView({block:'nearest'});let b=el.getBoundingClientRect();return {x:b.left,y:b.top,r:b.right,b:b.bottom,cx:b.left+b.width/2,cy:b.top+b.height/2}})()`);
 const mouse=(type,x,y,mods=0,down=0)=>m.call('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',clickCount:1,modifiers:mods,buttons:down});
 const dragBox=async(x0,y0,x1,y1,mods=0)=>{await mouse('mouseMoved',x0,y0);await mouse('mousePressed',x0,y0,mods);for(let k=1;k<=8;k++)await mouse('mouseMoved',x0+(x1-x0)*k/8,y0+(y1-y0)*k/8,mods,1);await mouse('mouseReleased',x1,y1,mods);await sleep(200)};
 const focus=()=>ev(`document.querySelector('${pj} .vpf-list').focus();1`);
 const Z=async redo=>{await focus();await m.key(redo?'y':'z',2);await sleep(900)};
 const has=n=>fs.existsSync(path.join(PROJ,n));
 const del=async name=>{let r=await rowAt('project',name);await m.click(r.r-6,r.cy);await m.key('Delete');await sleep(300);await ev(`document.querySelector('.vp-confirm [data-ok]').click();1`);await sleep(900)};
 const SV=path.join(PROJ,'L Service'),MW=path.join(PROJ,'L Midweek'),TXT=path.join(PROJ,'L SA ISANG ARAW LANG.txt'),BIN=path.join(PROFILE,'fm-test-bin');
 const MINE=['L Service','L Midweek','L Prayer Night','L Midweek Service','L SA ISANG ARAW LANG.txt','L SA ISANG ARAW LANG - Copy.txt','L Copy Source.txt'];
 for(const n of MINE)fs.rmSync(path.join(PROJ,n),{recursive:true,force:true});
 fs.mkdirSync(path.join(SV,'Verses'),{recursive:true});fs.mkdirSync(MW);fs.writeFileSync(TXT,await lyricOf('SA ISANG ARAW LANG'));
 await ev(`(async()=>{document.querySelector('#vpFiles .vpf-tabs [data-root=project]').click();let P=vpFiles.pane('project');if(!document.querySelector('${pj} .vpf-list.rows'))document.querySelector('${pj} .vpf-views [data-view=list]').click();await new Promise(r=>setTimeout(r,400));P.open=new Set();await vpFiles.go('project',P.base);return 1})()`);await sleep(700);
 /* L29 double-click / Enter on a folder in LIST */
 let r=await rowAt('project','L Service','.vpf-name');await m.click(r.cx,r.cy,{count:2});await sleep(700);const s1=await st('project');
 r=await rowAt('project','L Service','.vpf-name');await m.click(r.cx,r.cy,{count:2});await sleep(700);const s2=await st('project');
 r=await rowAt('project','L Midweek');await m.click(r.r-6,r.cy);await m.key('Enter');await sleep(700);const s3=await st('project');await m.key('Enter');await sleep(600);
 rec('L29','LIST: double-click (or Enter) on a folder opens it in place under its folder, beside the others; again closes it',s1.dir===s1.base&&s1.rows.includes('Verses@1')&&s1.rows.includes('L Midweek@0')&&s2.dir===s2.base&&!s2.rows.includes('Verses@1')&&s3.dir===s3.base&&s3.open===1,J({s1:s1.rows,s2:s2.rows,open:s3.open}));
 /* L30 the selection box */
 let a=await rowAt('project','L Midweek'),b=await rowAt('project','L Service');
 await dragBox(a.r-6,a.cy,b.r-30,b.cy);const b1=await st('project');
 b=await rowAt('project','L Service');await dragBox(b.r-6,b.cy-2,b.r-30,b.cy+2,2);const b2=await st('project');
 await ev(`(async()=>{document.querySelector('#vpFiles .vpf-tabs [data-root=desktop]').click();let p='#vpFiles .vpf-pane[data-root=desktop]';if(document.querySelector(p+' .vpf-list.rows'))document.querySelector(p+' .vpf-views [data-view=icons]').click();await new Promise(r=>setTimeout(r,400));await vpFiles.go('desktop','::pc');return 1})()`);await sleep(700);
 const Lr=await ev(`(()=>{let l=vpFiles.pane('desktop').el.querySelector('.vpf-list').getBoundingClientRect();return {x:l.left,y:l.top,r:l.right,b:l.bottom}})()`);
 await dragBox(Lr.r-10,Lr.b-8,Lr.x+3,Lr.y+3);const b3=await st('desktop');await m.click(Lr.r-10,Lr.b-8);await sleep(250);const b4=await st('desktop');
 rec('L30','Selection box: in LIST from a row\'s blank part over two rows selects both, Ctrl+box takes one off; in icons from empty space it selects all it covers; a click on empty space clears',J(b1.sel)===J(['L Midweek','L Service'])&&J(b2.sel)===J(['L Midweek'])&&b3.rows.length>=3&&b3.sel.length===b3.rows.length&&!b4.sel.length&&!(await ev(`!!document.querySelector('.vpf-box')`)),J({b1:b1.sel,b2:b2.sel,b3:b3.sel.length+'/'+b3.rows.length,b4:b4.sel.length}));
 /* L31 undo / redo of a new folder and a rename */
 await ev(`(async()=>{document.querySelector('#vpFiles .vpf-tabs [data-root=project]').click();await vpFiles.go('project',vpFiles.pane('project').base);return 1})()`);await sleep(600);await focus();
 await m.key('n',2|8);await sleep(700);await ev(`document.activeElement.value='L Prayer Night';1`);await m.key('Enter');await sleep(900);
 const n0=has('L Prayer Night');await Z();const n1=!has('L Prayer Night')&&!fs.readdirSync(PROJ).some(n=>/^New folder/.test(n));await Z(true);const n2=has('L Prayer Night');
 r=await rowAt('project','L Midweek');await m.click(r.r-6,r.cy);await m.key('F2');await sleep(300);await ev(`document.activeElement.value='L Midweek Service';1`);await m.key('Enter');await sleep(900);
 const r0=has('L Midweek Service');await Z();const r1=has('L Midweek')&&!has('L Midweek Service'),tip=await ev(`document.querySelector('#vpFiles .vpf-redo').title`);
 await focus();await m.key('z',2|8);await sleep(900);const r2=has('L Midweek Service');
 rec('L31','Undo / Redo: a new folder named right away goes in one step and comes back with its name; a rename goes back and forth (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z)',n0&&n1&&n2&&r0&&r1&&r2&&/Redo Rename “L Midweek” to “L Midweek Service”/.test(tip),J({n0,n1,n2,r0,r1,r2,tip}));
 /* L32 undo / redo of Delete (the test folders' stand-in Recycle Bin) and of a move */
 await del('L SA ISANG ARAW LANG.txt');const d0=!fs.existsSync(TXT),inBin=fs.existsSync(BIN)&&fs.readdirSync(BIN).some(n=>n.endsWith('L SA ISANG ARAW LANG.txt'));
 await Z();const d1=fs.existsSync(TXT);await Z(true);const d2=!fs.existsSync(TXT);await Z();const d3=fs.existsSync(TXT)&&/SA ISANG ARAW LANG/.test(fs.readFileSync(TXT,'utf8'));
 const IN=path.join(SV,'L SA ISANG ARAW LANG.txt');await ev(`vpfCopy([${J(TXT)}],${J(SV)},true).then(()=>1)`);await sleep(600);
 const m0=fs.existsSync(IN);await Z();const m1=fs.existsSync(TXT)&&!fs.existsSync(IN);await Z(true);const m2=fs.existsSync(IN);await Z();const m3=fs.existsSync(TXT);
 rec('L32','Undo / Redo: Delete goes to the Recycle Bin (a stand-in in tests) and comes back; a move goes back and again',d0&&inBin&&d1&&d2&&d3&&m0&&m1&&m2&&m3,J({d0,inBin,d1,d2,d3,m0,m1,m2,m3}));
 /* L33 undo of a copy, and a name taken meanwhile */
 const SRC=path.join(DESK,'L Copy Source.txt'),CP=path.join(PROJ,'L Copy Source.txt');fs.writeFileSync(SRC,await lyricOf('LAHAT NG BAGAY'));
 await ev(`vpfCopy([${J(SRC)}],vpFiles.pane('project').base,false).then(()=>1)`);await sleep(700);
 const c0=fs.existsSync(CP);await Z();const c1=!fs.existsSync(CP)&&fs.existsSync(SRC);await Z(true);const c2=fs.existsSync(CP);
 await del('L Copy Source.txt');fs.writeFileSync(CP,'x');await sleep(500);
 await ev(`(()=>{window.__lmsg=[];const o=window.msg;window.__lmsgO=o;window.msg=function(t){__lmsg.push(String(t));return o.apply(this,arguments)};return 1})()`);
 await Z();const why=await ev(`__lmsg.at(-1)||''`),kept=await ev(`VPF_H.done.at(-1)?.kind`);
 fs.rmSync(CP);await sleep(400);await Z();const c3=fs.existsSync(CP)&&fs.statSync(CP).size>1;await ev(`window.msg=window.__lmsgO;1`);fs.rmSync(SRC,{force:true});
 rec('L33','Undo of a copy removes only the copy; when an item has the name now, Undo says why and keeps the step for later',c0&&c1&&c2&&/already an item named/.test(why)&&kept==='delete'&&c3,J({c0,c1,c2,why,kept,c3}));
 /* L34 the file manager's own Ctrl+C / Ctrl+V / Ctrl+A (the lyric shortcuts used to take them) */
 const CPY=path.join(PROJ,'L SA ISANG ARAW LANG - Copy.txt');
 r=await rowAt('project','L SA ISANG ARAW LANG.txt');await m.click(r.r-6,r.cy);await m.key('c',2);await sleep(200);await m.key('v',2);await sleep(1000);const p0=fs.existsSync(CPY);
 await m.key('a',2);await sleep(200);const all=await st('project');await Z();const p1=!fs.existsSync(CPY);
 rec('L34','Ctrl+C / Ctrl+V / Ctrl+A work in the file manager (the lyric shortcuts leave them to it), and Undo removes the pasted copy',p0&&all.rows.length>2&&all.sel.length===all.rows.length&&p1,J({p0,sel:all.sel.length,rows:all.rows.length,p1}));
 for(const n of MINE)fs.rmSync(path.join(PROJ,n),{recursive:true,force:true});await sleep(400)}

const errs=m.logs.filter(l=>!/Electron Security Warning/.test(l));
rec('L35','No errors in the control window',!errs.length,errs.join(' | ').slice(0,300));
saveResults('resL.json');m.close();process.exit(0);

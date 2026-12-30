// Batch M (2.0 Screen Output): Project Output / VJ Loop Output sent straight to a screen, like vMix's External Output
// and OBS's Fullscreen Projector (Window > Project Output to Screen / VJ Loop Output to Screen). The screens are the
// stand-ins of --vp-test-screens (electron/screens.cjs): three areas inside the screen the test window is on, a 60 Hz
// "Laptop screen" (the main screen, where the controls are), a 60 Hz "Test LED" and a 75 Hz "Test TV", so no real
// screen is covered. Covers: the menu, filling the screen with no window around it, no pointer, the operator's
// preview, the lyric following, one Project Output at a time, the screen going away and coming back, a size change,
// what is refused, the refresh-rate warning, moving to another screen without reloading, the controls kept off an
// output's screen, the close warning while an output waits, and Off. Also (M14): the operator's preview stays under the
// New Song box in SINGLE (it was drawn over dialogs that overlapped the stage). And the last 2.0 revisions: Stretch to
// Fill for an LED wall of another shape (M15), and the file manager's thumbnails (M16: made by a helper process; a .vpc
// loop decoded there; icon sizes, the hover preview). Then: the live lyric kept in the middle of the lyrics (M17), the
// file manager's DESKTOP / PROJECT divider (M18), LIST to a grid view keeping the folder (M19), and updates from a stand-in
// feed (M20: downloaded into the test profile, never installed).
// Song text comes from the bundled library.
import fs from 'fs';import path from 'path';import {connect,isMain,isOut,isVJ,sleep,rec,saveResults,targets,DIR} from './bt.mjs';
import zlib from 'zlib';
/* a 320 × 125 PNG picture for the thumbnail check (2.0 has no PNG in assets any more) */
const mkPng=(file,w=320,h=125)=>{const chunk=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(zlib.crc32(td)>>>0);return Buffer.concat([l,td,c])};
 const hd=Buffer.alloc(13);hd.writeUInt32BE(w,0);hd.writeUInt32BE(h,4);hd[8]=8;hd[9]=2;const raw=Buffer.alloc((w*3+1)*h);
 for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;for(let x=0;x<w;x++){let o=y*(w*3+1)+1+x*3,t=x/(w-1);raw[o]=Math.round(10+235*t);raw[o+1]=Math.round(98+147*t);raw[o+2]=Math.round(200+55*t)}}
 fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hd),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))};
// a .vpc loop with known colours (DXT1 blocks of one colour each: left half red, right half blue), for its thumbnail
function vpcFile(file){const w=64,h=36,n=4,bw=w/4,bh=h/4,frame=Buffer.alloc(w*h/2);
 for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){const o=(by*bw+bx)*8,c=bx<bw/2?0xF800:0x001F;frame.writeUInt16LE(c,o);frame.writeUInt16LE(c,o+2)}
 const head=Buffer.alloc(36+n*4);head.writeUInt32LE(0x31435056,0);head.writeUInt32LE(1,4);head.writeUInt32LE(w,8);head.writeUInt32LE(h,12);head.writeFloatLE(30,16);head.writeUInt32LE(n,20);head.writeUInt32LE(0x31545844,24);
 for(let i=0;i<n;i++)head.writeUInt32LE(frame.length,36+i*4);
 fs.writeFileSync(file,Buffer.concat([head,...Array(n).fill(frame)]))}
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'];
let m=await connect(isMain);
const ev=s=>m.ev(s);
const closeWins=async(match)=>{for(const t of (await targets()).filter(t=>t.type==='page'&&match(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}};
await closeWins(isOut);await closeWins(isVJ);await sleep(600);
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));
await ev(`vpkClose&&vpkClose(true);vpLayers.setLayout('single');1`);
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await ev('document.activeElement?.blur?.()');
m.logs.length=0;await sleep(400);

const J=s=>ev(`(async()=>JSON.stringify(await (${s})))()`).then(x=>JSON.parse(x));
const ST=()=>J(`vpDesktop.screens.status()`);
const B=k=>J(`vpDesktop.screens.test({op:'bounds',kind:'${k}'})`);
const T=(op,id,w,h)=>J(`vpDesktop.screens.test({op:'${op}',id:${id},width:${w||0},height:${h||0}})`);
const same=(a,b)=>!!(a&&b&&a.x===b.x&&a.y===b.y&&a.width===b.width&&a.height===b.height);
const pages=async()=>(await targets()).filter(t=>t.type==='page'&&/output=1/.test(t.url)).map(t=>t.url.replace(/^.*index\.html/,''));
const toast=()=>ev(`$('#toast').textContent`);
const menu=()=>J(`(()=>{let t=[...document.querySelectorAll('nav.vpm-bar [data-menu]')].find(x=>x.dataset.menu==='window');t.querySelector('.vpm-title').click();
 let root=[...document.querySelectorAll('.vpm-root .vpm-item')].map(b=>({t:b.querySelector('.vpm-label').textContent,on:b.getAttribute('aria-checked')==='true'}));
 let subs=[...document.querySelectorAll('.vpm-subpanel')].map(sp=>({label:sp.getAttribute('aria-label'),items:[...sp.querySelectorAll('.vpm-item')].map(b=>({t:b.querySelector('.vpm-label').textContent.replace(/\\s+/g,' ').trim(),on:b.getAttribute('aria-checked')==='true',off:b.disabled,tip:b.title}))}));
 vpmClose();return{root,subs}})()`);
const st0=await ST();
const LED=st0.displays.find(d=>d.label==='Test LED'),TV=st0.displays.find(d=>d.label==='Test TV'),CTL=st0.displays.find(d=>d.controls);
if(!st0.test||!LED||!TV||!CTL){rec('M0','Stand-in screens are in use (no real screen is covered)',false,JSON.stringify(st0).slice(0,300));saveResults('resM.json');process.exit(1)}

// M1 the menu
{
  const mm=await menu();
  const names=mm.root.map(x=>x.t),p=mm.subs.find(s=>s.label==='Project Output to Screen'),v=mm.subs.find(s=>s.label==='VJ Loop Output to Screen');
  const ctl=p&&p.items.find(i=>i.t.startsWith(CTL.name)),led=p&&p.items.find(i=>i.t.startsWith('Test LED')),tv=p&&p.items.find(i=>i.t.startsWith('Test TV')),off=p&&p.items.find(i=>i.t==='Off');
  rec('M1','Window menu lists the screens for Project Output and VJ Loop Output (size, refresh rate; the controls\' screen off; another refresh rate marked)',
    names.indexOf('Project Output to Screen')===names.indexOf('Project Output')+1&&names.indexOf('VJ Loop Output to Screen')===names.indexOf('VJ Loop Output')+1&&!!v&&
    !!ctl&&ctl.off&&/controls/.test(ctl.tip)&&!!led&&!led.off&&/60 Hz/.test(led.t)&&!/⚠/.test(led.t)&&!!tv&&/75 Hz ⚠/.test(tv.t)&&/judder/.test(tv.tip)&&!!off&&off.on,
    JSON.stringify({names,p:p&&p.items.map(i=>(i.off?'[x]':'')+(i.on?'*':'')+i.t)}));
}
// M2 Project Output on the LED: fills it, no window around it
await ev(`vpScreenSend('project',${LED.id})`);await sleep(1800);
{
  const b=await B('project'),st=await ST();
  rec('M2','Project Output on a screen fills it exactly: always on top, never takes the focus',same(b&&b.bounds,b&&b.want)&&b.visible&&b.top&&b.focusable===false&&st.outputs.project&&st.outputs.project.id===LED.id&&!st.outputs.project.waiting,
    JSON.stringify({b:b&&b.bounds,want:b&&b.want,visible:b&&b.visible,top:b&&b.top,focusable:b&&b.focusable}));
}
let o=await connect(u=>isOut(u)&&/screen=1/.test(u));
// M3 the page there: no pointer, the lyric, the operator's preview
{
  const pg=JSON.parse(await o.ev(`JSON.stringify({cls:document.documentElement.classList.contains('vp-screen-out'),cur:getComputedStyle(document.getElementById('outputScreen')||document.body).cursor,text:(document.getElementById('outputText')||{}).textContent||'',w:innerWidth,h:innerHeight})`));
  const main=await ev(`$('#outputText').textContent`),proxy=await ev(`document.body.classList.contains('vp-proxy-on')`);
  rec('M3','No mouse pointer on that screen; it shows the live lyric; the operator\'s preview shows it',pg.cls&&pg.cur==='none'&&!!pg.text&&pg.text===main&&proxy,JSON.stringify({...pg,main,proxy}));
}
// M4 the next lyric follows
{
  const before=await o.ev(`document.getElementById('outputText').textContent`);
  await m.key('ArrowDown');await sleep(1500);
  const after=await o.ev(`document.getElementById('outputText').textContent`),main=await ev(`$('#outputText').textContent`);
  rec('M4','The lyric on the screen follows the operator',after===main&&after!==before,JSON.stringify({before:before.slice(0,30),after:after.slice(0,30)}));
}
// M5 one Project Output at a time
{
  await ev(`openProjectOutput();1`);await sleep(900);
  const pg=await pages(),t=await toast();
  rec('M5','Project Output (Shift+F) does not open a second one while it is on a screen, and says where it is',pg.length===1&&/screen=1/.test(pg[0])&&/is on Test LED/.test(t)&&/Off/.test(t),JSON.stringify({pg,t}));
}
// M6 the screen goes away (cable, LED processor restarted) and comes back
{
  await o.ev(`window.__btKeep=1;1`);
  await T('remove',LED.id);await sleep(700);
  const b1=await B('project'),s1=await ST(),t1=await toast(),mm=await menu();
  const p=mm.subs.find(s=>s.label==='Project Output to Screen'),wait=p&&p.items.find(i=>/waiting/.test(i.t));
  await T('add',LED.id);await sleep(900);
  const b2=await B('project'),t2=await toast(),keep=await o.ev(`window.__btKeep===1`);
  rec('M6','Screen gone: the output hides and waits (not moved onto the controls); back: it shows there again, same page',
    b1&&!b1.visible&&s1.outputs.project&&s1.outputs.project.waiting&&/waiting/.test(t1)&&!!wait&&wait.on&&b2&&b2.visible&&same(b2.bounds,b2.want)&&/back on Test LED/.test(t2)&&keep===true,
    JSON.stringify({v1:b1&&b1.visible,wait:s1.outputs.project,t1,menu:wait&&wait.t,v2:b2&&b2.visible,t2,keep}));
}
// M7 the screen's size changes (another resolution)
{
  await T('resize',LED.id,640,360);await sleep(800);
  const b=await B('project'),pw=await o.ev(`innerWidth+'x'+innerHeight`);
  rec('M7','When the screen changes size the output follows',same(b.bounds,b.want)&&b.bounds.width===640&&b.bounds.height===360&&pw==='640x360',JSON.stringify({b:b.bounds,pw}));
}
// M8 refused
{
  const a=await J(`vpDesktop.screens.send('project',${CTL.id})`),c=await J(`vpDesktop.screens.send('vjloop',${LED.id})`),pg=await pages();
  rec('M8','Refused: the screen with vPresenter\'s controls, and a screen that shows the other output',!a.ok&&/controls/.test(a.why)&&!c.ok&&/Project Output is already on Test LED/.test(c.why)&&pg.length===1,JSON.stringify({a,c,pg}));
}
// M9 moved to another screen without reloading, and back
{
  await ev(`vpScreenSend('project',${TV.id})`);await sleep(1000);
  const b1=await B('project'),keep1=await o.ev(`window.__btKeep===1`);
  await ev(`vpScreenSend('project',${LED.id})`);await sleep(1000);
  const b2=await B('project'),keep2=await o.ev(`window.__btKeep===1`),pg=await pages();
  rec('M9','Picking another screen moves the output there (same page, no reload, no black frame)',same(b1.bounds,b1.want)&&b1.bounds.y!==b2.bounds.y&&same(b2.bounds,b2.want)&&keep1&&keep2&&pg.length===1,
    JSON.stringify({tv:b1.bounds,led:b2.bounds,keep1,keep2,pg}));
}
// M10 VJ Loop Output on the 75 Hz screen: the refresh-rate warning; its window does not open a second one
{
  await ev(`vpScreenSend('vjloop',${TV.id})`);await sleep(1800);
  const b=await B('vjloop'),t=await toast();
  await ev(`vpOpenVJOutput();1`);await sleep(700);
  const pg=await pages(),t2=await toast();
  rec('M10','VJ Loop Output on a 75 Hz screen with a 60 Hz main screen: placed, and the operator is told loops can judder and what to set',
    b&&same(b.bounds,b.want)&&b.visible&&/75 Hz/.test(t)&&/60 Hz/.test(t)&&/judder/.test(t)&&/Advanced display/.test(t)&&pg.filter(u=>/vj=1/.test(u)).length===1&&/VJ Loop Output is on Test TV/.test(t2),
    JSON.stringify({b:b&&b.bounds,t:t.slice(0,140),pg,t2:t2.slice(0,60)}));
}
// M11 the controls never go behind an output
{
  await T('move-main',LED.id);await sleep(900);
  const st=await ST(),t=await toast(),ctl=st.displays.find(d=>d.controls);
  rec('M11','vPresenter\'s window put on a screen with an output is moved back to a free screen',!!ctl&&ctl.id!==LED.id&&ctl.id!==TV.id&&/cannot go onto Test LED/.test(t),JSON.stringify({ctl:ctl&&ctl.name,t}));
}
// M12 the close warning while an output waits for its screen
{
  const roots=await ev(`window.vpDesktop.files.roots()`),PROFILE=path.dirname(roots.desktopDir||roots.desktop),file=path.join(PROFILE,'bt-dialogs.json');
  await ev(`vpScreenOff('vjloop')`);await sleep(600);
  const n0=(()=>{try{return JSON.parse(fs.readFileSync(file,'utf8')).length}catch{return 0}})();
  await T('remove',LED.id);await sleep(600);
  await ev(`vpDesktop.win.action('close');1`).catch(()=>null);await sleep(900);
  let list=[];try{list=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
  const d=list.slice(n0).pop();
  const alive=await m.ev('1+1');
  await m.ev(`vpDesktop.screens.test({op:'add',id:${LED.id}})`);await sleep(800);
  rec('M12','Closing vPresenter while an output waits for its screen asks first (Keep is the default)',!!d&&/output window is still open/.test(d.message)&&alive===2,JSON.stringify({d:d&&d.message,alive}));
}
// M13 Off; an ordinary Project Output window is replaced when Project Output goes to a screen
{
  o.close();
  await m.ev(`vpScreenOff('vjloop')`);await m.ev(`vpScreenOff('project')`);await sleep(900);
  const pg0=await pages(),st=await ST();
  await m.ev(`openProjectOutput();1`);await sleep(1800);const pg1=await pages();
  await m.ev(`vpScreenSend('project',${LED.id})`);await sleep(1800);const pg2=await pages();
  await m.ev(`vpScreenOff('project')`);await sleep(800);const pg3=await pages();
  rec('M13','Off closes them; sending to a screen replaces an open Project Output window',pg0.length===0&&!st.outputs.project&&!st.outputs.vjloop&&pg1.length===1&&!/screen=1/.test(pg1[0])&&pg2.length===1&&/screen=1/.test(pg2[0])&&pg3.length===0,
    JSON.stringify({pg0,pg1,pg2,pg3}));
}
await m.ev(`vpDesktop.screens.test({op:'resize',id:${LED.id},width:${LED.w},height:${LED.h}})`).catch(()=>null);
// M14 the preview under dialogs: SINGLE, Project Output open (preview on), New Song open; what is drawn on top where the
// dialog covers the preview (the preview takes no clicks, so for this test it does, and the topmost element is read)
{
  await m.ev(`vpLayers.setLayout('single');openProjectOutput();1`);await sleep(3500);
  await m.ev(`beginNewSong();1`);await sleep(900);
  const r=JSON.parse(await m.ev(`(()=>{let v=document.getElementById('vpProxy'),d=[...document.querySelectorAll('#modal > *')].find(e=>e.offsetWidth>200),a=v.getBoundingClientRect(),b=d&&d.getBoundingClientRect();
   if(!document.body.classList.contains('vp-proxy-on')||!b)return JSON.stringify({proxy:document.body.classList.contains('vp-proxy-on'),dialog:!!b});
   let x0=Math.max(a.left,b.left),x1=Math.min(a.right,b.right),y0=Math.max(a.top,b.top),y1=Math.min(a.bottom,b.bottom);if(x1-x0<4||y1-y0<4)return JSON.stringify({overlap:false});
   v.style.pointerEvents='auto';let e=document.elementFromPoint((x0+x1)/2,(y0+y1)/2);v.style.pointerEvents='';
   return JSON.stringify({proxy:true,overlap:true,top:e===v?'preview':e&&e.closest('#modal')?'dialog':e&&(e.id||e.tagName)})})()`));
  await m.ev(`$('#modal').classList.remove('open');1`);await closeWins(isOut);await sleep(500);
  rec('M14','The operator\'s preview stays under the New Song box in SINGLE (dialogs, menus and messages are drawn over the stage)',r.overlap===true&&r.top==='dialog',JSON.stringify(r));
}
// M15 Stretch to Fill: a square picture (Square LED) on a wide screen keeps its shape (black bars), or fills it all
{
  await ev(`vpLayers.setLayout('single');S.resolution={preset:'square',w:1080,h:1080};S.outStretch=false;outputSettingsChanged();1`);
  await ev(`vpScreenSend('project',${LED.id})`);await sleep(2500);
  const o=await connect(u=>/screen=1/.test(u)&&!/vj=1/.test(u));
  const rect=`JSON.stringify((()=>{let r=document.getElementById('outputScreen').getBoundingClientRect();return{x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),W:innerWidth,H:innerHeight}})())`;
  const keep=JSON.parse(await o.ev(rect));
  const mm=await menu(),sub=(mm.subs.find(x=>x.label==='Project Output to Screen')||{items:[]}).items.map(i=>(i.on?'*':'')+i.t);
  await ev(`vpScreenStretch(true);1`);await sleep(900);
  const fill=JSON.parse(await o.ev(rect)),fit=await ev(`document.getElementById('vpProxy').style.objectFit`);
  const dlg=await ev(`(()=>{$('#outputSettings').click();let c=document.getElementById('resStretch'),r={checked:!!c&&c.checked,square:[...document.querySelectorAll('select option')].some(x=>x.value==='square')};document.querySelector('#outputSettingsDialog .vp-dlg-head button')?.click();return JSON.stringify(r)})()`);
  await ev(`vpScreenStretch(false);1`);await sleep(700);const back=JSON.parse(await o.ev(rect));
  o.close();await ev(`vpScreenOff('project');S.resolution={preset:'auto',w:1920,h:1080};S.outStretch=false;outputSettingsChanged();document.getElementById('outputSettingsDialog')?.classList.remove('open');1`);await sleep(800);
  const sq=r=>Math.abs(r.w-r.h)<=2&&r.h===r.H&&r.w<r.W,full=r=>r.x===0&&r.y===0&&r.w===r.W&&r.h===r.H;
  rec('M15','Stretch to Fill: a square picture (Square LED) fills a wide screen; Keep Its Shape leaves black bars; both in the screen menu',
   sq(keep)&&full(fill)&&sq(back)&&fit==='fill'&&sub.some(t=>/^\*Keep Its Shape/.test(t))&&sub.some(t=>/^Stretch to Fill/.test(t))&&sub.some(t=>/^Picture Size/.test(t))&&JSON.parse(dlg).checked&&JSON.parse(dlg).square,
   JSON.stringify({keep,fill,back,fit,sub,dlg}));
}
// M16 the file manager's thumbnails: pictures and videos (Windows' own, made in a helper process), a .vpc loop decoded
// there with its colours right; icon sizes (Ctrl + wheel, the right-click menu) and the hover preview in LIST
{
  await ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));
  const roots=await J(`vpDesktop.files.roots()`),DIRT=path.join(roots.desktopDir||roots.desktop,'Thumbs');fs.mkdirSync(DIRT,{recursive:true});
  const b64=await ev(`(async()=>{let b=await __mkvid('#15803d',1200);let a=new Uint8Array(await b.arrayBuffer()),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)})()`);
  fs.writeFileSync(path.join(DIRT,'Green Loop.mp4'),Buffer.from(b64,'base64'));mkPng(path.join(DIRT,'Splash.png'));vpcFile(path.join(DIRT,'Red Blue.vpc'));
  // the file manager open on its DESKTOP side (an earlier batch may leave it folded, or on PROJECT)
  await ev(`(()=>{let f=document.getElementById('vpFiles');if(vpFiles.state().folded)f.querySelector('.vpf-fold').click();if(!vpFiles.state().both)f.querySelector('.vpf-tabs [data-root=desktop]').click();return 1})()`);await sleep(500);
  await ev(`(async()=>{let P=vpfPanes.desktop;vpfState.view.desktop='icons';vpfState.zoom.desktop='m';await vpfGo(P,${JSON.stringify(DIRT)});return 1})()`);
  let th;for(let i=0;i<40;i++){await sleep(250);th=await J(`(()=>{let l=vpfPanes.desktop.el.querySelector('.vpf-list');return{z:l.className,items:[...l.querySelectorAll('.vpf-item')].map(e=>e.querySelector('.vpf-name').textContent+':'+(e.querySelector('img.th')?'TH':'-')+(e.querySelector('.vpf-badge')?.dataset.ext||'')),clean:[...l.querySelectorAll('.vpf-item')].every(e=>!/^(MP4|VPC|MOV)/.test(e.textContent))}})()`);if(th.items.filter(x=>/:TH/.test(x)).length>=3)break}
  // the .vpc thumbnail's left and right halves
  const px=await J(`(async()=>{let e=[...vpfPanes.desktop.el.querySelectorAll('.vpf-item')].find(e=>/Red Blue/.test(e.textContent)),im=e&&e.querySelector('img.th');if(!im)return null;await im.decode().catch(()=>{});
    let c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;let g=c.getContext('2d');g.drawImage(im,0,0);let at=(x,y)=>[...g.getImageData(x,y,1,1).data].slice(0,3);
    return{w:c.width,h:c.height,left:at(Math.floor(c.width*.25),c.height>>1),right:at(Math.floor(c.width*.75),c.height>>1)}})()`);
  const helper=(await targets()).some(t=>t.url==='about:blank'&&t.type==='page');
  // Ctrl + wheel: Medium -> Large; the right-click menu's view items; LIST and the hover preview
  const lr=await J(`(()=>{let r=vpfPanes.desktop.el.querySelector('.vpf-list').getBoundingClientRect();return{x:r.left+r.width-12,y:r.top+r.height-12}})()`);
  await m.call('Input.dispatchMouseEvent',{type:'mouseWheel',x:lr.x,y:lr.y,deltaX:0,deltaY:-120,modifiers:2});await sleep(500);
  const zl=await ev(`vpfViewNow(vpfPanes.desktop)`);
  await m.call('Input.dispatchMouseEvent',{type:'mousePressed',x:lr.x,y:lr.y,button:'right',clickCount:1});await m.call('Input.dispatchMouseEvent',{type:'mouseReleased',x:lr.x,y:lr.y,button:'right',clickCount:1});await sleep(300);
  const menuItems=await J(`[...document.querySelectorAll('.vpf-menu button')].map(b=>b.querySelector('span').textContent+(b.querySelector('i').textContent==='\u2713'?'*':''))`);
  await ev(`vpfMenuClose();vpfSetZoom(vpfPanes.desktop,'list');1`);await sleep(1000);
  const pr=await J(`(()=>{let e=[...vpfPanes.desktop.el.querySelectorAll('.vpf-item')].find(e=>/Red Blue/.test(e.textContent));let r=e.querySelector('.vpf-name').getBoundingClientRect();return{x:r.left+8,y:r.top+r.height/2}})()`);
  await m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:pr.x,y:pr.y});await sleep(800);
  const peek=await ev(`document.querySelector('.vpf-peek')?.textContent||''`);
  await m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});await ev(`(async()=>{vpfSetZoom(vpfPanes.desktop,'m');await vpfUp(vpfPanes.desktop);return 1})()`);
  if(/bt-profile|break-test/i.test(DIRT))fs.rmSync(DIRT,{recursive:true,force:true}); // the test's own files, in the test profile
  const red=p=>p&&p[0]>180&&p[2]<80,blue=p=>p&&p[2]>180&&p[0]<80;
  rec('M16','File manager thumbnails: a video (MP4), a picture and a .vpc loop (VPC, decoded with its colours right) in a helper process; Ctrl + wheel and the right-click menu change the icon size; LIST shows a bigger preview with the loop\'s size, rate and length',
   /z-m/.test(th.z)&&th.items.includes('Green Loop.mp4:THMP4')&&th.items.includes('Splash.png:TH')&&th.items.includes('Red Blue.vpc:THVPC')&&th.clean&&px&&red(px.left)&&blue(px.right)&&helper&&zl==='l'
   &&['Large icons*','Medium icons','Small icons','List'].every(x=>menuItems.includes(x))&&/Red Blue\.vpc/.test(peek)&&/64 \u00d7 36 \u00b7 30 fps \u00b7 0:00/.test(peek),
   JSON.stringify({th,px,helper,zl,menuItems,peek}));
}
// M17 the live lyric stays in the middle of the lyrics (LIST and GRID), so the next lines are in view without scrolling
{
  await ev(`vpLayers.setLayout('single');document.querySelector('#lyricViewToggle [data-view=list]')?.click();1`);await sleep(400);
  const probe=`(()=>{let box=document.getElementById('lyriclist'),el=box.querySelector('.lyric.active'),b=box.getBoundingClientRect(),r=el.getBoundingClientRect();return{mid:Math.round((r.top+r.height/2)-(b.top+b.height/2)),h:Math.round(r.height),st:Math.round(box.scrollTop),grid:box.classList.contains('grid-mode')}})()`;
  const n=await ev(`song().lines.length`),half=Math.floor(n/2);
  await ev(`showLyric(0);1`);await sleep(900);const top=await J(probe);
  await ev(`showLyric(${half});1`);await sleep(1100);const list=await J(probe);
  await ev(`document.querySelector('#lyricViewToggle [data-view=grid]').click();1`);await sleep(400);
  await ev(`showLyric(${half+2});1`);await sleep(1100);const grid=await J(probe);
  await ev(`document.querySelector('#lyricViewToggle [data-view=list]').click();showLyric(0);1`);await sleep(600);
  rec('M17','The live lyric moves to the middle of the lyrics, in LIST and in GRID, so the next lines show without scrolling',
   top.st===0&&list.st>0&&Math.abs(list.mid)<=list.h&&grid.grid&&Math.abs(grid.mid)<=grid.h,JSON.stringify({n,top,list,grid}));
}
// M18 the divider between DESKTOP and PROJECT: drag, presets on right-click, double-click evens them, its arrow keys
// (which do not move the lyric), saved; stacked in LAYERS
{
  const F='#vpFiles',geo=`JSON.stringify((()=>{let f=document.getElementById('vpFiles'),d=f.querySelector('.vpf-pane[data-root=desktop]').getBoundingClientRect(),p=f.querySelector('.vpf-pane[data-root=project]').getBoundingClientRect(),r=f.querySelector('.vpf-mid').getBoundingClientRect();return{d:[d.left,d.top,d.width,d.height].map(Math.round),p:[p.left,p.top,p.width,p.height].map(Math.round),mid:[r.left,r.top,r.width,r.height].map(Math.round),split:vpFiles.split(),o:f.querySelector('.vpf-mid').getAttribute('aria-orientation')}})())`;
  const was=await J(`({both:vpFiles.state().both,folded:vpFiles.state().folded})`);
  await ev(`(()=>{let f=document.getElementById('vpFiles');if(vpFiles.state().folded)f.querySelector('.vpf-fold').click();if(!vpFiles.state().both)f.querySelector('.vpf-both').click();vpFiles.split(.5);return 1})()`);await sleep(700);
  const mouse=async(type,x,y,o={})=>m.call('Input.dispatchMouseEvent',{type,x,y,button:o.button||'left',buttons:type==='mouseReleased'?0:(o.button==='right'?2:1),clickCount:o.count||1});
  const drag=async(x0,y0,x1,y1)=>{await m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x0,y:y0});await mouse('mousePressed',x0,y0);for(let i=1;i<=8;i++){await m.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x0+(x1-x0)*i/8,y:y0+(y1-y0)*i/8,button:'left',buttons:1});await sleep(25)}await mouse('mouseReleased',x1,y1);await sleep(300)};
  let g=JSON.parse(await ev(geo));const even=g;
  await drag(g.mid[0]+3,g.mid[1]+g.mid[3]/2,g.d[0]+(g.d[2]+g.p[2])*.7,g.mid[1]+g.mid[3]/2);
  const dragged=JSON.parse(await ev(geo)),saved=await ev(`JSON.parse(localStorage.getItem('vp-files-2.0')).split`);
  g=dragged;await mouse('mousePressed',g.mid[0]+3,g.mid[1]+30,{button:'right'});await mouse('mouseReleased',g.mid[0]+3,g.mid[1]+30,{button:'right'});await sleep(300);
  const menu=await J(`[...document.querySelectorAll('.vpf-menu button')].map(b=>b.querySelector('span').textContent)`);
  await ev(`[...document.querySelectorAll('.vpf-menu button')].find(b=>/Mostly Project/.test(b.textContent))?.click();1`);await sleep(200);const preset=await ev(`vpFiles.split()`);
  await ev(`showLyric(5);document.querySelector('#vpFiles .vpf-mid').focus();1`);await sleep(500);const live0=await ev(`S.live`);
  for(const [k,c] of [['ArrowRight',39],['ArrowDown',40],['ArrowLeft',37]]){await m.call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:k,code:k,windowsVirtualKeyCode:c});await m.call('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k,windowsVirtualKeyCode:c});await sleep(120)}
  const keys={split:await ev(`vpFiles.split()`),live:await ev(`S.live`),live0};
  g=JSON.parse(await ev(geo));await mouse('mousePressed',g.mid[0]+3,g.mid[1]+30,{count:2});await mouse('mouseReleased',g.mid[0]+3,g.mid[1]+30,{count:2});await sleep(200);const dbl=await ev(`vpFiles.split()`);
  await ev(`document.activeElement.blur();vpFiles.split(.4);vpLayers.setLayout('layers');1`);await sleep(1200);const lay=JSON.parse(await ev(geo));
  await ev(`vpLayers.setLayout('single');vpFiles.split(.5);1`);await sleep(800);
  await ev(`(()=>{let f=document.getElementById('vpFiles');if(vpFiles.state().both!==${was.both})f.querySelector('.vpf-both').click();return 1})()`);await sleep(300);
  const one=await J(`({mid:getComputedStyle(document.querySelector('#vpFiles .vpf-mid')).display,flex:document.querySelector('#vpFiles .vpf-pane[data-root=desktop]').style.flex})`);
  rec('M18','DESKTOP and PROJECT share the file manager as the operator likes: drag the divider (saved), right-click presets, double-click evens, arrow keys (not the lyric); stacked in LAYERS',
   Math.abs(even.d[2]-even.p[2])<=2&&dragged.split>.65&&dragged.split<.75&&dragged.d[2]>dragged.p[2]*1.8&&Math.abs(saved-dragged.split)<.001&&menu.join('|')==='Mostly Desktop|Even|Mostly Project'&&preset===.3
   &&Math.abs(keys.split-.35)<.001&&keys.live===keys.live0&&dbl===.5&&lay.o==='horizontal'&&lay.d[1]<lay.p[1]&&Math.abs(lay.d[3]/(lay.d[3]+lay.p[3])-.4)<.06&&(was.both||one.mid==='none'&&one.flex===''),
   JSON.stringify({even:even.split,dragged,saved,menu,preset,keys,dbl,lay,one}));
}
// M19 LIST to a grid view keeps the folder last worked in (not the top folder again): the folder last opened in place, or
// the folder that holds the item last clicked (kept selected); an item at the top keeps the top folder
{
  // in the open playlist's own folder, which the PROJECT side shows (a fresh profile has only the stand-in playlist: one is made)
  await ev(`(async()=>{if(!vpLibrary.list().some(p=>p.open))await vlibAdd('M19 Files');await new Promise(r=>setTimeout(r,900));return 1})()`);
  const BASE=await J(`vpfPanes.project.base`),TOP=path.join(BASE,'M19 Service');
  fs.mkdirSync(path.join(TOP,'M19 Inner'),{recursive:true});fs.writeFileSync(path.join(TOP,'M19 Notes.txt'),'');
  await ev(`(()=>{let f=document.getElementById('vpFiles');if(vpFiles.state().folded)f.querySelector('.vpf-fold').click();if(!vpFiles.state().both)f.querySelector('.vpf-tabs [data-root=project]').click();return 1})()`);await sleep(400);
  const P=`vpfPanes.project`,toList=async()=>{await ev(`(async()=>{let P=${P};if(vpfView(P)!=='list')vpfSetZoom(P,'list');await new Promise(r=>setTimeout(r,400));await vpfGo(P,P.base);return 1})()`);await sleep(500)};
  const open=async(n,on=true)=>{await ev(`(async()=>{let P=${P},i=P.items.findIndex(x=>x.name===${JSON.stringify(n)});await vpfToggle(P,i,${on});return 1})()`);await sleep(300)};
  const click=async n=>{const r=await J(`(()=>{let e=[...${P}.el.querySelectorAll('.vpf-item')].find(e=>e.querySelector('.vpf-name')?.textContent===${JSON.stringify(n)});e.scrollIntoView({block:'nearest'});let r=e.querySelector('.vpf-name').getBoundingClientRect();return{x:r.left+6,y:r.top+r.height/2}})()`);
   for(const t of ['mousePressed','mouseReleased'])await m.call('Input.dispatchMouseEvent',{type:t,x:r.x,y:r.y,button:'left',buttons:t==='mousePressed'?1:0,clickCount:1});await sleep(300)};
  const st=()=>J(`(()=>{let P=${P};return{dir:P.dir.split(/[\\\\/]/).slice(-2).join('/'),view:vpfViewNow(P),sel:[...P.sel].map(p=>p.split(/[\\\\/]/).pop()),items:P.items.map(i=>i.name),lit:[...P.el.querySelectorAll('.vpf-views .on')].map(b=>b.dataset.view).join()}})()`);
  await toList();await open('M19 Service');await open('M19 Inner');
  await ev(`${P}.el.querySelector('.vpf-views [data-view=icons]').click();1`);await sleep(800);const a=await st();
  await toList();await open('M19 Service');await click('M19 Notes.txt');const inList=await st();
  const lr=await J(`(()=>{let r=${P}.el.querySelector('.vpf-list').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  await m.call('Input.dispatchMouseEvent',{type:'mouseWheel',x:lr.x,y:lr.y,deltaX:0,deltaY:-120,modifiers:2});await sleep(800);const b=await st();
  await toList();await open('M19 Service',false);await click('M19 Service');await ev(`vpfSetZoom(${P},'l');1`);await sleep(800);const c=await st();
  await ev(`(async()=>{let P=${P};vpfSetZoom(P,'m');await vpfGo(P,P.base);return 1})()`);await sleep(400);
  if(/bt-profile|break-test/i.test(TOP))fs.rmSync(TOP,{recursive:true,force:true});
  rec('M19','LIST to a grid view (its own Icons button, lit while it shows) opens the folder last worked in: the folder last opened in place, or the one holding the item last clicked (still selected); a top item keeps the top folder',
   a.dir==='M19 Service/M19 Inner'&&a.view==='m'&&a.lit==='icons'&&inList.lit==='list'&&c.lit==='icons'&&b.dir.endsWith('/M19 Service')&&b.view==='s'&&b.sel.join()==='M19 Notes.txt'&&b.items.includes('M19 Inner')&&!c.dir.endsWith('M19 Service')&&c.view==='l'&&c.items.includes('M19 Service'),
   JSON.stringify({a,inList,b,c}));
}
// the feed's versions: newer than package.json's
const PV=JSON.parse(fs.readFileSync(path.join(DIR,'..','..','package.json'),'utf8')).version,up=n=>PV.replace(/\d+$/,d=>+d+n)/* 2.0.21 -> 2.0.22, 3.0.0-beta.1 -> 3.0.0-beta.2 */,NEXT=up(1),NEXT2=up(2),NX=NEXT.replace(/\./g,'\\.');
// M20 updates (as in vSplits): a newer version on the feed (a stand-in on this computer: updatefeed.mjs) is downloaded in
// the background into the test profile; the title-bar pill and a message tell the operator; Help offers the restart; the
// update window shows what's new as text; RESTART & UPDATE asks first while Project Output is open (the close warning's
// words), and a test copy only records the request (nothing installs)
{
  const {startFeed}=await import('./updatefeed.mjs');
  const feed=await startFeed({port:7394,version:NEXT,notes:"<h2>What's new in vPresenter "+NEXT+"</h2><ul><li>First change</li><li>Second change</li></ul>"});
  try{
    const before=await J(`vpUpdate.state()`);
    await ev(`vpDesktop.update.check();1`); // as the four-hourly check does: no window open
    const seen=[];let last='';
    for(let i=0;i<160;i++){const s=await J(`(()=>{let p=document.querySelector('.vpu-pill'),t=document.querySelector('#toast.show');return{st:vpUpdate.state().state,pill:p&&!p.hidden?p.textContent:'',toast:t?t.textContent:''}})()`);
     const k=s.st+'|'+s.pill.replace(/\d+%/,'n%')+'|'+s.toast;if(k!==last){seen.push(s);last=k}if(s.st==='ready')break;await sleep(200)}
    await sleep(300);
    const help=await J(`(()=>{let t=document.querySelector('.vpm-top[data-menu=help] .vpm-title');t.click();let l=[...document.querySelectorAll('.vpm-layer .vpm-root .vpm-label')].map(x=>x.textContent);t.click();return l})()`);
    await ev(`document.querySelector('.vpu-pill').click();1`);await sleep(400);
    const win=await J(`(()=>{let d=document.querySelector('#vpmUpdates.open');if(!d)return null;let q=x=>d.querySelector(x);return{title:q('.vpu-title').textContent,notes:q('.vpu-notes').textContent,act:q('.vpu-act').textContent,close:q('.vpu-close').textContent,fits:q('.vpu-act').getBoundingClientRect().right<=d.querySelector('.modal').getBoundingClientRect().right}})()`);
    await ev(`openProjectOutput();1`);for(let i=0;i<30&&!(await targets()).some(t=>isOut(t.url));i++)await sleep(200);await sleep(1200);
    await ev(`document.querySelector('#vpmUpdates .vpu-act').click();1`);await sleep(700);
    const ask=await ev(`(()=>{let c=document.querySelector('#vpmConfirm.open');return c?c.querySelector('.vpm-q').textContent:''})()`);
    await ev(`document.querySelector('#vpmConfirm [data-no]').click();1`);await sleep(300);const cancelled=await ev(`!!vpUpdate.state().installRequested`);
    await ev(`document.querySelector('#vpmUpdates .vpu-act').click();1`);await sleep(700);await ev(`document.querySelector('#vpmConfirm [data-yes]').click();1`);await sleep(900);
    const asked=await J(`(async()=>({req:(await vpDesktop.update.state()).installRequested,fine:document.querySelector('#vpmUpdates .vpu-fine').textContent}))()`);
    const file=path.join(DIR,'.profile','updater-test','cache','pending','vPresenter-Setup-'+NEXT+'.exe'),got=fs.existsSync(file)&&fs.statSync(file).size===feed.size;
    await ev(`document.querySelector('#vpmUpdates').classList.remove('open');1`);await closeWins(isOut);await sleep(600);
    const order=seen.map(s=>s.st);
    rec('M20','Updates: a newer version is downloaded in the background (pill and message), Help offers Restart to Update, the window shows what\'s new as text; RESTART & UPDATE asks first while Project Output is open; a test copy installs nothing',
     before.supported&&order.includes('downloading')&&order.at(-1)==='ready'&&seen.some(s=>new RegExp('^Downloading '+NX+' · \\d+%$').test(s.pill))&&seen.at(-1).pill==='Update '+NEXT+' ready'&&seen.some(s=>new RegExp('vPresenter '+NX+' is (available|ready)').test(s.toast))
     &&help.includes('Restart to Update ('+NEXT+')')&&win&&win.title==='vPresenter '+NEXT+' is ready to install'&&win.notes==="What's new in vPresenter "+NEXT+"\n• First change\n• Second change"&&win.act==='RESTART & UPDATE'&&win.close==='LATER'&&win.fits
     &&/An output window is still open\./.test(ask)&&ask.includes('updates to '+NEXT)&&!cancelled&&asked.req===true&&/Test copy/.test(asked.fine)&&got&&feed.hits.includes('/latest.yml'),
     JSON.stringify({before:before.state,seen,help,win,ask:ask.slice(0,120),cancelled,asked,got,hits:feed.hits}));
  }finally{await feed.close()}
}
// M22 (2.0.3) "Update automatically" off: a new version opens the update window by itself (only once no other dialog is
// open, and without taking the focus) with SKIP THIS VERSION, REMIND ME TOMORROW and DOWNLOAD NOW and the checkbox; Remind
// hides it (no pill, no window) for 24 h, Skip for good, though Help's check still finds it; DOWNLOAD NOW downloads, and the
// window opens again by itself when the download is ready (RESTART & UPDATE); Settings > Update Automatically turns it on
{
  const {startFeed}=await import('./updatefeed.mjs');
  const feed=await startFeed({port:7394,version:NEXT2,notes:"<h2>What's new in vPresenter "+NEXT2+"</h2><ul><li>Third change</li></ul>"});
  try{
    const r=await ev(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),D=vpDesktop.update,d=()=>document.querySelector('#vpmUpdates'),vis=()=>!!document.querySelector('#vpmUpdates.open'),
      pill=()=>{let p=document.querySelector('.vpu-pill');return p.hidden?'':p.textContent},btns=()=>[...d().querySelectorAll('.vpm-btns button')].filter(b=>!b.hidden).map(b=>b.textContent).join('/'),
      fresh=async()=>{await D.test('reset');await W(100);await D.check();for(let i=0;i<30&&vpUpdate.state().state!=='available';i++)await W(100);await W(400)};
     if(vpPlaylistManager.isOpen())vpPlaylistManager.close();d()?.classList.remove('open');await D.prefs({auto:false,skip:'',remind:false});const o={};
     vpmConfirm('M22','Another dialog is open.','OK');await W(200);await fresh();o.underDialog=vis();document.querySelector('#vpmConfirm [data-no]').click();
     for(let i=0;i<120&&!vis();i++)await W(250);
     o.offer={open:vis(),btns:btns(),auto:d().querySelector('.vpu-auto input').checked,autoShown:!d().querySelector('.vpu-auto').hidden,focus:d().contains(document.activeElement)};
     d().querySelector('.vpu-later').click();await W(400);let s=await D.state();o.remind={open:vis(),h:Math.round((s.remindAt-Date.now())/3600000),pill:pill()};
     await fresh();o.remindCheck={open:vis(),pill:pill()};await D.prefs({remind:false});
     await fresh();o.offer2=vis();d().querySelector('.vpu-skip').click();await W(400);s=await D.state();o.skip={open:vis(),skip:s.skip,pill:pill()};
     await fresh();o.skipCheck={open:vis(),pill:pill()};
     vpUpdate.open(true);await W(300);for(let i=0;i<30&&vpUpdate.state().state!=='available';i++)await W(100);await W(300);o.manual={open:vis(),sub:d().querySelector('.vpu-sub').textContent,btns:btns()};
     d().querySelector('.vpu-act').click();await W(300);o.dl={st:vpUpdate.state().state,btns:btns()};d().classList.remove('open');
     for(let i=0;i<150&&!(vpUpdate.state().state==='ready'&&vis());i++)await W(200);await W(200);
     o.ready={st:vpUpdate.state().state,open:vis(),title:d().querySelector('.vpu-title').textContent,btns:btns()};d().classList.remove('open');
     let t=document.querySelector('.vpm-top[data-menu=settings] .vpm-title');t.click();await W(200);let it=[...document.querySelectorAll('.vpm-layer .vpm-root .vpm-item')].find(b=>/Update Automatically/.test(b.textContent));
     o.menu=it?it.getAttribute('aria-checked'):null;it?.click();await W(400);o.afterMenu=(await D.state()).auto;
     await D.prefs({auto:true,skip:'',remind:false});return JSON.stringify(o)})()`);
    const o=JSON.parse(r),three='SKIP THIS VERSION/REMIND ME TOMORROW/DOWNLOAD NOW';
    rec('M22','Update automatically off: the update window opens by itself (after another dialog closes, without the focus) with Skip / Remind Me Tomorrow / Download Now; Remind hides it for 24 h, Skip for good (Help still finds it); Download Now downloads and the window opens again when it is ready; Settings > Update Automatically turns it on',
     o.underDialog===false&&o.offer.open&&o.offer.btns===three&&o.offer.auto===false&&o.offer.autoShown&&!o.offer.focus&&!o.remind.open&&o.remind.h===24&&o.remind.pill===''&&!o.remindCheck.open&&o.remindCheck.pill===''
     &&o.offer2&&!o.skip.open&&o.skip.skip===NEXT2&&o.skip.pill===''&&!o.skipCheck.open&&o.skipCheck.pill===''&&o.manual.open&&/You skipped this version/.test(o.manual.sub)&&o.manual.btns===three
     &&o.dl.st==='downloading'&&o.dl.btns==='CLOSE'&&o.ready.st==='ready'&&o.ready.open&&o.ready.title==='vPresenter '+NEXT2+' is ready to install'&&o.ready.btns==='LATER/RESTART & UPDATE'&&o.menu==='false'&&o.afterMenu===true,r);
  }catch(e){rec('M22','Update automatically off',false,String(e&&e.message||e))}finally{await feed.close()}
}
const errs=m.logs.filter(l=>!/Electron Security Warning/.test(l));
rec('M21','No errors in the control window',!errs.length,errs.join(' | ').slice(0,300));
/* the stand-in update is forgotten again: its window would open over the presets in a later batch */
await ev(`(async()=>{await vpDesktop.update.test('reset');document.querySelector('#vpmUpdates')?.classList.remove('open');return vpUpdate.state().state})()`).catch(()=>{});await sleep(300);
m.close();saveResults('resM.json');process.exit(0);

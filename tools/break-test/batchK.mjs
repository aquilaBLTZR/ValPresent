// Batch K (2.0): name and version, VPCodec's own window (vpcodecs folder, keeps converting while closed, ADD ALL),
// drag and drop of real files (Input.dispatchDragEvent), Project Output / VJ Loop Output in a web browser (headless Edge),
// the file manager (Desktop / Project, keys, rename, delete, copy / move, watcher, drag into the app), Wireless Control
// (two headless Edge "phones", one link each, commands, roles, disconnect, new link, the live video preview and the picture
// stream for a phone without it) and MIDI shortcuts (a test controller:
// detect, confirm, learn notes / buttons / toggles / program change / encoder / fader / pitch bend).
// Everything stays in the test profile: the file manager's folders come from --vp-desktop-dir / --vp-project-dir, Wireless
// Control listens on 127.0.0.1 only (--vp-control-host). Song text comes from the bundled library; test videos are made
// in the page (mkvid.js).
import fs from 'fs';import path from 'path';import {connect,isMain,isOut,isVJ,sleep,rec,saveResults,targets,DIR} from './bt.mjs';import {startBrowser} from './overlay.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'];
const OV=process.env.OVERLAY_PORT||'7391';
let m=await connect(isMain);
const ev=s=>m.ev(s);
const closeWins=async(match)=>{for(const t of (await targets()).filter(t=>t.type==='page'&&match(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}};
await closeWins(isOut);await closeWins(isVJ);
await ev(fs.readFileSync(DIR+'/setup.js','utf8'));await ev(fs.readFileSync(DIR+'/mkvid.js','utf8'));
await ev(`vpkClose&&vpkClose(true);vpLayers.setLayout('single');1`);
await ev(`__bt.load(${JSON.stringify(SONGS)})`);await ev('document.activeElement?.blur?.()');
await ev(`(async()=>{for(const [c,n] of [['#1d4ed8','Blue.mp4'],['#b91c1c','Red.mp4']]){let b=await __mkvid(c,900);await handleVJFile(new File([b],n,{type:'video/mp4'}),'SINGLE LOOPS',true,false)}return S.vjLoops.length})()`);
m.logs.length=0;await sleep(400);
const toast=()=>ev(`document.getElementById('toast').textContent`);
/* test files in the file manager's Desktop folder (inside the test profile) */
/* the PROJECT side is the open playlist's own folder (2.0; an empty library has none): a real playlist open, then its folder */
await ev(`(async()=>{if(!vpLibrary.list().some(p=>p.open))await vlibAdd('File Tests');await new Promise(r=>setTimeout(r,900));return 1})()`);
const roots=await ev(`window.vpDesktop.files.roots()`);
const DESK=roots.desktopDir||roots.desktop,PROJ=(await ev(`vpFiles.roots().project`))||roots.project,inProfile=p=>/bt-profile|break-test/i.test(p);
if(!inProfile(DESK)||!inProfile(PROJ)){rec('K0','File manager folders are in the test profile',false,DESK+' | '+PROJ);saveResults('resK.json');process.exit(1)}
const mkfile=async(color,file)=>{const b64=await ev(`(async()=>{let b=await __mkvid(${JSON.stringify(color)},1200);let a=new Uint8Array(await b.arrayBuffer()),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)})()`);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(b64,'base64'))};
await mkfile('#15803d',path.join(DESK,'Test Loop A.mp4'));await mkfile('#7c3aed',path.join(DESK,'Loops 2026','Test Loop B.mp4'));
const lyric=await ev(`(()=>{let e=__bt.pick('SA ISANG ARAW LANG');return e?e.title+'\\n\\n'+e.lines.join('\\n'):''})()`);
fs.writeFileSync(path.join(DESK,'SA ISANG ARAW LANG.txt'),lyric);

/* ---------- K1 name and version ---------- */
{let r=await ev(`({title:document.title,brand:document.querySelector('.brand')?.textContent||'',v:VP_VERSION})`);
 const PV=JSON.parse(fs.readFileSync(path.join(DIR,'..','..','package.json'),'utf8')).version;rec('K1','Name vPresenter and the version of package.json ('+PV+')',/^vPresenter 2\.0/.test(r.title)&&r.v===PV,JSON.stringify(r))}

/* ---------- K2-K5 VPCodec ---------- */
{const before=await ev(`S.vjLoops.length`);
 const noPanel=await ev(`(()=>{document.getElementById('openVPCodec').click();return !document.getElementById('vpcodecPanel')})()`);await sleep(800);
 let c=null;try{c=await connect(u=>u.startsWith('data:text/html'))}catch(e){}
 const page=c?await c.ev(`({desk:document.body.classList.contains('desk'),host:!!window.vpCodecHost,title:document.title})`):null;
 rec('K2','VPCodec opens in its own window',noPanel&&!!page&&page.desk&&page.host,JSON.stringify(page));
 if(c){const doc=await c.call('DOM.getDocument',{});const q=await c.call('DOM.querySelector',{nodeId:doc.result.root.nodeId,selector:'#file'});
  await c.call('DOM.setFileInputFiles',{nodeId:q.result.nodeId,files:[path.join(DESK,'Test Loop A.mp4'),path.join(DESK,'Loops 2026','Test Loop B.mp4')]});await sleep(300);
  await ev(`(()=>{let b=document.getElementById('openVPCodec');window.__prog=[];new MutationObserver(()=>{if(b.dataset.vpcProg)__prog.push(b.dataset.vpcProg)}).observe(b,{attributes:true,attributeFilter:['data-vpc-prog']});return 1})()`);
  await c.ev(`document.getElementById('hide').click();1`);
  let prog=new Set(),st=null;for(let i=0;i<120;i++){await sleep(500);st=await ev(`({st:window.vp20CodecState||null,btn:document.getElementById('openVPCodec').dataset.vpcProg||''})`);if(st.btn)prog.add(st.btn);if(st.st&&!st.st.running&&!st.st.queued&&st.st.ready>=2)break}
  const outA=path.join(DESK,'vpcodecs','Test Loop A.vpc'),outB=path.join(DESK,'Loops 2026','vpcodecs','Test Loop B.vpc');
  const magic=f=>fs.existsSync(f)?fs.readFileSync(f).subarray(0,4).toString('latin1'):'';
  (await ev(`__prog`)).forEach(p=>prog.add(p));
  rec('K3','Closed VPCodec keeps converting (progress on the button)',st?.st?.ready>=2&&prog.size>0,[...prog].slice(0,4).join(' | '));
  rec('K4','Each .vpc lands in a vpcodecs folder next to its video',magic(outA)==='VPC1'&&magic(outB)==='VPC1',magic(outA)+' '+magic(outB));
  await c.ev(`document.getElementById('addAll').click();1`);await sleep(3000);
  const after=await ev(`({n:S.vjLoops.length,names:S.vjLoops.slice(-2).map(l=>l.name)})`);
  rec('K5','ADD ALL TO VJ LOOPS adds the converted loops',after.n-before===2&&after.names.every(n=>/\.vpc$/.test(n)),JSON.stringify(after)+' '+await toast());
  c.close()}}

/* ---------- K6-K8 drag and drop from Explorer ---------- */
const drop=async(sel,files)=>{const r=await ev(`(()=>{let e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});let b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+Math.min(b.height/2,40)}})()`);
 if(!r)return null;const data={items:[],files,dragOperationsMask:1};
 for(const type of ['dragEnter','dragOver'])await m.call('Input.dispatchDragEvent',{type,x:r.x,y:r.y,data});
 const lit=await ev(`!!document.querySelector('.vp20-drop')`);await m.call('Input.dispatchDragEvent',{type:'drop',x:r.x,y:r.y,data});await sleep(2500);return lit};
{let n0=await ev(`S.vjLoops.length`),lit=await drop('.panel.controls',[path.join(DESK,'Test Loop A.mp4')]);
 let r=await ev(`({added:S.vjLoops.length-${n0},last:S.vjLoops.at(-1).name})`);
 rec('K6','A video dropped on the VJ panel becomes a loop (the panel lights up)',lit&&r.added===1&&r.last==='Test Loop A.mp4',JSON.stringify(r));
 const songs0=await ev(`JSON.stringify(S.songs.map(s=>[s.name,s.lines.length]))`);
 lit=await drop('.panel.sidebar',[path.join(DESK,'SA ISANG ARAW LANG.txt')]);
 r=await ev(`({open:$('#modal').classList.contains('on')||getComputedStyle($('#modal')).display!=='none',text:($('#modal textarea')||{}).value||''})`);
 r.same=await ev(`JSON.stringify(S.songs.map(s=>[s.name,s.lines.length]))`)===songs0;r.lit=lit;
 rec('K7','A .txt dragged onto the app is refused (2.0.16): nothing lights up, no editor opens and the songs stay as they were',!r.open&&r.same&&!lit,JSON.stringify(r).slice(0,160));
 await ev(`(()=>{let c=document.querySelector('#modal #cancel');if(c&&c.offsetParent)c.click();return 1})()`);await sleep(400);
 await ev(`vpLayers.setLayout('layers');1`);await sleep(800);n0=await ev(`S.vjLoops.length`);
 const cell=await ev(`(()=>{let c=[...document.querySelectorAll('#vplGrid .vpl-cell.empty')].find(e=>e.dataset.layer==='1');return c?'#vplGrid .vpl-cell[data-layer="1"][data-col="'+c.dataset.col+'"]':null})()`);
 lit=cell?await drop(cell,[path.join(DESK,'Loops 2026','Test Loop B.mp4')]):null;
 r=cell?await ev(`(()=>{let c=document.querySelector(${JSON.stringify(cell)});return {added:S.vjLoops.length-${n0},filled:!!S.comp.layers[1].cells[+c.dataset.col]}})()`):null;
 rec('K8','A video dropped on an empty layer slot fills it',!!r&&r.added===1&&r.filled,JSON.stringify(r));
 await ev(`vpLayers.setLayout('single');1`);await sleep(600)}

/* ---------- K9-K11 Project Output / VJ Loop Output in a web browser ---------- */
{const br=await startBrowser({cdpPort:9351,profile:path.join(DIR,'results','.k-web')});
 const PG=`JSON.stringify((()=>{let t=document.querySelector('#outputText'),v=[...document.querySelectorAll('.vj-output')].find(x=>x.dataset.active==='true');return{text:t.textContent,vis:getComputedStyle(t).visibility,op:Number(getComputedStyle(t).opacity),vjOnly:document.body.classList.contains('vj-only-output'),loop:v?.dataset.loopId||'',ready:v?v.readyState:-1}})())`;
 try{const base='http://127.0.0.1:'+OV,pp=await br.openWindow(base+'/project'),vp=await br.openWindow(base+'/vjloop');await sleep(2500);
  const st=await ev(`({p:vp20Web?.projectClients,v:vp20Web?.vjloopClients})`);
  rec('K9','The web pages connect (Window menu counts them)',st.p===1&&st.v===1,JSON.stringify(st));
  await ev(`if(!lyricsVisible)showLyrics();showLyric(1);changeVJLoop(1);1`);await sleep(3500);
  const want=await ev(`({line:formatOutputLyric(song().lines[S.live]),loop:S.vjLoops[0].id})`);
  const p=JSON.parse(await pp.ev(PG)),v=JSON.parse(await vp.ev(PG));
  rec('K10','/project shows the lyric and the loop',p.text===want.line&&p.loop===want.loop&&p.ready>=2,JSON.stringify(p));
  rec('K11','/vjloop shows the loop without the lyric',v.loop===want.loop&&v.ready>=2&&(v.vis==='hidden'||v.op===0||v.vjOnly),JSON.stringify(v));
  pp.close();vp.close()}finally{br.stop()}
 await sleep(1500)}

/* ---------- K12-K19 file manager ---------- */
/* written for the icon view (LIST, the default since 2.0, is batch L's and N19's): both sides switch to ICONS first */
await ev(`(()=>{for(const r of ['desktop','project']){let P=vpFiles.pane(r);if(P&&typeof vpfSetZoom==='function')vpfSetZoom(P,'m')}return 1})()`);await sleep(600);
{const names=r=>ev(`[...document.querySelectorAll('#vpFiles .vpf-pane[data-root=${r}] .vpf-item')].map(e=>e.querySelector('.vpf-name,.vpf-rename')?.value||e.textContent)`);
 const key=async(k,mods=0)=>{await m.key(k,mods);await sleep(250)};
 const focusList=r=>ev(`document.querySelector('#vpFiles .vpf-pane[data-root=${r}] .vpf-list').focus();1`);
 const item=(r,n)=>`#vpFiles .vpf-pane[data-root=${r}] .vpf-item[data-i="${n}"]`;
 const idx=async(r,name)=>(await names(r)).findIndex(x=>x===name);
 const drag=(fromSel,toSel)=>ev(`(async()=>{let from=document.querySelector(${JSON.stringify(fromSel)}),to=document.querySelector(${JSON.stringify(toSel)});if(!from||!to)return 'missing';let dt=new DataTransfer();
  const fire=(el,type)=>el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}));fire(from,'dragstart');fire(to,'dragenter');fire(to,'dragover');fire(to,'drop');fire(from,'dragend');await new Promise(r=>setTimeout(r,900));return 'done'})()`);
 await ev(`document.querySelector('#vpFiles .vpf-tabs [data-root=desktop]').click();1`);await sleep(800);
 await ev(`vpFiles.go('desktop','::pc')`);await sleep(500);const pc=await names('desktop');
 await ev(`vpFiles.go('desktop',${JSON.stringify(DESK)})`);await sleep(800);
 const shown=await names('desktop');
 rec('K12','DESKTOP: the drive list starts with Desktop, which lists the Desktop folder',pc[0]==='Desktop'&&['Loops 2026','SA ISANG ARAW LANG.txt','Test Loop A.mp4','vpcodecs'].every(n=>shown.includes(n)),pc.join(', ')+' | '+shown.join(', '));
 const live0=await ev(`S.live`);await focusList('desktop');await key('ArrowRight');await key('ArrowRight');
 const sel=await ev(`[...vpFiles.pane('desktop').sel].length`);
 rec('K13','Arrow keys move the selection, not the lyric',sel===1&&(await ev(`S.live`))===live0,'selected '+sel);
 await ev(`document.querySelector('#vpFiles .vpf-tabs [data-root=project]').click();1`);await sleep(500);
 await focusList('project');await key('N',10);await sleep(400);
 const open=await ev(`!!document.activeElement?.classList.contains('vpf-rename')`);
 await ev(`document.activeElement.value='Sunday Service';1`);await key('Enter');await sleep(700);
 rec('K14','Ctrl+Shift+N makes a folder, named in place',open&&fs.existsSync(path.join(PROJ,'Sunday Service')),fs.readdirSync(PROJ).join(', '));
 await ev(`document.querySelector('#vpFiles .vpf-both').click();1`);await sleep(700);
 await drag(item('desktop',await idx('desktop','Test Loop A.mp4')),`#vpFiles .vpf-pane[data-root=project] .vpf-list`);
 const copied=fs.existsSync(path.join(PROJ,'Test Loop A.mp4'))&&fs.existsSync(path.join(DESK,'Test Loop A.mp4'));
 await drag(item('project',await idx('project','Test Loop A.mp4')),item('project',await idx('project','Sunday Service')));
 const moved=fs.existsSync(path.join(PROJ,'Sunday Service','Test Loop A.mp4'))&&!fs.existsSync(path.join(PROJ,'Test Loop A.mp4'));
 rec('K15','Both side by side: Desktop to Project copies, inside Project moves',copied&&moved,JSON.stringify({copied,moved}));
 fs.copyFileSync(path.join(DESK,'SA ISANG ARAW LANG.txt'),path.join(DESK,'Lyrics copy.txt'));await sleep(1500);
 rec('K16','A new Desktop file shows up by itself',(await names('desktop')).includes('Lyrics copy.txt'));
 const i2=await idx('desktop','Lyrics copy.txt');
 await ev(`document.querySelector('${item('desktop',i2)} .vpf-name').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));1`);await sleep(200);
 const renaming=await ev(`!!document.activeElement?.classList.contains('vpf-rename')`);
 await ev(`document.activeElement.value='Lyrics renamed.txt';1`);await key('Enter');await sleep(800);
 rec('K17','Double-click the name renames the file',renaming&&fs.existsSync(path.join(DESK,'Lyrics renamed.txt')),fs.readdirSync(DESK).join(', '));
 const i3=await idx('desktop','Lyrics renamed.txt');
 await ev(`(()=>{let P=vpFiles.pane('desktop');P.sel=new Set([P.items[${i3}].path]);P.anchor=${i3};document.querySelector('#vpFiles .vpf-pane[data-root=desktop] .vpf-list').focus();return 1})()`);
 await key('Delete');await sleep(300);const ask=await ev(`document.querySelector('.vp-confirm strong')?.textContent||''`);
 await ev(`document.querySelector('.vp-confirm [data-ok]').click();1`);await sleep(900);
 rec('K18','Delete asks first, then deletes',/Lyrics renamed\.txt/.test(ask)&&!fs.existsSync(path.join(DESK,'Lyrics renamed.txt')),ask);
 const n1=await ev(`S.vjLoops.length`);await drag(item('desktop',await idx('desktop','Loops 2026')),'.panel.controls');await sleep(2500);
 const r=await ev(`({added:S.vjLoops.length-${n1},last:S.vjLoops.at(-1).name})`);
 rec('K19','A folder dragged onto the VJ panel adds its videos (the converted .vpc instead of its video)',r.added===1&&r.last==='Test Loop B.vpc',JSON.stringify(r));
 await ev(`document.querySelector('#vpFiles .vpf-both').click();document.activeElement.blur();1`);await sleep(300)}

/* ---------- K20-K27, K36-K38 Wireless Control ---------- */
{await ev(`vpLayers.setLayout('single');document.querySelector('#songs .song[data-song-index="0"]')?.click();1`);await sleep(1000);
 const st=await ev(`window.vpDesktop.control.setOn(true).then(s=>(vpcStatus=s))`);await sleep(600);
 rec('K20','Wireless Control starts on this computer only (test) with three links',st.running&&st.local&&['full','lyrics','vj'].every(r=>st.urls[r][0]?.startsWith('http://127.0.0.1:')),JSON.stringify(st.urls));
 const A=await startBrowser({cdpPort:9352,profile:path.join(DIR,'results','.k-phone-a')}),B=await startBrowser({cdpPort:9353,profile:path.join(DIR,'results','.k-phone-b')});
 try{const a=await A.openWindow(st.urls.full[0]);await sleep(1000);
  await a.ev(`document.getElementById('name').value='Test Phone';document.getElementById('go').click();1`);await sleep(2500);
  const pg=await a.ev(`({app:!document.getElementById('app').hidden,lines:document.querySelectorAll('#lines button').length,loops:document.querySelectorAll('#loops .tile').length,role:document.querySelector('.role').textContent,pv:document.getElementById('pv').naturalWidth,live:document.querySelector('.pv').classList.contains('live')&&document.getElementById('pvv').videoWidth>0})`);
  const dev=await ev(`vpcStatus.devices.full`);
  rec('K21','A phone connects: lines, loops, preview; the operator sees its name',pg.app&&pg.lines===(await ev(`song().lines.length`))&&pg.loops===(await ev(`S.vjLoops.length`))&&(pg.pv>0||pg.live)&&dev?.name==='Test Phone'&&pg.role==='Full Control',JSON.stringify(pg)+' '+JSON.stringify(dev));
  await a.ev(`document.querySelector('#lines button[data-i="3"]').click();1`);await sleep(900);const l3=await ev(`S.live`);
  await a.ev(`document.getElementById('next').click();1`);await sleep(900);const l4=await ev(`S.live`);
  await a.ev(`document.querySelector('.tabs [data-tab=vj]').click();document.querySelector('#loops .tile[data-n="2"]').click();1`);await sleep(2000);
  rec('K22','The phone changes the lyric and the VJ loop',l3===3&&l4===4&&(await ev(`S.liveLoop`))===2,JSON.stringify({l3,l4,loop:await ev(`S.liveLoop`)}));
  /* K36 the preview is live video (WebRTC from a helper process), counted on the phone while loop 2 plays on the stage */
  {let lv=false;for(let i=0;i<40&&!lv;i++){await sleep(200);lv=await a.ev(`document.querySelector('.pv').classList.contains('live')`)}
   const fr=lv?JSON.parse(await a.ev(`(async()=>{let v=document.getElementById('pvv'),n=0,t0=performance.now(),gaps=[],last=0;
    await new Promise(r=>{const f=now=>{n++;if(last)gaps.push(now-last);last=now;if(performance.now()-t0<3000)v.requestVideoFrameCallback(f);else r()};v.requestVideoFrameCallback(f);setTimeout(r,3600)});
    gaps.sort((x,y)=>x-y);return JSON.stringify({w:v.videoWidth,h:v.videoHeight,fps:Math.round(n/((performance.now()-t0)/1000)*10)/10,p95:Math.round(gaps[Math.floor(gaps.length*.95)]||0),pictures:!document.getElementById('pv').hidden})})()`)):null;
   const rs=await ev(`window.vpDesktop.control.rtcStats()`),v0=rs&&rs.viewers&&rs.viewers[0];
   rec('K36','The phone\'s preview is live video, about 30 frames a second (the picture stream it replaces sent about 3)',lv&&fr&&fr.fps>=24&&fr.w>0&&!fr.pictures&&v0&&v0.state==='connected'&&!!rs.source,JSON.stringify({fr,v0,source:rs&&rs.source}))}
  /* K38 on a phone the page never scrolls: PREV / NEXT stay put, the lyric rows are compact, and the list keeps the live line in the middle */
  {await a.call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await sleep(500);
   await a.ev(`document.querySelector('.tabs [data-tab=lyrics]').click();1`);await sleep(300);
   const probe=`JSON.stringify((()=>{let box=document.getElementById('lines'),el=box.querySelector('button.live'),b=box.getBoundingClientRect(),r=el?el.getBoundingClientRect():null;
    return{page:Math.round(document.scrollingElement.scrollTop+scrollY),fits:document.documentElement.scrollHeight<=innerHeight+1,next:Math.round(document.getElementById('next').getBoundingClientRect().top),live:el?+el.dataset.i:-1,mid:r?Math.round((r.top+r.height/2)-(b.top+b.height/2)):null,row:r?Math.round(r.height):0,list:Math.round(b.height),st:Math.round(box.scrollTop)}})())`;
   const p0=JSON.parse(await a.ev(probe));for(let i=0;i<10;i++){await a.ev(`document.getElementById('next').click();1`);await sleep(350)}await sleep(900);
   const p1=JSON.parse(await a.ev(probe)),op=await ev(`S.live`);
   await a.call('Emulation.clearDeviceMetricsOverride');await sleep(300);
   rec('K38','On a phone the page never scrolls (PREV / NEXT stay where they are), the lyric rows are compact and the live line stays in the middle of the list',
    p0.page===0&&p1.page===0&&p1.fits&&p1.next===p0.next&&p1.live===op&&p1.live===p0.live+10&&p1.st>0&&Math.abs(p1.mid)<=p1.row&&p1.row<=40&&p1.list>=150,JSON.stringify({p0,p1,op}))}
  await a.ev(`(()=>{let s=document.getElementById('song');s.value='1';s.dispatchEvent(new Event('change'));return 1})()`);await sleep(1200);
  rec('K23','The phone switches songs',(await ev(`S.song`))===1);
  const b=await B.openWindow(st.urls.full[0]);await sleep(800);
  await b.ev(`document.getElementById('name').value='Second Tablet';document.getElementById('go').click();1`);await sleep(1500);
  const busy=await b.ev(`document.getElementById('joinText').textContent`);
  const a2=await A.openWindow(st.urls.lyrics[0]);await sleep(1500);const other=await a2.ev(`document.getElementById('joinText').textContent`);a2.close();
  rec('K24','One device per link, one link per device',/in use by Test Phone/.test(busy)&&/already uses the Full Control link/.test(other),busy+' | '+other);
  await b.ev(`location.href=${JSON.stringify(st.urls.lyrics[0])};1`).catch(()=>{});await sleep(2500);
  const b2=await connect(u=>u.startsWith(st.urls.lyrics[0]),9353);
  const lyr=await b2.ev(`({app:!document.getElementById('app').hidden,vj:getComputedStyle(document.getElementById('vj')).display})`);
  const refused=await b2.ev(`fetch(location.pathname+'/cmd',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:localStorage.getItem('vp-control-device'),action:'loop',index:1})}).then(r=>r.status)`);
  rec('K25','Lyric Control has no VJ part and VJ commands are refused',lyr.app&&lyr.vj==='none'&&refused===403,JSON.stringify(lyr)+' '+refused);
  await ev(`window.vpDesktop.control.release('full').then(s=>(vpcStatus=s,1))`);await sleep(1200);
  const gone=await a.ev(`document.getElementById('joinText').textContent`);
  const old=st.urls.vj[0];const ren=await ev(`window.vpDesktop.control.renew('vj').then(s=>(vpcStatus=s,s.urls.vj[0]))`);
  const oldCode=await fetch(old).then(r=>r.status);
  rec('K26','DISCONNECT frees the link; NEW LINK retires the old address',/disconnected this device/.test(gone)&&ren!==old&&oldCode===404,gone+' | '+oldCode);
  /* K37 a phone without WebRTC keeps the picture stream; the disconnected phone's live video was closed */
  {const left=await ev(`window.vpDesktop.control.rtcStats().then(r=>r?r.viewers.filter(v=>/^full:/.test(v.key)).length:0)`);
   await a.call('Page.addScriptToEvaluateOnNewDocument',{source:'delete window.RTCPeerConnection;'});
   await a.ev(`location.href=${JSON.stringify(ren)};1`).catch(()=>{});await sleep(1800);
   const a3=await connect(u=>u.startsWith(ren),9352);
   await a3.ev(`document.getElementById('name').value='Old Phone';document.getElementById('go').click();1`);await sleep(2500);
   const fb=await a3.ev(`({rtc:typeof RTCPeerConnection,app:!document.getElementById('app').hidden,live:document.querySelector('.pv').classList.contains('live'),pv:document.getElementById('pv').naturalWidth})`);
   rec('K37','A phone without live video gets the picture stream; DISCONNECT also ends the live video',left===0&&fb.rtc==='undefined'&&fb.app&&!fb.live&&fb.pv>0,JSON.stringify({left,fb}));a3.close()}
  b2.close();a.close()}finally{A.stop();B.stop()}
 const off=await ev(`window.vpDesktop.control.setOn(false).then(s=>(vpcStatus=s,{on:s.on,running:s.running}))`);
 rec('K27','Turning Wireless Control off stops its server',!off.on&&!off.running,JSON.stringify(off))}

/* ---------- K28-K34 MIDI shortcuts (K30 follows 2.0.4's learning: Hold for a control held down, Toggle for one that sends only its on value) ---------- */
{const send=async(bytes,dev='pad')=>{await ev(`window.__md_${dev}.send(${JSON.stringify(bytes)});1`);await sleep(60)};
 const learn=async(label,id)=>{await ev(`(()=>{let q=document.querySelector('#vpMidiModal .vpmi-q');q.value=${JSON.stringify(label)};q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#vpMidiModal .vpmi-row[data-id="${id}"] [data-learn]').click();return 1})()`);await sleep(80)};
 const map=()=>ev(`vpMidi.state().map`);
 await ev(`document.querySelector('#songs .song[data-song-index="0"]')?.click();S.midi={device:'',map:{}};save();vpOpenMidi();1`);await sleep(800);
 await ev(`window.__md_pad=vpMidi.testDevice('Test Pad Controller');window.__md_other=vpMidi.testDevice('Other Keyboard');1`);await sleep(200);
 await send([0x90,36,100]);await send([0x80,36,0]);await sleep(100);
 const det=await ev(`[...document.querySelectorAll('#vpMidiModal .vpmi-dev')].map(r=>r.querySelector('b').textContent+'|'+r.querySelector('em').textContent)`);
 await ev(`document.querySelector('#vpMidiModal [data-use="Test Pad Controller"]').click();1`);await sleep(200);
 rec('K28','MIDI: the controller is detected, then confirmed',det.includes('Test Pad Controller|Note 36 · ch 1')&&(await ev(`vpMidi.state().device`))==='Test Pad Controller'&&!!(await ev(`document.querySelector('#vpMidiModal .vpmi-head')`)),det.join(' / '));
 await learn('Next lyric','lyrics.next');await send([0x90,36,90]);await send([0x80,36,0]);await sleep(100);
 let a=await ev(`S.live`);await send([0x90,36,90]);await send([0x80,36,0]);await sleep(300);const b=await ev(`S.live`);
 rec('K29','MIDI: a learned note runs its command',(await map())['lyrics.next']?.k==='n:0:36'&&b===a+1,JSON.stringify([a,b]));
 await learn('Previous lyric','lyrics.prev');await send([0xB0,20,127]);await send([0xB0,20,0]);await sleep(100);
 a=await ev(`S.live`);await send([0xB0,20,127]);await sleep(200);await send([0xB0,20,0]);await sleep(300);const c=await ev(`S.live`);
 /* 2.0.4 learning: a CC held down while learning (its 0 comes later) is Hold, on while held and back when let go; one that
    sends only its on value (a button set to toggle) is Toggle after 4 s */
 const vis=()=>ev(`lyricsVisible&&!lyricsHiding`);
 await learn('Show / hide lyrics','lyrics.toggle');await send([0xB0,21,127]);await sleep(1700);await send([0xB0,21,0]);await sleep(300);
 const hold=(await map())['lyrics.toggle'];
 await ev(`hideLyrics();1`);await sleep(1300);
 await send([0xB0,21,127]);await sleep(900);const h1=await vis();await send([0xB0,21,0]);await sleep(1300);const h2=await vis();
 await ev(`showLyrics();1`);await sleep(1300);
 await learn('Show / hide lyrics','lyrics.toggle');await send([0xB0,21,127]);await sleep(4500);
 const tog=(await map())['lyrics.toggle'];
 await send([0xB0,21,0]);await sleep(1300);const v1=await vis();await send([0xB0,21,127]);await sleep(1300);const v2=await vis();
 const mp=await map();
 rec('K30','MIDI: a CC button fires once per press; a CC held while learning is Hold (on while held), one that sends only its on value is Toggle (on, off at each press)',
  mp['lyrics.prev']?.s==='btn'&&c===a-1&&hold?.s==='btn'&&h1===true&&h2===false&&tog?.s==='tog'&&v1===false&&v2===true,JSON.stringify({a,c,prev:mp['lyrics.prev'],hold,h1,h2,tog,v1,v2}));
 await learn('Play VJ loop 2','vj.loop.2');await send([0xC0,4]);await sleep(100);await send([0xC0,4]);await sleep(1500);const pc=await ev(`S.liveLoop`);
 await learn('Next VJ loop','vj.next');for(let i=0;i<5;i++)await send([0xB0,22,1]);await sleep(500);
 a=await ev(`S.liveLoop`);await send([0xB0,22,1]);await sleep(1200);const e1=await ev(`S.liveLoop`);await send([0xB0,22,127]);await sleep(1200);const e2=await ev(`S.liveLoop`);
 rec('K31','MIDI: program change, and an encoder steps in its learned direction',(await map())['vj.loop.2']?.s==='pc'&&pc===2&&(await map())['vj.next']?.s==='rel2'&&e1===a+1&&e2===e1,JSON.stringify({pc,a,e1,e2}));
 a=await ev(`S.live`);await send([0x90,36,90],'other');await sleep(300);
 await learn('First lyric','lyrics.first');await send([0x90,36,90]);await send([0x80,36,0]);await sleep(150);
 rec('K32','MIDI: other controllers are ignored; a control moves to the new command',(await ev(`S.live`))===a&&(await map())['lyrics.first']?.k==='n:0:36'&&!(await map())['lyrics.next'],await toast());
 await ev(`vpLayers.setLayout('layers');1`);await sleep(800);
 await learn('Layer 1 opacity','fader.L1.opacity');for(const v of [10,22,35,47,60])await send([0xB0,7,v]);await sleep(600);
 await send([0xB0,7,0]);await sleep(120);const o0=await ev(`S.comp.layers[0].opacity`);await send([0xB0,7,64]);await sleep(120);const o1=await ev(`S.comp.layers[0].opacity`);
 await learn('Layer 2 opacity','fader.L2.opacity');await send([0xE0,0,64]);await sleep(500);await send([0xE0,0,0]);await sleep(120);const p0=await ev(`S.comp.layers[1].opacity`);await send([0xE0,127,127]);await sleep(900);
 const p1=await ev(`S.comp.layers[1].opacity`),saved=await ev(`JSON.parse(localStorage.getItem('vp-html-1.3-v1')).comp?.layers?.[1]?.opacity`);
 rec('K33','MIDI: a fader and a pitch-bend fader set the layer opacity (saved)',(await map())['fader.L1.opacity']?.s==='abs'&&o0===0&&o1===0.5&&(await map())['fader.L2.opacity']?.s==='pb'&&p0===0&&p1===1&&saved===1,JSON.stringify({o0,o1,p0,p1,saved}));
 await learn('Layer 3 opacity','fader.L3.opacity');await m.key('Escape');await sleep(150);
 rec('K34','MIDI: Escape stops learning, the dialog stays',(await ev(`vpMidi.learning()`))===null&&await ev(`document.getElementById('vpMidiModal').classList.contains('open')`));
 await ev(`document.getElementById('vpMidiModal').classList.remove('open');vpLayers.setLayout('single');S.midi={device:'',map:{}};save();__md_pad.remove();__md_other.remove();1`)}

const errs=m.logs.filter(l=>!/Electron Security Warning/.test(l));
rec('K35','No errors in the control window',!errs.length,errs.join(' | ').slice(0,300));
saveResults('resK.json');m.close();process.exit(0);

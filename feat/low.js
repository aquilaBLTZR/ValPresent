/* ===== 2.0.20 LOW BANDWIDTH (Broadcast Link) =====
   One option for the whole link (broadcast.json `low`, overlayStatus.broadcast.low; its box is in broadcast.js). While it is on,
   /media/<id> over the link gives a small copy of the VJ loop (480p, about 0.8 Mbit/s, WebM) instead of the loop itself; the
   same network, the output windows and the saved loops keep the real one. The copies are made here, one at a time, by playing
   the loop once out of sight into a VP9 / VP8 encoder (webm() writes the file), and kept in IndexedDB VPresenterLow. The open
   song's loops are done ahead; one a page asks for goes first, and that page asks again until it is ready (503, vpcworker.js).
   A loop that is small already, cannot be encoded, or is asked for while the window is minimized goes out as it is. */
/* a WebM file of one video track; fr = [{t (ms), k (key frame), d (bytes)}] */
function vpWebm(fr,w,h,ms,vp9){
 const cat=a=>{let n=0;for(const x of a)n+=x.length;let o=new Uint8Array(n),p=0;for(const x of a){o.set(x,p);p+=x.length}return o},
  num=v=>{let b=[];while(v>0){b.unshift(v%256);v=Math.floor(v/256)}return new Uint8Array(b.length?b:[0])},
  len=n=>{let b=new Uint8Array(8);b[0]=1;for(let i=7;i>0;i--){b[i]=n%256;n=Math.floor(n/256)}return b},
  el=(id,...d)=>{let c=cat(d);return cat([num(id),len(c.length),c])},u=(id,v)=>el(id,num(v)),s=(id,t)=>el(id,new TextEncoder().encode(t)),
  f=(id,v)=>{let b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,v);return el(id,b)};
 let info=el(0x1549A966,u(0x2AD7B1,1000000),f(0x4489,ms),s(0x4D80,'vPresenter'),s(0x5741,'vPresenter')),
  tracks=el(0x1654AE6B,el(0xAE,u(0xD7,1),u(0x73C5,1),u(0x9C,0),s(0x86,vp9?'V_VP9':'V_VP8'),u(0x83,1),el(0xE0,u(0xB0,w),u(0xBA,h)))),
  groups=[],cues=[],at=info.length+tracks.length;
 for(const x of fr){let g=groups[groups.length-1];if(!g||x.k||x.t-g.t>30000)groups.push(g={t:x.t,b:[]});let r=x.t-g.t;g.b.push(el(0xA3,new Uint8Array([0x81,r>>8&255,r&255,x.k?0x80:0]),x.d))}
 let clusters=groups.map(g=>{let c=el(0x1F43B675,u(0xE7,g.t),...g.b);cues.push(el(0xBB,u(0xB3,g.t),el(0xB7,u(0xF7,1),u(0xF1,at))));at+=c.length;return c});
 return cat([el(0x1A45DFA3,u(0x4286,1),u(0x42F7,1),u(0x42F2,4),u(0x42F3,8),s(0x4282,'webm'),u(0x4287,2),u(0x4285,2)),el(0x18538067,info,tracks,...clusters,el(0x1C53BB6B,...cues))])}
(function(){
 if(!VP141.ui||!window.vpDesktop?.web)return;
 const LONG=854,SHORT=480,RATE=800000,FPS=25,SMALL=1500000,KEEP=200,nap=ms=>new Promise(r=>setTimeout(r,ms)),HID=new Error('hidden');
 const mem=new Map(),bad=new Set(),seen=new Set(),queue=[];let pumping=false,now=null,dbp=null;
 const db=()=>dbp||(dbp=new Promise((ok,no)=>{let r=indexedDB.open('VPresenterLow',1);r.onupgradeneeded=()=>r.result.createObjectStore('loops',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbp=null;no(r.error)}}));
 const tx=(mode,f)=>db().then(d=>new Promise((ok,no)=>{let t=d.transaction('loops',mode),q=f(t.objectStore('loops'));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)}));
 const link=()=>typeof overlayStatus!=='undefined'&&overlayStatus&&overlayStatus.broadcast||null,on=()=>{let b=link();return!!(b&&b.on&&b.low)};
 const paint=()=>{try{window.vpBroadcast&&vpBroadcast.paint()}catch(e){}};

 /* {blob, low} what the link sends for a loop; {wait} while its copy is being made; null: no such loop */
 async function get(id,first=true){
  if(mem.has(id))return{blob:mem.get(id),low:true};
  if(!bad.has(id)){let r=null;try{r=await tx('readonly',s=>s.get(id))}catch(e){}if(r&&r.blob&&r.blob.size){mem.set(id,r.blob);return{blob:r.blob,low:true}}}
  let b=await loadVJMedia(id);if(!b)return null;if(bad.has(id)||b.size<=SMALL||first&&document.hidden)return{blob:b,low:false};
  if(now!==id){let i=queue.indexOf(id);if(i>=0&&first)queue.splice(i,1);if(i<0||first)first?queue.unshift(id):queue.push(id)}
  pump();return{wait:true}}
 async function pump(){if(pumping)return;pumping=true;
  try{while(queue.length){if(!on()){queue.length=0;seen.clear();break}if(document.hidden){await nap(1500);continue}
   let id=now=queue.shift(),again=false;paint();
   try{let src=await loadVJMedia(id),b=src&&await make(src);if(b){mem.set(id,b);tx('readwrite',s=>s.put({id,blob:b,t:Date.now()})).then(prune).catch(()=>{})}else if(src)bad.add(id)}
   catch(e){if(e===HID)again=true;else{bad.add(id);console.warn('Low bandwidth: this loop goes out as it is.',e)}}
   now=null;if(again)queue.unshift(id);paint();await nap(300)}}finally{pumping=false;now=null;paint()}}
 async function prune(){let ks=await tx('readonly',s=>s.count());if(ks<=KEEP)return;let all=await tx('readonly',s=>s.getAll());all.sort((a,b)=>a.t-b.t);let old=all.slice(0,all.length-KEEP);await tx('readwrite',s=>{old.forEach(x=>s.delete(x.id))})}

 async function make(src){
  if(typeof VideoEncoder==='undefined')return null;
  let vpc=await VPCLoop.is(src),v=document.createElement('video'),url='',player=null,enc=null,fail=null,out=[],D=0;v.muted=true;v.playsInline=true;
  try{
   let ready=new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error('cannot play it'));setTimeout(()=>no(new Error('no picture')),15000)});
   if(vpc){let m=await VPCLoop.open(src);D=m.n/m.fps;player=await VPCLoop.play(src);v.srcObject=player.stream;v.play().catch(()=>{})}
   else{v.preload='auto';url=URL.createObjectURL(src);v.src=url}
   await ready;let sw=v.videoWidth,sh=v.videoHeight;if(!vpc)D=v.duration;if(!(D>0&&D<3600&&sw>0&&sh>0))throw new Error('no length');
   let k=Math.min(1,LONG/Math.max(sw,sh),SHORT/Math.min(sw,sh)),w=Math.max(16,Math.round(sw*k/2)*2),h=Math.max(16,Math.round(sh*k/2)*2),cfg=null;
   for(const codec of['vp09.00.30.08','vp8']){let c={codec,width:w,height:h,bitrate:RATE,framerate:FPS};try{if((await VideoEncoder.isConfigSupported(c)).supported){cfg=c;break}}catch(e){}}
   if(!cfg)return null;
   enc=new VideoEncoder({output:c=>{let d=new Uint8Array(c.byteLength);c.copyTo(d);out.push({t:Math.round(c.timestamp/1000),k:c.type==='key',d})},error:e=>{fail=e}});enc.configure(cfg);
   let cv=document.createElement('canvas');cv.width=w;cv.height=h;let x=cv.getContext('2d',{alpha:false}),t0=performance.now(),last=-1,n=0;
   if(!vpc)await v.play();
   for(;;){if(document.hidden)throw HID;if(!on())throw HID;if(fail)throw fail;
    let run=(performance.now()-t0)/1000,t=vpc?run:v.currentTime;if(t>=D-.004||!vpc&&v.ended)break;if(run>D*2+20)throw new Error('too slow');
    if((last<0||t-last>=1/FPS-.006)&&enc.encodeQueueSize<6){x.drawImage(v,0,0,w,h);let fr=new VideoFrame(cv,{timestamp:n?Math.round(t*1e6):0});enc.encode(fr,{keyFrame:n%(FPS*4)===0});fr.close();last=t;n++}
    await nap(8)}
   await enc.flush();if(fail)throw fail;if(!out.length||n<Math.min(5,D*5))throw new Error('too few frames');
   let blob=new Blob([vpWebm(out,w,h,D*1000,cfg.codec!=='vp8')],{type:'video/webm'});return blob.size<src.size*.9?blob:null}
  finally{try{if(enc&&enc.state!=='closed')enc.close()}catch(e){}try{player&&player.stop()}catch(e){}v.onerror=null;v.pause();v.srcObject=null;v.removeAttribute('src');if(url)URL.revokeObjectURL(url)}}

 /* the open song's loops ahead of time, the live one first */
 function ahead(){if(!on()||queue.length||now||document.hidden||!vpBooted)return;let L=S.vjLoops||[],l=[L[S.liveLoop-1],...L].find(l=>l&&l.id&&!seen.has(l.id));if(l){seen.add(l.id);get(l.id,false).catch(()=>{})}}
 setInterval(ahead,1500);
 /* a loop stored again or deleted: its copy goes */
 const forget=id=>{mem.delete(id);bad.delete(id);seen.delete(id);tx('readwrite',s=>s.delete(id)).catch(()=>{})};
 for(const name of['storeVJMedia','deleteVJMedia']){let o=window[name];if(typeof o==='function')window[name]=function(id){let r=o.apply(this,arguments);forget(id);return r}}
 window.vpLow={get,left:()=>queue.length+(now?1:0)+(on()?(S.vjLoops||[]).filter(l=>l&&!seen.has(l.id)&&l.id!==now&&!queue.includes(l.id)).length:0)}})();

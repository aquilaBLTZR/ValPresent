/* ===== .vpc playback off the main thread =====
   The control window and Project Output share one renderer main thread, so the 1.3.16 .vpc player (a requestAnimationFrame
   loop that read, inflated and drew each frame on that thread) stuttered whenever the operator's window was busy, e.g. on
   every lyric change. Here a worker does all of it: reads and inflates frames ahead, draws each DXT1 frame with WebGL on an
   OffscreenCanvas and writes it as a VideoFrame into a MediaStreamTrackGenerator, whose track the <video> plays.
   Nothing runs on the main thread while a loop plays. Same interface as before ({stream, w, h, fps, stop()}); without
   worker / OffscreenCanvas WebGL / S3TC / track generator support it falls back to the old player. */
(function(){
 if(typeof VPCLoop!=='object'||!VPCLoop||typeof Worker!=='function'||typeof MediaStreamTrackGenerator!=='function'||typeof OffscreenCanvas!=='function'||typeof VideoFrame!=='function')return;
 const SRC=`'use strict';
let run=false,held=false,rest=false,paced=false,once=false,rb=null,rl=0,rw=[],ra=null,v=null,writer=null,gl=null,ext=null,cv=null,cache=new Map(),pend=new Set(),shown=-1,t0=0,ts=0,timer=0;
/* n: the unpacked size. Straight in and out: a Blob and a Response for every frame cost most of a processor core with three loops */
async function inflate(u8,n){let ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter(),r=ds.readable.getReader(),out=new Uint8Array(n),o=0;w.write(u8).catch(()=>{});w.close().catch(()=>{});for(;;){let x=await r.read();if(x.done)return out.subarray(0,o);out.set(x.value,o);o+=x.value.length}}
/* web outputs: the file comes down while it plays (rb fills up to rl); a frame waits until its bytes are in */
function rget(a,b){return rl>=b?Promise.resolve(rb.subarray(a,b)):new Promise((ok,no)=>rw.push({e:b,ok:()=>ok(rb.subarray(a,b)),no}))}
async function rfetch(url){for(let tries=0;run&&rl<rb.length&&tries<6;tries++){ra=new AbortController();
 try{let r=await fetch(url,{cache:'no-store',signal:ra.signal,headers:rl?{Range:'bytes='+rl+'-'}:{}});if(!r.ok||!r.body)throw new Error('HTTP '+r.status);
  if(rl&&r.status!==206)rl=0;let rd=r.body.getReader();
  for(;;){let x=await rd.read();if(x.done)break;let c=x.value;if(rl+c.length>rb.length)c=c.subarray(0,rb.length-rl);rb.set(c,rl);rl+=c.length;if(rw.length)rw=rw.filter(w=>rl>=w.e?(w.ok(),false):true)}}
 catch(e){if(!run)return}if(rl<rb.length)await new Promise(r=>setTimeout(r,400*(tries+1)))}
 if(rl<rb.length){rw.forEach(w=>w.no(new Error('download failed')));rw=[]}}
async function frame(i){let b=v.url?await rget(v.off[i],v.off[i]+v.len[i]):new Uint8Array(await v.blob.slice(v.off[i],v.off[i]+v.len[i]).arrayBuffer());b=v.z?await inflate(b,v.w*v.h/2):b;if(b.length!==v.w*v.h/2)throw new Error('Corrupt .vpc frame.');return b}
function want(i){if(cache.has(i)||pend.has(i))return;pend.add(i);frame(i).then(d=>{pend.delete(i);if(run)cache.set(i,d)},()=>pend.delete(i))}
function setup(){cv=new OffscreenCanvas(v.w,v.h);gl=cv.getContext('webgl',{antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false});ext=gl&&gl.getExtension('WEBGL_compressed_texture_s3tc');if(!gl||!ext)return false;
 const sh=(t,s)=>{let o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},p=gl.createProgram();
 gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
 gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}'));
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 let a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(q=>gl.texParameteri(gl.TEXTURE_2D,q[0],q[1]));gl.viewport(0,0,v.w,v.h);return true}
function emit(d){gl.compressedTexImage2D(gl.TEXTURE_2D,0,ext.COMPRESSED_RGB_S3TC_DXT1_EXT,v.w,v.h,0,d);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 let f=new VideoFrame(cv,{timestamp:ts});ts+=Math.round(1e6/v.fps);
 /* up to two frames wait while the track is busy (they were dropped: effects made loops skip) */
 if(writer.desiredSize===null||writer.desiredSize>-2)writer.write(f).catch(()=>stop());else f.close()}
function tick(){if(!run||held||rest)return;let now=performance.now(),pos=(now-t0)*v.fps/1000,end=once&&pos>=v.n-1,idx=end?v.n-1:Math.floor(pos)%v.n;
 for(let k=0;k<8;k++)want((idx+k)%v.n);for(const k of cache.keys())if(((k-idx+v.n)%v.n)>16)cache.delete(k);
 if(idx!==shown&&cache.has(idx)){emit(cache.get(idx));shown=idx}
 if(end&&shown===idx){timer=paced?0:setTimeout(()=>{if(once&&run&&!held&&cache.has(idx)){shown=-1;tick()}},500);return} /* Pro: played once: its last frame, now and then, for a video that opens later */
 if(paced)return;let next=t0+(Math.floor(pos)+1)*1000/v.fps;timer=setTimeout(tick,Math.max(1,next-performance.now()+.5))}
function stop(){run=false;clearTimeout(timer);cache.clear();try{ra&&ra.abort()}catch(e){}rw.forEach(w=>w.no(new Error('stopped')));rw=[];
 if(v&&v.url&&rb&&rl===rb.length){let b=rb.buffer;rb=null;postMessage({keep:b},[b])} /* a whole download goes back to the page, so the loop starts at once next time */
 try{writer&&writer.close().catch(()=>{})}catch(e){}}
onmessage=async e=>{let m=e.data||{};if(m.stop){stop();return}
 /* 2.0.15: a loop kept ready waits on its first frame (hold) until it is played (go) */
 if(m.where){postMessage({at:shown});return}
 /* the standing picture once more: one written before the video was there is lost */
 if(m.again){if(run&&(held||rest))frame(Math.max(0,shown)).then(d=>{if(run&&(held||rest))emit(d)},()=>{});return}
 /* from this picture on (a copy that takes over from another one) */
  /* Pro 1.5, a paused input: stands on its picture (seek chooses it) until it goes on from there */
 if('rest'in m){if(m.rest===rest)return;rest=m.rest;clearTimeout(timer);if(!rest&&run&&!held){t0=performance.now()-Math.max(0,shown)*1000/v.fps;tick()}return}
 if(m.seek!=null&&rest){let i=Math.max(0,Math.min(v.n-1,m.seek|0));held=false;frame(i).then(d=>{if(run&&rest){emit(d);shown=i}},()=>{});return}
 if(m.seek!=null){if(run&&!held){let i=Math.max(0,Math.min(v.n-1,m.seek|0));clearTimeout(timer);shown=i-1;t0=performance.now()-i*1000/v.fps;tick()}return}
 if(m.go){if(run&&held){held=false;shown=0;t0=performance.now();tick()}return}
 if(m.hold){rest=false;if(run&&!held){held=true;clearTimeout(timer);for(let k=0;k<8;k++)want(k%v.n);frame(0).then(d=>{if(run&&held){emit(d);shown=0}},()=>{})}return}
if(m.tick){if(run)tick();return}
 if('once'in m){once=m.once;if(run&&!held){let i=Math.max(0,shown);clearTimeout(timer);t0=performance.now()-(!once&&i>=v.n-1?0:i)*1000/v.fps;tick()}return}
 try{v=m.v;paced=!!m.paced;held=!!m.held;writer=m.writable.getWriter();if(!setup()){postMessage({ok:false,why:'webgl'});return}
  run=true;if(v.url){if(m.buf){rb=new Uint8Array(m.buf);rl=rb.length}else{rb=new Uint8Array(v.size);rl=0;rfetch(v.url)}}let d0=await frame(0);emit(d0);shown=0;cache.set(0,d0);t0=performance.now();postMessage({ok:true});if(held)for(let k=1;k<8;k++)want(k%v.n);else tick()}
 catch(err){postMessage({ok:false,why:String(err&&err.message||err)})}};`;
 let url=null;try{url=URL.createObjectURL(new Blob([SRC],{type:'text/javascript'}))}catch(e){return}
 const oldPlay=VPCLoop.play,open=VPCLoop.open;
 /* Web Project Output / VJ Loop Output (a browser source in vMix or OBS): a .vpc is not downloaded whole before it plays.
    loadVJMedia gives the header only (an object that answers slice() like a Blob); the worker downloads the frames
    itself and starts as soon as the first is in. Whole downloads come back when a loop stops and are kept (up to
    768 MB, least recently used out first), so switching back to a loop is instant. */
 const web=typeof isWebOutput!=='undefined'&&!!isWebOutput,keep=new Map(),KEEP_MAX=768*1048576;let kept=0;
 const keepPut=(u,b)=>{if(keep.has(u)||!b||!b.byteLength)return;keep.set(u,b);kept+=b.byteLength;for(const [k,x] of keep){if(kept<=KEEP_MAX)break;if(k===u)continue;keep.delete(k);kept-=x.byteLength}};
 const keepTake=u=>{let b=keep.get(u);if(b){keep.delete(u);kept-=b.byteLength}return b||null};
 function remote(url,size,head){return{__vpRemote:true,url,size,type:'application/x-vpc',slice(a=0,b=size){a=Math.max(0,a);b=Math.min(size,b);
  const get=async()=>{if(b<=head.length)return head.slice(a,b).buffer;let k=keep.get(url);if(k)return k.slice(a,b);let r=await fetch(url,{cache:'no-store',headers:{Range:'bytes='+a+'-'+(b-1)}});return r.arrayBuffer()};
  return{size:Math.max(0,b-a),arrayBuffer:get,text:async()=>new TextDecoder().decode(await get())}}}}
 if(web&&typeof loadVJMedia==='function'){const whole=loadVJMedia,small=new Map();/* 2.0.20 Low bandwidth: the small copies already here (one plays again without a download) */
  window.loadVJMedia=async function(id){const url=new URL((typeof vpBcBase!=='undefined'?vpBcBase:'')+'/media/'+encodeURIComponent(id),location.href).href;let k=keep.get(url),size=0,head;
   if(k){size=k.byteLength;head=new Uint8Array(k.slice(0,Math.min(65536,size)))}
   else{const ask=()=>fetch(url,{cache:'no-store',headers:{Range:'bytes=0-65535'}});let r=await ask();for(let n=0;r.status===503&&n<400;n++){await new Promise(ok=>setTimeout(ok,1500));r=await ask()}/* its copy is still being made */
    if(!r.ok)return null;let ab=await r.arrayBuffer();
    if(r.headers.get('X-VP-Low')&&r.status===206){let z=+String(r.headers.get('Content-Range')||'').split('/')[1]||0,b=small.get(id);if(b&&b.size===z)return b;b=z<=ab.byteLength?new Blob([ab],{type:'video/webm'}):await whole(id);if(b){small.delete(id);small.set(id,b);if(small.size>40)small.delete(small.keys().next().value)}return b}
    if(r.status!==206)return new Blob([ab],{type:r.headers.get('Content-Type')||''});
    size=+String(r.headers.get('Content-Range')||'').split('/')[1]||0;head=new Uint8Array(ab)}
   if(!(size&&head.length>=4&&head[0]===86&&head[1]===80&&head[2]===67&&head[3]===49))return whole(id); /* not .vpc: the whole file, as before */
   return remote(url,size,head)}}
 /* counters for the break tests: loops streamed (remote), started from a kept download (kept), paced by the page (paced) */
 VPCLoop.stats={remote:0,kept:0,paced:0,keep:()=>({n:keep.size,mb:Math.round(kept/1048576)})};
 VPCLoop.play=async function(blob,opt){let v=await open(blob),gen=null,wk=null,paced=typeof isWebOutput!=='undefined'&&!!isWebOutput;
  try{gen=new MediaStreamTrackGenerator({kind:'video'});wk=new Worker(url);
   let res=await new Promise(ok=>{let t=setTimeout(()=>ok({ok:false,why:'timeout'}),8000);wk.onmessage=e=>{clearTimeout(t);ok(e.data||{})};wk.onerror=e=>{clearTimeout(t);ok({ok:false,why:e.message||'worker error'})};
    let far=blob&&blob.__vpRemote,buf=far?keepTake(blob.url):null,meta={w:v.w,h:v.h,fps:v.fps,n:v.n,z:v.z,off:v.off,len:v.len};
    if(far)Object.assign(meta,{url:blob.url,size:blob.size});else meta.blob=blob;if(far)VPCLoop.stats[buf?'kept':'remote']++;if(paced)VPCLoop.stats.paced++;
    wk.postMessage({v:meta,writable:gen.writable,paced,buf,held:!!(opt&&opt.hold)},buf?[gen.writable,buf]:[gen.writable])});
   if(res.ok&&blob&&blob.__vpRemote){let u=blob.url;wk.onmessage=e=>{if(e.data&&e.data.keep)keepPut(u,e.data.keep)}}
   if(!res.ok)throw new Error(res.why||'worker failed');
   let stopped=false,raf=0;if(paced){const step=()=>{if(stopped)return;try{wk.postMessage({tick:1})}catch(e){}raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)}
   return{stream:new MediaStream([gen]),w:v.w,h:v.h,fps:v.fps,n:v.n,worker:true,paced,go(){if(!stopped)wk.postMessage({go:1})},hold(){if(!stopped)wk.postMessage({hold:1})},rest(on){if(!stopped)wk.postMessage({rest:!!on})},again(){if(!stopped)wk.postMessage({again:1})},loop(on){if(!stopped)wk.postMessage({once:!on})},where(){return new Promise(ok=>{let f=e=>{if(e.data&&e.data.at!=null){wk.removeEventListener('message',f);ok(e.data.at)}};wk.addEventListener('message',f);wk.postMessage({where:1});setTimeout(()=>ok(0),300)})},seek(i){if(!stopped)wk.postMessage({seek:i})},stop(){if(stopped)return;stopped=true;cancelAnimationFrame(raf);try{wk.postMessage({stop:true})}catch(e){}setTimeout(()=>{try{wk.terminate()}catch(e){}},100);try{gen.stop()}catch(e){}}}}
  catch(err){try{wk&&wk.terminate()}catch(e){}try{gen&&gen.stop()}catch(e){}VPCLoop.workerError=String(err&&err.message||err);return oldPlay.apply(this,arguments)}};
})();

/* ===== Operator's preview =====
   While Project Output is open, the stage in this window shows a live, smaller copy of that window instead of the lyric
   text and the loop / layer thumbnails, so the operator sees exactly what the screen shows. The desktop app captures the
   output page itself (Electron tab capture through vpDesktop.outputPreview: no title bar, keeps going while the window is
   covered), at 60 fps (2.0.7; 30 made 60 fps loops look choppy on the stage) and at most 1280x720, the stage's size or the output page's size, whichever is smallest. Without the
   desktop app, or if the capture fails, the old view stays. While the preview covers the stage, the hidden stage lyric is
   not drawn (content-visibility, its timing still drives the transitions) and the hidden thumbnail monitor is not rebuilt.
   The picture is cropped to the output's 16:9 screen (no black bars from the window's shape or the capture's letterbox);
   Project Output reports its size to it through window.opener whenever it changes. */
/* Project Output side: its own fullscreen requests (double-click) become the window's real fullscreen, like F11. While the
   preview captures the window, Chromium would show HTML fullscreen "within the tab": drawn at the capture's small size and
   stretched over the screen. Esc leaves that fullscreen, as it leaves HTML fullscreen. */
(function(){
 if(typeof isOutputWindow==='undefined'||!isOutputWindow||(typeof isVJOutput!=='undefined'&&isVJOutput))return;/* (VJ Loop Output is not captured: its own HTML full screen is fine) */
 const desk=()=>{try{let o=window.opener;return o&&!o.closed&&o.vpDesktop&&o.vpDesktop.outputFullscreen?o.vpDesktop:null}catch(e){return null}};
 const rf=Element.prototype.requestFullscreen;
 Element.prototype.requestFullscreen=function(){let d=desk();if(d)return Promise.resolve(d.outputFullscreen(true)).then(()=>undefined,()=>undefined);return rf.apply(this,arguments)};
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement){let d=desk();if(d)d.outputFullscreen(false)}},true);
 const geo=()=>{try{let P=window.opener&&window.opener.vpProxy;if(!P||!P.geom)return;let s=document.getElementById('outputScreen'),b=s&&s.getBoundingClientRect();P.geom({w:innerWidth,h:innerHeight,s:b&&b.width?[b.left,b.top,b.width,b.height]:null})}catch(e){}};
 window.vpOutGeom=geo;addEventListener('resize',geo);addEventListener('load',geo);setTimeout(geo,400);setTimeout(geo,2000);
 let sc=document.getElementById('outputScreen');if(sc&&typeof ResizeObserver==='function')new ResizeObserver(geo).observe(sc)})();
(function(){
 if(!VP141.ui)return;const D=window.vpDesktop,scr=$('#outputScreen');if(!D?.outputPreview?.source||!scr||!navigator.mediaDevices?.getUserMedia)return;
 let v=document.createElement('video');v.id='vpProxy';v.muted=true;v.autoplay=true;v.playsInline=true;v.disablePictureInPicture=true;v.setAttribute('aria-hidden','true');
 scr.append(v);
 const P={stream:null,want:false,busy:false,tries:0,timer:0,video:v};window.vpProxy=P;
 /* crop: the capture holds the output page (letterboxed into the capture size); show only its 16:9 screen */
 P.geo=null;P.geom=g=>{if(g&&g.w>0&&g.h>0){P.geo=g;crop()}};
 function crop(){/* stretch (Output Settings / Screen Output): the output fills its window across and down separately; drawn into the stage's box of the canvas shape, the picture has its true shape again */v.style.objectFit=S.outStretch===true&&typeof curRes==='function'&&curRes()?'fill':'';let vw=v.videoWidth,vh=v.videoHeight,g=P.geo||(P.src&&P.src.width>0?{w:P.src.width,h:P.src.height,s:null}:null);if(!vw||!vh||!g){v.style.objectViewBox='';return}
  let s=g.s||(()=>{let sw=Math.min(g.w,g.h*16/9),sh=Math.min(g.h,g.w*9/16);return[(g.w-sw)/2,(g.h-sh)/2,sw,sh]})(),k=Math.min(vw/g.w,vh/g.h),L=(vw-g.w*k)/2+s[0]*k,T=(vh-g.h*k)/2+s[1]*k,W=s[2]*k,H=s[3]*k,f=n=>Math.max(0,n).toFixed(2)+'px';
  v.style.objectViewBox='inset('+f(T)+' '+f(vw-L-W)+' '+f(vh-T-H)+' '+f(L)+')';P.crop=[L,T,W,H].map(n=>Math.round(n));window.vpGhostFit?.()}
 v.addEventListener('resize',crop);v.addEventListener('loadedmetadata',crop);P.cropNow=crop;
 const off=()=>document.body.classList.remove('vp-proxy-on');
 const stop=()=>{clearTimeout(P.timer);P.geo=null;let s=P.stream;P.stream=null;if(s)s.getTracks().forEach(t=>t.stop());v.srcObject=null;unhold();off()};
 /* capture size: 16:9, no larger than 1280x720, the output page, or 1.25x the stage screen in device pixels (min 640 wide) */
 const size=src=>{let dpr=devicePixelRatio||1,w=near()?1920:Math.min(1280,Math.max(640,Math.round(scr.clientWidth*dpr*1.25)));if(src&&src.width>0&&src.height>0)w=Math.min(w,src.width,Math.round(src.height*16/9));w=Math.max(160,w-w%16);return[w,Math.round(w*9/16)]};
 /* Pro: zoomed in, the monitor needs the output's full detail. The size of a capture cannot be changed while it runs (a second one of the same
    window gets the first one's size), so it is started again, once when zoomed in and once some time after the whole picture is back;
    a still of the last frame covers the half second in between */
 const near=()=>(window.vpMon?.scale()||1)>1.1;let hold=null,sharpT=0;const unhold=()=>{if(hold){hold.remove();hold=null}};
 P.sharp=()=>{clearTimeout(sharpT);if(!P.stream||near()===!!P.near)return;sharpT=setTimeout(async()=>{if(!P.stream||P.busy||near()===!!P.near)return;
   /* the output window may have another size now */let src=await D.outputPreview.source().catch(()=>null);if(!P.stream||!src||typeof src!=='object')return;P.src=src;let [w]=size(src);if(Math.abs(w-P.size[0])<P.size[0]*.15){P.near=near();return}
   unhold();try{let c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);c.id='vpProxyHold';c.style.objectViewBox=v.style.objectViewBox;c.style.objectFit=v.style.objectFit;v.after(c);hold=c}catch(e){}
   let s=P.stream;P.stream=null;s.getTracks().forEach(t=>t.stop());await start();if(!P.stream){unhold();off();return}
   let done=()=>{crop();unhold()};if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(done);setTimeout(unhold,1500)},near()?350:4000)};
 const retry=()=>{clearTimeout(P.timer);if(P.want&&P.tries<30)P.timer=setTimeout(start,P.tries++<3?500:3000)};
 async function start(){if(P.busy||P.stream||!P.want)return;P.busy=true;try{
   let src=await D.outputPreview.source();if(!P.want)return;let id=typeof src==='string'?src:src&&src.id;if(!id)throw new Error('Project Output is not open');
   let [w,h]=size(src);P.size=[w,h];P.near=near();P.src=typeof src==='object'?src:null;
   let s=await navigator.mediaDevices.getUserMedia({audio:false,video:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:id,maxWidth:w,maxHeight:h,maxFrameRate:60}}});
   if(!P.want){s.getTracks().forEach(t=>t.stop());return}
   P.stream=s;P.tries=0;s.getVideoTracks()[0]?.addEventListener('ended',()=>{if(P.stream!==s)return;P.stream=null;v.srcObject=null;off();retry()});
   v.srcObject=s;await v.play().catch(()=>{});if(P.stream===s){document.body.classList.add('vp-proxy-on');crop()}}
  catch(e){P.error=String(e&&e.message||e);retry()}finally{P.busy=false;P.sharp()/* zoomed while it was starting */}}
 /* follows the main script's outputConnected (it toggles body.output-connected) */
 /* same stage as with Project Output closed: its padding, frame colours and screen size are read while the output is
    closed and kept while the preview is on (the open-output layout and the main script's sizing are overridden in CSS) */
 const stg=scr.parentElement,B=document.body;
 function look(){if(B.classList.contains('output-connected')||!stg)return;let a=getComputedStyle(stg),c=getComputedStyle(scr);stg.style.setProperty('--vpp-pad',a.paddingTop);stg.style.setProperty('--vpp-padx',a.paddingLeft);scr.style.setProperty('--vpp-bc',c.borderTopColor);scr.style.setProperty('--vpp-bg',c.backgroundColor)}
 function fit(){if(!B.classList.contains('vp-proxy-on')||!stg)return;let a=getComputedStyle(stg),aw=stg.clientWidth-parseFloat(a.paddingLeft)-parseFloat(a.paddingRight),ah=stg.clientHeight-parseFloat(a.paddingTop)-parseFloat(a.paddingBottom);if(!(aw>0&&ah>0))return;/* the closed-output rules: a fixed resolution fits its shape (fit-w / fit-h); "auto" is full height, 16:9 wide at most */
  let r=typeof curRes==='function'?curRes():null,w,h;if(r&&r.w>0&&r.h>0){let k=Math.min(aw/r.w,ah/r.h);w=r.w*k;h=r.h*k}else{let k=Math.min(aw/16,ah/9);w=16*k;h=9*k}/* Pro: 16:9 in a narrow stage too (it took the whole height and stretched) */
  scr.style.setProperty('--vpp-w',w.toFixed(3)+'px');scr.style.setProperty('--vpp-h',h.toFixed(3)+'px')}
 /* 2.0.17: another output size while the output is open changes the stage's shape at once (it kept the old one, and Stretch to Fill squashed the picture into it) */
 let aos=window.applyOutputSettings;if(typeof aos==='function')window.applyOutputSettings=function(){let r=aos.apply(this,arguments);fit();crop();return r};
 P.fit=fit;look();if(stg&&window.ResizeObserver)new ResizeObserver(()=>{look();fit()}).observe(stg);addEventListener('resize',fit);
 new MutationObserver(()=>{look();fit()}).observe(B,{attributes:true,attributeFilter:['class']});
 function sync(){let on=!!outputConnected;if(on===P.want)return;P.want=on;P.tries=0;if(on)start();else stop()}
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});sync();
 /* the thumbnail monitor is hidden under the preview: rebuild it only when it shows again */
 let rvm=window.renderVJStillMonitor;if(typeof rvm==='function'){window.renderVJStillMonitor=function(){if(document.body.classList.contains('vp-proxy-on')){P.monitorStale=true;return}return rvm.apply(this,arguments)};
  new MutationObserver(()=>{if(P.monitorStale&&!document.body.classList.contains('vp-proxy-on')){P.monitorStale=false;try{renderVJStillMonitor()}catch(e){}}}).observe(document.body,{attributes:true,attributeFilter:['class']})}
 P.start=start;P.stop=stop})();

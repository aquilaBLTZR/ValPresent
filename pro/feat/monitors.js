/* ===== vPresenter Pro 1.0.4: the two monitors, Preview and Output, zoomed as OBS's preview is =====
   Only this window's view changes: nothing here reaches an output. z = 1 is the whole picture fitted in its monitor; x / y move
   the picture's middle away from the monitor's, in parts of the fitted picture (so they hold when the panels are resized).
   Preview's picture is really laid out larger (its handles keep their size); Output's is a transform on #outputScreen, whose
   layout, and with it everything measured from it, stays as it is.
   Wheel: zoom at the pointer. Middle button and drag: move the picture (Output: any drag; Space and drag too, when Space is no
   command's key: it sends Preview to Output unless changed). Ctrl + = / - / 0. ===== */
/* Preview's own page (pro.css: the lyric's size there) */if(PRO_PV)document.documentElement.classList.add('pro-pv');
(function(){if(!VP141.ui)return;const pv=$('#proPv'),st=$('.stage'),scr=$('#outputScreen');if(!pv||!st||!scr)return;
 const BAR=24,PAD=6,MIN=.2,root=document.documentElement.style,box=pv.querySelector('.pro-scr'),frm=box.querySelector('iframe'),
  mk=(id,el)=>({id,el,z:1,x:0,y:0}),PV=mk('pv',pv),OUT=mk('out',st),ALL=[PV,OUT];
 let W=0,H=0,hover=null,space=false,drag=null;
 const cnv=()=>curRes()||{w:1920,h:1080},pct=(m,z=m.z)=>W*z*(devicePixelRatio||1)/cnv().w,max=()=>Math.max(12,4/Math.max(.001,pct(PV,1)));
 const view=m=>({w:m.el.clientWidth,h:m.el.clientHeight-BAR});
 /* the picture's middle on the screen while it is not moved */
 const mid=m=>{let r=m.el.getBoundingClientRect(),v=view(m);return[r.left+m.el.clientLeft+v.w/2,r.top+m.el.clientTop+BAR+v.h/2]};
 function put(m,v=view(m)){let lim=(s,p)=>m.z<=1?0:(Math.max(0,(p*m.z-s)/2)+s*.25)/p;m.z=Math.max(MIN,Math.min(max(),m.z));
  let a=lim(v.w,W),b=lim(v.h,H);m.x=Math.max(-a,Math.min(a,m.x));m.y=Math.max(-b,Math.min(b,m.y));let on=m.z!==1,tr=on?'translate('+(m.x*W).toFixed(2)+'px,'+(m.y*H).toFixed(2)+'px)':'';
  if(m===PV){let c=cnv(),vw=Math.min(1280,c.w);box.style.width=W*m.z+'px';box.style.height=H*m.z+'px';box.style.transform=tr;frm.style.width=vw+'px';frm.style.height=vw*c.h/c.w+'px';frm.style.transform='scale('+W*m.z/vw+')';proBoxPaint()}
  else{scr.style.transform=on?tr+' scale('+m.z+')':'';window.vpProxy?.sharp?.()}
  m.el.classList.toggle('mon-zoom',on);m.el.classList.toggle('mon-in',m.z>1);m.lab.textContent=Math.round(pct(m)*100)+'%';m.fit.classList.toggle('on',!on);m.fit.setAttribute('aria-pressed',String(!on))}
 /* both monitors have the same size, so one fitted size does for both */
 function fit(){/* measured before anything is written: each write meant a new layout of the whole window */let vs=ALL.map(view),v=vs[0],c=cnv(),k=Math.min((v.w-PAD*2)/c.w,(v.h-PAD*2)/c.h);if(!(k>0))return;W=c.w*k;H=c.h*k;root.setProperty('--pro-w',W+'px');root.setProperty('--pro-h',H+'px');root.setProperty('--pro-k',c.w/W);ALL.forEach((m,i)=>put(m,vs[i]))}
 function zoom(m,z,at){z=Math.max(MIN,Math.min(max(),z));if((m.z-1)*(z-1)<0||Math.abs(z-1)<.004)z=1;
  if(z<=1)m.x=m.y=0;else if(at){let c=mid(m),px=at[0]-c[0],py=at[1]-c[1];m.x=(px-(px-m.x*W)/m.z*z)/W;m.y=(py-(py-m.y*H)/m.z*z)/H}else{m.x*=z/m.z;m.y*=z/m.z}
  m.z=z;put(m)}
 const whole=m=>{m.z=1;m.x=m.y=0;put(m)},aim=()=>hover||PV,STEP=1.25;
 for(const m of ALL){let g=document.createElement('div'),name=m===PV?'Preview':'Output';g.className='pro-zoom';g.setAttribute('role','group');g.setAttribute('aria-label','Zoom '+name);
  g.innerHTML='<button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="pct" title="Size of the picture on this screen: click to choose one" aria-haspopup="menu"></button><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="fit" title="Show the whole picture (Ctrl+0)">FIT</button>';
  g.children[0].title='Zoom out (wheel, or Ctrl+-)';g.children[2].title='Zoom in (wheel, or Ctrl+=)';m.lab=g.children[1];m.fit=g.children[3];m.el.querySelector('.pro-head').append(g);
  g.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let a=b.dataset.z;b.blur();if(a==='in')zoom(m,m.z*STEP);else if(a==='out')zoom(m,m.z/STEP);else if(a==='fit')whole(m);
   else{let r=b.getBoundingClientRect(),now=Math.round(pct(m)*100);vpMenu(r.left,r.bottom+2,[{label:'Whole picture',hint:m.z===1?'\u2713':'',act:()=>whole(m)},{sep:true},...[25,50,75,100,150,200,400].map(p=>({label:p+'%',hint:now===p&&m.z!==1?'\u2713':'',act:()=>zoom(m,m.z*p/100/pct(m))}))])}});
  m.el.addEventListener('pointerenter',()=>{hover=m});m.el.addEventListener('pointerleave',()=>{if(hover===m)hover=null;hand()});
  m.el.addEventListener('wheel',e=>{if(e.target.closest('.pro-head'))return;e.preventDefault();let d=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);if(d)zoom(m,m.z*Math.exp(-Math.max(-240,Math.min(240,d))*(e.ctrlKey&&Math.abs(d)<40?.01:.0018)),[e.clientX,e.clientY])},{passive:false});
  /* first of all (capture): a drag that moves the picture never reaches the handles */
  m.el.addEventListener('pointerdown',e=>{if(e.target.closest('.pro-head'))return;if(e.button===1||e.button===0&&(space||m===OUT))grab(e)},true);
  m.el.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
  m.el.addEventListener('pointermove',e=>{if(!drag||drag.m!==m)return;m.x=drag.x+(e.clientX-drag.px)/W;m.y=drag.y+(e.clientY-drag.py)/H;put(m);e.stopPropagation()},true);
  for(const ev of['pointerup','pointercancel','lostpointercapture'])m.el.addEventListener(ev,()=>{if(drag&&drag.m===m){drag=null;hand()}},true)}
 function grab(e){let m=st.contains(e.target)?OUT:PV;e.preventDefault();e.stopPropagation();if(m.z<=1)return;drag={m,px:e.clientX,py:e.clientY,x:m.x,y:m.y};try{m.el.setPointerCapture(e.pointerId)}catch(x){}hand()}
 st.addEventListener('dblclick',e=>{if(!e.target.closest('.pro-head'))whole(OUT)});
 function hand(){for(const m of ALL){m.el.classList.toggle('mon-hand',space&&hover===m);m.el.classList.toggle('mon-drag',!!drag&&drag.m===m)}}
 /* Space only while the pointer is over a monitor, nothing is being typed and no command uses it */
 const typing=()=>document.activeElement?.closest?.('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable="true"]');
 addEventListener('keydown',e=>{if(e.code!=='Space'||e.ctrlKey||e.altKey||e.metaKey||!hover||typing()||document.querySelector('.modalbg.open,#vpMenu,.vp-confirm-bg')||vpkUsers('Space').length)return;e.preventDefault();e.stopImmediatePropagation();if(!space){space=true;hand()}},true);
 addEventListener('keyup',e=>{if(e.code==='Space'&&space){space=false;hand();e.preventDefault();e.stopImmediatePropagation()}},true);addEventListener('blur',()=>{space=false;hand()});
 const G='PREVIEW / OUTPUT';vpkAdd('mon.in',G,'Zoom in (the monitor under the pointer, else Preview)','any',['Ctrl+Equal','Ctrl+NumpadAdd'],()=>zoom(aim(),aim().z*STEP),true);
 vpkAdd('mon.out',G,'Zoom out','any',['Ctrl+Minus','Ctrl+NumpadSubtract'],()=>zoom(aim(),aim().z/STEP),true);vpkAdd('mon.fit',G,'Show the whole picture','any',['Ctrl+Digit0','Ctrl+Numpad0'],()=>whole(aim()));
 if(typeof vpkReindex==='function')try{vpkReindex()}catch(e){}
 /* what Output's monitor really shows of the picture (the phones' preview is cut out of this window while Project Output is closed) */
 function seen(){let a=scr.getBoundingClientRect();if(OUT.z<=1)return a;let r=st.getBoundingClientRect(),v=view(OUT),l=r.left+st.clientLeft,t=r.top+st.clientTop+BAR,x=Math.max(a.left,l),y=Math.max(a.top,t);return new DOMRect(x,y,Math.min(a.right,l+v.w)-x,Math.min(a.bottom,t+v.h)-y)}
 window.vpMon={fit,grab,zoom:(id,z,at)=>zoom(id==='out'?OUT:PV,z,at),whole:id=>whole(id==='out'?OUT:PV),seen,scale:()=>OUT.z,state:()=>ALL.map(m=>({id:m.id,z:m.z,x:m.x,y:m.y,pct:Math.round(pct(m)*100)}))};
 new ResizeObserver(fit).observe(pv);new ResizeObserver(fit).observe(st);addEventListener('resize',fit);fit()})();

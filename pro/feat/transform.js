/* ===== vPresenter Pro: transform on the Preview. Click a clip, the lyrics, or an input's layer; the numbers and the other settings are in the
   Clip Settings panel (clip.js). Alt+click takes what is under it. With no clip chosen (Clip Settings: ALL) all layers move as one. Handles as in Photoshop:
   a corner keeps the shape, Shift stretches freely, Alt works from the centre, Ctrl+corner distorts, Ctrl+Shift+Alt+corner = perspective,
   outside a corner turns it (Shift: 15 degrees). As in OBS: Ctrl while moving = no snapping, Ctrl+F fit, Ctrl+S stretch, Ctrl+D centre,
   Ctrl+R reset, Ctrl+E numbers. Ctrl+Alt+side handle crops. Arrows nudge (Shift: 10 px). Enter = to Output, Esc = cancel / let go. ===== */
var proBoxPaint=()=>{};
(function(){if(!VP141.ui)return;const B=$('#proBox'),T={sel:null,drag:null,undo:[]},frm=()=>B.previousElementSibling,R=()=>curRes()||{w:1920,h:1080},FULL={x:0,y:0,w:1,h:1,r:0};
 /* what the Preview shows on a layer, when it is a clip of the open deck */
 const clipAt=li=>{let C=S.comp,L=C.layers[li],n=L&&proS().next.get(L.id),c=n?(n.deck===C.deck?n.col:null):L&&L.liveCol,id=L&&c!=null&&L.cells[c];return id&&(n?n.id===id:L.liveId===id)?{li,c,L,id}:null};
 const inp=()=>window.vpInp?.target()||null,cp=o=>o?JSON.parse(JSON.stringify(o)):null,li=k=>+k.slice(5);
 const cs=k=>{let a=clipAt(li(k));return a&&vplCsOf(a.L,a.c,'set')},there=k=>k==='frame'||k==='lyric'||(k==='input'?!!inp():!!clipAt(li(k)));
 const raw=k=>k==='frame'?cp(S.frame.tf):k==='input'?cp(inp()?.tf()):cp(cs(k)?.tf);
 const get=k=>{if(k==='frame')return cp(S.frame.tf)||{...FULL};if(k==='input')return inp().get();let a=clipAt(li(k));return csPlace(vplCsOf(a.L,a.c,'set'),vpClip.dim(a.id),vplIsFeed(a.id))};
 let sv=0;function put(k,t){if(k==='frame'){S.frame.tf=t;if(S.proLive){S.frame.out=cp(t);vplOutput()}clearTimeout(sv);sv=setTimeout(save,500);vpClip.soon()}else if(k==='input')inp()?.put(t);else{let a=clipAt(li(k));if(!a)return;vpClip.edit(a.li,a.c,o=>{if(t)o.tf=t;else delete o.tf});vpClip.soon()}proPv();paint()}
 function lyrRect(){try{let d=frm().contentDocument;if(d.querySelector('#vpPres')?.style.opacity==='0')return null;let f=d.querySelector('#outputText .lyric-split')||d.querySelector('#outputText .lyric-face'),s=d.querySelector('#outputScreen').getBoundingClientRect(),r=null;let rg=d.createRange();rg.selectNodeContents(f);r=rg.getBoundingClientRect();if(!r.width||!f.textContent.trim())return null;return{x:(r.left-s.left)/s.width,y:(r.top-s.top)/s.height,w:r.width/s.width,h:r.height/s.height,r:0}}catch(e){return null}}
 /* points in canvas pixels */
 const rot=(p,c,a)=>{a=a*Math.PI/180;let x=p[0]-c[0],y=p[1]-c[1];return[c[0]+x*Math.cos(a)-y*Math.sin(a),c[1]+x*Math.sin(a)+y*Math.cos(a)]};
 function pts(t){let r=R(),x=t.x*r.w,y=t.y*r.h,w=t.w*r.w,h=t.h*r.h,c=[x+w/2,y+h/2],q=t.q||[0,0,0,0,0,0,0,0],f=p=>rot([t.fx?2*c[0]-p[0]:p[0],t.fy?2*c[1]-p[1]:p[1]],c,t.r||0);let k=[[0,0],[1,0],[1,1],[0,1]].map(([a,b],i)=>f([x+(a+q[i*2])*w,y+(b+q[i*2+1])*h]));return{k,c}}
 const inside=(p,k)=>{let s=0;for(let i=0;i<4;i++){let a=k[i],b=k[(i+1)%4],z=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(z){if(s&&Math.sign(z)!==s)return false;s=Math.sign(z)}}return true};
 const pos=e=>{let b=B.getBoundingClientRect(),r=R();return[(e.clientX-b.left)/b.width*r.w,(e.clientY-b.top)/b.height*r.h]};
 /* the clip chosen in the layers is the one to move; ALL: every layer */
 let fxWas;function paint(){let fx=S.comp.fxSel||null;if(fx!==fxWas){fxWas=fx;if(!inp()&&!T.drag){if(!fx){if(T.sel?.startsWith('clip:'))T.sel=null}else{let i=S.comp.layers.findIndex(L=>L.id===fx.split('|')[0]),a=i>=0&&clipAt(i);if(a&&vplFxKey(a.L,a.c)===fx)T.sel='clip:'+i}}}let r=R(),t=T.sel&&(T.sel==='lyric'?lyrRect():there(T.sel)?get(T.sel):null);if(!t){if(T.sel){T.sel=null}B.innerHTML='';B.classList.remove('sel');return}B.classList.add('sel');let P=pts(t),pc=p=>'left:'+p[0]/r.w*100+'%;top:'+p[1]/r.h*100+'%',m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],K=P.k;
  let h='<svg viewBox="0 0 '+r.w+' '+r.h+'" preserveAspectRatio="none"><polygon points="'+K.map(p=>p.join()).join(' ')+'"/>'+(T.guide||[]).map(g=>g[0]==='x'?'<line x1="'+g[1]+'" x2="'+g[1]+'" y1="0" y2="'+r.h+'"/>':'<line y1="'+g[1]+'" y2="'+g[1]+'" x1="0" x2="'+r.w+'"/>').join('')+'</svg>';
  if(T.sel!=='lyric')h+=K.map((p,i)=>'<i data-h="c'+i+'" style="'+pc(p)+'"></i>').join('')+[0,1,2,3].map(i=>'<i class="s" data-h="s'+i+'" style="'+pc(m(K[i],K[(i+1)%4]))+'"></i>').join('');
  if(B.__h!==h){B.innerHTML=h;B.__h=h}}
 proBoxPaint=()=>{if(!T.drag)paint()};B.__h='';
 const push=()=>{T.undo.push([T.sel,raw(T.sel)]);if(T.undo.length>60)T.undo.shift()};
 function op(o){let k=T.sel;if(!k||k==='lyric'){if(o==='mid'||o==='reset')proStage(()=>{S.style.x=0;S.style.y=0;applyLyricPosition();save()});if(S.proLive)publishOutput();return}push();let t=get(k);if(o==='fx'||o==='fy')t[o]=!t[o];else if(o==='reset'){put(k,null);return}else if(o==='full')t={...FULL,fx:t.fx,fy:t.fy};else if(o==='fit'){let a=t.w*R().w/(t.h*R().h),b=R().w/R().h,W=a>b?1:a/b,H=a>b?b/a:1;t={...t,x:(1-W)/2,y:(1-H)/2,w:W,h:H,r:0,q:null}}else{t.x=(1-t.w)/2;t.y=(1-t.h)/2}put(k,t)}
 function hit(p,under){let L=lyrRect();if(!under&&L&&inside(p,pts(L).k))return'lyric';if(inp())return inside(p,pts(get('input')).k)?'input':null;let C=S.comp,solo=C.layers.some(l=>l.solo),l=[];for(let i=C.layers.length-1;i>=0;i--){let x=C.layers[i];if(!x.bypass&&(!solo||x.solo)&&x.opacity>0&&clipAt(i)&&inside(p,pts(get('clip:'+i)).k))l.push('clip:'+i)}
  let at=l.indexOf(T.sel);return under&&at>=0?l[(at+1)%l.length]:l[0]||(S.frame.tf?'frame':null)}
 const pick=k=>{T.sel=k;if(k&&k.startsWith('clip:')){let a=clipAt(li(k));if(a){S.comp.fxSel=vplFxKey(a.L,a.c);S.comp.sel=a.li;vplRender();vpClip.show()}}};
 B.addEventListener('pointermove',e=>{if(T.drag)return;let h=e.target.dataset?.h;B.style.cursor=h?'':T.sel&&T.sel!=='lyric'&&near(pos(e))?'grab':'move'});
 const near=p=>{let t=get(T.sel),P=pts(t),b=B.getBoundingClientRect(),d=34*R().w/b.width;return!inside(p,P.k)&&P.k.some(k=>Math.hypot(k[0]-p[0],k[1]-p[1])<d)};
 B.addEventListener('pointerdown',e=>{if(e.button!==0)return;B.focus({preventScroll:true});let p=pos(e),h=e.target.dataset?.h,mode=h;
  if(!h){if(T.sel&&T.sel!=='lyric'&&near(p))mode='rot';else{let L=lyrRect(),k=T.sel&&T.sel!=='lyric'&&there(T.sel)&&!e.altKey&&inside(p,pts(get(T.sel)).k)&&!(L&&inside(p,pts(L).k))?T.sel:hit(p,e.altKey);if(k!==T.sel)pick(k);mode=k?'move':null}}paint();if(!mode){window.vpMon?.grab(e);return}
  let k=T.sel,t0=k==='lyric'?{x:+proStyle().x||0,y:+proStyle().y||0}:get(k),before=k==='lyric'?null:raw(k);T.drag={mode,k,p,t0,before,moved:false};B.setPointerCapture(e.pointerId);e.preventDefault()});
 const snap=(v,l,e)=>{if(e.ctrlKey)return null;let d=9*R().w/B.getBoundingClientRect().width,b=null;for(const x of l)if(Math.abs(v-x)<d&&(b===null||Math.abs(v-x)<Math.abs(v-b)))b=x;return b};
 B.addEventListener('pointermove',e=>{let D=T.drag;if(!D)return;let p=pos(e),r=R(),dx=p[0]-D.p[0],dy=p[1]-D.p[1];if(!D.moved&&Math.hypot(dx,dy)<3)return;if(!D.moved){D.moved=true;if(D.k!=='lyric')push()}T.guide=[];
  if(D.k==='lyric'){let x=D.t0.x+dx/r.w*100,y=D.t0.y+dy/r.h*100;if(e.shiftKey){if(Math.abs(dx)>Math.abs(dy))y=D.t0.y;else x=D.t0.x}if(!e.ctrlKey){if(Math.abs(x)<1){x=0;T.guide.push(['x',r.w/2])}if(Math.abs(y)<1.5)y=0}let set=()=>{S.style.x=Math.round(Math.max(-40,Math.min(40,x))*10)/10;S.style.y=Math.round(Math.max(-40,Math.min(40,y))*10)/10;applyLyricPosition()};proStage(set);if(S.proLive)publishOutput();requestAnimationFrame(paint);return}
  let t=cp(D.t0),W=t.w*r.w,H=t.h*r.h,X=t.x*r.w,Y=t.y*r.h,c=[X+W/2,Y+H/2],a=t.r||0;
  if(D.mode==='move'){if(e.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}let nx=X+dx,ny=Y+dy;for(const o of[0,W/2,W]){let s=snap(nx+o,[0,r.w/2,r.w],e);if(s!==null){nx=s-o;T.guide.push(['x',s]);break}}for(const o of[0,H/2,H]){let s=snap(ny+o,[0,r.h/2,r.h],e);if(s!==null){ny=s-o;T.guide.push(['y',s]);break}}t.x=nx/r.w;t.y=ny/r.h}
  else if(D.mode==='rot'){let g=q=>Math.atan2(q[1]-c[1],q[0]-c[0])*180/Math.PI,n=a+g(p)-g(D.p);n=e.shiftKey?Math.round(n/15)*15:Math.abs(n-Math.round(n/90)*90)<1.5&&!e.ctrlKey?Math.round(n/90)*90:n;t.r=Math.round((((n+180)%360+360)%360-180)*10)/10}
  else{let u=rot([dx,dy],[0,0],-a),lx=u[0]*(t.fx?-1:1),ly=u[1]*(t.fy?-1:1),i=+D.mode[1],side=D.mode[0]==='s';
   if(side&&e.ctrlKey&&e.altKey){let j=[1,2,3,0][i],v=[ly/H,-lx/W,-ly/H,lx/W][i];t.c=t.c||[0,0,0,0];t.c[j]=Math.max(0,Math.min(.98-t.c[(j+2)%4],(D.t0.c?.[j]||0)+v))}
   else if(e.ctrlKey){let q=t.q?t.q.slice():[0,0,0,0,0,0,0,0],qx=lx/W,qy=ly/H;if(side)[i,(i+1)%4].forEach(n=>{q[n*2]+=qx;q[n*2+1]+=e.shiftKey&&i%2===0?0:qy});else if(e.shiftKey&&e.altKey){let o=Math.abs(qx)>Math.abs(qy)?[1,0,3,2][i]:[3,2,1,0][i];if(Math.abs(qx)>Math.abs(qy)){q[i*2]+=qx;q[o*2]-=qx}else{q[i*2+1]+=qy;q[o*2+1]-=qy}}else{q[i*2]+=qx;q[i*2+1]+=qy}t.q=q}
   else{let sx=side?(i===1?1:i===3?-1:0):(i===1||i===2?1:-1),sy=side?(i===2?1:i===0?-1:0):(i>=2?1:-1),m=e.altKey?2:1,nw=W+lx*sx*m,nh=H+ly*sy*m;
    if(!a&&!t.q&&!t.fx&&!t.fy&&!e.altKey){if(sx){let ex=sx>0?X+nw:X+W-nw,s=snap(ex,[0,r.w/2,r.w],e);if(s!==null){nw=sx>0?s-X:X+W-s;T.guide.push(['x',s])}}if(sy&&(side||e.shiftKey)){let ey=sy>0?Y+nh:Y+H-nh,s=snap(ey,[0,r.h/2,r.h],e);if(s!==null){nh=sy>0?s-Y:Y+H-s;T.guide.push(['y',s])}}}
    if(!side&&!e.shiftKey){let k=T.guide.length?nw/W:Math.abs(nw/W-1)>Math.abs(nh/H-1)?nw/W:nh/H;nw=W*k;nh=H*k}nw=Math.max(8,sx||!side?nw:W);nh=Math.max(8,sy||!side?nh:H);
    let o=e.altKey?[0,0]:rot([(nw-W)/2*sx*(t.fx?-1:1),(nh-H)/2*sy*(t.fy?-1:1)],[0,0],a),n=[c[0]+o[0],c[1]+o[1]];t.w=nw/r.w;t.h=nh/r.h;t.x=(n[0]-nw/2)/r.w;t.y=(n[1]-nh/2)/r.h}}
  put(D.k,t)});
 const drop=()=>{let D=T.drag;T.drag=null;T.guide=[];if(D&&D.k==='lyric'&&D.moved)save();paint()};B.addEventListener('pointerup',drop);B.addEventListener('pointercancel',drop);
 B.addEventListener('dblclick',e=>{pick(hit(pos(e)));paint();if(T.sel==='input')vpInp.settings();else if(T.sel&&T.sel!=='lyric')vpDock.show('clip')});
 B.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();pick(hit(pos(e)));paint();if(T.sel)vpMenu(e.clientX,e.clientY,[...(T.sel==='lyric'?[]:[{label:'Fit to screen (Ctrl+F)',act:()=>op('fit')},{label:'Stretch to screen (Ctrl+S)',act:()=>op('full')},{label:'Flip horizontally',act:()=>op('fx')},{label:'Flip vertically',act:()=>op('fy')}]),{label:'Centre (Ctrl+D)',act:()=>op('mid')},{label:'Reset (Ctrl+R)',act:()=>op('reset')},{sep:true},{label:'Send Preview to Output (Enter)',act:()=>proTake()}])});
 /* keys while the Preview has the focus (called first of all: the main script's first keydown listener) */
 window.proKey=e=>{if(document.activeElement!==B)return false;let k=e.key,l=k.toLowerCase(),c=e.ctrlKey&&!e.altKey;
  if(k==='Escape'){if(T.drag){let D=T.drag;T.drag=null;T.guide=[];if(D.k==='lyric')proStage(()=>{S.style.x=D.t0.x;S.style.y=D.t0.y;applyLyricPosition()});else if(D.moved){T.undo.pop();put(D.k,D.before)}paint()}else{T.sel=null;paint();B.blur()}return true}
  if(k==='Enter'){proTake();return true}
  if(c&&l==='t'){pick(T.sel||hit([R().w/2,R().h/2],true)||'frame');paint();return true}if(c&&l==='z'){let u=T.undo.pop();if(u&&there(u[0])){T.sel=u[0];put(u[0],u[1])}return true}
  if(!T.sel)return false;if(c&&{f:1,s:1,d:1,r:1}[l]){op({f:'fit',s:'full',d:'mid',r:'reset'}[l]);return true}if(c&&l==='e'){vpDock.show('clip');$('#vpClip [data-cs=x]')?.select();return true}
  let d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];if(!d)return false;let n=e.shiftKey?10:1,r=R();if(T.sel==='lyric'){proStage(()=>{S.style.x=Math.max(-40,Math.min(40,(+S.style.x||0)+d[0]*n/r.w*100));S.style.y=Math.max(-40,Math.min(40,(+S.style.y||0)+d[1]*n/r.h*100));applyLyricPosition()});if(S.proLive)publishOutput();requestAnimationFrame(paint)}else{let t=get(T.sel);if(!e.repeat)push();t.x+=d[0]*n/r.w;t.y+=d[1]*n/r.h;put(T.sel,t)}return true};
 window.vpTransform={select:k=>{pick(k);paint()},sel:()=>T.sel,get,put,op,T};paint()})();

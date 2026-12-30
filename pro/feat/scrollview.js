/* ===== 3.0 scrolling lyrics: the picture =====
   Used by the main window's viewport (scroll.js) and by electron/scroll.html (the Scrolling Output: a window, a screen, a browser).
   doc = {k, multi, ps:[paragraph: [[language, text], ...]]}. A place in it is {p, f}: paragraph p and the part f of the way to the
   next one, at the reading line (`mk` of the height). Places travel as {p, f}, never pixels, so a screen of another shape, or one
   whose font breaks the lines elsewhere, still has the same words at the reading line. y = pixels of a 1920 wide picture.
   follow({k, p, f, pl, v, mk}): be there, and go on at v a second while pl. Each page runs on its own clock and eases onto the
   main window's, so the scroll is smooth however late a message comes. */
function vpScrollView(root){
 root.classList.add('vpsv');root.innerHTML='<div class="vpsv-doc"></div>';
 const el=root.firstChild,V={u:1,H:1080,end:0,mk:.5,y:0,doc:null};let P=[],tops=[],st=null,at=0,last=0,raf=0,fresh=true;
 const clamp=y=>Math.max(0,Math.min(V.max(),y));
 V.max=()=>V.end+V.H*V.mk;
 V.top=()=>V.H*V.mk;/* the first words at the top of the picture */
 V.yOf=(p,f)=>{let n=tops.length;if(!n)return 0;p=Math.max(0,Math.min(n-1,p));return tops[p]+f*((p+1<n?tops[p+1]:V.end)-tops[p])};
 V.of=y=>{let n=tops.length,i=0;if(!n)return{p:0,f:0};while(i+1<n&&tops[i+1]<=y+.01)i++;return{p:i,f:(y-tops[i])/(((i+1<n?tops[i+1]:V.end)-tops[i])||1)}};
 const draw=()=>{el.style.transform='translate3d(0,'+((V.H*V.mk-V.y)*V.u).toFixed(2)+'px,0)'};
 const target=now=>clamp(V.yOf(st.p,st.f)+(st.pl?st.v*(now-at)/1000:0));
 function measure(){let w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;let a=V.of(V.y),b=V.hold?V.of(V.hold()):null;
  V.u=w/1920;V.H=h/V.u;root.style.setProperty('--u',V.u.toFixed(5)+'px');tops=P.map(p=>p.offsetTop/V.u);let l=P[P.length-1];V.end=l?(l.offsetTop+l.offsetHeight)/V.u:0;
  V.y=V.yOf(a.p,a.f);if(b&&V.moved)V.moved(V.yOf(b.p,b.f));draw();run()}
 V.set=doc=>{V.doc=doc;el.textContent='';P=[];root.classList.toggle('multi',!!(doc&&doc.multi));
  for(const rows of doc?doc.ps:[]){let p=document.createElement('p');for(const[l,t]of rows){let s=document.createElement('span');s.className=/^[oepsc]$/.test(l)?l:'o';s.lang={e:'en',p:'pt',s:'es'}[l]||'tl';s.textContent=String(t).replace(/-(?=\p{L})/gu,'-\u2060');/* pag-ibig stays on one line */p.append(s)}el.append(p);P.push(p)}
  tops=[];V.y=0;fresh=true;measure();if(st&&doc&&st.k===doc.k)V.follow(st,at)};
 V.follow=(m,when)=>{st=m;at=when||performance.now();if(m.mk>0&&m.mk<1)V.mk=m.mk;if(!V.doc||m.k!==V.doc.k)return;if(fresh){fresh=false;V.y=target(performance.now())}run()};
 function run(){if(!raf&&st&&V.doc&&st.k===V.doc.k){last=performance.now();raf=requestAnimationFrame(frame)}}
 function frame(){raf=0;if(!st||!V.doc||st.k!==V.doc.k)return;let now=performance.now(),dt=Math.min(1,(now-last)/1000),t=target(now);last=now;
  V.y=clamp(V.y+(st.pl?st.v*dt:0));V.y+=(t-V.y)*(1-Math.exp(-dt*7));if(Math.abs(t-V.y)<.05)V.y=t;draw();
  if(st.pl||V.y!==t)raf=requestAnimationFrame(frame)}
 new ResizeObserver(measure).observe(root);try{document.fonts.addEventListener('loadingdone',measure)}catch(e){}
 V.measure=measure;return V}

/* ===== 3.0 scrolling lyrics: the picture =====
   Used by the main window's viewport (scroll.js), by electron/scroll.html (the Scrolling Output: a window, a screen, a browser) and by
   Wireless Control's page. doc = {k, multi, ps:[paragraph: [[language, text], ...]], gap:[1: an empty line before it]}. A place in it is {p, f}: paragraph p and the part f
   of the way to the next one, at the reading line (`mk` of the height). Places travel as {p, f}, never pixels, so a screen of another
   shape, or one whose font breaks the lines elsewhere, still has the same words at the reading line. y = pixels of a 1920 wide picture.
   A row of lighter Spanish is a pixel or two higher than its line height, whatever the size of the window (so it is in DHN Prompter).
   y leaves that out (`tops`: rows of their line height only), or windows of two sizes would drift apart; `real` = where the rows are.
   follow({k, p, f, pl, v, mk, t}): there at the time t (wall clock, ms; it can be a moment ahead), then on at v a second while pl.
   The way from now on is a list of points in time (`way`), and one animation runs along it on the compositor: it stays even while the
   page's own thread is busy with a new lyric or a loop, and all windows are at the same place at the same time. */
function vpScrollView(root,far,fonts){
 root.classList.add('vpsv');root.innerHTML='<div class="vpsv-doc"></div>';
 const el=root.firstChild,V={u:1,H:1080,end:0,mk:.5,doc:null},now=()=>performance.now();let P=[],tops=[],real=[0,0],st=null,at=0,way=[[0,0]],an=null,fresh=true,late=[],seen=0;
 const clamp=y=>Math.max(0,Math.min(V.max(),y));
 V.max=()=>V.end+V.H*V.mk;
 V.line=n=>{let y=V.y+(n-V.mk)*V.H;V.mk=n;if(V.doc&&!fresh)go([[now(),y]])};/* another reading line: the picture stays */
 const to=(y,A,B)=>{let i=A.findLastIndex(a=>a<=y);return i<0?y:i===A.length-1?B[i]+y-A[i]:B[i]+(y-A[i])/(A[i+1]-A[i])*(B[i+1]-B[i])},own=y=>to(y,[0,...tops,V.end],real);
 V.top=()=>to(V.H*V.mk,real,[0,...tops,V.end]);/* the first words at the top of the picture */
 V.yOf=(p,f)=>{let n=tops.length;if(!n)return 0;p=Math.max(0,Math.min(n-1,p));return tops[p]+f*((p+1<n?tops[p+1]:V.end)-tops[p])};
 V.of=y=>{let n=tops.length,i=0;if(!n)return{p:0,f:0};while(i+1<n&&tops[i+1]<=y+.01)i++;return{p:i,f:(y-tops[i])/(((i+1<n?tops[i+1]:V.end)-tops[i])||1)}};
 /* where the picture is at a time */
 V.at=t=>{let i=way.findIndex(w=>w[0]>t);if(i<0)return way.at(-1)[1];if(!i)return way[0][1];let a=way[i-1],b=way[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])};
 Object.defineProperty(V,'y',{get:()=>V.at(now())});
 const css=y=>'translate3d(0,'+((V.H*V.mk-own(y))*V.u).toFixed(3)+'px,0)';
 /* the way, with a point at each paragraph: between two of them the picture's own pixels go evenly */
 const cut=w=>w.flatMap((x,i)=>{let a=w[i-1];if(!a||a[1]===x[1])return[x];let up=x[1]>a[1],c=[...tops,V.end].filter(y=>up?y>a[1]&&y<x[1]:y<a[1]&&y>x[1]);if(!up)c.reverse();return[...c.map(y=>[a[0]+(x[0]-a[0])*(y-a[1])/(x[1]-a[1]),y]),x]});
 function go(w){way=w;let old=an,a=w[0][0],d=w.at(-1)[0]-a;an=null;el.style.transform=css(w.at(-1)[1]);
  if(d>0&&w.some(x=>x[1]!==w[0][1])){an=el.animate(cut(w).map(x=>({transform:css(x[1]),offset:Math.max(0,Math.min(1,(x[0]-a)/d))})),{duration:d,easing:'linear',fill:'backwards'});an.startTime=a}old?.cancel()}
 /* from here (y) onto the main window's way: a place it was sent to is reached in a third of a second, a few pixels between two clocks in one */
 function plan(y){let t0=now(),v=st.pl?st.v:0,goal=t=>clamp(V.yOf(st.p,st.f)+v*(t-at)/1000),w=[[t0,y]],t=t0;
  if(at>t0){/* not yet: on as before until then */t=at;for(const x of way)if(x[0]>t0&&x[0]<at)w.push(x);y=V.at(at);w.push([t,y])}
  let d=goal(t)-y,D=Math.abs(d)<.3?0:Math.abs(d)<9&&v?1000:350;for(let i=1;D&&i<13;i++)w.push([t+D*i/12,goal(t+D*i/12)-d*(1-i/12)**3]);
  t+=D;y=goal(t);w.at(-1)[1]=y;if(v){let left=((v>0?V.max():0)-y)/v*1000;if(left>0)w.push([t+left,v>0?V.max():0])}go(w)}
 function measure(){let b0=root.getBoundingClientRect(),w=b0.width,h=b0.height;if(!w||!h)return;let a=V.of(V.y),b=V.hold?V.of(V.hold()):null;
  V.u=w/1920;V.H=h/V.u;root.style.setProperty('--u',V.u.toFixed(7)+'px');
  /* parts of a pixel count: rounded heights are three pixels off in a small picture */
  let r=el.getBoundingClientRect(),q=P.map(p=>p.getBoundingClientRect());let more=0;real=[0];tops=[];
  q.forEach((x,i)=>{real.push((x.top-r.top)/V.u);tops.push(real.at(-1)-more);for(const s of P[i].children){let h=s.getBoundingClientRect().height,l=parseFloat(getComputedStyle(s).lineHeight);more+=(h-Math.max(1,Math.round(h/l))*l)/V.u}});
  real.push(q.length?(q.at(-1).bottom-r.top)/V.u:0);V.end=real.at(-1)-more;
  let y=V.yOf(a.p,a.f);if(b&&V.moved)V.moved(V.yOf(b.p,b.f));go([[now(),y]]);if(st&&V.doc&&st.k===V.doc.k&&!fresh)plan(y)}
 V.set=doc=>{V.doc=doc;el.textContent='';P=[];root.classList.toggle('multi',!!(doc&&doc.multi));root.classList.toggle('loose',!!(doc&&!doc.multi&&!doc.gap));
  for(const [i,rows] of (doc?doc.ps:[]).entries()){let p=document.createElement('p');if(doc.gap?.[i])p.className='g';for(const[l,t]of rows){let r=document.createElement('span'),s=document.createElement('span');r.className=/composed by|lyrics by/i.test(t)?'c':'';s.className=/^[eps]$/.test(l)?l:'o';s.lang={e:'en',p:'pt',s:'es'}[l]||'tl';s.textContent=String(t).replace(/-/g,'\u2011');/* as in DHN Prompter: pag-ibig stays on one line */r.append(s);p.append(r)}el.append(p);P.push(p)}
  tops=[];V.end=0;real=[0,0];go([[now(),0]]);fresh=true;measure();if(st&&doc&&st.k===doc.k)place()};
 function place(){if(fresh){fresh=false;let y=clamp(V.yOf(st.p,st.f)+(st.pl?st.v*Math.max(0,now()-at)/1000:0));go([[now(),y]]);plan(y)}
  else if(!(an&&st.pl&&at<=now()&&st.v===V.v&&Math.abs(V.yOf(st.p,st.f)+st.v*(now()-at)/1000-V.y)<.3))plan(V.y);V.v=st.pl?st.v:0}
 V.follow=m=>{st=m;at=(m.t||0)-performance.timeOrigin;
  /* another device's clock: its messages' shortest time on the way (of the last 20) is the difference between the two */
  if(far){if(m.t!==seen){seen=m.t;late.push(now()-at);if(late.length>20)late.shift()}at+=Math.min(...late)}
  if(m.mk>0&&m.mk<1&&m.mk!==V.mk)V.line(m.mk);if(V.doc&&m.k===V.doc.k)place()};
 /* DHN Prompter's own font, from the app; until it is there: the style's */
 const font=()=>Promise.all([['600','bold'],['400','regular']].map(([weight,f])=>new FontFace('DHN Garamond','url('+fonts+f+'.ttf)',{weight}).load())).then(a=>{a.forEach(x=>document.fonts.add(x));el.style.fontFamily="'DHN Garamond'";measure()}).catch(()=>setTimeout(font,60000));if(fonts)font();
 new ResizeObserver(measure).observe(root);try{document.fonts.addEventListener('loadingdone',measure)}catch(e){}
 V.measure=measure;return V}

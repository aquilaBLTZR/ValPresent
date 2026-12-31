/* ===== 3.0 scrolling lyrics: the picture =====
   Used by the main window's viewport (scroll.js), by electron/scroll.html (the Scrolling Output: a window, a screen, a browser) and by
   Wireless Control's page. doc = {k, multi, ps:[paragraph: [[language, text], ...]]}. A place in it is {p, f}: paragraph p and the part f
   of the way to the next one, at the reading line (`mk` of the height). Places travel as {p, f}, never pixels, so a screen of another
   shape, or one whose font breaks the lines elsewhere, still has the same words at the reading line. y = pixels of a 1920 wide picture.
   follow({k, p, f, pl, v, mk, t}): there at the time t (wall clock, ms; it can be a moment ahead), then on at v a second while pl.
   The way from now on is a list of points in time (`way`), and one animation runs along it on the compositor: it stays even while the
   page's own thread is busy with a new lyric or a loop, and all windows are at the same place at the same time. */
function vpScrollView(root,far){
 root.classList.add('vpsv');root.innerHTML='<div class="vpsv-doc"></div>';
 const el=root.firstChild,V={u:1,H:1080,end:0,mk:.5,doc:null},now=()=>performance.now();let P=[],tops=[],st=null,at=0,way=[[0,0]],an=null,fresh=true,late=[],seen=0;
 const clamp=y=>Math.max(0,Math.min(V.max(),y));
 V.max=()=>V.end+V.H*V.mk;
 V.line=n=>{let y=V.y+(n-V.mk)*V.H;V.mk=n;if(V.doc&&!fresh)go([[now(),y]])};/* another reading line: the picture stays */
 V.top=()=>V.H*V.mk;/* the first words at the top of the picture */
 V.yOf=(p,f)=>{let n=tops.length;if(!n)return 0;p=Math.max(0,Math.min(n-1,p));return tops[p]+f*((p+1<n?tops[p+1]:V.end)-tops[p])};
 V.of=y=>{let n=tops.length,i=0;if(!n)return{p:0,f:0};while(i+1<n&&tops[i+1]<=y+.01)i++;return{p:i,f:(y-tops[i])/(((i+1<n?tops[i+1]:V.end)-tops[i])||1)}};
 /* where the picture is at a time */
 V.at=t=>{let i=way.findIndex(w=>w[0]>t);if(i<0)return way.at(-1)[1];if(!i)return way[0][1];let a=way[i-1],b=way[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])};
 Object.defineProperty(V,'y',{get:()=>V.at(now())});
 const css=y=>'translate3d(0,'+((V.H*V.mk-y)*V.u).toFixed(3)+'px,0)';
 function go(w){way=w;let old=an,a=w[0][0],d=w.at(-1)[0]-a;an=null;el.style.transform=css(w.at(-1)[1]);
  if(d>0&&w.some(x=>x[1]!==w[0][1])){an=el.animate(w.map(x=>({transform:css(x[1]),offset:Math.max(0,Math.min(1,(x[0]-a)/d))})),{duration:d,easing:'linear',fill:'backwards'});an.startTime=a}old?.cancel()}
 /* from here (y) onto the main window's way: a place it was sent to is reached in a third of a second, a few pixels between two clocks in one */
 function plan(y){let t0=now(),v=st.pl?st.v:0,goal=t=>clamp(V.yOf(st.p,st.f)+v*(t-at)/1000),w=[[t0,y]],t=t0;
  if(at>t0){/* not yet: on as before until then */t=at;for(const x of way)if(x[0]>t0&&x[0]<at)w.push(x);y=V.at(at);w.push([t,y])}
  let d=goal(t)-y,D=Math.abs(d)<.3?0:Math.abs(d)<9&&v?1000:350;for(let i=1;D&&i<13;i++)w.push([t+D*i/12,goal(t+D*i/12)-d*(1-i/12)**3]);
  t+=D;y=goal(t);w.at(-1)[1]=y;if(v){let left=((v>0?V.max():0)-y)/v*1000;if(left>0)w.push([t+left,v>0?V.max():0])}go(w)}
 function measure(){let b0=root.getBoundingClientRect(),w=b0.width,h=b0.height;if(!w||!h)return;let a=V.of(V.y),b=V.hold?V.of(V.hold()):null;
  V.u=w/1920;V.H=h/V.u;root.style.setProperty('--u',V.u.toFixed(7)+'px');
  /* parts of a pixel count: rounded heights are three pixels off in a small picture */
  let r=el.getBoundingClientRect(),q=P.map(p=>p.getBoundingClientRect());tops=q.map(x=>(x.top-r.top)/V.u);V.end=q.length?(q.at(-1).bottom-r.top)/V.u:0;
  let y=V.yOf(a.p,a.f);if(b&&V.moved)V.moved(V.yOf(b.p,b.f));go([[now(),y]]);if(st&&V.doc&&st.k===V.doc.k&&!fresh)plan(y)}
 V.set=doc=>{V.doc=doc;el.textContent='';P=[];root.classList.toggle('multi',!!(doc&&doc.multi));
  for(const rows of doc?doc.ps:[]){let p=document.createElement('p');for(const[l,t]of rows){let s=document.createElement('span');s.className=/^[oepsc]$/.test(l)?l:'o';s.lang={e:'en',p:'pt',s:'es'}[l]||'tl';s.textContent=String(t).replace(/-(?=\p{L})/gu,'-\u2060');/* pag-ibig stays on one line */p.append(s)}el.append(p);P.push(p)}
  tops=[];go([[now(),0]]);fresh=true;measure();if(st&&doc&&st.k===doc.k)place()};
 function place(){if(fresh){fresh=false;let y=clamp(V.yOf(st.p,st.f)+(st.pl?st.v*Math.max(0,now()-at)/1000:0));go([[now(),y]]);plan(y)}
  else if(!(an&&st.pl&&at<=now()&&st.v===V.v&&Math.abs(V.yOf(st.p,st.f)+st.v*(now()-at)/1000-V.y)<.3))plan(V.y);V.v=st.pl?st.v:0}
 V.follow=m=>{st=m;at=(m.t||0)-performance.timeOrigin;
  /* another device's clock: its messages' shortest time on the way (of the last 20) is the difference between the two */
  if(far){if(m.t!==seen){seen=m.t;late.push(now()-at);if(late.length>20)late.shift()}at+=Math.min(...late)}
  if(m.mk>0&&m.mk<1&&m.mk!==V.mk)V.line(m.mk);if(V.doc&&m.k===V.doc.k)place()};
 new ResizeObserver(measure).observe(root);try{document.fonts.addEventListener('loadingdone',measure)}catch(e){}
 V.measure=measure;return V}

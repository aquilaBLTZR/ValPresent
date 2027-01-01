/* ===== Pro 1.8 Scrolling mode (3.0's) =====
   A panel of its own (#vpScroller, 'scroll' in dock.js; the button in Output's title bar, command lyrics.scroll): the song as one long
   text that scrolls the way DHN Prompter does, with its keys and speeds. Click it and the keys are the prompter's; click anything else
   and they are Pro's again (Space = Preview to Output; vpScrollKey, asked first in keys.js, only while #vpsView has the focus). It has
   an output of its own (electron/scroll.html: a window, a screen, a browser on another device) and its own link in Wireless Control.
   - Text: REGULAR = the song's own lyrics; MULTILANGUAGE = its "(MULTI-LANGUAGE)" version in the library (vpMulti), when it has one.
   - SYNC (eclyrics' rules, with their team's OK): the lyric at the reading line becomes the live lyric, as a click on it does; choosing
     a lyric scrolls to it. No lyric at the line: nothing changes. Off by default; turning it on while the scroll stands goes to the
     live lyric first.
   The main window keeps the position (E: where it was at a time, and the speed), so it goes on when the window is minimized; the
   pictures follow it (scrollview.js). Settings in S.scroller {on, multi, sync, mk, sp}, the open project's (vlibX); the text, SYNC and
   the reading line are steps of undo (look), on and the speed are not. Playing is never saved. */

/* The multilanguage version of a song: found by the words, not the title, so songs already in a playlist, renamed or shortened, have
   it too. {ps: paragraphs, an: where each lyric is: {i: lyric, p, f}} or null. */
/* the closing line vPresenter adds to a song: for the lyrics only, the scroll ends with the song. Its number, or -1 */
const vpsTail=s=>{let n=s.lines.length-1;return n>0&&/^to god be the glory!?$/i.test(s.lines[n].trim())?n:-1};
const vpMulti=(function(){
 const nk=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),words=t=>nk(t).split(' ').filter(Boolean),base=t=>nk(String(t).replace(/\s*\((MULTI-LANGUAGE|ENGLISH|PORTUGUESE|SPANISH)\)\s*$/i,''));
 /* our copy of DHN Prompter's texts leaves the title out: all of its rows (e.t, a paragraph of their own) or only the song's own. Without e.t: the song's name */
 const titled=(ps,e)=>{let a=ps[0],own=e.t?.length,T=own?e.t.map(r=>r.slice()):[['o',e.title.replace(/\s*\(MULTI-LANGUAGE\)$/,'')]];if(a&&!a.some(r=>r[0]==='o'))a.unshift(...T);else if(a&&(own||!a.some(r=>/\p{L}/u.test(r[1])&&r[1]===r[1].toUpperCase())))ps.unshift(T);return ps};
 let IDX=null,seen=new WeakMap();
 const index=()=>IDX||(IDX=libraryEntries.filter(e=>typeof e.g==='string'&&e.g.length===e.lines.length).map(e=>{let L={};for(const l of 'oeps'){let w=words(e.lines.filter((_,i)=>e.g[i]===l).join(' '));if(w.length>7)L[l]=w.join(' ')}return{e,b:base(e.title),L}}));
 /* how alike: the pairs of words both have (1 = the same text) */
 function like(G,text){let w=text.split(' '),hit=0,own=new Set();for(let i=1;i<w.length;i++){let g=w[i-1]+' '+w[i];if(G.has(g)){hit++;own.add(g)}}let a=hit/(w.length-1),b=own.size/G.size;return a+b?2*a*b/(a+b):0}
 function find(s){let w=s.lines.flatMap(words),G=new Set();for(let i=1;i<w.length;i++)G.add(w[i-1]+' '+w[i]);if(G.size<6)return null;
  let b=base(s.name),best=null;const test=x=>{for(const l in x.L){let v=like(G,x.L[l]);if(v>=.6&&(!best||v>best.v))best={v,e:x.e,l}}};
  index().filter(x=>x.b===b).forEach(test);if(!best)index().forEach(test);return best}
 function make(s,m){let ps=[],W=[],cur=null;m.e.lines.forEach((t,i)=>{let g=m.e.g[i];if(g==='-'||!t.trim()){cur=null;return}if(!cur)ps.push(cur=[]);cur.push([g,t.trim()])});titled(ps,m.e);
  ps.forEach((rows,p)=>{let w=words(rows.filter(r=>r[0]===m.l).map(r=>r[1]).join(' '));w.forEach((x,n)=>W.push([x,p,n,w.length]))});
  /* the longest run of words both have, in order: repeats and choruses land on their own turn */
  let A=[];s.lines.forEach((t,i)=>words(t).forEach((x,n)=>A.push([x,i,n])));let n=A.length,k=W.length,T=new Uint16Array((n+1)*(k+1));
  for(let i=n-1;i>=0;i--)for(let j=k-1;j>=0;j--)T[i*(k+1)+j]=A[i][0]===W[j][0]?T[(i+1)*(k+1)+j+1]+1:Math.max(T[(i+1)*(k+1)+j],T[i*(k+1)+j+1]);
  let hit=s.lines.map(()=>[]);for(let i=0,j=0;i<n&&j<k;)if(A[i][0]===W[j][0]&&T[i*(k+1)+j]===T[(i+1)*(k+1)+j+1]+1){hit[A[i][1]].push([A[i][2],W[j]]);i++;j++}else if(T[(i+1)*(k+1)+j]>=T[i*(k+1)+j+1])i++;else j++;
  let pos=s.lines.map((t,i)=>{let h=hit[i];if(!h.length||h.length<words(t).length*.4)return null;let[a,[,p,q,c]]=h[0];return p+Math.max(0,(q-a)/c)});
  if(pos.length&&pos[0]===null)pos[0]=0;let tail=vpsTail(s);if(tail>0)pos[tail]=null;
  /* a lyric with other words here: between its neighbours */
  for(let i=0;i<pos.length;i++)if(pos[i]===null){let b=i;while(b<pos.length&&pos[b]===null)b++;if(b===pos.length)break;for(let q=i;q<b;q++)pos[q]=pos[i-1]+(pos[b]-pos[i-1])*(q-i+1)/(b-i+1);i=b}
  let an=[],was=-1;pos.forEach((v,i)=>{if(v===null)return;v=Math.max(v,was+.02);was=v;let p=Math.min(ps.length-1,Math.floor(v+1e-9));an.push({i,p,f:v-p})});
  return{ps,an,title:m.e.title,like:m.v}}
 /* where DHN Prompter has an empty line: our songs keep none, the library's copy of the same words does. [1: before this lyric] or null */
 let PLAIN=null,kept=new WeakMap();
 function verses(s){let w=s.lines.flatMap(words),G=new Set();for(let i=1;i<w.length;i++)G.add(w[i-1]+' '+w[i]);if(G.size<6)return null;
  PLAIN||=libraryEntries.filter(e=>!e.g&&e.lines.some(l=>!l.trim())).map(e=>({e,b:base(e.title),t:e.lines.flatMap(words).join(' ')}));
  let b=base(s.name),best=null;const test=x=>{let v=like(G,x.t);if(v>=.6&&(!best||v>best.v))best={v,e:x.e}};PLAIN.filter(x=>x.b===b).forEach(test);if(!best)PLAIN.forEach(test);if(!best)return null;
  let L=[],e=true,j=0;for(const l of best.e.lines){let k=nk(l);if(k)L.push([k,e]);e=!k}
  return s.lines.map((t,i)=>{let k=nk(t.split('\n')[0]),n=L.findIndex((r,x)=>x>=j&&r[0]===k);if(n<0)n=L.findIndex(r=>r[0]===k);if(n<0)return 0;j=n+1;return i&&L[n][1]?1:0})}
 const of=s=>{if(!s||!s.lines.length)return null;let sig=s.name+'\n'+s.lines.join('\n'),c=seen.get(s);if(c&&c.sig===sig)return c.m;let f=find(s),m=f?make(s,f):null;seen.set(s,{sig,m});return m};
 of.verses=s=>{let sig=s.name+'\n'+s.lines.join('\n'),c=kept.get(s);if(!c||c.sig!==sig)kept.set(s,c={sig,g:verses(s)});return c.g};
 /* the library has other songs now (songsync.js) */
 of.fresh=()=>{IDX=PLAIN=null;seen=new WeakMap();kept=new WeakMap()};return of})();

(function(){
 const stage=$('.stage');if(!VP141.ui||!stage||typeof BroadcastChannel==='undefined')return;
 const SPEEDS=[.5,.7,1,1.4,2.5,4,6.5,10,15],bus=new BroadcastChannel('vpresenter-scroll'),web=window.vpDesktop?.web;
 const num=(v,a,b,d)=>Number.isFinite(+v)&&v!==null?Math.max(a,Math.min(b,+v)):d;
 function Z(){let z=S.scroller;if(!z||typeof z!=='object'||!z.ok)z=S.scroller={on:!!z?.on,multi:!!z?.multi,sync:!!z?.sync,mk:num(z?.mk,.05,.95,.5),sp:Math.round(num(z?.sp,1,9,1)),ok:1};return z}
 delete S.scrollMode;

 const b=document.createElement('button');b.type='button';b.id='scrollModeButton';b.className='toggle';b.innerHTML=vpIcon('scroll',14)+'<span>SCROLLING MODE</span>';
 const bar=document.createElement('div');bar.id='vpsBar';bar.innerHTML='<button type="button" class="sq" data-vps="scroll.play"></button>'+
  '<div class="g"><button type="button" class="sq" data-vps="scroll.slower" title="Slower" aria-label="Slower">−</button><b class="n" title="Speed (keys 1 to 9; with Alt: backwards)"></b><button type="button" class="sq" data-vps="scroll.faster" title="Faster" aria-label="Faster">+</button></div>'+
  '<div class="g"><button type="button" data-text="0"><span>REGULAR</span></button><button type="button" data-text="1"><span>MULTILANGUAGE</span></button></div>'+
  '<button type="button" data-vps="scroll.sync"><svg class="vp-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.300 1.300M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.300-1.300"/></svg><span>SYNC</span></button>'+
  '<button type="button" class="sq" data-out title="Scrolling Output" aria-label="Scrolling Output" aria-haspopup="menu">'+vpIcon('output',13)+'</button>';
 const wrap=document.createElement('section');wrap.id='vpScroller';wrap.innerHTML='<div class="vps-fit"><div id="vpsView" tabindex="0" role="application" aria-label="Scrolling lyrics. Space plays and pauses, 1 to 9 set the speed, the arrows move."></div></div>'+'<div class="vps-cr"><span>Lyrics outsourced from</span>'+vpCredit('DHPrompter')+'<span>and</span>'+vpCredit('ECLyrics')+'</div>';
 stage.append(b);wrap.prepend(bar);$('.app').append(wrap);
 const box=wrap.querySelector('#vpsView'),V=vpScrollView(box,false,location.protocol==='file:'?'vp-font://f/':''),none=document.createElement('div'),mk=document.createElement('div');
 none.className='vps-none';none.textContent='NO SONG';mk.className='vps-mk';mk.tabIndex=-1;mk.setAttribute('role','slider');mk.setAttribute('aria-label','Reading line');mk.title='Reading line: with SYNC, the lyric here is the live one. Drag to move it.';box.append(none,mk);
 {let l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,600;1,400&display=swap';document.head.append(l)}

 /* where the scroll is: y0 at the time t0, v a second while it plays (y: scrollview.js) */
 const E={y:0,t:0,pl:false,dir:1};let doc=null,sig='',from=false,beat=0,clock=null,saveT=0;const run=Math.random().toString(36).slice(2,7);let rev=0;
 const now=()=>performance.now(),speed=()=>SPEEDS[Z().sp-1]*60*E.dir,cur=(t=now())=>Math.max(0,Math.min(V.max(),E.y+(E.pl?speed()*Math.max(0,t-E.t)/1000:0))),put=(y,t=now())=>{E.y=Math.max(0,Math.min(V.max(),y));E.t=t},
  /* play, pause and a new speed begin a moment ahead, so every window gets word in time and does it at the same place */soon=()=>{let t=Math.max(E.t,now()+40);put(cur(t),t)};
 V.hold=cur;V.moved=put;
 const later=()=>{clearTimeout(saveT);saveT=setTimeout(save,700)},live=()=>pendingLyric!==null?pendingLyric:S.live;
 const send=m=>{try{bus.postMessage(m)}catch(e){}try{web?.publish(m)}catch(e){}};
 const state=()=>{let t=Math.max(now(),E.t);return{type:'vp-scroll-st',k:doc?doc.k:'',...V.of(cur(t)),pl:E.pl,v:speed(),mk:Z().mk,t:performance.timeOrigin+t}};
 let sent=null;/* for Wireless Control: again when something changed or another paragraph is there */
 function tell(){let m=state();beat=now();V.follow(m);send(m);if(!sent||!m.pl||['k','p','pl','v','mk'].some(x=>m[x]!==sent[x])||Math.abs(m.t-sent.t-(V.yOf(m.p,m.f)-V.yOf(sent.p,sent.f))/m.v*1000)>30){sent=m;setTimeout(vpcTick)}}
 const tellAll=()=>{send({type:'vp-scroll-doc',doc:doc&&{k:doc.k,multi:doc.multi,ps:doc.ps,gap:doc.gap}});tell()};

 /* the lyric at the reading line */
 function lyricAt(y){let r=null;if(doc&&y<=V.end)for(const a of doc.an)if(V.yOf(a.p,a.f)<=y+.5)r=a.i;return r}
 function follow(){if(!Z().sync||!doc)return;let i=lyricAt(cur());if(i===null||i===live()||live()===doc.tail&&i===doc.an.at(-1)?.i)return;from=true;try{showLyric(i)}finally{from=false}}
 function toLyric(i){if(doc&&i===doc.tail)return;/* not in the scroll */let a=null;for(const x of doc?doc.an:[])if(x.i<=i)a=x;if(a){put(V.yOf(a.p,a.f));tell()}}

 /* while it plays: a worker's clock, as this window's own timers sleep while it is minimized */
 function tick(){if(!E.pl)return;let y=cur();if(E.dir>0?y>=V.max():y<=0){play(false);return}follow();if(now()-beat>1000)tell()}
 function play(on){on=!!on&&!!doc&&doc.ps.length>0;if(on===E.pl)return;soon();if(on&&E.dir>0&&E.y>=V.max()-1)put(V.top(),E.t);E.pl=on;
  if(on){try{clock=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),80)'],{type:'text/javascript'})));clock.onmessage=tick}catch(e){let t=setInterval(tick,80);clock={terminate:()=>clearInterval(t)}}}else{clock?.terminate();clock=null}
  tell();mark();if(on)tick();else follow()}
 function go(n,dir=1){soon();Z().sp=Math.max(1,Math.min(9,n));E.dir=dir;tell();mark();later()}
 const move=(d,stop)=>{if(!doc)return;if(stop)play(false);put(cur()+d);tell();follow()};
 function reset(){play(false);E.dir=1;put(Z().sync?V.yOf(0,0):V.top());tell();follow();mark()}
 function section(d){if(!doc)return;play(false);let y=cur(),a=V.of(y),p=d>0?a.p+1:a.f>.15?a.p:a.p-1;put(V.yOf(Math.max(0,Math.min(doc.ps.length-1,p)),0));tell();follow()}

 /* DHN Prompter's keys. From the viewport (vpScrollKey) and from the Scrolling Output's own window. */
 function press(e){let n=/^(?:Digit|Numpad)(\d)$/.exec(e.code||'')?.[1]??(/^\d$/.test(e.key)?e.key:null);
  if(e.key===' '&&!e.ctrlKey&&!e.altKey)play(!E.pl);else if(n!==null&&!e.ctrlKey){if(n==='0')e.altKey?reset():play(false);else go(+n,e.altKey?-1:1)}
  else if(e.key==='ArrowUp'||e.key==='ArrowDown'){let d=e.key==='ArrowUp'?-1:1;e.altKey?section(d):move(d*(e.ctrlKey?1000:50),true)}else return false;return true}
 window.vpScrollKey=e=>{if(document.activeElement!==box||!Z().on||e.metaKey||document.body.classList.contains('vp-map-mode')||document.querySelector('.modalbg.open,.vp-confirm-bg,#vpMenu'))return false;if(!press(e))return false;e.preventDefault();e.stopImmediatePropagation();return true};
 bus.onmessage=e=>{let m=e.data;if(!m||!Z().on)return;if(m.type==='hello')tellAll();else if(m.type==='key')press(m)};

 /* the text: again when the song, its lyrics or the choice changes; another song starts at its top, the other text stays at the same lyric */
 function build(){let s=Z().on?song():null,m=s?vpMulti(s):null,multi=!!m&&Z().multi,q=s?[S.playlistId,S.song,multi,s.name,...s.lines].join('\n'):'';if(q===sig)return;
  let same=doc&&s&&doc.id===[S.playlistId,S.song,s.name].join('\n'),i=same&&Math.abs(cur()-V.top())>1?lyricAt(cur()):null,was=sig;sig=q;
  if(!same&&was){doc=null;/* no last lyric of the old song in the new one */play(false)}let tail=s?vpsTail(s):-1,L=s?tail>0?s.lines.slice(0,tail):s.lines:[],/* a loaded lyrics file can be without its title */h=!multi&&L.length&&L[0].toLowerCase()!==s.name.toLowerCase()?1:0,g=s&&!multi?vpMulti.verses(s):null;doc=s?{k:run+(++rev),tail,id:[S.playlistId,S.song,s.name].join('\n'),multi,named:h,ps:multi?m.ps:[...(h?[s.name]:[]),...L].map(t=>[['o',t]]),gap:h&&g?[0,1,...g.slice(1)]:g,an:multi?m.an:L.map((_,i)=>({i,p:i+h,f:0}))}:null;
  box.classList.toggle('none',!s||!s.lines.length);V.mk=Z().mk;V.set(doc);
  if(i!==null){let a=doc.an.filter(x=>x.i<=i).pop();put(a?V.yOf(a.p,a.f):V.top())}else{if(!same)E.dir=1;if(Z().sync&&doc)toLyric(live());else put(V.top())}
  tellAll();mark()}
 function mark(){let z=Z(),m=z.on?vpMulti(song()):null,p=bar.querySelector('[data-vps="scroll.play"]'),y=bar.querySelector('[data-vps="scroll.sync"]');
  b.classList.toggle('on',z.on);b.setAttribute('aria-pressed',String(z.on));b.title=z.on?'Close the scrolling lyrics':'Scrolling lyrics, in a panel of their own';
  let ic=E.pl?'<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>':'<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';if(p.dataset.i!==String(E.pl)){p.dataset.i=String(E.pl);p.innerHTML=ic}
  p.classList.toggle('on',E.pl);p.title=(E.pl?'Pause':'Play')+' (Space, when the scrolling lyrics are clicked)';p.setAttribute('aria-label',E.pl?'Pause':'Play');bar.querySelector('.n').textContent=(E.dir<0?'−':'')+z.sp;
  let mu=!!m&&z.multi;bar.querySelector('[data-text="0"]').classList.toggle('on',!mu);let t=bar.querySelector('[data-text="1"]');t.classList.toggle('on',mu);t.disabled=!m;t.title=m?'Tagalog, English, Portuguese and Spanish together: '+m.title:'This song has no multilanguage version in the library';
  y.classList.toggle('on',z.sync);y.setAttribute('aria-pressed',String(z.sync));y.title=z.sync?'SYNC is on: the lyric at the reading line is the live one, and a lyric you choose scrolls to its place':'Sync the scrolling with the lyrics';
  mk.style.top=z.mk*100+'%';mk.setAttribute('aria-valuenow',String(Math.round(z.mk*100)))}

 function open(){sig='';if(Z().on)build();else{doc=null;send({type:'vp-scroll-doc',doc:null})}mark()}
 function set(on){on=!!on;if(Z().on===on)return;Z().on=on;if(!on)play(false);if(on)window.vpDock?.show('scroll');else window.vpDock?.layout();open();save()}
 /* another project opened: its settings (none, or 2.0.19's true / false: the first ones) */
 function load(z){doc=null;/* its songs are already in: nothing of the old text goes live */play(false);S.scroller={...(z&&typeof z==='object'?z:{}),ok:0};window.vpDock?.layout();open()}
 /* undo: what counts as a change, and back to it */
 const look=z=>({multi:!!z?.multi,sync:!!z?.sync,mk:num(z?.mk,.05,.95,.5)});
 function back(l){text(l.multi);sync(l.sync);Z().mk=l.mk;V.line(l.mk);tell();mark()}
 function sync(on){on=!!on;if(Z().sync===on)return;Z().sync=on;if(on&&doc)E.pl?follow():toLyric(live());mark();save();msg('Scrolling and lyrics: '+(on?'in sync':'each on its own'))}
 function text(multi){multi=!!multi;if(Z().multi===multi)return;Z().multi=multi;build();mark();save()}

 b.onclick=()=>set(!Z().on);
 addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))box.blur()},true);/* inputs and monitors keep the focus from moving by themselves */
 bar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
 bar.addEventListener('click',e=>{let x=e.target.closest('button');if(!x||x.disabled)return;if(x.dataset.out!==undefined){menu(x);return}if(x.dataset.text)text(x.dataset.text==='1');else VPK_BY[x.dataset.vps]?.run();box.focus({preventScroll:true})});
 box.addEventListener('wheel',e=>{e.preventDefault();move(Math.sign(e.deltaY)*Math.min(400,Math.abs(e.deltaY)*(e.deltaMode?40:1.2)))},{passive:false});
 box.addEventListener('pointerdown',e=>{if(!mk.contains(e.target))return;e.preventDefault();box.focus({preventScroll:true});mk.setPointerCapture(e.pointerId);
  const at=v=>{let r=box.getBoundingClientRect(),o=Z().mk,n=Math.max(.05,Math.min(.95,(v.clientY-r.top)/r.height)),y=cur();Z().mk=n;V.line(n);put(y+(n-o)*V.H);mk.style.top=n*100+'%';tell()},end=()=>{mk.removeEventListener('pointermove',at);mk.removeEventListener('pointerup',end);mk.removeEventListener('pointercancel',end);follow();mark();later()};
  mk.addEventListener('pointermove',at);mk.addEventListener('pointerup',end);mk.addEventListener('pointercancel',end)});

 /* the Scrolling Output */
 const page=()=>location.pathname.replace(/[^/]*$/,'')+'electron/scroll.html?output=1&scroll=1';
 window.vpOpenScrollOutput=function(){if(window.vpScreenBusy&&vpScreenBusy('scroll'))return;set(true);let w=window.open(page(),'VPresenterScrollOutput','popup=yes,width=1280,height=720');if(!w)msg('Could not open the Scrolling Output.')};
 window.vpScrollPage=page;
 function menu(x){let r=x.getBoundingClientRect(),it=[{label:'Open as a Window',act:()=>vpOpenScrollOutput()}];if(window.vpOpenWebOutput&&web)it.push({label:'Web Address…',act:()=>vpOpenWebOutput('scroll')});
  if(window.vpScreenMenu){it.push({sep:1});for(const s of vpScreenMenu('scroll'))if(s!=='-')it.push({label:(s.on&&s.on()?'✓ ':'')+s.label,hint:s.hint,disabled:!!(s.off&&s.off()),act:s.run})}vpMenu(r.left,r.bottom+4,it)}

 const after=(name,f)=>{let o=window[name];if(typeof o==='function')window[name]=function(){let r=o.apply(this,arguments);try{f()}catch(e){console.error('Scrolling mode:',e)}return r}};
 after('render',build);after('showLyric',()=>{if(!from&&Z().on&&Z().sync&&doc)toLyric(live())});

 const add=(id,label,f,get,setter)=>{vpkAdd(id,'SCROLLING',label,'any',null,f);if(get){VPK_BY[id].get=get;VPK_BY[id].set=setter}};
 add('lyrics.scroll','Scrolling mode (on / off)',()=>set(!Z().on),()=>Z().on,set);
 add('scroll.play','Play / pause the scrolling lyrics',()=>{set(true);play(!E.pl)},()=>E.pl,v=>{if(v)set(true);play(v)});
 add('scroll.slower','Slower',()=>go(Z().sp-1,E.dir));add('scroll.faster','Faster',()=>go(Z().sp+1,E.dir));
 add('scroll.top','Back to the top',()=>reset());
 add('scroll.multi','Regular / multilanguage',()=>text(!Z().multi),()=>Z().multi,text);
 add('scroll.sync','Sync with the lyrics (on / off)',()=>sync(!Z().sync),()=>Z().sync,sync);
 add('output.scroll','Scrolling Output',()=>vpOpenScrollOutput());
 if(!VPK_GROUPS.includes('SCROLLING'))VPK_GROUPS.splice(1,0,'SCROLLING');
 if(typeof vpkReindex==='function')try{vpkReindex()}catch(e){}

 /* Wireless Control: what a phone sees, and its buttons */
 function remote(){let z=Z(),m=z.on?vpMulti(song()):null;if(!z.on)return{on:false};let a=V.of(cur()),mu=!!m&&z.multi;return{on:true,play:E.pl,sp:z.sp*E.dir,has:!!m,multi:mu,sync:z.sync,at:cur()<V.yOf(0,0)?-1:a.p,ps:doc&&(mu||doc.named)?doc.ps:null,n:doc?.ps.length,gap:doc?.gap,st:sent}}
 function command(a,n){if(a==='scrollon'){set(n===1);return}set(true);
  if(a==='scrollplay')play(n===1);else if(a==='scrollspeed'){if(n)go(Math.min(9,Math.abs(n)),n<0?-1:1)}else if(a==='scrollmove')move(Math.max(-1000,Math.min(1000,n)),true);else if(a==='scrolltop')reset();
  else if(a==='scrollto'){if(doc&&n>=0&&n<doc.ps.length){put(V.yOf(n,0));tell();follow()}}else if(a==='scrollmulti')text(n===1);else if(a==='scrollsync')sync(n===1)}
 window.vpScroller={state:()=>({...Z(),play:E.pl,dir:E.dir,y:cur(),lyric:lyricAt(cur()),max:V.max(),doc}),view:V,set,load,look,back,play,go,move,reset,section,sync,text,toLyric,remote,command};
 mark();build()})();

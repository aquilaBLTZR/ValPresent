/* ===== 2.0.19 Scrolling mode =====
   Another way to show the lyric (S.scrollMode, the button above the output, command lyrics.scroll): the previous line above,
   the live one in the middle in its own look, the next one below; the other two plain white and faint (`near`). A line change
   glides the whole stack, in Animate in + Animate out time, instead of the lyric's own animation. It is a layer of its own
   (#vpScroll, after #outputText) in every window that shows the lyric: Project Output, Lyrics Output, Chroma Output and the
   web pages; never subtitles (Subtitle Output, Chroma Output's subtitle mode) or VJ Loop Output. #outputText goes on as
   ever behind it (hidden with `visibility` only: its opacity and frames drive the outputs and the subtitles).
   The main window sends `scroll` = state(): at once as `vp-scroll`, and in every `sync` (vpScrollMsg in the main script), so a
   page that opens later has it. Lines are kept by number, so a change moves the ones there and a jump scrolls past. */
(function(){
 const scr=$('#outputScreen'),out=$('#outputText');if(!scr||!out||isVJOutput)return;
 const main=!!VP141.ui,PICK=['font','bold','italic','color','colorEnd','gradient','glow','glowStrength','glowColor','outlineSize','outlineColor','shadow','shadowStrength','shadowColor','x','y','size'],NEAR=.8;
 const box=document.createElement('div'),trk=document.createElement('div');box.id='vpScroll';box.setAttribute('aria-hidden','true');trk.className='vps-track';box.append(trk);out.after(box);
 const LN=new Map();let cur=null,last=null,sentSig='',gotSig='';

 /* what to show (main window) */
 function state(look){let s=S.scrollMode?song():null;if(!s||!s.lines.length)return{on:0};
  let k=(S.playlistId||'')+'|'+S.song+'|'+s.name;if(!look&&lyricsHiding&&last&&last.on&&last.k===k)return{...last,v:0};/* the line going out stays until it is gone */
  let i=Math.max(0,Math.min(s.lines.length-1,pendingLyric!==null?pendingLyric:S.live)),from=look||pendingLyric!==null&&lyricLookPeek(i)||S.style,st={},t={};
  PICK.forEach(p=>{if(from[p]!==undefined)st[p]=from[p]});for(let n=i-2;n<=i+2;n++)if(n>=0&&n<s.lines.length)t[n]=formatOutputLyric(s.lines[n]);
  return{on:1,k,i,v:lyricsVisible&&!lyricsHiding?1:0,t,s:st,in:+S.style.inDur||0,out:+S.style.outDur||0}}

 /* one line's look: the rules of applyStyle, for one element */
 function dress(e,x){let f=e.querySelector('.lyric-face'),size=Math.max(0,Number(x.outlineSize)||0),r=size/42,ring=[],fl=[];
  Object.assign(e.style,{fontFamily:x.font,fontWeight:x.bold?'800':'400',fontStyle:x.italic?'italic':'normal',color:x.color,textShadow:'none',filter:'none',webkitTextStroke:'0 transparent'});
  if(size)for(let i=0;i<128;i++){let a=i*Math.PI/64;ring.push((Math.cos(a)*r).toFixed(4)+'em '+(Math.sin(a)*r).toFixed(4)+'em 0 '+(x.outlineColor||'#000000'))}
  if(x.glow&&x.glowStrength>0)fl.push('drop-shadow(0 0 '+Number(x.glowStrength)+'px '+x.glowColor+')');
  if(x.shadow&&x.shadowStrength>0)fl.push('drop-shadow(0 '+(2+size*.35).toFixed(1)+'px '+(Number(x.shadowStrength)+size*.5).toFixed(1)+'px '+x.shadowColor+')');
  let g=x.gradient?'linear-gradient(180deg,'+x.color+','+x.colorEnd+')':'',P={'--lyric-size':String(Math.max(50,Math.min(200,Number(x.size)||100))/100),'--lyric-outline-size':r+'em','--lyric-outline-color':x.outlineColor||'transparent','--lyric-outline-shadow':ring.join(',')||'none','--lyric-effect-filter':fl.join(' ')||'none','--lyric-face-background':g||'none','--lyric-face-color':x.color,'--lyric-face-fill':g?'transparent':x.color};
  for(let p in P)e.style.setProperty(p,P[p]);
  Object.assign(f.style,{filter:'',backgroundImage:g,backgroundClip:g?'text':'',webkitBackgroundClip:g?'text':'',webkitTextFillColor:g?'transparent':'',color:g?'transparent':x.color})}
 const plain=x=>({font:x.font,bold:x.bold,italic:x.italic,size:x.size,color:'#ffffff'});
 const redress=()=>LN.forEach(l=>{dress(l.p,plain(l.ps));dress(l.f,l.fs)});

 /* puts the lines around line i; `only`: just these, at once */
 function place(i,now,only){let ks=[...LN.keys()].sort((a,b)=>a-b),H=new Map(ks.map(n=>[n,LN.get(n).e.offsetHeight])),Y=new Map([[i,0]]),any=LN.get(i)||LN.get(ks[0]);if(!any)return;
  let gap=(parseFloat(getComputedStyle(any.p).fontSize)||24)*.75,e=-(H.get(i)||0)/2;
  for(let n of ks.filter(n=>n<i).reverse()){let h=H.get(n)*NEAR;e-=gap;Y.set(n,e-h/2);e-=h}
  e=(H.get(i)||0)/2;for(let n of ks.filter(n=>n>i)){let h=H.get(n)*NEAR;e+=gap;Y.set(n,e+h/2);e+=h}
  let set=[];for(let n of ks){if(only&&!only.has(n))continue;let l=LN.get(n),d=Math.abs(n-i);if(now||only){l.e.classList.add('still');set.push(l.e)}
   l.e.classList.toggle('now',d===0);l.e.classList.toggle('near',d===1);l.e.style.transform='translateY(calc(-50% + '+Y.get(n).toFixed(1)+'px)) scale('+(d?NEAR:1)+')'}
  if(set.length){void trk.offsetHeight;set.forEach(x=>x.classList.remove('still'))}}

 function line(n){let e=document.createElement('div');e.className='vps-line';e.innerHTML='<div class="screen-text vps-plain"><span class="lyric-face"></span></div><div class="screen-text vps-full"><span class="lyric-face"></span></div>';trk.append(e);let l={e,p:e.firstChild,f:e.lastChild,ps:null,fs:null};LN.set(n,l);return l}
 function apply(m){
  if(isChromaWindow&&(isSubtitlePage||S.chromaGotham))m={on:0};
  document.body.classList.toggle('vp-scroll-on',!!m.on);
  if(!m.on){cur=null;LN.clear();trk.textContent='';box.classList.remove('vis');return}
  let was=cur,other=!!was&&was.k!==m.k,now=!was||!was.v||other,made=new Set(),d=Math.max(250,Math.min(1600,m.in+m.out));cur=m;
  if(other){LN.clear();trk.textContent='';if(was.v&&m.v)trk.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease'})}
  box.style.setProperty('--vps-d',d+'ms');box.style.setProperty('--vps-f',(m.v?m.in:m.out)+'ms');trk.style.left=Math.max(-40,Math.min(40,Number(m.s.x)||0))+'%';trk.style.top=Math.max(-40,Math.min(40,Number(m.s.y)||0))+'%';
  for(let q in m.t){let n=+q,l=LN.get(n),fresh=!l;if(fresh){l=line(n);made.add(n)}
   if(l.p.dataset.lyric!==m.t[q]){setLyricText(l.p,m.t[q]);setLyricText(l.f,m.t[q])}
   l.ps=m.s;dress(l.p,plain(m.s));if(fresh||n===m.i||!was||n!==was.i){l.fs=m.s;dress(l.f,m.s)}}
  if(!now&&made.size&&was.i!==m.i)place(was.i,true,made);/* new lines come from where they would have been */
  place(m.i,now);box.classList.toggle('vis',!!m.v);
  let gone=[...LN.keys()].filter(n=>!(n in m.t));if(gone.length)setTimeout(()=>gone.forEach(n=>{if(cur&&!(n in cur.t)&&LN.has(n)){LN.get(n).e.remove();LN.delete(n)}}),now?0:d+60)}
 const again=()=>{if(cur)place(cur.i,true)};
 new ResizeObserver(again).observe(scr);try{document.fonts.addEventListener('loadingdone',again)}catch(e){}
 const after=(name,f)=>{let o=window[name];if(typeof o==='function')window[name]=function(){let r=o.apply(this,arguments);try{f()}catch(e){console.error('Scrolling mode:',e)}return r}};

 if(!main){/* outputs */
  const got=m=>{let s=JSON.stringify(m)+!!S.chromaGotham;if(s===gotSig)return;gotSig=s;try{apply(m)}catch(e){console.error('Scrolling mode:',e)}};
  after('applyStyle',redress);after('applyLyricPosition',redress);
  if(isChromaWindow){let o=window.receiveChromaMessage;window.receiveChromaMessage=function(d){if(d&&d.type==='vp-scroll'){got(d.scroll);return}let r=o.apply(this,arguments);
   if(d&&d.scroll)got(d.scroll);else if(d&&d.type==='sync'&&d.visible===false&&cur&&cur.v){gotSig='';apply({...cur,v:0})}/* vPresenter went away */return r}}
  else if(isOutputWindow&&outputBus)outputBus.addEventListener('message',e=>{if(e.data&&e.data.scroll)got(e.data.scroll)});
  return}

 function sync(){if(window.__pro&&window.__pro.staging)return;/* Pro: S.style is Preview's look now, not Output's */let m=state(),s=JSON.stringify(m);if(s===sentSig)return;sentSig=s;last=m;apply(m);if(!vpBooted)return;
  for(let b of [outputBus,chromaBus])try{if(b)b.postMessage({type:'vp-scroll',scroll:m})}catch(e){}}
 window.vpScroll={state,sync};
 after('applyLyricPosition',redress);after('applyStyle',()=>{redress();sync()});['renderScreens','renderLyricsVisibility','showLyric'].forEach(n=>after(n,sync));

 const b=document.createElement('button');b.type='button';b.id='scrollModeButton';b.className='toggle';b.innerHTML=vpIcon('scroll',14)+'<span>SCROLLING MODE</span>';document.body.classList.add('vps-ui');scr.parentElement.append(b);
 function mark(){let on=!!S.scrollMode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.title='Scrolling mode: '+(on?'ON. The previous and the next lyric show faintly above and below the current one.':'OFF. Turn on to show the previous and the next lyric faintly above and below the current one.')}
 function set(v){v=!!v;if(!!S.scrollMode===v)return;S.scrollMode=v;mark();sync();save();proPv();msg('Scrolling mode '+(v?'on':'off'))}
 b.onclick=()=>set(!S.scrollMode);
 vpkAdd('lyrics.scroll','LYRICS','Scrolling mode (on / off)','any',null,()=>set(!S.scrollMode));VPK_BY['lyrics.scroll'].get=()=>!!S.scrollMode;VPK_BY['lyrics.scroll'].set=set;
 if(typeof vpkReindex==='function')try{vpkReindex()}catch(e){}
 mark();sync()})();

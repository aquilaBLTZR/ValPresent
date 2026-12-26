/* ===== 2.0.17 Hidden lyrics =====
   1. While the lyrics are hidden, the operator's stage shows the live lyric at 30% (#vpGhost), so its place, size and look
      can be set before it shows. It is an element of its own in the main window: the lyric itself (#outputText), whose
      opacity and animations drive the outputs, is left alone, and no output has it. With the operator's preview on (the
      stage shows Project Output) it is laid out at the output's own size and scaled onto the picture (vpGhostFit).
   2. Show by itself (S.autoShow, the icon after SHOW / HIDE, command lyrics.auto): hidden lyrics show again when another
      lyric is chosen. While a line is still going out, the new one waits for it (`want`). Choosing the live line itself
      (its row, the phone, First / Last lyric: vpPickLyric) shows it too; opening a song does not. */
(function(){
 if(!VP141.ui)return;const scr=$('#outputScreen'),out=$('#outputText'),body=document.body;if(!scr||!out)return;
 const box=document.createElement('div'),txt=document.createElement('div');box.id='vpGhost';box.setAttribute('aria-hidden','true');
 txt.className='screen-text';txt.innerHTML='<span class="lyric-face"></span>';box.append(txt);out.after(box);
 function paint(){let on=!!song()&&(!lyricsVisible||lyricsHiding);
  if(on){let t=out.querySelector('.lyric-face')?.textContent||'';if(txt.dataset.lyric!==t)setLyricText(txt,t);if(!box.classList.contains('on'))fit()}
  box.classList.toggle('on',on)}
 function fit(){let P=window.vpProxy;if(!body.classList.contains('vp-proxy-on')||!P){if(box.classList.contains('px')){box.classList.remove('px');box.removeAttribute('style')}return}
  let r=curRes(),g=P.geo,W=1920,H=1080,pad=38.4,cw=scr.clientWidth,ch=scr.clientHeight;
  if(r){W=r.w;H=r.h;pad=r.w*.02}else if(g&&g.s){W=g.s[2];H=g.s[3];pad=g.w*.02}
  if(!(W>0&&H>0&&cw>0&&ch>0))return;let sx=cw/W,sy=ch/H;if(!(r&&S.outStretch===true))sx=sy=Math.min(sx,sy);
  box.classList.add('px');Object.assign(box.style,{width:W+'px',height:H+'px',padding:pad+'px',transform:'translate('+((cw-W*sx)/2).toFixed(2)+'px,'+((ch-H*sy)/2).toFixed(2)+'px) scale('+sx.toFixed(5)+','+sy.toFixed(5)+')'})}
 window.vpGhostFit=fit;new ResizeObserver(fit).observe(scr);new MutationObserver(fit).observe(body,{attributes:true,attributeFilter:['class']});
 const wrap=(name,f)=>{let o=window[name];window[name]=function(){return f.call(this,o,arguments)}};
 wrap('renderScreens',function(o,a){let r=o.apply(this,a);paint();return r});

 let want=false;
 wrap('renderLyricsVisibility',function(o,a){let r=o.apply(this,a);
  if(want&&!lyricsHiding){want=false;if(!lyricsVisible&&S.autoShow&&song())showLyrics()}
  paint();return r});
 wrap('cancelLyricMotion',function(o,a){want=false;return o.apply(this,a)});
 wrap('hideLyrics',function(o,a){want=false;return o.apply(this,a)});$('#hideLyricsButton').onclick=()=>hideLyrics();
 wrap('showLyric',function(o,a){let hidden=!lyricsVisible&&!lyricsHiding,was=S.live,r=o.apply(this,a);
  if(S.autoShow&&S.live!==was){if(lyricsHiding)want=true;else if(hidden&&!lyricsVisible)showLyrics()}
  return r});
 window.vpPickLyric=i=>{if(S.autoShow&&song()?.lines.length&&i===S.live&&pendingLyric===null&&(!lyricsVisible||lyricsHiding))showLyrics();else showLyric(i)};
 $('#lyriclist').addEventListener('click',e=>{if(e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('.lyric-loop-badge i,.lyric-look i'))return;
  let t=e.target.closest('.lyric');if(t&&Number(t.dataset.line)===S.live)vpPickLyric(S.live)},true);

 const b=document.createElement('button');b.type='button';b.id='autoShowButton';b.innerHTML=vpIcon('autoshow',14);b.setAttribute('aria-label','Show by itself');$('#hideLyricsButton').after(b);
 function mark(){let on=!!S.autoShow;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));b.title='Show by itself: '+(on?'ON. Hidden lyrics show again when you go to another lyric.':'OFF. Turn on to show hidden lyrics again when you go to another lyric.')}
 function set(v){v=!!v;if(!!S.autoShow===v)return;S.autoShow=v;if(!v)want=false;mark();save();msg(v?'Hidden lyrics show again on the next lyric':'Hidden lyrics stay hidden until SHOW')}
 b.onclick=()=>set(!S.autoShow);
 vpkAdd('lyrics.auto','LYRICS','Show by itself on a new lyric (on / off)','any',null,()=>set(!S.autoShow));VPK_BY['lyrics.auto'].get=()=>!!S.autoShow;VPK_BY['lyrics.auto'].set=set;
 if(typeof vpkReindex==='function')try{vpkReindex()}catch(e){}
 mark();applyStyle();fit();paint()})();

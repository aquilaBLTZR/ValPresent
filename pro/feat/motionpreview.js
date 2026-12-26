/* ===== 1.4.1: lyric animation choices show a letter "A" doing the animation instead of words. At rest each tile is a still hint
   (ghost trail for direction, blur, zoom marks); the motion plays only while the tile is hovered or right after a click, so nothing
   runs in the background. Names stay in the tooltips and next to each caption. ===== */
const VP_MOTION_NAMES={FADE:'Fade',POP:'Pop',ASCEND:'Ascend',DESCEND:'Descend',LEFT:'Left',RIGHT:'Right',BLUR:'Blur','BLUR ASCEND':'Blur ascend','BLUR DESCEND':'Blur descend','BLUR LEFT':'Blur left','BLUR RIGHT':'Blur right',FULL:'Full line',WORD:'Word by word',CHARACTER:'Letter by letter',STILL:'Still','ZOOM IN':'Zoom in','ZOOM OUT':'Zoom out',WAVE:'Wave','TRACKING IN':'Tracking in','TRACKING OUT':'Tracking out'};
const VP_MOTION_TIPS={LEFT:{in:'Starts on the right and moves left',out:'Leaves to the left'},RIGHT:{in:'Starts on the left and moves right',out:'Leaves to the right'},ASCEND:{in:'Rises into place',out:'Leaves upward'},DESCEND:{in:'Drops into place',out:'Leaves downward'},'TRACKING IN':{in:'Spread letters close in to the line',out:'The letters close in as they fade'},'TRACKING OUT':{in:'Gathered letters spread out to the line',out:'The letters spread out as they fade'},WAVE:'Ripples like water'};
/* hidden state of the letter for a motion value: entering starts here, leaving ends here. dx: how far the letter is from the
   middle, in px (Tracking moves it by a part of that, as on the output) */
function vpMotionHidden(v,phase,dx){let d=v.replace('BLUR','').trim(),t={opacity:0},x=0,y=0;if(d==='ASCEND')y=phase==='in'?40:-40;else if(d==='DESCEND')y=phase==='in'?-40:40;else if(d==='LEFT')x=phase==='in'?60:-60;else if(d==='RIGHT')x=phase==='in'?-60:60;let tr=[];if(x||y)tr.push('translate('+x+'%,'+y+'%)');if(v==='POP')tr.push('scale(.45)');if(dx&&v.startsWith('TRACKING '))tr.push('translateX('+(((v==='TRACKING IN')===(phase==='in')?.45:-.3)*dx).toFixed(1)+'px)');if(tr.length)t.transform=tr.join(' ');if(v.startsWith('BLUR'))t.filter='blur(3px)';return t}
function vpCssProps(o){return Object.entries(o).map(([k,v])=>k+':'+v).join(';')}
(function(){if(!VP141.ui)return;let box=$('#lyricMotionControls');if(!box)return;
 /* the transition editor sits right under LYRIC POSITION, above FONT, for quicker access */
 let fontSet=$('#font')?.closest('.setting');if(fontSet&&fontSet.parentNode===box.parentNode&&fontSet.compareDocumentPosition(box)&Node.DOCUMENT_POSITION_FOLLOWING)box.after(fontSet);
 const MOT=['FADE','POP','ASCEND','DESCEND','LEFT','RIGHT','BLUR','BLUR ASCEND','BLUR DESCEND','BLUR LEFT','BLUR RIGHT'],key=v=>v.replace(/\s+/g,'-').toLowerCase();
 let css='';
 MOT.forEach(v=>['in','out'].forEach(ph=>{let hid=vpCssProps(vpMotionHidden(v,ph)),show='opacity:1;transform:none;filter:none',name='mp-'+ph+'-'+key(v);
  if(v==='POP'&&ph==='in')css+='@keyframes '+name+'{0%{'+hid+'}30%{opacity:1;transform:scale(1.12)}42%{transform:scale(.95)}52%,80%{'+show+'}92%,100%{opacity:0}}';
  else if(v==='POP')css+='@keyframes '+name+'{0%,22%{'+show+'}32%{opacity:1;transform:scale(1.12)}62%,84%{'+hid+'}85%{opacity:0;transform:none;filter:none}100%{'+show+'}}';
  else if(ph==='in')css+='@keyframes '+name+'{0%{'+hid+'}48%,80%{'+show+'}92%,100%{opacity:0}}';
  else css+='@keyframes '+name+'{0%,22%{'+show+'}66%,84%{'+hid+'}85%{opacity:0;transform:none;filter:none}100%{'+show+'}}';
  css+='.mp-tile[data-mp="'+ph+'-'+key(v)+'"]:is(:hover,:focus-visible,.mp-play) .mp-a{animation:'+name+' 1.7s cubic-bezier(.22,.8,.3,1) infinite}'}));
 /* still hints */
 MOT.forEach(v=>['in','out'].forEach(ph=>{let d=v.replace('BLUR','').trim(),g=null;if(d==='ASCEND')g=ph==='in'?'translate(0,42%)':'translate(0,-42%)';else if(d==='DESCEND')g=ph==='in'?'translate(0,-42%)':'translate(0,42%)';else if(d==='LEFT')g=ph==='in'?'translate(58%,0)':'translate(-58%,0)';else if(d==='RIGHT')g=ph==='in'?'translate(-58%,0)':'translate(58%,0)';let sel='.mp-tile[data-mp="'+ph+'-'+key(v)+'"]';if(g)css+=sel+' .mp-stage>.mp-ghost{display:flex;transform:'+g+'}';if(v.startsWith('BLUR'))css+=sel+' .mp-stage>.mp-ghost{display:flex;filter:blur(1.6px)}'+sel+':not(:hover):not(.mp-play) .mp-a{filter:blur(.5px)}';if(v==='FADE')css+=sel+':not(:hover):not(.mp-play) .mp-a{opacity:.55}';if(v==='POP')css+=sel+' .mp-stage>.mp-ring{display:block}'}));
 let st=document.createElement('style');st.id='vpMotionPreviewCss';st.textContent=css;document.head.append(st);
 box.classList.add('mp-on');
 all('#lyricMotionControls [data-motion]').forEach(b=>{let kind=b.dataset.motion,v=b.dataset.value,ph=kind==='out'||kind==='revealOut'?'out':'in',name=VP_MOTION_NAMES[v]||v,tip=typeof VP_MOTION_TIPS[v]==='string'?VP_MOTION_TIPS[v]:(VP_MOTION_TIPS[v]&&VP_MOTION_TIPS[v][ph])||'';
  b.classList.add('mp-tile');b.title=name+(tip?' — '+tip:'');b.setAttribute('aria-label',(kind.startsWith('reveal')?'Reveal ':kind==='movement'?'Movement ':'Transition '+ph+' ')+name);
  if(v.startsWith('TRACKING ')){b.dataset.mp=ph+'-'+key(v);b.innerHTML='<span class="mp-stage mp-word mp-trk" style="--k:'+((v==='TRACKING IN')===(ph==='in')?6:-4)+'">'+['A','B','C'].map((c,i)=>'<span class="mp-l" style="--d:'+(i-1)+'">'+c+'</span>').join('')+'</span>'}
  else if(v==='WAVE'){b.dataset.mp='mv-wave';b.innerHTML='<span class="mp-stage mp-word">'+['A','B','C'].map((c,i)=>'<span class="mp-l" style="--i:'+i+'">'+c+'</span>').join('')+'</span>'}
  else if(kind==='in'||kind==='out'){b.dataset.mp=ph+'-'+key(v);b.innerHTML='<span class="mp-stage"><span class="mp-ghost">A</span><span class="mp-ring"></span><span class="mp-a">A</span></span>'}
  else if(kind==='revealIn'||kind==='revealOut'){b.dataset.mp='rv-'+ph+'-'+v.toLowerCase();let g=v==='WORD'?[0,0,1]:v==='CHARACTER'?[0,1,2]:[0,0,0];b.innerHTML='<span class="mp-stage mp-word">'+['A','B','C'].map((c,i)=>'<span class="mp-l'+(v==='WORD'&&i===2?' mp-gap':'')+'" style="--i:'+g[i]+'">'+c+'</span>').join('')+'</span>'}
  else if(kind==='movement'){b.dataset.mp='mv-'+key(v);b.innerHTML='<span class="mp-stage"><span class="mp-frame"></span><span class="mp-a">A</span></span>'}
  b.addEventListener('click',()=>{b.classList.remove('mp-play');void b.offsetWidth;b.classList.add('mp-play');clearTimeout(b.__mpT);b.__mpT=setTimeout(()=>b.classList.remove('mp-play'),1700)})});
 /* the chosen name next to each caption */
 all('#lyricMotionControls .caption').forEach(c=>{let grid=c.nextElementSibling;if(!grid||!grid.classList.contains('choices'))return;let n=document.createElement('em');n.className='mp-name';c.querySelector('span')?.after(n);grid.classList.add('mp-grid');grid.__mpName=n});
 const paint=()=>all('#lyricMotionControls .mp-grid').forEach(g=>{let on=g.querySelector('.choice.on');if(g.__mpName)g.__mpName.textContent=on?(VP_MOTION_NAMES[on.dataset.value]||on.dataset.value):''});
 let orig=window.renderLyricMotionControls;window.renderLyricMotionControls=function(){orig.apply(this,arguments);paint()};paint()})();

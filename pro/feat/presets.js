/* ===== 1.4.1: Lyric presets. 100 looks (font, weight, colour or gradient, glow, outline, shadow — position and size are kept) and
   80 animation combinations (transition in/out, reveal in/out, movement — speed is not part of a preset: clicking one shows the
   in / out speed sliders). Tiles preview themselves; animation tiles play only while hovered. The expand button opens a big preset view (#vpPreBrowser):
   16:9 tiles that show the current lyric line in each look, and the animations played large.
   2.0.16: MY PRESETS (S.myPresets {t: text, m: animation}, each {id, n, v}): the look or the animation in use saved under a
   name, for every song and project. Any tile can be dragged onto a lyric (application/x-vp-preset; the main script's
   lyricLooks): it is used from that lyric on. A click changes what the live lyric uses. ===== */
/* [name, font, bold, italic, colour, gradient end or '', glow [strength,colour] or 0, outline [size,colour] or 0, shadow [strength,colour] or 0] */
const VP_STYLE_PRESETS=[
['Clean White','Montserrat',1,0,'#ffffff','',0,0,0],['Soft Shadow','Montserrat',1,0,'#ffffff','',0,0,[10,'#000000']],['Broadcast','Inter',1,0,'#ffffff','',0,[2,'#000000'],[8,'#000000']],['Bold Outline','Poppins',1,0,'#ffffff','',0,[3,'#000000'],0],['Roboto Clean','Roboto',1,0,'#ffffff','',0,0,[6,'#000000']],
['Arial Classic','Arial',1,0,'#ffffff','',0,0,[8,'#000000']],['Night Glow','Montserrat',1,0,'#ffffff','',[12,'#69b7ff'],0,0],['Heaven Blue','Poppins',1,0,'#ffffff','',[18,'#3aa0ff'],0,[6,'#001a33']],['Ice','Inter',1,0,'#e8f6ff','',[10,'#9fd8ff'],0,0],['Ocean','Montserrat',1,0,'#ffffff','#5ec8ff',0,0,[8,'#00121f']],
['Sunrise','Poppins',1,0,'#fff3b0','#ff9a3c',0,0,[8,'#2a1200']],['Golden Hour','Cinzel',1,0,'#f6d27a','',0,0,[10,'#000000']],['Royal Gold','Cinzel',1,0,'#fff1c1','#d4a437',[8,'#8a5a00'],0,[6,'#000000']],['Majesty','Cinzel',1,0,'#ffffff','',[10,'#ffd26a'],0,0],['Cathedral','Playfair Display',1,0,'#ffffff','',0,0,[12,'#000000']],
['Grace Serif','Playfair Display',0,1,'#fff8ec','',0,0,[8,'#000000']],['Psalm','Georgia',0,0,'#ffffff','',0,0,[8,'#000000']],['Scripture','Times New Roman',1,0,'#fffaf0','',0,0,[6,'#000000']],['Elegant Script','Great Vibes',0,0,'#fff6d8','',[8,'#ffe9b0'],0,0],['Wedding Script','Allura',0,0,'#ffffff','',0,0,[8,'#000000']],
['Tangerine Gold','Tangerine',1,0,'#f7d58b','',0,0,[10,'#000000']],['Dancing Light','Dancing Script',1,0,'#ffffff','',[10,'#ffd9a0'],0,0],['Lavender','Montserrat',1,0,'#ffffff','#c9a7ff',[8,'#7c4dff'],0,0],['Rose','Poppins',1,0,'#ffffff','#ff8fb1',0,0,[8,'#2b0010']],['Mint','Inter',1,0,'#eafff4','',[10,'#3ee0a0'],0,0],
['Forest','Montserrat',1,0,'#e9ffd9','',0,[2,'#0b2a12'],[6,'#000000']],['Fire','Poppins',1,0,'#ffe27a','#ff4b2b',[10,'#ff6a00'],0,0],['Ember','Montserrat',1,0,'#ffb36b','',[14,'#ff5500'],0,[6,'#000000']],['Neon Cyan','Montserrat',1,0,'#e6fdff','',[20,'#00e5ff'],0,0],['Neon Pink','Poppins',1,0,'#ffe6f7','',[20,'#ff2bd6'],0,0],
['Neon Lime','Inter',1,0,'#f3ffe0','',[18,'#8cff1a'],0,0],['Electric','Roboto',1,0,'#ffffff','#7aa7ff',[14,'#3d6bff'],0,0],['Stage Yellow','Montserrat',1,0,'#ffdf59','',0,[2,'#000000'],0],['Concert','Poppins',1,0,'#ffffff','',[10,'#ffffff'],[3,'#1d1d1d'],0],['Midnight','Montserrat',1,0,'#cfe3ff','',0,0,[14,'#000814']],
['Moonlight','Playfair Display',1,0,'#eef3ff','',[12,'#a9c4ff'],0,0],['Silver','Cinzel',1,0,'#ffffff','#aab4c3',0,0,[8,'#000000']],['Sapphire','Montserrat',1,0,'#dff1ff','#2f7bff',[8,'#0a3d91'],0,0],['Emerald','Cinzel',1,0,'#eafff2','#2fbf71',0,0,[8,'#001a0c']],['Ruby','Playfair Display',1,0,'#ffe8ec','#e0304e',0,0,[10,'#1a0005']],
['Amber Serif','Georgia',1,0,'#ffcf70','',0,0,[10,'#000000']],['Soft Cream','Poppins',0,0,'#fff4e0','',0,0,[6,'#000000']],['Light Italic','Montserrat',0,1,'#ffffff','',0,0,[8,'#000000']],['Dark Text','Montserrat',1,0,'#000000','',[10,'#ffffff'],0,0],['Blue Outline','Inter',1,0,'#ffffff','',0,[4,'#0057b8'],0],
['Sky Outline','Poppins',1,0,'#ffffff','',[8,'#59a8ff'],[2,'#1e6fd9'],0],['Dawn','Playfair Display',0,1,'#ffffff','#ffd1a1',[8,'#ff9f5a'],0,0],['Peace','Georgia',0,1,'#ecf7ff','',[10,'#8ec9ff'],0,0],['Glory','Cinzel',1,0,'#ffffff','#ffd36b',[16,'#ffb200'],0,0],['Hope','Montserrat',1,0,'#ffffff','#9be7ff',[12,'#36c6ff'],0,[6,'#00111c']]];
/* 1.4.1: 50 more style looks built around 25 more typefaces (loaded with the others from Google Fonts; listed in Font) */
VP_STYLE_PRESETS.push(
['Bold Banner','Oswald',1,0,'#ffffff','',0,0,[10,'#000000']],['Tall Gold','Oswald',1,0,'#ffd76a','',0,[2,'#2a1a00'],0],['Headline','Bebas Neue',0,0,'#ffffff','',0,0,[12,'#000000']],['Billboard','Bebas Neue',0,0,'#ffe14d','',0,[3,'#000000'],0],['Neon Sign','Bebas Neue',0,0,'#f2fbff','',[22,'#00c8ff'],0,0],
['Raleway Light','Raleway',0,0,'#ffffff','',0,0,[8,'#000000']],['Raleway Glow','Raleway',1,0,'#ffffff','',[14,'#9ac8ff'],0,0],['Lato Clean','Lato',1,0,'#ffffff','',0,0,[6,'#000000']],['Lato Outline','Lato',1,0,'#ffffff','',0,[3,'#123a6b'],0],['Open Air','Open Sans',1,0,'#ffffff','#bfe6ff',0,0,[8,'#001522']],
['Open Sans Bold','Open Sans',1,0,'#ffffff','',0,[2,'#000000'],[6,'#000000']],['Friendly','Nunito',1,0,'#ffffff','',0,0,[8,'#1a1a2e']],['Soft Peach','Nunito',1,0,'#ffe3cf','#ffb38a',0,0,[6,'#2a1000']],['Breeze','Quicksand',1,0,'#e9fbff','',[10,'#7fdcff'],0,0],['Quick Mint','Quicksand',1,0,'#ffffff','#9cf5c9',0,0,[6,'#00170d']],
['Vintage Poster','Josefin Sans',1,0,'#fff2d6','',0,0,[10,'#1c1100']],['Josefin Sky','Josefin Sans',1,0,'#ffffff','#8ec5ff',[8,'#2a6fd6'],0,0],['Impact Bold','Anton',0,0,'#ffffff','',0,[3,'#000000'],[8,'#000000']],['Red Anthem','Anton',0,0,'#ffffff','#ff5a5a',0,0,[10,'#1a0000']],['Rounded','Comfortaa',1,0,'#ffffff','',0,0,[8,'#000000']],
['Bubble Blue','Comfortaa',1,0,'#ffffff','',[12,'#4aa3ff'],[2,'#0d3b7a'],0],['Retro','Righteous',0,0,'#ffe66d','#ff8c42',0,0,[8,'#1a0b00']],['Arcade','Righteous',0,0,'#e6fffd','',[18,'#00ffd0'],0,0],['Merriweather','Merriweather',1,0,'#ffffff','',0,0,[10,'#000000']],['Parchment','Merriweather',0,1,'#f7e7c4','',0,0,[8,'#1a1000']],
['Lora Classic','Lora',1,0,'#fffaf0','',0,0,[8,'#000000']],['Lora Italic','Lora',0,1,'#ffffff','#ffe0b5',0,0,[6,'#000000']],['Garamond','Cormorant Garamond',1,0,'#ffffff','',0,0,[10,'#000000']],['Candlelight','Cormorant Garamond',1,1,'#ffe7b3','',[12,'#ffb347'],0,0],['Old Book','EB Garamond',0,0,'#fff4dc','',0,0,[8,'#000000']],
['Hymnal','EB Garamond',1,0,'#ffffff','',0,[1,'#2b2b2b'],[6,'#000000']],['Baskerville','Libre Baskerville',1,0,'#ffffff','',0,0,[8,'#000000']],['Blue Psalter','Libre Baskerville',0,1,'#e8f2ff','#9cc3ff',0,0,[8,'#000a1a']],['Display Serif','Abril Fatface',0,0,'#ffffff','',0,0,[12,'#000000']],['Velvet','Abril Fatface',0,0,'#ffd9e6','#ff7aa8',0,0,[10,'#1a0010']],
['Editorial','DM Serif Display',0,0,'#ffffff','',0,0,[10,'#000000']],['Gilded Serif','DM Serif Display',0,1,'#ffeab0','#d9a440',[6,'#7a5200'],0,0],['Marble','Marcellus',0,0,'#f4f6fa','#c4cbd6',0,0,[8,'#000000']],['Temple','Marcellus',0,0,'#ffffff','',[12,'#ffe29a'],0,0],['Crown','Cinzel Decorative',1,0,'#ffe9a8','#e0a93b',[10,'#9a6a00'],0,[6,'#000000']],
['Ornate White','Cinzel Decorative',0,0,'#ffffff','',0,0,[10,'#000000']],['Joyful','Pacifico',0,0,'#ffffff','',0,0,[8,'#000000']],['Sunny Script','Pacifico',0,0,'#fff2a8','#ffb13b',0,0,[8,'#2a1500']],['Satin Script','Satisfy',0,0,'#ffffff','',[10,'#ffd6f0'],0,0],['Parisienne','Parisienne',0,0,'#fff6e6','',0,0,[8,'#000000']],
['Rose Script','Parisienne',0,0,'#ffe3ea','',[12,'#ff8fb1'],0,0],['Brush','Kaushan Script',0,0,'#ffffff','',0,0,[10,'#000000']],['Fire Brush','Kaushan Script',0,0,'#ffe27a','#ff6a2b',[8,'#ff5500'],0,0],['Handwritten','Caveat',1,0,'#ffffff','',0,0,[8,'#000000']],['Chalk','Caveat',1,0,'#f0f4f8','',0,[1,'#3a3f47'],0]);
/* [name, in, reveal in, out, reveal out, movement] */
const VP_MOTION_PRESETS=[
['Simple Fade','FADE','FULL','FADE','FULL','STILL'],['Gentle Rise','ASCEND','FULL','ASCEND','FULL','STILL'],['Soft Fall','DESCEND','FULL','DESCEND','FULL','STILL'],['Pop In','POP','FULL','FADE','FULL','STILL'],['Dream Blur','BLUR','FULL','BLUR','FULL','STILL'],
['Slow Push','FADE','FULL','FADE','FULL','ZOOM IN'],['Pull Back','FADE','FULL','FADE','FULL','ZOOM OUT'],['Word Fade','FADE','WORD','FADE','WORD','STILL'],['Typewriter','FADE','CHARACTER','FADE','FULL','STILL'],['Letter Rise','ASCEND','CHARACTER','ASCEND','CHARACTER','STILL'],
['Word Rise','ASCEND','WORD','FADE','FULL','STILL'],['Word Drop','DESCEND','WORD','DESCEND','WORD','STILL'],['Letter Drop','DESCEND','CHARACTER','FADE','FULL','STILL'],['Pop Words','POP','WORD','POP','WORD','STILL'],['Pop Letters','POP','CHARACTER','FADE','FULL','STILL'],
['Sweep Left','LEFT','FULL','LEFT','FULL','STILL'],['Sweep Right','RIGHT','FULL','RIGHT','FULL','STILL'],['Word Slide','LEFT','WORD','LEFT','WORD','STILL'],['Letter Slide','RIGHT','CHARACTER','FADE','FULL','STILL'],['Return','LEFT','FULL','RIGHT','FULL','STILL'],
['Blur Rise','BLUR ASCEND','FULL','BLUR ASCEND','FULL','STILL'],['Blur Fall','BLUR DESCEND','FULL','BLUR DESCEND','FULL','STILL'],['Blur Sweep Left','BLUR LEFT','FULL','BLUR LEFT','FULL','STILL'],['Blur Sweep Right','BLUR RIGHT','FULL','BLUR RIGHT','FULL','STILL'],['Focus Words','BLUR','WORD','BLUR','WORD','STILL'],
['Focus Letters','BLUR','CHARACTER','BLUR','CHARACTER','STILL'],['Mist Words','BLUR ASCEND','WORD','BLUR','FULL','STILL'],['Mist Letters','BLUR RIGHT','CHARACTER','BLUR','FULL','ZOOM IN'],['Cinematic','BLUR','FULL','BLUR','FULL','ZOOM IN'],['Cinematic Words','BLUR','WORD','FADE','FULL','ZOOM IN'],
['Heaven','BLUR ASCEND','FULL','ASCEND','FULL','ZOOM IN'],['Grace','FADE','WORD','BLUR','FULL','ZOOM IN'],['Breath','FADE','FULL','BLUR','FULL','ZOOM OUT'],['Storyteller','FADE','CHARACTER','FADE','CHARACTER','ZOOM IN'],['Rise and Fade','ASCEND','FULL','FADE','FULL','STILL'],
['Fade and Rise','FADE','FULL','ASCEND','FULL','STILL'],['Drop and Lift','DESCEND','FULL','ASCEND','FULL','STILL'],['Lift and Drop','ASCEND','WORD','DESCEND','WORD','STILL'],['Pop and Blur','POP','FULL','BLUR','FULL','STILL'],['Pop Rise','POP','WORD','ASCEND','FULL','STILL'],
['Wave','ASCEND','CHARACTER','DESCEND','CHARACTER','STILL'],['Ripple','BLUR ASCEND','CHARACTER','BLUR DESCEND','CHARACTER','STILL'],['Slide Through','RIGHT','WORD','RIGHT','WORD','STILL'],['Letters Away','FADE','FULL','LEFT','CHARACTER','STILL'],['Words Away','FADE','FULL','ASCEND','WORD','STILL'],
['Scatter','POP','CHARACTER','BLUR','CHARACTER','STILL'],['Glide','BLUR LEFT','WORD','BLUR LEFT','WORD','ZOOM OUT'],['Drift','BLUR RIGHT','FULL','BLUR RIGHT','FULL','ZOOM OUT'],['Daybreak','BLUR ASCEND','WORD','BLUR ASCEND','WORD','ZOOM IN'],['Whisper','BLUR DESCEND','WORD','FADE','WORD','STILL']];
/* 2.0.16: 30 more, with Tracking In / Out and Wave */
VP_MOTION_PRESETS.push(
['Gather','TRACKING IN','FULL','FADE','FULL','STILL'],['Open Wide','TRACKING OUT','FULL','FADE','FULL','STILL'],['Close In','TRACKING IN','FULL','TRACKING IN','FULL','STILL'],['Expand','TRACKING OUT','FULL','TRACKING OUT','FULL','STILL'],['Gather and Release','TRACKING IN','FULL','TRACKING OUT','FULL','STILL'],
['Release and Gather','TRACKING OUT','FULL','TRACKING IN','FULL','STILL'],['Title Card','TRACKING IN','FULL','FADE','FULL','ZOOM IN'],['Movie Opening','TRACKING OUT','FULL','FADE','FULL','ZOOM IN'],['Epic Title','TRACKING OUT','FULL','BLUR','FULL','ZOOM IN'],['Far Horizon','TRACKING IN','FULL','TRACKING OUT','FULL','ZOOM OUT'],
['Soft Gather','TRACKING IN','FULL','BLUR','FULL','STILL'],['Gather Words','TRACKING IN','WORD','FADE','WORD','STILL'],['Blur and Spread','BLUR','FULL','TRACKING OUT','FULL','STILL'],['Rise and Spread','ASCEND','FULL','TRACKING OUT','FULL','STILL'],['Gather and Rise','TRACKING IN','FULL','ASCEND','FULL','STILL'],
['Still Waters','FADE','FULL','FADE','FULL','WAVE'],['Deep Water','BLUR','FULL','BLUR','FULL','WAVE'],['Rising Tide','BLUR ASCEND','FULL','BLUR ASCEND','FULL','WAVE'],['Floating','ASCEND','FULL','ASCEND','FULL','WAVE'],['Gentle Rain','DESCEND','CHARACTER','FADE','FULL','WAVE'],
['River','LEFT','FULL','LEFT','FULL','WAVE'],['Current','BLUR LEFT','FULL','BLUR LEFT','FULL','WAVE'],['Stream','BLUR RIGHT','WORD','BLUR RIGHT','WORD','WAVE'],['Reflection','TRACKING IN','FULL','FADE','FULL','WAVE'],['Ocean Breath','TRACKING OUT','FULL','TRACKING OUT','FULL','WAVE'],
['Ebb and Flow','TRACKING IN','FULL','TRACKING OUT','FULL','WAVE'],['Floating Words','FADE','WORD','FADE','WORD','WAVE'],['Floating Letters','BLUR','CHARACTER','BLUR','FULL','WAVE'],['Calm','FADE','FULL','BLUR','FULL','WAVE'],['Bubbles','POP','CHARACTER','BLUR ASCEND','CHARACTER','WAVE']);
function vpStylePreset(p){let[name,font,b,i,color,end,glow,outline,shadow]=p;return{font,bold:!!b,italic:!!i,color,gradient:!!end,colorEnd:end||S.style.colorEnd||'#3286d7',glow:!!glow,glowStrength:glow?glow[0]:S.style.glowStrength,glowColor:glow?glow[1]:S.style.glowColor,outlineSize:outline?outline[0]:0,outlineColor:outline?outline[1]:S.style.outlineColor,shadow:!!shadow,shadowStrength:shadow?shadow[0]:S.style.shadowStrength,shadowColor:shadow?shadow[1]:S.style.shadowColor}}
/* one speed slider for both transitions: IN starts at the left end and slides right, OUT starts at the right end and slides
   left (each half of the track is 0-3000 ms); the fills show the fade-in and fade-out like the fade handles on a clip */
/* under the speed slider: reveal-in on the IN side (left), reveal-out on the OUT side (right), the same three choices as the
   transition editor (whole line, word by word, letter by letter) as small "ABC" tiles; a click presses the editor's button */
const VP_RV=[['FULL','Full line','LINE'],['WORD','Word by word','WORD'],['CHARACTER','Letter by letter','LETTER']];
function vpRvTiles(ph){return VP_RV.map(([v,n])=>{let g=v==='WORD'?[0,0,1]:v==='CHARACTER'?[0,1,2]:[0,0,0];
 return '<button type="button" class="vp-rv-t mp-tile" data-rv="'+ph+'" data-v="'+v+'" data-mp="rv-'+ph+'-'+v.toLowerCase()+'" aria-pressed="false" title="Reveal '+ph+': '+n+'" aria-label="Reveal '+ph+': '+n+'"><span class="mp-stage mp-word">'
  +['A','B','C'].map((c,i)=>'<span class="mp-l'+(v==='WORD'&&i===2?' mp-gap':'')+'" style="--i:'+g[i]+'">'+c+'</span>').join('')+'</span></button>'}).join('')}
function vpSpeed2(){return '<div class="vp-sp2" role="group" aria-label="Transition speed: IN from the left end, OUT from the right end">'
 +'<div class="vp-sp2-lab"><span><b>IN</b> <output data-o="inDur"></output></span><span><output data-o="outDur"></output> <b>OUT</b></span></div>'
 +'<div class="vp-sp2-track"><i class="vp-sp2-fin"></i><i class="vp-sp2-fout"></i>'
 +'<input type="range" min="0" max="3000" step="25" data-sp="inDur" aria-label="Transition-in speed in milliseconds (slide right: slower)">'
 +'<input type="range" min="0" max="3000" step="25" data-sp="outDur" dir="rtl" aria-label="Transition-out speed in milliseconds (slide left: slower)"></div>'
 +'<div class="vp-sp2-rv"><div class="vp-rv vp-rv-in" role="group" aria-label="Reveal in"><span class="vp-rv-lab"><b>REVEAL IN</b><em data-rvn="in"></em></span><span class="vp-rv-row">'+vpRvTiles('in')+'</span></div><i class="vp-rv-div" aria-hidden="true"></i>'
 +'<div class="vp-rv vp-rv-out" role="group" aria-label="Reveal out"><span class="vp-rv-lab"><em data-rvn="out"></em><b>REVEAL OUT</b></span><span class="vp-rv-row">'+vpRvTiles('out')+'</span></div></div></div>'}
function vpMotionPreset(p){return{in:p[1],revealIn:p[2],out:p[3],revealOut:p[4],movement:p[5]}}
/* does the look x have this preset's settings? */
const vpStyleMatches=p=>vpStyleFits(p,S.style),vpMotionMatches=p=>vpMotionFits(p,S.style);
function vpStyleFits(p,x){let[,font,b,i,color,end,glow,outline,shadow]=p;return x.font===font&&!!x.bold===!!b&&!!x.italic===!!i&&x.color===color&&!!x.gradient===!!end&&(!end||x.colorEnd===end)&&!!x.glow===!!glow&&(!glow||(+x.glowStrength===glow[0]&&x.glowColor===glow[1]))&&(+x.outlineSize||0)===(outline?outline[0]:0)&&(!outline||x.outlineColor===outline[1])&&!!x.shadow===!!shadow&&(!shadow||(+x.shadowStrength===shadow[0]&&x.shadowColor===shadow[1]))}
function vpMotionFits(p,x){return x.in===p[1]&&x.revealIn===p[2]&&x.out===p[3]&&x.revealOut===p[4]&&x.movement===p[5]}
const vpMotTip=p=>'In: '+VP_MOTION_NAMES[p[1]].toLowerCase()+(p[2]!=='FULL'?' ('+VP_MOTION_NAMES[p[2]].toLowerCase()+')':'')+' · Out: '+VP_MOTION_NAMES[p[3]].toLowerCase()+(p[4]!=='FULL'?' ('+VP_MOTION_NAMES[p[4]].toLowerCase()+')':'')+(p[5]!=='STILL'?' · '+VP_MOTION_NAMES[p[5]]:'');
(function(){if(!VP141.ui)return;let panel=$('.panel.settings');if(!panel)return;
 let box=document.createElement('div');box.className='setting vp-presets';box.id='lyricPresets';
 box.innerHTML='<div class="vp-pre-head"><div class="caption">PRESETS</div><div class="vp-pre-tabs" role="tablist"><button type="button" role="tab" data-pt="style" title="Style presets: font, colour, glow, outline, shadow">Aa</button><button type="button" role="tab" data-pt="motion" title="Animation presets: transition in and out, reveal, movement">'+vpIcon('play',12)+'</button><button type="button" role="tab" class="vp-pre-minetab" data-pt="mine" title="My presets: the text looks and animations you saved" aria-label="My presets">'+vpIcon('star',13)+'</button><button type="button" class="vp-pre-big" title="Big preset view" aria-label="Open the big preset view">'+vpIcon('expand',12)+'</button><button type="button" class="vp-pre-fold" title="Show or hide the presets" aria-label="Show or hide the presets"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button></div></div>'
  +'<div class="vp-pre-body"><div class="vp-pre-name" aria-live="polite"></div><div class="vp-pre-grid vp-pre-style" role="listbox" aria-label="Style presets"></div><div class="vp-pre-grid vp-pre-motion" role="listbox" aria-label="Animation presets"></div><div class="vp-pre-grid vp-pre-mine" aria-label="My presets"></div>'
  +'<div class="vp-pre-speed">'+vpSpeed2()+'</div></div>';
 panel.querySelector('h3')?.after(box);
 let sg=box.querySelector('.vp-pre-style'),mg=box.querySelector('.vp-pre-motion'),yg=box.querySelector('.vp-pre-mine'),nameEl=box.querySelector('.vp-pre-name'),speed=box.querySelector('.vp-pre-speed');
 /* a tile's preset: {k: 't' text | 'm' animation, n, p: built-in} or {k, n, v, id: mine} */
 const DRAGTIP='\nClick: use it. Drag it onto a lyric: use it from that lyric on.';
 const valOf=it=>it.p?(it.k==='t'?vpStylePreset(it.p):vpMotionPreset(it.p)):{...it.v},motArr=it=>it.p||[it.n,it.v.in,it.v.revealIn,it.v.out,it.v.revealOut,it.v.movement];
 const isOn=(it,x=S.style)=>it.p?(it.k==='t'?vpStyleFits(it.p,x):vpMotionFits(it.p,x)):Object.keys(it.v).every(k=>it.v[k]===x[k]);
 const T_ITEMS=VP_STYLE_PRESETS.map(p=>({k:'t',n:p[0],p})),M_ITEMS=VP_MOTION_PRESETS.map(p=>({k:'m',n:p[0],p}));
 const prep=(b,it)=>{b.__it=it;b.draggable=true;return b};
 function styleTile(it){let p=[it.n],st=valOf(it),b=document.createElement('button');b.type='button';b.className='vp-pre-tile';b.setAttribute('role','option');b.title=p[0]+DRAGTIP;b.setAttribute('aria-label','Style preset: '+p[0]);
  let a=document.createElement('span');a.className='vp-pre-aa';a.textContent='Aa';a.style.fontFamily=st.font;a.style.fontWeight=st.bold?'800':'400';a.style.fontStyle=st.italic?'italic':'normal';
  if(st.gradient){a.style.backgroundImage='linear-gradient(180deg,'+st.color+','+st.colorEnd+')';a.style.webkitBackgroundClip='text';a.style.backgroundClip='text';a.style.color='transparent'}else a.style.color=st.color;
  let f=[];if(st.glow)f.push('drop-shadow(0 0 '+Math.max(1.5,st.glowStrength*.3).toFixed(1)+'px '+st.glowColor+')');if(st.shadow)f.push('drop-shadow(0 1.5px '+Math.max(1,st.shadowStrength*.25).toFixed(1)+'px '+st.shadowColor+')');if(f.length)a.style.filter=f.join(' ');
  if(st.outlineSize)a.style.webkitTextStroke=Math.min(1.6,.35+st.outlineSize*.3).toFixed(2)+'px '+st.outlineColor;a.style.paintOrder='stroke fill';
  let lb=document.createElement('span');lb.className='vp-pre-label';lb.textContent=p[0];b.append(a,lb);b.onclick=()=>use(it);return prep(b,it)}
 T_ITEMS.forEach((it,i)=>{let b=styleTile(it);b.dataset.sp=i;sg.append(b)});
 function motionTile(it){let p=motArr(it),b=document.createElement('button');b.type='button';b.className='vp-pre-tile vp-pre-mtile';b.setAttribute('role','option');
  let tip=vpMotTip(p);b.title=p[0]+' — '+tip+DRAGTIP;b.setAttribute('aria-label','Animation preset: '+p[0]+'. '+tip);
  b.innerHTML='<span class="vp-pre-abc"><span>A</span><span>B</span><span>C</span></span><span class="vp-pre-label"></span>';b.querySelector('.vp-pre-label').textContent=p[0];
  b.addEventListener('pointerenter',()=>vpPlayMotionTile(b,p));b.addEventListener('pointerleave',()=>vpStopMotionTile(b));b.addEventListener('focus',()=>vpPlayMotionTile(b,p));b.addEventListener('blur',()=>vpStopMotionTile(b));
  b.onclick=()=>use(it);return prep(b,it)}
 M_ITEMS.forEach((it,i)=>{let b=motionTile(it);b.dataset.mp=i;mg.append(b)});
 /* the live lyric's own look, when a lyric gives it one: the number of that lyric, else 0 */
 const from=k=>{let L=lyricLookOn();return L?(k==='t'?L.ti:L.mi)+1:0};
 function use(it){Object.assign(S.style,valOf(it));applyStyle();if(it.k==='t')renderColorUI();save();if(it.k==='m')speed.classList.add('show');paint();let n=from(it.k);msg((it.k==='t'?'Style preset: ':'Animation preset: ')+it.n+(n?' (from lyric '+n+' on)':''))}
 /* Wave: each letter goes up and down a little after the one before it */
 const vpWaveLetter=(l,i)=>l.animate([{translate:'0 -.09em',rotate:'-3deg'},{translate:'0 .09em',rotate:'3deg'}],{duration:650,iterations:Infinity,direction:'alternate',easing:'ease-in-out',delay:-i*110});
 function vpStopMotionTile(b){(b.__mpAnims||[]).forEach(a=>a.cancel());b.__mpAnims=null}
 function vpPlayMotionTile(b,p){vpStopMotionTile(b);let ls=[...b.querySelectorAll('.vp-pre-abc>span')],wrap=b.querySelector('.vp-pre-abc'),T=2600,anims=[],grp=r=>r==='WORD'?[0,0,1]:r==='CHARACTER'?[0,1,2]:[0,0,0],show={opacity:1,transform:'none',filter:'none'};
  ls.forEach((l,i)=>{let hi=vpMotionHidden(p[1],'in',(i-1)*16),ho=vpMotionHidden(p[3],'out',(i-1)*16),di=grp(p[2])[i]*.07,do_=grp(p[4])[i]*.07,base={transform:'none',filter:'none'};
   let k=[{...base,...hi,offset:0},{...base,...hi,offset:di},{...show,offset:di+.3},{...show,offset:.58+do_},{...base,...ho,offset:Math.min(.86,.58+do_+.22)},{...base,...ho,offset:1}];
   if(p[1]==='POP')k.splice(2,0,{opacity:1,transform:'scale(1.15)',filter:'none',offset:di+.18});
   anims.push(l.animate(k,{duration:T,iterations:Infinity,easing:'ease-out'}));if(p[5]==='WAVE')anims.push(vpWaveLetter(l,i*2))});
  if(p[5].startsWith('ZOOM')){let z=p[5]==='ZOOM IN';anims.push(wrap.animate([{transform:'scale('+(z?1:1.2)+')'},{transform:'scale('+(z?1.2:1)+')'}],{duration:T,iterations:Infinity,easing:'linear'}))}
  b.__mpAnims=anims}
 /* speed sliders mirror the transition sliders below */
 const wireSpeed=el=>{el.querySelectorAll('input').forEach(inp=>inp.addEventListener('input',()=>{let src=$('#'+inp.dataset.sp);if(src){src.value=inp.value;src.dispatchEvent(new Event('input',{bubbles:true}));src.dispatchEvent(new Event('change',{bubbles:true}))}else{S.style[inp.dataset.sp]=+inp.value;renderLyricMotionControls();save()}paintSpeed()}));
  el.querySelectorAll('.vp-rv-t').forEach(t=>t.addEventListener('click',()=>{let k=t.dataset.rv==='in'?'revealIn':'revealOut',src=document.querySelector('#lyricMotionControls [data-motion="'+k+'"][data-value="'+t.dataset.v+'"]');
   if(src)src.click();else{S.style[k]=t.dataset.v;applyStyle();save()}paintSpeed()}))};wireSpeed(speed);
 function paintSpeed(){let a=+S.style.inDur||0,b=+S.style.outDur||0;all('.vp-sp2').forEach(w=>{w.querySelectorAll('input').forEach(inp=>inp.value=S.style[inp.dataset.sp]);w.querySelectorAll('output').forEach(o=>o.textContent=S.style[o.dataset.o]+' ms');w.style.setProperty('--sp-in',Math.min(1,a/3000));w.style.setProperty('--sp-out',Math.min(1,b/3000));
  w.querySelectorAll('.vp-rv-t').forEach(t=>{let on=S.style[t.dataset.rv==='in'?'revealIn':'revealOut']===t.dataset.v;t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on))});
  w.querySelectorAll('[data-rvn]').forEach(e=>{let v=S.style[e.dataset.rvn==='in'?'revealIn':'revealOut'];e.textContent=(VP_RV.find(r=>r[0]===v)||[,,''])[2]})})}
 let tab=['motion','mine'].includes(S.presetTab)?S.presetTab:'style';
 function setTab(t){tab=t;S.presetTab=t;box.dataset.tab=t;if(pb&&pbTab!==t){pbTab=t;pbBuild()}box.querySelectorAll('[data-pt]').forEach(x=>{x.classList.toggle('on',x.dataset.pt===t);x.setAttribute('aria-selected',String(x.dataset.pt===t))});if(t!=='motion')speed.classList.remove('show');paint()}
 box.querySelectorAll('[data-pt]').forEach(x=>x.onclick=()=>{if(box.classList.contains('folded'))fold(false);setTab(x.dataset.pt);save()});
 function fold(v){box.classList.toggle('folded',v);S.presetsFolded=v}
 box.querySelector('.vp-pre-fold').onclick=()=>{fold(!box.classList.contains('folded'));save()};
 /* the name of a look: one of the presets (mine first), else what it was called where it was made, else Custom */
 const nameOf=(k,x)=>(S.myPresets[k].map(e=>({...e,k})).filter(it=>isOn(it,x)).sort((a,b)=>Object.keys(b.v).length-Object.keys(a.v).length)[0]/* one with size and position says more */||(k==='t'?T_ITEMS:M_ITEMS).find(it=>isOn(it,x)))?.n;
 window.vpLookName=(k,look)=>look.n||nameOf(k,look.v)||'Custom';
 const inUse=k=>{let n=from(k);return(nameOf(k,S.style)||'Custom')+(n?' · from lyric '+n:'')};
 function paint(){box.querySelectorAll('.vp-pre-tile').forEach(t=>{let on=isOn(t.__it);t.classList.toggle('on',on);t.setAttribute('aria-selected',String(on))});
  nameEl.textContent=tab==='mine'?inUse('t')+' / '+inUse('m'):inUse(tab==='style'?'t':'m');nameEl.title=nameEl.textContent;paintSpeed();pbPaint();
  /* the live look's mark in the lyric list follows what is changed here */
  let L=lyricLookOn();if(L&&!lyricLookQuiet){lyricLookKeep();for(const k of['t','m']){let i=k==='t'?L.ti:L.mi,e=i>=0&&$('#lyriclist .lyric[data-line="'+i+'"] .look-'+k+' em');if(e)e.textContent=vpLookName(k,L[k])}}}
 window.vpPaintPresets=paint;
 /* ---------- big preset view ---------- */
 let pb=null,pbTab=tab,pbAnim=new Set();
 const pbSample=()=>{let s=song(),ok=t=>typeof t==='string'&&t.trim()&&!/^#/.test(t.trim()),t=s&&ok(s.lines[S.live])?s.lines[S.live]:(s?.lines||[]).find(ok)||'';t=t.trim().replace(/\s+/g,' ');if(t.length>24){let o='';for(const x of t.split(' ')){if((o+' '+x).trim().length>24)break;o=(o+' '+x).trim()}t=o||t.slice(0,24)}return t||'Aa'};
 function pbStyleText(el,st){el.style.fontFamily=st.font;el.style.fontWeight=st.bold?'800':'400';el.style.fontStyle=st.italic?'italic':'normal';
  if(st.gradient){el.style.backgroundImage='linear-gradient(180deg,'+st.color+','+st.colorEnd+')';el.style.webkitBackgroundClip='text';el.style.backgroundClip='text';el.style.color='transparent'}else{el.style.backgroundImage='';el.style.color=st.color}
  let f=[];if(st.glow)f.push('drop-shadow(0 0 '+Math.max(2,st.glowStrength*.45).toFixed(1)+'px '+st.glowColor+')');if(st.shadow)f.push('drop-shadow(0 2px '+Math.max(1.5,st.shadowStrength*.4).toFixed(1)+'px '+st.shadowColor+')');el.style.filter=f.join(' ');
  el.style.webkitTextStroke=st.outlineSize?Math.min(2.6,.5+st.outlineSize*.45).toFixed(2)+'px '+st.outlineColor:'';el.style.paintOrder='stroke fill'}
 function pbStop(b){(b.__pb||[]).forEach(a=>a.cancel());b.__pb=null;pbAnim.delete(b)}
 /* the sample line animates the way the output does (whole line, word by word or letter by letter, then out) on a 3 s loop */
 function pbPlay(b,p){pbStop(b);let chars=[...b.querySelectorAll('.vp-pb-c')],wrap=b.querySelector('.vp-pb-text'),nW=+wrap.dataset.words||1,nC=chars.length||1,mid=wrap.offsetLeft+wrap.offsetWidth/2,T=3000,anims=[],show={opacity:1,transform:'none',filter:'none'};
  const at=(r,c)=>r==='WORD'?(+c.dataset.w)/Math.max(1,nW-1)*.16:r==='CHARACTER'?(+c.dataset.c)/Math.max(1,nC-1)*.2:0;
  chars.forEach(c=>{let dx=c.offsetLeft+c.offsetWidth/2-mid,hi=vpMotionHidden(p[1],'in',dx),ho=vpMotionHidden(p[3],'out',dx),di=at(p[2],c),dq=at(p[4],c),base={transform:'none',filter:'none'};
   let k=[{...base,...hi,offset:0},{...base,...hi,offset:.04+di},{...show,offset:.04+di+.18},{...show,offset:.62+dq*.5},{...base,...ho,offset:Math.min(.94,.62+dq*.5+.16)},{...base,...ho,offset:1}];
   if(p[1]==='POP')k.splice(2,0,{opacity:1,transform:'scale(1.15)',filter:'none',offset:.04+di+.11});anims.push(c.animate(k,{duration:T,iterations:Infinity,easing:'ease-out'}));if(p[5]==='WAVE')anims.push(vpWaveLetter(c,+c.dataset.c))});
  if(p[5].startsWith('ZOOM')){let z=p[5]==='ZOOM IN';anims.push(wrap.animate([{transform:'scale('+(z?1:1.12)+')'},{transform:'scale('+(z?1.12:1)+')'}],{duration:T,iterations:Infinity,easing:'linear'}))}
  b.__pb=anims;pbAnim.add(b)}
 function pbBuild(){let txt=pbSample(),g=pb.querySelector('.vp-pb-grid');pbAnim.forEach(pbStop);g.innerHTML='';pb.dataset.tab=pbTab;
  pb.querySelectorAll('[data-pbt]').forEach(x=>{x.classList.toggle('on',x.dataset.pbt===pbTab);x.setAttribute('aria-selected',String(x.dataset.pbt===pbTab))});
  let words=txt.split(' ');
  if(pbTab==='style')T_ITEMS.forEach((it,i)=>{let b=bigStyle(it,(i+1)+' · ');b.dataset.pbs=i;g.append(b)});
  else if(pbTab==='motion')M_ITEMS.forEach((it,i)=>{let b=bigMotion(it,(i+1)+' · ');b.dataset.pbm=i;g.append(b)});
  else mineInto(g,it=>it.k==='t'?bigStyle(it,''):bigMotion(it,''));
  function bigStyle(it,no){let p=[it.n],st=valOf(it),b=document.createElement('button');b.type='button';b.className='vp-pb-tile';b.setAttribute('role','option');b.title=p[0]+DRAGTIP;
   let stage=document.createElement('span');stage.className='vp-pb-stage';let t=document.createElement('span');t.className='vp-pb-text';t.textContent=txt;pbStyleText(t,st);stage.append(t);let n=document.createElement('span');n.className='vp-pb-name';n.textContent=no+p[0];b.append(stage,n);b.onclick=()=>use(it);return prep(b,it)}
  function bigMotion(it,no){let p=motArr(it),st=S.style,b=document.createElement('button');b.type='button';b.className='vp-pb-tile vp-pb-mtile';b.setAttribute('role','option');
   let tip=vpMotTip(p);b.title=p[0]+' — '+tip+DRAGTIP;
   let stage=document.createElement('span');stage.className='vp-pb-stage';let t=document.createElement('span');t.className='vp-pb-text';t.dataset.words=words.length;t.style.fontFamily=st.font;t.style.fontWeight=st.bold?'800':'400';t.style.fontStyle=st.italic?'italic':'normal';t.style.color=st.color||'#ffffff';let ci=0;
   words.forEach((w,wi)=>{let ws=document.createElement('span');ws.className='vp-pb-w';[...w].forEach(ch=>{let c=document.createElement('span');c.className='vp-pb-c';c.textContent=ch;c.dataset.w=wi;c.dataset.c=ci++;ws.append(c)});t.append(ws);if(wi<words.length-1)t.append(' ')});
   stage.append(t);let n=document.createElement('span');n.className='vp-pb-name';n.innerHTML='<b></b><small></small>';n.firstChild.textContent=no+p[0];n.lastChild.textContent=tip;b.append(stage,n);
   b.addEventListener('pointerenter',()=>pbPlay(b,p));b.addEventListener('pointerleave',()=>{if(!b.classList.contains('on'))pbStop(b)});b.addEventListener('focus',()=>pbPlay(b,p));b.addEventListener('blur',()=>{if(!b.classList.contains('on'))pbStop(b)});b.onclick=()=>use(it);return prep(b,it)}
  paint()}
 function pbPaint(){if(!pb)return;pb.querySelector('.vp-pb-cur').textContent='IN USE: '+(pbTab==='mine'?inUse('t')+' / '+inUse('m'):inUse(pbTab==='style'?'t':'m'));
  pb.querySelectorAll('.vp-pb-tile').forEach(t=>{let on=isOn(t.__it);t.classList.toggle('on',on);t.setAttribute('aria-selected',String(on));if(t.__it.k==='m'){if(on&&!t.__pb)pbPlay(t,motArr(t.__it));else if(!on&&t.__pb&&!t.matches(':hover,:focus'))pbStop(t)}})}
 function pbPlace(){if(!pb)return;let r=panel.getBoundingClientRect(),left=r.right+6,w=Math.min(1360,innerWidth-left-8),top=Math.max(8,r.top);if(w<560){left=8;w=innerWidth-16}pb.style.left=left+'px';pb.style.top=top+'px';pb.style.width=w+'px';pb.style.height=Math.min(1000,innerHeight-top-8)+'px'}
 function pbClose(){if(!pb)return;pbAnim.forEach(pbStop);pb.remove();pb=null;box.querySelector('.vp-pre-big')?.classList.remove('on')}
 function pbOpen(t){if(pb){pbClose();return}pbTab=t||tab;pb=document.createElement('div');pb.id='vpPreBrowser';pb.className='vp-pb';pb.setAttribute('role','dialog');pb.setAttribute('aria-label','Lyric presets');
  pb.innerHTML='<div class="vp-pb-head"><b class="vp-pb-title">PRESETS</b><div class="vp-pb-tabs" role="tablist"><button type="button" role="tab" data-pbt="style">STYLES</button><button type="button" role="tab" data-pbt="motion">ANIMATIONS</button><button type="button" role="tab" data-pbt="mine">MY PRESETS</button></div><span class="vp-pb-cur" aria-live="polite"></span>'
   +'<div class="vp-pb-speed">'+vpSpeed2()+'</div>'
   +'<button type="button" class="vp-pb-x" title="Close (Esc)" aria-label="Close the big preset view">'+vpIcon('x',14)+'</button></div><p class="vp-pb-tip">Click a preset to use it on the lyrics, or drag it onto a lyric to use it from that lyric on. Animations play while you point at them.</p><div class="vp-pb-grid" role="listbox"></div>';
  document.body.append(pb);wireSpeed(pb.querySelector('.vp-pb-speed'));pb.querySelectorAll('[data-pbt]').forEach(x=>x.onclick=()=>{pbTab=x.dataset.pbt;setTab(pbTab);save();pbBuild()});pb.querySelector('.vp-pb-x').onclick=pbClose;
  box.querySelector('.vp-pre-big')?.classList.add('on');pbPlace();pbBuild();pb.querySelector('.vp-pb-tile.on,.vp-pb-tile')?.focus({preventScroll:true})}
 box.querySelector('.vp-pre-big').onclick=()=>pbOpen(tab);
 document.addEventListener('pointerdown',e=>{if(pb&&!pb.contains(e.target)&&!e.target.closest?.('.vp-pre-big,.vp-menu,.vp-confirm-bg'))pbClose()},true);
 window.addEventListener('keydown',e=>{if(pb&&e.key==='Escape'&&!document.querySelector('#vpMenu,.vp-confirm-bg')){e.preventDefault();e.stopImmediatePropagation();pbClose()}},true);
 window.addEventListener('resize',()=>pbPlace());
 window.vpPresetBrowser={open:t=>{if(!pb)pbOpen(t)},close:pbClose,el:()=>pb};

 /* ---------- 2.0.16: my presets ---------- */
 {let m=S.myPresets&&typeof S.myPresets==='object'?S.myPresets:{},list=k=>(Array.isArray(m[k])?m[k]:[]).map((e,i)=>{let c=cleanLook(k,e);return c&&{id:String(e.id||'p'+i),n:c.n||'Preset',v:c.v}}).filter(Boolean).slice(0,200);S.myPresets={t:list('t'),m:list('m')}}
 const KIND={t:'text look',m:'animation'},grab=(k,place)=>{let full=cleanStyle(S.style),v={};LOOK_KEYS[k].concat(k==='t'&&place?LOOK_PLACE:[]).forEach(x=>v[x]=full[x]);return v};
 /* the two lists with their SAVE buttons, into the panel or the big view */
 function mineInto(root,tile){root.innerHTML='';for(const k of['t','m']){let h=document.createElement('div');h.className='vp-my-h';h.innerHTML='<b>'+(k==='t'?'TEXT':'ANIMATION')+'</b><button type="button" class="vp-my-save" data-my="'+k+'" title="Save the '+KIND[k]+' in use as a preset">+ SAVE '+(k==='t'?'TEXT':'ANIMATION')+'</button>';h.querySelector('button').onclick=()=>mineSave(k);root.append(h);
   let g=document.createElement('div');g.className='vp-my-g vp-my-'+k;g.setAttribute('role','listbox');S.myPresets[k].forEach(e=>g.append(tile({k,id:e.id,n:e.n,v:e.v})));
   if(!S.myPresets[k].length){let p=document.createElement('p');p.className='vp-my-none';p.textContent=k==='t'?'Set the font, colour and effects in Lyrics Settings, then save them here.':'Set the transitions, reveal, movement and speeds in Lyrics Settings, then save them here.';g.append(p)}root.append(g)}}
 function mineBuild(){mineInto(yg,it=>it.k==='t'?styleTile(it):motionTile(it));if(pb&&pbTab==='mine')pbBuild();else paint();if(window.vpPresets)window.vpPresets.rev++}
 function mineAsk(k,name){return new Promise(res=>{let bg=document.createElement('div');bg.className='vp-confirm-bg';bg.innerHTML='<div class="vp-confirm" role="dialog" aria-modal="true"><strong></strong><input class="vpk-name" maxlength="60" aria-label="Name">'+(k==='t'?'<label class="vp-my-place"><input type="checkbox"> Also save the size and position</label>':'')+'<div><button type="button" data-no>CANCEL</button><button type="button" data-ok class="primary">SAVE</button></div></div>';
  bg.querySelector('strong').textContent='Save this '+KIND[k]+' as';let inp=bg.querySelector('.vpk-name'),pl=bg.querySelector('.vp-my-place input');inp.value=name;const done=v=>{bg.remove();res(v)},ok=()=>done(inp.value.trim()?{n:inp.value.trim(),place:!!pl?.checked}:null);
  bg.querySelector('[data-no]').onclick=()=>done(null);bg.querySelector('[data-ok]').onclick=ok;bg.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&e.target.tagName!=='BUTTON')ok();if(e.key==='Escape')done(null)});document.body.append(bg);inp.focus();inp.select()})}
 async function mineSave(k){let list=S.myPresets[k];if(list.length>=200){msg('You can keep up to 200 of these.');return}let c=1;while(list.some(e=>e.n===(k==='t'?'My Text ':'My Animation ')+c))c++;
  let r=await mineAsk(k,(k==='t'?'My Text ':'My Animation ')+c);if(!r)return;let old=S.myPresets[k].find(e=>e.n.toLowerCase()===r.n.toLowerCase());if(old&&!await vpConfirm('Replace “'+old.n+'”?','You already have a preset with this name.','REPLACE'))return;
  if(old){old.n=r.n;old.v=grab(k,r.place)}else S.myPresets[k].push({id:'my-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n:r.n,v:grab(k,r.place)});save();mineBuild();msg('Saved in My Presets: '+r.n)}
 function tileMenu(e){let t=e.target.closest?.('.vp-pre-tile,.vp-pb-tile'),it=t&&t.__it;if(!it)return;e.preventDefault();let s=song(),items=[{label:'Use',act:()=>use(it)},{label:s?'Use from lyric '+(S.live+1)+' on':'Use from the live lyric on',disabled:!s,act:()=>assignLyricLook(S.live,it.k,it.n,valOf(it))}];
  if(it.id){let mine=()=>S.myPresets[it.k].find(x=>x.id===it.id);items.push({sep:true},{label:'Rename…',act:async()=>{let n=await vpkAsk('Rename the preset',it.n),x=mine();if(n&&x){x.n=n.slice(0,60);save();mineBuild()}}},
   {label:'Update to what is in use now',act:()=>{let x=mine();if(x){x.v=grab(it.k,'size' in x.v);save();mineBuild();msg('Updated: '+x.n)}}},{label:'Delete',danger:true,act:async()=>{if(!await vpConfirm('Delete “'+it.n+'”?','Lyrics that use it keep their look.'))return;S.myPresets[it.k]=S.myPresets[it.k].filter(x=>x.id!==it.id);save();mineBuild()}})}
  vpMenu(e.clientX,e.clientY,items)}
 document.addEventListener('contextmenu',tileMenu);
 /* ---------- 2.0.16: a preset dragged onto a lyric ---------- */
 let drag=null;const over=l=>all('#lyriclist .lyric.drop-over').forEach(x=>{if(x!==l)x.classList.remove('drop-over')});
 document.addEventListener('dragstart',e=>{let t=e.target.closest?.('.vp-pre-tile,.vp-pb-tile');if(!t||!t.__it)return;drag=t.__it;vpStopMotionTile(t);e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-vp-preset',JSON.stringify({k:drag.k,n:drag.n,v:valOf(drag)}));
  document.body.classList.add('vp-dragging-preset');/* the big view can lie over the lyrics: out of the way while dragging */if(pb&&pb.contains(t))setTimeout(()=>{if(drag)pb?.classList.add('vp-pb-away')},0)});
 document.addEventListener('dragover',e=>{if(!drag)return;e.stopPropagation();let l=e.target.closest?.('#lyriclist .lyric')||null;over(l);if(!l)return;e.preventDefault();e.dataTransfer.dropEffect='copy';l.classList.add('drop-over')},true);
 document.addEventListener('drop',e=>{if(!drag)return;e.preventDefault();e.stopPropagation();let it=drag,l=e.target.closest?.('#lyriclist .lyric');end();if(l)assignLyricLook(+l.dataset.line,it.k,it.n,valOf(it))},true);
 const end=()=>{drag=null;over(null);document.body.classList.remove('vp-dragging-preset');pb?.classList.remove('vp-pb-away')};document.addEventListener('dragend',()=>{if(drag)end()});

 /* ---------- 2.0.18: the presets for Wireless Control ---------- */
 /* every preset as short data (r = its key: t3 / m12 built-in, my-... mine); on() = the ones in use, with their names and
    from which lyric (0 = the whole song); rev changes when My Presets does */
 {const T=(it,r)=>{let v=valOf(it);return[r,it.n,v.font,v.bold?1:0,v.italic?1:0,v.color,v.gradient?v.colorEnd:'',v.glow?[v.glowStrength,v.glowColor]:0,+v.outlineSize?[v.outlineSize,v.outlineColor]:0,v.shadow?[v.shadowStrength,v.shadowColor]:0]},M=(it,r)=>{let p=motArr(it);return[r,it.n,...p.slice(1,6),vpMotTip(p)]};
  const mine=k=>S.myPresets[k].map(e=>({k,id:e.id,n:e.n,v:e.v})),all_=k=>(k==='t'?T_ITEMS:M_ITEMS).map((it,i)=>[k+i,it]).concat(mine(k).map(it=>[it.id,it]));
  window.vpPresets={mine:()=>mineBuild(),rev:1,list:()=>({t:T_ITEMS.map((it,i)=>T(it,'t'+i)),m:M_ITEMS.map((it,i)=>M(it,'m'+i)),mt:mine('t').map(it=>T(it,it.id)),mm:mine('m').map(it=>M(it,it.id)),rev:window.vpPresets.rev}),
   on:()=>{let o={};for(const k of['t','m']){o[k]=all_(k).filter(([,it])=>isOn(it)).map(([r])=>r);o[k+'n']=nameOf(k,S.style)||'Custom';o[k+'f']=from(k)}return o},
   use:(k,r)=>{let x=all_(k).find(([key])=>key===r);if(!x)return null;use(x[1]);return{name:x[1].n,from:from(k)}}}}

 let ap=window.applyStyle;window.applyStyle=function(){ap.apply(this,arguments);paint()};
 /* another lyric's look comes in with the live lyric, also when nothing in it differs from the one before */
 let rs=window.render;window.render=function(){let r=rs.apply(this,arguments);paint();return r};
 fold(!!S.presetsFolded);setTab(tab);mineBuild();decorateLyrics()})();

/* 2.0: on a wide window the presets are a panel of their own, a third column after the project and Lyrics Settings
   (#vpPresetsPanel, html.vpp-col; its splitter sets S.panes.presets). When the stage side would get narrower than 560 px
   the box goes back into Lyrics Settings, under its title, as before. */
(function(){if(!VP141.ui)return;let box=$('#lyricPresets'),set=$('.panel.settings'),sp=$('#split-settings'),root=document.documentElement;if(!box||!set||!sp)return;
 let pan=document.createElement('aside');pan.className='panel settings vpp-panel';/* .settings: the same padding, title and inner styles as Lyrics Settings */pan.id='vpPresetsPanel';pan.setAttribute('aria-label','Presets');pan.innerHTML='<h3>PRESETS</h3>';
 let spl=document.createElement('div');spl.className='splitter vertical';spl.id='split-presets';spl.setAttribute('role','separator');spl.setAttribute('aria-label','Resize the presets');
 sp.after(pan,spl);S.panes=S.panes||{};if(!(+S.panes.presets>0))S.panes.presets=260;
 const place=()=>{let w=innerWidth,p=+S.panes.playlist||220,s=+S.panes.settings||250,pw=Math.round(Math.max(200,Math.min(420,+S.panes.presets||260)));
  let on=true;/* Pro 1.1: always a panel of its own (dock.js places it) */root.classList.toggle('vpp-col',on);root.style.setProperty('--presets-width',pw+'px');
  if(on&&box.parentNode!==pan)pan.append(box);else if(!on&&box.parentNode!==set){let h=set.querySelector('h3');if(h)h.after(box);else set.prepend(box)}};
 let ap=window.applyPaneSizes;if(typeof ap==='function')window.applyPaneSizes=function(){place();return ap.apply(this,arguments)};
 /* the main script's own resize listener runs first (by reference): size again when the column comes or goes */
 addEventListener('resize',()=>{let was=root.classList.contains('vpp-col');place();if(was!==root.classList.contains('vpp-col'))try{applyPaneSizes()}catch(e){}});
 try{applyPaneSizes()}catch(e){place()}
 try{bindPaneSplitter('split-presets','presets',200,420)}catch(e){}})();

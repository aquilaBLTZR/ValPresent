/* ===== vPresenter Pro 1.3: undo / redo for every change of the project, one timeline (it replaces the one of layers.js, VPH, and lyrUndo).
   After each save() the project is compared with the last step: songs (one by one), inputs, sources, audio, the look, layers as one
   picture, scrolling, size, my effects and presets. A step keeps the whole state as strings; parts that did not change are shared.
   Going back puts only the parts that differ. Not a step, and left alone by one: what plays, is in Preview / Output, or which song,
   line and deck is open (LIVE), and pictures made by the app (AUTO). An undone change to what is on air waits in Preview, as any edit does.
   Media a step needs is kept (vpLibraryUses) and removed when no step needs it (KEEP: also after a restart, when the steps are gone). ===== */
(function(){if(!VP141.ui)return;const MAX=100,KEEP='vp-undo-media',LIVE=new Set(['liveLoop','liveLoopId','liveId','liveCol','sel','fxSel','deck','pgm','pv','psd','pst','pid','on','out','layout','preset']),AUTO=new Set(['thumb','thumbnail','fz']);
 const NAME={order:'songs',bare:'layers',inp:'inputs',src:'sources',au:'audio',look:'lyrics settings',frame:'layers',scroll:'scrolling',shape:'output size',fx:'my effects',my:'my presets'};
 let past=[],future=[],last=null,busy=0,at=0,ids=new WeakMap(),seq=0,memo=new Map();const sid=s=>{let i=ids.get(s);if(!i)ids.set(s,i='s'+ ++seq);return i},cp=o=>JSON.parse(JSON.stringify(o));
 /* the part as text (f, to put back) and as compared (c) */
 const strip=function(k,v){if(LIVE.has(k)||AUTO.has(k))return undefined;return v};
 function songCmp(s){let o=cp(s),t=o.settings||{},C=t.comp;delete t.style;if(C){if(C.decks?.length){delete C.cols;delete C.colIds;delete C.fx;C.layers.forEach(L=>delete L.cells);if(C.base)delete C.base.C}}delete t.lyricLoops;delete t.lyricLooks;return JSON.stringify(o,strip)}
 function part(k,v,cmp){let f=JSON.stringify(v===undefined?null:v),m=memo.get(k);if(m&&m.f===f)return m;let c=cmp?cmp(v):JSON.stringify(v===undefined?null:v,strip);if(m&&m.c===c)m={f,c:m.c};else m={f,c};memo.set(k,m);return m}
 const look=()=>{let P=proS();return P.staging?S.style:P.st?proStyle():lyricLookBase()};
 /* the loops' pictures are kept once, not in every step of every song */const TH={},slim=s=>vpSlim([s],TH)[0],fat=s=>vpFat([s],TH)[0];
 function snap(keep){if(!keep)persistSongSettings();let m=new Map();for(const s of S.songs)m.set('song:'+sid(s),part('song:'+sid(s),slim(s),songCmp));m.set('order',part('order',S.songs.map(sid)));/* a project without songs has layers and loops too */if(!song())proDeckStore();m.set('bare',part('bare',song()?null:slim({settings:{comp:S.comp,vjLoops:S.vjLoops}}),v=>v?songCmp(v):'null'));
  let i=S.inp?{...S.inp,ov:S.inp.ov.map(o=>({...o,id:null,pid:null}))}:null;m.set('inp',part('inp',i,v=>JSON.stringify(v&&{...v,list:v.list.map(x=>x)},strip)));m.set('src',part('src',S.feeds.src.filter(s=>!s.draft)));m.set('au',part('au',S.audio));m.set('look',part('look',look()));m.set('frame',part('frame',S.frame?.tf||null));m.set('scroll',part('scroll',!!S.scrollMode));m.set('shape',part('shape',[S.resolution,S.outStretch===true]));m.set('fx',part('fx',S.myEffects));m.set('my',part('my',S.myPresets));return m}
 const differ=(a,b)=>[...new Set([...a.keys(),...b.keys()])].filter(k=>a.get(k)?.c!==b.get(k)?.c);
 /* one value changed again within a moment (a slider, typing): the same step. Its path, or '' */
 function leaf(a,b){let out=[];(function go(x,y,p){if(out.length>2||x===y)return;if(x&&y&&typeof x==='object'&&typeof y==='object'){let k=new Set([...Object.keys(x),...Object.keys(y)]);if(Array.isArray(x)!==Array.isArray(y)||Array.isArray(x)&&x.length!==y.length){out.push('*','*','*');return}for(const q of k)go(x[q],y[q],p+'/'+q);return}out.push(typeof y==='object'||typeof y==='boolean'||typeof x==='object'&&x?'*':p)})(a,b,'');return out.length&&out.length<3&&!out.includes('*')?out.join():''}
 /* 1.4: the comparison reads the whole project, so a burst of changes (a slider) is compared once, when it rests or after 0.6 s. Whoever asks for the steps gets it done first */
 let rt=0,r0=0;const soon=()=>{if(busy)return;let n=performance.now();if(!rt)r0=n;clearTimeout(rt);rt=setTimeout(rec,Math.max(0,Math.min(120,r0+600-n)))},flush=()=>{if(rt)rec()};
 function rec(keep){clearTimeout(rt);rt=0;if(busy||!last)return;let now;try{now=snap(keep===true)}catch(e){console.error('Undo:',e);return}let d=differ(last,now);if(!d.length){last=now;return}
  let key=d.length===1&&last.get(d[0])&&now.get(d[0])?d[0]+leaf(JSON.parse(last.get(d[0]).c),JSON.parse(now.get(d[0]).c)):'',t=performance.now(),top=past[past.length-1];if(key===d[0])key='';
  if(!(key&&top&&top.key===key&&t-at<900)){past.push({st:last,key,d});if(past.length>MAX)past.shift()}at=t;future=[];last=now;tidy();paint()}
 /* a new starting point without a step: another song or project opened */
 function sync(clear){if(busy)return;clearTimeout(rt);rt=0;if(clear){past=[];future=[];memo.clear();tidy()}try{last=snap()}catch(e){console.error('Undo:',e)}paint()}
 /* ---- media ---- */
 let used=new Set(),mt=0;function tidy(){clearTimeout(mt);mt=setTimeout(sweep,1500)}const inStep=id=>{for(const e of[...past,...future])for(const p of e.st.values())if(p.f.includes(id))return true;return false};
 function mediaOf(){let o=new Set(),seen=new Set();for(const e of[...past,...future])for(const p of e.st.values())if(!seen.has(p)){seen.add(p);for(const m of p.f.match(/"(?:vj|img)-[^"]+"/g)||[])o.add(m.slice(1,-1))}return o}
 async function sweep(){let n=mediaOf(),old=[...used].filter(i=>!n.has(i));used=n;try{localStorage.setItem(KEEP,JSON.stringify([...n]))}catch(e){}for(const id of old)if(!mediaIsReferenced(id))await deleteVJMedia(id).catch(()=>{})}
 let uses=window.vpLibraryUses;window.vpLibraryUses=id=>used.has(id)||inStep(id)||!!uses?.(id);
 /* ---- going back and forward ---- */
 function putComp(C,links){let was=S.comp;/* the deck where something changed comes up */let D=C.decks||[],W=was.decks||[],eq=i=>JSON.stringify(D[i],strip)===JSON.stringify(W[i],strip),di=D[was.deck]&&!eq(was.deck)?was.deck:D.findIndex((x,i)=>!eq(i));if(di<0)di=Math.min(was.deck||0,D.length-1);
   proDeckStore();if(D.length&&di!==was.deck&&W[di])proDeckGo(di,true);if(D.length){S.comp.decks=cp(D);S.comp.deck=di}let k=D[di]||{};
   vplHistApply(JSON.stringify({cols:k.cols||C.cols,colIds:k.colIds||C.colIds,base:C.base?{...C.base,...(k.baseC?{C:k.baseC}:{})}:null,fx:Object.fromEntries(Object.entries(k.fx||C.fx||{}).map(([q,e])=>[q,{...e,out:undefined}])),layers:C.layers.map(L=>({id:L.id,name:L.name,opacity:L.opacity,blend:L.blend,bypass:L.bypass,solo:L.solo,h:L.h??null,fxOff:!!L.fxOff,cells:(k.cells?.[L.id]||L.cells).slice()})),links}));proDeckPaint()}
 function putSong(s,p,cur){let o=fat(JSON.parse(p.f)),a=s.lines||[];if(!cur){for(const k of Object.keys(s))if(!(k in o))delete s[k];Object.assign(s,o);return}
  let st=o.settings||{},text=a[S.live],moved=JSON.stringify(a)!==JSON.stringify(o.lines),C=st.comp,had=JSON.parse(songCmp({...s,settings:{...(s.settings||{}),comp:cp(S.comp)}})),want=JSON.parse(p.c);
  for(const k of Object.keys(s))if(!(k in o)&&k!=='settings')delete s[k];for(const k of Object.keys(o))if(k!=='settings')s[k]=o[k];
  if(moved&&pendingLyric===null){let near=o.lines.map((t,i)=>t===text?i:-1).filter(i=>i>=0).sort((x,y)=>Math.abs(x-S.live)-Math.abs(y-S.live))[0];S.live=near!==undefined?near:Math.max(0,Math.min(S.live,o.lines.length-1))}
  if(Array.isArray(st.vjLoops)){S.vjLoops=cp(st.vjLoops)}if(st.transition)S.transition=st.transition;if(Array.isArray(st.vjDurations))S.vjDurations=st.vjDurations.slice();if(Number.isInteger(st.durationIndex))S.durationIndex=st.durationIndex;
  if(C&&JSON.stringify(had.settings?.comp)!==JSON.stringify(want.settings?.comp))putComp(C,vplColLinks(s))
  if(typeof lyrSel!=='undefined')lyrSel.clear()}
 function apply(to,d){busy++;try{/* a lyric's own look is put on again by render() */if(lyricLook){S.style={...lyricLook.base};lyricLook=null}let has=k=>d.includes(k),cur=song(),cid=cur&&sid(cur);if(has('src')){window.vpFeeds.load(JSON.parse(to.get('src').f),true)}
   if(has('fx')){S.myEffects=JSON.parse(to.get('fx').f);mfxPaint()}
   let order=JSON.parse(to.get('order').f),known=new Map(S.songs.map(s=>[sid(s),s])),reopen=false;
   if(has('order')){S.songs=order.map(i=>{let s=known.get(i);if(!s){s=fat(JSON.parse(to.get('song:'+i).f));ids.set(s,i);known.set(i,s)}return s});let n=order.indexOf(cid);if(n<0){n=Math.max(0,Math.min(S.song,S.songs.length-1));reopen=true}S.song=n}
   for(const k of d)if(k.startsWith('song:')&&to.get(k)){let s=known.get(k.slice(5));if(s&&S.songs.includes(s))putSong(s,to.get(k),k==='song:'+cid)}
   if(has('bare')&&!song()){let b=fat(JSON.parse(to.get('bare').f))?.settings;if(b){S.vjLoops=b.vjLoops||[];putComp(b.comp,{})}}
   if(has('look')){let v=JSON.parse(to.get('look').f),P=proS();if(S.proLive){P.st=null;S.style={...DEFAULT_STYLE,...v};applyStyle()}else{P.stBase=JSON.stringify(S.style);P.st=JSON.stringify(v)===P.stBase?null:{...DEFAULT_STYLE,...v};if(proEnter()){try{applyStyle()}finally{proExit()}}}}
   if(has('frame')){S.frame.tf=JSON.parse(to.get('frame').f);if(S.proLive)S.frame.out=cp(S.frame.tf)}
   if(has('shape')){let[r,x]=JSON.parse(to.get('shape').f);S.resolution=cleanRes(r);S.outStretch=x;outputSettingsChanged()}
   if(has('scroll')&&JSON.parse(to.get('scroll').f)!==!!S.scrollMode)VPK_BY['lyrics.scroll'].set(!S.scrollMode);
   if(has('my')){S.myPresets=JSON.parse(to.get('my').f);window.vpPresets?.mine()}if(has('au'))window.vpAudio.put(JSON.parse(to.get('au').f));
   if(reopen){if(S.songs.length){S.live=0;restoreSongSettings(S.song)}else{stopVJPlayback();S.vjLoops=[]}}
   if(has('inp'))window.vpInp.put(JSON.parse(to.get('inp').f));
   vplRender();vplOutput();proPv();save();render();window.vpClip?.paint?.();if(typeof vfxPanelPaint==='function'){vfxPanelSig='';vfxPanelPaint()}window.vpInp?.render?.()}finally{busy--}}
 const say=(d,m)=>{let n=new Set(d.map(k=>{if(!k.startsWith('song:'))return NAME[k];let s=S.songs.find(x=>'song:'+sid(x)===k);return s?(s===song()?'':'“'+s.name+'” ')+what(k,m):''}).filter(Boolean));if(n.has('songs'))return'songs';return[...n].slice(0,2).join(', ')};
 function what(k,m){try{let a=JSON.parse(m[0].get(k).c),b=JSON.parse(m[1].get(k).c);if(JSON.stringify([a.lines,a.lyricLoops,a.lyricLooks])!==JSON.stringify([b.lines,b.lyricLoops,b.lyricLooks]))return'lyrics';if(a.name!==b.name)return'song name';if(JSON.stringify(a.settings?.comp)!==JSON.stringify(b.settings?.comp))return'layers';return'song'}catch(e){return'song'}}
 function go(from,to,word){rec();let e=from.pop();if(!e){msg('Nothing to '+(word==='Undone'?'undo':'redo'));return false}let old=last,d=differ(e.st,old);to.push({st:old,key:'',d});let text='';try{text=say(d,[e.st,old]);apply(e.st,d)}catch(x){console.error('Undo:',x);msg('Could not '+(word==='Undone'?'undo':'redo')+' this');last=snap();paint();return false}
  last=snap();at=0;tidy();paint();msg(word+(text?': '+text:''));return true}
 const undo=()=>go(past,future,'Undone'),redo=()=>go(future,past,'Redone');
 function paint(){let u=$('#vpDeck [data-vt=undo]'),r=$('#vpDeck [data-vt=redo]'),b=$('#vpDeck [data-vt=reset]');if(u)u.disabled=!past.length;if(r)r.disabled=!future.length;if(b)b.disabled=!vplMoved()&&!vplSized()}
 VPH.mute=1;/* the old timeline rests */window.vplHistRec=soon;window.vplHistSync=()=>{};window.vplUndo=undo;window.vplRedo=redo;window.vplHistPaint=paint;window.undoLyricEdit=undo;
 let dt=0;const sv=window.save;window.save=function(){let r=sv.apply(this,arguments);soon();return r};
 const rs=window.restoreSongSettings;window.restoreSongSettings=function(){if(busy)return rs.apply(this,arguments);/* 1.4 FIX: whoever opens a song has already made it the open one (S.song), while the clips, layers and look in use are still the last song's: writing them down here put them into the song that was being opened, over its own */
  /* the first song of a project that had only layers takes them, unless it brings its own */let t=S.songs.length===1&&S.songs[0]?.settings,b=t&&!t.comp&&!t.vjLoops?.length&&last?.get('bare')?.f;if(b&&b!=='null'){proDeckStore();t.comp=cp(S.comp);t.vjLoops=(S.vjLoops.length?S.vjLoops:fat(JSON.parse(b)).settings.vjLoops||[]).map(l=>({...l}))}
  rec(true);busy++;try{return rs.apply(this,arguments)}finally{busy--;sync()}};
 const vs=window.vlibShow;window.vlibShow=function(){busy++;try{return vs.apply(this,arguments)}finally{busy--;sync(true)}};
 window.vpHistory={undo,redo,rec,sync,can:f=>{flush();return(f?future:past).length>0},state:()=>(flush(),{past:past.map(e=>e.d.join()),future:future.map(e=>e.d.join())})};
 /* Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z everywhere but in a text field, the file manager (its own) and other windows of the app */
 addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;let k=(e.key||'').toLowerCase();if(k!=='z'&&k!=='y')return;let t=e.target,a=document.activeElement;
  if(t?.closest?.('textarea,[contenteditable=""],[contenteditable=true],#vpFiles,#modal')||t?.matches?.('input:not([type=range],[type=checkbox],[type=radio],[type=color],[type=button])')||a?.closest?.('#vpFiles')||document.documentElement.classList.contains('vp-pm-on')||document.querySelector('.vp-confirm-bg')||[...document.querySelectorAll('.modalbg.open')].some(m=>m.id!=='inpDlg'))return;
  e.preventDefault();e.stopImmediatePropagation();k==='y'||e.shiftKey?redo():undo()},true);
 (window.vpProject?.ready||Promise.resolve()).then(async()=>{sync(true);let l=[];try{l=JSON.parse(localStorage.getItem(KEEP)||'[]')}catch(e){}for(const id of l)if(/^(vj|img)-/.test(id)&&!mediaIsReferenced(id))await deleteVJMedia(id).catch(()=>{})})})();

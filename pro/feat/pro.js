/* ===== vPresenter Pro: Preview / Output, decks, visuals that stay when the song changes =====
   The Output side is 2.0's own path, unchanged: S.style, S.comp's live clips, outputBus. Preview is a frame of this same
   page (?output=1&pv=1) on a channel of its own (vpresenter-pro-preview), fed with that state plus what is staged: next
   (clips, per layer), st (the lyric look the sliders set), and the tf of frames (S.frame, a feed clip's tf; out is what the
   Output shows). proTake brings all of it to the Output. State is in proS() (made when first asked for: layers.js calls these
   functions before this file has run). */
function proS(){return window.__pro||(window.__pro={next:new Map(),fnext:new Map(),carry:new Map(),eng:new Map(),from:new Map(),st:null,stBase:'',staging:false,prog:null,due:false,sent:{},bar:0})}
const PRO_PV=/[?&]pv=1/.test(location.search);
/* ---------- engine names: the outputs keep a layer's video by this id, so another song's layer in the same place takes over what plays ---------- */
function proEng(L){return proS().eng.get(L.id)||L.id}
function proCarryId(L){return proS().carry.get(L.id)?.id||null}
function proCarryFx(L){return proS().carry.get(L.id)?.fx||null}
function proFx(L){let f=proS().from.get(L.id);return L.liveCol==null&&f&&f.id===L.liveId?f.fx:vplFxLive(L)}
function proCarryBefore(){try{return vplPayload().layers}catch(e){return null}}
function proCarryAfter(was){let P=proS();P.st=null;P.next.clear();P.carry.clear();P.from.clear();if(!was)return;let used=new Set();
 S.comp.layers.forEach((L,i)=>{let w=was[i],id=w?w.id:L.id;if(used.has(id)||(!w&&was.some(x=>x.id===id)))id=vplUid();used.add(id);P.eng.set(L.id,id);L.liveId=null;L.liveCol=null;
  if(w&&w.liveId){let c=S.vjLoops.some(l=>l.id===w.liveId)?L.cells.indexOf(w.liveId):-1;if(c>=0){L.liveId=w.liveId;L.liveCol=c}else P.carry.set(L.id,{id:w.liveId,fx:w.fx})}});S.comp.liveCol=null}
function proUnstage(L){let P=proS();P.next.delete(L.id);P.carry.delete(L.id);P.from.delete(L.id)}
/* ---------- frames (place and size): x, y, w, h as parts of the screen, r degrees, fx / fy flips, c crop [l,t,r,b], q corner offsets ---------- */
function proFrame(k){let f=S.frame;return f&&f[k]||null}
function proQuad(w,h,q){let p=[[0,0],[w,0],[w,h],[0,h]].map(([x,y],i)=>[x+(q[i*2]||0)*w,y+(q[i*2+1]||0)*h]),[a,b,c,d]=p,sx=a[0]-b[0]+c[0]-d[0],sy=a[1]-b[1]+c[1]-d[1],x1=b[0]-c[0],x2=d[0]-c[0],y1=b[1]-c[1],y2=d[1]-c[1],D=x1*y2-x2*y1||1e-6,g=(sx*y2-x2*sy)/D,k=(x1*sy-sx*y1)/D;
 return'matrix3d('+[(b[0]-a[0]+g*b[0])/w,(b[1]-a[1]+g*b[1])/w,0,g/w,(d[0]-a[0]+k*d[0])/h,(d[1]-a[1]+k*d[1])/h,0,k/h,0,0,1,0,a[0],a[1],0,1].map(n=>+n.toFixed(8)).join(',')+')'}
function proTf(el,tf,ms){let s=el.style,j=JSON.stringify(tf||null);if(el.__tfj===j&&!(tf&&tf.q))return;el.__tfj=j;el.__tf=tf;s.transition=ms>0?'left '+ms+'ms,top '+ms+'ms,width '+ms+'ms,height '+ms+'ms,transform '+ms+'ms,clip-path '+ms+'ms':'';
 if(!tf){['left','top','right','bottom','width','height','transform','transformOrigin','clipPath'].forEach(k=>s[k]='');return}
 s.right=s.bottom='auto';s.left=tf.x*100+'%';s.top=tf.y*100+'%';s.width=tf.w*100+'%';s.height=tf.h*100+'%';
 let c=tf.c||[0,0,0,0],q=tf.q&&tf.q.some(Boolean)?tf.q:null,rs='rotate('+(tf.r||0)+'deg) scale('+(tf.fx?-1:1)+','+(tf.fy?-1:1)+')';s.clipPath=c.some(Boolean)?'inset('+[c[1],c[2],c[3],c[0]].map(n=>n*100+'%').join(' ')+')':'';
 if(q){let P=el.parentElement&&el.parentElement.closest('#outputScreen')||document.getElementById('outputScreen'),w=P.clientWidth*tf.w||1,h=P.clientHeight*tf.h||1;s.transformOrigin='0 0';s.transform='translate('+w/2+'px,'+h/2+'px) '+rs+' translate('+-w/2+'px,'+-h/2+'px) '+proQuad(w,h,q)}
 else{s.transformOrigin='50% 50%';s.transform=rs}}
if(window.ResizeObserver&&$('#outputScreen'))new ResizeObserver(()=>all('#vpLayers,.prf-layer').forEach(el=>{if(el.__tf&&el.__tf.q)proTf(el,el.__tf)})).observe($('#outputScreen'));
function proLerp(a,b,t){let F={x:0,y:0,w:1,h:1,r:0,c:[0,0,0,0]};if(!a&&!b)return null;a=a||F;b=b||F;let m=(x,y)=>(x||0)+((y||0)-(x||0))*t,z=[0,0,0,0,0,0,0,0];return{x:m(a.x,b.x),y:m(a.y,b.y),w:m(a.w,b.w),h:m(a.h,b.h),r:m(a.r,b.r),fx:t<.5?a.fx:b.fx,fy:t<.5?a.fy:b.fy,c:[0,1,2,3].map(i=>m((a.c||F.c)[i],(b.c||F.c)[i])),q:a.q||b.q?z.map((_,i)=>m((a.q||z)[i],(b.q||z)[i])):null}}
/* ---------- T-bar in a window that plays: the staged clips come up over the playing ones as the bar moves ---------- */
function proTbDrop(st){let b=st.tb;st.tb=null;if(b){if(b.v){b.v.remove();vplClearVideo(b.v)}}st.vids.forEach(v=>{if(v.dataset.loopId&&!v.getAnimations().length)v.style.opacity=v===st.vids[st.cur]?'1':'0'})}
function proTbarApply(p){let t=Math.max(0,Math.min(1,+p.t||0));for(const l of p.layers||[]){let st=VPL.map.get(l.id);if(!st||st.mode!=='video')continue;let id=l.liveId||null;if(id===(st.id||null)||t<=0){if(st.tb)proTbDrop(st);continue}
   if(!st.tb||st.tb.id!==id){if(st.tb)proTbDrop(st);st.tb={id,v:null};if(id){let v=vplVideo();st.tb.v=v;st.wrap.insertBefore(v,st.img);st.fx.set(id,l.fx&&l.fx.length?l.fx:null);vplFill(v,id).then(()=>vplGo(v)).catch(()=>{})}}
   VPLP.quiet=Math.max(VPLP.quiet,performance.now()+400);if(st.tb.v)st.tb.v.style.opacity=String(t);let cur=st.vids[st.cur];if(cur.dataset.loopId){cur.getAnimations().forEach(a=>a.cancel());cur.style.opacity=String(1-t)}}
 if(VPL.root)proTf(VPL.root,proLerp(p.frame,p.frameTo,t));if(p.feeds)proFeedsTbar(p.feeds,t)}
function proTbarLand(st,id){let b=st.tb;if(!b)return false;if(b.id!==id||!b.v||b.v.readyState<2){let v=b.v;st.tb=null;if(v){v.remove();vplClearVideo(v)}return false}
 st.tb=null;st.token++;let o=1-st.cur;if(st.vids[o].dataset.loopId)vplRetire(st,o);st.vids[o].remove();st.vids[o]=b.v;b.v.style.opacity='1';vplRetire(st,st.cur);st.cur=o;if(typeof vfxKick==='function')vfxKick();return true}
/* ---------- decks: sets of clips over the same layers, kept in the song's composition (S.comp.decks; the open one is comp's own cells) ---------- */
function proDeckOne(d,layers,n){let cols=Math.max(1,Math.min(VPL_MAX_COLS,parseInt(d?.cols,10)||8)),seen=new Set(),colIds=Array.from({length:cols},(_,k)=>{let v=d?.colIds?.[k];v=typeof v==='string'&&v.length<=24&&!seen.has(v)?v:vplUid();seen.add(v);return v}),cells={};
 layers.forEach(l=>{let a=d?.cells?.[l.id];cells[l.id]=Array.from({length:cols},(_,k)=>Array.isArray(a)&&typeof a[k]==='string'?a[k]:null)});
 return{id:typeof d?.id==='string'&&d.id.length<=24?d.id:vplUid(),name:String(d?.name||'Deck '+n).slice(0,40),cols,colIds,cells,fx:vplFxClean(d?.fx,layers.map(l=>({id:l.id,cells:cells[l.id]})),colIds),baseC:Array.isArray(d?.baseC)?d.baseC.filter(x=>typeof x==='string'):null}}
function proDeckClean(out,c){let ds=Array.isArray(c.decks)&&c.decks.length?c.decks.slice(0,24):[{}];out.decks=ds.map((d,i)=>proDeckOne(d,out.layers,i+1));out.deck=Math.max(0,Math.min(ds.length-1,parseInt(c.deck,10)||0));proDeckStore(out)}
function proDeckStore(C=S.comp){if(!C)return;if(!Array.isArray(C.decks)||!C.decks.length){C.decks=[proDeckOne({},C.layers,1)];C.deck=0}let d=C.decks[C.deck];if(!d)return;d.cols=C.cols;d.colIds=C.colIds.slice();d.cells={};C.layers.forEach(L=>d.cells[L.id]=L.cells.slice());d.fx=JSON.parse(JSON.stringify(C.fx||{}));d.baseC=C.base?.C?.slice()||null}
function proDeckGo(i,quiet){let C=S.comp,P=proS();proDeckStore();if(i===C.deck||!C.decks[i])return;C.layers.forEach(L=>{if(L.liveId&&L.liveCol!=null)P.from.set(L.id,{id:L.liveId,col:C.colIds[L.liveCol],fx:vplFxLive(L)})});
 let d=C.decks[i];C.deck=i;C.cols=d.cols;C.colIds=d.colIds.slice();C.fx=JSON.parse(JSON.stringify(d.fx||{}));C.fxSel=null;C.liveCol=null;
 C.layers.forEach(L=>{let a=d.cells[L.id]||[];L.cells=Array.from({length:d.cols},(_,k)=>a[k]||null);let f=P.from.get(L.id),c=f&&f.id===L.liveId?C.colIds.indexOf(f.col):-1;L.liveCol=c>=0&&L.cells[c]===L.liveId?c:null});
 if(C.base)C.base.C=d.baseC?d.baseC.slice():C.colIds.slice();
 /* undo steps hold one deck's clips: they end when the deck changes */
 let s=song();VPH.past=VPH.past.filter(e=>!(e.k==='comp'&&e.s===s));VPH.future=VPH.future.filter(e=>!(e.k==='comp'&&e.s===s));VPH.mute++;try{vplCommit()}finally{VPH.mute--}vplHistSync();vplHistPaint();if(typeof decorateLyrics==='function')decorateLyrics();proDeckPaint();if(!quiet)msg(d.name)}
function proDeckAdd(copy){let C=S.comp;proDeckStore();if(C.decks.length>=24){msg('Up to 24 decks');return}let src=C.decks[C.deck],d=proDeckOne(copy?{cols:src.cols,cells:src.cells}:{cols:C.cols},C.layers,C.decks.length+1);
 if(copy){d.name=(src.name+' copy').slice(0,40);src.colIds.forEach((id,k)=>C.layers.forEach(L=>{let e=src.fx[L.id+'|'+id];if(e)d.fx[L.id+'|'+d.colIds[k]]=JSON.parse(JSON.stringify(e))}))}
 C.decks.splice(C.deck+1,0,d);proDeckGo(C.deck+1)}
async function proDeckDelete(i){let C=S.comp;if(C.decks.length<2)return;proDeckStore();let d=C.decks[i];if(Object.values(d.cells).some(a=>a.some(Boolean))&&!(await vpConfirm('Delete '+d.name+'?','Its clips are removed. The VJ loops stay in the library.','DELETE')))return;
 if(i===C.deck)proDeckGo(i?i-1:1,true);C.decks.splice(i,1);if(C.deck>i)C.deck--;let s=song();if(s){let m=getLyricMap(s),gone=new Set(d.colIds.map(x=>VPL_COL+x));for(const k of Object.keys(m))if(gone.has(m[k]))delete m[k]}save();decorateLyrics();proDeckPaint()}
function proDeckCols(){return(S.comp?.decks||[]).flatMap((d,i)=>i===S.comp.deck?[]:d.colIds)}
function proDeckOfLink(v){let id=String(v).slice(VPL_COL.length);return(S.comp?.decks||[]).findIndex((d,i)=>i!==S.comp.deck&&d.colIds.includes(id))}
function proDeckForget(set){(S.comp.decks||[]).forEach(d=>Object.keys(d.cells).forEach(k=>d.cells[k]=d.cells[k].map(id=>set.has(id)?null:id)));let P=proS();for(const[k,n]of P.next)if(set.has(n.id))P.next.delete(k)}
function proDeckMap(c,mapId){if(Array.isArray(c.decks))c.decks.forEach(d=>{if(d&&d.cells)Object.keys(d.cells).forEach(k=>d.cells[k]=Array.isArray(d.cells[k])?d.cells[k].map(mapId):[]);if(d&&d.fx)Object.values(d.fx).forEach(e=>{if(e)e.loop=mapId(e.loop)})})}
function proDeckBadge(b,v,i){let k=proDeckOfLink(v);if(k<0)return;let d=S.comp.decks[k],c=d.colIds.indexOf(v.slice(VPL_COL.length)),bd=document.createElement('span');b.classList.add('has-loop');bd.className='lyric-loop-badge vpl-col-badge';bd.title=d.name+', column '+(c+1)+' — opens that deck and plays the column';bd.append('\u25A6 '+d.name+' · '+(c+1));let x=document.createElement('i');x.textContent='\u00d7';x.title='Unlink this lyric';x.onclick=e=>{e.stopPropagation();clearLyricLoop(i)};bd.append(x);b.append(bd)}
function proDeckPaint(){let bar=$('#proDecks');if(!bar||!S.comp)return;if(!S.comp.decks)proDeckStore();let h=S.comp.decks.map((d,i)=>'<button type="button" class="prd-b'+(i===S.comp.deck?' on':'')+'" data-deck="'+i+'" title="'+vplEsc(d.name)+' · double-click to rename · right-click for more">'+vplEsc(d.name)+'</button>').join('')+'<button type="button" class="prd-add" data-deck-add title="Add a deck to this song" aria-label="Add a deck">+</button>';if(bar.__h!==h){bar.innerHTML=h;bar.__h=h}}
/* ---------- staging clips ---------- */
function proIsStaged(L,c){let n=proS().next.get(L.id);return !!n&&n.deck===S.comp.deck&&n.col===c}
function proStageClip(li,col){let L=S.comp.layers[li],P=proS();if(!L)return;let id=L.cells[col]||null,o=L.liveCol;if(id){let was=L.liveId;L.liveId=id;L.liveCol=col;let fx=vplFxLive(L);L.liveId=was;L.liveCol=o;P.next.set(L.id,{id,col,deck:S.comp.deck,fx})}else P.next.set(L.id,{id:null,col,deck:S.comp.deck,fx:null});S.comp.sel=li;vplRender();proPv();proMark()}
function proStageColumn(c){S.comp.layers.forEach((L,i)=>proStageClip(i,c))}
/* ---------- what Preview shows ---------- */
function proPvLayers(){let p=vplPayload(),P=proS();p.layers.forEach((l,i)=>{let n=P.next.get(S.comp.layers[i].id);if(n){l.liveId=n.id;l.fx=n.fx}});p.frame=proFrame('tf');return p}
function proStyle(){let P=proS();if(P.st&&P.stBase!==JSON.stringify(S.style)){P.st=null}return P.st||S.style}
function proPv(force){let P=proS();if(!P.bus)return;if(force)P.sent={};if(P.due)return;P.due=true;queueMicrotask(()=>{P.due=false;try{if(P.staging)return;
  let put=(k,m)=>{let j=JSON.stringify(m);if(P.sent[k]!==j){P.sent[k]=j;P.bus.postMessage(m)}},s=song(),i=pendingLyric===null?S.live:pendingLyric;
  put('settings',{type:'settings',resolution:S.resolution,vjSize:S.vjSize,stretch:S.outStretch===true});
  let look=proStyle(),scroll=window.vpScroll?vpScroll.state(P.st):{on:0};if(scroll.on)scroll={...scroll,v:1};
  put('sync',{type:'sync',...lyricLookFontsMsg(),scroll,text:s?formatOutputLyric(s.lines[i]||''):'',style:{...look},visible:true,loopId:null,loops:[],transition:S.transition,durations:S.vjDurations.slice(),durationIndex:S.durationIndex});
  put('layers',proPvLayers());put('feeds',proFeedsPayload(true));proMark();window.proBoxPaint&&proBoxPaint()}catch(e){console.error(e)}})}
function proDirty(){let P=proS(),st=P.st&&JSON.stringify(P.st)!==JSON.stringify(S.style),out=false;try{let a=vplPayload(),b=proPvLayers();out=JSON.stringify([a.layers.map(l=>[l.liveId,l.fx]),a.frame])!==JSON.stringify([b.layers.map(l=>[l.liveId,l.fx]),b.frame])||JSON.stringify(proFeedsPayload(false))!==JSON.stringify(proFeedsPayload(true))}catch(e){}return !!st||out}
function proMark(){let m=$('#proMid');if(!m)return;m.classList.toggle('ready',proDirty());m.querySelectorAll('[data-pt]').forEach(b=>b.classList.toggle('on',b.dataset.pt===S.transition));m.querySelectorAll('[data-pd]').forEach(b=>{b.classList.toggle('on',+b.dataset.pd===S.durationIndex);b.textContent=S.vjDurations[b.dataset.pd]});let l=m.querySelector('[data-plive]');l.classList.toggle('on',!!S.proLive);l.setAttribute('aria-pressed',String(!!S.proLive))}
/* ---------- TAKE ---------- */
function proTake(tr){let P=proS();if(!proDirty()){msg('Preview and Output are the same');proBarReset();return false}let keep=S.transition;if(tr)S.transition=tr;let d=S.transition==='CUT'?0:Number(S.vjDurations[S.durationIndex])||300;try{
  if(P.st){let st=proStyle();P.st=null;if(st!==S.style){let move=S.style.x!==st.x||S.style.y!==st.y;S.style=st;if(move&&d)proGlide(d);applyStyle();}}
  if(JSON.stringify(proFrame('tf'))!==JSON.stringify(proFrame('out')))S.frame.out=JSON.parse(JSON.stringify(S.frame.tf));
  proFeedsTake();
  for(const L of S.comp.layers){let n=P.next.get(L.id);if(!n)continue;proUnstage(L);L.liveId=n.id;L.liveCol=n.id&&n.deck===S.comp.deck&&L.cells[n.col]===n.id?n.col:null;if(n.id&&L.liveCol==null)P.from.set(L.id,{id:n.id,col:S.comp.decks[n.deck]?.colIds[n.col],fx:n.fx})}
  P.next.clear();P.move=d;vplCommitLive();proFeedsOut();publishOutput()}finally{P.move=0;S.transition=keep}proBarReset();proPv();save();return true}
function proGlide(d){all('.screen-text').forEach(t=>{t.style.transition='left '+d+'ms,top '+d+'ms';setTimeout(()=>t.style.transition='',d+80)});try{outputBus.postMessage({type:'pro-glide',d})}catch(e){}}
function proBarReset(){let P=proS();P.bar=0;let r=$('#proBar');if(r)r.value=0}
function proBarMove(v){let P=proS(),t=Math.max(0,Math.min(1,v/100));if(t>=1){P.bar=0;if(!proTake('CUT'))proBarReset();return}P.bar=t;let a=proPvLayers(),m={type:'vp-tbar',t,layers:a.layers,frame:proFrame('out'),frameTo:a.frame,feeds:proFeedsPayload(true)};if(!outputConnected)proTbarApply(m);try{outputBus.postMessage(m)}catch(e){}}
if(isOutputWindow&&typeof outputBus!=='undefined'&&outputBus)outputBus.addEventListener('message',e=>{if(e.data?.type==='pro-glide')proGlide0(e.data.d)});
function proGlide0(d){all('.screen-text').forEach(t=>{t.style.transition='left '+d+'ms,top '+d+'ms';setTimeout(()=>t.style.transition='',d+80)})}
/* ---------- sliders set Preview only (unless EDIT LIVE is on): while a control in Lyrics Settings or the presets handles an
   event, S.style is the staged look; the live one comes back right after ---------- */
function proEnter(){let P=proS();if(P.staging||S.proLive)return false;P.prog=S.style;let j=JSON.stringify(S.style);if(P.st&&P.stBase!==j)P.st=null;P.stBase=j;S.style={...(P.st||S.style)};P.staging=true;return true}
function proExit(){let P=proS();if(!P.staging)return;let st=S.style;S.style=P.prog;P.staging=false;P.st=JSON.stringify(st)===JSON.stringify(S.style)?null:st;proPv()}
function proStage(fn){let mine=proEnter();try{fn()}finally{if(mine)proExit()}}
(function(){if(!VP141.ui)return;const P=proS();
 S.vjSize=cleanVj({});if(!S.frame||typeof S.frame!=='object')S.frame={tf:null,out:null};
 let as=window.applyStyle,ap=window.applyLyricPosition,half=f=>function(){let P=proS();if(P.staging)proText=false;else if(P.st)proUi=false;try{return f.apply(this,arguments)}finally{proText=proUi=true}};window.applyStyle=half(as);window.applyLyricPosition=half(ap);
 let sv=window.save;window.save=function(){let P=proS();if(!P.staging)return sv.apply(this,arguments);let st=S.style;S.style=P.prog;P.staging=false;try{return sv.apply(this,arguments)}finally{S.style=st;P.staging=true}};
 let po=window.publishOutput;window.publishOutput=function(){if(proS().staging)return;let r=po.apply(this,arguments);proPv();return r};
 let vo=window.vplOutput;window.vplOutput=function(){let r=vo.apply(this,arguments);proPv();return r};
 let vr=window.vplRender;window.vplRender=function(){let r=vr.apply(this,arguments);proDeckPaint();return r};
 let rs=window.renderScreens;if(typeof rs==='function')window.renderScreens=function(){let r=rs.apply(this,arguments);proPv();return r};
 const inStyle=t=>t&&t.closest&&t.closest('aside.settings,#vpPresetsPanel,#lyricPresets')&&!t.closest('#proFeeds');
 for(const ev of['input','change','click'])addEventListener(ev,e=>{if(!inStyle(e.target)||!proEnter())return;setTimeout(proExit,0)},true),addEventListener(ev,()=>proExit());
 P.bus=new BroadcastChannel('vpresenter-pro-preview');P.bus.onmessage=e=>{if(e.data?.type==='request')proPv(true)};
 document.body.classList.add('pro-ui');let main=$('.main'),pv=document.createElement('section');pv.id='proPv';pv.setAttribute('aria-label','Preview');pv.innerHTML='<span class="pro-tag pv">PREVIEW</span><div class="pro-scr"><iframe title="Preview" tabindex="-1" src="'+location.pathname+'?output=1&pv=1"></iframe><div id="proBox" tabindex="0" aria-label="Preview: click an element to move or size it"></div></div>';
 let mid=document.createElement('section');mid.id='proMid';mid.setAttribute('aria-label','Quick transition');
 mid.innerHTML='<b>TRANSITION</b>'+[['FADE','FADE'],['CUT','CUT'],['FTB','F-T-B']].map(([v,t])=>'<button type="button" data-pt="'+v+'" title="Send Preview to Output with '+t+'">'+t+'</button>').join('')+'<div class="pro-dur">'+[0,1,2].map(i=>'<button type="button" data-pd="'+i+'" title="Transition time in ms"></button>').join('')+'</div><label class="pro-bar" title="T-Bar: drag to the right to bring Preview into Output by hand"><input id="proBar" type="range" min="0" max="100" value="0" step="0.5" aria-label="T-Bar"></label><button type="button" data-plive title="On: sliders and Preview moves go straight to Output">EDIT LIVE</button>';
 let tag=document.createElement('span');tag.className='pro-tag out';tag.textContent='OUTPUT';$('.stage').append(tag);main.append(pv,mid);let scb=$('#scrollModeButton');if(scb)mid.append(scb);
 let fit=()=>{let b=pv.querySelector('.pro-scr'),f=b.firstElementChild,r=curRes()||{w:1920,h:1080},k=Math.min((pv.clientWidth-16)/r.w,(pv.clientHeight-16)/r.h);if(!(k>0))return;let vw=Math.min(1280,r.w),vh=vw*r.h/r.w,W=r.w*k,H=r.h*k;b.style.width=W+'px';b.style.height=H+'px';/* Output takes exactly Preview's size */document.documentElement.style.setProperty('--pro-w',W+'px');document.documentElement.style.setProperty('--pro-h',H+'px');f.style.width=vw+'px';f.style.height=vh+'px';f.style.transform='scale('+W/vw+')';window.proBoxPaint&&proBoxPaint()};
 new ResizeObserver(fit).observe(pv);fit();let ao=window.applyOutputSettings;window.applyOutputSettings=function(){let r=ao.apply(this,arguments);fit();proPv();return r};
 mid.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.id==='scrollModeButton'){b.blur();return}if(b.dataset.pt){document.querySelector('.pill[data-t="'+b.dataset.pt+'"]')?.click();proTake()}else if(b.dataset.pd!=null)document.querySelector('[data-duration="'+b.dataset.pd+'"]')?.click();else{S.proLive=!S.proLive;if(S.proLive&&proDirty())proTake();save();msg(S.proLive?'Edits go straight to Output':'Edits wait in Preview')}proMark();b.blur()});
 $('#proBar').addEventListener('input',e=>proBarMove(+e.target.value));$('#proBar').addEventListener('change',e=>{if(+e.target.value<100&&proS().bar<.02){proBarMove(0);proBarReset()}});
 /* the times show as buttons only: a right-click (here or between the screens) opens the box to change one */
 const durEdit=i=>{let c=document.querySelectorAll('#durationPresets .duration-card')[i],n=c?.querySelector('.duration-edit');if(!n)return;c.classList.add('editing');n.focus();n.select();n.addEventListener('blur',()=>c.classList.remove('editing'),{once:true})};
 $('#durationPresets').addEventListener('contextmenu',e=>{let b=e.target.closest('[data-duration]');if(!b)return;e.preventDefault();e.stopPropagation();durEdit(+b.dataset.duration)});
 $('#durationPresets').addEventListener('keydown',e=>{if(e.target.matches('.duration-edit')&&(e.key==='Enter'||e.key==='Escape')){if(e.key==='Escape')e.target.value=S.vjDurations[+e.target.dataset.durationEdit];e.target.blur()}});
 mid.addEventListener('contextmenu',e=>{let b=e.target.closest('[data-pd]');if(!b)return;e.preventDefault();e.stopPropagation();durEdit(+b.dataset.pd)});
 /* decks bar, under the layers */
 let bar=document.createElement('div');bar.id='proDecks';bar.setAttribute('aria-label','Decks');$('#vpDeck .vpl-bar').prepend(bar);proDeckPaint();
 bar.addEventListener('click',e=>{let b=e.target.closest('[data-deck]');if(b)proDeckGo(+b.dataset.deck);else if(e.target.closest('[data-deck-add]'))proDeckAdd()});
 const ren=i=>{let b=bar.querySelector('[data-deck="'+i+'"]'),d=S.comp.decks[i],n=document.createElement('input');if(!b||!d)return;n.className='prd-in';n.value=d.name;n.maxLength=40;b.replaceWith(n);n.focus();n.select();let done=false,end=ok=>{if(done)return;done=true;if(ok&&n.value.trim())d.name=n.value.trim();bar.__h='';proDeckPaint();save();decorateLyrics()};n.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')end(true);else if(e.key==='Escape')end(false)};n.onblur=()=>end(true)};
 bar.addEventListener('dblclick',e=>{let b=e.target.closest('[data-deck]');if(b)ren(+b.dataset.deck)});
 bar.addEventListener('contextmenu',e=>{let b=e.target.closest('[data-deck]');if(!b)return;e.preventDefault();e.stopPropagation();let i=+b.dataset.deck,C=S.comp,mv=k=>{proDeckStore();let cur=C.decks[C.deck];C.decks.splice(i+k,0,C.decks.splice(i,1)[0]);C.deck=C.decks.indexOf(cur);save();proDeckPaint()};
  vpMenu(e.clientX,e.clientY,[{label:'Rename deck',act:()=>ren(i)},{label:'Duplicate deck',act:()=>{proDeckGo(i,true);proDeckAdd(true)}},{label:'Move left',disabled:!i,act:()=>mv(-1)},{label:'Move right',disabled:i>=C.decks.length-1,act:()=>mv(1)},{sep:true},{label:'Delete deck',danger:true,disabled:C.decks.length<2,act:()=>proDeckDelete(i)}])});
 vpkAdd('pro.take','PREVIEW / OUTPUT','Send Preview to Output','any',null,()=>proTake());vpkAdd('pro.cut','PREVIEW / OUTPUT','Cut Preview to Output','any',null,()=>proTake('CUT'));vpkAdd('pro.deckNext','DECKS','Next deck','layers',null,()=>proDeckGo((S.comp.deck+1)%S.comp.decks.length));vpkAdd('pro.deckPrev','DECKS','Previous deck','layers',null,()=>proDeckGo((S.comp.deck-1+S.comp.decks.length)%S.comp.decks.length));
 window.vpPro={state:proS,take:proTake,bar:proBarMove,stage:proStageClip,deck:proDeckGo,addDeck:proDeckAdd,dirty:proDirty};
 proMark();proPv()})();

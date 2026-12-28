/* ===== 2.0.11 VISUALS: ready-made visuals, the file manager's VISUALS tab (between the playlist and EFFECTS).
   VIDEO EFFECTS > FLASH: Flash and Fade Flash, each Fast / Medium / Slow (VIS_FX): white bars over the VJ picture and
   under the lyric in every output (#vpVis, after #vpFxo; sent as vp-vis {id, seq}). The bars are those of the clips in
   EFFECTS\FLASH, read frame by frame (VIS_FLASH, visdata.js: edges in 1920ths of the width, then per frame one digit 0-8
   per bar, its brightness in eighths); Flash Medium / Slow are its bars at half and a quarter of the speed. One plays at
   a time and loops until it is switched off. Commands
   vis.* (keys; MIDI learns them as Hold) and vis.off play one over everything. 2.0.15: the tiles only drag (and add from
   their right-click menu): a click, a press or Enter on one no longer plays it. window.vpVisuals for tests.
   2.0.12: each effect is also a VJ loop. A tile dragged onto a layer slot or the VJ loops (drag type
   application/x-vp-visual), or its right-click menu, adds its loop (assets/visuals/<type>-<speed>.mp4, written by
   tools/visuals/fx-videos.mjs: the same bars in grey on black) in the loop group VISUALS, with the loop's vis = its id;
   one already a VJ loop is not added twice. A layer it goes in is set to Screen when it is on Alpha and holds no other
   kind of clip, so only the bars cover the layers under it (Screen of grey k/8 = white at k/8: the same picture). ===== */
const VIS_UI=!!(typeof VP141!=='undefined'&&VP141.ui);
const VIS_FX=[
 {id:'flash.fast',type:'Flash',speed:'Fast',pat:'hard',fps:24},
 {id:'flash.medium',type:'Flash',speed:'Medium',pat:'hard',fps:12},
 {id:'flash.slow',type:'Flash',speed:'Slow',pat:'hard',fps:6},
 {id:'fade.fast',type:'Fade Flash',speed:'Fast',pat:'fade1',fps:24},
 {id:'fade.medium',type:'Fade Flash',speed:'Medium',pat:'fade2',fps:24},
 {id:'fade.slow',type:'Fade Flash',speed:'Slow',pat:'fade3',fps:24}];
const VIS_DRAG='application/x-vp-visual';
const VIS_FXBY=new Map(VIS_FX.map(d=>[d.id,d])),VIS_TYPES=[['Flash','Bars that cut on and off'],['Fade Flash','Bars that flash and fade out']];
/* each pattern's frames as CSS gradients (made once) */
const VISG={};
function visFrames(pat){if(VISG[pat])return VISG[pat];let P=VIS_FLASH[pat],E=P.e,W=E[E.length-1],pc=x=>(x/W*100).toFixed(3)+'%';
 return VISG[pat]=P.f.map(row=>{let s=[];for(let i=0;i<row.length;i++){let k=+row[i];s.push('rgba(255,255,255,'+(k/8)+') '+pc(E[i])+' '+pc(E[i+1]))}return 'linear-gradient(90deg,'+s.join(',')+')'})}

/* ---------- the player: every window that shows the VJ picture (main window's stage, Project / VJ Loop Output, web pages) ---------- */
const VISP={id:null,seq:-1,t0:0,raf:0,last:-1};
function visEl(){let scr=$('#outputScreen');if(!scr)return null;let e=document.getElementById('vpVis');
 if(!e||!e.isConnected){try{if(typeof vfxoEl==='function')vfxoEl()}catch(x){}e=document.createElement('div');e.id='vpVis';e.setAttribute('aria-hidden','true');$('#outputText').before(e)}return e}
function visApply(id,seq){let d=id&&VIS_FXBY.get(id);
 if(!d){VISP.id=null;if(VISP.raf)cancelAnimationFrame(VISP.raf);VISP.raf=0;let e=document.getElementById('vpVis');if(e){e.style.backgroundImage='';e.classList.remove('on')}return}
 if(VISP.id!==id||VISP.seq!==seq){VISP.id=id;VISP.seq=seq;VISP.t0=performance.now();VISP.last=-1}
 let e=visEl();if(e)e.classList.add('on');if(!VISP.raf)VISP.raf=requestAnimationFrame(visTick)}
function visTick(now){VISP.raf=0;let d=VIS_FXBY.get(VISP.id);if(!d)return;let fr=visFrames(d.pat),i=Math.floor(Math.max(0,now-VISP.t0)*d.fps/1000)%fr.length;
 if(i!==VISP.last){VISP.last=i;let e=visEl();if(e)e.style.backgroundImage=fr[i]}VISP.raf=requestAnimationFrame(visTick)}
if(typeof isOutputWindow!=='undefined'&&isOutputWindow&&!isOverlayPage&&!isChromaWindow&&typeof outputBus!=='undefined'&&outputBus)outputBus.addEventListener('message',e=>{let d=e.data;if(d?.type==='vp-vis')visApply(d.id,d.seq)});

/* ---------- the main window: what plays, the commands, the tab ---------- */
const VISS={id:null,seq:0};
function visSend(){visApply(VISS.id,VISS.seq);try{if(typeof outputBus!=='undefined'&&outputBus&&vpBooted)outputBus.postMessage({type:'vp-vis',id:VISS.id,seq:VISS.seq})}catch(e){}
 document.body.classList.toggle('vis-fx-on',!!VISS.id);visPaintFx()}
/* on: true / false, or left out to switch it */
function visFx(id,on){if(!VIS_FXBY.has(id))return false;let cur=VISS.id===id;if(on===undefined)on=!cur;
 if(on){VISS.id=id;VISS.seq++}else if(cur)VISS.id=null;else return false;visSend();return true}
function visStop(){if(!VISS.id)return false;VISS.id=null;visSend();return true}

let visEl0=null;
function visFxHtml(){return '<div class="vis-cat" role="presentation">FLASH</div>'+VIS_TYPES.map(([t,desc])=>'<div class="vis-fxrow"><div class="vis-fxname"><b>'+t+'</b><span>'+desc+'</span></div><div class="vis-fxgrid" role="presentation">'+
  VIS_FX.filter(d=>d.type===t).map(d=>'<div class="vis-ftile" role="option" tabindex="-1" draggable="true" data-vfx="'+d.id+'" aria-label="'+t+' '+d.speed+'" title="'+t+' · '+d.speed+'\nDrag onto a layer slot or the VJ loops to use it as a VJ loop">'+
  '<div class="vis-fth"><i class="vis-fpat"></i><span class="vis-on">ON</span><span class="vis-inl">IN LOOPS</span></div><span class="vis-name">'+d.speed+'</span></div>').join('')+'</div></div>').join('')}
function visPaintFx(){let el=visEl0;if(!el)return;el.querySelectorAll('.vis-ftile[data-vfx]').forEach(t=>{let on=VISS.id===t.dataset.vfx;t.classList.toggle('on',on);t.classList.toggle('used',!!visLoopOf(t.dataset.vfx));visTileAnim(t,on||t.matches(':hover'))});
 let f=el.querySelector('.vis-foot');if(f){let t=VISS.id?'ON: '+(d=>d.type+' · '+d.speed)(VIS_FXBY.get(VISS.id))+' · Esc: stop':'Drag to a layer slot or the VJ loops';if(f.textContent!==t)f.textContent=t}}
/* the effect tiles' small moving pictures (while the pointer is on one, and while it plays) */
const visAnim=new Map();let visAnimRaf=0;
function visTileAnim(t,on){let d=VIS_FXBY.get(t.dataset.vfx),p=t.querySelector('.vis-fpat');if(!d||!p)return;
 if(on){if(!visAnim.has(t))visAnim.set(t,performance.now());if(!visAnimRaf)visAnimRaf=requestAnimationFrame(visAnimTick)}else{visAnim.delete(t);p.style.backgroundImage=visFrames(d.pat)[0]}}
function visAnimTick(now){visAnimRaf=0;for(const [t,t0] of visAnim){if(!t.isConnected){visAnim.delete(t);continue}let d=VIS_FXBY.get(t.dataset.vfx),fr=visFrames(d.pat);t.querySelector('.vis-fpat').style.backgroundImage=fr[Math.floor((now-t0)*d.fps/1000)%fr.length]}
 if(visAnim.size)visAnimRaf=requestAnimationFrame(visAnimTick)}
/* ---------- each effect as a VJ loop ---------- */
const visFile=id=>'assets/visuals/'+id.replace('.','-')+'.mp4',visName=d=>d.type+' · '+d.speed;
function visLoopOf(id){return S.vjLoops.find(l=>l.vis===id)||null}
const visIsFxLoop=lid=>{let l=lid&&S.vjLoops.find(x=>x.id===lid);return !!(l&&(VIS_FXBY.has(l.vis)||l.over||S.myEffects?.some(e=>e.id===lid)))}; /* 2.0.16: or an overlay of the user's own (My effects) */
/* the loop's picture: its brightest early frame, the bars on the tiles' dark blue */
function visThumb(d){let P=VIS_FLASH[d.pat],E=P.e,W=E[E.length-1],best=0,bs=-1;P.f.slice(0,24).forEach((r,i)=>{let s=[...r].reduce((a,k)=>a+ +k,0);if(s>bs){bs=s;best=i}});
 let c=document.createElement('canvas');c.width=320;c.height=180;let g=c.getContext('2d');g.fillStyle='#05080c';g.fillRect(0,0,320,180);
 let row=P.f[best];for(let i=0;i<row.length;i++){let k=+row[i];if(!k)continue;g.fillStyle='rgba(255,255,255,'+(k/8)+')';let x0=E[i]/W*320,x1=E[i+1]/W*320;g.fillRect(x0,0,x1-x0,180)}
 return c.toDataURL('image/jpeg',.85)}
/* a layer it goes in: Screen when it is on Alpha and holds only these effects (said in the message) */
function visScreen(li,col){let L=S.comp.layers[li];if(!L||(L.blend||'normal')!=='normal')return 0;
 if(L.cells.some((id,c)=>id&&c!==col&&!visIsFxLoop(id)))return -1;L.blend='screen';return 1}
function visBlendNote(r,li){let n=vplLayerName(S.comp.layers[li],li);return r>0?' '+n+' now blends with Screen, so only the bars cover the layers under it.':r<0?' Set '+n+"'s blend to Screen or Add so the black around the bars is see-through.":''}
/* add an effect as a VJ loop (z: the layer slot it was dropped on; to: 'layer' = the selected layer's next empty slot) */
let visQ=Promise.resolve();
function visAdd(id,z,to){let d=VIS_FXBY.get(id);if(!d)return Promise.resolve(false);return visQ=visQ.catch(()=>{}).then(()=>visAddNow(d,z,to))}
async function visAddNow(d,z,to){let layers=S.vjLayout==='layers'&&S.comp?.layers?.length&&typeof vplSetCell==='function',li=-1,col=-1;
 if(layers&&z&&z.kind==='cell'){li=+z.el.dataset.layer;col=+z.el.dataset.col}
 else if(layers&&(to==='layer'||(z&&z.kind==='vj'))){li=S.comp.sel|0;let L=S.comp.layers[li]||S.comp.layers[0];li=S.comp.layers.indexOf(L);col=L.cells.findIndex(x=>!x);if(col<0)col=S.comp.cols}
 /* on a slot with a clip: over that clip, in a layer above (as My effects) */
 if(li>=0&&col<S.comp.cols&&S.comp.layers[li].cells[col]&&!visIsFxLoop(S.comp.layers[li].cells[col])&&typeof mfxOver==='function'){let k=mfxOver(li,col);if(k<0){msg('No layer above has a free slot in column '+(col+1)+'.');return false}li=k}
 let ex=visLoopOf(d.id);
 if(ex){let n=S.vjLoops.indexOf(ex)+1;if(li<0){msg(visName(d)+' is already VJ loop '+n+'.');return false}
  if(col>=S.comp.cols){msg(visName(d)+' is VJ loop '+n+'; '+vplLayerName(S.comp.layers[li],li)+' has no empty slot.');return false}
  let r=visScreen(li,col);vplSetCell(li,col,ex.id);vplCommit();msg(visName(d)+' (VJ loop '+n+') put in '+vplLayerName(S.comp.layers[li],li)+'.'+visBlendNote(r,li));return true}
 if(S.vjLoops.length>=50){msg('You can add up to 50 VJ loops.');return false}
 let f;try{let res=await fetch(visFile(d.id));if(!res.ok)throw new Error(res.status);f=new File([await res.blob()],visName(d)+'.mp4',{type:'video/mp4'})}catch(e){console.error('vPresenter visuals:',e);msg('Could not read '+visName(d)+'.');return false}
 let before=new Set(S.vjLoops.map(l=>l.id)),r=0,was=null;
 if(li>=0){let L=S.comp.layers[li];was=L.blend;r=visScreen(li,col);await vplImportFiles([f],li,col)}else await vp20AddLoops([f]);
 let nl=S.vjLoops.filter(l=>!before.has(l.id));
 if(!nl.length){if(r>0&&li>=0&&S.comp.layers[li]){S.comp.layers[li].blend=was;vplCommit()}return false}
 let th=visThumb(d);nl.forEach(l=>{l.vis=d.id;l.group='VISUALS';l.thumbnail=th});save();renderLoops();if(li>=0)vplRender();
 let n=S.vjLoops.indexOf(nl[0])+1;msg(li>=0?visName(d)+' (VJ loop '+n+') added to '+vplLayerName(S.comp.layers[li],li)+'.'+visBlendNote(r,li):visName(d)+' added as VJ loop '+n+'.');visPaintFx();return true}
function visMenu(t,x,y){let d=VIS_FXBY.get(t.dataset.vfx);if(!d)return;let ex=visLoopOf(d.id),layers=S.vjLayout==='layers'&&S.comp?.layers?.length,items=[];
 if(VISS.id===d.id)items.push({label:'Turn off',act:()=>visFx(d.id,false)},{sep:true});
 if(layers){let L=S.comp.layers[S.comp.sel|0]||S.comp.layers[0];items.push({label:'Put in '+vplLayerName(L,S.comp.layers.indexOf(L)),act:()=>{visLeave();visAdd(d.id,null,'layer')}})}
 else items.push({label:ex?'Already VJ loop '+(S.vjLoops.indexOf(ex)+1):'Add to the VJ loops',disabled:!!ex,act:()=>{visLeave();visAdd(d.id)}});
 vpMenu(x,y,items)}
/* after an effect was put somewhere the arrow keys go back to the lyrics */
function visLeave(){let a=document.activeElement;if(a?.closest?.('.vis-pane'))a.blur()}
/* keys while the focus is in the tab (called by the file manager's key handler) */
window.visLibKey=function(e){let a=document.activeElement,pane=a?.closest?.('.vis-pane');if(!pane)return false;
 let items=[...pane.querySelectorAll('.vis-ftile')],i=items.indexOf(a.closest('.vis-ftile'));
 if(i<0){if(e.key==='ArrowDown'&&items.length){e.preventDefault();visSelect(items[0]);return true}return false}
 if(/^Arrow/.test(e.key)){e.preventDefault();let cur=items[i],r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,best=null,bd=1e9;
  for(const t of items){if(t===cur)continue;let q=t.getBoundingClientRect(),dx=q.left+q.width/2-cx,dy=q.top+q.height/2-cy;
   let ok=e.key==='ArrowRight'?dx>4&&Math.abs(dy)<r.height/2:e.key==='ArrowLeft'?dx<-4&&Math.abs(dy)<r.height/2:e.key==='ArrowDown'?dy>4:dy<-4;if(!ok)continue;let dd=Math.abs(dx)+Math.abs(dy)*2;if(dd<bd){bd=dd;best=t}}
  if(!best&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))best=items[i+(e.key==='ArrowRight'?1:-1)];if(best)visSelect(best);return true}
 if(e.key==='Enter'||e.key===' '){e.preventDefault();return true}
 if(e.key==='Escape'&&VISS.id){e.preventDefault();visStop();return true}
 return false};
function visSelect(t){visEl0?.querySelectorAll('.vis-ftile.sel').forEach(x=>{x.classList.remove('sel');x.setAttribute('aria-selected','false')});t.classList.add('sel');t.setAttribute('aria-selected','true');t.focus({preventScroll:true});t.scrollIntoView({block:'nearest'})}
window.vpVisPane=function(el){if(!el||el.__vis||!VIS_UI)return;el.__vis=true;visEl0=el;el.classList.add('vis-pane');
 el.innerHTML='<div class="vpf-bar"><span class="vpf-tag">VISUALS</span><span class="vis-title">VIDEO EFFECTS</span></div>'+
  '<div class="vis-body"><div class="vis-sec" role="listbox" aria-label="Video effects">'+visFxHtml()+'</div></div><div class="vis-foot" aria-live="polite"></div>';
 const F=el.querySelector('.vis-sec');
 /* 2.0.15: only dragged (a click just selects the tile) */
 F.addEventListener('pointerdown',e=>{let t=e.target.closest('.vis-ftile');if(t&&e.button===0)visSelect(t)});
 F.addEventListener('dragstart',e=>{let t=e.target.closest('.vis-ftile');if(!t)return;try{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData(VIS_DRAG,t.dataset.vfx);e.dataTransfer.setData('text/plain',visName(VIS_FXBY.get(t.dataset.vfx)));let th=t.querySelector('.vis-fth');if(th)e.dataTransfer.setDragImage(th,40,22)}catch(x){}});
 F.addEventListener('dragend',visLeave);
 F.addEventListener('contextmenu',e=>{let t=e.target.closest('.vis-ftile');if(!t)return;e.preventDefault();visSelect(t);visMenu(t,e.clientX,e.clientY)});
 F.addEventListener('pointerover',e=>{let t=e.target.closest('.vis-ftile');if(t)visTileAnim(t,true)});
 F.addEventListener('pointerout',e=>{let t=e.target.closest('.vis-ftile');if(t&&!t.contains(e.relatedTarget))visTileAnim(t,VISS.id===t.dataset.vfx)});
 visPaintFx()};
(function(){if(!VIS_UI)return;
 /* an effect dragged onto the VJ loops or a layer slot */
 const isVis=e=>!!e.dataTransfer?.types?.includes(VIS_DRAG)&&!e.target.closest?.('#vpInputsPanel')/* inputs.js */,zone=e=>{let z=typeof vp20DropZone==='function'?vp20DropZone(e.target):null;return z&&(z.kind==='cell'||z.kind==='vj')?z:null},light=z=>{try{vp20Light(z)}catch(x){}};
 document.addEventListener('dragover',e=>{if(!isVis(e))return;e.stopImmediatePropagation();let z=zone(e);light(z);if(!z)return;e.preventDefault();e.dataTransfer.dropEffect='copy'},true);
 document.addEventListener('drop',e=>{if(!isVis(e))return;e.stopImmediatePropagation();let z=zone(e);light(null);if(!z)return;e.preventDefault();visAdd(e.dataTransfer.getData(VIS_DRAG),z)},true);
 document.addEventListener('dragend',()=>light(null),true);
 /* the IN LOOPS marks follow the VJ loops (added, deleted, another playlist) */
 let rl=window.renderLoops;if(typeof rl==='function')window.renderLoops=function(){let r=rl.apply(this,arguments);try{visPaintFx()}catch(e){}return r};
 /* a new output window gets the effect that plays */
 let po=window.publishOutput;if(typeof po==='function')window.publishOutput=function(){let r=po.apply(this,arguments);try{if(typeof outputBus!=='undefined'&&outputBus&&vpBooted)outputBus.postMessage({type:'vp-vis',id:VISS.id,seq:VISS.seq})}catch(e){}return r};
 /* commands (keys, MIDI): each effect switches; MIDI learns them as Hold (on while the pad is down) */
 if(typeof vpkAdd==='function'&&typeof VPK_BY!=='undefined'){const G='VISUALS';
  for(const d of VIS_FX){let id='vis.'+d.id;vpkAdd(id,G,d.type+' · '+d.speed+' (MIDI: while held)','any',null,()=>visFx(d.id));let c=VPK_BY[id];if(c){c.get=()=>VISS.id===d.id;c.set=v=>visFx(d.id,!!v);c.hold=true}}
  vpkAdd('vis.off',G,'Video effects off','any',null,()=>visStop());
  if(typeof vpkReindex==='function')try{vpkReindex()}catch(e){}}
 window.vpVisuals={effects:()=>VIS_FX.map(d=>({id:d.id,type:d.type,speed:d.speed,fps:d.fps,frames:VIS_FLASH[d.pat].f.length})),
  fx:(id,on)=>id?visFx(id,on):visStop(),add:(id,z,to)=>visAdd(id,z,to),loopOf:id=>visLoopOf(id)?.id||null,playing:()=>VISS.id,frame:()=>({id:VISP.id,frame:VISP.last,bg:document.getElementById('vpVis')?.style.backgroundImage||''})};
})();

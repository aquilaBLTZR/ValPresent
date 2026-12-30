/* ===== 2.0.16 MY EFFECTS: the user's own overlay videos (light leaks, particles, flashes on black), a library of its own
   in the file manager's EFFECTS tab (BUILT-IN / MY EFFECTS). S.myEffects [{id, n name, t picture, z size}] is for every song
   and playlist; the videos are in the loop store (IndexedDB) under the same id, and window.vpLibraryUses keeps them there
   while they are in the library. Added with + ADD VIDEO, by dropping files on the tab, or from a video's right-click menu in
   the file manager. A tile (drag type application/x-vp-overlay, or its right-click menu) goes in as a VJ loop with the same
   id (so the video is stored once), group MY EFFECTS, loop.over = true. Dropped on a slot that holds a clip it never takes
   that clip's place: it goes over it, in the same column of a layer above (a new layer when none is free). The layer is set
   to Screen as for the Visuals (visScreen), so black is see-through. window.vpMyEffects for tests. ===== */
const MFX_DRAG='application/x-vp-overlay',MFX_MAX=100,MFX_VIDEO=/\.(mp4|mov|vpc)$/i;
let mfxEl=null;
const mfxOf=id=>S.myEffects.find(e=>e.id===id)||null,mfxLoop=id=>S.vjLoops.find(l=>l.id===id)||null;
/* the picture: the brightest of a few frames (an overlay often starts on black) */
async function mfxThumb(file,vpc){const W=240,H=135,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});let best=null,bl=-1;
 const take=(src,w,h)=>{let r=Math.max(W/w,H/h);g.fillStyle='#000';g.fillRect(0,0,W,H);g.drawImage(src,(W-w*r)/2,(H-h*r)/2,w*r,h*r);let d=g.getImageData(0,0,W,H).data,s=0;for(let i=0;i<d.length;i+=16)s+=d[i]+d[i+1]+d[i+2];if(s>bl){bl=s;best=c.toDataURL('image/jpeg',.72)}};
 if(vpc){let v=await VPCLoop.open(file),f=document.createElement('canvas');f.width=v.w;f.height=v.h;let x=f.getContext('2d'),im=x.createImageData(v.w,v.h);
  for(const q of[0,.25,.5,.75]){VPCLoop.decodeBC1(await VPCLoop.frame(v,Math.floor(q*v.n)),v.w,v.h,im.data);x.putImageData(im,0,0);take(f,v.w,v.h)}return best}
 let url=URL.createObjectURL(file),v=document.createElement('video');v.muted=true;v.preload='auto';
 const wait=(ev,ms)=>new Promise((res,rej)=>{let t=setTimeout(()=>{off();rej(new Error('time'))},ms),ok=()=>{off();res()},no=()=>{off();rej(new Error('unreadable'))},off=()=>{clearTimeout(t);v.removeEventListener(ev,ok);v.removeEventListener('error',no)};v.addEventListener(ev,ok);v.addEventListener('error',no)});
 try{let m=wait('loadeddata',15000);v.src=url;await m;if(!v.videoWidth||!v.videoHeight)throw new Error('no picture');take(v,v.videoWidth,v.videoHeight);
  if(v.duration>0&&isFinite(v.duration))for(const q of[.15,.35,.55,.8]){let s=wait('seeked',3000);v.currentTime=v.duration*q;try{await s}catch(e){break}take(v,v.videoWidth,v.videoHeight)}
  return best}finally{URL.revokeObjectURL(url);v.removeAttribute('src');v.load()}}
/* adds videos to the library (never to the VJ loops, and nothing plays) */
let mfxQ=Promise.resolve();
function mfxAddFiles(files){files=[...files];return mfxQ=mfxQ.catch(()=>{}).then(()=>mfxAddNow(files))}
async function mfxAddNow(files){let vids=files.filter(f=>MFX_VIDEO.test(f.name)||f.type==='video/mp4'||f.type==='video/quicktime'),added=[],bad=[],same=0,full=false;
 if(!vids.length){if(files.length)msg('My effects takes MP4, MOV and VPC videos.');return[]}msg('Adding '+vids.length+' video'+(vids.length===1?'':'s')+' to My effects…');
 for(const f of vids){if(S.myEffects.length>=MFX_MAX){full=true;break}
  let n=f.name.replace(/\.[^.]+$/,'').slice(0,80)||'Effect';if(S.myEffects.some(e=>e.z===f.size&&(e.f||e.n)===n)){same++;continue}
  if(f.size>MAX_VJ_FILE_BYTES){bad.push(f.name+' is over 1 GB');continue}
  let id='vj-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  try{let vpc=(await f.slice(0,4).text())==='VPC1';if(/\.vpc$/i.test(f.name)&&!vpc)throw new Error('vpc');let t=await mfxThumb(f,vpc);await storeVJMedia(id,f);
   let e={id,n,f:n,x:(/\.[^.]+$/.exec(f.name)||['.mp4'])[0].toLowerCase(),t,z:f.size};S.myEffects.push(e);
   try{save()}catch(x){S.myEffects=S.myEffects.filter(q=>q!==e);throw x}
   added.push(id)}
  catch(e){console.error('vPresenter my effects:',f.name,e);try{await deleteVJMedia(id)}catch(x){}bad.push(f.name+' could not be read')}}
 mfxPaint();
 msg((added.length?(added.length===1?'“'+mfxOf(added[0]).n+'” is':added.length+' videos are')+' in My effects.':same&&!bad.length?(same===1?'That video is':'Those videos are')+' already in My effects.':'No video was added.')+(bad.length?' '+bad[0]+(bad.length>1?' ('+(bad.length-1)+' more)':'')+'.':'')+(full?' '+MFX_MAX+' is the most.':''));
 return added}
/* where it goes for a slot that holds a clip: the same column, first free layer above that shows it well, else a new one on top */
function mfxOver(li,col){let C=S.comp,free=i=>!C.layers[i].cells[col],clear=i=>(C.layers[i].blend||'normal')!=='normal'||!C.layers[i].cells.some((id,c)=>id&&c!==col&&!visIsFxLoop(id));
 for(let i=li+1;i<C.layers.length;i++)if(free(i)&&clear(i))return i;
 if(C.layers.length<VPL_MAX_LAYERS){C.layers.push(vplNewLayer(C.cols));return C.layers.length-1}
 for(let i=li+1;i<C.layers.length;i++)if(free(i))return i;return -1}
/* a layer of pictures (on Alpha): one goes over it, not in it */
const mfxPics=L=>(L.blend||'normal')==='normal'&&L.cells.some(id=>id&&!visIsFxLoop(id));
/* puts one in as a VJ loop. z: where it was dropped. Not on a slot (the menu, the rest of the VJ panel): over the clip that
   plays in the selected layer (else its first clip), or in that layer's next empty slot when it holds no pictures */
async function mfxPut(id,z){let e=mfxOf(id);if(!e)return false;let layers=S.vjLayout==='layers'&&S.comp?.layers?.length,ex=mfxLoop(id),n=()=>S.vjLoops.indexOf(mfxLoop(id))+1,li=-1,col=-1,over='';
 if(!ex&&S.vjLoops.length>=50){msg('You can add up to 50 VJ loops.');return false}
 if(!ex){let b=null;try{b=await loadVJMedia(id)}catch(x){}if(!b){msg('The video of “'+e.n+'” is missing. Remove it and add it again.');return false}ex=mfxLoop(id)}
 const make=()=>{if(!mfxLoop(id))S.vjLoops.push({id,name:e.n+(e.x||'.mp4'),thumbnail:e.t,group:'MY EFFECTS',over:true})};
 if(!layers){if(ex){msg('“'+e.n+'” is already VJ loop '+n()+'.');return false}make();save();renderLoops();msg('“'+e.n+'” added as VJ loop '+n()+'.');return true}
 let C=S.comp;
 if(z&&z.kind==='cell'){li=+z.el.dataset.layer;col=+z.el.dataset.col;if(!C.layers[li]||col>=C.cols)return false}
 else{li=C.layers[C.sel|0]?C.sel|0:0;let L=C.layers[li];col=mfxPics(L)?(L.liveCol!=null&&L.cells[L.liveCol]?L.liveCol:L.cells.findIndex(x=>x&&!visIsFxLoop(x))):L.cells.findIndex(x=>!x);
  if(col<0){msg(vplLayerName(L,li)+' has no empty slot.');return false}}
 {let was=C.layers[li].cells[col];
  if(was===id){msg('“'+e.n+'” is already in that slot.');return false}
  if(was){let l=S.vjLoops.find(x=>x.id===was),k=mfxOver(li,col);if(k<0){msg('No layer above has a free slot in column '+(col+1)+'.');return false}li=k;over=l?', over “'+l.name.replace(/\.[^.]+$/,'')+'”':''}}
 make();let r=visScreen(li,col),nm=vplLayerName(C.layers[li],li);vplSetCell(li,col,id);renderLoops();vplCommit();
 msg('“'+e.n+'” added to '+nm+over+'.'+(r>0?' '+nm+' now blends with Screen, so black is see-through.':r<0?' Set '+nm+"'s blend to Screen or Add so black is see-through.":''));return true}
async function mfxRename(id){let e=mfxOf(id);if(!e)return;let v=await vpkAsk('Rename the effect',e.n);if(!v||!mfxOf(id))return;e.n=v.slice(0,80);save();mfxPaint()}
async function mfxRemove(id){let e=mfxOf(id);if(!e||!await vpConfirm('Remove “'+e.n+'” from My effects?',mfxLoop(id)?'The VJ loop made from it stays.':'Its video is deleted from vPresenter. The file it was added from stays where it is.','REMOVE'))return false;
 S.myEffects=S.myEffects.filter(x=>x!==e);save();if(!mediaIsReferenced(id)){try{await deleteVJMedia(id)}catch(x){}}mfxPaint();return true}
/* ---------- the tab ---------- */
function mfxPaint(){let el=mfxEl;if(!el)return;let g=el.querySelector('.mfx-grid'),q=(el.classList.contains('mfx-on')&&el.querySelector('.vfx-search').value||'').trim().toLowerCase(),sel=g.querySelector('.sel')?.dataset.mfx,foc=g.contains(document.activeElement),L=S.myEffects.filter(e=>!q||e.n.toLowerCase().includes(q));
 g.innerHTML=L.map(e=>'<div class="vis-ftile mfx-tile'+(mfxLoop(e.id)?' used':'')+(e.id===sel?' sel':'')+'" role="option" tabindex="-1" draggable="true" aria-selected="'+(e.id===sel)+'" data-mfx="'+vfxEsc(e.id)+'" title="'+vfxEsc(e.n)+'\nDrag onto a layer slot or the VJ loops · right-click for more"><div class="vis-fth"><img src="'+vfxEsc(e.t)+'" alt="" draggable="false"><span class="vis-inl">IN LOOPS</span></div><span class="vis-name">'+vfxEsc(e.n)+'</span></div>').join('')||
  '<div class="mfx-none">'+(S.myEffects.length?'No effect of yours has that name.':'<b>Drop your overlay videos here</b>Light leaks, particles, flashes: anything on black.<br>MP4, MOV or VPC')+'</div>';
 if(foc)g.querySelector('.sel')?.focus({preventScroll:true})}
/* only the IN LOOPS marks (renderLoops runs on every loop change: the tiles are not made again for it) */
function mfxMarks(){mfxEl?.querySelectorAll('.mfx-tile').forEach(t=>t.classList.toggle('used',!!mfxLoop(t.dataset.mfx)))}
function mfxShow(on){let el=mfxEl;if(!el)return;let s=el.querySelector('.vfx-search');if(el.classList.contains('mfx-on')!==!!on&&s.value){s.value='';s.dispatchEvent(new Event('input'))}
 el.classList.toggle('mfx-on',!!on);el.querySelectorAll('[data-fxv]').forEach(b=>{let me=(b.dataset.fxv==='mine')===!!on;b.classList.toggle('on',me);b.setAttribute('aria-selected',String(me))});
 s.placeholder=on?'Search my effects':'Search effects';s.setAttribute('aria-label',s.placeholder);mfxPaint()}
function mfxSelect(t){if(!t)return;mfxEl.querySelectorAll('.mfx-tile.sel').forEach(x=>{x.classList.remove('sel');x.setAttribute('aria-selected','false')});t.classList.add('sel');t.setAttribute('aria-selected','true');t.focus({preventScroll:true});t.scrollIntoView({block:'nearest'})}
/* after one was put somewhere the arrow keys go back to the lyrics */
function mfxLeave(){let a=document.activeElement;if(a&&mfxEl?.contains(a))a.blur()}
function mfxMenu(t,x,y){let id=t.dataset.mfx,ex=mfxLoop(id),items=[];
 if(S.vjLayout==='layers'&&S.comp?.layers?.length){let L=S.comp.layers[S.comp.sel|0]||S.comp.layers[0];items.push({label:(mfxPics(L)?'Put over ':'Put in ')+vplLayerName(L,S.comp.layers.indexOf(L)),act:()=>{mfxLeave();mfxPut(id)}})}
 else items.push({label:ex?'Already VJ loop '+(S.vjLoops.indexOf(ex)+1):'Add to the VJ loops',disabled:!!ex,act:()=>{mfxLeave();mfxPut(id)}});
 items.push({sep:true},{label:'Rename…',act:()=>mfxRename(id)},{label:'Remove from My effects…',danger:true,act:()=>mfxRemove(id)});vpMenu(x,y,items)}
function mfxPick(){let i=document.createElement('input');i.type='file';i.multiple=true;i.accept='video/mp4,video/quicktime,.mp4,.mov,.vpc';i.onchange=()=>mfxAddFiles(i.files);i.click()}
function mfxBuild(el){mfxEl=el;let bar=el.querySelector('.vpf-bar'),tabs=document.createElement('div'),v=document.createElement('div');
 tabs.className='mfx-tabs';tabs.setAttribute('role','tablist');tabs.innerHTML='<button type="button" role="tab" data-fxv="built" title="The effects that come with vPresenter">BUILT-IN</button><button type="button" role="tab" data-fxv="mine" title="Your own overlay videos">MY EFFECTS</button>';bar.after(tabs);
 v.className='mfx-view';v.innerHTML='<div class="mfx-head"><p>Drag one onto a layer: it plays over the picture, and its black is see-through.</p><button type="button" class="mfx-add" title="Add MP4, MOV or VPC videos to My effects">+ ADD VIDEO</button></div><div class="mfx-grid" role="listbox" aria-label="My effects" tabindex="0"></div>';el.append(v);
 tabs.onclick=e=>{let b=e.target.closest('[data-fxv]');if(b)mfxShow(b.dataset.fxv==='mine')};v.querySelector('.mfx-add').onclick=mfxPick;
 el.querySelector('.vfx-search').addEventListener('input',()=>{if(el.classList.contains('mfx-on'))mfxPaint()});
 let g=v.querySelector('.mfx-grid'),tile=e=>e.target.closest('.mfx-tile');
 g.addEventListener('pointerdown',e=>{let t=tile(e);if(t&&e.button===0)mfxSelect(t)});
 g.addEventListener('dragstart',e=>{let t=tile(e);if(!t)return;try{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData(MFX_DRAG,t.dataset.mfx);e.dataTransfer.setDragImage(t.querySelector('.vis-fth'),40,22)}catch(x){}});
 g.addEventListener('dragend',mfxLeave);
 v.addEventListener('contextmenu',e=>{let t=tile(e);e.preventDefault();if(t){mfxSelect(t);mfxMenu(t,e.clientX,e.clientY)}else vpMenu(e.clientX,e.clientY,[{label:'Add videos…',act:mfxPick}])});
 /* video files dropped on the EFFECTS tab (BUILT-IN too) go in My effects */
 const files=e=>{let t=e.dataTransfer?.types;return!!t&&(t.includes('Files')||t.includes('application/x-vp-files'))},lit=on=>el.classList.toggle('mfx-drop',on);
 el.addEventListener('dragover',e=>{if(!files(e))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';lit(true)});
 el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))lit(false)});
 el.addEventListener('drop',async e=>{lit(false);if(!files(e))return;e.preventDefault();e.stopPropagation();let f=await vp20PathFiles(e.dataTransfer);if(f===null)f=await vp20DroppedFiles(e.dataTransfer);mfxShow(true);await mfxAddFiles(f)});
 mfxShow(false)}
S.myEffects=(Array.isArray(S.myEffects)?S.myEffects:[]).filter(e=>e&&typeof e==='object'&&/^vj-[\w-]+$/.test(e.id)).map(e=>({id:e.id,n:String(e.n||'Effect').slice(0,80),f:String(e.f||e.n||''),x:/^\.(mp4|mov|vpc)$/.test(e.x)?e.x:'.mp4',t:/^data:image\//.test(e.t)?e.t:'',z:+e.z||0})).slice(0,MFX_MAX);
/* a video in the library is never cleaned up with the last loop that used it */
{let uses=window.vpLibraryUses;window.vpLibraryUses=id=>S.myEffects.some(e=>e.id===id)||!!uses?.(id)}
(function(){if(!VIS_UI||typeof vfxLibHtml!=='function')return;
 let lp=window.vfxLibPane;if(typeof lp==='function')window.vfxLibPane=function(el){lp.apply(this,arguments);if(el&&el.__vfx&&!el.__mfx){el.__mfx=true;mfxBuild(el)}};
 let k0=window.vfxLibKey;window.vfxLibKey=function(e){let a=document.activeElement,pane=a?.closest?.('.vfx-libpane.mfx-on');
  if(!pane){if(a?.closest?.('.mfx-tabs'))return/^Arrow/.test(e.key)||e.key===' '||e.key==='Enter';return k0(e)}
  let items=[...pane.querySelectorAll('.mfx-tile')],t=a.closest('.mfx-tile');
  if(a.classList.contains('vfx-search')){if(e.key==='ArrowDown'&&items.length){e.preventDefault();mfxSelect(items[0]);return true}return false}
  if(/^Arrow/.test(e.key)){if(a.closest('.mfx-grid')&&items.length){e.preventDefault();let i=items.indexOf(t),top=items[0].offsetTop,per=Math.max(1,items.filter(x=>x.offsetTop===top).length),d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-per,ArrowDown:per}[e.key],j=i<0?0:i+d;if(items[j])mfxSelect(items[j])}return true}
  if(t&&e.key==='Delete'){e.preventDefault();mfxRemove(t.dataset.mfx);return true}if(t&&e.key==='F2'){e.preventDefault();mfxRename(t.dataset.mfx);return true}
  if(e.key.length===1&&e.key!==' '&&!e.ctrlKey&&!e.metaKey&&!e.altKey){pane.querySelector('.vfx-search').focus();return false}
  return e.key===' '||e.key==='Enter'};
 /* one dragged onto a layer slot or the VJ loops */
 const mine=e=>!!e.dataTransfer?.types?.includes(MFX_DRAG),zone=e=>{let z=vp20DropZone(e.target);return z&&(z.kind==='cell'||z.kind==='vj')?z:null};
 document.addEventListener('dragover',e=>{if(!mine(e))return;e.stopImmediatePropagation();let z=zone(e);vp20Light(z);if(!z)return;e.preventDefault();e.dataTransfer.dropEffect='copy'},true);
 document.addEventListener('drop',e=>{if(!mine(e))return;e.stopImmediatePropagation();let z=zone(e);vp20Light(null);if(!z)return;e.preventDefault();mfxPut(e.dataTransfer.getData(MFX_DRAG),z)},true);
 /* the IN LOOPS marks follow the VJ loops */
 let rl=window.renderLoops;if(typeof rl==='function')window.renderLoops=function(){let r=rl.apply(this,arguments);try{mfxMarks()}catch(e){}return r};
 window.vpMyEffects={list:()=>S.myEffects.map(({id,n,z})=>({id,n,z})),add:mfxAddFiles,put:mfxPut,remove:mfxRemove,show:mfxShow};
})();

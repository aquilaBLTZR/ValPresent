/* ===== 1.4.2: vPRESENTER LIBRARY — several projects, each with its own songs. The open project is S.songs as before
   (so everything else works unchanged and older versions still see it); S.playlists keeps the list [{id, name, n}] and
   S.playlistId the open one. The songs of the other projects are kept in their own IndexedDB database
   ("VPresenterLibrary", store "playlists": {id, name, songs, song}); their loop videos stay in the media database and are
   never deleted while a project still uses them (window.vpLibraryUses). 2.0: each entry also keeps its dates (c created,
   o last opened, t last changed: songs added, removed, renamed or edited) for the Project Manager (pm.js). A project saves as one .vplibrary file: every
   song (as in .vpsong) with each loop video stored once. ===== */
const VLIB_MAGIC='VPLIB001',VLIB_DB='VPresenterLibrary';
const vlibEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
/* what Date Modified watches: the songs, their names and line counts */
function vlibSigOf(){return S.songs.length+':'+S.songs.reduce((a,x)=>a+(Array.isArray(x.lines)?x.lines.length:0),0)+':'+S.songs.map(x=>x.name).join('\u0001')}
let vlibSig={id:'',sig:''},vlibDbP=null,vlibMedia=new Map(),vlibBusy=false,vlibPanel=null;
function vlibDb(){if(!vlibDbP)vlibDbP=new Promise((ok,no)=>{let r=indexedDB.open(VLIB_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('playlists'))r.result.createObjectStore('playlists',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});return vlibDbP}
function vlibTx(mode,fn){return vlibDb().then(db=>new Promise((ok,no)=>{let tx=db.transaction('playlists',mode),st=tx.objectStore('playlists'),out;let req=fn(st);if(req)req.onsuccess=()=>{out=req.result};tx.oncomplete=()=>ok(out);tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error)}))}
/* a record keeps each loop's picture once (thumbs), as the open project does (saveNow) */
const vlibFat=r=>{if(r&&r.thumbs){vpFat(r.songs,r.thumbs);delete r.thumbs}return r},vlibSlim=r=>{let T={};return r&&Array.isArray(r.songs)?{...r,songs:vpSlim(r.songs,T),thumbs:T}:r};
const vlibGet=id=>vlibTx('readonly',st=>st.get(id)).then(vlibFat),vlibPut=rec=>vlibTx('readwrite',st=>st.put(vlibSlim(rec))),vlibDel=id=>vlibTx('readwrite',st=>st.delete(id)),vlibAll=()=>vlibTx('readonly',st=>st.getAll()).then(l=>{(l||[]).forEach(vlibFat);return l});
function vlibIds(songs){let set=new Set();(songs||[]).forEach(s=>{(s&&s.settings&&Array.isArray(s.settings.vjLoops)?s.settings.vjLoops:[]).forEach(l=>{if(l&&typeof l.id==='string')set.add(l.id)});try{(JSON.stringify(s&&s.settings&&s.settings.comp||'').match(/"vj-[^"]+"/g)||[]).forEach(x=>set.add(x.slice(1,-1)))}catch(e){}});return set}
/* Pro 1.2: what a project keeps beside its songs: its inputs, its sources, the place of all layers, scrolling mode. The open one's are S.inp,
   S.feeds.src, S.frame, S.scrollMode; the others' are x in their record. The saved point and Save / Discard: project.js */
const vlibX=()=>JSON.parse(JSON.stringify({inp:S.inp||null,src:(S.feeds&&S.feeds.src||[]).filter(s=>!s.draft),frame:S.frame||null,scroll:!!S.scrollMode,au:S.audio||null}));
function vlibXIds(x){return new Set((JSON.stringify(x||'').match(/"(?:vj|img)-[^"]+"/g)||[]).map(m=>m.slice(1,-1)))}
function vlibRecIds(r){let a=vlibIds(r&&r.songs);vlibXIds(r&&r.x).forEach(i=>a.add(i));return a}
function vlibXSet(x){x=x||{inp:{on:!!S.inp?.on}};window.vpFeeds?.load(x.src||[]);window.vpAudio?.load(x.au);S.frame=x.frame&&typeof x.frame==='object'?x.frame:{tf:null,out:null};if(!!x.scroll!==!!S.scrollMode)try{VPK_BY['lyrics.scroll'].set(!!x.scroll)}catch(e){}}
window.vpLibraryUses=id=>{for(const [pid,set] of vlibMedia)if(pid!==S.playlistId&&set.has(id))return true;return false};
const vlibMeta=id=>(S.playlists||[]).find(p=>p.id===id);
const vlibNewId=()=>'pl-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
/* 2.0: a new library is empty. The app still needs an open project behind it (everything works on S.songs), so that one
   is a stand-in (auto): not listed, no folder, its name not counted, and dropped when another project opens. A song added
   to it or a name given makes it a real project. Songs from 1.x become a real "Project 1". */
const vlibReal=()=>(S.playlists||[]).filter(p=>!p.auto);
function vlibName(base){let names=new Set(vlibReal().map(p=>p.name.toLowerCase()));base=String(base||'').trim().slice(0,80)||'Playlist';if(!names.has(base.toLowerCase()))return base;for(let n=2;;n++){let t=base+' ('+n+')';if(!names.has(t.toLowerCase()))return t}}
function vlibNextName(){let real=vlibReal();for(let n=real.length+1;;n++){let t='Project '+n;if(!real.some(p=>p.name.toLowerCase()===t.toLowerCase()))return t}}
function vlibCount(id){return id===S.playlistId?S.songs.length:(vlibMeta(id)?.n||0)}
/* 2.0: each project has its own output size (aspect ratio) and Stretch to Fill, in its meta as res / stretch. The open
   playlist's are S.resolution / S.outStretch (Output Settings, the Screen Output menu), copied into its meta on every
   change (outputSettingsChanged, wrapped below); opening a project applies its own, so a change never reaches another. */
function vlibShape(){return{res:cleanRes(S.resolution),stretch:S.outStretch===true}}
function vlibShapeOf(id){let m=vlibMeta(id);return id===S.playlistId||!m||!m.res?vlibShape():{res:cleanRes(m.res),stretch:m.stretch===true}}
/* 2.0.1: LAYERS stays on in a project once chosen (meta.layers; the open one's is S.vjLayout itself, written by vplSetLayout) */
function vlibLayersOf(id){let m=vlibMeta(id);return id===S.playlistId?S.vjLayout==='layers':!!(m&&m.layers)}
function vlibApplyShape(m){if(!m||!m.res)return;let r=cleanRes(m.res),st=m.stretch===true;if(JSON.stringify(r)===JSON.stringify(cleanRes(S.resolution))&&st===(S.outStretch===true))return;S.resolution=r;S.outStretch=st;outputSettingsChanged()}
/* the shape as people say it: 16:9, 1:1, 9:16, 32:9, 16:10; an odd custom size as its pixels */
function vlibRatio(r){r=cleanRes(r);if(r.preset==='auto')return'16:9';let g=(a,b)=>b?g(b,a%b):a,d=g(r.w,r.h),a=r.w/d,b=r.h/d;if(a===8&&b===5)return'16:10';return a<=32&&b<=32?a+':'+b:r.w+' \u00d7 '+r.h}
/* Open another project: the open one is stored in the library first, then the other one becomes S.songs. */
async function vlibSwitch(id,sure){if(id===S.playlistId||vlibBusy||!vlibMeta(id))return false;vlibBusy=true;
 try{if(window.vpProject){await vpProject.ready;let go=sure||await vpProject.leave();if(!go)return false;if(go!==true)await vpProject.restore(go)}
  persistSongSettings();let curMeta=vlibMeta(S.playlistId),cur={id:S.playlistId,name:curMeta?curMeta.name:'Playlist',songs:JSON.parse(JSON.stringify(S.songs)),song:S.song,x:vlibX()},drop=!!(curMeta&&curMeta.auto&&!cur.songs.length);
  if(!drop)await vlibPut(cur);if(curMeta)curMeta.n=cur.songs.length;let rec=await vlibGet(id)||{id,songs:[],song:0};
  if(!drop)vlibMedia.set(cur.id,vlibRecIds(cur));vlibMedia.delete(id);if(drop){S.playlists=S.playlists.filter(p=>p!==curMeta);vlibDel(cur.id).catch(()=>{})}
  vlibShow(id,rec);vlibMeta(id).o=Date.now();
  save();vlibPaint();if(window.vpFilesPlaylist)vpFilesPlaylist();if(window.vpProject)await vpProject.mark();msg('Project: '+vlibMeta(id).name);return true}
 catch(e){console.error(e);msg('Could not open that project: '+(e.message||e));return false}finally{vlibBusy=false}}
/* puts a project's record in the app as the open one (also the saved point, when changes are discarded) */
function vlibShow(id,rec){{let old=prfTwins(rec.x?.src);if(Object.keys(old).length)rec={...rec,songs:prfSwap(rec.songs,old),x:{...prfSwap({...rec.x,src:null},old),src:prfOne(rec.x.src)}}}
  S.songs=Array.isArray(rec.songs)?rec.songs.filter(x=>x&&typeof x==='object'&&Array.isArray(x.lines)):[];S.song=Number.isInteger(rec.song)&&rec.song>=0&&rec.song<S.songs.length?rec.song:0;S.live=0;S.playlistId=id;try{vplSetLayout(vlibMeta(id)&&vlibMeta(id).layers?'layers':'single',true,true)}catch(e){}
  vlibXSet(rec.x);cancelLyricMotion();
  if(S.songs.length)restoreSongSettings(S.song);
  else{stopVJPlayback();S.vjLoops=[];S.liveLoop=null;S.style={...DEFAULT_STYLE};S.transition='FADE';S.durationIndex=0;S.vjDurations=[300,500,1000];try{S.comp=vplClean(null);vplRender();vplOutput()}catch(e){}}
  vlibSig={id:'',sig:''};vlibApplyShape(vlibMeta(id));render();window.vpInp?.load(rec.x?rec.x.inp:{on:!!S.inp?.on})}
async function vlibAdd(name,open=true,shape,auto,sure){let id=vlibNewId(),rec={id,name:auto?'Playlist':vlibName(name||vlibNextName()),songs:[],song:0},now=Date.now(),sh=shape&&shape.res?{res:cleanRes(shape.res),stretch:shape.stretch===true}:vlibShape();await vlibPut(rec);S.playlists.push({id,name:rec.name,n:0,c:now,t:now,...sh,...(auto?{auto:true}:{})});save();if(open&&!await vlibSwitch(id,sure)){S.playlists=S.playlists.filter(p=>p.id!==id);await vlibDel(id);save();vlibPaint();return S.playlistId}vlibPaint();return id}
async function vlibRemove(id){let meta=vlibMeta(id);if(!meta||vlibBusy)return false;if(meta.auto){msg('There is no project to delete.');return false}let n=vlibCount(id);
 if(!await vpmConfirm('DELETE PROJECT','Delete the project <b>'+vlibEsc(meta.name)+'</b>'+(n?', its '+n+' song'+(n>1?'s':''):'')+', its inputs and its sources from the vPresenter Library?<br>This cannot be undone. To keep a copy, save it first (SAVE PROJECT).'+(meta.dir?'<br>Its folder of files ('+vlibEsc(meta.dir)+') stays in the Project folder.':''),'DELETE PROJECT'))return false;
 if(id===S.playlistId){let other=vlibReal().find(p=>p.id!==id);if(other){if(!await vlibSwitch(other.id,true))return false}else{await vlibAdd('',true,undefined,true,true);if(S.playlistId===id)return false}}
 let rec=await vlibGet(id),ids=vlibRecIds(rec);S.playlists=S.playlists.filter(p=>p.id!==id);vlibMedia.delete(id);await vlibDel(id);save();
 for(const m of ids)if(!mediaIsReferenced(m)){try{await deleteVJMedia(m)}catch(e){}}vlibPaint();msg('Project "'+meta.name+'" deleted');return true}
function vlibRename(id,name){let meta=vlibMeta(id);name=String(name||'').trim().slice(0,80);if(!meta||!name||name===meta.name&&!meta.auto)return;let was=!!meta.auto;delete meta.auto;meta.name=vlibReal().some(p=>p.id!==id&&p.name.toLowerCase()===name.toLowerCase())?vlibName(name):name;
 if(was&&id===S.playlistId&&window.vpFilesPlaylist)vpFilesPlaylist();save();if(id!==S.playlistId)vlibGet(id).then(r=>{if(r){r.name=meta.name;return vlibPut(r)}}).catch(()=>{});vlibPaint();if(window.vpFilesRenamed)vpFilesRenamed(id)}
/* 2.0: a copy of a project under a new name; its loop videos are shared, not copied (vpLibraryUses keeps them while
   either project uses them) */
async function vlibDuplicate(id){let meta=vlibMeta(id);if(!meta||meta.auto||vlibBusy)return null;let songs=JSON.parse(JSON.stringify(await vlibSongsOf(id))),x=await vlibXOf(id),nid=vlibNewId(),name=vlibName(meta.name+' (copy)'),now=Date.now();
 await vlibPut({id:nid,name,songs,song:0,...(x?{x}:{})});S.playlists.push({id:nid,name,n:songs.length,c:now,t:now,...vlibShapeOf(id),...(vlibLayersOf(id)?{layers:true}:{})});vlibMedia.set(nid,vlibRecIds({songs,x}));save();vlibPaint();msg('Project "'+name+'" made');return nid}
/* ---------- .vplibrary ---------- */
async function vlibSongsOf(id){if(id===S.playlistId){persistSongSettings();return JSON.parse(JSON.stringify(S.songs))}let r=await vlibGet(id);return r&&Array.isArray(r.songs)?r.songs:[]}
async function vlibXOf(id){return id===S.playlistId?vlibX():(await vlibGet(id))?.x||null}
const vlibB64=async b=>{let u=new Uint8Array(await b.arrayBuffer()),s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
async function vlibExport(id){let meta=vlibMeta(id);if(!meta)return;let songs=await vlibSongsOf(id),x=await vlibXOf(id);if(!songs.length&&!(x&&(x.src.length||x.inp?.list?.some(i=>i.kind==='clip')))){msg('This project has nothing to save yet.');return}
 msg('Saving the project…');let media=[],blobs=[],seen=new Set(),out=[];
 for(const s of songs){let settings=JSON.parse(JSON.stringify(s.settings||defaultSongSettings()));settings.vjLoops=Array.isArray(settings.vjLoops)?settings.vjLoops.slice(0,50):[];
  for(const l of settings.vjLoops){if(!l||!l.id)throw new Error('A VJ loop in "'+s.name+'" is missing its saved video.');if(seen.has(l.id))continue;let b=await loadVJMedia(l.id);if(!b)throw new Error('Could not find the saved video for "'+(l.name||'VJ loop')+'" in "'+s.name+'". Re-add that loop before saving the project.');if(b.size>MAX_VJ_FILE_BYTES)throw new Error('A VJ loop is larger than the 1 GB limit.');seen.add(l.id);media.push({id:l.id,name:l.name||'VJ loop',size:b.size,type:b.type||'video/mp4'});blobs.push(b)}
  out.push({song:{name:s.name,lines:s.lines.slice()},settings})}
 /* Pro: the inputs' videos go with the loops, the pictures in the header (2.0 takes no other files here) */
 let pics={},left=0,room=60e6,inNames=new Map((x?.inp?.list||[]).map(i=>[i.src,i.name]));if(x)for(const i of vlibXIds(x)){if(seen.has(i))continue;let b=await loadVJMedia(i);if(!b)continue;if(i.startsWith('vj-')){seen.add(i);media.push({id:i,name:inNames.get(i)||'Input',size:b.size,type:b.type||'video/mp4'});blobs.push(b)}else if(b.size<room){room-=b.size;pics[i]={t:b.type,d:await vlibB64(b)}}else left++}
 let header={format:'VPresenterLibrary',version:1,app:VP_VERSION,playlist:{name:meta.name,...vlibShapeOf(id),layers:vlibLayersOf(id)},songs:out,media,...(x?{pro:{x,pics}}:{}),exportedAt:new Date().toISOString()},hb=new TextEncoder().encode(JSON.stringify(header)),pre=new Uint8Array(12);pre.set(new TextEncoder().encode(VLIB_MAGIC));new DataView(pre.buffer).setUint32(8,hb.byteLength,true);
 let file=[...meta.name].map(c=>'<>:"/\\|?*'.includes(c)?'-':c).join('').replace(/[\u0000-\u001f]/g,'').replace(/[. ]+$/g,'').trim().slice(0,100)||'Playlist';
 downloadBlob(new Blob([pre,hb,...blobs],{type:'application/vnd.vpresenter.library'}),file+'.vplibrary');msg('Project saved as '+file+'.vplibrary ('+out.length+' song'+(out.length>1?'s':'')+(media.length?', '+media.length+' loop video'+(media.length>1?'s':''):'')+')'+(left?'. '+left+' large picture'+(left>1?'s':'')+' did not fit: add '+(left>1?'them':'it')+' again there.':''))}
async function vlibImport(file){if(!file||file.size<12||!/\.vplibrary$/i.test(file.name))throw new Error('Choose a vPresenter .vplibrary file.');
 let pre=new Uint8Array(await file.slice(0,12).arrayBuffer());if(new TextDecoder().decode(pre.slice(0,8))!==VLIB_MAGIC)throw new Error(file.name+' is not a vPresenter library file.');
 let hl=new DataView(pre.buffer).getUint32(8,true);if(!hl||hl>100*1024*1024||12+hl>file.size)throw new Error('The library file header is invalid.');let h;try{h=JSON.parse(await file.slice(12,12+hl).text())}catch(e){throw new Error('The library file could not be read.')}
 if(h?.format!=='VPresenterLibrary'||h.version!==1||!Array.isArray(h.songs)||!Array.isArray(h.media)||h.songs.length>2000||h.media.length>5000)throw new Error('This .vplibrary file is not supported.');
 let cursor=12+hl,idMap=new Map(),stored=[],now=Date.now();
 try{for(let i=0;i<h.media.length;i++){let a=h.media[i],size=Number(a&&a.size);if(!a||typeof a.id!=='string'||idMap.has(a.id)||!Number.isInteger(size)||size<12||size>MAX_VJ_FILE_BYTES||cursor+size>file.size)throw new Error('A loop video in the library file is invalid.');
   let blob=file.slice(cursor,cursor+size,'video/mp4');if(!(await VPCLoop.is(blob))&&!['ftyp','moov','mdat','wide','free','skip','pnot'].includes(await blob.slice(4,8).text()))throw new Error('A loop video in the library file is not a valid MP4, MOV or VPC video.');
   let id='vj-'+now+'-'+Math.random().toString(36).slice(2,10)+'-L'+i;await storeVJMedia(id,blob);stored.push(id);idMap.set(a.id,id);cursor+=size}
  if(cursor!==file.size)throw new Error('The library file has unexpected data at the end.');
  let x=h.pro&&h.pro.x&&typeof h.pro.x==='object'?h.pro.x:null;
  if(x){for(const[k,p]of Object.entries(h.pro.pics||{}).slice(0,500)){if(!/^img-/.test(k)||typeof p?.d!=='string')continue;let id='img-'+Math.random().toString(36).slice(2,12),b=new Blob([Uint8Array.from(atob(p.d),c=>c.charCodeAt(0))],{type:/^((?:image|audio)\/[\w.+-]+|application\/x-vp-(?:seq|title)|video\/webm)$/.test(p.t)?p.t:'image/png'});await storeVJMedia(id,b);stored.push(id);idMap.set(k,id)}
   x=JSON.parse(JSON.stringify(x).replace(/"((?:vj|img)-[^"]+)"/g,(m,k)=>idMap.has(k)?'"'+idMap.get(k)+'"':m));for(const s of Array.isArray(x.src)?x.src:[])if(s&&/^feed-/.test(s.id))idMap.set(s.id,s.id)}
  let songs=[];for(const e of h.songs){let name=String(e?.song?.name||'').trim().slice(0,300),lines=Array.isArray(e?.song?.lines)?e.song.lines.filter(l=>typeof l==='string').map(l=>l.trim()).filter(Boolean):[];if(!name||!lines.length)continue;
   let loops=Array.isArray(e.settings?.vjLoops)?e.settings.vjLoops:[];let settings=safeImportedSongSettings({...e.settings,vjLoops:loops.filter(l=>l&&idMap.has(l.id))},idMap);songs.push({name,lines,settings})}
  if(!songs.length&&!x)throw new Error('The library file has no songs.');
  let used=vlibXIds(x);songs.forEach(s=>(s.settings.vjLoops||[]).forEach(l=>used.add(l.id)));for(const id of stored)if(!used.has(id)){try{await deleteVJMedia(id)}catch(e){}}
  let id=vlibNewId(),name=vlibName(h.playlist?.name||file.name.replace(/\.vplibrary$/i,''));await vlibPut({id,name,songs,song:0,...(x?{x}:{})});S.playlists.push({id,name,n:songs.length,c:Date.now(),t:Date.now(),...(h.playlist&&h.playlist.res&&typeof h.playlist.res==='object'?{res:cleanRes(h.playlist.res),stretch:h.playlist.stretch===true}:vlibShape()),...(h.playlist&&h.playlist.layers===true?{layers:true}:{})});vlibMedia.set(id,vlibRecIds({songs,x}));save();vlibPaint();
  msg('Project "'+name+'" added to the library ('+songs.length+' song'+(songs.length>1?'s':'')+'). Open it in the Project Manager.');return id}
 catch(err){for(const id of stored){try{await deleteVJMedia(id)}catch(e){}}throw err}}
/* ---------- panel ---------- */
const VLIB_IC='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16.2 5.2l3.8-1 3 15.3-3.8 1z" transform="translate(-1 0)"/></svg>';
function vlibPaint(){let lab=document.querySelector('.vlib-name');if(lab){let m=vlibMeta(S.playlistId);lab.textContent=m&&!m.auto?m.name:'';lab.title='Double-click to rename'}
 if(!vlibPanel||!vlibPanel.classList.contains('open'))return;let list=vlibPanel.querySelector('.vlib-list'),inp=list.querySelector('.vlib-input');if(inp){if(document.activeElement===inp)return;/* not while a name is being typed */if(inp.__commit){inp.__commit();return}}
 let foc=document.activeElement&&document.activeElement.closest?.('.vlib-row')?.dataset.id;
 list.innerHTML=vlibReal().map(p=>{let n=vlibCount(p.id),on=p.id===S.playlistId;return'<div class="vlib-row'+(on?' active':'')+'" role="option" tabindex="0" aria-selected="'+on+'" data-id="'+p.id+'"><span class="vlib-mark">'+(on?'●':'')+'</span><span class="vlib-n">'+vlibEsc(p.name)+'</span><span class="vlib-c">'+n+' song'+(n===1?'':'s')+'</span></div>'}).join('');
 if(foc)list.querySelector('.vlib-row[data-id="'+foc+'"]')?.focus()}
/* a project row: click opens it, double-click on its name renames it, right-click: save / delete */
function vlibRowMenu(row,x,y){let id=row.dataset.id;if(!vlibMeta(id))return;vpMenu(x,y,[{label:'Save Project to a File…',act:()=>vlibExport(id).catch(e=>msg(e.message||'Could not save the project.'))},{sep:true},{label:'Delete Project…',danger:true,act:()=>vlibRemove(id).catch(e=>msg(e.message||'Could not delete the project.'))}])}
function vlibOpenPanel(){if(!vlibPanel){vlibPanel=document.createElement('div');vlibPanel.className='vlib-pop';vlibPanel.setAttribute('role','dialog');vlibPanel.setAttribute('aria-label','vPresenter Library');
  vlibPanel.innerHTML='<div class="vlib-head"><b>vPRESENTER LIBRARY</b><button type="button" class="vlib-x" data-a="close" aria-label="Close">×</button></div>'+
   '<div class="vlib-actions"><button type="button" class="action" data-a="add">＋ ADD PROJECT</button></div>'+
   '<div class="vlib-list" role="listbox" aria-label="Playlists"></div>';
  document.body.append(vlibPanel);
  vlibPanel.addEventListener('click',async e=>{let a=e.target.closest('[data-a]')?.dataset.a,row=e.target.closest('.vlib-row');
   try{if(row){if(!e.target.closest('input')&&row.dataset.id!==S.playlistId)await vlibSwitch(row.dataset.id);return}
    if(a==='close')vlibClosePanel();else if(a==='add'){let id=await vlibAdd();let r=vlibPanel.querySelector('.vlib-row[data-id="'+id+'"]');if(r)vlibStartRename(r)}}
   catch(err){msg(err.message||'That did not work.')}});
  vlibPanel.addEventListener('dblclick',e=>{let row=e.target.closest('.vlib-row');if(row&&e.target.closest('.vlib-n'))vlibStartRename(row)});
  vlibPanel.addEventListener('contextmenu',e=>{let row=e.target.closest('.vlib-row');if(!row||e.target.closest('input'))return;e.preventDefault();vlibRowMenu(row,e.clientX,e.clientY)});
  vlibPanel.addEventListener('keydown',e=>{let row=e.target.closest('.vlib-row');if(e.key==='Escape'&&!e.target.matches('input')){e.preventDefault();e.stopPropagation();vlibClosePanel();return}if(!row||e.target.matches('input'))return;
   if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(row.dataset.id!==S.playlistId)vlibSwitch(row.dataset.id)}else if(e.key==='F2'){e.preventDefault();vlibStartRename(row)}
   else if(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)){e.preventDefault();let r=row.getBoundingClientRect();vlibRowMenu(row,r.left+24,r.bottom-4)}
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();let rows=[...vlibPanel.querySelectorAll('.vlib-row')],i=rows.indexOf(row);rows[Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus()}});
  document.addEventListener('pointerdown',e=>{if(vlibPanel.classList.contains('open')&&!vlibPanel.contains(e.target)&&!e.target.closest('.vlib-btn,#vpmConfirm,.vpm-layer,#vpMenu'))vlibClosePanel()},true)}
 vlibPanel.classList.add('open');let b=document.querySelector('.vlib-btn');if(b){b.setAttribute('aria-expanded','true');let r=b.getBoundingClientRect();vlibPanel.style.left=Math.max(6,Math.min(innerWidth-vlibPanel.offsetWidth-6,r.left))+'px';vlibPanel.style.top=Math.round(r.bottom+6)+'px'}
 vlibPaint();vlibPanel.querySelector('.vlib-row.active')?.focus()}
function vlibClosePanel(){if(!vlibPanel)return;vlibPanel.querySelector('.vlib-input')?.__commit?.();vlibPanel.classList.remove('open');vpMenuClose();document.querySelector('.vlib-btn')?.setAttribute('aria-expanded','false')}
/* rename in place: the name turns into a text box (Enter or clicking away keeps it, Escape cancels) */
function vlibEditName(el,id,after){let meta=vlibMeta(id);if(!meta||!el)return;let inp=document.createElement('input');inp.type='text';inp.value=meta.name;inp.maxLength=80;inp.className='vlib-input';inp.setAttribute('aria-label','Project name');el.replaceWith(inp);inp.focus();inp.select();
 let done=ok=>{if(!inp.isConnected||inp.__done)return;inp.__done=1;if(ok)vlibRename(id,inp.value);after(inp)};inp.__commit=()=>done(true);inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();done(true)}else if(e.key==='Escape'){e.preventDefault();done(false)}});inp.addEventListener('blur',()=>done(true))}
function vlibStartRename(row){vlibEditName(row.querySelector('.vlib-n'),row.dataset.id,inp=>{inp.remove();vlibPaint();vlibPanel.querySelector('.vlib-row[data-id="'+row.dataset.id+'"]')?.focus()})}
function vlibRenameOpen(){let lab=document.querySelector('.vlib-name');if(!lab)return;vlibEditName(lab,S.playlistId,inp=>{let s=document.createElement('span');s.className='vlib-name';s.ondblclick=vlibRenameOpen;inp.replaceWith(s);vlibPaint()})}
/* File > Import > Load Project: a .vplibrary goes into the library (it is not opened) */
function vlibPickFile(){let i=document.createElement('input');i.type='file';i.accept='.vplibrary';i.onchange=async()=>{let f=i.files&&i.files[0];if(!f)return;msg('Loading the project…');try{await vlibImport(f)}catch(err){msg(err.message||'Could not load that library file.')}};i.click()}
window.vpLibrary={open:vlibOpenPanel,close:vlibClosePanel,add:()=>vlibAdd().then(()=>{vlibOpenPanel();let r=vlibPanel.querySelector('.vlib-row[data-id="'+S.playlistId+'"]');if(r)vlibStartRename(r)}),
 removeActive:()=>vlibRemove(S.playlistId),switchTo:vlibSwitch,exportPlaylist:id=>vlibExport(id||S.playlistId),importFile:vlibImport,pickFile:vlibPickFile,renameOpen:vlibRenameOpen,duplicate:vlibDuplicate,list:()=>vlibReal().map(p=>({...p,n:vlibCount(p.id),open:p.id===S.playlistId})),ready:null};
/* ---------- start ---------- */
(function(){if(!VP141.ui)return;
 if(!Array.isArray(S.playlists)||!S.playlists.length)S.playlists=[{id:vlibNewId(),name:S.songs.length?'Project 1':'Playlist',n:S.songs.length,...(S.songs.length?{}:{auto:true})}];
 let seen=new Set();S.playlists=S.playlists.filter(p=>p&&typeof p.id==='string'&&!seen.has(p.id)&&seen.add(p.id)).map(p=>{let q={id:p.id,name:String(p.name||'Playlist').trim().slice(0,80)||'Playlist',n:Number.isInteger(p.n)?p.n:0};for(const k of ['c','o','t'])if(Number.isFinite(p[k])&&p[k]>0)q[k]=p[k];if(p.res&&typeof p.res==='object'){q.res=cleanRes(p.res);q.stretch=p.stretch===true}if(typeof p.dir==='string'&&p.dir)q.dir=p.dir.slice(0,120);if(p.auto===true)q.auto=true;if(p.layers===true)q.layers=true;return q});
 if(!S.playlistId||!vlibMeta(S.playlistId))S.playlistId=S.playlists[0].id;
 {let m=vlibMeta(S.playlistId);if(m&&m.auto&&S.songs.length){delete m.auto;m.name=vlibNextName()}}
 /* projects from before 2.0 take the size in use now; the open one's is S.resolution itself */
 for(const p of S.playlists)if(!p.res||p.id===S.playlistId)Object.assign(p,vlibShape());
 {let m=vlibMeta(S.playlistId);if(m){if(S.vjLayout==='layers')m.layers=true;else delete m.layers}}
 let osc=window.outputSettingsChanged;if(typeof osc==='function')window.outputSettingsChanged=function(){let r=osc.apply(this,arguments),m=vlibMeta(S.playlistId);if(m){Object.assign(m,vlibShape());vlibPaint()}return r};
 let t=document.querySelector('aside.sidebar .side-title');if(t){t.classList.add('vlib-head-row');t.innerHTML='<button type="button" class="vlib-btn" aria-haspopup="dialog" aria-expanded="false" title="Project Manager (Shift+P) · right-click: quick switch">'+VLIB_IC+'</button><span>PROJECT</span><span class="vlib-name"></span>';
  /* 2.0: a click opens the Project Manager; the short list (switch, add, rename) is the right-click */
  let vb=t.querySelector('.vlib-btn'),quick=()=>vlibPanel&&vlibPanel.classList.contains('open')?vlibClosePanel():vlibOpenPanel();
  vb.onclick=()=>{if(window.vpPlaylistManager){vlibClosePanel();vpPlaylistManager.open()}else quick()};vb.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();quick()};t.querySelector('.vlib-name').ondblclick=vlibRenameOpen}
 vlibPaint();
 /* arrow keys in the library list move the selection there, not the lyrics */
 let lk=window.vpLyricKey;if(typeof lk==='function')window.vpLyricKey=function(e){if(e.target&&e.target.closest&&e.target.closest('.vlib-pop,.vlib-input'))return false;return lk.apply(this,arguments)};
 window.vpLibrary.ready=vlibAll().then(all=>{for(const r of all||[]){if(!r||r.id===S.playlistId)continue;let m=vlibMeta(r.id);if(!m){if(Array.isArray(r.songs)&&r.songs.length){S.playlists.push({id:r.id,name:vlibName(r.name||'Recovered playlist'),n:r.songs.length,...vlibShape()});m=vlibMeta(r.id)}else continue}m.n=Array.isArray(r.songs)?r.songs.length:0;vlibMedia.set(r.id,vlibRecIds(r))}vlibPaint()}).catch(e=>console.error('vPresenter Library:',e));
 /* the open playlist's song count follows the project */
 let rd=window.render;if(typeof rd==='function')window.render=function(){let r=rd.apply(this,arguments);let m=vlibMeta(S.playlistId);if(m){m.n=S.songs.length;if(m.auto&&S.songs.length){let nm=vlibNextName(),now=Date.now();delete m.auto;m.name=nm;m.c=m.c||now;m.o=now;save();vlibPaint();if(window.vpFilesPlaylist)vpFilesPlaylist()}let sig=vlibSigOf();if(vlibSig.id===S.playlistId&&vlibSig.sig!==sig)m.t=Date.now();vlibSig={id:S.playlistId,sig}}if(vlibPanel&&vlibPanel.classList.contains('open'))vlibPaint();return r};
 /* the main script drew the songs before this block ran: that is the starting point, so the first change counts */
 vlibSig={id:S.playlistId,sig:vlibSigOf()}})();

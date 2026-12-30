/* ===== vPresenter Pro 1.2: the open project is saved or discarded as a whole. The work itself is kept as it is made, as ever (localStorage: nothing
   is lost in a crash). Beside it stands the SAVED POINT, a copy of the project as last opened or saved, in its own database (VPresenterSaved, one
   record {id: 'open', pid, at, data}). Closing vPresenter with changes since asks: SAVE AND EXIT, DISCARD AND EXIT (back to the saved point),
   or go back. S.autoSave (on unless false): opening another project saves this one without asking. Media the saved point needs is not deleted until
   it moves on. main.cjs asks through vpDesktop.close and falls back to its own box when the page does not answer. ===== */
(function(){if(!VP141.ui)return;const cp=o=>JSON.parse(JSON.stringify(o)),auto=()=>S.autoSave!==false;let held=new Set(),saved={sig:'',at:0},dbp=null,tm=0;
 const db=()=>dbp||(dbp=new Promise((ok,no)=>{let r=indexedDB.open('VPresenterSaved',1);r.onupgradeneeded=()=>r.result.createObjectStore('saved',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbp=null;no(r.error)}}));
 const tx=(mode,f)=>db().then(d=>new Promise((ok,no)=>{let t=d.transaction('saved',mode),q=f(t.objectStore('saved'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)}));
 const point=()=>tx('readonly',s=>s.get('open')).then(r=>{if(r)vlibFat(r.data);return r&&r.pid===S.playlistId?r:null});
 const now=()=>{persistSongSettings();let T={},songs=vpFat(cp(vpSlim(S.songs,T)),T);return{songs,song:S.song,x:vlibX(),shape:vlibShape()}};
 /* what counts as a change: not what happens to play, or which song is open */
 const LIVE=new Set(['liveLoop','liveLoopId','liveId','liveCol','sel','fxSel','deck','pgm','pv','psd','pst','layout']);
 const sig=d=>{let i=vpInp.clean(d.x?.inp);return JSON.stringify([vpSlim(d.songs,{}),{...i,on:0,ov:i.ov.map(o=>[o.tr,o.ms])},d.x?.src,d.x?.frame?.tf||null,vpAudio.clean(d.x?.au),vpScroller.look(d.x?.scroll),d.shape],(k,v)=>LIVE.has(k)||k==='preset'&&v&&typeof v==='object'?undefined:v)};
 const dirty=()=>sig(now())!==saved.sig;
 const sweep=async ids=>{for(const id of ids)if(!mediaIsReferenced(id))await deleteVJMedia(id).catch(()=>{})};
 async function mark(){let d=now(),was=held,at=Date.now();await tx('readwrite',s=>s.put({id:'open',pid:S.playlistId,at,data:vlibSlim(d)}));saved={sig:sig(d),at};held=vlibRecIds(d);await sweep([...was].filter(i=>!held.has(i)));title()}
 async function restore(d){let mine=vlibRecIds(now()),m=vlibMeta(S.playlistId);if(m&&d.shape)Object.assign(m,d.shape);vlibShow(S.playlistId,d);save();let keep=vlibRecIds(d);await sweep([...mine].filter(i=>!keep.has(i)))}
 let uses=window.vpLibraryUses;window.vpLibraryUses=id=>held.has(id)||!!uses?.(id)||vlibXIds(vlibX()).has(id);
 function title(){let e=document.querySelector('.vlib-name');if(!e)return;let on=!auto()&&dirty();e.classList.toggle('unsaved',on);if(on)e.title='Not saved yet (Ctrl+S). Double-click to rename'}
 let sv=window.save;window.save=function(){let r=sv.apply(this,arguments),m=vlibMeta(S.playlistId);
  /* inputs make the stand-in of an empty library a project, as songs do */
  if(m&&m.auto&&S.playlists.length&&(S.inp.list.some(x=>x.kind==='clip')||S.feeds.src.some(s=>!s.draft))){delete m.auto;m.name=vlibNextName();m.c=m.o=Date.now();vlibPaint();window.vpFilesPlaylist?.();sv()}
  if(!auto()){clearTimeout(tm);tm=setTimeout(title,700)}return r};
 /* the question. cost: what closing would interrupt (main.cjs); leave: another project opens */
 let asking=null;function ask(changed,cost,leave){return new Promise(done=>{let m=vlibMeta(S.playlistId),b=document.createElement('div');b.className='vp-confirm-bg';b.id='vpExit';b.innerHTML='<div class="vp-confirm vpx" role="alertdialog" aria-modal="true" aria-labelledby="vpxT"><button type="button" class="vpx-x" data-a="" title="Go back" aria-label="Go back">'+vpIcon('x',13)+'</button><strong id="vpxT">'+(changed?'Save the project?':vplEsc(cost.message))+'</strong><p>'+(changed?'<b>'+vplEsc(m&&!m.auto?m.name:'This project')+'</b> has changes since '+new Date(saved.at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+'. Discard takes its songs, inputs and settings back to that moment.':'')+'</p>'+(cost?'<ul>'+cost.detail.map(t=>'<li>'+vplEsc(t)+'</li>').join('')+'</ul>':'')+'<div>'+(changed?'<button type="button" class="danger" data-a="discard">DISCARD'+(leave?'':' AND EXIT')+'</button><button type="button" class="primary" data-a="save">SAVE'+(leave?'':' AND EXIT')+'</button>':'<button type="button" class="danger" data-a="save">EXIT</button><button type="button" class="primary" data-a="">GO BACK</button>')+'</div></div>';
  let end=v=>{removeEventListener('keydown',key,true);b.remove();done(v)},key=e=>{e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();end('')}else if(e.key==='Tab'){let l=[...b.querySelectorAll('button')],i=l.indexOf(document.activeElement);e.preventDefault();l[(i+(e.shiftKey?l.length-1:1))%l.length].focus()}else if(!['Enter',' '].includes(e.key))e.preventDefault()};
  b.onclick=e=>{let t=e.target.closest('[data-a]');if(t)end(t.dataset.a)};addEventListener('keydown',key,true);document.body.append(b);b.querySelector('.primary').focus()})}
 async function close(cost){if(asking)return null;asking=true;try{let ch=dirty();if(!ch&&!cost)return true;let a=await ask(ch,cost,false);if(!a)return false;if(ch&&a==='discard'){let r=await point();if(r)await restore(r.data)}else{if(ch)await mark();save()}return true}catch(e){console.error(e);msg('Could not save the project: '+(e.message||e));return false}finally{asking=null}}
 /* before another project opens: true = go on, false = stay, or the saved point to go back to first */
 async function leave(){if(auto()||!dirty())return true;let a=await ask(true,null,true);return a==='save'?true:a==='discard'?(await point())?.data||true:false}
 async function saveNow(){try{save();await mark();msg('Project saved')}catch(e){msg('Could not save the project: '+(e.message||e))}}
 const setAuto=v=>{S.autoSave=!!v;save();title();msg(v?'Auto-save is on':'Auto-save is off: opening another project asks first')};
 vpkAdd('project.save','PROJECT','Save the project','any','Ctrl+KeyS',saveNow);
 const D=window.vpDesktop&&window.vpDesktop.close;D?.onAsk(async cost=>{D.ack();let r=await close(cost);if(r!==null)D.answer(r)});
 const ready=(async()=>{await window.vpLibrary.ready;
  /* up to 1.1 all projects shared the inputs and sources: each gets its own copy, once */
  if(!S.projX){for(const r of await vlibAll()||[])if(r&&r.id!==S.playlistId&&!r.x){r.x=vlibX();await vlibPut(r);vlibMedia.set(r.id,vlibRecIds(r))}S.projX=1;save()}
  let r=await point();if(r){saved={sig:sig(r.data),at:r.at};held=vlibRecIds(r.data);title()}else await mark()})().catch(e=>console.error('Saved point:',e));
 window.vpProject={ready,mark,restore,leave,dirty,close,save:saveNow,auto,setAuto,point}})();

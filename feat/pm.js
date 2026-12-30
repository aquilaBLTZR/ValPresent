/* ===== 2.0: PLAYLIST MANAGER — the start screen, after DaVinci Resolve's Project Manager: a fixed window in the middle
   (not moved or resized) over the dimmed app. Every playlist of the vPresenter Library as a tile (its name over its open song's
   loop) or as a list row. Kept minimal: OPEN (double-click,
   Enter), NEW PLAYLIST (named first) and IMPORT (.vplibrary) are the only buttons; Rename, Duplicate, Save (.vplibrary) and
   Delete are on a playlist's right-click menu (and F2, Ctrl+D, Ctrl+S, Delete). It is the first thing shown when vPresenter
   starts: once per run (sessionStorage 'vp-pm-shown'), so not after a reload or the automatic reload of a crashed window.
   File > Playlist Manager (Shift+P) brings it back. The app behind stays loaded with the open playlist (inert meanwhile), so
   the close button / Esc goes straight back to it. The starting guide waits until the manager is closed (html.vp-pm-on). ===== */
(function(){if(!VP141.ui)return;
const PM_KEY='vp-pm-2.0',PM_SIZES=['s','m','l'],PM_SORTS={opened:'Last Opened',name:'Name',modified:'Date Modified',created:'Date Created',songs:'Songs'};
const PM_CMDS=new Set(['show.fullscreen','show.performance','playlist.manager']);
const pmEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
let pm=null,pmRecs=new Map(),pmSel=null,pmQuery='',pmBusy=false,pmLoadT=0,pmState={sort:'opened',view:'grid',size:'m'};
try{let v=JSON.parse(localStorage.getItem(PM_KEY)||'{}');if(PM_SORTS[v.sort])pmState.sort=v.sort;if(v.view==='list'||v.view==='grid')pmState.view=v.view;if(PM_SIZES.includes(v.size))pmState.size=v.size}catch(e){}
const pmSave=()=>{try{localStorage.setItem(PM_KEY,JSON.stringify(pmState))}catch(e){}};
const pmIsOpen=()=>!!pm&&pm.classList.contains('open');
const IC={
 pm:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="7.5" height="7" rx="1.4"/><rect x="13.5" y="4" width="7.5" height="7" rx="1.4"/><rect x="3" y="14" width="7.5" height="6" rx="1.4"/><path d="M14 15.5h7M14 19h5"/></svg>',
 grid:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg>',
 list:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><path d="M2.5 4h.01M2.5 8h.01M2.5 12h.01" stroke-width="2.2"/></svg>',
 search:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.3"/><path d="m10.2 10.2 3.3 3.3"/></svg>',
 plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
 note:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'};
/* ---------- data ---------- */
function pmSongs(id){if(id===S.playlistId)return Array.isArray(S.songs)?S.songs:[];let r=pmRecs.get(id);return r&&Array.isArray(r.songs)?r.songs:[]}
function pmSongIndex(id){if(id===S.playlistId)return S.song||0;let r=pmRecs.get(id);return r&&Number.isInteger(r.song)?r.song:0}
function pmThumb(song){let st=song&&song.settings,ls=st&&Array.isArray(st.vjLoops)?st.vjLoops:[];let l=(st&&st.liveLoopId&&ls.find(x=>x&&x.id===st.liveLoopId&&x.thumbnail))||ls.find(x=>x&&x.thumbnail);return l&&typeof l.thumbnail==='string'&&l.thumbnail.startsWith('data:image/')?l.thumbnail:''}
function pmLoops(id){return id===S.playlistId?vlibIds(S.songs).size:(vlibMedia.get(id)||vlibIds(pmSongs(id))).size}
const pmPlural=(n,w)=>n+' '+w+(n===1?'':'s');
/* a playlist's output size, for the tooltips: "Square LED — 1080 × 1080", "Auto — …", "Custom — 1366 × 768" */
function pmSize(id){let r=vlibShapeOf(id).res,p=RES_PRESETS.find(x=>x[0]===r.preset);return(r.preset==='custom'?'Custom \u2014 '+r.w+' \u00d7 '+r.h:p?p[1]:'')+(vlibShapeOf(id).stretch&&r.preset!=='auto'?' \u00b7 stretched':'')}
function pmWhen(t){if(!t)return'';let d=new Date(t),now=new Date(),day0=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime(),time=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
 if(t>=day0)return'Today, '+time;if(t>=day0-864e5)return'Yesterday, '+time;return d.toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'})+', '+time}
function pmItems(){let q=pmQuery.trim().toLowerCase(),out=[];
 for(const p of S.playlists||[]){if(p.auto)continue;let songs=pmSongs(p.id),hit='';if(q&&!p.name.toLowerCase().includes(q)){let s=songs.find(x=>String(x&&x.name||'').toLowerCase().includes(q));if(!s)continue;hit=s.name}out.push({p,songs,hit,cur:p.id===S.playlistId})}
 let k=pmState.sort,v=x=>k==='name'?x.p.name.toLowerCase():k==='songs'?x.songs.length:k==='created'?x.p.c||0:k==='modified'?x.p.t||0:(x.p.o||0)||(x.cur?9e15:0);
 out.sort((a,b)=>{let A=v(a),B=v(b);if(k==='name')return A.localeCompare(B,undefined,{numeric:true});return(B-A)||a.p.name.localeCompare(b.p.name,undefined,{numeric:true})});return out}
function pmLoad(){clearTimeout(pmLoadT);return Promise.resolve(window.vpLibrary&&vpLibrary.ready).catch(()=>{}).then(()=>vlibAll()).then(all=>{pmRecs=new Map((all||[]).filter(r=>r&&r.id).map(r=>[r.id,r]));if(pmIsOpen())pmPaint()}).catch(e=>console.error('Playlist Manager:',e))}
const pmSoon=()=>{clearTimeout(pmLoadT);pmLoadT=setTimeout(pmLoad,60)};
/* ---------- covers: the playlist's name (2.0.12: no longer a song's first line, which read like another playlist) over
   the picture of its open song's loop ---------- */
function pmCover(el,x){let n=x.songs.length,song=x.songs[Math.min(pmSongIndex(x.p.id),Math.max(0,n-1))],th=pmThumb(song);
 el.style.backgroundImage=th?'url("'+th+'")':'';el.classList.toggle('pic',!!th);el.classList.toggle('none',!n);el.querySelector('.vppm-line').textContent=x.p.name}
function pmCoverEl(extra){let c=document.createElement('div');c.className='vppm-cover'+(extra?' '+extra:'');c.innerHTML='<span class="vppm-line"></span>';return c}
/* ---------- build ---------- */
function pmBuild(){pm=document.createElement('div');pm.id='vpPM';pm.className='vppm';pm.setAttribute('role','dialog');pm.setAttribute('aria-modal','true');pm.setAttribute('aria-label','Playlist Manager');
 pm.innerHTML='<div class="vppm-win"><div class="vppm-top"><div class="vppm-title">'+IC.pm+'<b>PLAYLIST MANAGER</b><span class="vppm-crumb">vPresenter Library <span>›</span> <em class="vppm-count"></em></span></div>'+
  '<div class="vppm-tools"><label class="vppm-search">'+IC.search+'<input type="search" placeholder="Search playlists and songs" aria-label="Search playlists and songs" spellcheck="false"></label>'+
  '<label class="vppm-sortl"><span>Sort</span><select class="vppm-sort" aria-label="Sort playlists by">'+Object.entries(PM_SORTS).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
  '<div class="vppm-views" role="group" aria-label="View"><button type="button" data-view="grid" title="Thumbnails (Ctrl + mouse wheel: size)" aria-label="Thumbnail view">'+IC.grid+'</button><button type="button" data-view="list" title="List" aria-label="List view">'+IC.list+'</button></div>'+
  '<button type="button" class="vppm-x" data-a="close" aria-label="Close the Playlist Manager">×</button></div></div>'+
  '<div class="vppm-body"><div class="vppm-grid" role="listbox" aria-label="Playlists"></div><p class="vppm-none" hidden></p></div>'+
  '<div class="vppm-foot"><button type="button" class="action dark" data-a="import" title="Add a saved .vplibrary playlist to the library (Ctrl+O)">IMPORT…</button><span class="vppm-hint">Double-click to open · right-click for more</span>'+
  '<button type="button" class="action dark" data-a="new" title="New playlist (Ctrl+N)">NEW PLAYLIST</button><button type="button" class="action vppm-open" data-a="open">OPEN</button></div>'+
  '<div class="vppm-ask" role="dialog" aria-modal="true" aria-label="New playlist"><form class="vppm-askbox"><b>NEW PLAYLIST</b><label>Name<input type="text" maxlength="80" spellcheck="false"></label><label>Aspect ratio<select class="vppm-ratio"></select><small>Only this playlist. Change it any time in Output Settings.</small></label><div class="vppm-askbtns"><button type="button" class="action dark" data-no>CANCEL</button><button type="submit" class="action">CREATE</button></div></form></div></div>';
 document.body.append(pm);
 const grid=pm.querySelector('.vppm-grid'),search=pm.querySelector('.vppm-search input'),sort=pm.querySelector('.vppm-sort');
 sort.value=pmState.sort;sort.onchange=()=>{pmState.sort=sort.value;pmSave();pmPaint()};
 search.addEventListener('input',()=>{pmQuery=search.value;pmPaint()});
 search.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(search.value){search.value='';pmQuery='';pmPaint()}else if(pm.querySelector('.vppm-grid [data-id]'))pmFocusSel();else pmClose()/* nothing listed (an empty library): Esc closes, as from a tile */}else if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();let first=pm.querySelector('[data-id]');if(first&&(!pmSel||!pm.querySelector('[data-id="'+pmSel+'"]')))pmSelect(first.dataset.id);if(e.key==='Enter'&&pmQuery&&pmSel)pmOpenPl(pmSel);else pmFocusSel()}});
 pm.querySelector('.vppm-views').onclick=e=>{let b=e.target.closest('[data-view]');if(!b||b.dataset.view===pmState.view)return;pmState.view=b.dataset.view;pmSave();pmPaint();pmFocusSel()};
 /* keys inside the manager never reach the app behind */
 pm.addEventListener('keydown',e=>e.stopPropagation());
 pm.addEventListener('pointerdown',e=>{if(e.target===pm){e.preventDefault();pmFocusSel()}});
 pm.addEventListener('click',e=>{let a=e.target.closest('[data-a]')?.dataset.a;if(a){pmAct(a,e.target.closest('[data-a]').dataset.id||pmSel);return}
  let t=e.target.closest('[data-id]');if(t&&grid.contains(t))pmSelect(t.dataset.id,true);
  let h=e.target.closest('[data-sort]');if(h){pmState.sort=h.dataset.sort;sort.value=pmState.sort;pmSave();pmPaint()}});
 grid.addEventListener('dblclick',e=>{let t=e.target.closest('[data-id]');if(t&&!e.target.closest('input'))pmOpenPl(t.dataset.id)});
 grid.addEventListener('contextmenu',e=>{if(e.target.closest('input'))return;e.preventDefault();let t=e.target.closest('[data-id]');if(t){pmSelect(t.dataset.id,true);pmMenu(t.dataset.id,e.clientX,e.clientY)}else pmMenu(null,e.clientX,e.clientY)});
 grid.addEventListener('wheel',e=>{if(!e.ctrlKey||pmState.view!=='grid')return;e.preventDefault();let i=PM_SIZES.indexOf(pmState.size)+(e.deltaY<0?1:-1);if(i<0||i>=PM_SIZES.length)return;pmState.size=PM_SIZES[i];pmSave();pmPaint();pmFocusSel()},{passive:false});
 /* NEW PLAYLIST: name it, then it opens */
 const ask=pm.querySelector('.vppm-ask'),askIn=ask.querySelector('input'),askRatio=ask.querySelector('.vppm-ratio');
 ask.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();let name=askIn.value.trim();if(!name){askIn.focus();return}pmAskClose();if(pmBusy)return;pmBusy=true;pmPaintBusy();
  /* the size picked here (the open playlist's Stretch to Fill comes along: same wall, same processor) */
  let v=askRatio.value,shape={res:v==='custom'?cleanRes(S.resolution):cleanRes({preset:v}),stretch:S.outStretch===true};
  try{let id=await vlibAdd(name,true,shape);if(S.playlistId===id){pmBusy=false;pmClose()}}catch(err){msg(err.message||'Could not make the playlist.')}finally{pmBusy=false;pmPaintBusy()}});
 ask.querySelector('[data-no]').onclick=pmAskClose;ask.addEventListener('pointerdown',e=>{if(e.target===ask)pmAskClose()});
 askIn.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();pmAskClose()}});
 /* .vplibrary files dropped on the manager go into the library */
 pm.addEventListener('dragover',e=>{if([...(e.dataTransfer?.items||[])].some(i=>i.kind==='file')){e.preventDefault();e.stopPropagation()}});
 pm.addEventListener('drop',e=>{let fs=[...(e.dataTransfer?.files||[])];if(!fs.length)return;e.preventDefault();e.stopPropagation();let lib=fs.filter(f=>/\.vplibrary$/i.test(f.name));if(!lib.length){msg('Drop a vPresenter .vplibrary playlist here.');return}pmImport(lib)});
 new ResizeObserver(pmPlace).observe(document.querySelector('.app-header')||document.body);addEventListener('resize',pmPlace)}
function pmPlace(){if(!pm)return;let h=document.querySelector('.app-header');pm.style.top=(h?Math.max(0,Math.round(h.getBoundingClientRect().bottom)):0)+'px'}
/* ---------- paint ---------- */
function pmTile(x){let t=document.createElement('div'),n=x.songs.length;t.className='vppm-tile'+(x.cur?' cur':'');t.dataset.id=x.p.id;t.setAttribute('role','option');t.tabIndex=-1;
 let c=pmCoverEl();if(x.cur){let b=document.createElement('span');b.className='vppm-badge';b.textContent='CURRENT';b.title='The playlist vPresenter has open now';c.append(b)}t.append(c);pmCover(c,x);
 let when=x.p.o?'Opened '+pmWhen(x.p.o):x.p.c?'Made '+pmWhen(x.p.c):'';
 t.insertAdjacentHTML('beforeend','<div class="vppm-name" title="'+pmEsc(x.p.name)+'">'+pmEsc(x.p.name)+'</div><div class="vppm-meta">'+pmPlural(n,'song')+' · '+pmPlural(pmLoops(x.p.id),'loop')+' · <span class="vppm-ar" title="'+pmEsc(pmSize(x.p.id))+'">'+pmEsc(vlibRatio(vlibShapeOf(x.p.id).res))+(vlibLayersOf(x.p.id)?' · LAYERS':'')+'</span></div>'+(x.hit?'<div class="vppm-hit">'+IC.note+pmEsc(x.hit)+'</div>':when?'<div class="vppm-when">'+pmEsc(when)+'</div>':''));return t}
function pmRow(x){let t=document.createElement('div'),n=x.songs.length;t.className='vppm-row'+(x.cur?' cur':'');t.dataset.id=x.p.id;t.setAttribute('role','option');t.tabIndex=-1;
 let c=pmCoverEl('mini');t.append(c);pmCover(c,x);
 t.insertAdjacentHTML('beforeend','<span class="vppm-c-name"><b>'+pmEsc(x.p.name)+'</b>'+(x.cur?'<em class="vppm-badge">CURRENT</em>':'')+(x.hit?'<small>'+IC.note+pmEsc(x.hit)+'</small>':'')+'</span><span class="vppm-c-n">'+n+'</span><span class="vppm-c-l">'+pmLoops(x.p.id)+'</span><span class="vppm-c-r" title="'+pmEsc(pmSize(x.p.id))+'">'+pmEsc(vlibRatio(vlibShapeOf(x.p.id).res))+(vlibLayersOf(x.p.id)?' · LAYERS':'')+'</span><span class="vppm-c-d">'+(pmEsc(pmWhen(x.p.o))||'—')+'</span><span class="vppm-c-d">'+(pmEsc(pmWhen(x.p.t))||'—')+'</span>');return t}
function pmPaint(){if(!pmIsOpen())return;let grid=pm.querySelector('.vppm-grid'),ren=pm.querySelector('.vlib-input');if(ren&&document.activeElement===ren)return;
 if(S.playlistId)try{persistSongSettings()}catch(e){}
 let items=pmItems(),hadFocus=pm.contains(document.activeElement)&&document.activeElement.closest?.('[data-id]'),top=grid.scrollTop;
 if(!pmSel||!vlibMeta(pmSel))pmSel=S.playlistId;if(!items.some(x=>x.p.id===pmSel))pmSel=items.length?items[0].p.id:null;
 grid.className='vppm-grid '+(pmState.view==='list'?'list':'tiles z-'+pmState.size);grid.innerHTML='';
 if(pmState.view==='list'){let h=document.createElement('div');h.className='vppm-head';h.innerHTML=[['name','Name'],['songs','Songs'],[null,'Loops'],[null,'Aspect'],['opened','Last Opened'],['modified','Modified']].map(([k,l])=>k?'<button type="button" data-sort="'+k+'" class="'+(pmState.sort===k?'on':'')+'">'+l+'</button>':'<span>'+l+'</span>').join('');h.insertAdjacentHTML('afterbegin','<span></span>');grid.append(h)}
 for(const x of items)grid.append(pmState.view==='list'?pmRow(x):pmTile(x));
 let none=pm.querySelector('.vppm-none');none.hidden=!!items.length;if(!items.length)none.textContent=pmQuery?'No playlist or song matches “'+pmQuery.trim()+'”.':'No playlists yet. Click NEW PLAYLIST to make one.';
 let total=(S.playlists||[]).filter(p=>!p.auto).length;pm.querySelector('.vppm-count').textContent=pmPlural(total,'playlist')+(pmQuery?' · '+items.length+' shown':'');
 pm.querySelectorAll('.vppm-views [data-view]').forEach(b=>{let on=b.dataset.view===pmState.view;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
 let cur=vlibMeta(S.playlistId);pm.querySelector('[data-a="close"]').title='Close (Esc)'+(cur&&!cur.auto?': back to '+cur.name:'');
 grid.scrollTop=top;pmSelPaint();if(hadFocus)pmFocusSel();pmPaintBusy()}
function pmSelPaint(){if(!pm)return;pm.querySelectorAll('.vppm-grid [data-id]').forEach(t=>{let on=t.dataset.id===pmSel;t.classList.toggle('sel',on);t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1});{let ob=pm.querySelector('[data-a="open"]'),m=pmSel&&vlibMeta(pmSel);if(ob)ob.disabled=!m||!!m.auto}}
function pmPaintBusy(){if(!pm)return;let o=pm.querySelector('.vppm-open');if(o){o.disabled=pmBusy||!pmSel;o.textContent=pmBusy?'OPENING…':'OPEN';let p=vlibMeta(pmSel);o.title=p?(p.id===S.playlistId?'Back to ':'Open ')+p.name+' (Enter)':''}pm.classList.toggle('busy',pmBusy)}
/* ---------- selection and keys ---------- */
function pmSelect(id,focus){if(!vlibMeta(id))return;pmSel=id;pmSelPaint();pmPaintBusy();let el=pm.querySelector('.vppm-grid [data-id="'+id+'"]');if(el){el.scrollIntoView({block:'nearest'});if(focus)el.focus({preventScroll:true})}}
function pmFocusSel(){if(!pmIsOpen())return;let el=pm.querySelector('.vppm-grid [data-id="'+pmSel+'"]')||pm.querySelector('.vppm-grid [data-id]');if(el){el.scrollIntoView({block:'nearest'});el.focus({preventScroll:true})}else pm.querySelector('.vppm-search input').focus()}
function pmMove(k){let els=[...pm.querySelectorAll('.vppm-grid [data-id]')];if(!els.length)return;let i=Math.max(0,els.findIndex(t=>t.dataset.id===pmSel)),cur=els[i],j=i;
 if(k==='Home')j=0;else if(k==='End')j=els.length-1;
 else if(pmState.view==='list'||k==='ArrowLeft'||k==='ArrowRight'){let step=k==='PageDown'?10:k==='PageUp'?-10:(k==='ArrowRight'||k==='ArrowDown')?1:-1;if(pmState.view==='list'&&(k==='ArrowLeft'||k==='ArrowRight'))return;j=Math.max(0,Math.min(els.length-1,i+step))}
 else{let down=k==='ArrowDown'||k==='PageDown',y=cur.offsetTop,rows=[...new Set(els.map(t=>t.offsetTop))].sort((a,b)=>a-b),ri=rows.indexOf(y),to=rows[Math.max(0,Math.min(rows.length-1,ri+(down?1:-1)*(k.startsWith('Page')?3:1)))];
  if(to===undefined||to===y)return;let cx=cur.offsetLeft+cur.offsetWidth/2,best=null,bd=1e9;for(const t of els)if(t.offsetTop===to){let d=Math.abs(t.offsetLeft+t.offsetWidth/2-cx);if(d<bd){bd=d;best=t}}if(best)j=els.indexOf(best)}
 pmSelect(els[j].dataset.id,true)}
function pmYield(){return!!document.querySelector('.modalbg.open,.vp-dlg-bg.open,.ui-pop.open,.vp-confirm-bg,#vpMenu,.vpm-top.open,.vlib-pop.open')}
function pmAllowedCmd(e){try{let s=vpkStroke(e);if(!s)return false;let c=(vpkIndex?.get(s)||[]).find(x=>PM_CMDS.has(x.id));if(!c)return false;if(!e.repeat)c.run(e);return true}catch(err){return false}}
function pmKey(e){if(!pmIsOpen()||pmYield())return;let t=e.target instanceof Element?e.target:null,inPm=!!t&&pm.contains(t);
 if(inPm&&t.matches('input,textarea,select,[contenteditable="true"]'))return;/* the field's own keys (the manager stops them going further) */
 if(pm.querySelector('.vppm-ask.open')){if(e.key==='Escape'){e.preventDefault();pmAskClose()}e.stopPropagation();return}
 let k=e.key,c=(e.ctrlKey||e.metaKey)&&!e.altKey,low=(k||'').toLowerCase(),done=true,onButton=inPm&&t.closest('button')&&!t.closest('[data-id]');
 if(k==='Escape')pmClose();
 else if(k==='Enter'&&!c){if(onButton)done=false;else if(pmSel)pmOpenPl(pmSel)}
 else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(k)&&!c&&!e.altKey)pmMove(k);
 else if(k==='F2')pmRename(pmSel);
 else if(k==='Delete'&&!c)pmAct('delete',pmSel);
 else if(c&&!e.shiftKey&&low==='n')pmNew();
 else if(c&&!e.shiftKey&&low==='d')pmAct('duplicate',pmSel);
 else if(c&&!e.shiftKey&&low==='s')pmAct('export',pmSel);
 else if(c&&!e.shiftKey&&low==='o')pmAct('import');
 else if((c&&low==='f')||k==='/'){let s=pm.querySelector('.vppm-search input');s.focus();s.select()}
 else if(k==='ContextMenu'||(k==='F10'&&e.shiftKey)){let el=pm.querySelector('.vppm-grid [data-id="'+pmSel+'"]');if(el){let r=el.getBoundingClientRect();pmMenu(pmSel,r.left+24,r.top+24)}}
 else done=pmAllowedCmd(e);
 if(done)e.preventDefault();
 /* every other key stops here too: the app's own key handlers listen on the document before the event reaches the manager
    (their defaults, such as Tab or a button's Space, still happen) */
 e.stopPropagation()}
/* ---------- actions ---------- */
function pmMenu(id,x,y){if(!id){vpMenu(x,y,[{label:'New Playlist…',hint:'Ctrl+N',act:pmNew},{label:'Import Playlist…',hint:'Ctrl+O',act:()=>pmAct('import')}]);return}
 let p=vlibMeta(id),n=pmSongs(id).length;if(!p)return;
 vpMenu(x,y,[{label:id===S.playlistId?'Back to This Playlist':'Open',hint:'Enter',act:()=>pmOpenPl(id)},{label:'Rename',hint:'F2',act:()=>pmRename(id)},{label:'Duplicate',hint:'Ctrl+D',act:()=>pmAct('duplicate',id)},{label:'Save Playlist…',hint:'Ctrl+S',disabled:!n,act:()=>pmAct('export',id)},{sep:true},{label:'Delete Playlist…',hint:'Del',danger:true,act:()=>pmAct('delete',id)}])}
async function pmAct(a,id){if(a==='close')return pmClose();if(a==='new')return pmNew();if(a==='open')return pmOpenPl(id||pmSel);if(a==='rename')return pmRename(id);
 if(a==='import'){let i=document.createElement('input');i.type='file';i.accept='.vplibrary';i.multiple=true;i.onchange=()=>{let fs=[...(i.files||[])];if(fs.length)pmImport(fs)};i.click();return}
 if(!vlibMeta(id)||pmBusy)return;
 try{if(a==='duplicate'){let nid=await vlibDuplicate(id);if(nid){pmSel=nid;await pmLoad();pmFocusSel()}}
  else if(a==='export')await vlibExport(id);
  else if(a==='delete'){let els=[...pm.querySelectorAll('.vppm-grid [data-id]')],i=els.findIndex(t=>t.dataset.id===id),next=(els[i+1]||els[i-1])?.dataset.id;if(await vlibRemove(id)){pmSel=next&&vlibMeta(next)?next:S.playlistId;await pmLoad();pmFocusSel()}}}
 catch(err){msg(err.message||'That did not work.')}}
async function pmImport(files){let last=null;for(const f of files){msg('Loading '+f.name+'…');try{last=await vlibImport(f)}catch(err){msg(err.message||'Could not load that library file.')}}if(last){pmSel=last;await pmLoad();pmFocusSel()}}
function pmRename(id){let p=vlibMeta(id);if(!p||!pmIsOpen())return;pmSelect(id);let el=pm.querySelector(pmState.view==='list'?'.vppm-grid [data-id="'+id+'"] .vppm-c-name b':'.vppm-grid [data-id="'+id+'"] .vppm-name');if(!el)return;
 vlibEditName(el,id,inp=>{inp.remove();pmPaint();pmFocusSel()});let inp=pm.querySelector('.vlib-input');if(inp){inp.addEventListener('click',e=>e.stopPropagation());inp.addEventListener('dblclick',e=>e.stopPropagation())}}
function pmNew(){if(!pmIsOpen()||pmBusy)return;let ask=pm.querySelector('.vppm-ask'),inp=ask.querySelector('input'),sel=ask.querySelector('.vppm-ratio'),r=cleanRes(S.resolution);inp.value=vlibNextName();
 /* the output sizes of Output Settings; Custom only as the open playlist's own size. Starts on the open playlist's. */
 sel.innerHTML=RES_PRESETS.filter(p=>p[0]!=='custom').map(p=>'<option value="'+p[0]+'">'+pmEsc(p[1])+'</option>').join('')+(r.preset==='custom'?'<option value="custom">Custom \u2014 '+r.w+' \u00d7 '+r.h+'</option>':'');sel.value=r.preset;ask.classList.add('open');setTimeout(()=>{inp.focus();inp.select()},0)}
function pmAskClose(){let ask=pm&&pm.querySelector('.vppm-ask');if(!ask||!ask.classList.contains('open'))return;ask.classList.remove('open');pmFocusSel()}
async function pmOpenPl(id,songIndex){let p=vlibMeta(id);if(!p||pmBusy)return;
 if(id!==S.playlistId){pmBusy=true;pmPaintBusy();try{if(!await vlibSwitch(id))return}finally{pmBusy=false;pmPaintBusy()}}
 p.o=Date.now();pmClose();
 if(Number.isInteger(songIndex)&&songIndex!==S.song)setTimeout(()=>document.querySelector('#songs .song[data-song-index="'+songIndex+'"]')?.click(),0)}
/* ---------- open / close ---------- */
function pmInert(on){document.querySelectorAll('.app>*:not(.app-header)').forEach(el=>{if(on)el.setAttribute('inert','');else el.removeAttribute('inert')})}
function pmOpen(){if(!pm)pmBuild();if(pmIsOpen()){pmFocusSel();return}
 try{vlibClosePanel()}catch(e){}try{vpMenuClose()}catch(e){}
 pmSel=S.playlistId;pmQuery='';pm.querySelector('.vppm-search input').value='';
 if(document.activeElement&&document.activeElement!==document.body)try{document.activeElement.blur()}catch(e){}
 pmPlace();pm.classList.add('open');document.documentElement.classList.add('vp-pm-on');pmInert(true);pmPaint();pmLoad().then(()=>{if(!pm.contains(document.activeElement))pmFocusSel()});requestAnimationFrame(pmFocusSel)}
function pmClose(){if(!pmIsOpen())return;pm.querySelector('.vlib-input')?.__commit?.();pmAskClose();try{vpMenuClose()}catch(e){}
 pm.classList.remove('open');document.documentElement.classList.remove('vp-pm-on');pmInert(false);
 let m=vlibMeta(S.playlistId);if(m)m.o=Date.now();try{save()}catch(e){}
 if(document.activeElement&&pm.contains(document.activeElement))document.activeElement.blur()}
/* ---------- hooks ---------- */
window.addEventListener('keydown',pmKey,true);
for(const f of ['vpLyricKey','vpFilesKey','vpKeyDispatch']){let o=window[f];if(typeof o==='function')window[f]=function(){if(pmIsOpen())return false;return o.apply(this,arguments)}}
let vp0=window.vlibPaint;if(typeof vp0==='function')window.vlibPaint=function(){let r=vp0.apply(this,arguments);if(pmIsOpen())pmSoon();return r};
window.vpPlaylistManager={open:pmOpen,close:pmClose,isOpen:pmIsOpen,newPlaylist:()=>{if(!pmIsOpen())pmOpen();pmNew()},state:()=>({open:pmIsOpen(),sel:pmSel,sort:pmState.sort,view:pmState.view,size:pmState.size,query:pmQuery,busy:pmBusy,shown:[...(pm?pm.querySelectorAll('.vppm-grid [data-id]'):[])].map(t=>t.dataset.id)})};
/* the first thing vPresenter shows when it starts (not after a reload in the same run) */
let first=true;try{first=!sessionStorage.getItem('vp-pm-shown');sessionStorage.setItem('vp-pm-shown','1')}catch(e){}
if(first)pmOpen()})();

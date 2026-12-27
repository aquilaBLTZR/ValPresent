/* ===== 2.0 FILE MANAGER: under the project and Lyrics Settings (desktop app, windows wider than 1100 px).
   DESKTOP starts on This PC: the Desktop folder, then every drive (C:, D:, and any SSD, hard disk, USB stick or SD card,
   which shows up by itself when plugged in); it keeps up with what is shown (watched folders, drives checked every 2 s).
   PROJECT is the open playlist's own folder, C:\Users\<name>\vPresenter\Project\<playlist name>: its tab carries the playlist's
   name, opening another project goes to that one's folder, and renaming a project renames its folder (vpfProject,
   vpfRenamed; the folder's name is kept in the playlist's meta as dir). One at a time, or both side by side (the ⧉ button) for dragging Desktop -> Project.
   Works like Explorer: click / Ctrl / Shift to select, double-click to open (a folder opens, videos become VJ loops,
   .txt opens as lyrics, .vpsong / .vplyrics / .vplibrary load), double-click the NAME (or F2, or right-click) to rename,
   Delete = Recycle Bin, Ctrl+Shift+N new folder, Ctrl+C / Ctrl+X / Ctrl+V, Ctrl+A, Backspace = up, F5 refresh.
   Icons or LIST (the button in each side's bar): the list has Name / Type / Size / Modified columns (click one to sort)
   and opens folders in place, as editing software does: double-click, Enter or the triangle (Right opens, Left closes);
   a folder is never shown on its own there (rename it with F2 or right-click).
   Drag a box over items to select them (from empty space; in LIST also from a row's other columns): Ctrl adds or
   removes, Shift adds. Undo / Redo (Ctrl+Z / Ctrl+Y, the arrows in the bar) for new folder, rename, move, copy, delete.
   In LAYERS it sits at the bottom left, beside the VJ layers (its splitter sets its width).
   Dragging: into the app imports (see the 2.0 drop code); onto a folder or the other side copies (Desktop -> Project
   always copies; inside one side it moves, Ctrl copies). Files can also be dropped in from Explorer.
   File work is done by the desktop shell (electron/files.cjs), only inside those two folders. ===== */
const VPF_KEY='vp-files-2.0';
const VPF_VIDEO=/\.(mp4|mov|vpc)$/i,VPF_APP=/\.(mp4|mov|vpc|txt|vpsong|vplyrics|vplibrary)$/i,VPF_IMG=/\.(png|jpe?g|webp|gif|bmp)$/i;
const VPF_ICON={
 dir:'<svg viewBox="0 0 24 24"><path d="M2.5 6.5a1.5 1.5 0 0 1 1.5-1.5h5l2 2.2h9a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5z"/></svg>',
 video:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.2v5.6l4.6-2.8z" class="f"/></svg>',
 image:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M5 17l4.5-4.5 3 3 2-2L19 17"/><circle cx="15.5" cy="9.5" r="1.3"/></svg>',
 lyrics:'<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M9 11h6M9 14h6M9 17h4"/></svg>',
 song:'<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><circle cx="10.5" cy="16" r="1.8" class="f"/><path d="M12.3 16V9.5l3 1"/></svg>',
 file:'<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
 desk:'<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16.5V20"/></svg>',
 drive_fixed:'<svg viewBox="0 0 24 24"><rect x="2.5" y="7" width="19" height="10" rx="2"/><path d="M2.5 13h19"/><circle cx="17.5" cy="15" r="1" class="f"/></svg>',
 drive_removable:'<svg viewBox="0 0 24 24"><path d="M7 2.5h7.5L18 6v15.5H7z"/><path d="M10 2.5v3.5M12.5 2.5v3.5M15 3v3"/></svg>',
 drive_cd:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/></svg>',
 drive_ram:'<svg viewBox="0 0 24 24"><rect x="2.5" y="7" width="19" height="9" rx="1"/><path d="M6 16v3M10 16v3M14 16v3M18 16v3"/></svg>'};
/* the DESKTOP side's top (2.0): the Desktop folder, then every drive; drive and Desktop items are never renamed, deleted,
   cut / copied or dragged as a whole */
const VPF_PC='::pc';
const vpfSpecial=it=>!!it&&(!!it.drive||!!it.desk);
const vpfFromKey=k=>/^[a-z]:$/i.test(k)?k+'\\':k; /* "c:" alone would be drive C's current folder */
let vpfDrives=[];
const vpfDriveOf=p=>{let k=vpfKey(p);return vpfDrives.filter(d=>{let dk=vpfKey(d.path);return k===dk||k.startsWith(dk+'\\')}).sort((a,b)=>b.path.length-a.path.length)[0]||null};
const vpfIcon=(it,k)=>it.desk?VPF_ICON.desk:it.drive?(VPF_ICON['drive_'+it.drive]||VPF_ICON.drive_fixed):vpfThumbable(it,k)?vpfThumbHtml(it,k):VPF_ICON[k]||VPF_ICON.file;
const vpfUse=it=>it.drive&&it.size?Math.max(0,Math.min(100,Math.round((1-it.free/it.size)*100))):0;
const vpfDriveTip=it=>it.name+'\n'+(it.size?vpfSize(it.free)+' free of '+vpfSize(it.size):'');
let vpfState={root:'desktop',both:false,h:0,lw:0,folded:false,split:.5,dir:{},view:{},open:{},sort:{},zoom:{}};
try{vpfState={...vpfState,...JSON.parse(localStorage.getItem(VPF_KEY)||'{}')}}catch(e){}
/* 2.0: its height is half the window until it is dragged (h 0); 260 was the old default, saved with everything else */
if(vpfState.h===260)vpfState.h=0;
for(const k of ['view','open','sort','dir','zoom'])if(!vpfState[k]||typeof vpfState[k]!=='object')vpfState[k]={};
const vpfSave=()=>{try{localStorage.setItem(VPF_KEY,JSON.stringify(vpfState))}catch(e){}};
let vpfRoots=null,vpfEl=null,vpfClip=null,vpfDrag=null,vpfMenuEl=null;
const vpfPanes={desktop:null,project:null};
const vpfEsc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const vpfSame=(a,b)=>String(a||'').replace(/[\\/]+$/,'').toLowerCase()===String(b||'').replace(/[\\/]+$/,'').toLowerCase();
const vpfKind=it=>it.dir?'dir':VPF_VIDEO.test(it.name)?'video':/\.txt$/i.test(it.name)?'lyrics':/\.(vpsong|vplyrics|vplibrary)$/i.test(it.name)?'song':VPF_IMG.test(it.name)?'image':'file';
const vpfUrl=p=>'file:///'+String(p).replace(/\\/g,'/').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/,'$1:');
const vpfKey=p=>String(p||'').replace(/[\\/]+$/,'').toLowerCase();
const vpfView=P=>vpfState.view[P.root]==='icons'?'icons':'list';/* LIST is the default */
/* icon sizes (2.0): Small (the 1.x size), Medium (the default) and Large; with List these are the four views, in this order
   for Ctrl + mouse wheel, as in Explorer. The right-click menu on empty space has them too. */
const VPF_ZOOMS=['list','s','m','l'];
const vpfZoom=P=>['s','m','l'].includes(vpfState.zoom[P.root])?vpfState.zoom[P.root]:'m';
const vpfViewNow=P=>vpfView(P)==='list'?'list':vpfZoom(P);
function vpfSetZoom(P,z){if(!VPF_ZOOMS.includes(z)||z===vpfViewNow(P))return;
 if(vpfView(P)==='list'||z==='list')return vpfSwitchView(P,()=>{if(z==='list')vpfState.view[P.root]='list';else{vpfState.view[P.root]='icons';vpfState.zoom[P.root]=z}});
 vpfState.zoom[P.root]=z;vpfSave();vpfPaint(P)}
/* LIST to a grid view (2.0): the grid opens where the operator was working, not on the top folder again: inside the focused
   row when it is a folder open in place, else in the folder that holds the focused row (which stays selected); with no
   focused row, inside the last folder opened that is still open. */
function vpfListPlace(P){let its=P.items||[],i=P.focusI,it=i>=0&&i<its.length?its[i]:null;
 const isOpen=x=>!!x&&x.dir&&P.open.has(vpfKey(x.path))&&P.kids.has(vpfKey(x.path));
 if(it){if(isOpen(it))return{dir:vpfRowPath(P,i)};if(it.depth>0)for(let j=i-1;j>=0;j--)if(its[j].depth===it.depth-1)return{dir:vpfRowPath(P,j),sel:it.path};return null}
 let keys=[...P.open];for(let k=keys.length-1;k>=0;k--){let j=its.findIndex(y=>y.dir&&vpfKey(y.path)===keys[k]);if(j>=0&&isOpen(its[j]))return{dir:vpfRowPath(P,j)}}return null}
/* a row's path spelled as the folders show it: folders open in place since a refresh are listed under their lower-case key */
function vpfRowPath(P,i){let its=P.items,top=its[i],parts=[],d=top.depth;
 for(let j=i-1;j>=0&&d>0;j--)if(its[j].depth===d-1){parts.unshift(top.name);top=its[j];d--}
 return parts.length?String(top.path).replace(/[\\/]+$/,'')+'\\'+parts.join('\\'):its[i].path}
function vpfSwitchView(P,apply){let at=vpfView(P)==='list'?vpfListPlace(P):null;apply();vpfSave();
 if(vpfView(P)==='list'||!at||vpfSame(at.dir,P.dir))return vpfList(P,true).then(vpfWatch);
 return vpfGo(P,at.dir).then(()=>{let i=at.sel?P.items.findIndex(x=>vpfSame(x.path,at.sel)):-1;if(i>=0){P.sel=new Set([P.items[i].path]);P.anchor=P.focusI=i;vpfSelPaint(P);vpfFocusItem(P,i)}})}
const vpfViewItems=P=>{let cur=vpfViewNow(P);return [['Large icons','l'],['Medium icons','m'],['Small icons','s'],['List','list']].map(([t,z])=>[t,()=>vpfSetZoom(P,z),z===cur?'\u2713':''])};
/* thumbnails (2.0): pictures, videos and .vpc loops show what is in them. Windows makes them in a helper process of
   their own (electron/thumbs.cjs: .vpc loops are decoded there), so the work never holds up Project Output. They are
   asked for as their items scroll into view and kept per file and last change; a video carries its type (MP4, MOV, VPC).
   In List and Small icons, resting the pointer on one shows it bigger, with the loop's size, rate and length. */
const VPF_TH=new Map(),VPF_THW=new Map(); // key -> {url,info} or null (none); key -> the request on its way
const vpfThumbable=(it,k)=>!it.dir&&!it.drive&&!it.desk&&(k==='image'||k==='video')&&!!window.vpDesktop?.files?.thumb;
const vpfThKey=it=>String(it.path).toLowerCase()+'|'+Math.round(it.mtime||0);
function vpfThumbHtml(it,k){let t=VPF_TH.get(vpfThKey(it)),ext=(/\.([a-z0-9]+)$/i.exec(it.name)||[])[1]||'';
 if(t)return '<img class="th" alt="" draggable="false" src="'+t.url+'">'+(k==='video'?'<b class="vpf-badge" data-ext="'+vpfEsc(ext.toUpperCase())+'" aria-hidden="true"></b>':'');
 if(t===null&&k==='image')return '<img loading="lazy" decoding="async" alt="" draggable="false" src="'+vpfEsc(vpfUrl(it.path))+'">'; // Windows made none: the picture itself
 return VPF_ICON[k]||VPF_ICON.file}
function vpfThumbs(P){let list=P.el&&P.el.querySelector('.vpf-list');if(!list||!window.vpDesktop?.files?.thumb||!window.IntersectionObserver)return;
 if(!P.thIO||P.thRoot!==list){if(P.thIO)P.thIO.disconnect();P.thRoot=list;
  P.thIO=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){P.thIO.unobserve(e.target);vpfThumbLoad(P,e.target)}},{root:list,rootMargin:'160px 0px'})}
 else P.thIO.disconnect();
 for(const el of list.querySelectorAll('.vpf-item.k-video,.vpf-item.k-image')){let it=P.items[+el.dataset.i];if(it&&vpfThumbable(it,vpfKind(it))&&!VPF_TH.has(vpfThKey(it)))P.thIO.observe(el)}}
function vpfThumbLoad(P,el){let it=P.items[+el.dataset.i];if(!it)return;let key=vpfThKey(it),k=vpfKind(it),w=VPF_THW.get(key);
 if(!w){w=window.vpDesktop.files.thumb(it.path,256).then(r=>{let v=r&&r.data?{url:URL.createObjectURL(new Blob([r.data],{type:r.type||'image/jpeg'})),info:r.info||null}:null;
   VPF_TH.set(key,v);while(VPF_TH.size>800){let [k0,v0]=VPF_TH.entries().next().value;VPF_TH.delete(k0);if(v0)URL.revokeObjectURL(v0.url)}return v},()=>undefined).finally(()=>VPF_THW.delete(key));VPF_THW.set(key,w)}
 w.then(v=>{if(v===undefined)return;for(const p of Object.values(vpfPanes)){if(!p||!p.el)continue;
  for(const e of p.el.querySelectorAll('.vpf-item.k-'+k)){let x=p.items[+e.dataset.i],ic;if(x&&vpfThKey(x)===key&&(ic=e.querySelector('.vpf-ic')))ic.innerHTML=vpfThumbHtml(x,k)}}})}
let vpfPeekEl=null,vpfPeekT=0,vpfPeekOn=null;
function vpfPeekHide(){clearTimeout(vpfPeekT);vpfPeekOn=null;if(vpfPeekEl){vpfPeekEl.remove();vpfPeekEl=null}}
const vpfDur=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function vpfPeek(P,el){if(el===vpfPeekOn)return;vpfPeekHide();let it=el&&P.items[+el.dataset.i];if(!it||!vpfThumbable(it,vpfKind(it)))return;vpfPeekOn=el;
 vpfPeekT=setTimeout(()=>{let t=VPF_TH.get(vpfThKey(it));if(!t||!el.isConnected||vpfPeekOn!==el)return;let d=document.createElement('div'),i=t.info;d.className='vpf-peek';
  let meta=i?i.w+' \u00d7 '+i.h+' \u00b7 '+Math.round(i.fps||30)+' fps \u00b7 '+vpfDur(i.frames/(i.fps||30))+' \u00b7 '+vpfSize(it.size):vpfSize(it.size);
  d.innerHTML='<img alt="" src="'+t.url+'"><div><b>'+vpfEsc(it.name)+'</b><i>'+vpfEsc(meta)+'</i></div>';document.body.append(d);vpfPeekEl=d;
  let r=el.getBoundingClientRect(),pr=d.getBoundingClientRect(),x=r.right+10;if(x+pr.width>innerWidth-4)x=r.left-pr.width-10;
  d.style.left=Math.max(4,Math.min(innerWidth-pr.width-4,x))+'px';d.style.top=Math.max(4,Math.min(innerHeight-pr.height-4,r.top+r.height/2-pr.height/2))+'px'},380)}
const vpfDate=new Intl.DateTimeFormat(undefined,{dateStyle:'short',timeStyle:'short'});
const vpfType=it=>{if(it.drive)return{fixed:'Local Disk',external:'External Disk',removable:'Removable Disk',cd:'CD / DVD',ram:'RAM Disk'}[it.drive]||'Drive';if(it.desk)return'Desktop';if(it.dir)return'Folder';let x=(/\.([^.\\/]+)$/.exec(it.name)||[])[1]||'',k=vpfKind(it),X=x.toUpperCase();return k==='video'?(x.toLowerCase()==='vpc'?'VJ loop':X+' video'):k==='lyrics'?'Lyrics':k==='song'?X+' file':k==='image'?X+' image':X?X+' file':'File'};
const vpfSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(0)+' KB':n<1073741824?(n/1048576).toFixed(1)+' MB':(n/1073741824).toFixed(2)+' GB';
function vpfPane(root){return vpfPanes[root]}
function vpfShown(){return vpfState.both?['desktop','project']:vpfState.root==='effects'||vpfState.root==='visuals'?[]:[vpfState.root]}
function vpfActivePane(){let a=document.activeElement,p=a&&a.closest&&a.closest('.vpf-pane');return p?vpfPanes[p.dataset.root]:vpfPanes[vpfState.root]||vpfPanes.desktop}

/* ---------- listing ---------- */
/* one listing at a time per side counts: an answer that comes back after a newer listing started (going somewhere else,
   switching the view) is dropped, so it never shows the contents of the folder left */
async function vpfList(P,keepSel){if(!P||!P.dir)return;let items,seq=P.seq=(P.seq||0)+1,stale=()=>P.seq!==seq;
 /* a drive folder shown before This PC was (a restored place): learn the drives first, for the crumbs and Delete's warning */
 if(P.base===VPF_PC&&P.dir!==VPF_PC&&!vpfDrives.length)try{let l=await window.vpDesktop.files.list(VPF_PC);if(!vpfDrives.length)vpfDrives=l.filter(it=>it.drive)}catch(e){}
 if(stale())return;
 try{items=await window.vpDesktop.files.list(P.dir)}catch(e){if(stale())return;if(!vpfSame(P.dir,P.base)){msg('“'+P.dir+'” is not there any more'+(P.base===VPF_PC?': back to the drive list.':'.'));P.dir=P.base;vpfState.dir[P.root]=P.dir;vpfSave();vpfWatch();return vpfList(P)}items=[];msg('Could not read '+P.dir)}
 if(stale())return;
 if(P.dir===VPF_PC)vpfDrives=items.filter(it=>it.drive);
 let kids=new Map();
 if(vpfView(P)==='list'){let under=P.dir===VPF_PC?'':vpfKey(P.dir)+'\\',D=window.vpDesktop;await Promise.all([...P.open].filter(d=>d.startsWith(under)).map(async d=>{try{kids.set(d,await D.files.list(vpfFromKey(d)))}catch(e){if(!stale())P.open.delete(d)}}));if(stale())return}
 P.top=items;P.kids=kids;
 let names=keepSel?new Set([...P.sel].map(p=>p.toLowerCase())):null;vpfFlatten(P);P.sel=new Set(names?P.items.filter(it=>names.has(it.path.toLowerCase())).map(it=>it.path):[]);vpfPaint(P)}
/* the rows shown: the folder's items, and in LIST the items of the folders opened in place under their folder */
function vpfSorted(P,list){let o=vpfState.sort[P.root]||{},k=o.k||'name',d=o.d===-1?-1:1,coll=vpfSorted.coll||(vpfSorted.coll=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'}));
 return list.slice().sort((a,b)=>(b.dir-a.dir)||d*(k==='size'?a.size-b.size:k==='mtime'?a.mtime-b.mtime:k==='type'?coll.compare(vpfType(a),vpfType(b)):0)||d*coll.compare(a.name,b.name))}
function vpfFlatten(P){if(vpfView(P)!=='list'){P.items=(P.dir===VPF_PC?P.top||[]:vpfSorted(P,P.top||[])).map(it=>({...it,depth:0}));return}let out=[];
 const walk=(list,depth)=>{for(const it of (depth===0&&P.dir===VPF_PC?list:vpfSorted(P,list))){out.push({...it,depth});if(it.dir&&P.open.has(vpfKey(it.path))){let k=P.kids.get(vpfKey(it.path));if(k)walk(k,depth+1)}}};walk(P.top||[],0);P.items=out}
function vpfSaveOpen(P){vpfState.open[P.root]=[...P.open].slice(-200);vpfSave()}
/* a folder's triangle in LIST: open it in place (its items load now and are watched) or close it */
async function vpfToggle(P,i,want){let it=P.items[i];if(!it||!it.dir)return;let key=vpfKey(it.path),open=P.open.has(key)&&P.kids.has(key);if(want===open)return;
 if(open){P.open.delete(key);P.kids.delete(key)}else{try{P.kids.set(key,await window.vpDesktop.files.list(it.path))}catch(e){msg('Could not read '+it.name+'.');return}P.open.add(key)}
 vpfFlatten(P);vpfPaint(P);let j=P.items.findIndex(x=>vpfSame(x.path,it.path));if(j>=0){P.focusI=j;if(P.anchor>=0)P.anchor=j;vpfFocusItem(P,j)}vpfSaveOpen(P);vpfWatch()}
function vpfGo(P,dir){if(!dir)return Promise.resolve();P.dir=dir;P.kids=new Map();P.sel=new Set();P.anchor=-1;P.focusI=-1;vpfState.dir[P.root]=dir;vpfSave();vpfWatch();return vpfList(P)}
/* up one folder; the folder just left is selected, as in Explorer */
/* ---------- the open playlist's folder ---------- */
/* a folder name from a project name (Windows' rules), not used by another project */
function vpfDirName(name){let n=String(name||'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/[. ]+$/g,'').trim().slice(0,100)||'Playlist';if(/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n))n+='_';return n}
function vpfDirFor(m,fresh){if(m.dir&&!fresh)return m.dir;let taken=new Set((S.playlists||[]).filter(p=>p!==m&&p.dir).map(p=>p.dir.toLowerCase())),b=vpfDirName(m.name),n=b;for(let i=2;taken.has(n.toLowerCase());i++)n=b+' ('+i+')';return n}
function vpfProjName(){let m=typeof vlibMeta==='function'&&vlibMeta(S.playlistId);return m&&!m.auto?m.name:'Project'}
function vpfLabel(){if(!vpfEl)return;let n=vpfProjName(),P=vpfPanes.project,t=vpfEl.querySelector('.vpf-tabs [data-root=project]'),g=vpfEl.querySelector('.vpf-pane[data-root=project] .vpf-tag');
 if(t){let l=t.querySelector('.vpf-tlab');if(l)l.textContent=n;else t.textContent=n;t.title=n+'\u2019s own folder'+(P&&P.base?': '+P.base:'')}if(g)g.textContent=n}
/* the PROJECT side goes to the open playlist's folder (made if needed); go: start at its top even when it is the same */
async function vpfProject(go){let P=vpfPanes.project,id=S.playlistId,m=vlibMeta(id),D=window.vpDesktop;vpfLabel();if(!P||!m||!D?.files?.project)return;
 /* no project yet (the library's stand-in): the Project folder itself */
 let r;if(m.auto){if(!vpfRoots||!vpfRoots.project)return;r={path:vpfRoots.project}}else try{r=await D.files.project(vpfDirFor(m),'',true)}catch(e){console.error('vPresenter files:',e);return}
 if(S.playlistId!==id)return;if(!m.auto&&m.dir!==r.name){m.dir=r.name;save()}
 let moved=!vpfSame(P.base,r.path);P.base=r.path;vpfLabel();
 if(moved||go){P.dir=r.path;P.items=[];P.kids=new Map();P.open=new Set();P.sel=new Set();P.anchor=-1;P.focusI=-1;vpfState.dir.project=P.dir;vpfState.open.project=[];vpfSave();vpfWatch();await vpfList(P,true)}}
/* a renamed project: its folder (if it has one) takes the new name */
async function vpfRenamed(id){let m=vlibMeta(id),D=window.vpDesktop;if(!m||!m.dir||!D?.files?.project){vpfLabel();return}
 let want=vpfDirFor(m,true);if(want===m.dir){vpfLabel();return}
 let r;try{r=await D.files.project(want,m.dir,id===S.playlistId)}catch(e){console.error('vPresenter files:',e);vpfLabel();return}
 if(r.kept)msg('The folder of "'+m.name+'" keeps its old name ('+m.dir+'): a file in it is open.');else{m.dir=r.name;save()}
 let P=vpfPanes.project;if(id===S.playlistId&&P&&!vpfSame(P.base,r.path)){let ob=P.base;P.base=r.path;if(String(P.dir).toLowerCase().startsWith(String(ob).toLowerCase()))P.dir=r.path+String(P.dir).slice(ob.length);P.items=[];P.kids=new Map();P.open=new Set();vpfState.dir.project=P.dir;vpfState.open.project=[];vpfSave();vpfWatch();vpfList(P,true)}
 vpfLabel()}
window.vpFilesPlaylist=()=>vpfProject(true);window.vpFilesRenamed=vpfRenamed;
async function vpfUp(P){if(vpfSame(P.dir,P.base))return;let from=P.dir,to;
 if(P.base===VPF_PC&&(vpfSame(P.dir,vpfRoots.desktopDir)||vpfDrives.some(d=>vpfSame(d.path,P.dir))||/^[a-z]:[\\/]?$/i.test(P.dir)))to=VPF_PC; /* a drive or the Desktop: up to the drive list */
 else{to=P.dir.replace(/[\\/]+$/,'').replace(/[\\/][^\\/]+$/,'');if(/^[a-z]:$/i.test(to))to+='\\'}
 await vpfGo(P,to);let i=P.items.findIndex(it=>vpfSame(it.path,from));if(i>=0){P.sel=new Set([P.items[i].path]);P.anchor=P.focusI=i;vpfSelPaint(P);vpfFocusItem(P,i)}}
function vpfWatch(){let D=window.vpDesktop;if(!D?.files||!vpfEl)return;let dirs=[];if(!vpfState.folded)for(const r of vpfShown()){let P=vpfPanes[r];if(!P)continue;dirs.push(P.dir);if(vpfView(P)==='list')for(const k of P.kids?.keys()||[])dirs.push(P.items.find(it=>vpfKey(it.path)===k)?.path||k)}
 D.files.watch(dirs.filter(Boolean).slice(0,64)).catch(()=>{})}
function vpfCrumbs(P){if(P.base===VPF_PC){let out=[['This PC',VPF_PC]];if(P.dir===VPF_PC)return out;let desk=vpfRoots.desktopDir,top,name,d;
  if(desk&&(vpfSame(P.dir,desk)||vpfKey(P.dir).startsWith(vpfKey(desk)+'\\'))){top=desk;name='Desktop'}
  else if((d=vpfDriveOf(P.dir))){top=d.path;name=d.name}else{let m=/^[a-z]:[\\/]?/i.exec(P.dir);top=m?m[0].slice(0,2)+'\\':P.dir;name=top.slice(0,2)}
  out.push([name,top]);let acc=top.replace(/[\\/]+$/,'');for(const r of P.dir.slice(top.length).split(/[\\/]/).filter(Boolean)){acc+='\\'+r;out.push([r,acc])}return out}
 let rel=P.dir.slice(P.base.length).split(/[\\/]/).filter(Boolean),out=[[P.root==='desktop'?'Desktop':vpfProjName(),P.base]],acc=P.base;
 for(const r of rel){acc+='\\'+r;out.push([r,acc])}return out}
function vpfPaint(P){vpfPaint0(P);if(P&&P.el)vpfThumbs(P)}
function vpfPaint0(P){if(!P||!P.el)return;let list=P.el.querySelector('.vpf-list');vpfPeekHide();
 P.el.querySelector('.vpf-crumbs').innerHTML=vpfCrumbs(P).map(([n,p],i,a)=>'<button type="button" data-go="'+vpfEsc(p)+'"'+(i===a.length-1?' class="on"':'')+'>'+vpfEsc(n)+'</button>').join('<i>›</i>');
 let cr=P.el.querySelector('.vpf-crumbs');cr.classList.toggle('over',cr.scrollWidth>cr.clientWidth+1);cr.scrollLeft=cr.scrollWidth; // a long path shows its end
 P.el.querySelector('.vpf-up').disabled=vpfSame(P.dir,P.base);P.el.querySelector('.vpf-new').disabled=P.dir===VPF_PC;
 /* the list's view classes first, so they match the view even when the folder is empty */
 let lv=vpfView(P)==='list';list.classList.toggle('rows',lv);for(const z of ['s','m','l'])list.classList.toggle('z-'+z,!lv&&vpfZoom(P)===z);P.el.querySelectorAll('.vpf-views [data-view]').forEach(b=>{let on=(b.dataset.view==='list')===lv;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
 if(!P.items.length){list.innerHTML='<div class="vpf-empty">'+(P.root==='project'&&vpfSame(P.dir,P.base)?'This playlist\u2019s own folder: drag files here, or right-click for a new folder. Every project has its own.':P.dir===VPF_PC?'No drives found.':'This folder is empty.')+'</div>';return}
 list.setAttribute('role',lv?'tree':'listbox');
 if(lv){let o=vpfState.sort[P.root]||{},sk=o.k||'name',sd=o.d===-1?-1:1;
  list.innerHTML='<div class="vpf-hdr" role="presentation">'+[['name','Name'],['type','Type'],['size','Size'],['mtime','Modified']].map(([k,t])=>'<button type="button" class="vpf-c-'+k+(k===sk?' on':'')+'" data-sort="'+k+'" tabindex="-1">'+t+(k===sk?'<i>'+(sd>0?'▲':'▼')+'</i>':'')+'</button>').join('')+'</div>'+
   P.items.map((it,i)=>{let k=vpfKind(it),open=it.dir&&P.open.has(vpfKey(it.path))&&P.kids.has(vpfKey(it.path)),ic=vpfIcon(it,k);
    /* only the icon and name drag the row: the rest of it starts a selection box, as in Explorer's details view */
    return '<div class="vpf-item vpf-row k-'+k+(it.drive?' is-drive t-'+it.drive:'')+(it.desk?' is-desk':'')+(P.sel.has(it.path)?' sel':'')+(vpfClip&&vpfClip.cut&&vpfClip.paths.includes(it.path)?' cut':'')+'" data-i="'+i+'" draggable="false" role="treeitem" aria-level="'+(it.depth+1)+'"'+(it.dir?' aria-expanded="'+open+'"':'')+' aria-selected="'+P.sel.has(it.path)+'" style="--d:'+it.depth+'" title="'+vpfEsc(it.drive?vpfDriveTip(it):it.name)+'">'+
     '<span class="vpf-c-name"><span class="vpf-tw'+(open?' open':'')+'">'+(it.dir?'<svg viewBox="0 0 10 10"><path d="M3.2 1.8 7 5 3.2 8.2z"/></svg>':'')+'</span><span class="vpf-grab" draggable="'+!vpfSpecial(it)+'"><span class="vpf-ic">'+ic+'</span><span class="vpf-name">'+vpfEsc(it.name)+'</span></span></span>'+
     '<span class="vpf-c-type">'+vpfType(it)+'</span><span class="vpf-c-size">'+(it.drive&&it.size?vpfSize(it.size):it.dir?'':vpfSize(it.size))+'</span><span class="vpf-c-mtime">'+(it.drive?(it.size?vpfSize(it.free)+' free':''):vpfEsc(vpfDate.format(new Date(it.mtime))))+'</span></div>'}).join('');return}
 list.innerHTML=P.items.map((it,i)=>{let k=vpfKind(it),ic=vpfIcon(it,k),u=vpfUse(it);
  let tip=it.drive?vpfDriveTip(it):it.name+(it.dir?'':'\n'+vpfSize(it.size))+'\n'+new Date(it.mtime).toLocaleString();
  return '<div class="vpf-item k-'+k+(it.drive?' is-drive t-'+it.drive:'')+(it.desk?' is-desk':'')+(P.sel.has(it.path)?' sel':'')+(vpfClip&&vpfClip.cut&&vpfClip.paths.includes(it.path)?' cut':'')+'" data-i="'+i+'" draggable="'+!vpfSpecial(it)+'" role="option" aria-selected="'+P.sel.has(it.path)+'" title="'+vpfEsc(tip)+'"><span class="vpf-ic">'+ic+'</span>'+(it.drive&&it.size?'<span class="vpf-use'+(u>=90?' full':'')+'"><i style="width:'+u+'%"></i></span>':'')+'<span class="vpf-name">'+vpfEsc(it.name)+'</span></div>'}).join('')}
function vpfSelPaint(P){P.el.querySelectorAll('.vpf-item').forEach(el=>{let it=P.items[+el.dataset.i],on=!!it&&P.sel.has(it.path);el.classList.toggle('sel',on);el.setAttribute('aria-selected',String(on))})}
function vpfSelected(P){return P.items.filter(it=>P.sel.has(it.path))}
function vpfFocusItem(P,i){let el=P.el.querySelector('.vpf-item[data-i="'+i+'"]');if(el)el.scrollIntoView({block:'nearest'})}
/* the selection box (2.0): drawn once the mouse has moved 5 px; the items it touches are selected (Ctrl: the ones it
   touches change, Shift: added to the selection there was). Near the list's top or bottom edge it scrolls. */
function vpfBox(P,e,before){let list=P.el.querySelector('.vpf-list'),r0=list.getBoundingClientRect(),x0=e.clientX-r0.left+list.scrollLeft,y0=e.clientY-r0.top+list.scrollTop,
  mode=e.ctrlKey||e.metaKey?'x':e.shiftKey?'+':'',cx=e.clientX,cy=e.clientY,box=null,raf=0;
 const hit=()=>{let r=list.getBoundingClientRect(),x1=Math.max(0,Math.min(list.scrollWidth,cx-r.left+list.scrollLeft)),y1=Math.max(0,Math.min(list.scrollHeight,cy-r.top+list.scrollTop)),
   L=Math.min(x0,x1),T=Math.min(y0,y1),W=Math.abs(x1-x0),H=Math.abs(y1-y0);if(!box.isConnected)list.append(box);
  Object.assign(box.style,{left:L+'px',top:T+'px',width:W+'px',height:H+'px'});
  let s=new Set(mode?before:[]),first=-1;
  for(const el of list.querySelectorAll('.vpf-item')){let t=el.offsetTop,l=el.offsetLeft;if(l>=L+W||l+el.offsetWidth<=L||t>=T+H||t+el.offsetHeight<=T)continue;
   let i=+el.dataset.i,it=P.items[i];if(!it)continue;if(first<0)first=i;if(mode==='x'&&before.has(it.path))s.delete(it.path);else s.add(it.path)}
  P.sel=s;if(first>=0){P.anchor=first;P.focusI=first}vpfSelPaint(P)};
 const edge=()=>{raf=0;if(!box)return;let r=list.getBoundingClientRect(),dy=cy<r.top+18?-Math.min(30,(r.top+18-cy)/2+3):cy>r.bottom-18?Math.min(30,(cy-r.bottom+18)/2+3):0;
  if(dy){let s=list.scrollTop;list.scrollTop+=dy;if(list.scrollTop!==s)hit();raf=requestAnimationFrame(edge)}};
 const mv=ev=>{cx=ev.clientX;cy=ev.clientY;if(!box){if(Math.abs(cx-e.clientX)<5&&Math.abs(cy-e.clientY)<5)return;box=document.createElement('div');box.className='vpf-box';list.append(box);P.boxed=true}
  hit();if(!raf)raf=requestAnimationFrame(edge)};
 const up=()=>{removeEventListener('mousemove',mv,true);removeEventListener('mouseup',up,true);removeEventListener('blur',up);cancelAnimationFrame(raf);raf=0;
  if(box){box.remove();box=null;setTimeout(()=>{P.boxed=false},0)}};
 addEventListener('mousemove',mv,true);addEventListener('mouseup',up,true);addEventListener('blur',up)}

/* ---------- actions ---------- */
async function vpfOpen(P,it){if(!it)return;if(it.dir)return vpfGo(P,it.path);
 if(VPF_APP.test(it.name))return vpfImport([it]);
 try{await window.vpDesktop.files.open(it.path)}catch(e){msg('Could not open '+it.name+'.')}}
/* into the app: videos -> VJ loops (LAYERS: the selected layer), .txt -> lyrics, song / lyrics / library files load */
/* 2.0.16: the selected videos as overlays of the user's own (myfx.js) */
async function vpfToMyEffects(items){let fs=[];for(const it of items)if(!it.dir&&/\.(mp4|mov|vpc)$/i.test(it.name))try{fs.push(new File([await window.vpDesktop.readFile(it.path)],it.name,{type:'application/octet-stream'}))}catch(e){}
 if(fs.length)await window.vpMyEffects.add(fs);else msg('Could not read that video.')}
async function vpfImport(items){let D=window.vpDesktop,paths=[];items=items.filter(it=>!vpfSpecial(it)); /* never a whole drive */for(const it of items){if(it.dir){try{(await D.files.walk(it.path)).forEach(p=>paths.push(p))}catch(e){}}else paths.push(it.path)}
 paths=paths.filter(p=>VPF_APP.test(p)).slice(0,60);if(!paths.length){msg('Nothing here that vPresenter can open.');return}
 let files=[];for(const p of paths){try{let u=await D.readFile(p);files.push(new File([u],p.split(/[\\/]/).pop(),{type:/\.txt$/i.test(p)?'text/plain':'application/octet-stream'}))}catch(e){}}
 await vp20Import(files,null,true)}
async function vpfNewFolder(P){if(P.dir===VPF_PC)return;try{let name=await window.vpDesktop.files.mkdir(P.dir);vpfRecord({kind:'mkdir',path:vpfJoin(P.dir,name)});await vpfList(P);let i=P.items.findIndex(it=>it.depth===0&&it.name===name);if(i>=0){P.sel=new Set([P.items[i].path]);P.anchor=i;vpfSelPaint(P);vpfRename(P,i,true)}}catch(e){msg(vpfErr(e)||'Could not make a folder here.')}}
/* fresh: the name a new folder is given right away belongs to its New folder step (one Undo removes it) */
function vpfRename(P,i,fresh){let it=P.items[i],el=P.el.querySelector('.vpf-item[data-i="'+i+'"]');if(!it||!el||el.querySelector('.vpf-rename')||vpfSpecial(it))return;
 let nm=el.querySelector('.vpf-name'),inp=document.createElement('textarea');inp.className='vpf-rename';inp.value=it.name;inp.rows=vpfView(P)==='list'?1:2;inp.spellcheck=false;nm.replaceWith(inp);el.draggable=false;el.querySelectorAll('[draggable]').forEach(x=>x.draggable=false);
 let dot=it.dir?-1:it.name.lastIndexOf('.');inp.focus();inp.setSelectionRange(0,dot>0?dot:it.name.length);
 let done=false;const finish=inp.__vpfFinish=async ok=>{if(done)return;done=true;let v=inp.value.replace(/[\r\n]+/g,' ').trim();
  if(ok&&v&&v!==it.name){try{let to=await window.vpDesktop.files.rename(it.path,v),last=VPF_H.done.at(-1);
    if(fresh&&last&&last.kind==='mkdir'&&vpfSame(last.path,it.path)){last.path=to;vpfHistPaint()}else vpfRecord({kind:'pairs',label:'rename',pairs:[{from:it.path,to}]});
    P.sel=new Set([to]);await vpfList(P,true)}catch(e){msg(vpfErr(e)||'Could not rename.');vpfPaint(P)}}
  else vpfPaint(P);P.el.querySelector('.vpf-list').focus()};
 inp.addEventListener('blur',()=>finish(true));inp.addEventListener('mousedown',e=>e.stopPropagation());inp.addEventListener('dblclick',e=>e.stopPropagation())}
async function vpfDelete(P){let list=vpfSelected(P).filter(it=>!vpfSpecial(it));if(!list.length)return;
 /* a removable drive (SD card, USB stick) has no Recycle Bin */
 let rd=vpfDriveOf(list[0].path),gone=!!rd&&rd.drive==='removable';
 if(!await vpConfirm(list.length===1?'Delete “'+list[0].name+'”?':'Delete '+list.length+' items?',gone?rd.name+' has no Recycle Bin: '+(list.length===1?'it is':'they are')+' deleted for good.':(list.length===1?'It goes':'They go')+' to the Recycle Bin.','DELETE'))return;
 try{let r=await window.vpDesktop.files.remove(list.map(it=>it.path)),n=r.n,back=r.items.filter(x=>x.token);if(back.length)vpfRecord({kind:'delete',items:back});
  msg(n<list.length?(n?n+' of '+list.length+' deleted. ':'')+(r.failed?.[0]?.why||'vPresenter does not delete Windows or program folders, or your main folders.'):back.length?(n===1?'Moved to the Recycle Bin.':n+' items moved to the Recycle Bin.')+' Ctrl+Z puts '+(n===1?'it':'them')+' back.':n===1?'Deleted.':n+' items deleted.')}catch(e){msg('Could not delete: '+vpfErr(e))}
 P.sel=new Set();await vpfList(P);vpfRelistOthers(P)}
async function vpfPaste(P,dest){if(!vpfClip||!vpfClip.paths.length||(dest||P.dir)===VPF_PC)return;await vpfCopy(vpfClip.paths,dest||P.dir,vpfClip.cut);if(vpfClip&&vpfClip.cut)vpfClip=null}
async function vpfCopy(paths,dest,move){try{let done=await window.vpDesktop.files.copy(paths,dest,move);if(done.length){msg((move?'Moved ':'Copied ')+done.length+' item'+(done.length===1?'':'s')+'.');
   vpfRecord({kind:'pairs',label:move?'move':'copy',pairs:done.map(d=>({from:d.from,to:d.to,c:!d.moved}))})}
  for(const r of vpfShown()){let Q=vpfPanes[r];if(Q)await vpfList(Q,true)}
  let Q=vpfShown().map(r=>vpfPanes[r]).find(Q=>Q&&vpfSame(Q.dir,dest));if(Q&&done.length){Q.sel=new Set(done.map(d=>d.to));vpfSelPaint(Q)}}
 catch(e){msg('Could not '+(move?'move':'copy')+': '+vpfErr(e))}}

/* ---------- undo / redo (2.0): one timeline for both sides, as Explorer keeps one. Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z)
   while the file manager has the focus, the arrows in its bar, or the right-click menu on empty space. New folder (with
   the name it is given right away), rename, move, copy and delete (back from the Recycle Bin) can be undone; an item
   deleted for good (an SD card or USB stick has no Recycle Bin) cannot. Every step checks the files as they are now:
   what cannot be done (an item with that name is there now, say) is left as it is and said why. ---------- */
const VPF_H={done:[],undone:[]};let vpfBusy=false;
const vpfJoin=(d,n)=>String(d).replace(/[\\/]+$/,'')+'\\'+n;
const vpfBase=p=>String(p).replace(/[\\/]+$/,'').split(/[\\/]/).pop();
const vpfParent=p=>{let d=String(p).replace(/[\\/]+$/,'').replace(/[\\/][^\\/]+$/,'');return/^[a-z]:$/i.test(d)?d+'\\':d};
const vpfErr=e=>String(e&&e.message||e||'').replace(/^Error invoking remote method '[^']+': (Error: )?/,'');
function vpfRecord(e){VPF_H.done.push(e);if(VPF_H.done.length>100)VPF_H.done.shift();VPF_H.undone=[];vpfHistPaint()}
function vpfHistText(e){if(!e)return'';const n=(x,f)=>x.length===1?'“'+vpfBase(f(x[0]))+'”':x.length+' items';
 return e.kind==='mkdir'?'New folder “'+vpfBase(e.path)+'”':e.kind==='delete'?'Delete '+n(e.items,x=>x.path):e.label==='rename'?'Rename “'+vpfBase(e.pairs[0].from)+'” to “'+vpfBase(e.pairs[0].to)+'”':(e.label==='move'?'Move ':'Copy ')+n(e.pairs,x=>x.to)}
function vpfHistPaint(){if(!vpfEl)return;let u=VPF_H.done.at(-1),r=VPF_H.undone.at(-1),bu=vpfEl.querySelector('.vpf-undo'),br=vpfEl.querySelector('.vpf-redo');
 if(bu){bu.disabled=!u||vpfBusy;bu.title=u?'Undo '+vpfHistText(u)+' (Ctrl+Z)':'Nothing to undo';bu.setAttribute('aria-label',bu.title)}
 if(br){br.disabled=!r||vpfBusy;br.title=r?'Redo '+vpfHistText(r)+' (Ctrl+Y)':'Nothing to redo';br.setAttribute('aria-label',br.title)}}
/* one step back (redo: forward). What was done moves to the other list; what could not be done is dropped from it (all
   of it failing leaves the step where it was, to try again) */
async function vpfHist(redo){if(vpfBusy)return;let from=redo?VPF_H.undone:VPF_H.done,to=redo?VPF_H.done:VPF_H.undone,e=from.at(-1);
 if(!e){msg(redo?'Nothing to redo.':'Nothing to undo.');return}
 let D=window.vpDesktop.files,why=[],sel=[],keep=null;vpfBusy=true;vpfHistPaint();
 try{
  if(e.kind==='mkdir'){
   if(redo){await D.mkdir(vpfParent(e.path),vpfBase(e.path));sel=[e.path]}else await D.rmdir(e.path);keep=e}
  else if(e.kind==='delete'){
   if(!redo){let r=await D.restore(e.items.map(x=>x.token)),back=new Set(r.back.map(vpfKey));r.failed.forEach(f=>why.push(f.why));sel=r.back;let ok=e.items.filter(x=>back.has(vpfKey(x.path)));keep=ok.length?{...e,items:ok}:null}
   else{let r=await D.remove(e.items.map(x=>x.path)),ok=r.items.filter(x=>x.token);(r.failed||[]).forEach(f=>why.push(f.why));if(r.items.some(x=>!x.token))why.push('Some items were deleted for good and cannot be put back.');keep=ok.length?{...e,items:ok}:null}}
  else{ /* rename / move / copy: each item back to where it was (a copy: the copy goes where Delete sends it), or again */
   let mv=e.pairs.filter(p=>!p.c),cp=e.pairs.filter(p=>p.c),ok=[];
   if(mv.length){let r=await D.moveTo(mv.map(p=>redo?{from:p.from,to:p.to}:{from:p.to,to:p.from}));r.failed.forEach(f=>why.push(f.why));
    for(const d of r.done){let p=mv.find(p=>vpfSame(redo?p.from:p.to,d.from));if(p)ok.push(p);sel.push(d.to)}}
   if(cp.length){if(redo){let r=await D.moveTo(cp.map(p=>({from:p.from,to:p.to})),true);r.failed.forEach(f=>why.push(f.why));for(const d of r.done){let p=cp.find(p=>vpfSame(p.to,d.to));if(p)ok.push(p);sel.push(d.to)}}
    else{let rd=cp.map(p=>vpfDriveOf(p.to)).find(d=>d&&d.drive==='removable');
     if(rd&&!await vpConfirm('Undo the copy?',rd.name+' has no Recycle Bin: the '+(cp.length===1?'copy is':'copies are')+' deleted for good.','DELETE'))why.push('The copies were kept.');
     else{let r=await D.remove(cp.map(p=>p.to)),gone=new Set(r.items.map(x=>vpfKey(x.path)));(r.failed||[]).forEach(f=>why.push(f.why));cp.forEach(p=>{if(gone.has(vpfKey(p.to)))ok.push(p)})}}}
   keep=ok.length?{...e,pairs:e.pairs.filter(p=>ok.includes(p))}:null}
 }catch(x){why.push(vpfErr(x)||'That did not work.')}
 if(keep){from.pop();to.push(keep)}vpfBusy=false;vpfHistPaint();
 for(const r of vpfShown()){let Q=vpfPanes[r];if(Q)await vpfList(Q,true)}
 if(sel.length){let s=new Set(sel.map(vpfKey));for(const r of vpfShown()){let Q=vpfPanes[r];if(!Q)continue;let hit=Q.items.filter(it=>s.has(vpfKey(it.path)));if(hit.length){Q.sel=new Set(hit.map(it=>it.path));vpfSelPaint(Q)}}}
 msg(keep?(redo?'Redo: ':'Undo: ')+vpfHistText(keep)+(why.length?'. '+why[0]:''):(why[0]||'Nothing changed.'))}
function vpfRelistOthers(P){for(const r of vpfShown()){let Q=vpfPanes[r];if(Q&&Q!==P&&vpfSame(Q.dir,P.dir))vpfList(Q,true)}}

/* ---------- right-click menu ---------- */
function vpfMenuClose(){if(vpfMenuEl){vpfMenuEl.remove();vpfMenuEl=null}}
function vpfMenu(P,x,y,it){vpfMenuClose();let sel=vpfSelected(P),items=[];
 /* LIST: a folder opens in place (Expand / Collapse), never on its own */
 let inPlace=it&&it.dir&&vpfView(P)==='list',ex=inPlace&&P.open.has(vpfKey(it.path))&&P.kids.has(vpfKey(it.path)),open=inPlace?[ex?'Collapse':'Expand',()=>vpfToggle(P,P.items.indexOf(it))]:['Open',()=>vpfOpen(P,it)];
 let hist=[...(VPF_H.done.length?[['Undo '+vpfHistText(VPF_H.done.at(-1)),()=>vpfHist(false),'Ctrl+Z']]:[]),...(VPF_H.undone.length?[['Redo '+vpfHistText(VPF_H.undone.at(-1)),()=>vpfHist(true),'Ctrl+Y']]:[])];if(hist.length)hist.push('-');
 if(it&&vpfSpecial(it)){items.push(open);if(vpfClip)items.push(['Paste into '+(it.desk?'Desktop':'drive'),()=>vpfPaste(P,it.path)]);items.push('-',['Show in Explorer',()=>window.vpDesktop.files.reveal(it.path)])}
 else if(!it&&P.dir===VPF_PC)items.push(...hist,['Refresh',()=>vpfList(P,true),'F5'],'-',...vpfViewItems(P));
 else if(it){let app=sel.some(s=>s.dir||VPF_APP.test(s.name));
  items.push(open);if(app)items.push(['Add to vPresenter',()=>vpfImport(sel)]);if(window.vpMyEffects&&sel.some(s=>!s.dir&&/\.(mp4|mov|vpc)$/i.test(s.name)))items.push(['Add to My effects',()=>vpfToMyEffects(sel)]);
  if(P.root==='desktop')items.push(['Copy to '+vpfProjName(),()=>vpfCopy(sel.map(s=>s.path),vpfPanes.project?.base,false)]);
  items.push('-',['Cut',()=>{vpfClip={paths:sel.map(s=>s.path),cut:true};vpfPaint(P)},'Ctrl+X'],['Copy',()=>{vpfClip={paths:sel.map(s=>s.path),cut:false}},'Ctrl+C']);
  if(it.dir&&vpfClip)items.push(['Paste into folder',()=>vpfPaste(P,it.path)]);
  items.push('-');if(sel.length===1)items.push(['Rename',()=>vpfRename(P,P.items.indexOf(it)),'F2']);items.push(['Delete',()=>vpfDelete(P),'Del'],'-',['Show in Explorer',()=>window.vpDesktop.files.reveal(it.path)])}
 else items.push(...hist,['New folder',()=>vpfNewFolder(P),'Ctrl+Shift+N'],...(vpfClip?[['Paste',()=>vpfPaste(P),'Ctrl+V']]:[]),'-',['Refresh',()=>vpfList(P,true),'F5'],['Show in Explorer',()=>window.vpDesktop.files.reveal(P.dir)],'-',...vpfViewItems(P));
 vpfMenuShow(items,x,y)}
function vpfMenuShow(items,x,y){vpfMenuClose();let m=document.createElement('div');m.className='vpf-menu';m.setAttribute('role','menu');
 m.innerHTML=items.map((x,i)=>x==='-'?'<div class="vpf-sep"></div>':'<button type="button" role="menuitem" data-k="'+i+'"><span>'+vpfEsc(x[0])+'</span><i>'+vpfEsc(x[2]||'')+'</i></button>').join('');
 document.body.append(m);vpfMenuEl=m;let r=m.getBoundingClientRect();m.style.left=Math.max(4,Math.min(x,innerWidth-r.width-4))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-r.height-4))+'px';
 m.addEventListener('click',e=>{let b=e.target.closest('[data-k]');if(!b)return;vpfMenuClose();items[+b.dataset.k][1]()});
 m.querySelector('button')?.focus()}
document.addEventListener('mousedown',e=>{if(vpfMenuEl&&!e.target.closest('.vpf-menu'))vpfMenuClose()},true);
window.addEventListener('blur',vpfMenuClose);

/* ---------- keys (called first by the 1.4.1 key handler: the file manager's own keys win while it has focus) ---------- */
window.vpFilesKey=e=>{let a=document.activeElement;if(!vpfEl||!a||!vpfEl.contains(a)&&!(vpfMenuEl&&vpfMenuEl.contains(a)))return false;
 if(a.closest('.vpf-pane[data-root="visuals"]')){let r=window.visLibKey?window.visLibKey(e):false;if(r){e.stopImmediatePropagation();return true}return false}
 if(a.closest('.vpf-pane[data-root="effects"]')){let r=window.vfxLibKey?window.vfxLibKey(e):false;if(r){e.stopImmediatePropagation();return true}return false}
 if(vpfMenuEl&&vpfMenuEl.contains(a)){let bs=[...vpfMenuEl.querySelectorAll('button')],i=bs.indexOf(a);
  if(e.key==='Escape'){vpfMenuClose();vpfActivePane()?.el.querySelector('.vpf-list').focus()}else if(e.key==='ArrowDown')bs[(i+1)%bs.length].focus();else if(e.key==='ArrowUp')bs[(i-1+bs.length)%bs.length].focus();else if(e.key==='Enter'||e.key===' ')a.click();else return false;
  e.preventDefault();e.stopImmediatePropagation();return true}
 if(a.classList.contains('vpf-mid')){if(!vpfSplitKey(e))return false;e.preventDefault();e.stopImmediatePropagation();return true}
 if(a.classList.contains('vpf-rename')){if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();a.__vpfFinish&&a.__vpfFinish(e.key==='Enter')}e.stopImmediatePropagation();return true} // typing a name: nothing else sees the keys
 /* Undo / Redo of file actions, anywhere in the file manager (the song and layers keep theirs everywhere else) */
 let kz=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&!e.altKey&&(kz==='z'||kz==='y')){vpfHist(kz==='y'||e.shiftKey);e.preventDefault();e.stopImmediatePropagation();return true}
 if(!a.classList.contains('vpf-list'))return false;
 let P=vpfPanes[a.closest('.vpf-pane').dataset.root];if(!P)return false;
 let k=e.key,c=e.ctrlKey||e.metaKey,n=P.items.length,cur=P.anchor>=0?P.focusI??P.anchor:-1,sel=vpfSelected(P);
 const pick=(i,extend)=>{if(!n)return;i=Math.max(0,Math.min(n-1,i));if(extend&&P.anchor>=0){let a0=Math.min(P.anchor,i),a1=Math.max(P.anchor,i);P.sel=new Set(P.items.slice(a0,a1+1).map(it=>it.path))}else{P.sel=new Set([P.items[i].path]);P.anchor=i}P.focusI=i;vpfSelPaint(P);vpfFocusItem(P,i)};
 const cols=()=>{let els=[...P.el.querySelectorAll('.vpf-item')];if(!els.length)return 1;let t=els[0].offsetTop,c=0;for(const el of els){if(el.offsetTop!==t)break;c++}return Math.max(1,c)};
 let lv=vpfView(P)==='list',it0=cur>=0?P.items[cur]:null;
 if(lv&&(k==='ArrowRight'||k==='ArrowLeft')&&!e.altKey&&!e.shiftKey){if(!it0)pick(0,false);
  else if(k==='ArrowRight'){if(it0.dir){if(P.open.has(vpfKey(it0.path))&&P.kids.has(vpfKey(it0.path))){if(P.items[cur+1]&&P.items[cur+1].depth>it0.depth)pick(cur+1,false)}else vpfToggle(P,cur,true)}}
  else if(it0.dir&&P.open.has(vpfKey(it0.path))&&P.kids.has(vpfKey(it0.path)))vpfToggle(P,cur,false);
  else if(it0.depth>0){for(let j=cur-1;j>=0;j--)if(P.items[j].depth<it0.depth){pick(j,false);break}}}
 else if(k==='ArrowRight'&&!e.altKey)pick(cur+1,e.shiftKey);else if(k==='ArrowLeft'&&!e.altKey)pick(cur<0?0:cur-1,e.shiftKey);
 else if(k==='ArrowDown')pick(cur<0?0:cur+cols(),e.shiftKey);else if(k==='ArrowUp'&&e.altKey||k==='Backspace')vpfUp(P);else if(k==='ArrowUp')pick(cur<0?0:cur-cols(),e.shiftKey);
 else if(k==='Home')pick(0,e.shiftKey);else if(k==='End')pick(n-1,e.shiftKey);
 else if(k==='Enter'){if(sel.length===1){if(lv&&sel[0].dir)vpfToggle(P,P.items.indexOf(sel[0]));else vpfOpen(P,sel[0])}else if(sel.length)vpfImport(sel)}
 else if(k==='F2'){if(sel.length)vpfRename(P,P.items.indexOf(sel[0]))}
 else if(k==='Delete')vpfDelete(P);else if(k==='F5')vpfList(P,true);else if(k==='Escape'){if(P.sel.size){P.sel=new Set();vpfSelPaint(P)}else a.blur()}
 else if(c&&k.toLowerCase()==='a'){P.sel=new Set(P.items.map(it=>it.path));vpfSelPaint(P)}
 else if(c&&(k.toLowerCase()==='c'||k.toLowerCase()==='x')&&sel.some(vpfSpecial)){}
 else if(c&&k.toLowerCase()==='c'&&sel.length){vpfClip={paths:sel.map(s=>s.path),cut:false};msg(sel.length+' item'+(sel.length===1?'':'s')+' copied.')}
 else if(c&&k.toLowerCase()==='x'&&sel.length){vpfClip={paths:sel.map(s=>s.path),cut:true};vpfPaint(P)}
 else if(c&&k.toLowerCase()==='v')vpfPaste(P);
 else if(c&&e.shiftKey&&k.toLowerCase()==='n')vpfNewFolder(P);
 else if(!c&&!e.altKey&&!e.shiftKey&&k.length===1&&/\S/.test(k)){let s=k.toLowerCase(),start=cur+1,i=[...P.items.keys()].map(j=>(start+j)%n).find(j=>P.items[j].name.toLowerCase().startsWith(s));if(i!=null)pick(i,false)} // type to select
 else return false;
 e.preventDefault();e.stopImmediatePropagation();return true};

/* ---------- build ---------- */
function vpfPaneHtml(root){return '<div class="vpf-pane" data-root="'+root+'"><div class="vpf-bar"><span class="vpf-tag">'+(root==='desktop'?'DESKTOP':'PROJECT')+'</span>'+
 '<button type="button" class="vpf-up" title="Up (Backspace)" aria-label="Up one folder"><svg viewBox="0 0 16 16"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg></button><div class="vpf-crumbs"></div>'+
 '<div class="vpf-views" role="group" aria-label="View"><button type="button" data-view="list" title="List view" aria-label="List view" aria-pressed="false"><svg viewBox="0 0 16 16"><path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><path d="M2.5 4h.01M2.5 8h.01M2.5 12h.01" stroke-width="2.2"/></svg></button>'+
 '<button type="button" data-view="icons" title="Icon view (Ctrl + mouse wheel: icon size)" aria-label="Icon view" aria-pressed="false"><svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg></button></div>'+
 '<button type="button" class="vpf-new" title="New folder (Ctrl+Shift+N)" aria-label="New folder"><svg viewBox="0 0 16 16"><path d="M1.5 4.2c0-.5.4-.9.9-.9h3.3l1.3 1.4h6.6c.5 0 .9.4.9.9v6.2c0 .5-.4.9-.9.9H2.4a.9.9 0 0 1-.9-.9z"/><path d="M8 7v4M6 9h4"/></svg></button></div>'+
 '<div class="vpf-list" tabindex="0" role="listbox" aria-multiselectable="true" aria-label="'+(root==='desktop'?'Desktop':'Project')+' files"></div></div>'}
function vpfLayout(){if(!vpfEl)return;let app=document.querySelector('.app');if(!app)return;vpfState.folded=false;
 vpfEl.classList.toggle('both',!!vpfState.both);vpfEl.classList.toggle('folded',!!vpfState.folded);vpfEl.dataset.root=vpfState.root;
 vpfEl.querySelectorAll('.vpf-tabs [data-root]').forEach(b=>{let on=vpfState.both?b.dataset.root!=='effects'&&b.dataset.root!=='visuals':b.dataset.root===vpfState.root;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on))});
 vpfEl.querySelector('.vpf-both').classList.toggle('on',!!vpfState.both);vpfEl.querySelector('.vpf-both').setAttribute('aria-pressed',String(!!vpfState.both));
 vpfEl.querySelector('.vpf-fold').title=vpfState.folded?'Show the file manager':'Hide the file manager';
 let h=vpfState.folded?32:Math.max(90,Math.min(vpfState.h|0||Math.round(innerHeight*.5),Math.round(innerHeight*.7)));app.style.setProperty('--vpf-h',h+'px');
 /* LAYERS: its width at the bottom left, at most 30% of the window so the VJ layers stay the widest part */
 let lw=vpfState.folded?34:Math.round(Math.max(220,Math.min(vpfState.lw||innerWidth*.22,innerWidth*.3)));app.style.setProperty('--vpf-lw',lw+'px');
 let sp=vpfEl.parentNode?.querySelector('#vpFilesSplit');if(sp)sp.setAttribute('aria-orientation',vpfSide()?'vertical':'horizontal');vpfSplitApply();
 vpfEl.querySelector('.vpf-fold').title=vpfState.folded?'Show the file manager':'Hide the file manager'}
const vpfSide=()=>document.body.classList.contains('vp-layers-mode');
/* Desktop and Project side by side (2.0): the divider between them sets Desktop's share (vpfState.split, 0.1 to 0.9), so
   either side can have the room; double-click evens them out. In LAYERS the sides are stacked, so it moves up and down. */
const VPF_SPLIT=[.1,.9];
function vpfSplitNow(){let v=+vpfState.split;return Number.isFinite(v)?Math.max(VPF_SPLIT[0],Math.min(VPF_SPLIT[1],v)):.5}
function vpfSplitApply(){if(!vpfEl)return;let both=!!vpfState.both,v=vpfSplitNow(),d=vpfEl.querySelector('.vpf-pane[data-root=desktop]'),p=vpfEl.querySelector('.vpf-pane[data-root=project]'),m=vpfEl.querySelector('.vpf-mid');
 d.style.flex=both?v+' 1 0px':'';p.style.flex=both?(1-v)+' 1 0px':'';
 if(m){m.setAttribute('aria-orientation',vpfSide()?'horizontal':'vertical');m.setAttribute('aria-valuenow',String(Math.round(v*100)));m.setAttribute('aria-valuetext','Desktop '+Math.round(v*100)+'%, Project '+Math.round((1-v)*100)+'%')}}
function vpfSplitSet(v,keep){vpfState.split=Math.round(Math.max(VPF_SPLIT[0],Math.min(VPF_SPLIT[1],v))*1000)/1000;vpfSplitApply();if(!keep)vpfSave()}
function vpfSplitMenu(x,y){let v=vpfSplitNow(),on=t=>Math.abs(v-t)<.02?'\u2713':'';
 vpfMenuShow([['Mostly Desktop',()=>vpfSplitSet(.7),on(.7)],['Even',()=>vpfSplitSet(.5),on(.5)],['Mostly Project',()=>vpfSplitSet(.3),on(.3)]],x,y)}
function vpfSplitWire(m){
 m.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();m.setPointerCapture(e.pointerId);m.classList.add('drag');
  const mv=ev=>{let r=m.parentNode.getBoundingClientRect(),side=vpfSide(),len=side?r.height:r.width;if(len>20)vpfSplitSet(((side?ev.clientY-r.top:ev.clientX-r.left))/len,true)};
  const up=()=>{m.classList.remove('drag');m.removeEventListener('pointermove',mv);m.removeEventListener('pointerup',up);m.removeEventListener('pointercancel',up);vpfSave()};
  m.addEventListener('pointermove',mv);m.addEventListener('pointerup',up);m.addEventListener('pointercancel',up)});
 m.addEventListener('dblclick',()=>vpfSplitSet(.5));
 m.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();vpfSplitMenu(e.clientX,e.clientY)});
}
/* its keys, from vpFilesKey (first in the window's keydown capture, so the arrows never also move the lyric) */
function vpfSplitKey(e){let k=e.key,v=vpfSplitNow();if(e.ctrlKey||e.altKey||e.metaKey)return false;
 if(k==='ArrowLeft'||k==='ArrowUp')vpfSplitSet(v-.05);else if(k==='ArrowRight'||k==='ArrowDown')vpfSplitSet(v+.05);
 else if(k==='Home')vpfSplitSet(VPF_SPLIT[0]);else if(k==='End')vpfSplitSet(VPF_SPLIT[1]);else if(k==='Enter'||k===' ')vpfSplitSet(.5);else return false;
 return true}
function vpfOn(){return!!vpfEl}/* Pro 1.1: a panel like the others (dock.js) */
function vpfApplyOn(){document.documentElement.classList.toggle('vpf-on',vpfOn());vpfLayout()}
async function vpfStart(){const D=window.vpDesktop;if(!D?.files||typeof isOutputWindow!=='undefined'&&(isOutputWindow||isChromaWindow)||typeof isOverlayPage!=='undefined'&&isOverlayPage||!VP141.ui)return;
 let app=document.querySelector('.app');if(!app)return;
 try{vpfRoots=await D.files.roots()}catch(e){return}
 /* PROJECT starts in the open playlist's own folder */
 let pdir=vpfRoots.project;try{let m=vlibMeta(S.playlistId);if(m&&!m.auto&&D.files.project){let r=await D.files.project(vpfDirFor(m),'',true);if(m.dir!==r.name){m.dir=r.name;save()}pdir=r.path}}catch(e){console.error('vPresenter files:',e)}
 let sec=document.createElement('section');sec.id='vpFiles';sec.className='panel vpf';sec.setAttribute('aria-label','File manager');
 sec.innerHTML='<div class="vpf-head"><div class="vpf-tabs" role="tablist"><button type="button" role="tab" data-root="desktop"><i class="vpf-tic" aria-hidden="true"></i><span class="vpf-tlab">DESKTOP</span></button><button type="button" role="tab" data-root="project"><i class="vpf-tic" aria-hidden="true"></i><span class="vpf-tlab">PROJECT</span></button><button type="button" role="tab" data-root="visuals" title="Visuals: ready-made video effects"><i class="vpf-tic" aria-hidden="true"></i><span class="vpf-tlab">VISUALS</span></button><button type="button" role="tab" data-root="effects" title="Effects for the clips in VJ LAYERS: drag one onto a clip"><i class="vpf-tic" aria-hidden="true"></i><span class="vpf-tlab">EFFECTS</span></button></div>'+
  '<button type="button" class="vpf-undo" disabled title="Nothing to undo" aria-label="Undo"><svg viewBox="0 0 16 16"><path d="M5.5 3.5 2.5 6.5l3 3"/><path d="M2.5 6.5h7a4 4 0 0 1 0 8H7"/></svg></button>'+
  '<button type="button" class="vpf-redo" disabled title="Nothing to redo" aria-label="Redo"><svg viewBox="0 0 16 16"><path d="M10.5 3.5l3 3-3 3"/><path d="M13.5 6.5h-7a4 4 0 0 0 0 8H9"/></svg></button>'+
  '<button type="button" class="vpf-both" title="Show Desktop and Project side by side" aria-label="Show both"><svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.2"/><path d="M8 2.5v11"/></svg></button>'+
  '<button type="button" class="vpf-fold" aria-label="Hide or show the file manager"><svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></svg></button></div>'+
  '<div class="vpf-panes">'+vpfPaneHtml('desktop')+'<div class="vpf-mid" role="separator" tabindex="0" aria-label="Share between Desktop and Project" aria-valuemin="10" aria-valuemax="90" title="Drag to give Desktop or Project more room \u00b7 double-click: even \u00b7 right-click: presets"></div>'+vpfPaneHtml('project')+'<div class="vpf-pane" data-root="visuals"></div><div class="vpf-pane" data-root="effects"></div></div>';
 let split=document.createElement('div');split.id='vpFilesSplit';split.className='vpf-split';split.setAttribute('role','separator');split.setAttribute('aria-label','Resize the file manager');
 app.append(split,sec);vpfEl=sec;vpfSplitWire(sec.querySelector('.vpf-mid'));
 /* 2.0.1: the EFFECTS tab (its list is the effects code's: vfxLibPane) */
 try{window.vfxLibPane?.(sec.querySelector('.vpf-pane[data-root="effects"]'))}catch(e){console.error('vPresenter effects:',e)}
 /* 2.0.11: the VISUALS tab (visuals.js) */
 try{window.vpVisPane?.(sec.querySelector('.vpf-pane[data-root="visuals"]'))}catch(e){console.error('vPresenter visuals:',e)}
 for(const root of ['desktop','project']){let base=root==='project'?pdir:vpfRoots[root],saved=vpfState.dir[root];
  let P={root,base,dir:saved&&String(saved).toLowerCase().startsWith(String(base).toLowerCase())?saved:base,items:[],top:[],kids:new Map(),open:new Set((vpfState.open[root]||[]).map(vpfKey)),sel:new Set(),anchor:-1,el:sec.querySelector('.vpf-pane[data-root="'+root+'"]')};vpfPanes[root]=P;vpfWire(P)}
 sec.querySelector('.vpf-tabs').addEventListener('click',e=>{let b=e.target.closest('[data-root]');if(!b)return;if(vpfState.both){vpfState.both=false}vpfState.root=b.dataset.root;vpfState.folded=false;vpfSave();vpfLayout();vpfWatch();if(vpfPanes[vpfState.root])vpfList(vpfPanes[vpfState.root],true)});
 sec.querySelector('.vpf-both').onclick=()=>{vpfState.both=!vpfState.both;vpfState.folded=false;vpfSave();vpfLayout();vpfWatch();vpfShown().forEach(r=>vpfList(vpfPanes[r],true))};
 sec.querySelector('.vpf-fold').onclick=()=>{vpfState.folded=!vpfState.folded;vpfSave();vpfLayout();vpfWatch()};
 sec.querySelector('.vpf-undo').onclick=()=>vpfHist(false);sec.querySelector('.vpf-redo').onclick=()=>vpfHist(true);
 sec.querySelector('.vpf-head').addEventListener('dblclick',e=>{if(e.target.closest('button'))return;vpfState.folded=!vpfState.folded;vpfSave();vpfLayout();vpfWatch()});
 split.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();split.setPointerCapture(e.pointerId);let side=vpfSide(),x0=e.clientX,y0=e.clientY,r0=vpfEl.getBoundingClientRect(),h0=vpfState.folded?32:r0.height,w0=vpfState.folded?34:r0.width;split.classList.add('drag');
  const mv=ev=>{if(side){let w=Math.round(w0+(ev.clientX-x0));vpfState.folded=w<120;if(!vpfState.folded)vpfState.lw=w}else{let h=Math.round(h0-(ev.clientY-y0));vpfState.folded=h<60;if(!vpfState.folded)vpfState.h=h}vpfLayout()};
  const up=()=>{split.classList.remove('drag');split.removeEventListener('pointermove',mv);split.removeEventListener('pointerup',up);split.removeEventListener('pointercancel',up);vpfSave();vpfWatch()};
  split.addEventListener('pointermove',mv);split.addEventListener('pointerup',up);split.addEventListener('pointercancel',up)});
 split.addEventListener('dblclick',()=>{vpfState.folded=!vpfState.folded;vpfSave();vpfLayout();vpfWatch()});
 D.files.onChanged(dir=>{for(const r of vpfShown()){let P=vpfPanes[r];if(P&&(vpfSame(P.dir,dir)||P.kids?.has(vpfKey(dir)))&&!P.el.querySelector('.vpf-rename'))vpfList(P,true)}});
 new MutationObserver(()=>vpfLayout()).observe(document.body,{attributes:true,attributeFilter:['class']});
 matchMedia('(min-width:1101px)').addEventListener('change',vpfApplyOn);addEventListener('resize',()=>vpfLayout());
 new MutationObserver(()=>vpfLayout()).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
 /* roots().project is the open playlist's folder (what the PROJECT side shows); projects the folder that holds them all */
 window.vpFiles={split:v=>(v===undefined?vpfSplitNow():(vpfSplitSet(+v),vpfSplitNow())),walk:dir=>D.files.walk(dir),list:dir=>D.files.list(dir),roots:()=>({...vpfRoots,project:vpfPanes.project?.base||vpfRoots.project,projects:vpfRoots.project}),state:()=>({...vpfState}),pane:r=>vpfPanes[r],go:(r,dir)=>vpfGo(vpfPanes[r],dir),drives:()=>vpfDrives.map(d=>({...d}))};
 if(vpfRoots.drives)sec.querySelector('.vpf-tabs [data-root=desktop]').title='Your Desktop and every drive (C:, D:, SSDs, HDDs, SD cards)';
 vpfLabel();vpfApplyOn();for(const r of ['desktop','project'])await vpfList(vpfPanes[r]);vpfWatch()}
function vpfWire(P){let list=P.el.querySelector('.vpf-list');
 P.el.querySelector('.vpf-up').onclick=()=>vpfUp(P);P.el.querySelector('.vpf-new').onclick=()=>vpfNewFolder(P);
 /* List / Icons (2.0: two buttons; Icons comes back at the last icon size, in the folder last worked in) */
 P.el.querySelector('.vpf-views').onclick=e=>{let b=e.target.closest('[data-view]');if(b)vpfSetZoom(P,b.dataset.view==='list'?'list':vpfZoom(P))};
 list.addEventListener('click',e=>{let h=e.target.closest('.vpf-hdr [data-sort]');if(!h)return;let o=vpfState.sort[P.root]||{k:'name',d:1};vpfState.sort[P.root]=o.k===h.dataset.sort?{k:o.k,d:-(o.d||1)}:{k:h.dataset.sort,d:1};vpfSave();vpfFlatten(P);vpfPaint(P)});
 P.el.querySelector('.vpf-crumbs').addEventListener('click',e=>{let b=e.target.closest('[data-go]');if(b)vpfGo(P,b.dataset.go)});
 list.addEventListener('mousedown',e=>{if(e.button!==0&&e.button!==2)return;let el=e.target.closest('.vpf-item');list.focus({preventScroll:true});
  if(e.target.closest('.vpf-hdr'))return;if(el&&e.button===0&&e.target.closest('.vpf-tw')){e.preventDefault();vpfToggle(P,+el.dataset.i);return}
  let before=new Set(P.sel);
  /* 2.0.1: with several rows selected, a selected row drags from anywhere on it (icon, name, size, date, type), so the
     selection is dragged without hitting the icon (the box would start a new one); a single selection keeps the box */
  let selRow=e.button===0&&el&&vpfView(P)==='list'&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey&&P.sel.size>1&&P.sel.has(P.items[+el.dataset.i]?.path)&&!vpfSpecial(P.items[+el.dataset.i])&&!el.querySelector('.vpf-rename');
  if(selRow){el.draggable=true;let off=()=>{el.draggable=false;removeEventListener('mouseup',off,true);removeEventListener('dragend',off,true)};addEventListener('mouseup',off,true);addEventListener('dragend',off,true)}
  /* a selection box starts from empty space, or in LIST from a row outside its icon and name (those drag the row) */
  if(e.button===0&&!selRow&&(!el||vpfView(P)==='list'&&!e.target.closest('.vpf-grab'))){e.preventDefault();vpfBox(P,e,before)}
  if(!el){if(e.button===0&&!e.ctrlKey&&!e.shiftKey){P.sel=new Set();vpfSelPaint(P)}return}
  let i=+el.dataset.i,it=P.items[i];if(e.button===2){if(!P.sel.has(it.path)){P.sel=new Set([it.path]);P.anchor=i;vpfSelPaint(P)}return}
  if(e.shiftKey&&P.anchor>=0){let a=Math.min(P.anchor,i),b=Math.max(P.anchor,i);P.sel=new Set(P.items.slice(a,b+1).map(x=>x.path))}
  else if(e.ctrlKey||e.metaKey){P.sel.has(it.path)?P.sel.delete(it.path):P.sel.add(it.path);P.anchor=i}
  else if(!P.sel.has(it.path)){P.sel=new Set([it.path]);P.anchor=i}
  P.focusI=i;vpfSelPaint(P)});
 list.addEventListener('click',e=>{if(P.boxed)return;let el=e.target.closest('.vpf-item');if(!el||e.ctrlKey||e.shiftKey||e.metaKey)return;let i=+el.dataset.i;if(P.sel.size>1){P.sel=new Set([P.items[i].path]);P.anchor=i;vpfSelPaint(P)}});
 list.addEventListener('dblclick',e=>{let el=e.target.closest('.vpf-item');if(!el||e.target.closest('.vpf-tw'))return;let i=+el.dataset.i,it=P.items[i];if(!it)return;
  if(vpfView(P)==='list'&&it.dir){vpfToggle(P,i);return} /* LIST: a folder (or drive) opens in place, under its folder, beside the others */
  if(e.target.closest('.vpf-name'))vpfRename(P,i);else vpfOpen(P,it)});
 /* Ctrl + mouse wheel: List, Small, Medium, Large icons (one step at a time) */
 list.addEventListener('wheel',e=>{vpfPeekHide();if(!e.ctrlKey)return;e.preventDefault();e.stopPropagation();let now=performance.now();if(now-(P.zt||0)<180)return;P.zt=now;
  let i=VPF_ZOOMS.indexOf(vpfViewNow(P))+(e.deltaY<0?1:-1);if(i>=0&&i<VPF_ZOOMS.length)vpfSetZoom(P,VPF_ZOOMS[i])},{passive:false});
 list.addEventListener('mouseover',e=>{let el=e.target.closest('.vpf-item');if(el&&!P.boxed&&!vpfDrag&&(vpfView(P)==='list'||vpfZoom(P)==='s'))vpfPeek(P,el);else vpfPeekHide()});
 list.addEventListener('mouseleave',vpfPeekHide);list.addEventListener('mousedown',vpfPeekHide);list.addEventListener('scroll',vpfPeekHide,{passive:true});
 list.addEventListener('contextmenu',e=>{e.preventDefault();let el=e.target.closest('.vpf-item');vpfMenu(P,e.clientX,e.clientY,el?P.items[+el.dataset.i]:null)});
 list.addEventListener('dragstart',e=>{let el=e.target.closest('.vpf-item');if(!el){e.preventDefault();return}let it=P.items[+el.dataset.i];if(!P.sel.has(it.path)){P.sel=new Set([it.path]);vpfSelPaint(P)}
  if(vpfSelected(P).some(vpfSpecial)){e.preventDefault();return} /* a drive or the Desktop is not dragged as a whole */
  let paths=vpfSelected(P).map(x=>x.path);vpfDrag={root:P.root,paths};e.dataTransfer.setData('application/x-vp-files',JSON.stringify(paths));e.dataTransfer.effectAllowed='copyMove';
  vpfEl.classList.add('dragging')});
 list.addEventListener('dragend',()=>{vpfDrag=null;vpfEl.classList.remove('dragging');vpfEl.querySelectorAll('.vpf-over').forEach(x=>x.classList.remove('vpf-over'))});
 const target=e=>{let el=e.target.closest('.vpf-item.k-dir');return el?{el,dir:P.items[+el.dataset.i].path}:{el:list,dir:P.dir}};
 const ok=e=>{let t=e.dataTransfer?.types;return!!t&&(t.includes('application/x-vp-files')||t.includes('Files'))};
 list.addEventListener('dragover',e=>{if(!ok(e))return;let t=target(e);if(t.dir===VPF_PC){e.dataTransfer.dropEffect='none';return}
  if(vpfDrag&&vpfDrag.paths.some(p=>vpfSame(p,t.dir)||vpfSame(p.replace(/[\\/][^\\/]+$/,''),t.dir)&&vpfDrag.root===P.root&&!e.ctrlKey)){e.dataTransfer.dropEffect='none';vpfEl.querySelectorAll('.vpf-over').forEach(x=>x.classList.remove('vpf-over'));return}
  e.preventDefault();e.dataTransfer.dropEffect=vpfDrag&&vpfDrag.root===P.root&&!e.ctrlKey?'move':'copy';
  vpfEl.querySelectorAll('.vpf-over').forEach(x=>{if(x!==t.el)x.classList.remove('vpf-over')});t.el.classList.add('vpf-over')});
 list.addEventListener('dragleave',e=>{if(!list.contains(e.relatedTarget))list.classList.remove('vpf-over');let el=e.target.closest('.vpf-item');if(el&&!el.contains(e.relatedTarget))el.classList.remove('vpf-over')});
 list.addEventListener('drop',async e=>{if(!ok(e))return;e.preventDefault();e.stopPropagation();let t=target(e);if(t.dir===VPF_PC)return;vpfEl.querySelectorAll('.vpf-over').forEach(x=>x.classList.remove('vpf-over'));
  let paths=[],move=false;if(vpfDrag){paths=vpfDrag.paths;move=vpfDrag.root===P.root&&!e.ctrlKey}
  else{try{paths=JSON.parse(e.dataTransfer.getData('application/x-vp-files')||'[]')}catch(err){}if(!paths.length)paths=[...(e.dataTransfer.files||[])].map(f=>window.vpDesktop.pathFor(f)).filter(Boolean)}
  vpfDrag=null;if(paths.length)await vpfCopy(paths,t.dir,move)})}
vpfStart();

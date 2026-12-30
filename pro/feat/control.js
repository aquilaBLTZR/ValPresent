/* ===== 2.0 WIRELESS CONTROL (main window): the Control menu and dialog, the state the phones see, and their commands.
   The server is electron/control-server.cjs; the phones' page is electron/control.html. Every command does what the
   same button / key does here, so everything a phone changes reaches every output. ===== */
const VPC_ROLES=[['full','Full Control','Lyrics, presets, scrolling and VJ loops'],['lyrics','Lyric Control','Lyrics and presets'],['vj','VJ Loop Control','VJ loops only'],['scroll','Scrolling Control','The scrolling lyrics only']];
let vpcStatus=null,vpcModal=null,vpcLast='',vpcThumbSig='',vpcStageSig='';
function vpcOk(){return!!window.vpDesktop?.control&&!(typeof isOutputWindow!=='undefined'&&(isOutputWindow||isChromaWindow))&&!(typeof isOverlayPage!=='undefined'&&isOverlayPage)}
/* what the phones see: projects, songs, the song's lines, the live line, the loops, the layers */
function vpcState(){let s=song(),L=S.vjLayout==='layers'&&S.comp?S.comp:null,known=vplKnown();
 return JSON.stringify({playlists:(S.playlists||[]).filter(p=>!p.auto).map(p=>({id:p.id,name:p.name})),playlistId:S.playlistId||'',songs:S.songs.map(x=>x.name),song:s?S.song:-1,title:s?s.name:'',
  lines:s?s.lines.slice(0,400):[],live:s?S.live:-1,visible:!!(lyricsVisible&&!lyricsHiding),layout:L?'layers':'single',
  scroll:window.vpScroller?window.vpScroller.remote():null,
  loops:S.vjLoops.map(l=>({id:l.id,name:l.name,thumb:!!l.thumbnail})),liveLoop:Number(S.liveLoop)||0,
  presets:window.vpPresets?{...window.vpPresets.on(),rev:window.vpPresets.rev}:null,
  comp:L?{src:S.feeds.src.map(x=>({id:x.id,name:x.name})),cols:L.cols,sel:L.sel|0,layers:L.layers.map((x,i)=>({name:vplLayerName(x,i),cells:x.cells.map(id=>id&&known.has(id)?id:null),liveCol:x.liveId?x.liveCol:null}))}:null})}
function vpcTick(){if(!vpcStatus||!vpcStatus.running)return;let D=window.vpDesktop.control;
 let j;try{j=vpcState()}catch(e){return}if(j!==vpcLast){vpcLast=j;D.publish(j)}
 let ts=S.vjLoops.map(l=>l.id+(l.thumbnail?l.thumbnail.length:0)).join('|');if(ts!==vpcThumbSig){vpcThumbSig=ts;D.thumbs(S.vjLoops.map(l=>({id:l.id,thumbnail:l.thumbnail||''})))}
 /* the stage is the preview while Project Output is closed; while a dialog or menu covers it the phones keep the last picture */
 let st=document.getElementById('outputScreen'),covered=!!document.querySelector('.modalbg.open,.vpm-layer.on,#modal.on,.vp-confirm-bg'),r=st&&!covered&&!document.hidden?(window.vpMon?vpMon.seen():st.getBoundingClientRect()):null,o=window.vpProxy?.geo?.s,rs=(r?[r.x,r.y,r.width,r.height].map(Math.round).join(','):'')+'|'+(o?o.map(Math.round).join(','):'');
 /* Project Output's own 16:9 picture inside its window (it reports it for the operator's preview) */
 if(rs!==vpcStageSig){vpcStageSig=rs;D.stage({stage:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null,output:o?{x:o[0],y:o[1],width:o[2],height:o[3]}:null})}}
function vpcCommand(c){if(!c||!vpBooted)return;let a=c.action,run=id=>{try{VPK_BY[id]?.run()}catch(e){console.error('control',id,e)}};
 const layers=S.vjLayout==='layers';
 if(a==='song'){let b=document.querySelector('#songs .song[data-song-index="'+c.index+'"]');if(b)b.click()}
 else if(/^scroll/.test(a))window.vpScroller?.command(a,c.index);
 else if(a==='playlist'){if(c.id&&c.id!==S.playlistId)window.vpLibrary?.switchTo(c.id)}
 else if(a==='lyric'){let s=song();if(s&&c.index>=0&&c.index<s.lines.length)(window.vpPickLyric||showLyric)(c.index)}
 else if(a==='next')run('lyrics.next');else if(a==='prev')run('lyrics.prev');
 else if(a==='show')showLyrics();else if(a==='hide')hideLyrics();
 else if(a==='loop'){if(!layers&&c.index>=1&&c.index<=S.vjLoops.length)changeVJLoop(c.index)}
 else if(a==='vjnext'){if(!layers)run('vj.next')}else if(a==='vjprev'){if(!layers)run('vj.prev')}
 else if(a==='vjstop'){if(layers)window.vpLayers?.clearAll();else run('vj.stop')}
 else if(a==='cell'){if(layers&&c.layer>=0&&c.col>=0)window.vpLayers?.trigger(c.layer,c.col)}
 else if(a==='column'){if(layers&&c.col>=0)window.vpLayers?.triggerColumn(c.col)}
 else if(a==='clearlayer'){if(layers&&c.layer>=0)window.vpLayers?.clearLayer(c.layer)}
 setTimeout(vpcTick,30)}
/* ---------- 2.0.18: songs, presets and VJ loops from a phone or another computer. Each question gets an answer
   ({ok, ...} or {ok:false, error}), which the phone shows. ---------- */
const vpcBad=error=>({ok:false,error}),vpcUps=new Map();/* loops on their way: token -> the song (and layer) they are for */
async function vpcAsk(c){if(!vpBooted)return vpcBad('vPresenter is still starting. Try again.');let a=c.action,r;
 if(a==='library'){let f=searchLibrary(c.q);return{ok:true,total:f.length,list:f.slice(0,40).map(x=>({i:x.index,t:x.title,l:x.line||vpcEntryLines(x.entry).filter(l=>l.trim()).slice(0,3).join(' / ').slice(0,120)}))}}
 if(a==='librarysong'){let e=libraryEntries[c.index];return e?{ok:true,name:String(e.title||''),lyrics:vpcEntryLines(e).join('\n')}:vpcBad('That song is not in the library.')}
 if(a==='songadd')r=vpcSongAdd(c);else if(a==='songdelete')r=await vpcSongDelete(c);
 else if(a==='presets')return window.vpPresets?{ok:true,...window.vpPresets.list(),fonts:document.querySelector('link[href^="https://fonts.googleapis.com/css2"]')?.href||''}:vpcBad('The presets are not ready.');
 else if(a==='preset'){let u=window.vpPresets?.use(c.kind,c.ref);r=u?{ok:true,...u}:vpcBad('That preset is not there any more.')}
 else if(a==='loopstart')return vpcLoopStart(c);else if(a==='loopdrop'){vpcUps.delete(c.token);return{ok:true}}
 else if(a==='loopadd')r=await(vpcLoopQ=vpcLoopQ.then(()=>vpcLoopAdd(c)).catch(e=>vpcBad(e?.message||'vPresenter could not add this video.')));
 else return vpcBad('Not known.');
 setTimeout(vpcTick,30);return r}
/* the lyrics as the song editor shows a library song */
function vpcEntryLines(e){let l=Array.isArray(e?.lines)?e.lines.map(String):[];return l.length&&/^\s*Title\s*:\s*.+$/i.test(l[0])?l.slice(1):l}
/* A new song goes to the end of the playlist and is not opened: what is live stays (an empty playlist opens it). */
function vpcSongAdd(c){let name=String(c.name||'').replace(/\s+/g,' ').trim().slice(0,300);if(!name)return vpcBad('Give the song a name.');
 let lines=standardSongLines(name,String(c.lyrics||''));if(!lines.length)return vpcBad('Type or paste the lyrics.');if(lines.length>2000)return vpcBad('These lyrics are too long.');
 let first=!S.songs.length;if(!first)persistSongSettings();S.songs.push({name,lines,settings:defaultSongSettings()});let index=S.songs.length-1;
 if(first){S.song=0;S.live=0;cancelLyricMotion();restoreSongSettings(0)}render();save();msg(c.by+' added “'+name+'”');return{ok:true,index,name}}
async function vpcSongDelete(c){let s=S.songs[c.index];if(!s||s.name!==c.name)return vpcBad('The playlist has changed. Look at the list again.');
 /* the song editor points at a song by its number */
 if(editingSong!==null&&$('#modal').classList.contains('open')){if(editingSong===c.index)return vpcBad('This song is being edited on the vPresenter computer.');if(c.index<editingSong)editingSong--}
 await removeSong(c.index);msg(c.by+' deleted “'+s.name+'”');return{ok:true,name:s.name}}
/* A loop belongs to the song that was open when its upload began, also when another song is open by the time it is here. */
const vpcLayered=()=>S.vjLayout==='layers'&&!!S.comp?.layers?.length;
function vpcLoopStart(c){let s=song();if(!s)return vpcBad('Add a song first: VJ loops belong to a song.');
 if(S.vjLoops.length>=50)return vpcBad('“'+s.name+'” has 50 VJ loops, the most a song can have.');
 let L=vpcLayered()?S.comp.layers[c.layer]||S.comp.layers[S.comp.sel|0]||S.comp.layers[0]:null,token='u'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 vpcUps.set(token,{song:s,name:s.name,list:S.playlistId,listName:(S.playlists||[]).find(p=>p.id===S.playlistId)?.name||'',layer:L?L.id:null});if(vpcUps.size>40)vpcUps.delete(vpcUps.keys().next().value);
 return{ok:true,token,song:s.name}}
let vpcLoopQ=Promise.resolve();
function vpcLoopSong(U){if(S.playlistId!==U.list)return vpcBad('The project was changed. Open '+(U.listName?'“'+U.listName+'”':'the old one')+' again, then try again.');
 let i=S.songs.indexOf(U.song);if(i<0)i=S.songs.findIndex(x=>x.name===U.name);/* edited meanwhile */if(i<0)return vpcBad('“'+U.name+'” is not in the project any more.');
 let s=S.songs[i],open=i===S.song;if(!open&&!s.settings)s.settings=defaultSongSettings();let loops=open?S.vjLoops:(s.settings.vjLoops=Array.isArray(s.settings.vjLoops)?s.settings.vjLoops:[]);
 return loops.length>=50?vpcBad('“'+s.name+'” has 50 VJ loops, the most a song can have.'):{ok:true,s,open,loops}}
/* the first empty slot of the layer; a full layer gets a new column */
function vpcSlot(C,layer){let li=C.layers.findIndex(L=>L.id===layer);if(li<0)li=Math.max(0,Math.min(C.layers.length-1,C.sel|0));let col=C.layers[li].cells.slice(0,C.cols).findIndex(x=>!x);return{li,col:col<0?C.cols:col}}
async function vpcLoopAdd(c){let U=vpcUps.get(c.token);if(!U)return vpcBad('Send this video again.');let t=vpcLoopSong(U);if(!t.ok)return t;
 /* in pieces: blobs live on the disk, so a big video does not fill the memory */
 let parts=[],step=16<<20;for(let off=0;off<c.size;off+=step){let b=await window.vpDesktop.control.readUpload(c.upload,off,Math.min(step,c.size-off));if(!b?.length)return vpcBad('The video did not arrive whole. Send it again.');parts.push(new Blob([b]))}
 let file=new File(parts,c.name,{type:/\.mov$/i.test(c.name)?'video/quicktime':/\.vpc$/i.test(c.name)?'application/octet-stream':'video/mp4'}),loop;
 if(file.size!==c.size)return vpcBad('The video did not arrive whole. Send it again.');
 try{loop=await storeVJFile(file)}catch(e){return vpcBad(/not a valid/.test(e?.message||'')?e.message:'vPresenter cannot play this video. Use an MP4 (H.264), a MOV or a VPC.')}
 /* the song may have been closed, opened or deleted while it was stored */
 t=vpcLoopSong(U);if(!t.ok){deleteVJMedia(loop.id).catch(()=>{});return t}
 t.loops.push({...loop,group:'SINGLE LOOPS'});let where='';
 if(U.layer){let C=t.open?S.comp:(t.s.settings.comp=vplClean(t.s.settings.comp)),{li,col}=vpcSlot(C,U.layer);
  if(col<VPL_MAX_COLS){if(t.open){if(col>=C.cols)vplInsertColumn(col);vplSetCell(li,col,loop.id)}else{if(col>=C.cols){C.cols++;C.colIds.push(vplUid());C.layers.forEach(L=>L.cells.push(null))}C.layers[li].cells[col]=loop.id;proDeckStore(C)}where=vplLayerName(C.layers[li],li)}}
 if(t.open){renderLoops();if(where)vplCommit()}save();vpcUps.delete(c.token);
 msg(c.by+' added a VJ loop'+(where?' to '+where:'')+(t.open?'':' to “'+t.s.name+'”')+': '+loop.name);return{ok:true,song:t.s.name,layer:where,number:t.loops.length}}
function vpcPaint(){let m=vpcModal;if(!m)return;let s=vpcStatus,st=m.querySelector('#vpcState');
 m.querySelector('#vpcOn').checked=!!s?.on;
 if(!s){st.className='ov-state';st.textContent='Starting…'}
 else if(s.on&&!s.running){st.className='ov-state bad';st.textContent='Could not start'+(s.error?': '+s.error:'.')}
 else if(!s.on){st.className='ov-state';st.textContent='Off. Turn it on to let phones, tablets or other computers control vPresenter.'}
 else{let n=Object.values(s.devices||{}).filter(d=>d&&d.online).length;st.className='ov-state'+(n?' ok':'');st.textContent=(n?'● '+n+' connected':'○ Waiting for devices')+' · port '+s.port+(s.local?' · this computer only (test)':'')}
 m.querySelector('.vpc-roles').classList.toggle('ov-off',!s?.on||!s.running);
 for(const [r] of VPC_ROLES){let row=m.querySelector('.vpc-role[data-role="'+r+'"]'),u=(s?.urls?.[r]||[]),d=s?.devices?.[r];
  let html=u.length?u.map(x=>overlayUrlRow(x)).join(''):'<p>No network connection found on this computer.</p>',box=row.querySelector('.vpc-urls');if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html}
  let who=row.querySelector('.vpc-who');who.className='vpc-who'+(d?d.online?' on':' away':'');who.textContent=d?(d.online?'● ':'◐ ')+d.name+(d.link?' · over the internet':'')+(d.online?'':' (away)'):'○ Not connected';
  row.querySelector('[data-release]').disabled=!d}}
window.vpOpenControl=function(){if(!vpcOk()){msg('Wireless Control needs the vPresenter desktop app.');return}
 if(!vpcModal){
  vpcModal=makeModal('vpControlModal','WIRELESS CONTROL','<div class="ov-state" id="vpcState"></div>'+
   '<label class="ov-lan vpc-on"><input type="checkbox" id="vpcOn"> Wireless control on</label>'+
   '<div class="vpc-roles">'+VPC_ROLES.map(([r,n,t])=>'<div class="vpc-role" data-role="'+r+'"><div class="vpc-top"><b>'+n+'</b><span>'+t+'</span><i class="vpc-who"></i></div><div class="vpc-urls"></div>'+
    '<div class="vpc-btns"><button type="button" class="action dark" data-release="'+r+'">DISCONNECT</button><button type="button" class="action dark" data-renew="'+r+'">NEW LINK</button></div></div>').join('')+
   '<p class="vpc-note">On this computer\'s network, use the addresses above; from anywhere else, turn on Broadcast Link below. One device per link; everyone can switch, add and delete songs, switch projects and sees a small preview of Project Output. Full and VJ Loop Control can also send VJ loops from their own device. Windows may ask once to allow vPresenter on the network.</p></div>');
  let m=vpcModal,D=window.vpDesktop.control;
  m.addEventListener('click',async e=>{let b=e.target.closest('[data-copy]');if(b&&b.dataset.copy){window.vpDesktop.copyText(b.dataset.copy).then(()=>msg('Copied.'),()=>{});return}
   let rl=e.target.closest('[data-release]');if(rl){vpcStatus=await D.release(rl.dataset.release);vpcPaint();return}
   let rn=e.target.closest('[data-renew]');if(rn){if(!await vpConfirm('Make a new '+VPC_ROLES.find(x=>x[0]===rn.dataset.renew)[1]+' link?','The current link stops working and its device is disconnected.','NEW LINK'))return;vpcStatus=await D.renew(rn.dataset.renew);vpcPaint()}});
  m.querySelector('#vpcOn').onchange=async e=>{let c=e.target;c.disabled=true;try{vpcStatus=await D.setOn(c.checked)}catch(err){}c.disabled=false;vpcLast='';vpcThumbSig='';vpcStageSig='';vpcPaint();vpcTick()}}
 vpcPaint();vpcModal.classList.add('open');window.vpDesktop.control.status().then(s=>{vpcStatus=s;vpcPaint()},()=>{})};
(function(){if(!vpcOk())return;let D=window.vpDesktop.control;
 D.onStatus(s=>{let was=vpcStatus;vpcStatus=s;if(!was||was.running!==s.running){vpcLast='';vpcThumbSig='';vpcStageSig=''}vpcPaint();vpcTick()});
 D.onCommand(vpcCommand);D.onAsk?.(vpcAsk);D.status().then(s=>{vpcStatus=s;vpcPaint();vpcTick()},()=>{});
 setInterval(vpcTick,350)})();

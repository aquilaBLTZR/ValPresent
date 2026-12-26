/* ===== 2.0 WIRELESS CONTROL (main window): the Control menu and dialog, the state the phones see, and their commands.
   The server is electron/control-server.cjs; the phones' page is electron/control.html. Every command does what the
   same button / key does here, so everything a phone changes reaches every output. ===== */
const VPC_ROLES=[['full','Full Control','Lyrics and VJ loops'],['lyrics','Lyric Control','Lyrics only'],['vj','VJ Loop Control','VJ loops only']];
let vpcStatus=null,vpcModal=null,vpcLast='',vpcThumbSig='',vpcStageSig='';
function vpcOk(){return!!window.vpDesktop?.control&&!(typeof isOutputWindow!=='undefined'&&(isOutputWindow||isChromaWindow))&&!(typeof isOverlayPage!=='undefined'&&isOverlayPage)}
/* what the phones see: projects, songs, the song's lines, the live line, the loops, the layers */
function vpcState(){let s=song(),L=S.vjLayout==='layers'&&S.comp?S.comp:null,known=new Set(S.vjLoops.map(l=>l.id));
 return JSON.stringify({playlists:(S.playlists||[]).filter(p=>!p.auto).map(p=>({id:p.id,name:p.name})),playlistId:S.playlistId||'',songs:S.songs.map(x=>x.name),song:s?S.song:-1,title:s?s.name:'',
  lines:s?s.lines.slice(0,400):[],live:s?S.live:-1,visible:!!(lyricsVisible&&!lyricsHiding),layout:L?'layers':'single',
  loops:S.vjLoops.map(l=>({id:l.id,name:l.name,thumb:!!l.thumbnail})),liveLoop:Number(S.liveLoop)||0,
  comp:L?{cols:L.cols,layers:L.layers.map((x,i)=>({name:vplLayerName(x,i),cells:x.cells.map(id=>id&&known.has(id)?id:null),liveCol:x.liveId?x.liveCol:null}))}:null})}
function vpcTick(){if(!vpcStatus||!vpcStatus.running)return;let D=window.vpDesktop.control;
 let j;try{j=vpcState()}catch(e){return}if(j!==vpcLast){vpcLast=j;D.publish(j)}
 let ts=S.vjLoops.map(l=>l.id+(l.thumbnail?l.thumbnail.length:0)).join('|');if(ts!==vpcThumbSig){vpcThumbSig=ts;D.thumbs(S.vjLoops.map(l=>({id:l.id,thumbnail:l.thumbnail||''})))}
 /* the stage is the preview while Project Output is closed; while a dialog or menu covers it the phones keep the last picture */
 let st=document.getElementById('outputScreen'),covered=!!document.querySelector('.modalbg.open,.vpm-layer.on,#modal.on,.vp-confirm-bg'),r=st&&!covered&&!document.hidden?st.getBoundingClientRect():null,o=window.vpProxy?.geo?.s,rs=(r?[r.x,r.y,r.width,r.height].map(Math.round).join(','):'')+'|'+(o?o.map(Math.round).join(','):'');
 /* Project Output's own 16:9 picture inside its window (it reports it for the operator's preview) */
 if(rs!==vpcStageSig){vpcStageSig=rs;D.stage({stage:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null,output:o?{x:o[0],y:o[1],width:o[2],height:o[3]}:null})}}
function vpcCommand(c){if(!c||!vpBooted)return;let a=c.action,run=id=>{try{VPK_BY[id]?.run()}catch(e){console.error('control',id,e)}};
 const layers=S.vjLayout==='layers';
 if(a==='song'){let b=document.querySelector('#songs .song[data-song-index="'+c.index+'"]');if(b)b.click()}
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
   '<p class="vpc-note">On this computer\'s network, use the addresses above; from anywhere else, turn on Broadcast Link below. One device per link; everyone can change songs and projects and sees a small preview of Project Output. Windows may ask once to allow vPresenter on the network.</p></div>');
  let m=vpcModal,D=window.vpDesktop.control;
  m.addEventListener('click',async e=>{let b=e.target.closest('[data-copy]');if(b&&b.dataset.copy){window.vpDesktop.copyText(b.dataset.copy).then(()=>msg('Copied.'),()=>{});return}
   let rl=e.target.closest('[data-release]');if(rl){vpcStatus=await D.release(rl.dataset.release);vpcPaint();return}
   let rn=e.target.closest('[data-renew]');if(rn){if(!await vpConfirm('Make a new '+VPC_ROLES.find(x=>x[0]===rn.dataset.renew)[1]+' link?','The current link stops working and its device is disconnected.','NEW LINK'))return;vpcStatus=await D.renew(rn.dataset.renew);vpcPaint()}});
  m.querySelector('#vpcOn').onchange=async e=>{let c=e.target;c.disabled=true;try{vpcStatus=await D.setOn(c.checked)}catch(err){}c.disabled=false;vpcLast='';vpcThumbSig='';vpcStageSig='';vpcPaint();vpcTick()}}
 vpcPaint();vpcModal.classList.add('open');window.vpDesktop.control.status().then(s=>{vpcStatus=s;vpcPaint()},()=>{})};
(function(){if(!vpcOk())return;let D=window.vpDesktop.control;
 D.onStatus(s=>{let was=vpcStatus;vpcStatus=s;if(!was||was.running!==s.running){vpcLast='';vpcThumbSig='';vpcStageSig=''}vpcPaint();vpcTick()});
 D.onCommand(vpcCommand);D.status().then(s=>{vpcStatus=s;vpcPaint();vpcTick()},()=>{});
 setInterval(vpcTick,350)})();

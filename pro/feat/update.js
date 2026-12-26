/* ===== 2.0: updates, as in vSplits. The installed app checks the GitHub releases (electron/updates.cjs), downloads a new
   version in the background and installs it on RESTART & UPDATE, or by itself the next time vPresenter is closed: it never
   restarts on its own during a service. A pill in the title bar shows the download and "Update x.y.z ready"; Help >
   Check for Updates opens the update window (vpUpdate.open). Before a restart it says what would stop (outputs, OBS / vMix
   sources, VPCodec, phones), with the close warning's words.
   2.0.3: "Update automatically" (the update window's checkbox, Settings > Update Automatically; kept by the shell in
   update.json, on by default as in 2.0). Off, a new version opens the update window by itself (vpuOffer) with DOWNLOAD NOW,
   REMIND ME TOMORROW and SKIP THIS VERSION; a skipped version (or one before "tomorrow") shows no pill and opens nothing,
   but Help > Check for Updates still finds it. Either way the window opens again when the download is ready, for RESTART &
   UPDATE. It waits while the Project Manager, the walkthrough or another dialog is open (tried again every 20 s), once per
   version per run, and never takes the focus, so the lyric keys keep working. ===== */
(function(){if(!VP141.ui||typeof isOutputWindow!=='undefined'&&(isOutputWindow||isChromaWindow)||typeof isOverlayPage!=='undefined'&&isOverlayPage)return;
 const D=window.vpDesktop&&window.vpDesktop.update,esc=vpmEsc,LIVE=['downloading','ready','available'];
 let upd={supported:false,state:D?'idle':'unsupported',current:VP_VERSION},dlg=null,told='',pill=null,popped={};
 const pct=s=>Math.floor(s.percent||0)+'%',mb=n=>n>0?(n/1048576).toFixed(n>=1048576*100?0:1)+' MB':'';
 /* a new version that waits for DOWNLOAD NOW ("Update automatically" off); later: skipped, or "remind me tomorrow" */
 const waiting=s=>s.state==='available'&&!s.portable,later=s=>waiting(s)&&(s.version===s.skip||Date.now()<(s.remindAt||0));
 function paintPill(){if(!pill)return;let s=upd,show=!!(s.supported&&LIVE.includes(s.state)&&s.version&&!later(s));pill.hidden=!show;if(!show)return;
  pill.classList.toggle('dl',s.state==='downloading');pill.classList.toggle('ready',s.state==='ready');
  pill.querySelector('span').textContent=s.state==='ready'?'Update '+s.version+' ready':s.state==='available'?'Update '+s.version+' available':'Downloading '+s.version+' · '+pct(s);
  pill.querySelector('.vpu-bar').style.width=(s.state==='downloading'?s.percent||0:0)+'%';
  pill.title=s.state==='ready'?'A new version of vPresenter is ready: click to restart and update':s.state==='available'?(s.portable?'A new version of vPresenter is out: click to download it':'A new version of vPresenter is out: click to see it'):'Downloading the new version of vPresenter in the background'}
 function paintDialog(){if(!dlg||!dlg.classList.contains('open'))return;let s=upd,q=x=>dlg.querySelector(x),act=null,title,sub,three=false;
  let notes=LIVE.includes(s.state)&&s.notes;
  switch(s.state){
   case 'checking':title='Checking for updates…';sub='You have vPresenter '+s.current+'.';break;
   case 'latest':title='vPresenter is up to date';sub='You have the newest version, '+s.current+'.';break;
   case 'downloading':title='vPresenter '+s.version+' is available';sub='Downloading in the background · '+pct(s)+(s.size?' of '+mb(s.size):'')+'. You can keep working: this window opens again when it’s ready.';break;
   case 'ready':title='vPresenter '+s.version+' is ready to install';sub='You have '+s.current+'. vPresenter closes, updates and opens again in a few seconds. Your songs, loops and settings are kept.';act=['RESTART & UPDATE','install'];break;
   case 'available':title='vPresenter '+s.version+' is available';
    if(s.portable){sub='You have '+s.current+'. This portable copy can’t update itself: download the new version.';act=['DOWNLOAD','page']}
    else{sub='You have '+s.current+'. '+(s.version===s.skip?'You skipped this version. ':'')+'It downloads in the background while you work, then vPresenter asks to restart.';act=['DOWNLOAD NOW','download'];three=true}
    break;
   case 'error':title='Couldn’t check for updates';sub='Check the internet connection and try again.';act=['TRY AGAIN','check'];break;
   case 'unsupported':title='vPresenter Pro doesn’t update itself yet';sub='You have '+(s.current||VP_VERSION)+'. Install a new version over this one: your songs, loops and settings are kept.';if(D&&s.page)act=['DOWNLOAD PAGE','page'];break;
   default:title='Checking for updates…';sub='You have vPresenter '+(s.current||VP_VERSION)+'.'}
  q('.vpu-title').textContent=title;q('.vpu-sub').textContent=sub;
  q('.vpu-prog').hidden=s.state!=='downloading';q('.vpu-prog i').style.width=(s.percent||0)+'%';
  q('.vpu-notes-wrap').hidden=!notes;q('.vpu-notes').textContent=notes||'';
  q('.vpu-err').textContent=s.state==='error'?s.error||'':'';
  q('.vpu-fine').textContent=s.test&&s.installRequested?'Test copy: the install was requested (nothing installs in a test).':s.state==='ready'?'Not now? It installs by itself the next time you close vPresenter.':'';
  let b=q('.vpu-act');b.hidden=!act;if(act){b.textContent=act[0];b.dataset.act=act[1];b.disabled=false}
  q('.vpu-skip').hidden=!three;q('.vpu-later').hidden=!three;q('.vpu-close').hidden=three;
  q('.vpu-close').textContent=s.state==='ready'?'LATER':'CLOSE';
  /* "Update automatically": only where vPresenter updates itself (not the portable copy, not the source folder) */
  let au=q('.vpu-auto');au.hidden=!(D&&D.prefs&&s.supported&&!s.portable);q('.vpu-auto input').checked=s.auto!==false}
 async function run(act,b){
  if(act==='page')return D.page();
  if(act==='check'){upd={...upd,state:'checking'};paintDialog();return on(await D.check()||upd)}
  if(act==='download'){b.disabled=true;let r=false;try{r=await D.download()}catch(e){}if(!r){b.disabled=false;msg('This update isn’t available any more: check again.')}return}
  if(act==='skip'||act==='later'){let v=upd.version;on(await D.prefs(act==='skip'?{skip:v}:{remind:true}));dlg.classList.remove('open');
   msg(act==='skip'?'vPresenter '+v+' skipped. Help › Check for Updates… still finds it.':'vPresenter will remind you about '+v+' tomorrow.');return}
  if(act==='install'){
   /* what a restart would stop: ask with the close warning's own words (the restart then closes without asking again) */
   let busy=null;try{busy=await D.busy()}catch(e){}
   if(busy&&!(await vpmConfirm('RESTART & UPDATE','<b>'+esc(busy.message)+'</b><br>'+(busy.detail||[]).map(esc).join('<br>')+'<br><br>vPresenter closes, updates to '+esc(upd.version||'')+' and opens again in a few seconds.','RESTART & UPDATE')))return;
   b.disabled=true;b.textContent='RESTARTING…';try{save()}catch(e){} // the songs and settings as they are now
   let r=await D.install();if(!r){b.disabled=false;b.textContent='RESTART & UPDATE';msg('The update isn’t ready yet.')}else if(r==='test'){upd={...upd,installRequested:true};paintDialog()}}}
 function open(check){
  if(!dlg){dlg=makeModal('vpmUpdates','vPRESENTER UPDATE','<div class="vpm-info vpu"><div class="vpu-head"><img alt="" src="'+esc(document.querySelector('.brand-icon')?.src||'')+'"><div><b class="vpu-title"></b><p class="vpm-dim vpu-sub"></p></div></div>'+
    '<div class="vpu-prog" hidden><i></i></div><div class="vpu-notes-wrap" hidden><div class="vpu-notes-h">WHAT’S NEW</div><div class="vpu-notes"></div></div><div class="vpu-err"></div>'+
    '<label class="vpu-auto" hidden><input type="checkbox"><span><b>Update automatically</b><small class="vpm-dim">New versions download by themselves and install the next time vPresenter restarts or closes. Off: vPresenter shows a new version first and asks.</small></span></label>'+
    '<div class="vpm-btns"><span class="vpm-dim vpu-fine"></span><button type="button" class="action dark vpu-close" data-modal-close>CLOSE</button>'+
    '<button type="button" class="action dark vpu-skip" data-act="skip" hidden title="Don’t offer this version again (Help › Check for Updates… still finds it)">SKIP THIS VERSION</button>'+
    '<button type="button" class="action dark vpu-later" data-act="later" hidden title="Ask again in 24 hours">REMIND ME TOMORROW</button><button type="button" class="action vpu-act" hidden></button></div></div>');
   dlg.classList.add('vpm-info-bg');
   dlg.querySelector('.vpm-btns').addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b&&!b.hidden)run(b.dataset.act,b)});
   dlg.querySelector('.vpu-auto input').onchange=e=>{if(D&&D.prefs)D.prefs({auto:e.target.checked}).then(on,()=>{})}}
  dlg.classList.add('open');paintDialog();
  /* a check from the Help menu, unless the update is already on its way */
  if(check&&D&&!['downloading','ready'].includes(upd.state)&&!(upd.state==='available'&&upd.portable))run('check')}
 /* the window opens by itself: a version waiting for DOWNLOAD NOW (not skipped, not before "tomorrow"), and a finished
    download; once per version per run, not over the start screen, the walkthrough or another dialog (the timer tries again) */
 const uiBusy=()=>document.documentElement.classList.contains('vp-pm-on')||!!window.vpWalkthrough?.state?.()?.running||!!document.querySelector('.modalbg.open:not(#vpmUpdates)');
 function vpuOffer(){let s=upd;if(!s.supported||!s.version)return;let kind=s.state==='ready'&&!s.installRequested?'ready':waiting(s)&&!later(s)?'offer':'';if(!kind)return;
  let key=kind+':'+s.version;if(popped[key])return;
  if(dlg&&dlg.classList.contains('open')){popped[key]=1;return} // already on screen: it repaints
  if(uiBusy())return;
  popped[key]=1;open(false)}
 function on(s){if(!s)return;upd=s;if(s.test&&s.state==='idle'&&!s.version){popped={};told=''} /* a test reset (vpDesktop.update.test) */
  paintPill();paintDialog();
  /* first news in a message: a download that started by itself, or the portable copy's new version (the others open the window) */
  let shown=dlg&&dlg.classList.contains('open');
  if(!shown&&s.version&&s.version!==told&&(s.state==='downloading'||s.state==='available'&&s.portable)){told=s.version;msg(s.state==='available'?'vPresenter '+s.version+' is available: click “Update” at the top':'vPresenter '+s.version+' is available: downloading in the background')}
  vpuOffer()}
 async function setAuto(v){if(!D||!D.prefs)return;on(await D.prefs({auto:!!v}));msg(v?'Update automatically: new versions download by themselves.':'Update automatically is off: vPresenter shows a new version first and asks.')}
 /* the pill, before the performance readout and the window buttons */
 let perf=document.querySelector('.vpm-perf'),head=document.querySelector('.app-header');
 if(head){pill=document.createElement('button');pill.type='button';pill.className='vpu-pill';pill.hidden=true;pill.innerHTML='<i class="vpu-dot"></i><span>Update</span><i class="vpu-bar"></i>';pill.onclick=()=>open(false);
  if(perf)perf.before(pill);else head.append(pill)}
 window.vpUpdate={open,state:()=>({...upd}),
  canAuto:()=>!!(D&&D.prefs&&upd.supported&&!upd.portable),auto:()=>upd.auto!==false,setAuto,
  menuLabel:()=>upd.state==='ready'&&upd.version?'Restart to Update ('+upd.version+')':'Check for Updates…',
  menuHint:()=>upd.state==='downloading'&&upd.version?'downloading '+upd.version:waiting(upd)&&upd.version?upd.version+' available':''};
 if(D){D.onState(on);D.state().then(on,()=>{});setInterval(vpuOffer,20000)}
})();

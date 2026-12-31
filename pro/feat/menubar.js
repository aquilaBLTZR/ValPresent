/* ===== 1.4.2: menu bar (File / Edit / Output / Control / Settings / Show / Walkthrough / Help) in place of the header buttons, the window's own
   minimize / maximize / close buttons (the desktop window has no frame, so they stay on screen in full screen) and the
   performance check. The old header buttons stay in the page, hidden: the menus press them, so their handlers and keyboard
   shortcuts keep working. Submenus use the triangle rule: while the pointer heads for an open submenu it may cross the
   items below its parent without switching to them. ===== */
const VPM_DESK=!!(window.vpDesktop&&window.vpDesktop.win);
/* Pro: Settings > UI Size. The zoom of the main window alone (webFrame, electron/preload.cjs): the outputs keep their size. */
const VPM_UI=[[70,'Extra Small'],[80,'Small'],[90,'Compact'],[100,'Normal'],[110,'Large'],[125,'Extra Large']],VPM_UIOK=VPM_DESK&&!!window.vpDesktop.uiSize;
let vpmUi=(()=>{let v=0;try{v=+localStorage.getItem('vp-ui-size')}catch(e){}return VPM_UI.some(x=>x[0]===v)?v:100})();
function vpmUiSet(v){vpmUi=v;try{localStorage.setItem('vp-ui-size',v)}catch(e){}window.vpDesktop.uiSize(v/100)}
if(VPM_UIOK)window.vpDesktop.uiSize(vpmUi/100);
const vpmEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const vpmHasSong=()=>!!(S.songs&&S.songs[S.song]);
let vpmPerfOn=false,vpmPerfTimer=0,vpmFps={n:0,t:0,v:0,raf:0},vpmBar=null,vpmLayer=null,vpmTop=null,vpmMouse=[],vpmAimTimer=0;
window.vpPerfOn=false;
function vpmInfo(id,title,html){let m=document.getElementById(id);if(!m){m=makeModal(id,title,'<div class="vpm-info">'+html+'</div>');m.classList.add('vpm-info-bg')}m.classList.add('open');return m}
function vpmSoon(id,title,what){vpmInfo(id,title,'<p><b>'+vpmEsc(what)+'</b> is coming in a later update.</p><p class="vpm-dim">vPresenter '+vpmEsc(VP_VERSION)+'</p>')}
function vpmAbout(){vpmInfo('vpmAbout','ABOUT vPRESENTER','<div class="vpm-about"><img alt="" src="'+(document.querySelector('.brand-icon')?.src||'')+'"><div><b>vPresenter '+vpmEsc(VP_VERSION)+'</b><p>Lyrics presenter and VJ app for the MCGI music ministry.</p><p class="vpm-dim">Project Output, Chroma Output, Lyrics Output for OBS / vMix, VJ loops and layers.</p></div></div>')}
function vpmCredits(){vpmInfo('vpmCredits','CREDITS','<p>Thank you to DHPrompter and ECLyrics for collaborating with us on the lyrics database and the features of vPresenter.</p><div class="vpm-credits">'+vpCredit('DHPrompter')+vpCredit('ECLyrics')+'</div>')}
/* An "are you sure" box (the app's own, not the system one). Resolves true for the red button. */
function vpmConfirm(title,text,yes){return new Promise(done=>{let m=document.getElementById('vpmConfirm');if(!m){m=makeModal('vpmConfirm','','<div class="vpm-info"><p class="vpm-q"></p><div class="vpm-btns"><button type="button" class="action dark" data-no>CANCEL</button><button type="button" class="action vpm-danger" data-yes></button></div></div>');m.querySelector('[data-modal-close]').remove()}
 m.querySelector('.modalhead strong').textContent=title;m.querySelector('.vpm-q').innerHTML=text;m.querySelector('[data-yes]').textContent=yes||'DELETE';
 let finish=v=>{m.classList.remove('open');m.onclick=null;document.removeEventListener('keydown',k,true);done(v)},k=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish(false)}else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();finish(document.activeElement===m.querySelector('[data-yes]'))}};
 m.onclick=e=>{if(e.target.closest('[data-yes]'))finish(true);else if(e.target===m||e.target.closest('[data-no]'))finish(false)};document.addEventListener('keydown',k,true);m.classList.add('open');setTimeout(()=>m.querySelector('[data-no]').focus(),0)})}
/* (not window.vpConfirm: that is the 1.4.1 box of core.js, used by loops, layers and the keyboard editor) */
/* New Project: in the Project Manager its own name box, otherwise added and opened at once (name it in the library) */
/* 2.0: New Project asks in the Project Manager (name and aspect ratio) */
function vpmNewPlaylist(){let pm=window.vpPlaylistManager;if(pm)pm.newPlaylist();else if(window.vpLibrary)vpLibrary.add()}
async function vpmDeleteSong(){if(!vpmHasSong())return;let name=S.songs[S.song].name;
 if(!await vpmConfirm('DELETE SONG','Delete <b>'+vpmEsc(name)+'</b> and its saved lyrics settings from this project?<br>This cannot be undone.'))return;
 let c=window.confirm;window.confirm=()=>true;try{await deleteSong(S.song)}finally{window.confirm=c}}
/* Menu model. Items: {label, run, cmd (keyboard command: shows its key, runs it when there is no run), on (check mark),
   off (disabled), sub: [...]}; '-' is a separator. */
function vpmModel(){const L=window.vpLibrary;return[
 {id:'file',label:'File',items:[
  {label:'Project Manager…',cmd:'project.manager',run:()=>window.vpPlaylistManager&&vpPlaylistManager.open()},
  {label:'New Playlist',run:vpmNewPlaylist,cmd:'project.new'},'-',
  {label:'Import',sub:[{label:'Add Song…',hint:'.vpsong',run:()=>$('#loadSongsButton').click()},{label:'Load Lyrics…',hint:'.vplyrics',run:()=>$('#loadVPLyrics').click()},{label:'Load Project…',hint:'.vplibrary',run:()=>L&&L.pickFile()}]},'-',
  {label:'Save Project',cmd:'project.save',run:()=>vpProject.save()},{label:'Auto-Save',on:()=>vpProject.auto(),tip:'On: opening another project saves this one by itself. Off: vPresenter asks first. Closing vPresenter always asks when something changed.',run:()=>vpProject.setAuto(!vpProject.auto())},
  {label:'Save as..',sub:[{label:'Save Project to a File…',hint:'.vplibrary',run:()=>L&&L.exportPlaylist().catch(e=>msg(e.message||'Could not save the project.'))},{label:'Save Song…',hint:'.vpsong',off:()=>!vpmHasSong(),run:async()=>{try{await exportSong(S.song)}catch(e){msg(e.message||'Could not save this song.')}}},{label:'Save Lyric…',hint:'.vplyrics',off:()=>!vpmHasSong(),run:async()=>{try{await exportLyrics(S.song)}catch(e){msg(e.message||'Could not save lyrics.')}}}]},'-',
  {label:'Delete',sub:[{label:'Delete Current Song…',off:()=>!vpmHasSong(),run:vpmDeleteSong},{label:'Delete Project…',run:()=>L&&L.removeActive()}]}]},
 {id:'edit',label:'Edit',items:[{label:'Undo',hint:'Ctrl+Z',off:()=>!window.vpHistory?.can(),run:()=>vpHistory.undo()},{label:'Redo',hint:'Ctrl+Y',off:()=>!window.vpHistory?.can(1),run:()=>vpHistory.redo()},{sep:true},{label:'Edit Song…',off:()=>!vpmHasSong(),run:()=>openSongEditor(S.song)},{label:'Delete Song…',off:()=>!vpmHasSong(),run:vpmDeleteSong}]},
 {id:'window',label:'Output',items:[
  {label:'Project Output',cmd:'output.project',run:()=>openProjectOutput(),web:()=>window.vpOpenWebOutput&&vpOpenWebOutput('project'),webTip:'Project Output in a web browser (OBS / vMix)',dot:()=>typeof vp20Web!=='undefined'&&vp20Web?vp20Web.projectClients||0:0},
  {label:'Project Output to Screen',if:()=>!!window.vpScreenMenu,on:()=>!!window.vpScreenOn&&vpScreenOn('project'),sub:window.vpScreenMenu?vpScreenMenu('project'):[]},
  {label:'VJ Loop Output',cmd:'output.vj',run:()=>window.vpOpenVJOutput&&vpOpenVJOutput(),web:()=>window.vpOpenWebOutput&&vpOpenWebOutput('vjloop'),webTip:'VJ Loop Output in a web browser (OBS / vMix)',dot:()=>typeof vp20Web!=='undefined'&&vp20Web?vp20Web.vjloopClients||0:0},
  {label:'VJ Loop Output to Screen',if:()=>!!window.vpScreenMenu,on:()=>!!window.vpScreenOn&&vpScreenOn('vjloop'),sub:window.vpScreenMenu?vpScreenMenu('vjloop'):[]},
  {label:'Scrolling Output',cmd:'output.scroll',run:()=>window.vpOpenScrollOutput&&vpOpenScrollOutput(),web:()=>window.vpOpenWebOutput&&vpOpenWebOutput('scroll'),webTip:'Scrolling Output in a web browser: another device, OBS, vMix',dot:()=>typeof vp20Web!=='undefined'&&vp20Web?vp20Web.scrollClients||0:0},
  {label:'Scrolling Output to Screen',if:()=>!!window.vpScreenMenu,on:()=>!!window.vpScreenOn&&vpScreenOn('scroll'),sub:window.vpScreenMenu?vpScreenMenu('scroll'):[]},
  {label:'Chroma Output',cmd:'output.chroma',run:()=>window.vpOpenChroma&&vpOpenChroma(),swatch:()=>S.chromaColor||'#00ff00',swatchRun:()=>window.vpChromaColors&&vpChromaColors(),swatchTip:'Chroma color and Subtitle Mode'},
  {label:'Lyrics Output',cmd:'output.overlay',run:()=>openOverlaySetup(),dot:()=>typeof overlayStatus!=='undefined'&&overlayStatus?(typeof overlayStatus.lyricsClients==='number'?overlayStatus.lyricsClients:overlayStatus.clients)||0:0},
  {label:'Subtitle Output',cmd:'output.subtitleOut',run:()=>window.vpOpenSubtitleOutput&&vpOpenSubtitleOutput(),dot:()=>typeof overlayStatus!=='undefined'&&overlayStatus?overlayStatus.subtitleClients||0:0}]},
 {id:'control',label:'Control',items:[{label:'Wireless Control…',cmd:'control.wireless',on:()=>!!(typeof vpcStatus!=='undefined'&&vpcStatus&&vpcStatus.on),run:()=>window.vpOpenControl&&vpOpenControl()},'-',
  ...VPC_ROLES.map(([r,n])=>({label:n,run:()=>window.vpOpenControl&&vpOpenControl(),dot:()=>{let d=typeof vpcStatus!=='undefined'&&vpcStatus?.devices?.[r];return d&&d.online?1:0},get tip(){let d=typeof vpcStatus!=='undefined'&&vpcStatus?.devices?.[r];return d?d.name+(d.online?'':' (away)'):'Not connected'}}))]},
 {id:'settings',label:'Settings',items:[{label:'Output Settings',cmd:'output.settings',run:()=>$('#outputSettings').click()},'-',{label:'Keyboard Settings',cmd:'help.shortcuts',run:()=>vpkOpen()},{label:'MIDI Shortcuts',cmd:'settings.midi',run:()=>window.vpOpenMidi&&vpOpenMidi()},{label:'DHPrompter Songs…',tip:'New songs from DHPrompter in the song search',if:()=>!!window.vpSongs,run:()=>vpSongs.open()},'-',{label:'Themes',run:()=>$('#uiLook').click()},{label:'Reset Layout',tip:'Every panel back to its first place',run:()=>vpDock.reset()},{label:'UI Size',if:()=>VPM_UIOK,sub:VPM_UI.map(([n,t])=>({label:t,hint:n+'%',on:()=>vpmUi===n,run:()=>vpmUiSet(n)}))},
  '-',{label:'Update Automatically',if:()=>!!(window.vpUpdate&&vpUpdate.canAuto()),on:()=>!!(window.vpUpdate&&vpUpdate.auto()),tip:'On: new versions download by themselves and install the next time vPresenter restarts or closes. Off: vPresenter shows a new version first (Download Now, Remind Me Tomorrow or Skip This Version).',run:()=>vpUpdate.setAuto(!vpUpdate.auto())},{label:'High-Performance Graphics',if:()=>!!vpmGpu&&vpmGpu.count>1,on:()=>!!vpmGpu&&vpmGpu.next!=='saving',get tip(){return vpmGpu?'Now drawing on: '+(vpmGpu.name||'unknown')+'. On: the faster graphics chip. Off: Windows chooses (power saving). Applies the next time vPresenter starts.':''},run:()=>vpmGpuToggle()}]},
 {id:'show',label:'Show',items:[{label:'Input Mode',cmd:'inp.mode',on:()=>!!window.vpInp?.on(),tip:'Inputs over the layers, with overlays and a T-Bar, as in vMix',run:()=>vpInp.mode(!vpInp.on())},{label:'Show Layout',sub:window.vpDock?[...vpDock.panels().map(([id,n])=>({label:n,on:()=>vpDock.has(id),off:()=>!vpDock.can(id)/* Input mode's, outside it */,run:()=>vpDock.has(id)?vpDock.close(id):vpDock.show(id)})),'-',{label:'Reset Layout',run:()=>vpDock.reset()}]:[]},'-',{label:'Performance Check',cmd:'show.performance',on:()=>vpmPerfOn,run:()=>vpmPerf(!vpmPerfOn)},...(VPM_DESK?['-',{label:'Full Screen',cmd:'show.fullscreen',on:()=>!!vpmWinState.fullscreen,run:()=>vpmWin('fullscreen')}]:[])]},
 {id:'walk',label:'Walkthrough',items:[{label:'Basic Walkthrough',tip:'The essentials, in the real app',run:()=>window.vpWalkthrough&&vpWalkthrough.start('basic')},{label:'Full Walkthrough',tip:'Every part of vPresenter, chapter by chapter',run:()=>window.vpWalkthrough&&vpWalkthrough.start('full')}]},
 {id:'help',label:'Help',items:[{label:'About vPresenter',run:vpmAbout},{label:'Credits',run:vpmCredits},{label:window.vpUpdate?vpUpdate.menuLabel():'Check for Updates\u2026',hint:window.vpUpdate?vpUpdate.menuHint():'',run:()=>window.vpUpdate?vpUpdate.open(true):vpmSoon('vpmUpdates','vPRESENTER UPDATE','Updates')},{label:'Documentation',run:()=>vpmSoon('vpmDocs','DOCUMENTATION','Documentation')},{label:'How to Use vPresenter',run:()=>vpmSoon('vpmHowTo','HOW TO USE vPRESENTER','How to use vPresenter')}]}]}
function vpmItems(list,panel){panel.innerHTML='';list=list.filter(it=>it==='-'||!it.if||it.if());while(list[list.length-1]==='-')list.pop();list.forEach(it=>{if(it==='-'){let s=document.createElement('div');s.className='vpm-sep';s.setAttribute('role','separator');panel.append(s);return}
 let b=document.createElement('button');b.type='button';b.className='vpm-item'+(it.sub?' vpm-has-sub':'');b.setAttribute('role',it.on?'menuitemcheckbox':'menuitem');b.tabIndex=-1;
 let key=it.cmd&&window.vpKeyLabel?vpKeyLabel(it.cmd):'',off=it.off&&it.off();if(off)b.disabled=true;if(it.on)b.setAttribute('aria-checked',String(!!it.on()));if(it.tip)b.title=it.tip;
 b.innerHTML='<span class="vpm-check">'+(it.on&&it.on()?'✓':'')+'</span><span class="vpm-label">'+vpmEsc(it.label)+(it.hint?' <i>'+vpmEsc(it.hint)+'</i>':'')+'</span>'+
  (it.swatch?'<span class="vpm-swatch" role="button" title="'+vpmEsc(it.swatchTip||'')+'" style="background:'+vpmEsc(it.swatch())+'"></span>':'')+
  (it.web?'<span class="vpm-web" role="button" title="'+vpmEsc(it.webTip||'')+'" aria-label="'+vpmEsc(it.webTip||'')+'"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/><path d="M1.8 8h12.4M8 1.7c1.9 1.8 2.8 3.9 2.8 6.3S9.9 12.5 8 14.3M8 1.7C6.1 3.5 5.2 5.6 5.2 8s.9 4.5 2.8 6.3"/></svg></span>':'')+(it.dot?'<span class="vpm-dot'+(it.dot()?' on':'')+'" title="'+(it.dot()?it.dot()+' connected':'Not connected')+'"></span>':'')+
  '<span class="vpm-key">'+vpmEsc(key)+'</span><span class="vpm-arrow">'+(it.sub?'›':'')+'</span>';
 if(it.cmd)b.dataset.vpkCmd=it.cmd;b.__vpm=it;panel.append(b);if(it.sub){let sp=document.createElement('div');sp.className='vpm-panel vpm-subpanel';sp.setAttribute('role','menu');sp.setAttribute('aria-label',it.label);vpmItems(it.sub,sp);vpmLayer.append(sp);b.__sub=sp;b.setAttribute('aria-haspopup','true');b.setAttribute('aria-expanded','false')}})}
function vpmPlace(panel,anchor,side){panel.classList.add('open');let r=anchor.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight,W=innerWidth,H=innerHeight,x,y;
 if(side){x=r.right-2;if(x+w>W-4)x=Math.max(4,r.left-w+2);y=Math.min(r.top-5,H-h-4)}else{x=Math.min(r.left,W-w-4);y=r.bottom+2}
 panel.style.left=Math.max(4,Math.round(x))+'px';panel.style.top=Math.max(4,Math.round(y))+'px'}
function vpmCloseSubs(panel){panel.querySelectorAll('.vpm-item.vpm-sub-open').forEach(b=>{b.classList.remove('vpm-sub-open');b.setAttribute('aria-expanded','false');b.__sub.classList.remove('open');vpmCloseSubs(b.__sub)});panel.__active=null}
function vpmClose(){clearTimeout(vpmAimTimer);if(!vpmTop)return;let t=vpmTop;vpmTop=null;t.classList.remove('open');t.querySelector('.vpm-title').setAttribute('aria-expanded','false');vpmLayer.innerHTML='';vpmLayer.classList.remove('on')}
function vpmOpenTop(top,focusFirst){if(vpmTop===top)return;vpmClose();vpmTop=top;top.classList.add('open');let title=top.querySelector('.vpm-title');title.setAttribute('aria-expanded','true');
 let def=vpmModel().find(m=>m.id===top.dataset.menu),panel=document.createElement('div');panel.className='vpm-panel vpm-root';panel.setAttribute('role','menu');panel.setAttribute('aria-label',def.label);vpmLayer.append(panel);vpmItems(def.items,panel);vpmLayer.classList.add('on');vpmPlace(panel,title,false);
 if(focusFirst)panel.querySelector('.vpm-item:not(:disabled)')?.focus()}
function vpmActivate(b,focusSub){let panel=b.parentElement;if(panel.__active===b){if(focusSub&&b.__sub)b.__sub.querySelector('.vpm-item:not(:disabled)')?.focus();return}vpmCloseSubs(panel);panel.__active=b;
 if(b.__sub&&!b.disabled){b.classList.add('vpm-sub-open');b.setAttribute('aria-expanded','true');vpmPlace(b.__sub,b,true);if(focusSub)b.__sub.querySelector('.vpm-item:not(:disabled)')?.focus()}}
function vpmRun(b){let it=b.__vpm;if(!it||b.disabled)return;if(it.sub){vpmActivate(b,true);return}if(document.body.classList.contains('vp-map-mode'))return;/* MAP MODE: menu commands get keys, nothing runs */vpmClose();setTimeout(()=>{try{if(it.run)it.run();else if(it.cmd&&VPK_BY[it.cmd])VPK_BY[it.cmd].run()}catch(e){console.error(e);msg(e.message||'That did not work.')}},0)}
/* Triangle rule. p0 = where the pointer was a moment ago, p = now; the open submenu's near edge gives the other two
   corners. Pointer inside that triangle = on its way to the submenu: the item under it is not opened yet. */
function vpmTowards(panel){let a=panel.__active,sub=a&&a.__sub;if(!sub||!sub.classList.contains('open')||vpmMouse.length<2)return false;let p=vpmMouse[vpmMouse.length-1],p0=vpmMouse[0],r=sub.getBoundingClientRect(),right=r.left>=a.getBoundingClientRect().left,x=right?r.left:r.right,
 A={x,y:r.top-6},B={x,y:r.bottom+6},sign=(p1,p2,p3)=>(p1.x-p3.x)*(p2.y-p3.y)-(p2.x-p3.x)*(p1.y-p3.y),d1=sign(p,p0,A),d2=sign(p,A,B),d3=sign(p,B,p0);
 if(Math.hypot(p.x-p0.x,p.y-p0.y)<1)return true;return!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))}
function vpmHover(b){clearTimeout(vpmAimTimer);let panel=b.parentElement;if(panel.__active===b)return;
 if(vpmTowards(panel)){vpmAimTimer=setTimeout(()=>{let under=document.elementFromPoint(vpmMouse.at(-1).x,vpmMouse.at(-1).y)?.closest('.vpm-item');if(under===b)vpmHover(b)},140);return}
 vpmActivate(b,false);if(document.activeElement?.closest?.('.vpm-panel'))b.focus()}
function vpmKey(e){if(!vpmTop||document.body.classList.contains('vp-map-mode'))return false;let k=e.key,cur=document.activeElement?.closest?.('.vpm-item'),panel=cur?cur.parentElement:vpmLayer.querySelector('.vpm-root'),items=[...panel.querySelectorAll(':scope>.vpm-item:not(:disabled)')],i=items.indexOf(cur);
 let tops=[...vpmBar.querySelectorAll('.vpm-top')],ti=tops.indexOf(vpmTop),root=panel.classList.contains('vpm-root');
 if(k==='Escape'){if(!root){let parent=[...vpmLayer.querySelectorAll('.vpm-item')].find(x=>x.__sub===panel);vpmCloseSubs(parent.parentElement);parent.focus()}else{let t=vpmTop.querySelector('.vpm-title');vpmClose();t.focus()}}
 else if(k==='ArrowDown')(items[(i+1)%items.length]||items[0])?.focus();else if(k==='ArrowUp')(items[(i-1+items.length)%items.length]||items.at(-1))?.focus();
 else if(k==='ArrowRight'){if(cur&&cur.__sub)vpmActivate(cur,true);else vpmOpenTop(tops[(ti+1)%tops.length],true)}
 else if(k==='ArrowLeft'){if(!root){let parent=[...vpmLayer.querySelectorAll('.vpm-item')].find(x=>x.__sub===panel);vpmCloseSubs(parent.parentElement);parent.focus()}else vpmOpenTop(tops[(ti-1+tops.length)%tops.length],true)}
 else if(k==='Enter'||k===' '){if(cur)vpmRun(cur)}else if(k==='Tab'){vpmClose()}else if(/^F\d+$/.test(k)){vpmClose();return false}
 e.preventDefault();e.stopImmediatePropagation();return true}
/* ---------- window buttons ---------- */
let vpmWinState={maximized:true,fullscreen:false};
const VPM_WIN_IC={min:'<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M0 5.5h10" stroke="currentColor" stroke-width="1"/></svg>',max:'<svg viewBox="0 0 10 10" aria-hidden="true"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="currentColor"/></svg>',
 restore:'<svg viewBox="0 0 10 10" aria-hidden="true"><rect x=".5" y="2.5" width="7" height="7" fill="none" stroke="currentColor"/><path d="M2.5 2.5V.5h7v7h-2" fill="none" stroke="currentColor"/></svg>',
 exitfs:'<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3.5 .5v3h-3M6.5 .5v3h3M3.5 9.5v-3h-3M6.5 9.5v-3h3" fill="none" stroke="currentColor"/></svg>',close:'<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" stroke-width="1.05"/></svg>'};
function vpmWinPaint(){let b=document.querySelector('.vpm-win [data-win="maximize"]');if(!b)return;let fs=!!vpmWinState.fullscreen,mx=!!vpmWinState.maximized;b.innerHTML=fs?VPM_WIN_IC.exitfs:mx?VPM_WIN_IC.restore:VPM_WIN_IC.max;let t=fs?'Exit full screen':mx?'Restore down':'Maximize';b.title=t;b.setAttribute('aria-label',t);document.documentElement.classList.toggle('vp-fullscreen',fs)}
function vpmWin(a){if(!VPM_DESK)return;window.vpDesktop.win.action(a).then(s=>{if(s){vpmWinState=s;vpmWinPaint()}},()=>{})}
/* ---------- performance check ---------- */
const vpmPct=(a,b)=>b>0?Math.max(0,Math.min(100,a/b*100)):null,vpmGB=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GB':Math.round(n/1048576)+' MB';
function vpmLevel(el,v,warn,bad,low){el.classList.toggle('warn',v!==null&&(low?v<warn&&v>=bad:v>=warn&&v<bad));el.classList.toggle('bad',v!==null&&(low?v<bad:v>=bad))}
function vpmFpsLoop(t){if(!vpmPerfOn){vpmFps.raf=0;return}vpmFps.n++;if(!vpmFps.t)vpmFps.t=t;if(t-vpmFps.t>=1000){vpmFps.v=Math.round(vpmFps.n*1000/(t-vpmFps.t));vpmFps.n=0;vpmFps.t=t}vpmFps.raf=requestAnimationFrame(vpmFpsLoop)}
/* the graphics chip (2.0): High-Performance Graphics in the Settings menu, on computers with two */
let vpmGpu=null;if(VPM_DESK&&window.vpDesktop.gpu)window.vpDesktop.gpu().then(g=>{vpmGpu=g},()=>{});
async function vpmGpuToggle(){if(!vpmGpu||!window.vpDesktop.setGpu)return;let to=vpmGpu.next==='saving'?'performance':'saving';try{vpmGpu=await window.vpDesktop.setGpu(to)}catch(e){msg('Could not save the graphics setting.');return}
 msg(to==='performance'?'vPresenter will draw on the faster graphics chip the next time it starts.':'Windows will choose the graphics chip (power saving) the next time vPresenter starts.')}
async function vpmPerfTick(){if(!vpmPerfOn)return;let box=document.querySelector('.vpm-perf');if(!box)return;let p=null;try{p=VPM_DESK&&window.vpDesktop.perf?await window.vpDesktop.perf():null}catch(e){}
 let mem=performance.memory,set=(k,v,txt,tip,warn,bad,low)=>{let el=box.querySelector('[data-p="'+k+'"]');el.querySelector('b').textContent=txt;el.title=tip;vpmLevel(el,v,warn,bad,low)};
 if(p){set('cpu',p.cpu,Math.round(p.cpu)+'%','CPU: vPresenter uses '+p.cpu.toFixed(1)+'% of the processor ('+p.processes+' processes)',60,85);
  let r=vpmPct(p.ram,p.ramTotal);set('ram',r,Math.round(r)+'%','RAM: '+vpmGB(p.ram)+' of '+vpmGB(p.ramTotal),60,85);
  let card=p.vram>0&&p.vramTotal>0,v=p.vram===null?null:card?vpmPct(p.vram,p.vramTotal):vpmPct(p.shared||0,p.sharedTotal);
  set('vram',v,v===null?'…':Math.round(v)+'%',v===null?'VRAM: reading the graphics memory (first reading after a few seconds; unknown on Windows in other languages)':(card?'VRAM: '+vpmGB(p.vram)+' of '+vpmGB(p.vramTotal)+' on the graphics card':'GPU memory: '+vpmGB(p.shared||0)+' of '+vpmGB(p.sharedTotal)+' shared (integrated graphics has no video memory of its own)')+(p.gpu?'\nGraphics: '+p.gpu:''),60,85)}
 else{set('cpu',null,'—','CPU: only in the desktop app',60,85);let r=mem?vpmPct(mem.usedJSHeapSize,mem.jsHeapSizeLimit):null;set('ram',r,r===null?'—':Math.round(r)+'%','RAM: page memory only (browser version)',60,85);set('vram',null,'—','VRAM: only in the desktop app',60,85)}
 set('fps',vpmFps.v,String(vpmFps.v||'…'),'FPS: frames per second drawn by this window',50,30,true);
 let o=window.vpPerfOut,out=box.querySelector('[data-p="out"]'),fresh=o&&Date.now()-o.at<2500;out.hidden=!fresh;if(fresh){out.querySelector('b').textContent=String(o.fps);out.title='FPS of the Project Output window';vpmLevel(out,o.fps,50,30,true)}}
function vpmPerf(on){vpmPerfOn=!!on;window.vpPerfOn=vpmPerfOn;S.showPerf=vpmPerfOn;let box=document.querySelector('.vpm-perf');if(box)box.hidden=!vpmPerfOn;clearInterval(vpmPerfTimer);
 if(vpmPerfOn){vpmFps={n:0,t:0,v:0,raf:0};vpmFps.raf=requestAnimationFrame(vpmFpsLoop);vpmPerfTick();vpmPerfTimer=setInterval(vpmPerfTick,1000)}else{cancelAnimationFrame(vpmFps.raf);window.vpPerfOut=null}
 try{save()}catch(e){}}
window.vpPerf=vpmPerf;
/* Project Output reports its own frame rate to the main window while the check is on. */
if(typeof isOutputWindow!=='undefined'&&isOutputWindow&&!isChromaWindow&&!(typeof isVJOutput!=='undefined'&&isVJOutput)){let n=0,t0=0,last=0;const loop=t=>{let on=false;try{on=!!(window.opener&&window.opener.vpPerfOn)}catch(e){}if(on){n++;if(!t0)t0=t;if(t-t0>=1000){let fps=Math.round(n*1000/(t-t0));n=0;t0=t;try{window.opener.vpPerfOut={fps,at:Date.now()}}catch(e){}}}else{n=0;t0=0}requestAnimationFrame(loop)};requestAnimationFrame(loop)}
/* ---------- build ---------- */
(function(){if(!VP141.ui)return;let head=document.querySelector('.app-header');if(!head)return;
 document.documentElement.classList.add('vpm-on');if(VPM_DESK)document.documentElement.classList.add('vp-frameless');
 vpmBar=document.createElement('nav');vpmBar.className='vpm-bar';vpmBar.setAttribute('role','menubar');vpmBar.setAttribute('aria-label','Menu');
 vpmBar.innerHTML=vpmModel().map(m=>'<div class="vpm-top" data-menu="'+m.id+'"><button type="button" class="vpm-title vpm-x" role="menuitem" aria-haspopup="true" aria-expanded="false">'+m.label+'</button></div>').join('');
 head.querySelector('.brand-lockup').after(vpmBar);
 let drag=document.createElement('div');drag.className='vpm-drag';vpmBar.after(drag);
 let perf=document.createElement('div');perf.className='vpm-perf';perf.hidden=true;perf.setAttribute('role','status');perf.setAttribute('aria-label','Performance check');
 perf.innerHTML=['cpu:CPU','ram:RAM','vram:VRAM','fps:FPS','out:OUT'].map(x=>{let[k,l]=x.split(':');return'<span class="vpm-p" data-p="'+k+'"'+(k==='out'?' hidden':'')+'>'+l+' <b>…</b></span>'}).join('');
 perf.addEventListener('click',()=>vpmPerf(false));drag.after(perf);
 if(VPM_DESK){let w=document.createElement('div');w.className='vpm-win';w.innerHTML='<button type="button" class="vpm-x" data-win="minimize" title="Minimize" aria-label="Minimize">'+VPM_WIN_IC.min+'</button><button type="button" class="vpm-x" data-win="maximize"></button><button type="button" data-win="close" class="vpm-close vpm-x" title="Close" aria-label="Close">'+VPM_WIN_IC.close+'</button>';
  w.addEventListener('click',e=>{let b=e.target.closest('[data-win]');if(b)vpmWin(b.dataset.win)});head.append(w);vpmWinPaint();
  window.vpDesktop.win.onState(s=>{if(s){vpmWinState=s;vpmWinPaint()}});window.vpDesktop.win.action('state').then(s=>{if(s){vpmWinState=s;vpmWinPaint()}},()=>{})}
 vpmLayer=document.createElement('div');vpmLayer.className='vpm-layer';document.body.append(vpmLayer);
 vpmBar.addEventListener('click',e=>{let t=e.target.closest('.vpm-top');if(!t)return;if(vpmTop===t)vpmClose();else vpmOpenTop(t,e.detail===0)});
 vpmBar.addEventListener('mouseover',e=>{let t=e.target.closest('.vpm-top');if(t&&vpmTop&&vpmTop!==t)vpmOpenTop(t,false)});
 vpmBar.addEventListener('keydown',e=>{let t=e.target.closest('.vpm-top');if(!t)return;if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){e.preventDefault();e.stopImmediatePropagation();vpmOpenTop(t,true)}});
 vpmLayer.addEventListener('mouseover',e=>{let b=e.target.closest('.vpm-item');if(b)vpmHover(b)});
 vpmLayer.addEventListener('click',e=>{let sw=e.target.closest('.vpm-swatch'),wb=e.target.closest('.vpm-web'),b=e.target.closest('.vpm-item');if(sw&&b&&b.__vpm.swatchRun){vpmClose();b.__vpm.swatchRun();return}if(wb&&b&&b.__vpm.web){vpmClose();b.__vpm.web();return}if(b)vpmRun(b)});
 document.addEventListener('mousemove',e=>{vpmMouse.push({x:e.clientX,y:e.clientY});if(vpmMouse.length>4)vpmMouse.shift()},{passive:true});
 document.addEventListener('pointerdown',e=>{if(vpmTop&&!e.target.closest('.vpm-layer,.vpm-bar'))vpmClose()},true);
 window.addEventListener('blur',vpmClose);window.addEventListener('resize',vpmClose);
 window.addEventListener('keydown',e=>{if(vpmTop)vpmKey(e)},true);
 let lk=window.vpLyricKey;if(typeof lk==='function')window.vpLyricKey=function(e){if(vpmTop)return false;return lk.apply(this,arguments)};
 /* keyboard commands for the new menu items */
 if(typeof vpkAdd==='function'){const P='PROJECT & APP',O='OUTPUTS';
  if(VPK_BY['output.overlay'])VPK_BY['output.overlay'].label='Lyrics Output (OBS / vMix)';
  vpkAdd('output.chroma',O,'Chroma Output','any',null,()=>window.vpOpenChroma&&vpOpenChroma());
  vpkAdd('output.subtitle',O,'Chroma Output subtitle mode (G) on / off','any',null,()=>window.vpToggleSubtitle&&vpToggleSubtitle());
  vpkAdd('output.subtitleMirror',O,'Subtitles: Mirror presentation on / off','any',null,()=>window.vpSubMirror&&vpSubMirror());
  Object.assign(VPK_BY['output.subtitleMirror'],{get:()=>!!S.subMirror,set:v=>window.vpSubMirror&&vpSubMirror(!!v)});
  vpkAdd('output.vj',O,'VJ Loop Output','any',null,()=>window.vpOpenVJOutput&&vpOpenVJOutput());
  vpkAdd('output.subtitleOut',O,'Subtitle Output (OBS / vMix)','any',null,()=>window.vpOpenSubtitleOutput&&vpOpenSubtitleOutput());
  vpkAdd('control.wireless',O,'Wireless Control','any',null,()=>window.vpOpenControl&&vpOpenControl());
  vpkAdd('settings.midi',P,'MIDI Shortcuts','any',null,()=>window.vpOpenMidi&&vpOpenMidi());
  vpkAdd('settings.midiMap',P,'MIDI map mode (click a control, use the controller)','any',null,()=>window.vpMidiMap&&vpMidiMap(!document.body.classList.contains('vp-midimap')));
  vpkAdd('project.manager',P,'Project Manager','any','Shift+KeyP',()=>{let pm=window.vpPlaylistManager;if(pm)pm.isOpen()?pm.close():pm.open()});
  vpkAdd('project.new',P,'New playlist','any',null,vpmNewPlaylist);
  vpkAdd('project.library',P,'vPresenter Library (playlists)','any',null,()=>window.vpLibrary&&vpLibrary.open());
  vpkAdd('show.performance',P,'Performance check on / off','any',null,()=>vpmPerf(!vpmPerfOn));
  if(VPM_DESK)vpkAdd('show.fullscreen',P,'Full screen','any','F11',()=>vpmWin('fullscreen'));
  try{vpkApplied()}catch(e){}}
 if(S.showPerf)vpmPerf(true);
 /* MAP MODE: a menu item with a command can be clicked and given a key like any control; the key it shows follows */
 if(typeof vpkBadges==='function'){let vb=vpkBadges;vpkBadges=function(){let r=vb.apply(this,arguments);document.querySelectorAll('.vpm-layer .vpm-item[data-vpk-cmd]').forEach(b=>{let k=b.querySelector('.vpm-key');if(k)k.textContent=window.vpKeyLabel?vpKeyLabel(b.dataset.vpkCmd):''});return r}}})();

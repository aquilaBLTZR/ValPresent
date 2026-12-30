/* ===== 2.0 SCREEN OUTPUT: Project Output / VJ Loop Output straight on a screen (an LED wall, a projector, a TV), the
   way vMix's External Output and OBS's Fullscreen Projector send outputs to screens: Output > Project Output to Screen
   lists the screens; the output then fills the one picked, with no window around it (electron/screens.cjs: no frame,
   not in the taskbar, never takes the focus, always on top there) and no mouse pointer. Off in the same list.
   One Project Output at a time: while it is on a screen, Project Output (Shift+F) does not open a second one.
   When the screen goes away the output waits, hidden, and comes back on it when it returns. vPresenter's drawing keeps
   time with the main (primary) screen, so a screen with another refresh rate is marked: loops judder there.
   Desktop app only (vpDesktop.screens). ===== */
(function(){
 /* output page on a screen: no mouse pointer */
 if(typeof isOutputWindow!=='undefined'&&isOutputWindow){if(queryParams.get('screen')==='1')document.documentElement.classList.add('vp-screen-out');return}
 const D=window.vpDesktop;if(!VP141.ui||!D||!D.screens)return;
 const KIND={project:'Project Output',vjloop:'VJ Loop Output',scroll:'Scrolling Output'};
 let st=null,noteTimer=0;
 function note(t,ms){let el=$('#toast');if(!el){msg(t);return}el.textContent=t;el.classList.add('show');clearTimeout(noteTimer);noteTimer=setTimeout(()=>el.classList.remove('show'),ms||6000)}
 const differs=d=>!!(st&&d&&!d.primary&&d.hz&&st.primaryHz&&Math.abs(d.hz-st.primaryHz)>1);
 const rateText=d=>d.name+' runs at '+d.hz+' Hz and the main screen ('+st.primaryName+') at '+st.primaryHz+' Hz. vPresenter keeps time with the main screen, so loops can judder on '+d.name+'. Set both to the same rate in Windows: Settings > System > Display > Advanced display.';
 function set(s){if(!s||!Array.isArray(s.displays))return;st=s;window.vpScreens=s;
  let ev=s.event,k=s.kind,name=s.name;
  if(ev==='lost'&&KIND[k])note(KIND[k]+' is waiting: '+name+' is not connected. It comes back on that screen when it returns.',8000);
  else if(ev==='back'&&KIND[k])note(KIND[k]+' is back on '+name+'.',4000);
  else if(ev==='guard')note('vPresenter’s window cannot go onto '+name+': an output fills that screen.',5000)}
 D.screens.onStatus(set);D.screens.status().then(set,()=>{});
 /* one output of each kind: while it is on a screen, its ordinary window does not open */
 window.vpScreenBusy=function(kind){let o=st&&st.outputs&&st.outputs[kind];if(!o)return false;
  note(KIND[kind]+' is on '+o.name+(o.waiting?' (waiting for it to come back)':'')+'. To open it as a window, turn that off first: Output > '+KIND[kind]+' to Screen > Off.',6000);return true};
 window.vpScreenSend=async function(kind,id){if(!KIND[kind])return false;
  let r=null;try{r=await D.screens.send(kind,id)}catch(e){r=null}
  if(!r||!r.ok){note((r&&r.why)||'Could not use that screen.',5000);return false}
  /* a new name each time: a window just closed by the desktop app may still hold the old one for a moment */
  if(!r.moved){if(kind==='scroll')window.vpScroller?.set(true);let w=window.open(kind==='scroll'?vpScrollPage()+'&screen=1':location.pathname+'?output=1'+(kind==='vjloop'?'&vj=1':'')+'&v=zoom100&screen=1',({vjloop:'VPresenterVJLoopScreen',scroll:'VPresenterScrollScreen'}[kind]||'VPresenterProjectScreen')+Date.now(),'popup=yes,width=640,height=360');
   if(!w){note('Could not open '+KIND[kind]+' on '+r.name+'.',5000);return false}
   setTimeout(publishOutput,250)}
  let d=st&&st.displays.find(x=>x.id===Number(id));
  S.screenOut={...(S.screenOut&&typeof S.screenOut==='object'?S.screenOut:{}),[kind]:{id:Number(id),label:d?d.label:'',name:r.name}};save();
  if(d&&differs(d))note(KIND[kind]+' is on '+r.name+'. '+rateText(d),10000);
  else note(KIND[kind]+' is on '+r.name+'.',3000);
  return true};
 window.vpScreenOff=async function(kind){try{set(await D.screens.off(kind))}catch(e){}};
 /* Output menu: the screens, the one in use ticked, Off */
 window.vpScreenMenu=function(kind){let s=st||{displays:[],outputs:{}},o=s.outputs&&s.outputs[kind],last=S.screenOut&&S.screenOut[kind];
  let items=s.displays.map(d=>{let other=d.output&&d.output!==kind,warn=differs(d);
   return{label:d.name,hint:d.w+' × '+d.h+' · '+d.hz+' Hz'+(warn?' ⚠':'')+(!o&&last&&(last.id===d.id||(last.label&&last.label===d.label))?' · last used':''),
    on:()=>!!o&&!o.waiting&&o.id===d.id,off:()=>d.controls||other,
    tip:d.controls?'vPresenter’s controls are on this screen.':other?KIND[d.output]+' is on this screen.':warn?rateText(d):'Show '+KIND[kind]+' on '+d.name+', filling the screen.',
    run:()=>{if(!(o&&!o.waiting&&o.id===d.id))window.vpScreenSend(kind,d.id)}}});
  if(o&&o.waiting)items.push({label:o.name,hint:'not connected, waiting',on:()=>true,off:()=>true,tip:KIND[kind]+' comes back on '+o.name+' when it is connected again.'});
  if(!items.length)items.push({label:'No screens found',off:()=>true});
  if(kind==='scroll'){items.push('-',{label:'Off',on:()=>!o,run:()=>window.vpScreenOff(kind)});return items}/* it takes the screen's own shape */
  /* the picture's shape on the screen: kept (black bars) or stretched over the whole screen, for an LED processor that
     scales the whole picture onto the wall (a square wall: Square LED or a custom size in Output Settings) */
  let r=S.resolution||{},fixed=r.preset&&r.preset!=='auto',shape=fixed?r.w+' \u00d7 '+r.h:'16:9, follows the window';
  items.push('-',{label:'Keep Its Shape',hint:'black bars',on:()=>S.outStretch!==true,run:()=>window.vpScreenStretch(false),tip:'The picture keeps its shape ('+shape+'); black bars where the screen\u2019s shape differs.'},
   {label:'Stretch to Fill',hint:fixed?'':'pick a size first',on:()=>S.outStretch===true,off:()=>!fixed,run:()=>window.vpScreenStretch(true),tip:fixed?'The '+shape+' picture is stretched over the whole screen. For an LED processor that scales the whole picture onto the wall (for example a square wall: Square LED), which puts the shape back.':'Pick the picture\u2019s size first (Picture Size\u2026): with the window\u2019s own shape there is nothing to stretch.'},
   {label:'Picture Size\u2026',hint:shape,run:()=>$('#outputSettings').click(),tip:'Output Settings: the picture\u2019s size and shape (Square LED, Ultra-wide LED, Custom\u2026).'});
  items.push('-',{label:'Off',on:()=>!o,run:()=>window.vpScreenOff(kind)});
  return items};
 window.vpScreenOn=kind=>!!(st&&st.outputs&&st.outputs[kind]);
 window.vpScreenStretch=function(on){S.outStretch=on===true;outputSettingsChanged();note(on?'Stretch to Fill: the picture fills the whole screen.':'Keep Its Shape: black bars where the screen\u2019s shape differs.',3000)};
})();

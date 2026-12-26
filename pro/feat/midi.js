/* ===== 2.0 MIDI SHORTCUTS (Settings > MIDI Shortcuts): a MIDI controller runs the same commands as the keyboard
   shortcuts (registry VPK), and its faders / knobs set the layer opacity in LAYERS.
   First the controller is detected and the operator confirms it (S.midi.device, by name: port ids change between
   sessions); then each command is learned from the next message of that controller (S.midi.map[commandId]).
   What a control sends is worked out while learning:
     Note (pads, keys)                fires on note on
     Program Change (foot switches)   fires on every message
     CC button  (on, then 0 on release)   fires on press
     CC toggle  (on, and 0 on the next press)  fires on every press
     CC fader / knob (0-127)          a command fires when it passes the middle; a fader target follows it
     CC encoder (endless knob: 1/127 or 63/65 steps)  a command fires per step in the learned direction; a fader
                                      target moves 1% a step
     Pitch bend (14-bit faders)       like a fader
   The kind of a CC control can be changed by hand in the list. One control drives one command per layout (like the
   number keys: a pad can play loop 1 in SINGLE and column 1 in LAYERS).
   2.0.1: commands that are on or off (Flash, Blackout, Strobe, effects off, bypass, solo, show / hide lyrics: get / set on
   the VPK command) follow how the control works, as the controller is set up (pad modes NOTE / CC MOMENTARY / CC TOGGLE /
   PROG CHANGE):
     Note                     press once: the command runs (Flash flashes once, Blackout switches)
     CC button (Hold)         on while held, back when let go (vpmiHeld keeps the state from before)
     CC toggle                follows the control: on, then off at the next press (a control that always sends the same
                              value switches at each press)
     CC fader / knob          on above the middle, off below
     Program Change           runs its command; a Program Change set to no command plays the column (LAYERS) or loop
                              (SINGLE) of its number (S.midi.pcPlay, on unless turned off in the dialog)
   2.0.4: what an on / off command does is chosen per control in the list, for pads that send Notes too (most pads do):
     Press (note / press)     each press runs the command once (Flash flashes once, Blackout switches)
     Hold (hold / btn)        on while the pad is down, back to how it was when it is let go (a manual flash)
     Toggle (tog)             follows the pad's own on / off (a pad in toggle mode: on at one press, off at the next)
   Learning finds it: a pad still held down 0.6 s after it was pressed is learned as Hold (so: LEARN, then hold the pad);
   Flash is Hold by default (its pulse is a key or a Press). A CC that sends one value and nothing more is given 4 s to send
   its 0 (a long hold) before it counts as a toggle. Held states go back when the controller goes away. ===== */
const VPMI_FADERS=[{id:'fader.sel.opacity',label:'Selected layer opacity'},...Array.from({length:8},(_,i)=>({id:'fader.L'+(i+1)+'.opacity',label:'Layer '+(i+1)+' opacity'}))];
const VPMI_KINDS=[['press','Press (once)'],['btn','Hold (momentary)'],['tog','Toggle (press on, press off)'],['abs','Fader / knob'],['rel2','Encoder (1 / 127)'],['relB','Encoder (63 / 65)']];
/* 2.0.4: a Note on an on / off command: Press, Hold or Toggle; Flash is learned as Hold */
const VPMI_NOTE_KINDS=[['note','Press (once)'],['hold','Hold (on while pressed)'],['tog','Toggle (pad set to toggle)']],VPMI_HOLD=new Set(['fx.flash']);
const vpmiOnOff=id=>!!(VPK_BY[id]&&VPK_BY[id].get&&VPK_BY[id].set);
let vpmiHoldWatch=null;
let vpmiAccess=null,vpmiAsked=false,vpmiErr='',vpmiModal=null,vpmiStep='',vpmiLearnState=null,vpmiGroup='',vpmiQuery='',vpmiSaveT=0,vpmiFRaf=0;
const vpmiFake=new Map(),vpmiLast=new Map(),vpmiSeen=new Map(),vpmiFQ=new Map(),vpmiHeld=new Map();
function vpmiOk(){return!(typeof isOutputWindow!=='undefined'&&(isOutputWindow||isChromaWindow))&&!(typeof isOverlayPage!=='undefined'&&isOverlayPage)}
function vpmiState(){if(!S.midi||typeof S.midi!=='object')S.midi={device:'',map:{}};if(typeof S.midi.device!=='string')S.midi.device='';if(!S.midi.map||typeof S.midi.map!=='object')S.midi.map={};return S.midi}
function vpmiIsFader(id){return id.startsWith('fader.')}
function vpmiLabel(id){return vpmiIsFader(id)?(VPMI_FADERS.find(f=>f.id===id)?.label||id):(VPK_BY[id]?.label||id)}
function vpmiCtx(id){return vpmiIsFader(id)?'layers':(VPK_BY[id]?.ctx||'any')}
/* the controllers: real ports plus test devices (the break tests have no MIDI hardware) */
function vpmiInputs(){let list=[];if(vpmiAccess)for(const i of vpmiAccess.inputs.values())if(i.state!=='disconnected')list.push({name:i.name||'MIDI device',maker:i.manufacturer||''});
 for(const n of vpmiFake.keys())if(!list.some(x=>x.name===n))list.push({name:n,maker:'Test device'});return list}
function vpmiParse(d){if(!d||d.length<2)return null;let st=d[0]&0xf0,ch=d[0]&15;
 if(st===0x90)return{t:'n',ch,n:d[1],v:d[2]||0};if(st===0x80)return{t:'n',ch,n:d[1],v:0};
 if(st===0xb0)return{t:'c',ch,n:d[1],v:d[2]||0};if(st===0xc0)return{t:'p',ch,n:d[1],v:127};
 if(st===0xe0)return{t:'b',ch,n:0,v:(((d[2]||0)<<7)|d[1])/16383*127};return null}
function vpmiMsgText(p){let c=' · ch '+(p.ch+1);return p.t==='n'?'Note '+p.n+(p.v?'':' off')+c:p.t==='p'?'Program '+(p.n+1)+c:p.t==='b'?'Pitch bend '+Math.round(p.v)+c:'CC '+p.n+' = '+p.v+c}
function vpmiMapText(m,short){if(!m||!m.k)return'';let [t,ch,n]=m.k.split(':'),c=' · ch '+(+ch+1);
 if(t==='n')return'Note '+n+c;if(t==='p')return'Program '+(+n+1)+c;if(t==='b')return'Pitch bend'+c;
 let kind={press:'press',btn:'momentary',tog:'toggle',abs:'fader',rel2:'encoder',relB:'encoder'}[m.s]||'';if(short||!kind)return'CC '+n+c;
 return'CC '+n+' · '+kind+(m.s==='rel2'||m.s==='relB'?(m.dir<0?' ⟲':' ⟳'):'')+c}
function vpmiListen(){if(!vpmiAccess)return;for(const i of vpmiAccess.inputs.values())i.onmidimessage=e=>vpmiIn(i.name||'MIDI device',e.data)}
function vpmiRequest(){if(vpmiAccess||vpmiAsked)return Promise.resolve(vpmiAccess);vpmiAsked=true;
 if(!navigator.requestMIDIAccess){vpmiErr='This browser has no MIDI. Use the vPresenter desktop app.';return Promise.resolve(null)}
 return navigator.requestMIDIAccess({sysex:false}).then(a=>{vpmiAccess=a;vpmiErr='';vpmiListen();a.onstatechange=()=>{vpmiListen();if(!vpmiInputs().some(i=>i.name===vpmiState().device))vpmiReleaseAll();vpmiPaint()};vpmiPaint();return a},
  e=>{vpmiErr='MIDI is not available'+(e&&e.message?': '+e.message:'.');vpmiAsked=false;vpmiPaint();return null})}
/* 2.0.4: every command held down by a pad goes back (the controller went away: its release will never come) */
function vpmiReleaseAll(){for(const [id,h] of [...vpmiHeld]){vpmiHeld.delete(id);try{VPK_BY[id]?.set(h.was)}catch(e){}}for(const k of [...vpmiLast.keys()])vpmiLast.delete(k)}
/* a control let go: what it holds goes back (vpmiHeld: id → {was, k}); runs before learning and the keyboard editor's
   stop, so a pad let go there never leaves Flash or Blackout on */
function vpmiLetGo(k){for(const [id,h] of [...vpmiHeld])if(h.k===k){vpmiHeld.delete(id);try{VPK_BY[id]?.set(h.was)}catch(e){console.error('MIDI',id,e)}}}
/* one message from a controller */
function vpmiIn(dev,data){let p=vpmiParse(data);if(!p)return;let first=!vpmiSeen.has(dev),k=p.t+':'+p.ch+':'+p.n,prev=vpmiLast.get(dev+'|'+k);vpmiLast.set(dev+'|'+k,p.v);
 if(!(p.t==='n'&&!p.v))vpmiSeen.set(dev,{text:vpmiMsgText(p),t:Date.now()});
 let M=vpmiState();vpmiActivity(dev,k,first);
 if(dev!==M.device)return;
 if(!(p.v>0)&&vpmiHeld.size)vpmiLetGo(k);
 if(vpmiLearnState){vpmiLearnFeed(p,k);return}
 if(document.querySelector('#shortcutsModal.open'))return; // the keyboard editor is open
 let hit=false;for(const [id,m] of Object.entries(M.map))if(m&&m.k===k){hit=true;vpmiFire(id,m,p,prev)}
 if(!hit&&p.t==='p'&&M.pcPlay!==false)vpmiProgram(p.n)}
/* 2.0.1: a Program Change that is set to no command plays the column (LAYERS) or VJ loop (SINGLE) of its number (Program 1 = 1) */
function vpmiProgram(n){if(S.vjLayout==='layers'){if(S.comp&&n<S.comp.cols&&window.vpLayers)window.vpLayers.triggerColumn(n)}else if(n<S.vjLoops.length&&typeof changeVJLoop==='function')changeVJLoop(n+1)}
function vpmiFire(id,m,p,prev){let fire=false,level=null,delta=0;
 if(p.t==='n')fire=p.v>0;
 else if(p.t==='p')fire=true;
 else if(p.t==='b'){level=p.v/127;fire=(prev??0)<64&&p.v>=64}
 else if(m.s==='rel2'||m.s==='relB'){delta=m.s==='rel2'?(p.v<64?p.v:p.v-128):p.v-64;fire=delta!==0&&Math.sign(delta)===(m.dir||1)}
 else if(m.s==='tog')fire=true;
 else if(m.s==='btn')fire=!(prev>0)&&p.v>0;
 else{level=p.v/127;fire=(prev??0)<64&&p.v>=64}
 if(vpmiIsFader(id)){if(delta)vpmiFader(id,null,delta*.01);else if(level!==null)vpmiFader(id,level,0);return}
 let c=VPK_BY[id];if(!c)return;
 if(c.ctx!=='any'&&c.ctx!==(S.vjLayout==='layers'?'layers':'single'))return;
 /* 2.0.1: on / off commands follow the control (see the top); 2.0.4: Notes too, when set to Hold or Toggle */
 if(c.get&&c.set&&p.t!=='p'&&m.s!=='rel2'&&m.s!=='relB'&&(p.t!=='n'||m.s==='hold'||m.s==='tog')){let v=p.v,was=prev;try{
  /* Hold: on while down, back to how it was when let go (already on: it stays on) */
  if(m.s==='btn'||m.s==='hold'){if(v>0&&!(was>0)){if(!vpmiHeld.has(id))vpmiHeld.set(id,{was:!!c.get(),k:m.k});c.set(true)}}
  /* Press on a CC: once per press (a button sending 127 / 0, or one that sends the same value at every press) */
  else if(m.s==='press'){if(v>0&&(!(was>0)||was===v))c.run()}
  else if(p.t==='n')c.set(v>0);
  else if(m.s==='tog'){if(was!==undefined&&was===v&&v>0)c.set(!c.get());else c.set(v>0)}
  else{if((was??0)<64&&v>=64)c.set(true);else if((was??127)>=64&&v<64)c.set(false)}}catch(e){console.error('MIDI',id,e)}return}
 if(!fire)return;
 try{c.run()}catch(e){console.error('MIDI',id,e)}}
/* faders: the layer opacity, live like the opacity slider; saved (and undoable) once the fader rests */
function vpmiFader(id,level,delta){let q=vpmiFQ.get(id)||{level:null,delta:0};if(level!==null){q.level=level;q.delta=0}else q.delta+=delta;vpmiFQ.set(id,q);if(!vpmiFRaf)vpmiFRaf=vpNextFrame(vpmiFlush)}
function vpmiFlush(){vpmiFRaf=0;let q=[...vpmiFQ];vpmiFQ.clear();if(S.vjLayout!=='layers'||!S.comp)return;let changed=false;
 for(const [id,o] of q){let li=id==='fader.sel.opacity'?(typeof vpkSelLayer==='function'?vpkSelLayer():0):+(/^fader\.L(\d+)\./.exec(id)||[0,0])[1]-1,L=S.comp.layers[li];if(!L)continue;
  let v=o.level!==null?o.level+o.delta:L.opacity+o.delta;v=Math.max(0,Math.min(1,Math.round(v*100)/100));if(v===L.opacity)continue;L.opacity=v;changed=true;
  let r=document.querySelector('#vplGrid .vpl-head[data-layer="'+li+'"] input[data-a="opacity"]');if(r){r.value=Math.round(v*100);r.style.setProperty('--v',r.value+'%');if(r.nextElementSibling)r.nextElementSibling.textContent=r.value}}
 if(!changed)return;vplOutput();clearTimeout(vpmiSaveT);vpmiSaveT=setTimeout(()=>{vplHistRec();save()},500)}
/* learning: the next control of the confirmed controller */
function vpmiLearn(id){vpmiLearnStop();vpmiLearnState={id,k:'',t:'',vals:[],timer:0};vpmiPaint()}
function vpmiLearnStop(){if(vpmiLearnState)clearTimeout(vpmiLearnState.timer);vpmiLearnState=null}
function vpmiLearnFeed(p,k){let L=vpmiLearnState;
 if(!L.k){if(p.t==='n'&&!p.v)return;
  if(vpmiIsFader(L.id)&&(p.t==='n'||p.t==='p')){msg('Use a fader or knob for '+vpmiLabel(L.id)+'.');return}
  L.k=k;L.t=p.t;L.vals=[p.v];
  if(p.t==='n'){let id=L.id,oo=vpmiOnOff(id);vpmiAssign({k,s:oo&&(VPMI_HOLD.has(id)||VPK_BY[id]?.hold)?'hold':'note'});
   /* still held down 0.6 s later: a Hold (LEARN, then hold the pad); a quick tap keeps the default */
   if(oo){clearTimeout(vpmiHoldWatch?.timer);let dev=vpmiState().device;vpmiHoldWatch={id,k,timer:setTimeout(()=>{let w=vpmiHoldWatch;vpmiHoldWatch=null;let mp=vpmiState().map[id];
    if(!w||!mp||mp.k!==k||!(vpmiLast.get(dev+'|'+k)>0))return;if(mp.s!=='hold'){mp.s='hold';save()}vpmiPaint();msg(vpmiMapText(mp)+' → '+vpmiLabel(id)+' · Hold: on while pressed')},600)}}
   return}
  if(p.t==='p'){vpmiAssign({k,s:'pc'});return}
  if(p.t==='b'){L.timer=setTimeout(()=>vpmiAssign({k,s:'pb'}),400);vpmiPaint();if(L.map&&typeof vpkMapMsg==='function')vpkMapMsg();return}
  /* one value and nothing more: wait for its 0 (a pad held down while learning), then it counts as a toggle */
  L.timer=setTimeout(vpmiDecide,p.v>0&&!vpmiIsFader(L.id)?4000:1500);vpmiPaint();if(L.map&&typeof vpkMapMsg==='function')vpkMapMsg();return}
 if(k!==L.k||p.t!==L.t)return;L.vals.push(p.v);
 if(p.t!=='c')return;
 if(L.vals.length===2&&L.vals[0]>0&&L.vals[1]===0){vpmiDecide();return}
 clearTimeout(L.timer);L.timer=setTimeout(vpmiDecide,350)}
function vpmiDecide(){let L=vpmiLearnState;if(!L||!L.k)return;clearTimeout(L.timer);let V=L.vals,s='abs',dir=0;
 const count=new Map();for(const v of V)count.set(v,(count.get(v)||0)+1);const repeats=Math.max(...count.values())>=2&&count.size<=3;
 if(V.length===1)s='tog';
 else if(V.length===2&&V[0]>0&&V[1]===0)s=vpmiIsFader(L.id)?'abs':'btn';
 else if(repeats&&V.length>=3&&V.every(v=>v>=1&&v<=15||v>=113&&v<=127)){s='rel2';dir=V.filter(v=>v<64).length>=V.length/2?1:-1}
 else if(repeats&&V.length>=3&&V.every(v=>v>=56&&v<=72&&v!==64)){s='relB';dir=V.filter(v=>v>64).length>=V.length/2?1:-1}
 if(vpmiIsFader(L.id)&&(s==='btn'||s==='tog'))s='abs';
 vpmiAssign(dir?{k:L.k,s,dir}:{k:L.k,s})}
function vpmiAssign(m){let L=vpmiLearnState;if(!L)return;vpmiLearnStop();let M=vpmiState(),ctx=vpmiCtx(L.id),moved=[];
 for(const [id,o] of Object.entries(M.map)){if(id===L.id||!o||o.k!==m.k||(o.dir||0)!==(m.dir||0))continue;let oc=vpmiCtx(id);
  if(ctx==='any'||oc==='any'||oc===ctx){delete M.map[id];moved.push(vpmiLabel(id))}}
 M.map[L.id]=m;save();vpmiMapped();msg(vpmiMapText(m)+' → '+vpmiLabel(L.id)+(vpmiOnOff(L.id)&&(m.s==='btn'||m.s==='hold')?' · Hold: on while pressed':'')+(moved.length?' (was '+moved.join(', ')+')':''));vpmiPaint();
 if(L.map&&typeof window.vpkMidiAssigned==='function')window.vpkMidiAssigned(L.id,vpmiMapText(m,m.k[0]==='c'),moved)}
/* 2.0.5: a command got or lost its control ("effects while held" turns its layer's gate on / off) */
function vpmiMapped(){if(typeof vfxHoldRefresh==='function')vfxHoldRefresh()}
/* the dialog */
function vpmiActivity(dev,k,first){if(!vpmiModal||!vpmiModal.classList.contains('open'))return;
 if(vpmiStep==='detect'){if(first)vpmiPaint();let row=vpmiModal.querySelector('.vpmi-dev[data-dev="'+CSS.escape(dev)+'"]');if(row){row.classList.add('hit');row.querySelector('em').textContent=vpmiSeen.get(dev)?.text||'';clearTimeout(row._t);row._t=setTimeout(()=>row.classList.remove('hit'),250)}return}
 let M=vpmiState();if(dev!==M.device)return;let last=vpmiModal.querySelector('.vpmi-last');if(last)last.textContent=vpmiSeen.get(dev)?.text||'';
 if(vpmiLearnState){vpmiPaint();return}
 for(const [id,m] of Object.entries(M.map))if(m&&m.k===k){let row=vpmiModal.querySelector('.vpmi-row[data-id="'+CSS.escape(id)+'"]');if(row){row.classList.add('hit');clearTimeout(row._t);row._t=setTimeout(()=>row.classList.remove('hit'),250)}}}
function vpmiGroups(){let g=[['@set','Assigned']];for(const x of new Set(VPK.map(c=>c.group)))g.push([x,x]);g.push(['@fader','FADERS (LAYERS)']);return g}
function vpmiRows(){let M=vpmiState(),q=vpmiQuery.trim().toLowerCase(),all=[...VPK.map(c=>({id:c.id,label:c.label,group:c.group,ctx:c.ctx})),...VPMI_FADERS.map(f=>({id:f.id,label:f.label,group:'@fader',ctx:'layers'}))];
 if(q)return all.filter(r=>r.label.toLowerCase().includes(q)||vpmiMapText(M.map[r.id]).toLowerCase().includes(q)).slice(0,200);
 if(vpmiGroup==='@set')return all.filter(r=>M.map[r.id]);return all.filter(r=>r.group===vpmiGroup)}
function vpmiPaint(){let m=vpmiModal;if(!m||!m.classList.contains('open'))return;let M=vpmiState(),ins=vpmiInputs(),body=m.querySelector('.vpmi-body');
 if(!vpmiStep)vpmiStep=M.device&&ins.some(i=>i.name===M.device)?'map':'detect';
 if(vpmiStep==='detect'){let html='<p class="vpmi-lead">'+(vpmiErr?vpmiEsc(vpmiErr):'Connect your MIDI controller, then press a pad or move a fader: the controller that lights up is the one to use.')+'</p><div class="vpmi-devs">'+
   (ins.length?ins.map(i=>'<div class="vpmi-dev'+(i.name===M.device?' cur':'')+'" data-dev="'+vpmiEsc(i.name)+'"><i class="vpmi-dot"></i><b>'+vpmiEsc(i.name)+'</b><span>'+vpmiEsc(i.maker)+'</span><em>'+vpmiEsc(vpmiSeen.get(i.name)?.text||'')+'</em><button type="button" class="action'+(vpmiSeen.has(i.name)?'':' dark')+'" data-use="'+vpmiEsc(i.name)+'">USE THIS CONTROLLER</button></div>').join(''):'<p class="vpmi-none">'+(vpmiAccess||vpmiFake.size?'No MIDI controller found. Plug one in; it shows up here.':'Looking for MIDI controllers…')+'</p>')+'</div>'+
   (M.device&&!ins.some(i=>i.name===M.device)?'<p class="vpmi-note">'+vpmiEsc(M.device)+' is not connected. Your shortcuts for it are kept'+(Object.keys(M.map).length?' ('+Object.keys(M.map).length+')':'')+'.</p>':'');
  if(body.dataset.html!==html){body.dataset.html=html;body.innerHTML=html}return}
 let on=ins.some(i=>i.name===M.device),L=vpmiLearnState,rows=vpmiRows(),groups=vpmiGroups();if(!groups.some(g=>g[0]===vpmiGroup))vpmiGroup=Object.keys(M.map).length?'@set':VPK[0].group;
 let head='<div class="vpmi-head"><i class="vpmi-dot'+(on?' on':'')+'"></i><b>'+vpmiEsc(M.device)+'</b><span>'+(on?'connected':'not connected')+'</span><em class="vpmi-last">'+vpmiEsc(vpmiSeen.get(M.device)?.text||'')+'</em><button type="button" class="action dark" data-change>CHANGE CONTROLLER</button><button type="button" class="action vpmi-mapbtn" data-onscreen title="MIDI MAP MODE: click a control in the app, then press a pad or move a fader (Backspace removes it, Escape stops)">'+(typeof vpIcon==='function'?vpIcon('map',13):'')+'MIDI MAP MODE</button></div>'+
  '<div class="vpmi-tools"><select class="vpmi-group" aria-label="Group">'+groups.map(([v,t])=>'<option value="'+vpmiEsc(v)+'"'+(v===vpmiGroup?' selected':'')+'>'+vpmiEsc(t)+'</option>').join('')+'</select><input class="vpmi-q" type="search" placeholder="Search" aria-label="Search commands" value="'+vpmiEsc(vpmiQuery)+'"><button type="button" class="action dark" data-clearall'+(Object.keys(M.map).length?'':' disabled')+'>CLEAR ALL</button></div>';
 let list=rows.map(r=>{let mp=M.map[r.id],learning=L&&L.id===r.id,cc=mp&&mp.k&&mp.k[0]==='c',oo=vpmiOnOff(r.id),note=oo&&mp&&mp.k&&mp.k[0]==='n';
  return'<div class="vpmi-row'+(learning?' learn':'')+(mp?' set':'')+'" data-id="'+vpmiEsc(r.id)+'"><span class="vpmi-label">'+vpmiEsc(r.label)+(r.ctx!=='any'?'<small>'+(r.ctx==='layers'?'LAYERS':'SINGLE')+'</small>':'')+'</span>'+
   '<span class="vpmi-chip">'+(learning?(L.k?'Listening… '+vpmiEsc(vpmiMapText({k:L.k},true)):(vpmiIsFader(r.id)?'Move a fader or knob…':'Press a pad or button, or move a control…')):vpmiEsc(vpmiMapText(mp,cc))||'—')+'</span>'+
   (cc&&!learning?'<select class="vpmi-kind'+(mp.s==='btn'&&oo?' hold':'')+'" aria-label="What the control does">'+VPMI_KINDS.filter(([v])=>(!vpmiIsFader(r.id)||v==='abs'||v[0]==='r')&&(v!=='press'||oo)).map(([v,t])=>'<option value="'+v+'"'+(mp.s===v?' selected':'')+'>'+(oo||v!=='btn'?t:'Momentary (button)')+'</option>').join('')+'</select>':'')+
   (note&&!learning?'<select class="vpmi-kind'+(mp.s==='hold'?' hold':'')+'" aria-label="What the pad does">'+VPMI_NOTE_KINDS.map(([v,t])=>'<option value="'+v+'"'+(mp.s===v?' selected':'')+'>'+t+'</option>').join('')+'</select>':'')+
   '<button type="button" class="action'+(learning?'':' dark')+'" data-learn>'+(learning?'CANCEL':'LEARN')+'</button><button type="button" class="action dark vpmi-x" data-clear title="Remove"'+(mp?'':' disabled')+'>✕</button></div>'}).join('')||'<p class="vpmi-none">'+(vpmiGroup==='@set'&&!vpmiQuery?'Nothing assigned yet. Pick a group and press LEARN next to a command.':'No commands found.')+'</p>';
 let html=head+'<div class="vpmi-list">'+list+'</div><p class="vpmi-note">LEARN, then press a pad, button or foot switch, or move a fader or knob. The kind of control is found by itself; change it in the list if needed. Faders set the layer opacity in LAYERS.</p>'+
  '<p class="vpmi-note vpmi-hold"><b>Hold a pad for an effect</b> (a manual flash: white while you hold the pad, gone when you let go): press LEARN next to Flash (or Blackout, Strobe, a bypass…), then <b>press the pad and keep it down</b> for a moment. The row then says <b>Hold</b>. You can also pick Press, Hold or Toggle in the row’s list.</p>'+
  '<label class="vpmi-pc"><input type="checkbox" data-pcplay'+(M.pcPlay!==false?' checked':'')+'> Program Change plays the column (LAYERS) or VJ loop (SINGLE) of its number when it is set to no command</label>';
 if(body.dataset.html!==html){let st=body.querySelector('.vpmi-list')?.scrollTop||0,qf=document.activeElement&&document.activeElement.classList.contains('vpmi-q'),sel=qf?[document.activeElement.selectionStart,document.activeElement.selectionEnd]:null;
  body.dataset.html=html;body.innerHTML=html;let l=body.querySelector('.vpmi-list');if(l)l.scrollTop=st;if(qf){let i=body.querySelector('.vpmi-q');i.focus();try{i.setSelectionRange(sel[0],sel[1])}catch(e){}}}}
function vpmiEsc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])}
window.vpOpenMidi=function(){if(!vpmiOk())return;
 if(!vpmiModal){vpmiModal=makeModal('vpMidiModal','MIDI SHORTCUTS','<div class="vpmi-body"></div>');let m=vpmiModal;
  m.addEventListener('click',e=>{let t=e.target;
   let use=t.closest('[data-use]');if(use){let M=vpmiState();if(M.device!==use.dataset.use){M.device=use.dataset.use;save()}vpmiStep='map';vpmiPaint();msg('MIDI: '+M.device);return}
   if(t.closest('[data-change]')){vpmiLearnStop();vpmiStep='detect';vpmiPaint();return}
   if(t.closest('[data-onscreen]')){vpmiLearnStop();m.classList.remove('open');window.vpMidiMap&&vpMidiMap(true);return}
   if(t.closest('[data-clearall]')){vpConfirm('Remove all MIDI shortcuts?','Every command loses its MIDI control. The controller stays chosen.','REMOVE ALL').then(ok=>{if(!ok)return;vpmiState().map={};save();vpmiMapped();vpmiPaint()});return}
   let row=t.closest('.vpmi-row');if(!row)return;let id=row.dataset.id;
   if(t.closest('[data-learn]')){if(vpmiLearnState&&vpmiLearnState.id===id)vpmiLearnStop();else vpmiLearn(id);vpmiPaint();return}
   if(t.closest('[data-clear]')){delete vpmiState().map[id];save();vpmiMapped();vpmiPaint()}});
  m.addEventListener('change',e=>{let t=e.target;
   if(t.matches('[data-pcplay]')){vpmiState().pcPlay=t.checked;save();vpmiPaint();return}
   if(t.classList.contains('vpmi-group')){vpmiLearnStop();vpmiGroup=t.value;vpmiQuery='';vpmiPaint();return}
   if(t.classList.contains('vpmi-kind')){let id=t.closest('.vpmi-row').dataset.id,mp=vpmiState().map[id];if(!mp)return;if(vpmiHeld.has(id)){try{VPK_BY[id]?.set(vpmiHeld.get(id).was)}catch(e){}vpmiHeld.delete(id)}mp.s=t.value;if(t.value[0]==='r')mp.dir=mp.dir||1;else delete mp.dir;save();vpmiPaint()}});
  m.addEventListener('input',e=>{if(e.target.classList.contains('vpmi-q')){vpmiLearnStop();vpmiQuery=e.target.value;vpmiPaint()}});
  new MutationObserver(()=>{if(!m.classList.contains('open'))vpmiLearnStop()}).observe(m,{attributes:true,attributeFilter:['class']})}
 vpmiStep='';vpmiModal.classList.add('open');vpmiPaint();vpmiRequest().then(()=>vpmiPaint())};
/* Escape stops learning (and leaves the dialog open), wherever the focus is */
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&vpmiLearnState&&vpmiModal?.classList.contains('open')){e.preventDefault();e.stopImmediatePropagation();vpmiLearnStop();vpmiPaint()}},true);
/* MIDI MAP MODE (2.0, keys.js): MAP MODE that listens to the controller instead of the keyboard. Click a control on
   screen; the next control used on the controller is learned for it exactly as LEARN does in the dialog (a layer's
   opacity slider takes that layer's fader). Backspace removes the control's MIDI. */
function vpmiBadge(m){if(!m||!m.k)return'';let [t,ch,n]=m.k.split(':'),c=+ch?'·'+(+ch+1):'';
 return(t==='n'?'N'+n:t==='p'?'PC'+(+n+1):t==='b'?'PB':'CC'+n)+(m.dir>0?'+':m.dir<0?'−':'')+c}
window.vpMidiBadge=id=>vpmiBadge(vpmiState().map[id]);
window.vpMidiText=id=>vpmiMapText(vpmiState().map[id],true);
window.vpMidiCmdLabel=id=>vpmiLabel(id);
window.vpMidiReady=()=>{let M=vpmiState();return M.device?{device:M.device,on:vpmiInputs().some(i=>i.name===M.device)}:null};
window.vpMidiArm=id=>{if(!vpmiOk())return;vpmiRequest();vpmiLearn(id);vpmiLearnState.map=true};
window.vpMidiListening=()=>vpmiLearnState&&vpmiLearnState.map&&vpmiLearnState.k?vpmiMapText({k:vpmiLearnState.k},true):'';
window.vpMidiDisarm=()=>{if(vpmiLearnState&&vpmiLearnState.map)vpmiLearnStop()};
window.vpMidiRemove=id=>{let M=vpmiState();if(!M.map[id])return false;delete M.map[id];save();vpmiMapped();return true};
window.vpMidi={
 open:()=>window.vpOpenMidi(),
 /* a test controller: the break tests have no MIDI hardware; send(bytes) goes through the same path as a real port */
 testDevice(name){vpmiFake.set(name,1);vpmiPaint();return{send:bytes=>vpmiIn(name,Uint8Array.from(bytes)),remove:()=>{vpmiFake.delete(name);if(name===vpmiState().device)vpmiReleaseAll();vpmiPaint()}}},
 state:()=>JSON.parse(JSON.stringify(vpmiState())),
 learning:()=>vpmiLearnState&&{id:vpmiLearnState.id,k:vpmiLearnState.k},
 held:()=>[...vpmiHeld.keys()]};
/* 2.0.4, once: Flash on a Note pad was a one-time flash; its name says "MIDI: while held" (Press is still in the list) */
{let M=vpmiState();if(!M.v204){let f=M.map['fx.flash'];if(f&&f.k&&f.k[0]==='n'&&f.s==='note')f.s='hold';M.v204=1}}
/* the confirmed controller works from the start, without opening the dialog */
if(vpmiOk()&&vpmiState().device)setTimeout(vpmiRequest,1500);

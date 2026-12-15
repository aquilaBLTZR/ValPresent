// Batch H: transitions (LEFT / RIGHT / BLUR variants) and REVEAL (FULL / WORD / CHARACTER, set separately for in and out),
// on the main window, on Project Output and on the overlay (OBS / vMix). Lyric text comes from the bundled library.
import fs from 'fs';import {connect,isMain,isOut,sleep,rec,saveResults,targets,DIR} from './bt.mjs';import {startBrowser,decodePng,overlayUrl} from './overlay.mjs';
const SONGS=['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'];
const MOTIONS=['FADE','ASCEND','DESCEND','POP','BLUR','LEFT','RIGHT','BLUR LEFT','BLUR RIGHT','BLUR ASCEND','BLUR DESCEND'];
let m=await connect(isMain);
const closeOuts=async()=>{for(const t of (await targets()).filter(t=>t.type==='page'&&isOut(t.url))){const c=await connect(u=>u===t.url);await c.ev('setTimeout(()=>window.close(),20);1');c.close()}await sleep(1000)};
const fresh=async()=>{await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'));await m.ev(`__bt.load(${JSON.stringify(SONGS)})`);await m.ev('document.activeElement?.blur?.()');m.logs.length=0;await sleep(300)};
// Applies a style like the controls do; jumps back to the top when the song is nearly at its end.
const setStyle=st=>m.ev(`(()=>{Object.assign(S.style,${JSON.stringify(st)});applyStyle();renderLyricMotionControls();save();let c=song();if(c&&S.live>=c.lines.length-3){cancelLyricMotion();S.live=0;render()}return 1})()`);
const P=`(()=>{let t=$('#outputText'),sp=t.querySelector(':scope>.lyric-split'),cur=typeof song==='function'&&!isOutputWindow&&!isChromaWindow?song():null;return {text:t.textContent,expect:cur?formatOutputLyric(cur.lines[S.live]||''):null,split:!!sp,cls:t.classList.contains('reveal-split'),mode:sp?sp.__mode:null,pieces:sp&&sp.children[0]?sp.children[0].children.length:0,layers:sp?sp.children.length:0,labels:sp&&sp.children[0]?[...sp.children[0].children].map(p=>p.dataset.rv).join(''):'',op:getComputedStyle(t).opacity,running:t.getAnimations({subtree:true}).filter(a=>a.playState==='running').length,pending:lyricTransitionPending,live:typeof S.live==='number'?S.live:null,want:typeof revealKeepMode==='function'&&!!revealKeepMode(lyricMotion('in'))}})()`;
// 1.4.1: a line that reveals by WORD / CHARACTER (or blurs) stays drawn as pieces until it leaves. Settled = the right line,
// fully shown, nothing running, and either those pieces spell exactly the line or (no reveal) the real text alone.
const piecesOk=x=>x.want?(x.split&&x.cls&&x.labels===x.text.replace(/\s+/g,'')):(!x.split&&!x.cls);
const settled=x=>x.text===x.expect&&x.op==='1'&&x.running===0&&!x.pending&&piecesOk(x);
const isBlur=mo=>mo.startsWith('BLUR');
const probe=w=>w.ev(P);
// Pixels of a box on a page: a full screenshot cropped here. While the control window's operator's preview captures Project
// Output, Chromium returns a black image for a clipped DevTools screenshot of it (the window itself draws normally).
const shotBox=async(w,box)=>{const r=await w.call('Page.captureScreenshot',{format:'png'});const p=decodePng(Buffer.from(r.result.data,'base64'));return {w:box[2],h:box[3],at:(x,y)=>p.at(Math.max(0,Math.min(p.w-1,x+box[0])),Math.max(0,Math.min(p.h-1,y+box[1])))}};
await closeOuts();await fresh();

// H1 pieces are drawn exactly where the real letters are (plain and italic script + gradient); a piece box has an invisible
// bleed (padding) around the letter, so its inner box is compared
{const rows=[];let ok=true;
for(const mode of ['WORD','CHARACTER'])for(const extra of [{italic:false,gradient:false,font:'Montserrat'},{italic:true,gradient:true,font:'Great Vibes'}]){
  await setStyle({...extra,in:'FADE',out:'FADE',revealIn:'FULL',revealOut:'FULL',inDur:0,outDur:0});await m.key('ArrowDown');await sleep(400);
  const r=await m.ev(`(()=>{let t=$('#outputText'),node=t.querySelector('.lyric-face').firstChild,value=node.data,g=buildRevealSplit(t,'${mode}');if(!g)return {err:'no pieces'};let range=document.createRange(),worst=0,pos=0;for(const pieces of g){let p=pieces[pieces.length-1],label=p.dataset.rv,i=value.indexOf(label,pos);range.setStart(node,i);range.setEnd(node,i+label.length);pos=i+label.length;let a=range.getClientRects()[0],r=p.getBoundingClientRect(),cs=getComputedStyle(p),k=r.width/(p.offsetWidth||1),pl=parseFloat(cs.paddingLeft)*k,pt=parseFloat(cs.paddingTop)*k,b={left:r.left+pl,top:r.top+pt,width:r.width-2*pl,height:r.height-2*pt};worst=Math.max(worst,Math.abs(a.left-b.left),Math.abs(a.top-b.top),Math.abs(a.width-b.width),Math.abs(a.height-b.height))}let res={pieces:g.length,worst:+worst.toFixed(2),same:g.map(p=>p[0].dataset.rv).join('')===value.replace(/\\s+/g,''),text:t.textContent===value};clearRevealSplit(t);res.cleared=!t.querySelector('.lyric-split')&&!t.classList.contains('reveal-split');return res})()`);
  const pass=!r.err&&r.worst<0.6&&r.same&&r.text&&r.cleared;ok=ok&&pass;rows.push(`${mode}${extra.italic?' italic+gradient':''}: ${r.err||r.pieces+' pieces, off by '+r.worst+'px'}`);}
rec('H1','WORD/CHARACTER pieces sit exactly on the real letters (plain, italic script + gradient)',ok,rows.join('; '));}
await setStyle({italic:false,gradient:false,font:'Montserrat'});

// H2 every transition with every reveal, entering: pieces while it runs, clean real text after
for(const reveal of ['FULL','WORD','CHARACTER']){const bad=[];
  for(const mo of MOTIONS){
    await setStyle({in:mo,revealIn:reveal,inDur:900,out:'FADE',revealOut:'FULL',outDur:0});
    await m.key('ArrowDown');await sleep(380);const mid=await probe(m);await sleep(900);const end=await probe(m);
    const ok=mid.text===mid.expect&&mid.split===(reveal!=='FULL'||isBlur(mo))&&settled(end);
    if(!ok)bad.push(mo+' '+JSON.stringify({midSplit:mid.split,endSplit:end.split,op:end.op,running:end.running}));}
  rec('H2'+(reveal==='FULL'?'':reveal==='WORD'?'b':'c'),`All ${MOTIONS.length} transitions enter with reveal ${reveal} and settle clean`,!bad.length,bad.join(' | ')||'all settled');}

// H3 exits: the outgoing line leaves piece by piece (its own text), then the next line enters
for(const reveal of ['WORD','CHARACTER','FULL']){const bad=[];
  for(const mo of ['LEFT','RIGHT','BLUR DESCEND','POP','FADE']){
    await setStyle({in:'FADE',revealIn:'FULL',inDur:0,out:mo,revealOut:reveal,outDur:900});
    const before=await probe(m);await m.key('ArrowDown');await sleep(380);const mid=await probe(m);await sleep(1100);const end=await probe(m);
    const ok=mid.split===(reveal!=='FULL'||isBlur(mo)||before.split)&&mid.text===before.text&&(reveal==='FULL'&&!isBlur(mo)||mid.labels===before.text.replace(/\s+/g,''))&&settled(end)&&end.live===before.live+1;
    if(!ok)bad.push(mo+' '+JSON.stringify({midSplit:mid.split,endSplit:end.split,op:end.op,live:[before.live,end.live]}));}
  rec('H3'+(reveal==='WORD'?'':reveal==='CHARACTER'?'b':'c'),`Transition-out with reveal ${reveal}: old line leaves, next line enters clean`,!bad.length,bad.join(' | ')||'5 transitions');}

// H4 in and out set separately (CHARACTER in / FULL out and the reverse) while ZOOM IN keeps moving the whole line
{const rows=[];let ok=true;
for(const [inR,outR] of [['CHARACTER','FULL'],['FULL','CHARACTER'],['WORD','CHARACTER']]){
  await setStyle({in:'BLUR ASCEND',revealIn:inR,inDur:700,out:'BLUR LEFT',revealOut:outR,outDur:700,movement:'ZOOM IN',movDur:3000});
  await m.key('ArrowDown');await sleep(1300);await m.key('ArrowDown');await sleep(300);const mid=await probe(m);await sleep(1500);const end=await probe(m);
  const zoom=await m.ev(`getComputedStyle($('#outputText')).scale`);
  const pass=end.text===end.expect&&piecesOk(end)&&end.op==='1'&&zoom!=='none'&&zoom!=='1'&&mid.split===(outR!=='FULL'||inR!=='FULL');ok=ok&&pass;rows.push(`${inR} in/${outR} out: zoom ${zoom}${pass?'':' FAIL'}`);}
rec('H4','In and out reveals set separately, zoom movement unaffected',ok,rows.join('; '));}
await setStyle({movement:'STILL'});

// H5 key mashing through letter-by-letter transitions
await setStyle({in:'BLUR RIGHT',revealIn:'CHARACTER',inDur:600,out:'LEFT',revealOut:'WORD',outDur:500});
for(let i=0;i<14;i++){await m.key(i%3===2?'ArrowUp':'ArrowDown');await sleep(70)}
await sleep(2200);let s=await probe(m);
rec('H5','Mash Up/Down through CHARACTER/WORD transitions: clean, correct line',settled(s),JSON.stringify({live:s.live,split:s.split,op:s.op,running:s.running}));
// H6 X in the middle of a letter-by-letter entry, then Z
await m.key('ArrowDown');await sleep(200);await m.key('x');await sleep(900);s=await probe(m);const hid=s.op==='0'&&!s.split;
await m.key('z');await sleep(1400);let s2=await probe(m);
rec('H6','X during a CHARACTER entry hides; Z shows the line again clean',hid&&settled(s2),JSON.stringify({hidden:[s.op,s.split],shown:[s2.op,s2.split]}));
// H7 colour change in the middle of a transition: no stale pieces in the old colour
await m.key('ArrowDown');await sleep(200);await m.ev(`S.style.color='#ffdf59';applyStyle();1`);s=await probe(m);
const pieceColor=await m.ev(`(()=>{let p=$('#outputText .lyric-split-face .lyric-piece');return p?getComputedStyle(p).color:null})()`);
rec('H7','Colour change mid-transition leaves no pieces in the old colour',(!s.split||pieceColor==='rgb(255, 223, 89)')&&s.text===s.expect,JSON.stringify({split:s.split,pieceColor}));
await sleep(1200);await m.ev(`S.style.color='#ffffff';applyStyle();1`);
// H7b song switch (cancelLyricMotion) mid-transition drops the pieces
await m.key('ArrowDown');await sleep(150);await m.ev('cancelLyricMotion();1');s=await probe(m);
rec('H7b','Stopping a transition (song switch) removes the pieces',!s.split&&!s.cls,JSON.stringify({split:s.split,cls:s.cls}));

// H8 settings: saved, validated, shown on the controls, set by the buttons, kept per song
await setStyle({in:'BLUR LEFT',out:'RIGHT',revealIn:'CHARACTER',revealOut:'WORD'});
const kept=await m.ev(`(()=>{let st=JSON.parse(localStorage.getItem('vp-html-1.3-v1')).style;return [st.in,st.out,st.revealIn,st.revealOut].join('/')})()`);
rec('H8','New transitions and reveals are saved',kept==='BLUR LEFT/RIGHT/CHARACTER/WORD',kept);
const clean=await m.ev(`JSON.stringify([cleanStyle({in:'BLUR LEFT',out:'BLUR DESCEND',revealIn:'WORD',revealOut:'CHARACTER'}),cleanStyle({in:'SPIN',revealIn:'LETTER',revealOut:5}),cleanStyle({})].map(s=>[s.in,s.out,s.revealIn,s.revealOut,s.reveal]))`);
rec('H8b','Saved/imported styles keep valid values and reset unknown ones to FADE/FULL',clean===JSON.stringify([['BLUR LEFT','BLUR DESCEND','WORD','CHARACTER','FULL'],['FADE','FADE','FULL','FULL','FULL'],['FADE','FADE','FULL','FULL','FULL']]),clean);
const ui=await m.ev(`[...document.querySelectorAll('#lyricMotionControls .choice.on')].map(b=>b.dataset.motion+'='+b.dataset.value).join(',')`);
await m.clickSel('#lyricMotionControls [data-motion="revealIn"][data-value="WORD"]');await m.clickSel('#lyricMotionControls [data-motion="out"][data-value="BLUR ASCEND"]');
const clicked=await m.ev(`S.style.revealIn+'/'+S.style.out`);
rec('H8c','Controls show the choices and the buttons set them',['in=BLUR LEFT','out=RIGHT','revealIn=CHARACTER','revealOut=WORD'].every(x=>ui.includes(x))&&clicked==='WORD/BLUR ASCEND',ui+' -> '+clicked);
await setStyle({revealIn:'CHARACTER',revealOut:'WORD',in:'LEFT'});
await m.clickSel('#songs .song[data-song-index="1"]');await sleep(300);await setStyle({revealIn:'FULL',revealOut:'FULL',in:'FADE'});
await m.clickSel('#songs .song[data-song-index="0"]');await sleep(300);
const back=await m.ev(`S.style.revealIn+'/'+S.style.revealOut+'/'+S.style.in`);
rec('H8d',"Switching songs keeps each song's own reveal",back==='CHARACTER/WORD/LEFT',back);
const vpsong=await m.ev(`(()=>{let st=safeImportedSongSettings({style:{in:'BLUR RIGHT',out:'LEFT',revealIn:'WORD',revealOut:'CHARACTER'}});st=st&&st.style||st;return st?[st.in,st.out,st.revealIn,st.revealOut].join('/'):'none'})()`);
rec('H8e','.vpsong settings carry the new transitions and reveals',vpsong==='BLUR RIGHT/LEFT/WORD/CHARACTER',vpsong);

// H9 Project Output and the overlay reveal with the main window (glow, shadow and outline on: all three layers)
await m.ev(`(()=>{cancelLyricMotion();S.song=0;S.live=0;render();return 1})()`);
await m.ev('openProjectOutput();1');await sleep(2500);const browser=await startBrowser();const c=await browser.open();await sleep(2500);
const o=await connect(isOut);
await m.ev(`if(S.chromaGotham){$('#chromaGothamToggle').click()};1`);
await setStyle({glow:true,glowStrength:14,glowColor:'#4aa3ff',shadow:true,shadowStrength:10,outlineSize:3,outlineColor:'#000000',movement:'STILL'});await sleep(800);
{const rows=[];let ok=true;
for(const [mo,rv] of [['BLUR RIGHT','CHARACTER'],['LEFT','WORD'],['RIGHT','FULL']]){
  await setStyle({in:mo,revealIn:rv,inDur:1200,out:'FADE',revealOut:'FULL',outDur:0});await sleep(600);
  await m.key('ArrowDown');await sleep(450);const mt=await probe(m),ot=await probe(o),ct=await probe(c);
  await sleep(1200);const me=await probe(m),oe=await probe(o),ce=await probe(c);const want=rv!=='FULL'||isBlur(mo),layersWant=isBlur(mo)?4:3;
  const pass=ot.split===want&&ct.split===want&&(!want||ot.layers===layersWant)&&ot.text===mt.text&&ct.text===mt.text&&oe.split===want&&ce.split===want&&oe.op==='1'&&ce.op==='1'&&oe.text===me.text&&ce.text===me.text;
  ok=ok&&pass;rows.push(`${mo}/${rv}: out ${ot.pieces} pieces x${ot.layers}, overlay ${ct.pieces}${pass?'':' FAIL '+JSON.stringify({mid:[mt.text===ot.text,mt.text===ct.text,ot.split,ct.split,ot.layers],end:{out:[oe.split,oe.op,oe.text===me.text],overlay:[ce.split,ce.op,ce.text===me.text,ce.text.slice(0,20)],main:me.text.slice(0,20)}})}`);}
rec('H9','Project Output and the overlay reveal with the main window and settle clean',ok,rows.join('; '));}
// H10 a WORD exit that cuts into a CHARACTER entry: letters leave grouped by word
await setStyle({in:'BLUR LEFT',revealIn:'CHARACTER',inDur:1500,out:'BLUR DESCEND',revealOut:'WORD',outDur:900});await sleep(500);
await m.key('ArrowDown');await sleep(900+550);const oldText=await o.ev(`$('#outputText').textContent`);
await m.key('ArrowDown');await sleep(250);
const ox=await o.ev(`(()=>{let sp=$('#outputText .lyric-split');if(!sp)return null;let ps=[...sp.children[0].children],delays=ps.map(p=>p.getAnimations()[0]?.effect.getTiming().delay),words=ps.map(p=>p.dataset.word),same=true;ps.forEach((p,i)=>ps.forEach((q,j)=>{if(words[i]===words[j]&&delays[i]!==delays[j])same=false}));return {mode:sp.__mode,text:$('#outputText').textContent,same,delays:new Set(delays).size,words:new Set(words).size}})()`);
await sleep(2600);const oe=await probe(o),me=await probe(m);
rec('H10','WORD exit cutting into a CHARACTER entry leaves word by word, then the next line is clean',!!ox&&ox.mode==='CHARACTER'&&ox.text===oldText&&ox.same&&ox.delays===ox.words&&oe.split===oe.want&&oe.op==='1'&&oe.text===me.text,JSON.stringify({ox,next:[oe.split,oe.op,oe.text===me.text]}));
// H11 Subtitle Output (/subtitle, its own window like each OBS / vMix source) keeps its plain fade; Project Output and
// Lyrics Output still reveal, also with Chroma Output's subtitle mode on (it is for Chroma Output only)
const sc=await browser.openWindow(overlayUrl().replace(/\/overlay$/,'/subtitle'));await sleep(1500);
await m.ev(`if(!S.chromaGotham){$('#chromaGothamToggle').click()};1`);await sleep(800);
await setStyle({in:'LEFT',revealIn:'CHARACTER',inDur:1200,out:'FADE',revealOut:'FULL',outDur:0});await sleep(500);
await m.key('ArrowDown');await sleep(450);const og=await probe(o),cg=await probe(c),sg=await probe(sc);await sleep(1500);const sge=await probe(sc),cge=await probe(c),mge=await probe(m);
rec('H11','Subtitle Output keeps FULL; Project Output and Lyrics Output reveal',og.split&&cg.split&&!sg.split&&sge.op==='1'&&sge.text===mge.text&&cge.op==='1'&&cge.text===mge.text,JSON.stringify({out:og.split,lyrics:cg.split,subtitle:sg.split,subEnd:[sge.op,sge.text===mge.text]}));
sc.close();
await m.ev(`if(S.chromaGotham){$('#chromaGothamToggle').click()};1`);await sleep(500);
// H13 the two moments a piece line could jump: its entry animations ending (pieces come to rest) and its exit starting.
// The animations are frozen at those instants on Project Output and the pixels compared (1.4.0 jumped up to half a pixel there).
{const rows=[];let ok=true;
 await o.ev(`(()=>{let s=document.head.appendChild(Object.assign(document.createElement('style'),{id:'btFlat'}));s.textContent='.vj-output{visibility:hidden!important}#outputScreen,body{background:#000!important}';return 1})()`);
 const look=async box=>{await sleep(250);const p=await shotBox(o,box);let sum=0,sy=0,sx=0;for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const [r1,g,b]=p.at(x,y),v=(r1+g+b)/3;sum+=v;sy+=v*y;sx+=v*x}return {ink:sum,cy:sy/sum,cx:sx/sum}};
 const diff=(p,q)=>Math.max(Math.abs(p.cx-q.cx),Math.abs(p.cy-q.cy))+'px/'+(Math.abs(p.ink-q.ink)/p.ink*100).toFixed(2)+'%';
 const same=(p,q)=>Math.abs(p.cx-q.cx)<.02&&Math.abs(p.cy-q.cy)<.02&&Math.abs(p.ink-q.ink)/p.ink<.002;
 for(const [fx,mo,out,rv] of [[{glow:false,shadow:false,outlineSize:0},'FADE','FADE','CHARACTER'],[{glow:false,shadow:false,outlineSize:0},'BLUR RIGHT','BLUR','CHARACTER'],[{glow:true,glowStrength:12,shadow:true,shadowStrength:8,outlineSize:2},'ASCEND','LEFT','WORD']]){
  await setStyle({...fx,in:mo,revealIn:rv,inDur:400,out,revealOut:rv,outDur:400,movement:'STILL'});
  await m.key('ArrowDown');await sleep(1500);const st=await probe(o);
  const box=await o.ev(`(()=>{let b=$('#outputText').getBoundingClientRect();return [Math.max(0,Math.floor(b.left)-24),Math.max(0,Math.floor(b.top)-16),Math.ceil(b.width)+48,Math.ceil(b.height)+32]})()`);
  await o.ev(`(()=>{let t=$('#outputText');window.__btA=animateRevealPieces(freezeRevealSplit(t,'${rv}'),lyricMotion('in'),true,3000,'${rv}');__btA.forEach(a=>{a.currentTime=a.effect.getComputedTiming().endTime-3;a.playbackRate=1e-4});return 1})()`);
  const end=await look(box);await o.ev(`settleRevealSplit($('#outputText'));1`);const rest=await look(box);
  await o.ev(`(()=>{let t=$('#outputText');window.__btA=animateRevealPieces(freezeRevealSplit(t,'${rv}'),lyricMotion('out'),false,3000,'${rv}');__btA.forEach(a=>{a.currentTime=1;a.playbackRate=1e-4});return 1})()`);
  const leave=await look(box);await o.ev(`settleRevealSplit($('#outputText'));1`);
  const pass=st.split&&same(end,rest)&&same(rest,leave);ok=ok&&pass;
  rows.push(mo+'/'+out+' '+rv+(fx.glow?' +glow/shadow/outline':'')+': entry end '+diff(end,rest)+', exit start '+diff(rest,leave)+(st.split?'':' (no pieces)')+(pass?'':' FAIL'));}
 await o.ev(`document.getElementById('btFlat')?.remove();1`);
 rec('H13','No jump when a letter-by-letter line comes to rest or starts to leave (pixel-identical)',ok,rows.join('; '));}
// H14 every lyric animation runs on the compositor (blur used to animate a filter on the main thread: lag in both windows).
// While the operator's preview covers the control window's stage, that stage's lyric copy is not drawn (content-visibility),
// so Chromium runs its animations on the main thread with nothing to paint: those are counted apart. A second pass with the
// preview off checks the control window's own stage.
{let evs=[];o.ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Tracing.dataCollected')evs.push(...d.params.value)});
 const tagWin=w=>`(()=>{if(!window.__btWin){window.__btWin=1;const A=Element.prototype.animate;Element.prototype.animate=function(k,opt){this.classList.add('bt-${w}');return A.call(this,k,opt)}}return 1})()`;
 await m.ev(tagWin('main'));await o.ev(tagWin('out'));
 const pass=async list=>{evs=[];await o.call('Tracing.start',{categories:'blink.animations',transferMode:'ReportEvents'});
  for(const [mo,rv] of list){await setStyle({in:mo,revealIn:rv,inDur:500,out:mo,revealOut:rv,outDur:400,movement:'ZOOM IN'});await m.key('ArrowDown');await sleep(1250)}
  const done=new Promise(r=>o.ws.addEventListener('message',e=>{if(JSON.parse(e.data).method==='Tracing.tracingComplete')r()}));await o.call('Tracing.end');await done;
  // Trace ids are reused: each begin event starts a new animation record; later events with that id belong to it.
  const cur=new Map(),all=[];for(const e of evs){if(e.name!=='Animation')continue;const k=JSON.stringify(e.id2||e.id),d=e.args&&e.args.data;if(e.ph==='b'){const r={node:d&&d.nodeName,name:d&&d.displayName||''};cur.set(k,r);all.push(r)}const r=cur.get(k);if(!r)continue;if(d&&d.nodeName&&!r.node)r.node=d.nodeName;if(d&&d.compositeFailed){r.fail=d.compositeFailed;r.props=(d.unsupportedProperties||[]).join(',')}}
  // Colour transitions of the lyric list buttons share the trace (and Chrome can name the wrong element for them): lyric motion
  // only animates opacity / translate / transform / scale, so records about colour properties are not lyric motion.
  return all.filter(r=>/lyric-piece|outputText/.test(r.node||'')&&!r.name&&!/color/.test(r.props||''))};
 const desc=f=>JSON.stringify([...new Set(f.map(r=>r.fail+' '+r.props+' '+(r.node||'').slice(0,90)))].slice(0,8));
 const covered=await m.ev(`document.body.classList.contains('vp-proxy-on')`);
 const A=await pass([['BLUR RIGHT','CHARACTER'],['BLUR','FULL'],['BLUR ASCEND','WORD'],['POP','WORD'],['ASCEND','FULL'],['LEFT','CHARACTER'],['FADE','FULL']]);
 const drawn=A.filter(r=>!(covered&&/bt-main/.test(r.node||''))),hidden=A.length-drawn.length,failA=drawn.filter(r=>r.fail);
 await m.ev(`window.vpProxy?.stop?.();1`);await sleep(600);const uncovered=!(await m.ev(`document.body.classList.contains('vp-proxy-on')`));
 const B=await pass([['BLUR RIGHT','CHARACTER'],['POP','WORD'],['ASCEND','FULL']]),mainB=B.filter(r=>/bt-main/.test(r.node||'')),failB=B.filter(r=>r.fail);
 await m.ev(`(async()=>{let P=window.vpProxy;if(P&&P.start){P.want=true;await P.start()}return 1})()`);await sleep(1200);
 rec('H14','Every lyric animation that is drawn runs on the compositor (7 transitions x reveals, zoom on; control window stage checked with the preview off)',covered&&drawn.length>50&&!failA.length&&uncovered&&mainB.length>20&&!failB.length,
  'preview on: '+drawn.length+' drawn animations, '+failA.length+' on the main thread, '+hidden+' under the preview (not drawn)'+(failA.length?' '+desc(failA):'')+'; preview off: '+B.length+' ('+mainB.length+' in the control window), '+failB.length+' on the main thread'+(failB.length?' '+desc(failB):''));
 await m.ev(`document.querySelectorAll('[class*=bt-]').forEach(e=>e.classList.remove('bt-main'));1`);}
// H15 italic, script and gradient letters are not cropped when a line splits into pieces (the first frame of a WORD /
// CHARACTER transition-in). Project Output at 1920x1080 with the VJ video hidden: every bright pixel of the plain line must
// still be drawn (within 2 px) once the line is pieces. Before 1.4.1 each piece clipped the letter's overhang on the right.
{const rows=[];let ok=true;
 await o.call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
 await o.ev(`(()=>{let s=document.head.appendChild(Object.assign(document.createElement('style'),{id:'btFlat'}));s.textContent='.vj-output,#vpLayers{visibility:hidden!important}#outputScreen,body{background:#000!important}';return 1})()`);
 const L=p=>(p[0]+p[1]+p[2])/3;
 for(const si of [9,15,18,19,20,21,42,46])for(const mode of ['CHARACTER','WORD'])for(const live of [1,6]){
  const name=await m.ev(`(()=>{cancelLyricMotion();S.song=0;Object.assign(S.style,vpStylePreset(VP_STYLE_PRESETS[${si}]),{in:'FADE',revealIn:'FULL',out:'FADE',revealOut:'FULL',movement:'STILL',inDur:0,outDur:0});applyStyle();save();S.live=${live};render();return VP_STYLE_PRESETS[${si}][0]})()`);await sleep(700);
  const b=await o.ev(`(()=>{let b=$('#outputText').getBoundingClientRect();return [Math.max(0,Math.floor(b.left)-30),Math.max(0,Math.floor(b.top)-14),Math.ceil(b.width)+60,Math.ceil(b.height)+28]})()`);
  const grab=()=>shotBox(o,b);
  await o.ev(`clearRevealSplit($('#outputText'));1`);await sleep(150);const P=await grab();
  const built=await o.ev(`!!buildRevealSplit($('#outputText'),'${mode}')`);await sleep(200);const Q=await grab();await o.ev(`clearRevealSplit($('#outputText'));1`);
  let ink=0,miss=0;const W=P.w,H=P.h,near=(x,y)=>{let best=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<W&&Y<H)best=Math.max(best,L(Q.at(X,Y)))}return best};
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(L(P.at(x,y))>150){ink++;if(near(x,y)<60)miss++}
  const pass=built&&ink>1000&&miss<=Math.max(3,ink*.0005);ok=ok&&pass;if(!pass||live===6&&mode==='CHARACTER')rows.push(name+' '+mode+' line '+live+': '+miss+' of '+ink+' px missing'+(built?'':' (no pieces)')+(pass?'':' FAIL'));}
 await o.ev(`document.getElementById('btFlat')?.remove();1`);await o.call('Emulation.clearDeviceMetricsOverride',{});
 rec('H15','Italic / script / gradient letters are not cropped when the line splits for a WORD or CHARACTER transition (8 presets)',ok,rows.join('; '));}
await setStyle({glow:false,shadow:false,outlineSize:0,in:'FADE',out:'FADE',revealIn:'FULL',revealOut:'FULL',inDur:300,outDur:300});
const errs=[...m.logs,...o.logs,...c.logs].filter(l=>!/Electron Security Warning/.test(l));
rec('H12','No errors in any window',!errs.length,errs.join(' | ').slice(0,300));
saveResults('resH.json');m.close();o.close();c.close();browser.stop();

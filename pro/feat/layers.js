/* ===== 1.4.1: VJ LAYERS. A Resolume-style composition: layers stacked bottom-up (Layer 1 at the bottom), columns of clip
   slots, X / B / S per layer (clear, bypass, solo), a blend mode and an opacity bar per layer. Click a slot to play it on its layer,
   click a column number to play the whole column (layers with an empty slot in that column are cleared). Click an empty slot to
   choose a VJ loop for it (or add video files); video files can also be dropped on a slot. Drag slots to move them (Ctrl or Alt
   copies). Each song keeps its own composition.
   SINGLE and LAYERS are used one at a time: in LAYERS the VJ loop library grid is hidden and the composition takes its place
   in the VJ panel, which then runs along the bottom from the left edge of the window to the lyrics. The lyrics keep their
   place at the bottom right; playlist, lyrics settings and stage sit above the deck, as tall as the stage (the stage monitor
   shows the layers instead of the loops). A column number dragged onto a lyric links that
   lyric to the column (stored as '@col:<column id>' in the song's lyric map): in LAYERS the line plays the whole column, in SINGLE
   it plays the column's Layer 1 clip. A plain loop on a lyric plays on Layer 1 in LAYERS. The Project Output plays the layers;
   while it is open the control window shows still pictures only, like single mode. ===== */
const VPL_BLENDS=[['normal','Alpha'],['plus-lighter','Add'],['screen','Screen'],['multiply','Multiply'],['overlay','Overlay'],['lighten','Lighten'],['darken','Darken'],['difference','Difference']],VPL_MAX_LAYERS=16,VPL_MAX_COLS=50,VPL_COL='@col:',
 /* clip slot picture: a fixed square like Resolume (it does not grow with the deck); a layer made taller or shorter stretches
   its slots (same width, h is the picture height) */
 VPL_SQ=66,VPL_SQMIN=32,VPL_SQMAX=200,VPL_CW=118, /* Pro: a slot shows its clip's whole 16:9 picture */
 VPL_ADDL='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18M3 10h18M12 14v8M8 18h8"/></svg>',VPL_ADDC='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3v18M10 3v18M14 12h8M18 8v8"/></svg>';
/* Pro 1.1: a slot holds a VJ loop's id or a source's ('feed-…', S.feeds.src: camera, screen, NDI, picture, colour) */
const vplIsFeed=id=>typeof id==='string'&&id.startsWith('feed-');
function vplKnown(){let m=new Map(S.vjLoops.map((l,i)=>[l.id,{l,n:i+1}]));for(const s of S.feeds?.src||[])m.set(s.id,{l:{id:s.id,name:s.name,thumbnail:''},n:0,s});return m}
const vplSq=L=>L&&L.h>=VPL_SQMIN&&L.h<=VPL_SQMAX?L.h:VPL_SQ;
/* undo / redo state (see vplHistRec); declared early because the song-switch wrappers below use it */
const VPH={past:[],future:[],last:null,song:null,mute:0,t:0};
let vplUndoLyric0=()=>{};
const vplHistFor=(list,s)=>{for(let i=list.length-1;i>=0;i--)if(list[i].s===s)return i;return -1};
function vplUid(){return'L'+Math.random().toString(36).slice(2,10)}
function vplNewLayer(cols){return{id:vplUid(),name:'',opacity:1,blend:'normal',bypass:false,solo:false,h:null,cells:Array(cols).fill(null),liveId:null,liveCol:null}}
function vplDefaultComp(){return{cols:8,colIds:Array.from({length:8},()=>vplUid()),layers:[0,1,2].map(()=>vplNewLayer(8)),sel:0,liveCol:null,mig:1}}
function vplClean(c){if(!c||typeof c!=='object'||!Array.isArray(c.layers)||!c.layers.length)return vplDefaultComp();if(!c.mig)c=vplMig(c,c===S.comp);let cols=Math.max(1,Math.min(VPL_MAX_COLS,parseInt(c.cols,10)||8)),seen=new Set(),cseen=new Set(),colIds=Array.from({length:cols},(_,k)=>{let v=c.colIds?.[k];v=typeof v==='string'&&v.length<=24&&!cseen.has(v)?v:vplUid();cseen.add(v);return v});
 let layers=c.layers.slice(0,VPL_MAX_LAYERS).map(l=>{let id=typeof l?.id==='string'&&!seen.has(l.id)?l.id:vplUid();seen.add(id);let op=Number(l?.opacity);return{id,name:String(l?.name||'').slice(0,40),opacity:Number.isFinite(op)?Math.max(0,Math.min(1,op)):1,blend:VPL_BLENDS.some(b=>b[0]===l?.blend)?l.blend:'normal',bypass:!!l?.bypass,solo:!!l?.solo,h:(()=>{let h=Math.round(Number(l?.h));return h>=VPL_SQMIN&&h<=VPL_SQMAX?h:null})(),cells:Array.from({length:cols},(_,k)=>typeof l?.cells?.[k]==='string'?l.cells[k]:null),fxOff:!!l?.fxOff,liveId:typeof l?.liveId==='string'?l.liveId:null,liveCol:Number.isInteger(l?.liveCol)&&l.liveCol>=0&&l.liveCol<cols?l.liveCol:null}});
 /* base: the order before any drag (RESET puts layers and columns back in it); vplBaseSync adds and removes ids */
 let ids=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'):null,base=c.base&&typeof c.base==='object'?{L:ids(c.base.L),C:ids(c.base.C)}:null;if(base&&(!base.L||!base.C))base=null;
 let out={cols,colIds,layers,sel:Math.max(0,Math.min(layers.length-1,parseInt(c.sel,10)||0)),liveCol:Number.isInteger(c.liveCol)&&c.liveCol>=0&&c.liveCol<cols?c.liveCol:null,base,fx:vplFxClean(c.fx,layers,colIds),fxSel:typeof c.fxSel==='string'&&c.fxSel.length<=50?c.fxSel:null,mig:c.mig?1:0};vplBaseSync(out);proDeckClean(out,c);return out}
/* a composition from before 1.1: the feeds had layers of their own, the same in every song (S.feeds.layers, left as they are), and one frame
   for all VJ loops (S.frame). They become ordinary layers here, over or under the loops as they were, with their place and look as
   Clip Settings. shortcut: a turned or flipped source of unknown size counts as 16:9 */
function vplMig(c,open){c={...JSON.parse(JSON.stringify(c)),mig:1};let F=S.feeds,had=(Array.isArray(F?.layers)?F.layers:[]).filter(l=>Array.isArray(l?.cells)&&l.cells.some(x=>x&&x.s));if(!had.length)return c;
 let cp=o=>o?JSON.parse(JSON.stringify(o)):null,R=(typeof curRes==='function'&&curRes())||{w:1920,h:1080},A=R.w/R.h,src=new Map((F.src||[]).map(s=>[s.id,s])),solo=had.some(l=>l.solo),n=Math.min(VPL_MAX_COLS,Math.max(...had.map(l=>l.cells.findLastIndex(x=>x&&x.s)+1)));
 const look=(s,t)=>{let turn=+s.rot||0,side=turn%180!==0,d=s.res==='custom'?[+s.w,+s.h]:String(s.res||'').split('x').map(Number);if(!(d[0]>0&&d[1]>0))d=[1920,1080];if(!t&&(turn||s.fh||s.fv))t=vplNat(s.fit||'contain',side?[d[1],d[0]]:d,A);
  if(t){t=cp(t);if(side){let W=t.h/A,H=t.w*A;t={...t,x:t.x+(t.w-W)/2,y:t.y+(t.h-H)/2,w:W,h:H}}t.r=(t.r||0)+turn;if(s.fh)t.fx=!t.fx;if(s.fv)t.fy=!t.fy}
  return vplCsClean({tf:t,fit:s.fit==='contain'?null:s.fit,bri:s.bri,con:s.con,sat:s.sat,hue:s.hue})};
 if(F.fr0===undefined)F.fr0=cp(S.frame?.out);let sets=[c,...(Array.isArray(c.decks)?c.decks:[])],cells=(k,id)=>k===c?c.layers.find(l=>l.id===id)?.cells:k.cells?.[id];
 for(const k of sets){k.cols=Math.max(parseInt(k.cols,10)||8,n);k.colIds=Array.from({length:k.cols},(_,i)=>k.colIds?.[i]||vplUid());k.fx=k.fx||{};if(k===c){let d=c.decks?.[c.deck||0];if(d)d.colIds=c.colIds}
  if(F.fr0)c.layers.forEach(l=>cells(k,l.id)?.forEach((id,i)=>{if(id){let q=l.id+'|'+k.colIds[i];k.fx[q]={loop:id,list:[],...k.fx[q],set:{tf:cp(F.fr0)}}}}))}
 let add=had.map((l,i)=>{let id='F'+(l.id||i);for(const k of sets){let ids=l.cells.map(x=>x&&src.has(x.s)?x.s:null);if(k!==c)(k.cells=k.cells||{})[id]=ids;l.cells.forEach((x,j)=>{let s=x&&src.get(x.s);if(!s||j>=k.cols)return;let set=look(s,x.tf),out=look(s,x.out);if(set||out)k.fx[id+'|'+k.colIds[j]]={loop:x.s,list:[],set,...(JSON.stringify(set)!==JSON.stringify(out)?{out}:{})}})}
  let on=open&&l.live!=null&&l.cells[l.live]&&src.has(l.cells[l.live].s);return{id,name:l.name||'Feed '+(i+1),opacity:l.opacity,blend:l.blend,bypass:!!l.bypass||solo&&!l.solo,cells:l.cells.map(x=>x&&src.has(x.s)?x.s:null),liveId:on?l.cells[l.live].s:null,liveCol:on?l.live:null}});
 if(F.top===false){c.layers=[...add,...c.layers];c.sel=(+c.sel||0)+add.length}else c.layers=[...c.layers,...add];if(open)S.frame={tf:null,out:null};return c}
/* 2.0.1 effects on clips: fx[layerId|colId] = {loop, list:[{id, t (effect), on, p (settings)}]}. They belong to the clip in
   that slot: moving layers or columns keeps them (the ids stay), dragging the clip takes them along (Ctrl: a copy), another
   loop in the slot drops them (vplFxPrune). The effects themselves are drawn by the effects code (effects.js). */
const VPL_FX_MAX=8;
function vplFxParams(p){let o={};if(p&&typeof p==='object')for(const [k,v] of Object.entries(p)){if(!/^[a-z][a-zA-Z0-9]{0,15}$/.test(k))continue;if(typeof v==='number'&&Number.isFinite(v))o[k]=v;else if(typeof v==='boolean')o[k]=v;else if(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))o[k]=v.toLowerCase()}return o}
function vplFxClean(m,layers,colIds){let out={};if(!m||typeof m!=='object')return out;let LM=new Map(layers.map(l=>[l.id,l])),CM=new Map(colIds.map((c,i)=>[c,i]));
 for(const [k,e] of Object.entries(m)){let [lid,cid]=String(k).split('|'),l=LM.get(lid),ci=CM.get(cid);if(!l||ci==null||!e||typeof e.loop!=='string'||l.cells[ci]!==e.loop||!Array.isArray(e.list))continue;
  let seen=new Set(),list=e.list.slice(0,VPL_FX_MAX).map(x=>{if(!x||typeof x.t!=='string'||!/^[a-z][a-z0-9]{0,23}$/.test(x.t))return null;let id=typeof x.id==='string'&&x.id.length<=24&&!seen.has(x.id)?x.id:vplUid();seen.add(id);return{id,t:x.t,on:x.on!==false,p:vplFxParams(x.p)}}).filter(Boolean);
  let n={loop:e.loop,list},set=vplCsClean(e.set);if(e.off)n.off=true;if(set)n.set=set;if('out'in e)n.out=vplCsClean(e.out);if(list.length||set||'out'in n)out[k]=n}return out}
/* Pro 1.1: Clip Settings, in the clip's entry beside its effects: set = as edited (Preview shows it), out = what Output still
   shows, there only while the two differ. {tf (place, as in pro.js), fit, op, bri, con, sat, hue, blur, spd, rad, mask {s,x,y,w,h,f,inv}, bd {w,c}} */
const CS_NUM={op:[0,100,100],bri:[0,300,100],con:[0,300,100],sat:[0,300,100],hue:[-180,180,0],blur:[0,100,0],spd:[10,400,100],rad:[0,100,0]},CS_MASKS=[['','None'],['rect','Rectangle'],['ellipse','Ellipse'],['circle','Circle'],['diamond','Diamond'],['tri','Triangle'],['hex','Hexagon'],['star','Star']];
function vplCsClean(o){if(!o||typeof o!=='object')return null;let r={},num=(v,a,b)=>Number.isFinite(+v)&&v!==null&&v!==''?Math.max(a,Math.min(b,+v)):null;
 for(const[k,[a,b,d]]of Object.entries(CS_NUM)){let v=num(o[k],a,b);if(v!=null&&v!==d)r[k]=v}if(['cover','contain','fill'].includes(o.fit))r.fit=o.fit;
 let t=o.tf;if(t&&['x','y','w','h'].every(k=>Number.isFinite(t[k]))){let arr=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)&&a.some(Boolean)?a.slice():null,c=arr(t.c,4),q=arr(t.q,8);r.tf={x:t.x,y:t.y,w:Math.max(.002,t.w),h:Math.max(.002,t.h),r:+t.r||0};if(t.fx)r.tf.fx=true;if(t.fy)r.tf.fy=true;if(c)r.tf.c=c;if(q)r.tf.q=q}
 let m=o.mask;if(m&&m.s&&CS_MASKS.some(x=>x[0]===m.s)){r.mask={s:m.s,x:num(m.x,-100,100)||0,y:num(m.y,-100,100)||0,w:num(m.w,2,300)??100,h:num(m.h,2,300)??100,f:num(m.f,0,100)||0};if(m.inv)r.mask.inv=true}
 let b=o.bd;if(b&&num(b.w,0,200))r.bd={w:num(b.w,0,200),c:/^#[0-9a-f]{6}$/i.test(b.c)?b.c:'#ffffff'};return Object.keys(r).length?r:null}
/* a song that never had layers: the empty ones, and the layers of the song before that hold only sources (cameras stay plugged in) */
function vplFresh(p){let C=vplDefaultComp(),src=(p?.layers||[]).filter(L=>L.cells.some(Boolean)&&L.cells.every(x=>!x||vplIsFeed(x)));if(!src.length)return vplClean(C);let n=Math.max(8,...src.map(L=>L.cells.findLastIndex(Boolean)+1));C.cols=n;C.colIds=Array.from({length:n},(_,i)=>p.colIds[i]||vplUid());C.layers.push(...src.map(L=>({...JSON.parse(JSON.stringify(L)),liveId:null,liveCol:null})));let ids=new Set(src.map(L=>L.id));C.fx=Object.fromEntries(Object.entries(p.fx||{}).filter(([k])=>ids.has(k.split('|')[0])).map(([k,e])=>[k,JSON.parse(JSON.stringify(e))]));return vplClean(C)}
function vplCsOf(L,c,k,C=S.comp){let e=C.fx&&L&&C.fx[vplFxKey(L,c,C)];if(!e||e.loop!==L.cells[c])return null;return k==='out'&&'out'in e?e.out:e.set||null}
function vplCsLive(L,k){return L.liveId&&L.liveCol!=null?vplCsOf(L,L.liveCol,k):null}
/* what is playing takes its settings as edited */
function vplCsSync(L){let e=L.liveCol!=null&&S.comp.fx?.[vplFxKey(L,L.liveCol)];if(e)delete e.out}
function vplFxKey(L,c,C=S.comp){return L.id+'|'+C.colIds[c]}
function vplFxOf(L,c,C=S.comp){let e=C.fx&&L&&C.fx[vplFxKey(L,c,C)];return e&&L.cells[c]&&e.loop===L.cells[c]&&e.list.length?e.list:null}
function vplFxPrune(C=S.comp){if(!C.fx)C.fx={};for(const k of Object.keys(C.fx)){let [lid,cid]=k.split('|'),L=C.layers.find(l=>l.id===lid),ci=C.colIds.indexOf(cid);if(!L||ci<0||L.cells[ci]!==C.fx[k].loop||!C.fx[k].list.length&&!C.fx[k].set&&!('out'in C.fx[k]))delete C.fx[k];else if('out'in C.fx[k]&&L.liveCol!==ci)delete C.fx[k].out}
 if(C.fxSel&&!C.fx[C.fxSel]){let [lid,cid]=C.fxSel.split('|'),L=C.layers.find(l=>l.id===lid);if(!L||!C.colIds.includes(cid))C.fxSel=null}}
/* the live clip's effects that are on (sent to the outputs); none while the clip's effects are switched off (2.0.3: its FX
   mark, entry.off) or the layer's are */
function vplFxLive(L,C=S.comp){if(!L.liveId||L.liveCol==null)return null;let e=C.fx&&C.fx[vplFxKey(L,L.liveCol,C)];if(e&&e.off)return null;let l=vplFxOf(L,L.liveCol,C);l=l&&l.filter(x=>x.on).map(x=>({t:x.t,p:x.p}));return l&&l.length?l:null}
let vplFxAllOff=false;
/* keep the original order in step with layers / columns added or deleted (a new one goes after its neighbour) */
function vplBaseSync(C=S.comp){let b=C.base||(C.base={L:C.layers.map(l=>l.id),C:C.colIds.slice()});
 const sync=(arr,cur)=>{let set=new Set(cur);arr=arr.filter((x,i)=>set.has(x)&&arr.indexOf(x)===i);let have=new Set(arr);cur.forEach((x,i)=>{if(have.has(x))return;let k=-1;for(let j=i-1;j>=0;j--){let p=arr.indexOf(cur[j]);if(p>=0){k=p;break}}arr.splice(k+1,0,x);have.add(x)});return arr};
 b.L=sync(b.L,C.layers.map(l=>l.id));b.C=sync(b.C,C.colIds)}
function vplMoved(C=S.comp){let b=C.base;return !!b&&(b.L.join()!==C.layers.map(l=>l.id).join()||b.C.join()!==C.colIds.join())}
function vplSized(C=S.comp){return C.layers.some(L=>L.h!=null&&L.h!==VPL_SQ)}
function vplLayerName(L,i){return L.name||'Layer '+(i+1)}
/* ---------- engine: one stack of layer elements inside #outputScreen (control window and Project Output) ---------- */
const VPL={root:null,map:new Map()};VPL.all=new Set([VPL]);/* Pro: more than one while an input that copies the layers shows (inputs.js) */
function vplRoot(){if(VPL.root&&VPL.root.isConnected)return VPL.root;let scr=$('#outputScreen');if(!scr)return null;let r=document.createElement('div');r.id='vpLayers';r.className='vpl-stack';r.setAttribute('aria-hidden','true');(document.getElementById('vpPres')||$('#outputText')).before(r);VPL.root=r;return r}
function vplVideo(){let v=document.createElement('video');v.className='vpl-video';v.muted=true;v.loop=true;v.playsInline=true;v.setAttribute('muted','');v.style.opacity='0';v.addEventListener('resize',()=>v.__paint&&v.__paint());return v}
/* Pro 1.1: each of a layer's two videos sits in a box (place, opacity) > pic (colours, crop, mask), with the border over it */
function vplBoxNew(){let b=document.createElement('div'),p=document.createElement('div'),d=document.createElement('div');b.className='vpl-box';p.className='vpl-pic';d.className='vpl-bd';d.hidden=true;b.append(p,d);b.pic=p;b.bd=d;return b}
function vplNat(fit,d,A){let a=d&&d[0]>0&&d[1]>0?d[0]/d[1]:0;if(fit!=='contain'||!a||Math.abs(a/A-1)<.002)return{x:0,y:0,w:1,h:1,r:0};return a>A?{x:0,y:(1-A/a)/2,w:1,h:A/a,r:0}:{x:(1-a/A)/2,y:0,w:a/A,h:1,r:0}}
const vplFitOf=(cs,feed)=>cs&&cs.fit||(feed?'contain':'cover');
function csPath(cs,bw,bh,inset){let c=cs.tf&&cs.tf.c||[0,0,0,0],m=cs.mask,x=c[0]*bw,y=c[1]*bh,w=bw*(1-c[0]-c[2]),h=bh*(1-c[1]-c[3]);if(m){let W=w*m.w/100,H=h*m.h/100;x+=(w-W)/2+w*m.x/100;y+=(h-H)/2+h*m.y/100;w=W;h=H;if(m.s==='circle'){let k=Math.min(w,h);x+=(w-k)/2;y+=(h-k)/2;w=h=k}}
 let i=Math.min(inset||0,w*.45,h*.45);x+=i;y+=i;w-=2*i;h-=2*i;const P=a=>'M'+a.map(([u,v])=>(x+u*w).toFixed(1)+' '+(y+v*h).toFixed(1)).join('L')+'Z',s=m?m.s:'rect';
 if(s==='ellipse'||s==='circle')return'M'+x+' '+(y+h/2)+'a'+w/2+' '+h/2+' 0 1 0 '+w+' 0a'+w/2+' '+h/2+' 0 1 0 '+-w+' 0Z';
 if(s==='diamond')return P([[.5,0],[1,.5],[.5,1],[0,.5]]);if(s==='tri')return P([[.5,0],[1,1],[0,1]]);if(s==='hex')return P([[.25,0],[.75,0],[1,.5],[.75,1],[.25,1],[0,.5]]);
 if(s==='star')return P([...Array(10)].map((_,k)=>{let a=k*Math.PI/5-Math.PI/2,r=k%2?.2:.5;return[.5+r*Math.cos(a),.5+r*Math.sin(a)]}));
 let r=(cs.rad||0)/100*Math.min(w,h)/2;return r?'M'+(x+r)+' '+y+'h'+(w-2*r)+'a'+r+' '+r+' 0 0 1 '+r+' '+r+'v'+(h-2*r)+'a'+r+' '+r+' 0 0 1 '+-r+' '+r+'h'+-(w-2*r)+'a'+r+' '+r+' 0 0 1 '+-r+' '+-r+'v'+-(h-2*r)+'a'+r+' '+r+' 0 0 1 '+r+' '+-r+'Z':P([[0,0],[1,0],[1,1],[0,1]])}
const csSvg=(w,h,body)=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+body+'</svg>')+'")';
/* d: the picture's own size; A: the shape of the screen it is on (sizes are counted on a 1920 wide one) */
/* the size of the picture, measured once for all layers of one message: every measuring after a change laid out the page again */
let csSz=null;function csSize(p){if(!p)return[0,0];let k=p.classList.contains('vpl-layer')&&p.parentElement||p;if(!csSz){csSz=new Map();queueMicrotask(()=>csSz=null)}let z=csSz.get(k);if(!z)csSz.set(k,z=[k.clientWidth,k.clientHeight]);return z}
function csPaint(b,cs,d,feed,ms){let par=b.parentElement,[pw,ph]=csSize(par),A=pw/ph||16/9,j=JSON.stringify([cs||null,d,feed,+A.toFixed(4),cs&&(cs.blur||cs.tf&&cs.tf.q)?pw:0]),pic=b.pic,s=pic.style;if(b.__j===j)return;b.__j=j;
 let fit=vplFitOf(cs,feed),tf=cs&&cs.tf||(fit==='contain'?vplNat(fit,d,A):null);proTf(b,tf?{...tf,c:null}:null,ms);s.setProperty('--fit',fit==='cover'?'cover':'fill');if(!cs){s.filter=s.clipPath=s.maskImage=b.style.opacity='';b.bd.hidden=true;return}
 b.style.opacity=cs.op==null?'':cs.op/100;let f='';for(const[k,n]of[['bri','brightness'],['con','contrast'],['sat','saturate']])if(cs[k]!=null)f+=n+'('+cs[k]+'%) ';if(cs.hue)f+='hue-rotate('+cs.hue+'deg) ';if(cs.blur)f+='blur('+(cs.blur*.0004*pw).toFixed(2)+'px)';s.filter=f;
 let bw=Math.round((tf?tf.w:1)*1920),bh=Math.round((tf?tf.h:1)*1920/A),c=tf&&tf.c||[0,0,0,0],m=cs.mask,line='';
 if(m){let sd=m.f/100*Math.min(bw*m.w/100,bh*m.h/100)/5,p=csPath({...cs,tf},bw,bh,m.inv?0:sd*2);s.clipPath='';s.maskImage=csSvg(bw,bh,(sd?'<filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="'+sd.toFixed(1)+'"/></filter>':'')+'<path fill="#fff" fill-rule="evenodd" d="'+(m.inv?'M'+-bw+' '+-bh+'H'+bw*2+'V'+bh*2+'H'+-bw+'Z':'')+p+'"'+(sd?' filter="url(#f)"':'')+'/>')}
 else{s.maskImage='';s.clipPath=c.some(Boolean)?'inset('+[c[1],c[2],c[3],c[0]].map(n=>n*100+'%').join(' ')+')':'';if(cs.rad){s.clipPath='';s.maskImage=csSvg(bw,bh,'<path fill="#fff" d="'+csPath({...cs,tf},bw,bh)+'"/>')}}
 b.bd.hidden=!cs.bd;if(cs.bd)b.bd.style.backgroundImage=csSvg(bw,bh,'<path fill="none" stroke-linejoin="round" stroke="'+cs.bd.c+'" stroke-width="'+cs.bd.w+'" d="'+csPath({...cs,tf},bw,bh,cs.bd.w/2)+'"/>')}
function vplPaint(st,i,ms){let v=st.vids[i],id=v.dataset.loopId;if(!id)return;v.__paint=()=>{if(st.vids[i]===v)vplPaint(st,i)};let cs=st.cs.get(id)||null,rate=(cs&&cs.spd||100)/100;csPaint(st.box[i],cs,v.videoWidth?[v.videoWidth,v.videoHeight]:null,vplIsFeed(id),ms);if(!v.srcObject&&v.playbackRate!==rate)v.playbackRate=rate}
/* the size of what a clip shows (asked by the main window of its Preview) */
function vplDim(id){for(const E of VPL.all)for(const st of E.map.values())for(const v of st.vids)if(v.dataset.loopId===id&&v.videoWidth)return[v.videoWidth,v.videoHeight];return null}
/* a source: the main window opened it, this window's video plays the same stream. Never waits long: it shows when it comes */
function vplHost(){try{return VP141.ui?window.vpFeeds:(/[?&]pv=1/.test(location.search)?window.parent:window.opener)?.vpFeeds||null}catch(e){return null}}
/* the picture that stands there while a video changes where it comes from */
function vplStill(v,max=960){if(v.readyState<2||!v.videoWidth||!v.parentElement)return;let c=document.createElement('canvas');c.width=Math.min(max,v.videoWidth);c.height=Math.round(c.width*v.videoHeight/v.videoWidth);c.className='vpl-video vpl-still';c.style.opacity=v.__fxc?0:v.style.opacity;try{c.getContext('2d').drawImage(v,0,0,c.width,c.height)}catch(e){return}v.after(c);let off=()=>c.remove();v.requestVideoFrameCallback(()=>v.requestVideoFrameCallback(off));setTimeout(off,900)}
function vplBind(v){let id=v.dataset.loopId,h=vplHost(),st=h&&h.stream(id)||null;if(v.srcObject!==st){if(v.srcObject&&st)vplStill(v,3840);v.srcObject=st;if(st)v.play().catch(()=>{})}let k=h&&h.look(id);if(k){v.style.setProperty('dynamic-range-limit',k.hdr);v.style.imageRendering=k.px?'pixelated':''}}
function vplRebind(){for(const E of VPL.all)for(const st of E.map.values())st.vids.forEach(v=>{if(vplIsFeed(v.dataset.loopId))vplBind(v)})}
function vplMakeState(){let wrap=document.createElement('div');wrap.className='vpl-layer';let box=[0,1].map(()=>{let b=vplBoxNew();wrap.append(b);return b}),vids=[0,1].map(i=>{let v=vplVideo();box[i].pic.append(v);return v}),img=document.createElement('img');img.className='vpl-thumb';img.alt='';img.hidden=true;wrap.append(img);return{wrap,box,vids,img,cur:0,id:undefined,token:0,mode:'video',fx:new Map(),cs:new Map(),fxOff:false}}
function vplClearVideo(v){v.__pz=0;v.__pzt=null;v.__job=(v.__job||0)+1;v.getAnimations().forEach(a=>a.cancel());v.pause();let u=v.dataset.objectUrl||'';v.removeAttribute('src');v.load();if(v.srcObject)v.srcObject=null;delete v.dataset.objectUrl;delete v.dataset.loopId;if(u&&!u.startsWith('vpc:'))URL.revokeObjectURL(u);v.style.opacity='0'}
/* ---------- 2.0.15: clips ready before they are played ----------
   A column used to load its clips when it was played: up to 0.7 s until the change began, each layer at its own time, and
   the clips still playing stalled while the new ones were opened. Now the clips most likely to be played next (vplWarmList
   in the main window: the column under the pointer, the next linked lyric's, the ones beside the playing column, the last
   ones played, then the rest by distance; at most VPL_WARM) wait in #vpWarm, loaded and paused on their first frame, and
   move into their layer when played; a clip that has played goes back there. They are loaded one at a time and never
   during a transition. A change of several layers starts in all of them in the same frame (vplGroup). Not in the web
   pages (each clip there is a download). */
const VPL_WARM=12,VPL_WARM_PX=12*2073600;/* at most 12 clips, and no more picture than 12 Full HD ones (a 4K clip counts as four): about 45 MB each */
const VPLP={map:new Map(),want:[],old:[],trash:[],bad:new Map(),box:null,filling:false,quiet:0,timer:0,hot:0,cold:0,hover:null,recent:[],sent:'',due:0,save:0};
function vplBox(){if(VPLP.box&&VPLP.box.isConnected)return VPLP.box;let b=document.createElement('div');b.id='vpWarm';b.setAttribute('aria-hidden','true');b.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1;contain:strict';document.body.append(b);return VPLP.box=b}
/* loads a loop into a video and waits for its first frame; it stays there until vplGo */
async function vplFill(v,id){let job=v.__job=(v.__job||0)+1,ok=()=>{if(v.__job!==job)throw Object.assign(new Error('changed'),{stale:true})};v.dataset.loopId=id;
 if(vplIsFeed(id)){let r=new Promise(res=>{v.addEventListener('loadeddata',res,{once:true});setTimeout(res,600)});vplBind(v);await r;ok();return}
 let blob=null;try{blob=await loadVJMedia(id)}catch(e){}ok();if(!blob)throw new Error('The saved video is missing. Add that VJ loop again.');
 let isVpc=false;try{isVpc=await VPCLoop.is(blob)}catch(e){}ok();
 let ready=new Promise((res,rej)=>{let t=setTimeout(()=>rej(new Error('Timed out loading saved VJ video')),15000);v.addEventListener('loadeddata',()=>{clearTimeout(t);res()},{once:true});v.addEventListener('error',()=>{clearTimeout(t);rej(new Error('Could not load saved VJ video'))},{once:true})});ready.catch(()=>{});
 if(isVpc){v.dataset.objectUrl='vpc:'+id+':'+Date.now();let pl=null;try{pl=await VPCLoop.play(blob,{hold:true})}catch(e){}if(v.__job!==job){try{pl&&pl.stop()}catch(e){}ok()}if(!pl)throw new Error('Could not load saved VJ video');v.__vpc=pl;v.srcObject=pl.stream;if(pl.again){let t=setInterval(()=>{if(v.__job!==job||v.readyState>=2)clearInterval(t);else pl.again()},150)}}
 else{v.preload='auto';v.src=v.dataset.objectUrl=URL.createObjectURL(blob);v.load();v.__job=job}
 await ready;ok()}
/* 1.4: a layer that does not show (bypassed, not the solo one, opacity 0) kept its decoder busy. After 2 s its video rests; when it shows again it is where it would have been */
function vplWake(v){let r=v.__rest;if(!r||v.__pz)return;v.__rest=null;if(!v.dataset.loopId||v.srcObject)return;let d=v.duration;if(d>0)try{v.currentTime=(r.at+(performance.now()-r.t)/1000*v.playbackRate)%d}catch(e){}v.play().catch(()=>{})}
setInterval(()=>{let now=performance.now();for(const E of VPL.all)if(!E.inp)for(const st of E.map.values())if(st.hid&&now-st.hid>2000&&now>VPLP.quiet&&st.mode==='video')for(const v of st.vids)if(v.dataset.loopId&&!v.__rest&&!v.srcObject&&!v.__vpc&&v.loop&&!v.paused&&v.readyState>=2){v.__rest={t:now,at:v.currentTime};v.pause()}},700);
/* 1.5: a paused input. A file's video and a .vpc's worker stop where they are; a source's video goes on showing the still that feeds.js gives (2: only its effects stand) */
function vplHold(v,on){if(!!v.__pz===!!on)return;let pl=v.__vpc;v.__pz=on?vplIsFeed(v.dataset.loopId)&&!pl?2:1:0;if(!on)v.__pzt=null;if(v.__pz===2||!v.dataset.loopId)return;if(pl&&pl.rest){pl.rest(on);v.play().catch(()=>{})}else if(on){/* a borrowed picture (share.js) stands by itself, and still gets the last one */if(!v.__lend)v.pause()}else if(v.__rest)vplWake(v);else if(v.readyState&&!(v.ended&&!v.loop))v.play().catch(()=>{})}
/* all layers: Presentation is paused. A clip that comes in meanwhile stands on its first picture */
function vplHoldAll(on){on=!!on;if(!!VPL.pz===on)return;VPL.pz=on;for(const E of VPL.all)if(!E.inp)for(const st of E.map.values())st.vids.forEach(v=>v.dataset.loopId&&vplHold(v,on))}
/* 1.6: starts a video where the same one already is in another window. at(): that place in seconds (it goes on counting, round after round). The video is sought a little ahead and let go when the other one gets there. lead 0: at() stands still, start exactly there */
const vplCirc=(x,d)=>d>0?((x+d/2)%d+d)%d-d/2:x;
async function vplJoin(v,...a){/* until it is there, its place says nothing (vplSpots) */v.__far=(v.__far||0)+1;try{await vplJoinTo(v,...a)}finally{v.__far--}}
async function vplJoinTo(v,at,loop=true,lead=.12){v.__rest=null;if(v.__lend||vplIsFeed(v.dataset.loopId)){v.play().catch(()=>{});return}let job=v.__job,me=v.__jn=(v.__jn||0)+1,ok=()=>v.__job===job&&v.__jn===me&&!v.__lend&&!v.__pz,pl=v.__vpc;
 if(pl){pl.go?.();let i=Math.round(at()*pl.fps),n=pl.n||1e9;pl.seek?.(loop?i%n:Math.min(i,n-1));v.play().catch(()=>{});return}
 let d=v.duration;if(!(d>0)||d===Infinity){v.play().catch(()=>{});return}
 v.pause();let r=v.playbackRate||1,D=loop?d:0,T=at()+lead*r;if(!loop&&T>=d-.03){v.currentTime=d;return}
 const jump=async T=>{let t0=performance.now();if(loop)T%=d;else T=Math.min(T,d-.03);if(Math.abs(v.currentTime-T)>.015)await new Promise(k=>{v.addEventListener('seeked',k,{once:true});setTimeout(k,2500);try{v.currentTime=T}catch(e){k()}});return(performance.now()-t0)/1000};
 let took=await jump(T);if(!ok())return;if(!lead){await v.play().catch(()=>{});return}
 /* there too early: wait. Too late (a jump takes long with few key frames, or on a busy computer): jump again, as far ahead as the last one took; the last bit is played a little faster */
 for(let t0=performance.now(),n=0;ok()&&!v.ended&&performance.now()-t0<9000;){let x=vplCirc(at()-v.currentTime,D)/r;
  if(x<-.02&&x>-3){v.pause();await lyricWait(-x*1000-3);if(ok())await v.play().catch(()=>{});return}
  if(v.paused)await v.play().catch(()=>{});if(Math.abs(x)<.03)break;
  if(x>.3&&n<4){n++;took=await jump(at()+(took*1.15+.05)*r);continue}
  if(v.readyState<3){await lyricWait(30);continue}/* the decoder is still starting */
  v.playbackRate=r*2;await lyricWait(Math.min(300,x*1000));if(v.playbackRate===r*2)v.playbackRate=r}}
/* where the clip of each layer is, noted by the main window from the window that plays them (Project Output, or itself): a window that opens, or takes over, goes on from there and not from the first frame */
const vplBoss=(()=>{try{return VP141.ui?window:/[?&]pv=1/.test(location.search)?window.parent:window.opener}catch(e){return null}})(),VPLS=new Map();
async function vplSpots(){let l=[];for(const[id,st]of VPL.map){let v=st.vids.find(v=>v.dataset.loopId&&v.dataset.loopId===st.id&&!vplIsFeed(st.id)&&v.readyState>=2);if(!v||v.__lend||v.__rest||v.__far||v.seeking||v.paused&&!v.__pz)continue;let pl=v.__vpc,p=pl?pl.where?await pl.where()/pl.fps:null:v.currentTime;if(p!=null)l.push([id,st.id,Math.max(0,p),v.__pz?0:v.playbackRate])}return l}
async function vplNote(){try{let w=outputConnected&&window.__outWin&&!__outWin.closed?__outWin:window,l=await w.vplSpots?.()||[],t=performance.now();for(const[id,src,p,r]of l)VPLS.set(id,{src,p,r,t})}catch(e){}}
function vplSpotAt(id,src){let s=VPLS.get(id);return s&&s.src===src?s.p+(performance.now()-s.t)/1000*s.r:null}
function vplFrom(id,src){try{if(vplBoss?.vplSpotAt)return vplBoss.vplSpotAt(id,src)}catch(e){}let a=VPL.last?.at?.[id];return a&&a[0]===src?a[1]+(performance.now()-VPL.lastAt)/1000*a[2]:null}
if(VP141.ui)setInterval(()=>{if(vplOn())vplNote()},250);
function vplGo(v){v.__rest=null;try{v.__vpc&&v.__vpc.go&&v.__vpc.go()}catch(e){}v.play().catch(()=>{})}
/* the slot's video leaves it (a new empty one takes its place). Only hidden here: pausing, moving or unloading a video can
   hold the thread for tens of ms, so vplTendNow does that later, one video at a time (vplPark) */
function vplRetire(st,i){let v=st.vids[i],n=vplVideo();if(v.__fxc&&typeof vfxDrop==='function')vfxDrop(v);v.getAnimations().forEach(a=>a.cancel());v.style.opacity='0';v.__paint=null;st.vids[i]=n;v.after(n);
 if(!v.dataset.loopId){v.remove();return}v.style.visibility='hidden';VPLP.old.push(v);vplTend(60)}
/* kept ready when it may be played again, else unloaded */
function vplPark(v){let id=v.dataset.loopId;v.style.visibility='';v.__rest=null;v.__pz=0;v.__pzt=null;v.pause();v.playbackRate=1;
 if(id&&!v.__lend&&!vplIsFeed(id)&&VPLP.want.includes(id)&&!VPLP.map.has(id)&&v.readyState>=2&&!v.error&&(!v.__vpc||v.__vpc.hold)){vplBox().append(v);try{if(v.__vpc)v.__vpc.hold();else v.currentTime=0}catch(e){}VPLP.map.set(id,{v,p:Promise.resolve()})}
 else{v.remove();VPLP.trash.push(v)}}
function vplWarm(ids){let web=typeof isWebOutput!=='undefined'&&isWebOutput;VPLP.want=!web&&Array.isArray(ids)?ids.filter(x=>typeof x==='string').slice(0,VPL_WARM):[];vplTend(0)}
function vplTend(ms){clearTimeout(VPLP.timer);VPLP.timer=setTimeout(vplTendNow,ms)}
function vplWarmFit(){let px=0,out=new Set();for(const id of VPLP.want){let v=VPLP.map.get(id)?.v;px+=(v&&v.videoWidth*v.videoHeight)||2073600;if(px>VPL_WARM_PX&&out.size)break;out.add(id)}return out}
function vplTendNow(){let now=performance.now();/* clips changed without a pause: what they leave behind must go all the same, or the graphics memory fills up */let many=VPLP.old.length+VPLP.trash.length>4;if(now<VPLP.quiet&&!many){vplTend(Math.min(VPLP.quiet-now+20,400));return}if(VPLP.trash.length>2){vplClearVideo(VPLP.trash.shift());vplTend(40);return}
 if(VPLP.old.length){vplPark(VPLP.old.shift());vplTend(60);return}
 if(VPLP.trash.length){vplClearVideo(VPLP.trash.shift());vplTend(40);return}
 let fit=vplWarmFit();for(const[id,e]of VPLP.map)if(!fit.has(id)){VPLP.map.delete(id);e.v.remove();vplClearVideo(e.v);vplTend(40);return}
 if(VPLP.filling)return;let used=new Set();for(const E of VPL.all)for(const st of E.map.values())st.vids.forEach(v=>used.add(v.dataset.loopId));
 let id=VPLP.want.find(id=>fit.has(id)&&!VPLP.map.has(id)&&!used.has(id)&&!(now-VPLP.bad.get(id)<30000));if(!id)return;
 let v=vplVideo(),e={v};vplBox().append(v);VPLP.map.set(id,e);VPLP.filling=true;e.p=vplFill(v,id);
 e.p.catch(()=>{if(VPLP.map.get(id)===e){VPLP.map.delete(id);VPLP.bad.set(id,performance.now());v.remove();vplClearVideo(v)}}).then(()=>{VPLP.filling=false;vplTend(60)})}
/* several layers change together: all wait until each has its first frame (0.8 s at most) */
function vplGroup(n){let g={};g.p=new Promise(r=>{let t=setTimeout(r,800);g.done=()=>{if(--n<=0){clearTimeout(t);r()}}});return g}
async function vplSwitch(st,id,tr,dur,grp,lid){let token=++st.token,ease='cubic-bezier(.4,0,.2,1)';
 let ops=st.vids.map(v=>v.dataset.loopId?Number(getComputedStyle(v).opacity)||0:0),fi=ops[1]>ops[0]?1:0;st.vids.forEach((v,i)=>{v.getAnimations().forEach(a=>a.cancel());v.style.opacity=String(ops[i])});
 st.cur=fi;if(st.vids[1-fi].dataset.loopId)vplRetire(st,1-fi);let from=st.vids[fi],to=st.vids[1-fi];
 let d=tr==='CUT'?0:Math.max(0,Number(dur)||0);
 if(id&&from.dataset.loopId===id){grp&&grp.done();if(d)await from.animate([{opacity:ops[fi]},{opacity:1}],{duration:d,easing:ease,fill:'forwards'}).finished.catch(()=>null);if(token===st.token){from.getAnimations().forEach(a=>a.cancel());from.style.opacity='1'}return}
 if(!id){if(grp){grp.done();await grp.p;if(token!==st.token)return}if(d&&from.dataset.loopId)await from.animate([{opacity:ops[fi]},{opacity:0}],{duration:d,easing:ease,fill:'forwards'}).finished.catch(()=>null);if(token===st.token)vplRetire(st,fi);return}
 let k=VPLP.map.has(id)?-1:VPLP.old.findIndex(v=>v.dataset.loopId===id&&!vplIsFeed(id)&&v.readyState>=2&&!v.error);if(k>=0){let v=VPLP.old.splice(k,1)[0];v.style.visibility='';VPLP.map.set(id,{v,p:Promise.resolve()})}
 let e=VPLP.map.get(id);if(e){VPLP.map.delete(id);VPLP.hot++;to.replaceWith(e.v);to=st.vids[1-fi]=e.v}else VPLP.cold++;
 try{await(e?e.p:vplFill(to,id))}catch(err){grp&&grp.done();if(token!==st.token)return;vplRetire(st,1-fi);if(VP141.ui&&!err.stale)msg(err.message||'Could not load saved VJ video.');return}
 if(grp){grp.done();await grp.p}if(token!==st.token)return;
 vplPaint(st,1-fi);if(lid&&vplFrom(lid,id)!=null){await vplJoin(to,()=>vplFrom(lid,id)??0,true,VPL.pz?0:.12);if(token!==st.token)return}else vplGo(to);if(VPL.pz)vplHold(to,true);VPLP.quiet=Math.max(VPLP.quiet,performance.now()+d+250);
 if(tr==='FTB'&&d){if(from.dataset.loopId)await from.animate([{opacity:ops[fi]},{opacity:0}],{duration:d/2,easing:ease,fill:'forwards'}).finished.catch(()=>null);if(token!==st.token)return;vplRetire(st,fi);await to.animate([{opacity:0},{opacity:1}],{duration:d/2,easing:ease,fill:'forwards'}).finished.catch(()=>null)}
 else if(d){await Promise.all([from.dataset.loopId?from.animate([{opacity:ops[fi]},{opacity:0}],{duration:d,easing:ease,fill:'forwards'}).finished.catch(()=>null):null,to.animate([{opacity:0},{opacity:1}],{duration:d,easing:ease,fill:'forwards'}).finished.catch(()=>null)])}
 if(token!==st.token)return;to.getAnimations().forEach(a=>a.cancel());to.style.opacity='1';if(st.vids[fi].dataset.loopId)vplRetire(st,fi);st.cur=1-fi}
/* p: {on, layers:[{id,liveId,opacity,blend,bypass,solo}], transition, duration}; o: {thumbs, thumb(id)} */
function vplApply(p,o={},E=VPL){if(E===VPL){VPL.last=p;VPL.lastAt=performance.now();for(const X of VPL.all)if(X!==VPL&&!X.inp)vplApply(p,X.e?.__mon?{}:o,X)/* a copy that is only looked at (inputs.js) always plays */}let root=E===VPL?vplRoot():E.root;if(!root)return;let on=!!p?.on,layers=on&&Array.isArray(p.layers)?p.layers:[],anySolo=layers.some(l=>l.solo),keep=new Set(layers.map(l=>l.id)),sw=[];root.classList.toggle('on',on&&layers.length>0);if(typeof proTf==='function')proTf(root,p.frame||null,p.move);
 for(const[id,st]of[...E.map]){if(!keep.has(id)){st.token++;st.vids.forEach(vplClearVideo);st.wrap.remove();E.map.delete(id)}}
 layers.forEach((l,i)=>{let st=E.map.get(l.id);if(!st){st=vplMakeState();E.map.set(l.id,st);root.append(st.wrap)}st.wrap.style.zIndex=String(i+1);st.wrap.style.mixBlendMode=l.blend||'normal';let vis=!l.bypass&&(!anySolo||l.solo);st.wrap.style.opacity=vis?String(Math.max(0,Math.min(1,Number(l.opacity)))):'0';if(st.wrap.style.opacity!=='0'){st.hid=0;st.vids.forEach(vplWake)}else if(!st.hid)st.hid=performance.now();let id=l.liveId||null;
  /* 2.0.1: the effects of the clip each loop came from (the effects code draws them, per video) */
  st.fxOff=!!l.fxOff||!!p.fxAllOff;if(id){st.fx.set(id,Array.isArray(l.fx)&&l.fx.length?l.fx:null);st.cs.set(id,l.cs||null)}
  if(o.thumbs){if(st.mode!=='thumb'){st.token++;st.vids.forEach(vplClearVideo);st.mode='thumb'}let t=id&&o.thumb?o.thumb(id):'';if(st.img.dataset.src!==t){st.img.dataset.src=t;if(t)st.img.src=t;else st.img.removeAttribute('src')}st.img.hidden=!t;st.id=id}
  else{if(st.mode!=='video'){st.mode='video';st.img.hidden=true;st.img.removeAttribute('src');st.img.dataset.src='';st.id=undefined}if(st.id!==id){/* first picture of this window: the clip may already run elsewhere */sw.push([st,id,st.id===undefined&&id?l.id:null]);st.id=id}st.vids.forEach((v,i)=>vplPaint(st,i,p.move))}});
 if(sw.length){VPLP.quiet=Math.max(VPLP.quiet,performance.now()+300);let g=sw.length>1?vplGroup(sw.length):null;sw.forEach(([st,id,lid])=>vplSwitch(st,id,p.transition,p.duration,g,lid))}
 /* only when the order changed: putting them back at every message laid out the whole picture again */{let l=[...root.children],o=l.slice().sort((a,b)=>(+a.style.zIndex)-(+b.style.zIndex));if(o.some((c,i)=>c!==l[i]))o.forEach(c=>root.append(c))}if(typeof vfxKick==='function')vfxKick()}
if(isOutputWindow&&!isOverlayPage&&!isChromaWindow&&typeof outputBus!=='undefined'&&outputBus)outputBus.addEventListener('message',e=>{if(e.data?.type==='vp-layers')vplApply(e.data);else if(e.data?.type==='vp-warm')vplWarm(e.data.ids);else if(e.data?.type==='vp-feeds-refresh')vplRebind()});
if(window.ResizeObserver&&$('#outputScreen'))new ResizeObserver(()=>{for(const E of VPL.all)for(const st of E.map.values())st.vids.forEach((v,i)=>vplPaint(st,i))}).observe($('#outputScreen'));
/* ---------- control window ---------- */
let vplRestoring=false;
function vplOn(){return S.vjLayout==='layers'}
/* Input mode: sources are inputs of their own, the layers (Presentation) show the VJ loops alone */
function vplNoFeed(id){return id&&S.inp?.on&&vplIsFeed(id)?null:id}
function vplPayload(){let known=vplKnown();return{type:'vp-layers',on:vplOn(),transition:S.transition,duration:proS().dur??(Number(S.vjDurations[S.durationIndex])||300),fxAllOff:vplFxAllOff,frame:proFrame('out'),move:proS().move||0,layers:S.comp.layers.map(l=>({id:proEng(l),liveId:vplNoFeed(l.liveId&&known.has(l.liveId)?l.liveId:proCarryId(l)),opacity:l.opacity,blend:l.blend,bypass:l.bypass,solo:l.solo,fx:l.liveId?proFx(l):proCarryFx(l),cs:l.liveId?proCs(l,'out'):proS().carry.get(l.id)?.cs||null,fxOff:!!l.fxOff||vplFxGated(l)}))}}
function vplOutput(){if(!VP141.ui)return;let p=vplPayload();try{VPLO.sent=JSON.stringify(p);VPLO.on=!!p.on}catch(e){}/* for the web pages, which cannot ask */p.at={};for(const l of p.layers){let t=vplSpotAt(l.id,l.liveId);if(t!=null)p.at[l.id]=[l.liveId,t,VPLS.get(l.id).r]}vplApply(p,{thumbs:outputConnected,thumb:id=>S.vjLoops.find(l=>l.id===id)?.thumbnail||''});try{if(outputBus&&vpBooted)outputBus.postMessage(p)}catch(e){}vplWarmSoon()}
/* the clips to keep ready (see VPLP), sent to the window that plays them: Project Output, or the stage while it is closed */
function vplWarmList(){if(!vplOn())return[];let C=S.comp,known=new Set(S.vjLoops.map(l=>l.id)),live=new Set(C.layers.map(l=>l.liveId)),out=[],put=id=>{if(id&&known.has(id)&&!live.has(id)&&!out.includes(id))out.push(id)},col=c=>{if(c!=null&&c>=0&&c<C.cols)C.layers.forEach(L=>put(L.cells[c]))};
 col(VPLP.hover);let s=song();if(s){let m=getLyricMap(s),at=pendingLyric===null?S.live:pendingLyric;for(let i=at+1;i<=at+8&&i<s.lines.length;i++)if(m[i]){if(vplIsCol(m[i]))col(vplColIndex(m[i]));else put(m[i]);break}}
 let c=C.liveCol;if(c==null){let L=C.layers.find(l=>l.liveCol!=null);c=L?L.liveCol:-1}
 col(c+1);VPLP.recent.forEach(id=>col(C.colIds.indexOf(id)));for(let k=1;k<C.cols;k++){col(c-k);col(c+k)}return out.slice(0,VPL_WARM)}
function vplWarmSend(force){clearTimeout(VPLP.due);VPLP.due=0;let ids=vplWarmList(),sig=ids.join()+outputConnected;if(!force&&sig===VPLP.sent)return;VPLP.sent=sig;vplWarm(outputConnected?[]:ids);try{if(outputBus&&vpBooted)outputBus.postMessage({type:'vp-warm',ids})}catch(e){}}
function vplWarmSoon(ms=120){if(!VPLP.due)VPLP.due=setTimeout(()=>{try{vplWarmSend()}catch(e){VPLP.due=0;console.error(e)}},ms)}
if(VP141.ui){
 S.vjLayout='layers';S.comp=vplClean(S.comp);
 /* 2.0.1: the layout belongs to the playlist. A playlist starts in SINGLE; LAYERS, once chosen (it asks first: vplAskLayers),
    stays on in that playlist for good (its meta's layers, kept in .vplibrary files too), so a service never flips between
    the two. SINGLE comes back only in another playlist. The library code applies it when a playlist opens. */
 let po=window.publishOutput;window.publishOutput=function(){let r=po.apply(this,arguments);vplOutput();return r};
 let pss=window.persistSongSettings;window.persistSongSettings=function(){let r=pss.apply(this,arguments),c=song();if(c&&c.settings)proDeckStore(),c.settings.comp=JSON.parse(JSON.stringify(S.comp));return r};
 let rss=window.restoreSongSettings;window.restoreSongSettings=function(index){let proWas=proCarryBefore();vplRestoring=true;let r;try{r=rss.apply(this,arguments)}finally{vplRestoring=false}{let c=S.songs[index]?.settings?.comp;S.comp=c?vplClean(c):vplFresh(S.comp)}proCarryAfter(proWas);if(vplOn()&&(S.liveLoop||vjPendingId))stopVJPlayback();vplRender();vplOutput();
  /* undo history: start from this song's composition; lyric redo steps of other songs are dropped (their lyric undo was reset) */
  VPH.future=VPH.future.filter(e=>e.k!=='lyr');VPH.song=S.songs[index];VPH.last=vplSnap();vplHistPaint();return r};
 /* one undo / redo timeline: lyric edits (Ctrl+Z / Ctrl+Y from the main script's lyric keys) and layer changes */
 vplUndoLyric0=window.undoLyricEdit;let cle=window.commitLyricEntries;
 if(typeof cle==='function')window.commitLyricEntries=function(s){let r=cle.apply(this,arguments);VPH.past.push({k:'lyr',s});if(VPH.past.length>100)VPH.past.shift();VPH.future=VPH.future.filter(e=>e.s!==s);try{vplHistSync()}catch(e){}vplHistPaint();return r};
 window.undoLyricEdit=function(){return vplUndo()};
 window.vpHistory={undo:vplUndo,redo:vplRedo,state:()=>({past:VPH.past.filter(e=>e.s===song()).map(e=>e.k),future:VPH.future.filter(e=>e.s===song()).map(e=>e.k)})};
 let cvl=window.changeVJLoop;window.changeVJLoop=function(number){if(vplOn()){if(vplRestoring)return Promise.resolve();let l=S.vjLoops[number-1];if(l)vplPlayLoop(l.id);return Promise.resolve()}return cvl.apply(this,arguments)};
 if(outputBus)outputBus.addEventListener('message',e=>{if(e.data?.type==='request'||e.data?.type==='output-closed'){vplOutput();VPLP.sent=''}});
}
/* playing and stopping clips: the outputs first, then the grid; saved once the transition is over (writing a large playlist
   takes a while, and the outputs share this thread) */
function vplCommitLive(){vplOutput();vplRender();vplHistRec();vplSaveSoon()}
function vplSaveNow(){if(!VPLP.save)return;clearTimeout(VPLP.save);VPLP.save=0;try{if(vlibBusy)return}catch(e){}/* a playlist that opens saves by itself */save()}
function vplSaveSoon(){clearTimeout(VPLP.save);VPLP.save=setTimeout(vplSaveNow,(Number(S.vjDurations[S.durationIndex])||300)+400)}
if(VP141.ui)addEventListener('pagehide',vplSaveNow);
function vplCommit(){vplBaseSync();vplFxPrune();vplRender();vplHistRec();save();vplOutputChanged()}
/* 2.0.8: a change of the grid that changes what the outputs show (a playing clip removed, its column or layer deleted)
   reaches the stage and the outputs: vplCommit and vplRender used to leave that to the next clip played. Sent once,
   after the change is made (a microtask: also after all of the block has run when this comes while it starts), and only
   when the payload differs from the last one sent; nothing in SINGLE unless LAYERS was on before. */
var VPLO={sent:'',on:false,due:false};
function vplOutputChanged(){if(!VPLO||VPLO.due)return;VPLO.due=true;queueMicrotask(()=>{VPLO.due=false;try{if(!VP141.ui)return;let p=vplPayload();if(!p.on&&!VPLO.on)return;if(JSON.stringify(p)!==VPLO.sent)vplOutput()}catch(e){console.error(e)}})}
function vplTrigger(li,col){let L=S.comp.layers[li];if(!L)return;let id=L.cells[col];S.comp.sel=li;proUnstage(L);if(!id){/* an empty slot fades its layer out to nothing (Resolume style), with the VJ transition */if(L.liveId||L.liveCol!=null){L.liveId=null;L.liveCol=null;vplCommitLive()}else vplRender();return}L.liveId=id;L.liveCol=col;vplCsSync(L);vplCommitLive()}
function vplTriggerColumn(col){if(col<0||col>=S.comp.cols)return;S.comp.layers.forEach(L=>{proUnstage(L);let id=L.cells[col]||null;L.liveId=id;L.liveCol=id?col:null;vplCsSync(L)});let was=S.comp.colIds[S.comp.liveCol];if(was&&S.comp.liveCol!==col)VPLP.recent=[was,...VPLP.recent.filter(x=>x!==was)].slice(0,3);S.comp.liveCol=col;vplCommitLive()}
function vplPlayLoop(id,li=S.comp.sel){let L=S.comp.layers[li];if(!L||!vplKnown().has(id))return;proUnstage(L);let c=L.cells.indexOf(id);L.liveId=id;L.liveCol=c>=0?c:null;vplCsSync(L);vplCommitLive()}
function vplClearLayer(li){let L=S.comp.layers[li];if(!L)return;proUnstage(L);L.liveId=null;L.liveCol=null;vplCommit()}
function vplClearAll(){S.comp.layers.forEach(L=>{proUnstage(L);L.liveId=null;L.liveCol=null});S.comp.liveCol=null;vplCommit()}
function vplToggle(li,key){let L=S.comp.layers[li];if(!L)return;L[key]=!L[key];vplCommit()}
function vplSelectLayer(li){S.comp.sel=Math.max(0,Math.min(S.comp.layers.length-1,li));vplRender();save()}
function vplNudgeOpacity(li,delta){let L=S.comp.layers[li];if(!L)return;L.opacity=Math.max(0,Math.min(1,Math.round((L.opacity+delta)*100)/100));vplCommit()}
function vplAddLayer(at=S.comp.layers.length){if(S.comp.layers.length>=VPL_MAX_LAYERS){msg('Up to '+VPL_MAX_LAYERS+' layers');return}S.comp.layers.splice(at,0,vplNewLayer(S.comp.cols));S.comp.sel=at;vplCommit()}
async function vplDeleteLayer(li){let C=S.comp,L=C.layers[li];if(!L||C.layers.length<=1)return;if(L.cells.some(Boolean)&&!(await vpConfirm('Delete '+vplLayerName(L,li)+'?','Its clips are removed from the layer. The VJ loops stay in the library.','DELETE')))return;C.layers.splice(li,1);C.sel=Math.max(0,Math.min(C.layers.length-1,C.sel>li?C.sel-1:C.sel));vplCommit()}
function vplInsertColumn(at){let C=S.comp;if(C.cols>=VPL_MAX_COLS){msg('Up to '+VPL_MAX_COLS+' columns');return}C.cols++;C.colIds.splice(at,0,vplUid());C.layers.forEach(L=>{L.cells.splice(at,0,null);if(L.liveCol!==null&&L.liveCol>=at)L.liveCol++});if(C.liveCol!==null&&C.liveCol>=at)C.liveCol++;vplCommit()}
async function vplDeleteColumn(col){let C=S.comp;if(C.cols<=1)return;if(C.layers.some(L=>L.cells[col])&&!(await vpConfirm('Delete column '+(col+1)+'?','Its clips are removed from every layer. The VJ loops stay in the library.','DELETE')))return;C.cols--;let gone=VPL_COL+C.colIds.splice(col,1)[0],s=song();C.layers.forEach(L=>{L.cells.splice(col,1);if(L.liveCol===col){L.liveCol=null;L.liveId=null}else if(L.liveCol!==null&&L.liveCol>col)L.liveCol--});if(C.liveCol===col)C.liveCol=null;else if(C.liveCol!==null&&C.liveCol>col)C.liveCol--;
 if(s){let m=getLyricMap(s);for(const k of Object.keys(m))if(m[k]===gone)delete m[k];decorateLyrics()}vplCommit()}
/* 2.0.8: a playing clip taken off its cell (Remove clip, Remove all clips in column) stops; it kept playing, off the grid,
   until another clip was played */
function vplSetCell(li,col,id){let L=S.comp.layers[li];if(!L||col<0||col>=S.comp.cols)return;if(L.liveCol===col&&L.cells[col]!==id){L.liveCol=null;if(!id)L.liveId=null}L.cells[col]=id}
/* ---------- order and size: layers and columns move by dragging (or the right-click menus) and RESET puts them back ---------- */
const vplReorder=(n,from,to)=>{let o=[...Array(n).keys()];o.splice(to,0,o.splice(from,1)[0]);return o};
function vplMoveLayer(from,to){let C=S.comp;to=Math.max(0,Math.min(C.layers.length-1,to));if(from===to||!C.layers[from])return;let sel=C.layers[C.sel];
 /* an unnamed layer keeps its name when it moves (names are by position otherwise) */
 let ord=vplReorder(C.layers.length,from,to);ord.forEach((old,i)=>{let L=C.layers[old];if(!L.name&&old!==i)L.name='Layer '+(old+1)});C.layers=ord.map(i=>C.layers[i]);C.sel=Math.max(0,C.layers.indexOf(sel));vplCommit();msg(vplLayerName(C.layers[to],to)+' moved')}
function vplColOrder(ord){let C=S.comp,at=i=>ord.indexOf(i);C.colIds=ord.map(i=>C.colIds[i]);C.layers.forEach(L=>{L.cells=ord.map(i=>L.cells[i]);if(L.liveCol!=null)L.liveCol=at(L.liveCol)});if(C.liveCol!=null)C.liveCol=at(C.liveCol);if(typeof decorateLyrics==='function')decorateLyrics()}
function vplMoveColumn(from,to){let C=S.comp;to=Math.max(0,Math.min(C.cols-1,to));if(from===to||from<0||from>=C.cols)return;vplColOrder(vplReorder(C.cols,from,to));vplCommit();msg('Column '+(from+1)+' moved to '+(to+1))}
function vplSetHeight(li,h,commit=true){let C=S.comp,Ls=li==null?C.layers:[C.layers[li]].filter(Boolean);h=h==null?null:Math.round(Math.max(VPL_SQMIN,Math.min(VPL_SQMAX,h)));Ls.forEach(L=>L.h=h===VPL_SQ?null:h);if(commit){vplCommit();vplCapStage()}}
function vplResetLayout(){let C=S.comp;vplBaseSync();if(!vplMoved()&&!vplSized()){msg('Layers and columns are already in their original order and size');return}let sel=C.layers[C.sel],pos=new Map(C.base.L.map((id,i)=>[id,i]));
 C.layers=C.layers.slice().sort((a,b)=>pos.get(a.id)-pos.get(b.id));C.layers.forEach((L,i)=>{L.h=null;if(L.name==='Layer '+(i+1))L.name=''});C.sel=Math.max(0,C.layers.indexOf(sel));
 let cp=new Map(C.base.C.map((id,i)=>[id,i]));vplColOrder([...Array(C.cols).keys()].sort((a,b)=>cp.get(C.colIds[a])-cp.get(C.colIds[b])));vplCommit();vplCapStage();msg('Layers and columns are back in their original order and size')}
/* ---------- undo / redo: one timeline (per song) for lyric edits and layer changes; Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) ----------
   A layer change is anything vplCommit saves that changes the composition itself (slots, layers, columns, order, height,
   name, blend, opacity, bypass, solo); playing and stopping clips is not a change. Lyric edits keep the main script's own
   undo (lyrUndo), with redo added here. */
function vplColLinks(s){let m=getLyricMap(s),o={};for(const k of Object.keys(m))if(vplIsCol(m[k]))o[k]=m[k];return o}
function vplSnap(){let C=S.comp,s=song();return JSON.stringify({cols:C.cols,colIds:C.colIds,base:C.base||null,layers:C.layers.map(L=>({id:L.id,name:L.name,opacity:L.opacity,blend:L.blend,bypass:L.bypass,solo:L.solo,h:L.h??null,cells:L.cells,fxOff:!!L.fxOff})),fx:Object.fromEntries(Object.entries(C.fx||{}).map(([k,e])=>[k,{...e,out:undefined}])),links:s?vplColLinks(s):{}})}
function vplHistSync(){VPH.song=song();VPH.last=vplSnap()}
function vplHistKey(a,b){try{let x=JSON.parse(a),y=JSON.parse(b);if(x.cols!==y.cols||x.layers.length!==y.layers.length)return'x';let d=[];y.layers.forEach((L,i)=>{let P=x.layers[i];if(P.id!==L.id){d.push('x');return}for(const k of['opacity','h'])if(P[k]!==L[k])d.push(k+':'+L.id);if(JSON.stringify({...P,opacity:0,h:0})!==JSON.stringify({...L,opacity:0,h:0}))d.push('x')});return d.length===1?d[0]:'x'}catch(e){return'x'}}
function vplHistRec(){if(VPH.mute||!VP141.ui)return;let s=song(),now=vplSnap();if(VPH.song!==s||VPH.last==null){VPH.song=s;VPH.last=now;return}if(now===VPH.last)return;
 let key=vplHistKey(VPH.last,now),t=Date.now(),top=VPH.past[VPH.past.length-1];
 /* repeated nudges of one layer's opacity (keys) become one step */
 if(!(key!=='x'&&top&&top.k==='comp'&&top.s===s&&top.key===key&&t-VPH.t<1500)){VPH.past.push({k:'comp',s,st:VPH.last,key});if(VPH.past.length>100)VPH.past.shift()}
 VPH.future=VPH.future.filter(e=>e.s!==s);VPH.last=now;VPH.t=t;vplHistPaint()}
function vplHistApply(st){let o=JSON.parse(st),C=S.comp,s=song(),live=new Map(C.layers.map(L=>[L.id,{id:L.liveId,col:L.liveCol!=null?C.colIds[L.liveCol]:null}])),cl=C.liveCol!=null?C.colIds[C.liveCol]:null,sel=C.layers[C.sel]?.id,shown=new Map(C.layers.filter(L=>L.liveId&&L.liveCol!=null).map(L=>[vplFxKey(L,L.liveCol),{id:L.liveId,cs:vplCsLive(L,'out')}]));
 C.cols=o.cols;C.colIds=o.colIds.slice();C.base=o.base;C.fx=JSON.parse(JSON.stringify(o.fx||{}));
 C.layers=o.layers.map(x=>{let p=live.get(x.id)||{},lc=p.col?C.colIds.indexOf(p.col):-1;return{...x,cells:x.cells.slice(),liveId:p.id||null,liveCol:lc>=0&&x.cells[lc]===p.id?lc:null}});
 /* Clip Settings undone wait in Preview, as any edit of them does */
 if(!S.proLive)for(const L of C.layers){if(!L.liveId||L.liveCol==null)continue;let k=vplFxKey(L,L.liveCol),w=shown.get(k),e=C.fx[k];if(!w||w.id!==L.liveId||JSON.stringify(w.cs)===JSON.stringify(e&&e.set||null))continue;(e||(C.fx[k]={loop:L.liveId,list:[]})).out=w.cs}
 let ci=cl?C.colIds.indexOf(cl):-1;C.liveCol=ci>=0?ci:null;let si=C.layers.findIndex(L=>L.id===sel);C.sel=si>=0?si:Math.max(0,Math.min(C.sel,C.layers.length-1));
 /* lyric links to columns: put back the ones a deleted column took, drop the ones whose column is gone again */
 if(s){let m=getLyricMap(s),have=new Set([...C.colIds,...proDeckCols()]);for(const k of Object.keys(m))if(vplIsCol(m[k])&&!have.has(m[k].slice(VPL_COL.length)))delete m[k];for(const[k,v]of Object.entries(o.links||{}))if(!m[k]&&have.has(v.slice(VPL_COL.length))&&+k<(s.lines||[]).length)m[k]=v}
 VPH.mute++;try{vplCommit()}finally{VPH.mute--}VPH.last=vplSnap();VPH.song=s;if(typeof decorateLyrics==='function')decorateLyrics();vplCapStage()}
function vplUndo(){let s=song();if(!s){msg('Nothing to undo.');return false}vplHistRec();
 for(let i;(i=vplHistFor(VPH.past,s))>=0;){let e=VPH.past.splice(i,1)[0];
  if(e.k==='lyr'){let u=lyrUndo[lyrUndo.length-1];if(!u||u.s!==s)continue;lyricLookKeep();VPH.future.push({k:'lyr',s,snap:{lines:s.lines.slice(),map:{...getLyricMap(s)},looks:copyLooks(getLyricLooks(s)),live:S.live}});vplUndoLyric0();vplHistSync();vplHistPaint();return true}
  VPH.future.push({k:'comp',s,st:vplSnap(),key:e.key});vplHistApply(e.st);vplHistPaint();msg('Undone (layers)');return true}
 vplHistPaint();msg('Nothing to undo.');return false}
function vplRedo(){let s=song();if(!s){msg('Nothing to redo.');return false}
 for(let i;(i=vplHistFor(VPH.future,s))>=0;){let e=VPH.future.splice(i,1)[0];
  if(e.k==='lyr'){lyricLookKeep();lyrUndo.push({s,lines:s.lines.slice(),map:{...getLyricMap(s)},looks:copyLooks(getLyricLooks(s)),live:S.live});if(lyrUndo.length>50)lyrUndo.shift();VPH.past.push({k:'lyr',s});s.lines=e.snap.lines.slice();s.lyricLoops={...e.snap.map};s.lyricLooks=copyLooks(e.snap.looks)||{};if(pendingLyric===null)S.live=Math.max(0,Math.min(e.snap.live,s.lines.length-1));lyrSel.clear();lyrAnchor=null;save();render();vplHistSync();vplHistPaint();msg('Redone');return true}
  VPH.past.push({k:'comp',s,st:vplSnap(),key:e.key});vplHistApply(e.st);vplHistPaint();msg('Redone (layers)');return true}
 vplHistPaint();msg('Nothing to redo.');return false}
function vplHistPaint(){let s=song(),bu=$('#vpDeck [data-vt=undo]'),br=$('#vpDeck [data-vt=redo]'),rs=$('#vpDeck [data-vt=reset]');if(bu)bu.disabled=vplHistFor(VPH.past,s)<0;if(br)br.disabled=vplHistFor(VPH.future,s)<0;if(rs)rs.disabled=!vplMoved()&&!vplSized()}
window.vpLayersForget=ids=>{let set=new Set(ids),live=false;S.comp.layers.forEach(L=>{L.cells=L.cells.map(id=>set.has(id)?null:id);if(set.has(L.liveId)){L.liveId=null;L.liveCol=null;live=true}});proDeckForget(set);vplRender();if(live)vplOutput();if(VPH.song===song())VPH.last=vplSnap()};
window.vpLayers={on:vplOn,triggerColumn:vplTriggerColumn,trigger:vplTrigger,clearLayer:vplClearLayer,clearAll:vplClearAll,toggle:vplToggle,select:vplSelectLayer,nudge:vplNudgeOpacity,setLayout:(m,quiet)=>vplSetLayout(m,quiet),want:(m,at)=>vplWantLayout(m,at),playLoop:vplPlayLoop,assignLyricColumn:(i,col)=>vplAssignLyricColumn(i,col),pick:(li,col)=>vplPicker(li,col,$('#vplGrid .vpl-cell[data-layer="'+li+'"][data-col="'+col+'"]')),importFiles:(files,li,col)=>vplImportFiles(files,li,col)};
/* ---------- lyric links: a lyric can hold a column ('@col:<id>') as well as a VJ loop id ---------- */
function vplIsCol(v){return typeof v==='string'&&v.startsWith(VPL_COL)}
function vplColIndex(v){return vplIsCol(v)?S.comp.colIds.indexOf(v.slice(VPL_COL.length)):-1}
function vplAssignLyricColumn(i,col){let s=song();if(!s||!Number.isInteger(i)||i<0||i>=s.lines.length||!Number.isInteger(col)||col<0||col>=S.comp.cols)return;getLyricMap(s)[i]=VPL_COL+S.comp.colIds[col];save();decorateLyrics();msg('Column '+(col+1)+' linked to lyric '+(i+1));if(i===S.live&&pendingLyric===null)applyLyricLoop(i)}
/* ---------- layout + grid UI ---------- */
/* nosave: a playlist that is opening (vlibSwitch) sets its layout before its songs' loops are restored, and save() would
   write the loops still in use (the other playlist's) into its open song; vlibSwitch saves once it has loaded */
function vplSetLayout(mode,quiet,nosave){if(!VP141.ui)return;mode='layers';/* Pro: layers only */
 /* the open playlist keeps its layout (library code: meta.layers) */
 try{let m=typeof vlibMeta==='function'&&vlibMeta(S.playlistId);if(m){if(mode==='layers')m.layers=true;else delete m.layers}}catch(e){}
 if(S.vjLayout===mode)return;vplPickerClose();S.panes=S.panes||{};
 /* each layout keeps its own stage height: the layers deck needs more room under the stage than the loop library */
 let r0=+S.panes.stageRatio;if(r0>0)S.panes['stageRatio_'+S.vjLayout]=r0;else delete S.panes['stageRatio_'+S.vjLayout];S.vjLayout=mode;let r1=+S.panes['stageRatio_'+mode];S.panes.stageRatio=r1>0?r1:0;
 if(mode==='layers')stopVJPlayback();renderLoops();vplPlaceDeck();vplRender();if(typeof applyPaneSizes==='function')applyPaneSizes();decorateLyrics();if(!nosave)save();
 if(!quiet)msg(mode==='layers'?'VJ LAYERS on for this playlist — Layer 1 is at the bottom':'Single VJ loop mode')}
/* 2.0.1: switching to LAYERS asks first, every time (no "don't ask again"), in a small box at the click (or at the layout
   buttons for a key or a MIDI control), not in the middle of the screen. LAYERS then stays on in this playlist. */
let vplPtr={x:0,y:0,t:0};addEventListener('pointerdown',e=>{vplPtr={x:e.clientX,y:e.clientY,t:Date.now()}},true);
function vplAskLayers(at){return new Promise(res=>{document.getElementById('vplLockAsk')?.__done?.(false);
 let x,y;if(at&&Number.isFinite(at.x)){x=at.x;y=at.y}else if(Date.now()-vplPtr.t<700){x=vplPtr.x;y=vplPtr.y}else{let b=$('.vp-layout-toggle [data-layout="layers"]')?.getBoundingClientRect();if(b&&b.width){x=b.left+b.width/2;y=b.bottom}else{x=innerWidth/2;y=innerHeight/2}}
 let box=document.createElement('div');box.id='vplLockAsk';box.className='vpl-lock-ask';box.setAttribute('role','alertdialog');box.setAttribute('aria-labelledby','vplLockAskT');
 box.innerHTML='<b id="vplLockAskT">Switch this playlist to LAYERS?</b><p>LAYERS stays on in this playlist for good. SINGLE comes back only in another playlist (or a new one).</p><div class="vpl-lock-btns"><button type="button" class="vpl-lock-no">CANCEL</button><button type="button" class="vpl-lock-yes">SWITCH TO LAYERS</button></div>';
 document.body.append(box);let r=box.getBoundingClientRect(),m=8,left=Math.min(Math.max(m,x-r.width/2),innerWidth-r.width-m),top=y+12+r.height>innerHeight-m?Math.max(m,y-12-r.height):y+12;box.style.left=left+'px';box.style.top=top+'px';
 let done=v=>{if(box.__gone)return;box.__gone=true;removeEventListener('pointerdown',out,true);removeEventListener('keydown',key,true);box.remove();res(v)},
  out=e=>{if(!box.contains(e.target))done(false)},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(false)}else if(e.key==='Tab'){let bs=[...box.querySelectorAll('button')],i=bs.indexOf(document.activeElement);e.preventDefault();bs[(i+(e.shiftKey?-1:1)+bs.length)%bs.length].focus()}else if(e.key!=='Enter'&&e.key!==' ')e.stopPropagation()};
 box.__done=done;box.querySelector('.vpl-lock-no').onclick=()=>done(false);box.querySelector('.vpl-lock-yes').onclick=()=>done(true);
 setTimeout(()=>{addEventListener('pointerdown',out,true);addEventListener('keydown',key,true)},0);box.querySelector('.vpl-lock-no').focus({preventScroll:true})})}
/* what the buttons, keys and MIDI ask for: LAYERS after the box says yes; SINGLE is refused while the playlist is in LAYERS */
async function vplWantLayout(mode,at){if(!VP141.ui)return false;return true;mode=mode==='layers'?'layers':'single';if(S.vjLayout===mode)return true;
 if(mode==='single'){msg('This playlist stays in LAYERS. Open another playlist (or make a new one) for SINGLE.');return false}
 if(!(await vplAskLayers(at)))return false;vplSetLayout('layers');return true}
/* in LAYERS the stage gives up height when the deck would not fit under it (up to 55% of the window); the capped height is
   stored back as the stage ratio, so the stage splitter moves from the height on screen */
/* deck height the stage leaves free: the bar, the column row and one row per layer with the smallest square slot (60 px + strip) */
/* deck height the stage leaves free: the bar, the column row and each layer row (its square + strip) */
function vplNeedH(){return 177+S.comp.layers.reduce((n,L)=>n+vplSq(L)+18,0)}
function vplCapStage(){if(!vplOn())return;vplStageX();let m=$('.main'),root=document.documentElement;if(!m)return;let mh=m.clientHeight,max=Math.round(mh-Math.min(mh*.55,vplNeedH())-14),cur=parseFloat(root.style.getPropertyValue('--stage-height'))||0;if(cur>max&&max>=106){root.style.setProperty('--stage-height',max+'px');let mw=m.clientWidth;if(mw>0)S.panes.stageRatio=(max-18)/mw}}
/* LAYERS layout variables: the lyrics width (the splitter between deck and lyrics, S.panes.layersLyrW) and where the stage
   starts, so it stays where it is in SINGLE while .main runs the full width under the playlist and settings */
function vplLyrWidth(){let w=Math.round(+S.panes?.layersLyrW||0);document.documentElement.style.setProperty('--vpl-lyr-w',w>=240?w+'px':'28%')}
function vplStageX(){let app=$('.app'),st=$('aside.settings');if(!app||!st)return;let sp=$('#split-presets');if(!sp||!sp.offsetWidth)sp=$('#split-settings');let edge=sp&&sp.offsetWidth?sp.getBoundingClientRect().right:st.getBoundingClientRect().right,cs=getComputedStyle(app),gap=parseFloat(cs.columnGap)||0,left=app.getBoundingClientRect().left+(parseFloat(cs.paddingLeft)||0);document.documentElement.style.setProperty('--vpl-stage-x',Math.max(0,Math.round(edge+gap-left))+'px')}
/* clip slots (Resolume style): a fixed square picture (VPL_SQ) with the name strip below; a resized layer stretches its slots
   to its own height (L.h), the width stays */
function vplFitCols(){let g=$('#vplGrid');if(!g||!S.comp)return;g.style.setProperty('--vpl-sq',VPL_SQ+'px');g.style.setProperty('--vpl-cw',VPL_CW+'px')}
function vplPlaceDeck(){let on=vplOn();document.body.classList.toggle('vp-layers-mode',on);let t=$('.panel.controls .vpl-ttl');if(t)t.textContent=on?'VJ LAYERS':'VJ LOOPS';vplLyrWidth();if(on)vplStageX();
 all('.vp-layout-toggle [data-layout]').forEach(b=>{let a=b.dataset.layout===S.vjLayout;b.classList.toggle('on',a);b.setAttribute('aria-pressed',String(a));
  /* 2.0.1: in LAYERS the SINGLE button is gone (LAYERS stays on in this playlist) */
  if(b.dataset.layout==='single')b.hidden=on;else b.title=on?'LAYERS is on in this playlist for good (open another playlist for SINGLE)':'LAYERS: stack loops in layers with blend modes (asks first: it stays on in this playlist)'});if(typeof renderVJStillMonitor==='function')renderVJStillMonitor();window.dispatchEvent(new Event('resize'))}
function vplEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function vplShort(n){return String(n||'').replace(/\.(mp4|mov|vpc|webm|m4v)$/i,'')}
/* ---------- slot picker: choose a VJ loop for a slot, or add video files ---------- */
function vplPickerClose(){document.getElementById('vplPicker')?.remove()}
function vplPicker(li,col,anchor){if(!VP141.ui)return;vpMenuClose();vplPickerClose();let L=S.comp.layers[li];if(!L||col<0||col>=S.comp.cols)return;let cur=L.cells[col],nm=vplLayerName(L,li),full=S.vjLoops.length>=50,p=document.createElement('div');
 p.id='vplPicker';p.className='vpl-picker';p.setAttribute('role','dialog');p.setAttribute('aria-label','Choose a VJ loop for '+nm+', column '+(col+1));
 p.innerHTML='<div class="vpl-pk-head"><b>'+vplEsc(nm)+' · COLUMN '+(col+1)+'</b><span>'+S.vjLoops.length+' / 50 VJ LOOPS</span><button type="button" class="vpl-pk-x" title="Close (Esc)" aria-label="Close">'+vpIcon('x',12)+'</button></div>'
  +'<div class="vpl-pk-grid">'+(S.vjLoops.length?S.vjLoops.map((l,i)=>'<button type="button" class="vpl-pk-tile'+(cur===l.id?' on':'')+'" data-id="'+vplEsc(l.id)+'" title="'+vplEsc((i+1)+' · '+l.name)+'">'+(l.thumbnail?'<img src="'+l.thumbnail+'" alt="" draggable="false">':'')+'<b>'+(i+1)+'</b><i>'+vplEsc(vplShort(l.name))+'</i></button>').join(''):'<p class="vpl-pk-empty">No VJ loops yet. Add video files here, or drop them on a slot.</p>')+'</div>'
  +'<div class="vpl-pk-foot"><button type="button" class="vpl-pk-src" title="Video, picture, camera, screen, NDI or colour">'+vpIcon('plus',12)+' ADD SOURCE…</button>'+(vplIsFeed(cur)?'<button type="button" class="vpl-pk-set">SOURCE SETTINGS…</button>':'')+'<button type="button" class="vpl-pk-add"'+(full?' disabled title="Maximum of 50 VJ loops"':' title="MP4, MOV or VPC. Several files fill the slots to the right."')+'>'+vpIcon('plus',12)+' VIDEO FILES…</button>'+(cur?'<button type="button" class="vpl-pk-rm">'+vpIcon('trash',12)+' REMOVE CLIP</button>':'')+'</div>';
 document.body.append(p);let r=anchor&&anchor.isConnected?anchor.getBoundingClientRect():{left:innerWidth/2,right:innerWidth/2,top:innerHeight/3},pr=p.getBoundingClientRect(),x=r.right+6,y=r.top;if(x+pr.width>innerWidth-6)x=r.left-pr.width-6;
 p.style.left=Math.max(6,Math.min(x,innerWidth-pr.width-6))+'px';p.style.top=Math.max(6,Math.min(y,innerHeight-pr.height-6))+'px';
 p.addEventListener('click',e=>{let t=e.target.closest('.vpl-pk-tile');if(t){vplPickerClose();vplSetCell(li,col,t.dataset.id);vplCommit();return}if(e.target.closest('.vpl-pk-src')){vplPickerClose();window.vpAddSource({layer:li,col});return}if(e.target.closest('.vpl-pk-set')){vplPickerClose();window.vpFeeds.dialog(cur);return}if(e.target.closest('.vpl-pk-add')){vplPickerClose();vplAddFiles(li,col);return}if(e.target.closest('.vpl-pk-rm')){vplPickerClose();vplSetCell(li,col,null);vplCommit();return}if(e.target.closest('.vpl-pk-x'))vplPickerClose()});
 (p.querySelector('.vpl-pk-tile.on')||p.querySelector('.vpl-pk-tile')||p.querySelector('.vpl-pk-add'))?.focus({preventScroll:true})}
let vplFileIn=null;
function vplAddFiles(li,col){if(S.vjLoops.length>=50){msg('You can add up to 50 VJ loops.');return}if(!vplFileIn){vplFileIn=document.createElement('input');vplFileIn.type='file';vplFileIn.id='vplFile';vplFileIn.multiple=true;vplFileIn.accept='video/mp4,video/quicktime,.mp4,.mov,.vpc';vplFileIn.hidden=true;document.body.append(vplFileIn)}
 vplFileIn.onchange=()=>{let f=[...vplFileIn.files];vplFileIn.value='';if(f.length)vplImportFiles(f,li,col)};vplFileIn.click()}
/* adds the videos to the VJ loop library and puts them in this layer's slots from col to the right (adding columns if needed) */
async function vplImportFiles(files,li,col){let comp=S.comp,L=comp.layers[li];if(!L)return;/* a title from vMix is a source */let gt=[...files].filter(f=>/\.gtzip$/i.test(f.name));if(gt.length){let c=col;for(const f of gt)try{let id=await window.vpFeeds.title.add(f);if(S.comp!==comp||!comp.layers.includes(L))return;if(c>=comp.cols){if(comp.cols>=VPL_MAX_COLS)break;vplInsertColumn(comp.cols)}vplSetCell(comp.layers.indexOf(L),c++,id);vplCommit();msg('Title added: '+f.name)}catch(e){msg(f.name+': '+e.message)}return}let vids=[...files].filter(f=>/\.(mp4|mov|vpc)$/i.test(f.name)||f.type==='video/mp4'||f.type==='video/quicktime'),added=0,skipped=files.length-vids.length,c=col;
 if(!vids.length){msg('Only MP4, MOV or VPC videos can go in a slot.');return}msg('Adding '+vids.length+' video'+(vids.length===1?'':'s')+'…');
 for(const f of vids){if(S.vjLoops.length>=50){skipped++;continue}let ok=false;try{ok=await handleVJFile(f,'SINGLE LOOPS',true,false)}catch(e){}if(!ok){skipped++;continue}added++;
  let at=comp.layers.indexOf(L);if(S.comp!==comp||at<0)continue;if(c>=comp.cols){if(comp.cols>=VPL_MAX_COLS)continue;vplInsertColumn(comp.cols)}vplSetCell(at,c,S.vjLoops[S.vjLoops.length-1].id);c++;vplRender()}
 if(S.comp===comp)vplCommit();msg(added?added+' video'+(added===1?'':'s')+' added to '+vplLayerName(L,Math.max(0,comp.layers.indexOf(L)))+(skipped?' ('+skipped+' skipped)':''):'No videos were added'+(S.vjLoops.length>=50?': the library has 50 VJ loops.':'.'))}
function vplRender(){if(!VP141.ui)return;let g=$('#vplGrid');if(!g)return;let C=S.comp,known=vplKnown(),anySolo=C.layers.some(l=>l.solo);
 /* 2.0.7: a live clip whose loop is gone (deleted) also leaves the stage and the outputs: they were only told at the next
    clip played, so a deleted loop kept playing there */
 let dropped=false;C.layers.forEach(L=>{L.cells=L.cells.map(id=>id&&known.has(id)?id:null);if(L.liveId&&!known.has(L.liveId)){L.liveId=null;L.liveCol=null;dropped=true}});
 if(dropped)vplOutputChanged();
 g.style.setProperty('--vpl-cols',C.cols);vplFitCols();let key=window.vpKeyLabel||(()=>''),h='<div class="vpl-corner"><button type="button" class="vpl-x" data-a="clear-all" title="Clear all layers'+(key('layers.clearAll')?' ('+key('layers.clearAll')+')':'')+'" aria-label="Clear all layers">X</button><span>LAYERS</span><button type="button" class="vpl-cb" data-vt="add-layer" title="Add a layer on top" aria-label="Add a layer">'+VPL_ADDL+'</button><button type="button" class="vpl-cb" data-vt="add-col" title="Add a column" aria-label="Add a column">'+VPL_ADDC+'</button></div>';
 for(let c=0;c<C.cols;c++){let k=key('layers.column.'+(c+1));h+='<button type="button" class="vpl-col'+(C.liveCol===c?' live':'')+'" data-col="'+c+'" draggable="true" title="Play column '+(c+1)+(k?' ('+k+')':'')+' · drag sideways to move it · drag onto a lyric to link it" aria-label="Play column '+(c+1)+'">'+(c+1)+'</button>'}
 for(let i=C.layers.length-1;i>=0;i--){let L=C.layers[i],now=L.liveId&&known.get(L.liveId),muted=anySolo&&!L.solo,nm=vplEsc(vplLayerName(L,i)),sq=' style="--sq:'+vplSq(L)+'px"';
  h+='<div class="vpl-head'+(C.sel===i?' sel':'')+(L.bypass?' bypassed':'')+(muted?' muted':'')+'" data-layer="'+i+'"'+sq+' role="group" aria-label="'+nm+'"><span class="vpl-grip" draggable="true" title="Drag up or down to move '+nm+'" aria-hidden="true"></span><span class="vpl-rs" title="Drag to stretch '+nm+' taller or shorter (Shift: every layer) · double-click: original size" aria-hidden="true"></span><div class="vpl-row1"><button type="button" class="vpl-x" data-a="clear" title="Clear '+nm+'" aria-label="Clear '+nm+'">X</button><button type="button" class="vpl-b'+(L.bypass?' on':'')+'" data-a="bypass" title="Bypass: hide '+nm+' (it keeps playing)" aria-pressed="'+L.bypass+'">B</button><button type="button" class="vpl-s'+(L.solo?' on':'')+'" data-a="solo" title="Solo: show only soloed layers" aria-pressed="'+L.solo+'">S</button><span class="vpl-name" title="Click to select · double-click to rename">'+nm+'</span>'+(now?'<em class="vpl-now" title="Playing: '+vplEsc(now.l.name)+'">'+(now.n||'S')+'</em>':'')+'</div>'
   +'<div class="vpl-row2"><select class="vpl-blend" data-a="blend" title="Blend mode" aria-label="Blend mode of '+nm+'">'+VPL_BLENDS.map(([v,t])=>'<option value="'+v+'"'+(L.blend===v?' selected':'')+'>'+t+'</option>').join('')+'</select><label class="vpl-op" title="Opacity of '+nm+'"><input type="range" min="0" max="100" step="1" value="'+Math.round(L.opacity*100)+'" data-a="opacity" aria-label="Opacity of '+nm+'" style="--v:'+Math.round(L.opacity*100)+'%"><output>'+Math.round(L.opacity*100)+'</output></label></div></div>';
  for(let c=0;c<C.cols;c++){let id=L.cells[c],k=id&&known.get(id),live=!!k&&L.liveId===id&&L.liveCol===c;
   let where=nm+', column '+(c+1),fxl=k?vplFxOf(L,c,C):null,fxs=!!k&&C.fxSel===vplFxKey(L,c,C),fxOwn=!!fxl&&!C.fx[vplFxKey(L,c,C)].off&&!L.fxOff&&fxl.some(x=>x.on),fxHeld=fxOwn&&vplFxGated(L,i),fxOn=fxOwn&&!fxHeld;
   h+='<div class="vpl-cell'+(k?'':' empty')+(live?' live':'')+(proIsStaged(L,c)?' pro-next':'')+(muted||L.bypass?' dim':'')+(fxs?' fxsel':'')+'" data-layer="'+i+'" data-col="'+c+'"'+sq+(k?' draggable="true"':'')+'>'
    +'<button type="button" class="vp-cell vpl-hit" title="'+(k?vplEsc((k.n||PRF_SHORT(k.s))+' · '+k.l.name)+' — click: to Output · right-click: to Preview, then Space: to Output · Shift+right-click (or the name below): menu · drag to move (Ctrl copies)':'Empty slot — click to fade '+nm+' out to nothing')+'" aria-label="'+(k?'Play '+vplEsc(k.l.name)+', '+where:'Fade out '+nm+' (empty slot, column '+(c+1)+')')+'">'+(k?(k.s?prfTile(k.s):(k.l.thumbnail?'<img src="'+k.l.thumbnail+'" alt="" draggable="false">':'')+'<b>'+k.n+'</b>'):'')+'</button>'
    +(fxl?'<span class="vpl-fxb'+(fxOn?'':' off')+(fxHeld?' held':'')+'" role="switch" aria-checked="'+fxOwn+'" title="Effects: '+vplEsc(fxl.map(x=>(window.vfxName?vfxName(x.t):x.t)+(x.on?'':' (off)')).join(', '))+(fxHeld?' — shown while Layer '+(i+1)+': effects while held is held; click to turn them off':fxOn?' — click to turn them off':' — off: click to turn them on')+'">FX'+(fxl.length>1?' '+fxl.length:'')+'</span>':'')
    +'<button type="button" class="vp-cell vpl-strip" title="'+(k?'Change what is in this slot':'Choose a VJ loop or add a source (or drop video files here)')+'" aria-label="'+(k?'Change VJ loop: ':'Choose VJ loop: ')+where+'">'+(k?'<i>'+vplEsc(vplShort(k.l.name))+'</i>':'<span class="vpl-add">+</span>')+'</button></div>'}}
 /* rebuilt only when something in it changed (render() runs on every lyric change), never under an open rename box */
 if(g.__vplH!==h||g.querySelector('.vpl-rename')){g.innerHTML=h;g.__vplH=h}vplHistPaint();let lb=$('#vplCount');if(lb)lb.textContent=C.layers.length+' × '+C.cols;
 if(vplOn()&&typeof renderVJStillMonitor==='function')renderVJStillMonitor()}
function vplDecorateLyrics(){let ll=$('#lyriclist'),s=song();if(!ll||!s)return;let map=getLyricMap(s),known=vplKnown(),on=vplOn();
 [...ll.children].forEach((b,i)=>{let v=map[i],isCol=vplIsCol(v);b.classList.toggle('vpl-has-col',isCol);
  if(!isCol){let bd=on&&v&&known.has(v)&&b.querySelector('.lyric-loop-badge');if(bd)bd.title+=' — plays on Layer 1';return}
  let c=vplColIndex(v);if(c<0){proDeckBadge(b,v,i);return}let id1=S.comp.layers[0]?.cells[c],k1=id1&&known.get(id1),kt=k1||S.comp.layers.map(L=>L.cells[c]&&known.get(L.cells[c])).find(Boolean);
  b.classList.add('has-loop');if(kt?.l.thumbnail)b.style.setProperty('--loop-thumb','url("'+kt.l.thumbnail+'")');else b.style.removeProperty('--loop-thumb');
  let bd=document.createElement('span');bd.className='lyric-loop-badge vpl-col-badge'+(on||k1?'':' empty');
  bd.title=on?'VJ column '+(c+1)+' — plays the whole column':'VJ column '+(c+1)+(k1?' — plays its Layer 1 clip: VJ Loop '+k1.n+' ('+k1.l.name+')':' — Layer 1 is empty in this column');
  bd.append(on?'\u25A6 COL '+(c+1):'\u25B6 '+(k1?k1.n:'\u2013'));let x=document.createElement('i');x.textContent='\u00d7';x.title='Unlink this lyric';x.onclick=e=>{e.stopPropagation();clearLyricLoop(i)};bd.append(x);b.append(bd)})}
(function(){if(!VP141.ui)return;let ctl=$('.panel.controls');if(!ctl)return;
 /* one VJ panel, left of the lyrics, for both layouts: the loop library (SINGLE) or the layers deck (LAYERS, then the panel runs
    under the playlist and settings); transitions stay at the bottom */
 let title=ctl.querySelector('h3'),tn=title&&[...title.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(tn){let sp=document.createElement('span');sp.className='vpl-ttl';sp.textContent=tn.textContent.trim();tn.replaceWith(sp)}
 let deck=document.createElement('section');deck.id='vpDeck';deck.className='vp-deck';deck.setAttribute('aria-label','VJ layers');
 deck.innerHTML='<div class="vpl-bar"><div class="vpl-tools"><button type="button" data-vt="undo" class="vpl-hist" title="Undo (Ctrl+Z): lyric edits and layer changes" aria-label="Undo"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button><button type="button" data-vt="redo" class="vpl-hist" title="Redo (Ctrl+Y or Ctrl+Shift+Z)" aria-label="Redo"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button><button type="button" data-vt="reset" title="Put layers and columns back in their original order and size" aria-label="Reset layers and columns">↺</button><button type="button" data-vt="vpcodec" class="vpl-codec" title="VPCODEC: convert MP4 / MOV into playback-friendly .vpc loops" aria-label="VPCodec">VPC</button></div></div><div class="vpl-scroll"><div id="vplGrid" class="vpl-grid" role="grid" aria-label="Layer clips"></div></div>';
 if(title)title.after(deck);else ctl.prepend(deck);
 let th=[...ctl.children].find(h=>h.tagName==='H3'&&h!==title),dp=$('#durationPresets');
 if(th&&dp&&dp.parentElement===ctl){let w=document.createElement('div');w.className='vpl-trans';th.before(w);let n=th;while(n){let next=n.nextElementSibling;w.append(n);if(n===dp)break;n=next}}
 /* single / layers switch beside the panel title */
 let tg=document.createElement('span');tg.className='vp-layout-toggle';tg.setAttribute('role','group');tg.setAttribute('aria-label','VJ layout');tg.innerHTML='<button type="button" data-layout="single" title="SINGLE: one VJ loop at a time (classic)" aria-label="Single VJ loop layout">'+vpIcon('single',13)+'</button><button type="button" data-layout="layers" title="LAYERS: stack loops in layers with blend modes (advanced)" aria-label="Layers VJ layout">'+vpIcon('layers',13)+'</button>';title?.classList.add('vp-title-row');title?.append(tg);
 tg.addEventListener('click',e=>{let b=e.target.closest('[data-layout]');if(b)vplWantLayout(b.dataset.layout,{x:e.clientX,y:e.clientY})});
 deck.addEventListener('click',e=>{let b=e.target.closest('[data-vt]');if(!b)return;if(b.dataset.vt==='add-layer')vplAddLayer();else if(b.dataset.vt==='add-col')vplInsertColumn(S.comp.cols);else if(b.dataset.vt==='clear-all')vplClearAll();else if(b.dataset.vt==='vpcodec')$('#openVPCodec')?.click();else if(b.dataset.vt==='undo')vplUndo();else if(b.dataset.vt==='redo')vplRedo();else if(b.dataset.vt==='reset')vplResetLayout()});
 /* in LAYERS the splitter between the deck and the lyrics sets the lyrics width (S.panes.layersLyrW) */
 let sl=$('#split-lower'),lyr=$('.panel.songlines'),lyrMax=()=>Math.max(240,($('section.lower')?.clientWidth||900)-6-16-420),setW=w=>{S.panes=S.panes||{};S.panes.layersLyrW=Math.round(Math.max(240,Math.min(lyrMax(),w)));vplLyrWidth()};
 if(sl){sl.addEventListener('pointerdown',e=>{if(!vplOn())return;e.preventDefault();e.stopImmediatePropagation();let x0=e.clientX,w0=lyr.getBoundingClientRect().width;sl.classList.add('dragging');const move=ev=>setW(w0-(ev.clientX-x0)),up=()=>{sl.classList.remove('dragging');removeEventListener('pointermove',move);removeEventListener('pointerup',up);save();dispatchEvent(new Event('resize'))};addEventListener('pointermove',move);addEventListener('pointerup',up)},true);
  sl.addEventListener('keydown',e=>{if(!vplOn()||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;e.preventDefault();e.stopImmediatePropagation();setW(lyr.getBoundingClientRect().width+(e.key==='ArrowRight'?-16:16));save()},true)}
 let g=$('#vplGrid');if(window.ResizeObserver){let sc=deck.querySelector('.vpl-scroll');if(sc)new ResizeObserver(()=>vplFitCols()).observe(sc)}
 /* the column under the pointer is made ready before it is clicked */
 const warmAt=(e,ms)=>{let t=e.target.closest?.('.vpl-col,.vpl-cell'),c=t?+t.dataset.col:null;if(VPLP.hover===c)return;VPLP.hover=c;clearTimeout(VPLP.due);VPLP.due=0;vplWarmSoon(ms)};
 g.addEventListener('pointerover',e=>warmAt(e,60));g.addEventListener('pointerdown',e=>warmAt(e,0),true);g.addEventListener('pointerleave',()=>{VPLP.hover=null});
 g.addEventListener('click',e=>{let t=e.target;if(t.closest('select,input,label.vpl-op,.vpl-rs,.vpl-grip,[data-vt]'))return;let col=t.closest('.vpl-col');if(col){vplTriggerColumn(+col.dataset.col);return}let cell=t.closest('.vpl-cell');if(cell){let li=+cell.dataset.layer,c=+cell.dataset.col;if(t.closest('.vpl-strip'))vplPicker(li,c,cell);else vplTrigger(li,c);return}let x=t.closest('[data-a]'),head=t.closest('.vpl-head');
  if(x?.dataset.a==='clear-all'){vplClearAll();return}if(!head)return;let li=+head.dataset.layer;if(x?.dataset.a==='clear')vplClearLayer(li);else if(x?.dataset.a==='bypass')vplToggle(li,'bypass');else if(x?.dataset.a==='solo')vplToggle(li,'solo');else vplSelectLayer(li)});
 g.addEventListener('change',e=>{let head=e.target.closest('.vpl-head');if(!head)return;let L=S.comp.layers[+head.dataset.layer];if(!L)return;if(e.target.dataset.a==='blend'){L.blend=e.target.value;vplCommit()}else if(e.target.dataset.a==='opacity'){vplHistRec();save()}});
 g.addEventListener('input',e=>{if(e.target.dataset.a!=='opacity')return;let head=e.target.closest('.vpl-head'),L=S.comp.layers[+head.dataset.layer];if(!L)return;L.opacity=Math.max(0,Math.min(1,+e.target.value/100));e.target.style.setProperty('--v',e.target.value+'%');e.target.nextElementSibling.textContent=e.target.value;vplOutput()});
 g.addEventListener('dblclick',e=>{let nm=e.target.closest('.vpl-name');if(!nm)return;let head=nm.closest('.vpl-head'),li=+head.dataset.layer,L=S.comp.layers[li],inp=document.createElement('input');inp.className='vpl-rename';inp.value=vplLayerName(L,li);inp.maxLength=40;nm.replaceWith(inp);inp.focus();inp.select();let done=false;const end=ok=>{if(done)return;done=true;if(ok){let v=inp.value.trim();L.name=v&&v!=='Layer '+(li+1)?v:''}vplCommit()};inp.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter')end(true);else if(ev.key==='Escape')end(false)});inp.addEventListener('blur',()=>end(true))});
 g.addEventListener('contextmenu',e=>{let t=e.target;if(t.closest('.vpl-hit')&&!e.shiftKey){e.preventDefault();e.stopPropagation();let q=t.closest('.vpl-cell');proStageClip(+q.dataset.layer,+q.dataset.col);return}let cell=t.closest('.vpl-cell'),head=t.closest('.vpl-head'),col=t.closest('.vpl-col'),corner=t.closest('.vpl-corner');if(!cell&&!head&&!col&&!corner)return;e.preventDefault();e.stopPropagation();vplPickerClose();let C=S.comp,items=[];
  if(cell){let li=+cell.dataset.layer,c=+cell.dataset.col,L=C.layers[li],id=L.cells[c],at=()=>$('#vplGrid .vpl-cell[data-layer="'+li+'"][data-col="'+c+'"]');if(id)items.push({label:'Play',act:()=>vplTrigger(li,c)},{label:'Clip settings',act:()=>window.vpClip?.open(li,c)},{label:'Copy settings',act:()=>window.vpClip.copy(li,c)},{label:'Paste settings',disabled:!window.vpClip?.canPaste(),act:()=>window.vpClip.paste(li,c)});items.push({label:'Add source…',act:()=>window.vpAddSource({layer:li,col:c})},...(vplIsFeed(id)?[{label:'Source settings…',act:()=>window.vpFeeds.dialog(id)}]:[]),{label:id?'Change VJ loop…':'Choose VJ loop…',act:()=>vplPicker(li,c,at())},{label:'Add video files…',disabled:S.vjLoops.length>=50,act:()=>vplAddFiles(li,c)});if(id){let fl=vplFxOf(L,c);items.push({label:'Add effect…',act:()=>window.vfxPick?.(li,c,e.clientX,e.clientY)});if(fl?.length)items.push({label:'Effects settings ('+fl.length+')',act:()=>window.vpEffects?.select(li,c,true)},{label:'Remove all effects',danger:true,act:()=>window.vpEffects?.clear(li,c)})}
  if(id)items.push({label:'Remove clip',danger:true,act:()=>{vplSetCell(li,c,null);vplCommit()}});items.push({sep:true},{label:'Play column '+(c+1),act:()=>vplTriggerColumn(c)},{label:'Insert column before',act:()=>vplInsertColumn(c)},{label:'Insert column after',act:()=>vplInsertColumn(c+1)},{label:'Delete column '+(c+1),danger:true,disabled:C.cols<=1,act:()=>vplDeleteColumn(c)})}
  else if(head){let li=+head.dataset.layer,L=C.layers[li];items.push({label:'Rename layer',act:()=>{vplRender();$('#vplGrid .vpl-head[data-layer="'+li+'"] .vpl-name')?.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))}},{label:'Clear layer (stop)',act:()=>vplClearLayer(li)},{label:'Remove all clips from layer',danger:true,disabled:!L.cells.some(Boolean),act:()=>{L.cells=L.cells.map(()=>null);L.liveCol=null;L.liveId=null;vplCommit()}},{sep:true},{label:'Move layer up',disabled:li>=C.layers.length-1,act:()=>vplMoveLayer(li,li+1)},{label:'Move layer down',disabled:li<=0,act:()=>vplMoveLayer(li,li-1)},{label:'Original height',disabled:L.h==null,act:()=>vplSetHeight(li,null)},{sep:true},{label:'Add layer above',disabled:C.layers.length>=VPL_MAX_LAYERS,act:()=>vplAddLayer(li+1)},{label:'Add layer below',disabled:C.layers.length>=VPL_MAX_LAYERS,act:()=>vplAddLayer(li)},{label:'Delete layer',danger:true,disabled:C.layers.length<=1,act:()=>vplDeleteLayer(li)})}
  else if(col){let c=+col.dataset.col;items.push({label:'Preview column '+(c+1),act:()=>proStageColumn(c)},{label:'Play column '+(c+1),act:()=>vplTriggerColumn(c)},{label:'Remove all clips in column',danger:true,disabled:!C.layers.some(L=>L.cells[c]),act:()=>{C.layers.forEach((L,li)=>vplSetCell(li,c,null));vplCommit()}},{sep:true},{label:'Move column left',disabled:c<=0,act:()=>vplMoveColumn(c,c-1)},{label:'Move column right',disabled:c>=C.cols-1,act:()=>vplMoveColumn(c,c+1)},{sep:true},{label:'Insert column before',act:()=>vplInsertColumn(c)},{label:'Insert column after',act:()=>vplInsertColumn(c+1)},{label:'Delete column',danger:true,disabled:C.cols<=1,act:()=>vplDeleteColumn(c)})}
  else items.push({label:'Clear all layers',act:vplClearAll},{label:'Reset order and size',disabled:!vplMoved()&&!vplSized(),act:vplResetLayout},{label:'Add layer',disabled:C.layers.length>=VPL_MAX_LAYERS,act:()=>vplAddLayer()},{label:'Add column',disabled:C.cols>=VPL_MAX_COLS,act:()=>vplInsertColumn(C.cols)});
  vpMenu(e.clientX,e.clientY,items)});
 /* drag: slots to other slots (Ctrl/Alt copies), video files from Windows into slots, column numbers onto lyrics */
 let dragCell=null;const marks=()=>all('#vplGrid .drop-on').forEach(x=>x.classList.remove('drop-on')),endCol=()=>{VP141.dragCol=null;document.body.classList.remove('dragging-loop','vpl-dragging-col');all('.lyric.drop-over').forEach(x=>x.classList.remove('drop-over'))};
 g.addEventListener('dragstart',e=>{let gp=e.target.closest('.vpl-grip');if(gp){let hd=gp.closest('.vpl-head');VP141.dragLayer=+hd.dataset.layer;try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-vpresenter-layer',String(VP141.dragLayer));e.dataTransfer.setDragImage(hd,12,12)}catch(err){}document.body.classList.add('vpl-dragging-layer');return}
  let cb=e.target.closest('.vpl-col');if(cb){VP141.dragCol=+cb.dataset.col;try{e.dataTransfer.effectAllowed='copyMove';e.dataTransfer.setData('application/x-vpresenter-column',String(VP141.dragCol))}catch(err){}document.body.classList.add('dragging-loop','vpl-dragging-col');return}
  let cell=e.target.closest('.vpl-cell');if(!cell||cell.classList.contains('empty'))return;let li=+cell.dataset.layer,c=+cell.dataset.col;dragCell={li,c,id:S.comp.layers[li].cells[c]};try{e.dataTransfer.effectAllowed='copyMove';e.dataTransfer.setData('application/x-vpresenter-cell',dragCell.id)}catch(err){}});
 g.addEventListener('dragover',e=>{let cell=e.target.closest('.vpl-cell'),files=!dragCell&&!!e.dataTransfer?.types?.includes('Files');if(!cell||!(dragCell||VP141.dragLoops?.length||files))return;e.preventDefault();e.dataTransfer.dropEffect=files?'copy':dragCell&&!(e.ctrlKey||e.altKey)?'move':'copy';marks();cell.classList.add('drop-on')});
 g.addEventListener('dragleave',e=>{if(!e.relatedTarget||!g.contains(e.relatedTarget))marks()});
 g.addEventListener('drop',e=>{let cell=e.target.closest('.vpl-cell');marks();if(!cell)return;let li=+cell.dataset.layer,c=+cell.dataset.col;
  if(dragCell){e.preventDefault();let s=dragCell,copy=e.ctrlKey||e.altKey;dragCell=null;if(s.li===li&&s.c===c)return;let C=S.comp,SL=C.layers[s.li],TL=C.layers[li],old=TL.cells[c]||null,sLive=SL.liveCol===s.c,tLive=TL.liveCol===c,fk=vplFxKey(SL,s.c),tk=vplFxKey(TL,c),fe=C.fx?.[fk],te=C.fx?.[tk];
   /* 2.0.1: the clip's effects go with it (a copy gets its own copy) */
   C.fx=C.fx||{};delete C.fx[tk];if(copy){vplSetCell(li,c,s.id);if(fe&&fe.loop===s.id)C.fx[tk]=JSON.parse(JSON.stringify(fe))}
   /* 2.0.16: two clips change places (the one that was there used to be lost), each with its effects; in the same layer the
      one that plays keeps playing in its new slot */
   else{delete C.fx[fk];SL.cells[s.c]=old;TL.cells[c]=s.id;if(fe&&fe.loop===s.id)C.fx[tk]=fe;if(old&&te&&te.loop===old)C.fx[fk]=te;if(C.fxSel===fk)C.fxSel=tk;else if(old&&C.fxSel===tk)C.fxSel=fk;
    if(SL===TL){if(sLive)SL.liveCol=c;else if(tLive)SL.liveCol=old?s.c:null}else{if(sLive)SL.liveCol=null;if(tLive)TL.liveCol=null}}vplCommit();return}
  let ids=VP141.dragLoops;if(!ids?.length){let f=e.dataTransfer?.files;if(f?.length){e.preventDefault();e.stopPropagation();vplImportFiles([...f],li,c)}return}
  e.preventDefault();e.stopPropagation();ids.slice(0,S.comp.cols-c).forEach((id,k)=>vplSetCell(li,c+k,id));if(ids.length>S.comp.cols-c)msg('Some loops did not fit in the row');document.dispatchEvent(new DragEvent('dragend'));vplCommit()});
 g.addEventListener('dragend',()=>{dragCell=null;marks()});
 /* moving layers (drag the grip at the left of a layer) and columns (drag a column number sideways); a line shows where it goes */
 const insClear=()=>all('#vplGrid .vpl-ins-a,#vplGrid .vpl-ins-b').forEach(x=>x.classList.remove('vpl-ins-a','vpl-ins-b')),endLayer=()=>{VP141.dragLayer=null;insClear();document.body.classList.remove('vpl-dragging-layer')};
 const layerSlot=e=>{let el=e.target.closest('.vpl-head,.vpl-cell');if(!el)return null;let li=+el.dataset.layer,hd=g.querySelector('.vpl-head[data-layer="'+li+'"]'),r=(hd||el).getBoundingClientRect(),above=e.clientY<r.top+r.height/2;return{li,above,hd,slot:above?li+1:li}};
 const colSlot=e=>{let cb=e.target.closest('.vpl-col');if(!cb)return null;let c=+cb.dataset.col,r=cb.getBoundingClientRect(),left=e.clientX<r.left+r.width/2;return{c,left,cb,slot:left?c:c+1}};
 g.addEventListener('dragover',e=>{if(VP141.dragLayer!=null){let p=layerSlot(e);if(!p)return;e.preventDefault();e.dataTransfer.dropEffect='move';insClear();p.hd?.classList.add(p.above?'vpl-ins-a':'vpl-ins-b');return}
  if(VP141.dragCol!=null){let p=colSlot(e);if(!p)return;e.preventDefault();e.dataTransfer.dropEffect='move';insClear();p.cb.classList.add(p.left?'vpl-ins-a':'vpl-ins-b')}});
 g.addEventListener('drop',e=>{if(VP141.dragLayer!=null){let p=layerSlot(e),from=VP141.dragLayer;endLayer();if(!p)return;e.preventDefault();e.stopPropagation();vplMoveLayer(from,p.slot>from?p.slot-1:p.slot);return}
  if(VP141.dragCol!=null){let p=colSlot(e),from=VP141.dragCol;if(!p)return;endCol();insClear();e.preventDefault();e.stopPropagation();vplMoveColumn(from,p.slot>from?p.slot-1:p.slot)}});
 g.addEventListener('dragleave',e=>{if(!e.relatedTarget||!g.contains(e.relatedTarget))insClear()});
 document.addEventListener('dragend',()=>{if(VP141.dragLayer!=null)endLayer();insClear()});
 /* layer height: drag the bottom edge of a layer's header (Shift: every layer), double-click it for the original size */
 g.addEventListener('pointerdown',e=>{let rs=e.target.closest('.vpl-rs');if(!rs||e.button!==0)return;e.preventDefault();e.stopPropagation();let li=+rs.closest('.vpl-head').dataset.layer,L=S.comp.layers[li];if(!L)return;
  let every=e.shiftKey,y0=e.clientY,h0=vplSq(L),moved=false;document.body.classList.add('vpl-resizing');
  const apply=h=>{(every?S.comp.layers.map((_,i)=>i):[li]).forEach(i=>{S.comp.layers[i].h=h===VPL_SQ?null:h;g.querySelectorAll('[data-layer="'+i+'"]').forEach(el=>el.style.setProperty('--sq',h+'px'))});vplFitCols()};
  const move=ev=>{let h=Math.round(Math.max(VPL_SQMIN,Math.min(VPL_SQMAX,h0+ev.clientY-y0)));if(h!==h0)moved=true;apply(h)};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);document.body.classList.remove('vpl-resizing');if(moved){vplCommit();vplCapStage()}};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up)},true);
 g.addEventListener('dblclick',e=>{let rs=e.target.closest('.vpl-rs');if(!rs)return;e.preventDefault();e.stopPropagation();vplSetHeight(+rs.closest('.vpl-head').dataset.layer,null)},true);
 document.addEventListener('dragend',()=>{if(VP141.dragCol!=null)endCol()});
 let ll=$('#lyriclist');if(ll){
  ll.addEventListener('dragover',e=>{if(VP141.dragCol==null)return;let t=e.target.closest('.lyric');if(!t)return;e.preventDefault();e.dataTransfer.dropEffect='copy';all('.lyric.drop-over').forEach(x=>x!==t&&x.classList.remove('drop-over'));t.classList.add('drop-over')});
  ll.addEventListener('drop',e=>{if(VP141.dragCol==null)return;let t=e.target.closest('.lyric'),c=VP141.dragCol;endCol();if(!t)return;e.preventDefault();e.stopPropagation();vplAssignLyricColumn(+t.dataset.line,c)})}
 /* slot picker closes on a click elsewhere, Esc, resize or leaving the window */
 document.addEventListener('pointerdown',e=>{let p=document.getElementById('vplPicker');if(p&&!p.contains(e.target))vplPickerClose()},true);
 window.addEventListener('resize',vplPickerClose);window.addEventListener('blur',vplPickerClose);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('vplPicker')){e.preventDefault();e.stopImmediatePropagation();vplPickerClose()}},true);
 /* lyric links ('@col:<id>' entries; the main script's pruneLyricMap keeps them): played per layout, shown as badges, carried in .vpsong files with the composition */
 let all0=window.applyLyricLoop;window.applyLyricLoop=function(i){if(isOutputWindow||isChromaWindow)return;let s=song(),v=s&&getLyricMap(s)[i];
  if(vplIsCol(v)){let c=vplColIndex(v);if(c<0&&proDeckOfLink(v)>=0){proDeckGo(proDeckOfLink(v));c=vplColIndex(v)}if(c<0)return;if(vplOn())vplTriggerColumn(c);else{let id=S.comp.layers[0]?.cells[c],n=id?loopNumberById(id):0;if(n)changeVJLoop(n)}return}
  if(vplOn()){if(v&&loopNumberById(v))vplPlayLoop(v,0);return}return all0.apply(this,arguments)};
 let dl=window.decorateLyrics;window.decorateLyrics=function(){let r=dl.apply(this,arguments);vplDecorateLyrics();return r};
 let ssi=window.safeImportedSongSettings;window.safeImportedSongSettings=function(raw,idMap){let out=ssi.apply(this,arguments);try{if(raw&&raw.comp&&typeof raw.comp==='object'&&Array.isArray(raw.comp.layers)){let c=JSON.parse(JSON.stringify(raw.comp)),mapId=id=>typeof id!=='string'?null:idMap.has(id)?idMap.get(id):S.feeds?.src?.some(s=>s.id===id)?id:null;
   c.layers.forEach(L=>{if(L&&typeof L==='object'){L.cells=Array.isArray(L.cells)?L.cells.map(mapId):[];L.liveId=mapId(L.liveId)}});proDeckMap(c,mapId);out.comp=vplClean(c);out.lyricLoops=out.lyricLoops||{};
   let src=raw.lyricLoops&&typeof raw.lyricLoops==='object'?raw.lyricLoops:{};for(const[k,v]of Object.entries(src))if(/^\d{1,5}$/.test(k)&&vplIsCol(v)&&out.comp.colIds.includes(v.slice(VPL_COL.length)))out.lyricLoops[k]=v}}catch(e){}return out};
 /* the stage monitor shows the layers (top first) in LAYERS instead of every loop */
 let rvm=window.renderVJStillMonitor;window.renderVJStillMonitor=function(){let grid=$('#vjMultiviewGrid'),on=vplOn();grid?.classList.toggle('vpl-mon',on);if(!on||!grid)return rvm.apply(this,arguments);let C=S.comp,known=vplKnown(),anySolo=C.layers.some(l=>l.solo);grid.innerHTML='';
  for(let i=C.layers.length-1;i>=0;i--){let L=C.layers[i],k=L.liveId&&known.get(L.liveId),off=L.bypass||(anySolo&&!L.solo),nm=vplLayerName(L,i),b=document.createElement('button');b.type='button';b.className='vj-multiview-tile vpl-mon-tile'+(C.sel===i?' active':'')+(off?' off':'');b.setAttribute('aria-label','Select '+nm+(k?', playing '+k.l.name:', empty'));b.title=nm+(k?' — '+k.n+' · '+k.l.name:' — nothing playing')+(L.bypass?' (bypassed)':'');
   if(k?.l.thumbnail){let img=document.createElement('img');img.src=k.l.thumbnail;img.alt='';b.append(img)}let lb=document.createElement('span');lb.className='vpl-mon-label';lb.textContent=nm+(k?' · '+k.n:'');b.append(lb);b.onclick=()=>vplSelectLayer(i);grid.append(b)}};
 let aps=window.applyPaneSizes;if(typeof aps==='function')window.applyPaneSizes=function(){let r=aps.apply(this,arguments);vplCapStage();return r};window.addEventListener('resize',vplCapStage);
 vplPlaceDeck();vplRender();vplCapStage();vplHistSync();
 let rl=window.renderLoops;window.renderLoops=function(){let r=rl.apply(this,arguments);if(vplOn())vplRender();return r};
 decorateLyrics();
 if(vplOn())requestAnimationFrame(()=>{stopVJPlayback();vplOutput()})})();
/* 2.0.7: VJ loop watchdog. A playing loop can stop dead (seen in Project Output: no new frame for 10 s and more, the whole
   file loaded, readyState 2) until it is seeked. Every half second, a playing loop video (a file, not a stream) that has
   not moved for 1.2 s while the part it is at is loaded gets a tiny seek, which starts its decoder again (at most once
   in 3 s per video). Counted in window.vpLoopWatch (nudged, last) for the tests. */
var VPLW={nudged:0,last:null};window.vpLoopWatch=VPLW;
(function(){if(typeof isOverlayPage!=='undefined'&&isOverlayPage)return;if(typeof isChromaWindow!=='undefined'&&isChromaWindow)return;
 const loaded=(v,t)=>{let b=v.buffered,end=Math.min(v.duration||t+0.3,t+0.3)-0.05;for(let i=0;i<b.length;i++)if(b.start(i)<=t+0.05&&b.end(i)>=end)return true;return false};
 function check(){if(document.hidden)return;let now=performance.now();
  for(const v of document.querySelectorAll('video')){
   if(v.id==='vpProxy'||v.srcObject||!v.currentSrc||v.paused||v.ended||v.readyState<1||!v.isConnected){v.__vpw=null;continue}
   let t=v.currentTime,w=v.__vpw;
   if(!w||Math.abs(w.t-t)>0.001){v.__vpw={t,since:now,last:w?w.last:0};continue}
   if(now-w.since<1200||now-w.last<3000||!loaded(v,t))continue;
   w.last=now;w.since=now;let d=v.duration,to=t+1/60,rs=v.readyState;if(d&&to>=d)to=0;
   try{v.currentTime=to;VPLW.nudged++;VPLW.last={id:v.dataset.loopId||v.id||'',at:+t.toFixed(2),ready:rs}}catch(e){}}}
 VPLW.check=check;setInterval(check,500)})();

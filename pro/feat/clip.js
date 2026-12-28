/* ===== vPresenter Pro 1.1: Clip Settings. A panel for the clip chosen in the layers (S.comp.fxSel, the same choice the effects use; a loop or a
   source alike), or, with none chosen, for all layers as one picture (S.frame). The settings are in the clip's entry (layers.js,
   vplCsClean); Preview shows them at once, Output when they are sent (EDIT LIVE: at once too). csHtml / csApply are also the
   settings of an input (inputs.js). ===== */
const CS_RANGE=[['op','Opacity','%'],['bri','Brightness','%'],['con','Contrast','%'],['sat','Saturation','%'],['hue','Hue','°'],['blur','Blur','']];
const csCanvas=()=>curRes()||{w:1920,h:1080},csClone=o=>o?JSON.parse(JSON.stringify(o)):null;
/* where a clip is: as set, else as its Fit puts it (d: its own size; feed: a source shows whole, a loop fills the screen) */
function csPlace(cs,d,feed){let R=csCanvas();return csClone(cs&&cs.tf)||vplNat(vplFitOf(cs,feed),d,R.w/R.h)}
function csSec(id,t,h){let o=(S.panes.csOpen||{})[id]!==false;return'<details data-sec="'+id+'"'+(o?' open':'')+'><summary>'+t+'</summary><div class="cs-b">'+h+'</div></details>'}
function csHtml(parts,cs,t,o={}){cs=cs||{};let R=csCanvas(),n=v=>Math.round(v*10)/10,num=(k,l,v,a='')=>'<label class="cs-n"><span>'+l+'</span><input type="number" step="any" data-cs="'+k+'" value="'+n(v)+'"'+a+'></label>',
  rng=(k,l,v,a,b,u,s=1)=>'<label class="cs-r"><span>'+l+'</span><input type="range" data-cs="'+k+'" min="'+a+'" max="'+b+'" step="'+s+'" value="'+v+'" style="--v:'+(v-a)/(b-a)*100+'%"><input type="number" data-cs="'+k+'" min="'+a+'" max="'+b+'" value="'+n(v)+'" aria-label="'+l+'"><i>'+u+'</i></label>',
  wide=(k,l,v,a,b,u='')=>rng(k,l,Math.round(v*10)/10,a,b,u),sel=(k,l,v,x)=>'<label class="cs-s"><span>'+l+'</span><select data-cs="'+k+'">'+x.map(([a,b])=>'<option value="'+a+'"'+(a===v?' selected':'')+'>'+b+'</option>').join('')+'</select></label>',btn=(a,l,p,on)=>'<button type="button" data-csa="'+a+'" title="'+l+'" aria-label="'+l+'"'+(on?' class="on"':'')+'>'+(p.length<9?p:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+p+'"/></svg>')+'</button>',c=t&&t.c||[0,0,0,0],m=cs.mask||{s:'',x:0,y:0,w:100,h:100,f:0},b=cs.bd||{w:0,c:'#ffffff'};
 const P={pos:()=>csSec('pos','POSITION',(o.frame?'':sel('fit','Size',cs.tf?'':vplFitOf(cs,o.feed),[...(cs.tf?[['','Custom']]:[]),['contain','Fit (whole picture)'],['cover','Fill (crop the edges)'],['fill','Stretch']]))
   +(o.wide?wide('x','X',t.x*R.w,-R.w,R.w,'px')+wide('y','Y',t.y*R.h,-R.h,R.h,'px')+wide('w','Width',t.w*R.w,2,R.w*2,'px')+wide('h','Height',t.h*R.h,2,R.h*2,'px'):'<div class="cs-g">'+num('x','X',t.x*R.w)+num('y','Y',t.y*R.h)+num('w','W',t.w*R.w,' min="2"')+num('h','H',t.h*R.h,' min="2"')+'</div>')+rng('z','Zoom',Math.max(5,Math.min(400,n((o.z||1)*100))),5,400,'%')+rng('r','Rotate',t.r||0,-180,180,'°')
   +'<div class="cs-t">'+btn('fx','Flip horizontally','M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z',t.fx)+btn('fy','Flip vertically','M3 12h18M7 8l5-5 5 5zM7 16l5 5 5-5z',t.fy)+btn('r90','Turn a quarter','M20 12a8 8 0 1 1-3-6.2M20 3v5h-5')+btn('mid','Centre (Ctrl+D)','M12 3v18M3 12h18M8 8h8v8H8z')+btn('reset','Back to its own place (Ctrl+R)','M4 12a8 8 0 1 0 3-6.2M4 3v5h5')+'</div>'),
  crop:()=>csSec('crop','CROP',o.wide?[['c0','Left',0,t.w*R.w],['c2','Right',2,t.w*R.w],['c1','Top',1,t.h*R.h],['c3','Bottom',3,t.h*R.h]].map(([k,l,i,z])=>wide(k,l,c[i]*z,0,Math.round(z*.98),'px')).join(''):'<div class="cs-g">'+num('c0','Left',c[0]*t.w*R.w)+num('c2','Right',c[2]*t.w*R.w)+num('c1','Top',c[1]*t.h*R.h)+num('c3','Bottom',c[3]*t.h*R.h)+'</div>'),
  look:()=>csSec('look','COLOR',CS_RANGE.map(([k,l,u])=>rng(k,l,cs[k]??CS_NUM[k][2],CS_NUM[k][0],k==='op'||k==='blur'?100:k==='hue'?180:300,u)).join('')+(o.loop?rng('spd','Speed',cs.spd??100,10,400,'%'):'')),
  mask:()=>csSec('mask','MASK',sel('mask.s','Shape',m.s,CS_MASKS)+(m.s?rng('mask.f','Feather',m.f,0,100,'%')+(o.wide?wide('mask.x','X',m.x,-100,100,'%')+wide('mask.y','Y',m.y,-100,100,'%')+wide('mask.w','Width',m.w,2,300,'%')+wide('mask.h','Height',m.h,2,300,'%'):'<div class="cs-g">'+num('mask.x','X %',m.x)+num('mask.y','Y %',m.y)+num('mask.w','W %',m.w)+num('mask.h','H %',m.h)+'</div>')+'<label class="cs-c"><input type="checkbox" data-cs="mask.inv"'+(m.inv?' checked':'')+'><span>Invert (cut the shape out)</span></label>':'')),
  border:()=>csSec('border','BORDER',rng('bd.w','Width',b.w,0,200,'')+'<label class="cs-s"><span>Color</span><input type="color" data-cs="bd.c" value="'+b.c+'"></label>'+rng('rad','Round corners',cs.rad||0,0,100,'%'))};
 return parts.map(k=>P[k]()).join('')}
/* one control's value into the settings o; t: the place now; d: the picture's own size */
function csApply(o,k,v,t,d,feed){let R=csCanvas(),nat=()=>vplNat(vplFitOf(o,feed),d,R.w/R.h),put=n=>o.tf=n;
 if(k==='fit'){if(v){o.fit=v;delete o.tf}}else if(k==='x'||k==='w'&&v>=2)put({...t,[k]:v/R.w});else if(k==='y'||k==='h'&&v>=2)put({...t,[k]:v/R.h});else if(k==='r')put({...t,r:v});
 else if(k==='z'){let N=nat(),z=Math.max(5,v)/100,w=N.w*z,h=N.h*z*(t.h/t.w)/(N.h/N.w);put({...t,x:t.x+(t.w-w)/2,y:t.y+(t.h-h)/2,w,h})}
 else if(/^c\d$/.test(k)){let i=+k[1],c=(t.c||[0,0,0,0]).slice();c[i]=Math.max(0,Math.min(.98-c[(i+2)%4],v/(i%2?t.h*R.h:t.w*R.w)));put({...t,c})}
 else if(k.startsWith('mask.'))o.mask={s:'',x:0,y:0,w:100,h:100,f:0,...o.mask,[k.slice(5)]:v};else if(k.startsWith('bd.'))o.bd={w:k==='bd.c'&&!o.bd?6:0,c:'#ffffff',...o.bd,[k.slice(3)]:v};else o[k]=v}
function csOp(o,a,t,d,feed){let R=csCanvas(),A=R.w/R.h;if(a==='reset'){delete o.tf;return}if(a==='fx'||a==='fy')t[a]=!t[a];else if(a==='full')t={x:0,y:0,w:1,h:1,r:0,fx:t.fx,fy:t.fy};else if(a==='mid'){t.x=(1-t.w)/2;t.y=(1-t.h)/2}
 else if(a==='r90'){let D=d||[R.w,R.h],r=(((t.r||0)+90+180)%360+360)%360-180,side=Math.round(r/90)%2!==0,N=vplNat('contain',side?[D[1],D[0]]:D,A),W=side?N.h/A:N.w,H=side?N.w*A:N.h;t={...t,r,x:(1-W)/2,y:(1-H)/2,w:W,h:H}}
 else if(a==='fit'){let a=t.w*R.w/(t.h*R.h),W=a>A?1:a/A,H=a>A?A/a:1;t={...t,x:(1-W)/2,y:(1-H)/2,w:W,h:H,r:0,q:null}}o.tf=t}
/* a form of these controls: at() gives {cs, t, d, feed}, edit(fn) changes the settings, redraw() draws the form again */
function csWire(root,at,edit,redraw){
 const val=t=>t.type==='checkbox'?t.checked:t.type==='number'||t.type==='range'?+t.value||0:t.value;
 root.addEventListener('input',e=>{let t=e.target,k=t.dataset.cs;if(!k||t.type==='number'&&t.value==='')return;let v=val(t),a=at();if(!a)return;edit(o=>csApply(o,k,v,a.t,a.d,a.feed));
  if(t.type==='range')t.style.setProperty('--v',(v-t.min)/(t.max-t.min)*100+'%');root.querySelectorAll('[data-cs="'+k+'"]').forEach(x=>{if(x!==t&&x.type!=='checkbox'){x.value=v;if(x.type==='range')x.style.setProperty('--v',Math.max(0,Math.min(100,(v-x.min)/(x.max-x.min)*100))+'%')}});if(t.tagName==='SELECT'||t.type==='checkbox')redraw()});
 root.addEventListener('change',e=>{if(e.target.dataset.cs&&e.target.type!=='range')redraw()});
 root.addEventListener('dblclick',e=>{let r=e.target.closest('.cs-r'),k=r&&r.querySelector('[data-cs]').dataset.cs;if(!k||e.target.type==='number')return;let a=at(),def={z:100,r:0,rad:0,'mask.f':0,'bd.w':0}[k]??CS_NUM[k]?.[2];if(!a||def==null)return;edit(o=>csApply(o,k,def,a.t,a.d,a.feed));redraw()});
 root.addEventListener('click',e=>{let b=e.target.closest('[data-csa]');if(!b)return;let a=at();if(!a)return;edit(o=>csOp(o,b.dataset.csa,a.t,a.d,a.feed));redraw()});
 root.addEventListener('toggle',e=>{let d=e.target;if(d.dataset?.sec){(S.panes.csOpen=S.panes.csOpen||{})[d.dataset.sec]=d.open}},true);
 root.addEventListener('keydown',e=>{if(e.target.matches('input[type=number]')&&e.key==='Enter'){e.stopPropagation();e.target.blur()}})}
/* the other controls of the place follow the one that moves (or the box in the picture) */
function csFollow(form,a){if(!a)return;let R=csCanvas(),t=a.t,c=t.c||[0,0,0,0],W=t.w*R.w,H=t.h*R.h,N=vplNat(vplFitOf(a.cs,a.feed),a.d,R.w/R.h),v={x:t.x*R.w,y:t.y*R.h,w:W,h:H,r:t.r||0,z:t.w/N.w*100,c0:c[0]*W,c2:c[2]*W,c1:c[1]*H,c3:c[3]*H};
 form.querySelectorAll('[data-cs]').forEach(e=>{let n=v[e.dataset.cs];if(n==null||e===document.activeElement&&(e.type==='number'||e.matches(':active')))return;n=Math.round(n*10)/10;if(+e.value!==n)e.value=n;if(e.type==='range')e.style.setProperty('--v',Math.max(0,Math.min(100,(n-e.min)/(e.max-e.min)*100))+'%')})}
(function(){if(!VP141.ui)return;
 let el=document.createElement('aside');el.className='panel vpc-panel';el.id='vpClip';el.setAttribute('aria-label','Clip settings');el.innerHTML='<h3>CLIP SETTINGS</h3><div class="cs-head"></div><div class="cs-form"></div><div id="vpClipFx"></div>';$('.app').append(el);
 const head=el.querySelector('.cs-head'),form=el.querySelector('.cs-form');let fxp=document.getElementById('vpFxPanel');if(fxp)$('#vpClipFx').append(fxp);
 let clip=null,arm=false,due=0;/* what COPY took: {set, list} */
 const pvWin=()=>{try{return document.querySelector('#proPv iframe').contentWindow}catch(e){return null}};
 const dim=id=>vplIsFeed(id)?window.vpFeeds.dim(id):(()=>{try{return pvWin()?.vplDim?.(id)||vplDim(id)}catch(e){return null}})();
 const sel=()=>{let C=S.comp,k=C.fxSel;if(!k)return null;let[l,c]=k.split('|'),li=C.layers.findIndex(L=>L.id===l),col=C.colIds.indexOf(c),L=C.layers[li];return L&&col>=0&&L.cells[col]?{li,c:col,L,id:L.cells[col],k}:null};
 const at=()=>{let s=sel();if(!s){return{t:proFrame('tf')?csClone(proFrame('tf')):{x:0,y:0,w:1,h:1,r:0},d:null,feed:false,cs:{tf:proFrame('tf')}}}let cs=vplCsOf(s.L,s.c,'set'),d=dim(s.id),feed=vplIsFeed(s.id);return{cs,d,feed,t:csPlace(cs,d,feed)}};
 let tm=0;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>{vplHistRec();save()},400)};
 /* the clip's settings through fn; what plays keeps the old ones in Output until they are sent */
 function edit(li,c,fn){let C=S.comp,L=C.layers[li],id=L&&L.cells[c];if(!id)return;let k=vplFxKey(L,c),e=C.fx[k];if(!e||e.loop!==id)e=C.fx[k]={loop:id,list:[]};let was=e.set||null,o=csClone(was)||{};fn(o);let now=vplCsClean(o),live=L.liveCol===c&&L.liveId===id;
  if(now)e.set=now;else delete e.set;if(live&&!S.proLive&&!('out'in e))e.out=was;if('out'in e&&(S.proLive||!live||JSON.stringify(e.out)===JSON.stringify(now)))delete e.out;
  let n=proS().next.get(L.id),shown=n?n.deck===C.deck&&n.col===c:live;if(!shown&&!S.proLive){n={id,col:c,deck:C.deck};proS().next.set(L.id,n);vplRender()}
  if(live&&S.proLive)vplOutput();proPv();later()}
 const editSel=fn=>{let s=sel();if(s)edit(s.li,s.c,fn);else{let o={tf:csClone(proFrame('tf'))};fn(o);S.frame.tf=o.tf||null;if(S.proLive){S.frame.out=csClone(S.frame.tf);vplOutput()}proPv();later()}csFollow(form,at())};
 function paint(force){let s=sel(),known=s&&vplKnown().get(s.id),a=at(),R=csCanvas();
  let h=s&&known?'<span class="cs-pic"'+(vplIsFeed(s.id)?' data-feed="'+vplEsc(s.id)+'"':known.l.thumbnail?' style="background-image:url('+known.l.thumbnail+')"':'')+'></span><b title="'+vplEsc(known.l.name)+'">'+vplEsc(vplShort(known.l.name))+'<small>'+vplEsc(vplLayerName(s.L,s.li))+' · column '+(s.c+1)+(s.L.liveCol===s.c?' · <em>OUTPUT</em>':'')+'</small></b>':'<b>ALL LAYERS<small>Click a clip to set it alone</small></b>';
  h+='<span class="cs-tools">'+(s?'<button type="button" data-h="copy" title="Copy these settings, then click the clips that get them" aria-label="Copy settings to other clips"'+(arm?' class="on"':'')+'>'+vpIcon('copy',14)+'</button>'+(vplIsFeed(s.id)?'<button type="button" data-h="src" title="Source settings" aria-label="Source settings">'+vpIcon('gear',14)+'</button>':''):'')+(s?'<button type="button" data-h="reset" title="All settings back to normal (the effects stay)" aria-label="Reset the settings">'+vpIcon('reset',14)+'</button><button type="button" data-h="all" title="All layers as one picture">ALL</button>':'')+'</span>';
  if(head.__h!==h){head.innerHTML=h;head.__h=h;try{window.vpFeeds&&all('#vpClip [data-feed]').forEach(e=>e.__pic=null)}catch(e){}}
  if(!force&&form.contains(document.activeElement)&&document.activeElement.type==='number'&&form.__k===(s?s.k:'all'))return;
  let N=s?vplNat(vplFitOf(a.cs,a.feed),a.d,R.w/R.h):{w:1},f=csHtml(s?['pos','crop','look','mask','border']:['pos','crop'],a.cs,a.t,{feed:a.feed,loop:s&&!a.feed,frame:!s,z:a.t.w/N.w,wide:true});form.__k=s?s.k:'all';if(form.__h!==f){let y=el.scrollTop;form.innerHTML=f;form.__h=f;el.scrollTop=y}}
 const soon=()=>{if(!due)due=setTimeout(()=>{due=0;if(!form.matches(':active'))try{paint()}catch(e){console.error(e)}},60)};
 /* an effect dropped anywhere on this panel goes on the chosen clip */
 el.addEventListener('dragover',e=>{if(!vfxDragging(e)||!sel())return;e.preventDefault();e.dataTransfer.dropEffect='copy';el.classList.add('fx-over')});el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('fx-over')});
 el.addEventListener('drop',e=>{let t=vfxDragging(e),s=sel();el.classList.remove('fx-over');if(!t)return;e.preventDefault();e.stopPropagation();if(t==='?')t=e.dataTransfer.getData('application/x-vp-effect');if(s)vfxAdd(s.li,s.c,t);else msg('Click a clip first')});
 csWire(form,at,editSel,()=>{form.__h='';paint(true)});
 head.addEventListener('click',e=>{let b=e.target.closest('[data-h]')?.dataset.h,s=sel();if(b==='copy'){if(arm)stop();else if(s){copy(s.li,s.c);arm=true;document.body.classList.add('cs-copy');msg('Click the clips that get these settings. Esc stops.')}head.__h='';paint()}else if(b==='src'&&s)window.vpFeeds.dialog(s.id);else if(b==='reset'&&s){edit(s.li,s.c,o=>Object.keys(o).forEach(k=>delete o[k]));paint(true)}else if(b==='all'){S.comp.fxSel=null;vplRender();try{vfxPanelPaint()}catch(x){}proPv();window.proBoxPaint?.();paint(true)}});
 const stop=()=>{arm=false;document.body.classList.remove('cs-copy');head.__h='';paint()};
 function copy(li,c){let C=S.comp,L=C.layers[li],e=C.fx[vplFxKey(L,c)];clip=L&&L.cells[c]?{set:csClone(e&&e.loop===L.cells[c]&&e.set)||null,list:csClone(e&&e.loop===L.cells[c]&&e.list)||[]}:null}
 function paste(li,c){let L=S.comp.layers[li];if(!clip||!L||!L.cells[c])return false;edit(li,c,o=>{Object.keys(o).forEach(k=>delete o[k]);Object.assign(o,csClone(clip.set)||{})});if(clip.list.length){let e=S.comp.fx[vplFxKey(L,c)]||(S.comp.fx[vplFxKey(L,c)]={loop:L.cells[c],list:[]});e.list=csClone(clip.list).map(x=>({...x,id:vplUid()}))}vplCommit();return true}
 /* COPY: the next clicks on clips give them the settings */
 addEventListener('pointerdown',e=>{if(!arm)return;let c=e.target.closest?.('#vplGrid .vpl-cell:not(.empty)');if(!c){if(!e.target.closest?.('#vpClip'))stop();return}e.preventDefault();e.stopImmediatePropagation();if(paste(+c.dataset.layer,+c.dataset.col))msg('Settings copied')},true);
 addEventListener('click',e=>{if(arm&&e.target.closest?.('#vplGrid .vpl-cell')){e.preventDefault();e.stopImmediatePropagation()}},true);
 addEventListener('keydown',e=>{if(arm&&e.key==='Escape'){stop();e.stopImmediatePropagation();e.preventDefault()}},true);
 let vr=window.vplRender;window.vplRender=function(){let r=vr.apply(this,arguments);soon();return r};
 window.vpClip={edit,sel,at,dim,copy,paste,canPaste:()=>!!clip,paint:()=>paint(),soon,show:()=>{try{vfxPanelPaint()}catch(e){}window.proBoxPaint?.();soon()},open:(li,c)=>{S.comp.fxSel=vplFxKey(S.comp.layers[li],c);window.vpDock?.show('clip');vplRender();try{vfxPanelPaint()}catch(e){}window.proBoxPaint?.()}};paint()})();

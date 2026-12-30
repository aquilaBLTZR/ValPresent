/* ===== 2.0.9 BROADCAST LINK: Lyrics Output, Subtitle Output and Project / VJ Loop Output in a web browser, from
   anywhere over the internet (no shared Wi-Fi). One option under "Allow other computers" in each of their dialogs
   (OVERLAY OUTPUT, SUBTITLE OUTPUT, PROJECT / VJ LOOP OUTPUT · WEB BROWSER); it is one link for all of them, so turning
   it on in one dialog turns it on in all, and each dialog shows its own output's address. The desktop shell runs the
   tunnel (electron/broadcast.cjs); its state is overlayStatus.broadcast (overlay-server.cjs adds links and viewers).
   The block goes into each dialog when it is painted (wrappers on renderOverlayStatus, vpSubPaint, vp20WebPaint).
   OWN DOMAIN… keeps a tunnel of the user's own Cloudflare account (hostname + token) for a link that stays the same.
   2.0.10: also in WIRELESS CONTROL (under its three links, shown while it is on): each control link gets an address over
   the same tunnel, <link>/control/<its key> (control-server.cjs, handleLink). ===== */
(function(){
 const B=()=>window.vpDesktop&&window.vpDesktop.broadcast;
 const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const st=()=>typeof overlayStatus!=='undefined'&&overlayStatus?overlayStatus:null;
 let busy=false,ownOpen=false;
 function html(){return '<div class="vp-bc">'+
  '<label class="ov-lan vp-bc-on"><input type="checkbox" data-bc-on> Broadcast Link <span>— works from anywhere over the internet</span></label>'+
  '<div class="vp-bc-body" hidden><div class="ov-state vp-bc-state"></div><label class="ov-lan vp-bc-low" title="For slow internet. VJ loops go out over the link as small 480p copies, made once in the background, and lyrics are repeated less often. The outputs on this computer and on the same network keep full quality."><input type="checkbox" data-bc-low> Low bandwidth <span></span></label><div class="vp-bc-links"></div><div class="vp-bc-note"></div>'+
  '<div class="vp-bc-acts"><button type="button" class="action" data-bc-new title="Make a new link. The old link stops working.">NEW LINK</button>'+
  '<button type="button" class="action" data-bc-ownbtn title="A link that stays the same, through your own Cloudflare account">OWN DOMAIN…</button></div>'+
  '<div class="vp-bc-own" hidden><div class="vp-bc-how">A link that stays the same, through your own Cloudflare account: <b>Zero Trust › Networks › Tunnels</b>, create a tunnel, '+
  'add a public hostname with service <b>HTTP</b> <b class="vp-bc-svc">localhost:7360</b>, and paste its token here.</div>'+
  '<div class="vp-bc-f"><span>HOSTNAME</span><input data-bc-host spellcheck="false" placeholder="live.yourchurch.org" aria-label="Public hostname"></div>'+
  '<div class="vp-bc-f"><span>TOKEN</span><input data-bc-token type="password" spellcheck="false" autocomplete="off" placeholder="Paste the tunnel token" aria-label="Tunnel token"></div>'+
  '<label class="ov-lan"><input type="checkbox" data-bc-use> Use my own domain</label><div class="vp-bc-err" hidden></div>'+
  '<div class="vp-bc-acts"><button type="button" class="action" data-bc-save>SAVE</button><button type="button" class="action" data-bc-forget>FORGET</button></div></div>'+
  '</div></div>'}
 const isCtl=m=>m&&m.id==='vpControlModal';
 const ctl=()=>typeof vpcStatus!=='undefined'&&vpcStatus?vpcStatus:null;
 // which addresses a dialog shows: [label, links key, viewers key]
 function rowsFor(m){if(isCtl(m))return[['FULL','c:full'],['LYRIC','c:lyrics'],['VJ LOOP','c:vj'],['SCROLLING','c:scroll']];if(m.id==='subtitleModal')return[['SUBTITLE','subtitle','subtitle'],['vMIX DATA','json']];
  if(m.id==='vp20WebModal')return typeof vp20WebKind!=='undefined'&&vp20WebKind==='scroll'?[['','scroll','scroll']]:typeof vp20WebKind!=='undefined'&&vp20WebKind==='vjloop'?[['','vjloop','vjloop']]:[['','project','project']];
  return[['','overlay','lyrics']]}
 function wire(box){
  const on=box.querySelector('[data-bc-on]');
  on.onchange=()=>{let b=B();if(!b||busy)return;busy=true;on.disabled=true;b.set(on.checked).then(s=>{busy=false;on.disabled=false;
   if(s&&s.state==='error'&&s.error)msg(s.error)},()=>{busy=false;on.disabled=false})};
  box.querySelector('[data-bc-low]').onchange=e=>{let b=B();if(b&&b.low)b.low(e.target.checked).catch(()=>{})};
  box.querySelector('[data-bc-new]').onclick=async()=>{let b=B();if(!b)return;
   let s=st()&&st().broadcast,w=s&&s.viewers?Object.values(s.viewers).reduce((a,n)=>a+n,0):0;
   if(!await vpConfirm('Make a new link?','The link you gave out stops working'+(w?' ('+w+(w===1?' page is':' pages are')+' watching it now)':'')+'. Everyone needs the new link.','NEW LINK'))return;
   b.newLink().then(()=>msg('New Broadcast Link made. Copy it again.'),()=>{})};
  box.querySelector('[data-bc-ownbtn]').onclick=()=>{ownOpen=!ownOpen;paintAll()};
  const own=box.querySelector('.vp-bc-own'),err=own.querySelector('.vp-bc-err');
  const tell=t=>{err.hidden=!t;err.textContent=t||''};
  own.querySelector('[data-bc-save]').onclick=()=>{let b=B();if(!b)return;
   b.own({use:own.querySelector('[data-bc-use]').checked,host:own.querySelector('[data-bc-host]').value,token:own.querySelector('[data-bc-token]').value}).then(s=>{
    if(s&&s.problem){tell(s.problem);return}tell('');own.querySelector('[data-bc-token]').value='';msg(s&&s.own&&s.own.use?'Own domain saved: '+s.own.host:'Own domain saved (not in use).')},()=>{})};
  own.querySelector('[data-bc-forget]').onclick=async()=>{let b=B();if(!b)return;
   if(!await vpConfirm('Forget your own domain?','The hostname and the token are removed from vPresenter. Broadcast Link goes back to quick links from Cloudflare.','FORGET'))return;
   b.own({clear:true}).then(()=>{tell('');own.querySelector('[data-bc-token]').value='';own.querySelector('[data-bc-host]').value='';msg('Own domain forgotten.')},()=>{})}}
 function paint(m){if(!m)return;let anchor=m.querySelector(isCtl(m)?'.vpc-note':'.ov-lan-urls');if(!anchor)return;
  let box=m.querySelector('.vp-bc');if(!box){anchor.insertAdjacentHTML('afterend',html());box=m.querySelector('.vp-bc');wire(box)}
  let s=st(),b=s&&s.broadcast,ok=!!B()&&!!b;box.hidden=!ok;if(!ok)return;
  let on=box.querySelector('[data-bc-on]');if(!busy){on.checked=!!b.on;on.disabled=!b.available}
  box.querySelector('.vp-bc-on span').textContent=b.available?'— works from anywhere over the internet':'— the tunnel program is missing from this copy of vPresenter';
  let body=box.querySelector('.vp-bc-body');body.hidden=!b.on&&b.state!=='error'&&!ownOpen;
  let rows=rowsFor(m),stEl=box.querySelector('.vp-bc-state'),view=rows[0][2],n=(b.viewers&&b.viewers[view])||0,own=b.mode==='own',c=isCtl(m)?ctl():null;
  if(c)n=Object.values(c.devices||{}).filter(d=>d&&d.link&&d.online).length;
  if(!b.on&&b.state!=='error'){stEl.className='ov-state vp-bc-state';stEl.textContent='○ Off'}
  else if(b.state==='live'){stEl.className='ov-state vp-bc-state ok';stEl.textContent='● Live'+(c?(n?' · '+n+' connected over the internet':' · no device connected over the internet yet'):(n?' · '+n+' watching':' · no one watching yet'))+(b.test?' (test stand-in)':'')}
  else if(b.state==='error'){stEl.className='ov-state vp-bc-state bad';stEl.textContent='✕ '+(b.error||'The link stopped.')}
  else{stEl.className='ov-state vp-bc-state';stEl.textContent=b.wait==='internet'?'○ Cannot reach Cloudflare. Checking the internet connection…':b.wait==='address'?'○ Waiting for Cloudflare to put the address online… (up to a minute)':'○ Making the link'+(own?' on '+b.own.host:' with Cloudflare')+'…'}
  let lw=box.querySelector('[data-bc-low]'),left=b.low&&b.on&&window.vpLow?vpLow.left():0;lw.checked=!!b.low;lw.parentElement.querySelector('span').textContent=left?'— making small VJ loops… '+left+' left':'— smaller VJ loops (480p), for slow internet';
  let links=box.querySelector('.vp-bc-links'),L=Object.assign({},b.links||{});
  if(c)for(const r of ['full','lyrics','vj','scroll'])L['c:'+r]=b.base&&c.keys&&c.keys[r]?b.base+'/control/'+c.keys[r]:'';
  let sig=rows.map(r=>L[r[1]]||'').join('|')+'|'+rows.length;
  if(links.dataset.sig!==sig){links.dataset.sig=sig;links.innerHTML=b.base?rows.map(([label,k])=>'<div class="ov-url-row">'+(label?'<span class="vp-bc-k">'+label+'</span>':'')+
   '<input readonly value="'+esc(L[k])+'" aria-label="'+(label||'Broadcast')+' link"><button class="action" type="button" data-copy="'+esc(L[k])+'">COPY</button></div>').join(''):''}
  let note=box.querySelector('.vp-bc-note');note.hidden=!b.base;
  note.classList.toggle('new',!!b.renewed);
  note.textContent=(own?'Your own domain: the link stays the same.':b.renewed?'Cloudflare dropped the old link, so this is a new one: copy it again into vMix, OBS and browsers.':'Quick link from Cloudflare: a new address each time it is turned on. Copy it again into vMix, OBS and browsers; an old link shows a Cloudflare error.')+
   (c?' These links control vPresenter: give each one only to the person who uses it.':' Anyone with the link can watch.');
  note.title=own?'':'Free and without sign-up, but Cloudflare gives no uptime guarantee for quick links. OWN DOMAIN… keeps one link that stays the same.';
  box.querySelector('[data-bc-new]').hidden=!b.base;
  let ownBox=box.querySelector('.vp-bc-own');ownBox.hidden=!ownOpen;box.querySelector('[data-bc-ownbtn]').classList.toggle('on',ownOpen);
  box.querySelector('.vp-bc-svc').textContent='localhost:'+(b.port||7360);
  if(ownOpen&&!ownBox.contains(document.activeElement)){let h=ownBox.querySelector('[data-bc-host]');if(!h.value)h.value=b.own.host||'';ownBox.querySelector('[data-bc-use]').checked=!!b.own.use;
   ownBox.querySelector('[data-bc-token]').placeholder=b.own.token?'Saved (encrypted). Paste a new token to replace it':'Paste the tunnel token'}}
 function paintAll(){try{paint(typeof overlayModal!=='undefined'?overlayModal:null)}catch(e){console.error(e)}
  try{paint(typeof vpSubModal!=='undefined'?vpSubModal:null)}catch(e){console.error(e)}
  try{paint(typeof vp20WebModal!=='undefined'?vp20WebModal:null)}catch(e){console.error(e)}
  try{paint(typeof vpcModal!=='undefined'?vpcModal:null)}catch(e){console.error(e)}}
 window.vpBroadcast={paint:paintAll,state:()=>{let s=st();return s&&s.broadcast||null},set:on=>B()?B().set(on===true):Promise.resolve(null),newLink:()=>B()?B().newLink():Promise.resolve(null),own:c=>B()?B().own(c):Promise.resolve(null)};
 for(const name of ['renderOverlayStatus','vpSubPaint','vp20WebPaint','vpcPaint']){let f=window[name];if(typeof f!=='function')continue;
  window[name]=function(){let r=f.apply(this,arguments);paintAll();return r}}
})();

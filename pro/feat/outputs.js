/* ===== 1.4.2 outputs.
   CHROMA OUTPUT is back: a window with a green / blue / custom background, lyrics only, for a keyer. Its colour box has
   the only SUBTITLE MODE (G) switch (white Arial, hard-edged black drop shadow down-right, plain fade); it gets the main
   window's lyric through a BroadcastChannel (chromaChannel; the snapshot is re-sent every 300 ms while it is open).
   LYRICS OUTPUT (the former Overlay Output, /overlay on the desktop app's local web server): transparent lyrics for OBS /
   vMix in the lyric's own style, never subtitle mode. SUBTITLE OUTPUT (/subtitle, the same page): always subtitle mode;
   its dialog also has the vMix Data Source (JSON / XML / text), a vMix GT title, and the OBS text file.
   VJ LOOP OUTPUT: Project Output without the lyrics (?output=1&vj=1). ===== */
if(!/^#[0-9a-f]{6}$/i.test(S.chromaColor||''))S.chromaColor='#00ff00';
/* ---------- the Chroma Output window itself ---------- */
if(isChromaWindow&&!isOverlayPage){
 applyChromaBackground();
 if(chromaChannel){chromaChannel.onmessage=e=>{let m=e.data;if(!m||typeof m!=='object')return;if(/^#[0-9a-f]{6}$/i.test(m.chromaColor||'')&&m.chromaColor!==S.chromaColor){S.chromaColor=m.chromaColor;applyChromaBackground()}receiveChromaMessage(m)};
  setTimeout(()=>chromaChannel.postMessage({type:'request'}),120);window.addEventListener('pagehide',()=>{try{chromaChannel.postMessage({type:'chroma-output-closed'})}catch(e){}})}
 /* double-click: full screen (this window is not captured by the operator's preview, so the page's own full screen is fine) */
 document.addEventListener('dblclick',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen().catch(()=>{})});
}
/* ---------- main window ---------- */
let vpChromaWin=null,vpChromaTimer=0,vpChromaModal=null;
function vpChromaOpen(){return!!(vpChromaWin&&!vpChromaWin.closed)}
window.vpOpenChroma=function(){if(vpChromaOpen()){try{vpChromaWin.focus()}catch(e){}sendChromaSnapshot();return}
 vpChromaWin=window.open(location.pathname+'?chroma=1','VPresentChromaOutput','popup=yes,width='+screen.availWidth+',height='+screen.availHeight+',left=0,top=0');
 if(!vpChromaWin){popupBlocked('Chroma Output',window.vpOpenChroma);return}hidePopupBlocked();setTimeout(sendChromaSnapshot,250);
 clearInterval(vpChromaTimer);vpChromaTimer=setInterval(()=>{if(!vpChromaOpen()){clearInterval(vpChromaTimer);vpChromaTimer=0;vpChromaWin=null;return}sendChromaSnapshot()},300)};
function vpSetChromaColor(v){v=String(v||'').trim();if(!/^#[0-9a-f]{6}$/i.test(v))return false;S.chromaColor=v.toLowerCase();vpPaintChroma();sendChromaSnapshot();save();return true}
function vpPaintChroma(){let m=vpChromaModal;if(!m)return;let c=S.chromaColor;m.querySelector('#chromaPicker').value=c;let hex=m.querySelector('#chromaHex');if(document.activeElement!==hex)hex.value=c.toUpperCase();
 m.querySelectorAll('[data-chroma]').forEach(b=>b.classList.toggle('on',b.dataset.chroma===c));m.querySelector('.vp-chroma-now').style.background=c;
 let g=m.querySelector('#vpChromaSub');g.checked=!!S.chromaGotham;m.querySelector('#vpChromaMirror').checked=!!S.subMirror;m.querySelector('[data-chroma-open]').textContent=vpChromaOpen()?'SHOW CHROMA OUTPUT':'OPEN CHROMA OUTPUT'}
window.vpChromaColors=function(){if(!vpChromaModal){vpChromaModal=makeModal('chromaModal','CHROMA OUTPUT','<p class="vp-chroma-lead">A window with lyrics only on a flat colour, for a keyer (ATEM, vMix, OBS chroma key). Put it on the screen the keyer captures; double-click it for full screen.</p>'+
  '<div class="preset-colors"><button type="button" data-chroma="#00ff00" title="Green" style="background:#00ff00"></button><button type="button" data-chroma="#0000ff" title="Blue" style="background:#0000ff"></button><span>GREEN OR BLUE</span><i class="vp-chroma-now" title="Colour now"></i></div>'+
  '<label class="chroma-custom-row">CUSTOM COLOR<input type="color" id="chromaPicker"><input class="hex-input" id="chromaHex" maxlength="7" aria-label="Chroma color hex"></label>'+
  '<label class="vp-sub-row"><input type="checkbox" id="vpChromaSub"> <span><b>SUBTITLE MODE (G)</b></span></label>'+
  '<label class="vp-sub-row vp-sub-mirror" title="Subtitles with the lyric\'s own look and animation (as on Project Output), still low on the screen. Also for Subtitle Output."><input type="checkbox" id="vpChromaMirror"> <span><b>MIRROR PRESENTATION</b> the lyric\'s own look and animation</span></label>'+
  '<div class="vp-chroma-foot"><button type="button" class="action" data-chroma-open>OPEN CHROMA OUTPUT</button></div>');
  let m=vpChromaModal;m.querySelectorAll('[data-chroma]').forEach(b=>b.onclick=()=>vpSetChromaColor(b.dataset.chroma));
  m.querySelector('#chromaPicker').oninput=e=>vpSetChromaColor(e.target.value);
  m.querySelector('#chromaHex').onchange=e=>{if(!vpSetChromaColor(e.target.value)){e.target.value=S.chromaColor.toUpperCase();msg('Enter a hex color such as #00FF00.')}};
  m.querySelector('#vpChromaSub').onchange=()=>window.vpToggleSubtitle(m.querySelector('#vpChromaSub').checked);
  m.querySelector('#vpChromaMirror').onchange=e=>window.vpSubMirror(e.target.checked);
  m.querySelector('[data-chroma-open]').onclick=()=>{m.classList.remove('open');window.vpOpenChroma()}}
 vpPaintChroma();vpChromaModal.classList.add('open')};
/* 2.0.13 Mirror presentation (S.subMirror): subtitles (Subtitle Output, Chroma Output's subtitle mode) take the lyric's own
   look and animation from the presentation instead of white Arial with a 0.3 s fade; they keep the subtitle's place and size.
   The switch travels in every chromaBus message (mirror), as subtitle mode does (gotham). */
window.vpSubMirror=function(on){S.subMirror=typeof on==='boolean'?on:!S.subMirror;sendChromaSnapshot();save();vpPaintChroma();vpSubPaint();msg('Subtitles: Mirror presentation '+(S.subMirror?'on (the lyric\'s own look and animation)':'off'))};
window.vpToggleSubtitle=function(on){S.chromaGotham=typeof on==='boolean'?on:!S.chromaGotham;renderChromaGothamButton();sendChromaSnapshot();save();vpPaintChroma();msg('Chroma Output subtitle mode (G) '+(S.chromaGotham?'on':'off'))};
/* Requests from the Chroma Output window (it asks for the lyric when it opens or reloads). */
if(VP141.ui&&chromaChannel)chromaChannel.onmessage=e=>{if(e.data&&e.data.type==='request')sendChromaSnapshot()};
/* ---------- Subtitle Output: vMix Data Source and title, OBS text file ---------- */
/* vMix title (WPF XAML, the format of vMix's own titles): one field, Lyric.Text; white Arial Bold, hard black shadow down-right. */
/* vMix GT title (.gtzip, the Title Designer format): one text field "Lyric" for the data source, Arial Bold with the
   hard drop shadow of Subtitle Mode, and a fade out / in on every new line (DataChangeOut / DataChangeIn, 0.3 s like
   Subtitle Mode), so vMix fades between lines instead of cutting. The zip is stored (not compressed), as vMix writes it. 2.0.13: placed
   like Subtitle Output, its box ending at 70% of the height, so lower thirds under it do not cover the lyric. */
const VP_GT_FADE='0.3';
function vpGtDocument(){const N='\r\n',sb=(type,obj,data)=>'  <Storyboard'+(type?' Type="'+type+'"':'')+(data?' DataName="'+data+'"':'')+'>'+N+'    <Storyboard.Animations>'+N+'      <Fade Object="'+obj+'" Duration="'+VP_GT_FADE+'" />'+N+'    </Storyboard.Animations>'+N+'  </Storyboard>'+N;
 return '<?xml version="1.0" encoding="utf-16"?>'+N+'<Composition Width="1920" Height="1080">'+N+'  <Layer Name="Layer1" Dimensions="1920,1080,0">'+N+'    <Layer.Composition>'+N+'      <Composition Width="1920" Height="1080">'+N+
  '        <TextBlock Name="Lyric" Dimensions="1680,170,0" Location="120,586,0" Text="Lyric" FontFamily="Arial" FontSize="64" FontWeight="Bold" TextAlign="Center" VerticalAlign="Center" AutoSize="Shrink">'+N+
  '          <TextBlock.Effects>'+N+'            <Effect Type="Shadow" Color="#FF000000" Offset="5,5" Mode="Shadow" />'+N+'          </TextBlock.Effects>'+N+
  '          <TextBlock.Fill>'+N+'            <Brush Color="#FFFFFFFF" />'+N+'          </TextBlock.Fill>'+N+'          <TextBlock.Stroke>'+N+'            <Brush Color="#FF000000" />'+N+'          </TextBlock.Stroke>'+N+
  '        </TextBlock>'+N+'      </Composition>'+N+'    </Layer.Composition>'+N+'  </Layer>'+N+
  sb('','Layer1')+sb('TransitionOut','Layer1')+sb('DataChangeIn','Lyric','Lyric.Text')+sb('DataChangeOut','Lyric','Lyric.Text')+'</Composition>'}
function vpCrc32(b){let t=vpCrc32.t;if(!t){t=vpCrc32.t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
/* a zip with stored (uncompressed) entries: [{name, data: Uint8Array}] */
function vpZipStored(files){let d=new Date(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),enc=new TextEncoder(),parts=[],cen=[],off=0;
 for(const f of files){let nm=enc.encode(f.name),crc=vpCrc32(f.data),n=f.data.length,h=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,10,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);h.setUint32(14,crc,true);h.setUint32(18,n,true);h.setUint32(22,n,true);h.setUint16(26,nm.length,true);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,10,true);c.setUint16(12,tm,true);c.setUint16(14,dt,true);c.setUint32(16,crc,true);c.setUint32(20,n,true);c.setUint32(24,n,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
  parts.push(new Uint8Array(h.buffer),nm,f.data);cen.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+n}
 let cs=cen.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 let all=[...parts,...cen,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((a,b)=>a+b.length,0)),p=0;for(const x of all){out.set(x,p);p+=x.length}return out}
/* the picture vMix shows in its title list (128 x 104, like its own titles) */
async function vpGtThumb(){let c=document.createElement('canvas');c.width=128;c.height=104;let g=c.getContext('2d');g.fillStyle='#1d2733';g.fillRect(0,0,128,104);
 g.textAlign='center';g.font='bold 9px Arial';g.fillStyle='#8aa0b6';g.fillText('vPresenter',64,16);g.font='bold 17px Arial';g.fillStyle='#000';g.fillText('Lyric',65.3,86.3);g.fillStyle='#fff';g.fillText('Lyric',64,85);
 let b=await new Promise(r=>c.toBlob(r,'image/png'));return new Uint8Array(await b.arrayBuffer())}
async function vpGtTitle(){let enc=new TextEncoder(),ct=enc.encode('﻿<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="text/xml" /><Default Extension="png" ContentType="image/png" /></Types>');
 return new Blob([vpZipStored([{name:'resources.xml',data:enc.encode('<resources />')},{name:'document.xml',data:enc.encode(vpGtDocument())},{name:'thumbnail.png',data:await vpGtThumb()},{name:'[Content_Types].xml',data:ct}])],{type:'application/zip'})}
window.vpGtTitle=vpGtTitle;
/* Lyrics Output: the 1.4.0 dialog without its how-to text; its state counts only Lyrics Output pages */
function vpLyrTrim(){let m=typeof overlayModal!=='undefined'?overlayModal:null;if(!m)return;let st=m.querySelector('#overlayState'),s=typeof overlayStatus!=='undefined'?overlayStatus:null;
 if(st){if(overlayBridge&&s&&s.running){let n=typeof s.lyricsClients==='number'?s.lyricsClients:s.clients||0;st.className='ov-state'+(n?' ok':'');st.textContent=(n?'● Connected: '+n:'○ Not connected')+(s.port!==s.preferredPort?' · port '+s.preferredPort+' was busy, using '+s.port:'')}
  else{let t=st.textContent,n=t.replace('The overlay needs the vPresenter desktop app.','Needs the vPresenter desktop app.').replace(/^The overlay could not start/,'Could not start');if(n!==t)st.textContent=n}}
 m.querySelectorAll('#overlayLanUrls p').forEach(p=>{if(/On the other computer use|Windows may ask/.test(p.textContent))p.remove()})}
/* Subtitle Output dialog */
let vpSubModal=null;
function vpSubPaint(){let m=vpSubModal;if(!m)return;let mi=m.querySelector('#vpSubMirror');if(mi)mi.checked=!!S.subMirror;let s=typeof overlayStatus!=='undefined'?overlayStatus:null,st=m.querySelector('#vpSubState');
 m.querySelectorAll('[data-desktop]').forEach(el=>el.classList.toggle('ov-off',!overlayBridge));
 if(!overlayBridge){st.className='ov-state bad';st.textContent='Needs the vPresenter desktop app.';return}
 if(!s){st.className='ov-state';st.textContent='Starting…';return}
 if(!s.running){st.className='ov-state bad';st.textContent='Could not start'+(s.error?': '+s.error:'.');return}
 let n=s.subtitleClients||0;st.className='ov-state'+(n?' ok':'');st.textContent=(n?'● Connected: '+n:'○ Not connected')+(s.port!==s.preferredPort?' · port '+s.preferredPort+' was busy, using '+s.port:'');
 let u=m.querySelector('#vpSubUrl');if(u&&s.subtitle&&u.value!==s.subtitle){u.value=s.subtitle;u.nextElementSibling.dataset.copy=s.subtitle}
 m.querySelector('#vpSubLan').checked=!!s.lan;let lan=m.querySelector('#vpSubLanUrls'),net=s.networkSubtitle||[],html=s.lan?(net.length?net.map(x=>overlayUrlRow(x)).join(''):'<p>No network connection found on this computer.</p>'):'';if(lan.dataset.html!==html){lan.dataset.html=html;lan.innerHTML=html}
 vpLyrData()}
function vpLyrData(){let m=vpSubModal;if(!m||!m.querySelector('#vpLyrData'))return;let s=typeof overlayStatus!=='undefined'?overlayStatus:null,box=m.querySelector('#vpLyrData'),d=s&&s.data;
 box.classList.toggle('ov-off',!overlayBridge||!d);if(!d)return;
 [['json',d.json],['xml',d.xml],['text',d.text]].forEach(([k,u])=>{let row=box.querySelector('[data-url="'+k+'"]');if(row&&row.querySelector('input').value!==u){row.querySelector('input').value=u;row.querySelector('[data-copy]').dataset.copy=u}});
 let f=box.querySelector('#vpLyrTextFile');f.checked=!!s.textFile;let p=box.querySelector('.vp-lyr-path');p.hidden=!s.textFile;p.querySelector('input').value=s.textFilePath||'';p.querySelector('[data-copy]').dataset.copy=s.textFilePath||'';
 let err=box.querySelector('.vp-lyr-err');err.hidden=!s.textError;err.textContent=s.textError?'Could not write the file: '+s.textError:''}
window.vpOpenSubtitleOutput=function(){if(!vpSubModal){
  const row=(k,label)=>'<div class="ov-url-row" data-url="'+k+'"><span class="vp-lyr-k">'+label+'</span><input readonly aria-label="'+label+' address"><button class="action" type="button" data-copy="">COPY</button></div>';
  vpSubModal=makeModal('subtitleModal','SUBTITLE OUTPUT · OBS / vMix','<div class="ov-state" id="vpSubState"></div><div data-desktop>'+
   '<h4 class="vp-lyr-h">BROWSER SOURCE · 1920 × 1080</h4>'+overlayUrlRow('','vpSubUrl')+
   '<label class="ov-lan vp-sub-mirror" title="Off: white Arial with a hard shadow and a short fade. On: the lyric\'s own look and animation, as on Project Output, still low on the screen. Also for Chroma Output\'s subtitle mode."><input type="checkbox" id="vpSubMirror"> Mirror presentation (the lyric\'s own look and animation)</label>'+
   '<label class="ov-lan"><input type="checkbox" id="vpSubLan"> Allow other computers</label><div class="ov-lan-urls" id="vpSubLanUrls"></div>'+
   '<div id="vpLyrData" class="vp-lyr-data"><h4>vMIX DATA SOURCE · COLUMN “Lyric”</h4>'+row('json','JSON')+row('xml','XML')+row('text','TEXT')+
   '<div class="vp-lyr-title"><button type="button" class="action vp-lyr-dl" data-title>SAVE THE vMIX TITLE</button></div>'+
   '<h4>OBS TEXT FILE</h4><label class="ov-lan"><input type="checkbox" id="vpLyrTextFile"> Write the lyric to a text file</label>'+
   '<div class="vp-lyr-path" hidden><div class="ov-url-row"><input readonly aria-label="Text file"><button class="action" type="button" data-copy="">COPY</button><button class="action" type="button" data-show>SHOW</button></div></div><p class="vp-lyr-err" hidden></p></div></div>');
  let m=vpSubModal;
  m.addEventListener('click',e=>{let b=e.target.closest('[data-copy]');if(!b||!b.dataset.copy)return;let done=()=>msg('Copied.');if(window.vpDesktop?.copyText)window.vpDesktop.copyText(b.dataset.copy).then(done,()=>{});else{let i=b.previousElementSibling;i.select();try{document.execCommand('copy');done()}catch(err){}}});
  m.querySelector('#vpSubMirror').onchange=e=>window.vpSubMirror(e.target.checked);
  m.querySelector('#vpSubLan').onchange=e=>{if(!overlayBridge)return;let c=e.target;c.disabled=true;overlayBridge.setLan(c.checked).then(s=>{c.disabled=false;applyOverlayStatus(s)},()=>{c.disabled=false})};
  m.querySelector('#vpLyrTextFile').onchange=e=>{if(!overlayBridge?.setTextFile)return;let c=e.target;c.disabled=true;overlayBridge.setTextFile(c.checked).then(s=>{c.disabled=false;applyOverlayStatus(s)},()=>{c.disabled=false})};
  m.querySelector('[data-show]').onclick=()=>overlayBridge?.showTextFile&&overlayBridge.showTextFile();
  m.querySelector('[data-title]').onclick=async()=>{try{downloadBlob(await vpGtTitle(),'vPresenter Lyrics.gtzip');msg('vMix title saved as vPresenter Lyrics.gtzip')}catch(err){msg('Could not save the vMix title.')}}}
 vpSubPaint();vpSubModal.classList.add('open');if(overlayBridge)overlayBridge.status().then(applyOverlayStatus,()=>{})};
/* ---------- VJ LOOP OUTPUT: Project Output without the lyrics. The window's messages carry vjOnly (main script), so the
   main window sends it everything but does not take it for Project Output (no "output connected", no preview capture,
   its closing does not end Project Output). ---------- */
let vpVJWin=null;
function vpVJOpen(){return!!(vpVJWin&&!vpVJWin.closed)}
window.vpOpenVJOutput=function(){if(window.vpScreenBusy&&vpScreenBusy('vjloop'))return;if(vpVJOpen()){try{vpVJWin.focus()}catch(e){}publishOutput();return}
 vpVJWin=window.open(location.pathname+'?output=1&vj=1&v=zoom100','VPresenterVJLoopOutput','popup=yes,width='+screen.availWidth+',height='+screen.availHeight+',left=0,top=0');
 if(!vpVJWin){popupBlocked('VJ Loop Output',window.vpOpenVJOutput);return}hidePopupBlocked();setTimeout(publishOutput,250)};
window.vpVJOutputOpen=vpVJOpen;
(function(){if(!VP141.ui)return;
 let btn=$('#overlayOutput');if(btn){let dot=btn.querySelector('.ov-dot');btn.textContent='LYRICS OUTPUT';if(dot)btn.append(dot)}
 let g=$('#chromaGothamToggle');if(g){g.title='Subtitle mode (G) for Chroma Output';g.setAttribute('aria-label','Chroma Output subtitle mode (G)')}
 let open=window.openOverlaySetup;window.openOverlaySetup=function(){let r=open.apply(this,arguments),m=overlayModal;if(m&&!m.dataset.vp142){m.dataset.vp142='1';
  m.querySelectorAll('.modalhead strong').forEach(s=>s.textContent='LYRICS OUTPUT · OBS / vMix');
  /* only what is needed: no how-to text (the intro, the OBS / vMix steps and the notes of the 1.4.0 window go) */
  m.querySelector('.ov-steps')?.remove();m.querySelectorAll('p').forEach(p=>p.remove());
  let ll=m.querySelector('#overlayLan')?.parentElement;if(ll&&ll.lastChild&&ll.lastChild.nodeType===3)ll.lastChild.textContent=' Allow other computers';
  let u=m.querySelector('#overlayUrl')?.closest('.ov-url-row');if(u){let h=document.createElement('h4');h.className='vp-lyr-h';h.textContent='BROWSER SOURCE · 1920 × 1080';u.before(h)}}
  vpLyrTrim();return r};
 let rs=window.renderOverlayStatus;window.renderOverlayStatus=function(){let r=rs.apply(this,arguments);try{vpLyrTrim();vpSubPaint()}catch(e){}return r};
 /* messages from VJ Loop Output: answer its requests, nothing else */
 if(typeof outputBus!=='undefined'&&outputBus){let om=outputBus.onmessage;outputBus.onmessage=function(e){let d=e&&e.data;if(d&&d.vjOnly){if(d.type==='request')publishOutput();return}return om&&om.apply(this,arguments)}}
})();

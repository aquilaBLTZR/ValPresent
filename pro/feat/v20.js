/* ===== 2.0 VPCodec (desktop): VPCodec runs in its own window (electron/vpcodec.cjs). While a conversion runs, the
   VPCODEC buttons show its progress; finished .vpc files sent by its ADD TO VJ LOOPS button become VJ loops. ===== */
const VP20_MAIN=!(typeof isOutputWindow!=='undefined'&&(isOutputWindow||isChromaWindow));
/* Adds video files as VJ loops without playing them (the output never changes by itself). In LAYERS they also go in
   the selected layer's empty slots (a drop on a slot uses the layers code's own vplImportFiles). Returns the new ids. */
async function vp20AddLoops(files){const added=[];let full=false,placed=0,L=null;
 for(const f of files){if(S.vjLoops.length>=50){full=true;break}try{if(await handleVJFile(f,'SINGLE LOOPS',true,false)===true)added.push(S.vjLoops.at(-1).id)}catch(e){}}
 if(added.length&&S.vjLayout==='layers'&&S.comp?.layers?.length&&typeof vplSetCell==='function'){L=S.comp.layers[S.comp.sel|0]||S.comp.layers[0];let li=S.comp.layers.indexOf(L),c=0;
  for(const id of added){while(c<S.comp.cols&&L.cells[c])c++;if(c>=S.comp.cols)break;vplSetCell(li,c++,id);placed++}if(placed)vplCommit()}
 if(added.length)msg((added.length===1?'Added 1 VJ loop':'Added '+added.length+' VJ loops')+(placed?' to '+vplLayerName(L,S.comp.layers.indexOf(L)):'')+(full?' (50 is the most)':'')+'.');
 else if(files.length)msg(full?'You can add up to 50 VJ loops.':'No video could be added (MP4, MOV or VPC).');
 return added}
window.vp20AddLoops=vp20AddLoops;
(function(){const D=window.vpDesktop;if(!VP20_MAIN||!D?.onCodecStatus)return;
 /* VPCODEC opens the converter window (the main script's own panel stays for the browser version) */
 document.getElementById('openVPCodec')?.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();D.codecOpen(VPCODEC_SRC)},true);
 const paint=s=>{let t=s&&s.running?Math.max(0,Math.min(100,s.pct|0))+'%'+(s.queued?' +'+s.queued:''):'';document.querySelectorAll('#openVPCodec,.vpl-codec').forEach(b=>{if(t)b.dataset.vpcProg=t;else delete b.dataset.vpcProg})};
 D.onCodecStatus(s=>{window.vp20CodecState=s;paint(s)});
 D.onCodecAdd(async paths=>{let files=[];for(const p of paths){try{let u=await D.readFile(p);files.push(new File([u],String(p).split(/[\\/]/).pop(),{type:'application/octet-stream'}))}catch(e){}}await vp20AddLoops(files)});
})();
/* ===== 2.0 drag and drop from Explorer (and from the file manager): videos (MP4, MOV, VPC) and folders of videos
   become VJ loops; .txt does nothing when dropped (2.0.16; the file manager still opens one), .vpsong / .vplyrics / .vplibrary load like their File menu
   items. The zone under the pointer lights up while files are dragged over the app. ===== */
const VP20_VIDEO=/\.(mp4|mov|vpc)$/i,VP20_KNOWN=/\.(mp4|mov|vpc|txt|vpsong|vplyrics|vplibrary)$/i;
function vp20DropZone(t){if(!t||!t.closest)return null;let c=t.closest('#vplGrid .vpl-cell');if(c)return{kind:'cell',el:c};
 if(t.closest('#vpDeck,.panel.controls,.vj-panel,#loopGroups'))return{kind:'vj',el:t.closest('#vpDeck')||t.closest('.panel.controls')||t.closest('.vj-panel')||t.closest('#loopGroups')};
 let p=t.closest('.vlib-pop');if(p)return{kind:'lib',el:p};
 p=t.closest('.panel.sidebar,.panel.songlines');if(p)return{kind:'songs',el:p};
 return{kind:'app',el:null}}
let vp20Lit=null;function vp20Light(z){let el=z&&z.el;document.body.classList.toggle('vp20-dragging',!!z);if(vp20Lit===el)return;if(vp20Lit)vp20Lit.classList.remove('vp20-drop');vp20Lit=el||null;if(el)el.classList.add('vp20-drop')}
/* every file in a dropped folder (two levels deep is enough for loop folders) */
/* a folder brings its videos, but a video that has its converted copy in the vpcodecs folder next to it comes as the .vpc
   (like a proxy), so a converted folder is not added twice */
function vp20PreferVpc(list,pathOf){let have=new Set(list.map(x=>String(pathOf(x)).replace(/\\/g,'/').toLowerCase()));
 return list.filter(x=>{let p=String(pathOf(x)).replace(/\\/g,'/'),m=/^(.*\/)?([^/]+)\.(mp4|mov|m4v|webm)$/i.exec(p);return!m||!have.has(((m[1]||'')+'vpcodecs/'+m[2]+'.vpc').toLowerCase())})}
function vp20Entries(entry,depth=0){return new Promise(res=>{if(!entry)return res([]);if(entry.isFile)return entry.file(f=>{f.vpPath=entry.fullPath;res([f])},()=>res([]));
 if(!entry.isDirectory||depth>2)return res([]);let r=entry.createReader(),all=[];const next=()=>r.readEntries(async list=>{if(!list.length){let out=[];for(const e of all)out.push(...await vp20Entries(e,depth+1));return res(out)}all.push(...list);next()},()=>res([]));next()})}
async function vp20DroppedFiles(dt){let items=[...(dt.items||[])].filter(i=>i.kind==='file'),entries=items.map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
 if(entries.length&&entries.some(e=>e.isDirectory)){let out=[];for(const e of entries)out.push(...await vp20Entries(e));return vp20PreferVpc(out,f=>f.vpPath||f.name)}
 return [...(dt.files||[])]}
/* files from the in-app file manager carry their paths (application/x-vp-files) */
async function vp20PathFiles(dt,known=VP20_KNOWN){let raw='';try{raw=dt.getData('application/x-vp-files')}catch(e){}if(!raw)return null;let paths=[];try{paths=JSON.parse(raw)}catch(e){return null}
 const D=window.vpDesktop;if(!D?.readFile)return[];let out=[];for(const p of paths){if(!known.test(p)){if(window.vpFiles?.list){try{let ls=await window.vpFiles.walk(p);for(const q of ls)if(known.test(q))out.push(q)}catch(e){}}continue}out.push(p)}
 out=vp20PreferVpc(out,p=>p);let files=[];for(const p of out.slice(0,60)){try{let u=await D.readFile(p);files.push(new File([u],p.split(/[\\/]/).pop(),{type:/\.txt$/i.test(p)?'text/plain':'application/octet-stream'}))}catch(e){}}return files}
async function vp20Import(files,z,opened){/* opened: from the file manager's Open, not dropped (2.0.16: a dropped .txt does nothing) *//* a layer slot takes videos only and says what it skipped (as in 1.4.1) */if(z&&z.kind==='cell'){await vplImportFiles(files,+z.el.dataset.layer,+z.el.dataset.col);return}
 let videos=files.filter(f=>VP20_VIDEO.test(f.name)),txt=files.filter(f=>/\.txt$/i.test(f.name)),songs=files.filter(f=>/\.vpsong$/i.test(f.name)),pkgs=files.filter(f=>/\.vplyrics$/i.test(f.name)),libs=files.filter(f=>/\.vplibrary$/i.test(f.name));
 if(videos.length){if(z&&z.kind==='cell')await vplImportFiles(videos,+z.el.dataset.layer,+z.el.dataset.col);else await vp20AddLoops(videos)}
 if(songs.length)await loadSongFiles(songs);
 for(const f of pkgs){try{await importLyricsPackage(f)}catch(e){msg(e.message||'Could not load '+f.name+'.')}}
 for(const f of libs){try{await window.vpLibrary?.importFile?.(f)}catch(e){msg(e.message||'Could not load '+f.name+'.')}}
 if(txt.length&&!opened){if(files.length===txt.length)msg('Text files are not dropped in: open a song and use IMPORT .TXT.')}
 else if(txt.length){try{importLyricsText(await txt[0].text(),txt[0].name)}catch(e){msg('Could not read that text file.')}if(txt.length>1)msg('Text files open one at a time: '+txt[0].name+' was opened.')}
 if(!videos.length&&!txt.length&&!songs.length&&!pkgs.length&&!libs.length&&files.length)msg('vPresenter takes MP4, MOV, VPC, VPSONG, VPLYRICS and VPLIBRARY files.')}
(function(){if(!VP20_MAIN||(typeof isOverlayPage!=='undefined'&&isOverlayPage))return;
 const fileDrag=e=>{let t=e.dataTransfer?.types;return!!t&&(t.includes('Files')||t.includes('application/x-vp-files'))};
 const inEditor=t=>!!(t&&t.closest&&t.closest('#modal textarea,#modal input,#vpFiles,#vpPM,#vpInputsPanel,#vpAudio,#prfDlg')); // the file manager and the Project Manager take their own drops; so do the inputs, the audio panel and Add Input
 /* only text files: no drop */const onlyText=dt=>{let f=[...(dt.items||[])].filter(i=>i.kind==='file');return f.length>0&&f.every(i=>i.type==='text/plain')};
 document.addEventListener('dragover',e=>{if(!fileDrag(e)||inEditor(e.target))return;e.preventDefault();if(onlyText(e.dataTransfer)){e.dataTransfer.dropEffect='none';vp20Light(null);return}e.dataTransfer.dropEffect='copy';vp20Light(vp20DropZone(e.target))},true);
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget||e.relatedTarget===document.documentElement)vp20Light(null)},true);
 document.addEventListener('dragend',()=>vp20Light(null),true);
 document.addEventListener('drop',async e=>{if(!fileDrag(e)||inEditor(e.target))return;let z=vp20DropZone(e.target);vp20Light(null);e.preventDefault();e.stopImmediatePropagation();
  let files=await vp20PathFiles(e.dataTransfer);if(files===null)files=await vp20DroppedFiles(e.dataTransfer);await vp20Import(files,z)},true);
})();
/* ===== 2.0 Project Output / VJ Loop Output in a browser (OBS Browser Source, vMix Web Browser input): the local
   server (electron/overlay-server.cjs) serves /project and /vjloop. While one is connected, every message the main
   window sends to its output windows is also sent there (loop thumbnails left out: only the app's buttons show them),
   and the pages' loop videos are read from the loop store here. The globe next to Project Output / VJ Loop Output in
   the Output menu opens the address. ===== */
let vp20Web=null;
(function(){const D=window.vpDesktop;if(!VP20_MAIN||!D?.web||typeof outputBus==='undefined'||!outputBus)return;
 let n=0;const post=outputBus.postMessage.bind(outputBus);
 const slim=m=>m&&typeof m==='object'&&Array.isArray(m.loops)?{...m,loops:m.loops.map(l=>({id:l.id,name:l.name,group:l.group}))}:m;
 outputBus.postMessage=m=>{post(m);if(n)try{D.web.publish(slim(m))}catch(e){}};
 const count=s=>s?(s.projectClients||0)+(s.vjloopClients||0):0;
 const seen=s=>{let c=count(s);if(c>n)setTimeout(()=>{if(vpBooted)publishOutput()},0);n=c;vp20Web=s;vp20WebPaint()};
 D.overlay.onStatus(seen);D.overlay.status().then(seen,()=>{});
 D.web.onRequest(()=>{if(vpBooted)publishOutput()});
 D.web.onMedia(async q=>{let l=q.low&&window.vpLow?await vpLow.get(q.id):null;if(l&&l.wait)return{wait:true};/* 2.0.20: over the link with Low bandwidth on, the loop's small copy (low.js) */let b=l?l.blob:await loadVJMedia(q.id);if(!b)return null;let r={size:b.size,type:b.type||'',low:!!(l&&l.low)};
  if(q.start==null||q.end==null)return r;r.data=new Uint8Array(await b.slice(Math.max(0,+q.start),Math.min(b.size,+q.end)).arrayBuffer());return r});
})();
let vp20WebModal=null,vp20WebKind='project';
function vp20WebPaint(){let m=vp20WebModal;if(!m)return;let s=vp20Web||(typeof overlayStatus!=='undefined'?overlayStatus:null),st=m.querySelector('#vp20WebState'),vj=vp20WebKind==='vjloop',sc=vp20WebKind==='scroll';
 m.querySelector('.modalhead strong').textContent=(sc?'SCROLLING OUTPUT':vj?'VJ LOOP OUTPUT':'PROJECT OUTPUT')+' · WEB BROWSER';m.querySelector('.vp20-alpha').hidden=sc;
 m.querySelector('.vp20-web-what').textContent=sc?'The scrolling lyrics, for another device or a browser source.':vj?'The VJ loops only, without the lyrics.':'The lyrics and the VJ loops, as Project Output shows them.';
 m.querySelectorAll('[data-desktop]').forEach(el=>el.classList.toggle('ov-off',!window.vpDesktop?.web));
 let al=m.querySelector('#vp20WebAlpha');if(al&&typeof vfxAlpha==='function')al.checked=vfxAlpha()[vj?'vjloop':'project'];
 if(!window.vpDesktop?.web){st.className='ov-state bad';st.textContent='Needs the vPresenter desktop app.';return}
 if(!s){st.className='ov-state';st.textContent='Starting…';return}
 if(!s.running){st.className='ov-state bad';st.textContent='Could not start'+(s.error?': '+s.error:'.');return}
 let c=(sc?s.scrollClients:vj?s.vjloopClients:s.projectClients)||0;st.className='ov-state'+(c?' ok':'');st.textContent=(c?'● Connected: '+c:'○ Not connected')+(s.port!==s.preferredPort?' · port '+s.preferredPort+' was busy, using '+s.port:'');
 let url=(sc?s.scroll:vj?s.vjloop:s.project)||'',u=m.querySelector('#vp20WebUrl');if(u.value!==url){u.value=url;u.nextElementSibling.dataset.copy=url}
 m.querySelector('#vp20WebLan').checked=!!s.lan;let lan=m.querySelector('#vp20WebLanUrls'),net=(sc?s.networkScroll:vj?s.networkVjloop:s.networkProject)||[],html=s.lan?(net.length?net.map(x=>overlayUrlRow(x)).join(''):'<p>No network connection found on this computer.</p>'):'';if(lan.dataset.html!==html){lan.dataset.html=html;lan.innerHTML=html}}
window.vpOpenWebOutput=function(kind){vp20WebKind=kind==='vjloop'||kind==='scroll'?kind:'project';if(kind==='scroll')window.vpScroller?.set(true);if(!vp20WebModal){
  vp20WebModal=makeModal('vp20WebModal','PROJECT OUTPUT · WEB BROWSER','<div class="ov-state" id="vp20WebState"></div><div data-desktop>'+
   '<p class="vp20-web-what"></p><h4 class="vp-lyr-h">BROWSER SOURCE · 1920 × 1080</h4>'+overlayUrlRow('','vp20WebUrl')+
   /* 2.0.1: Alpha output: see-through where nothing is shown (a chroma keyed clip, no loop), else black */
   '<label class="ov-lan vp20-alpha"><input type="checkbox" id="vp20WebAlpha"> Alpha output <span>— see-through where no picture is (keyed parts, no loop). Off: black.</span></label>'+
   '<label class="ov-lan"><input type="checkbox" id="vp20WebLan"> Allow other computers</label><div class="ov-lan-urls" id="vp20WebLanUrls"></div></div>');
  let m=vp20WebModal;
  m.addEventListener('click',e=>{let b=e.target.closest('[data-copy]');if(!b||!b.dataset.copy)return;let done=()=>msg('Copied.');if(window.vpDesktop?.copyText)window.vpDesktop.copyText(b.dataset.copy).then(done,()=>{});else{let i=b.previousElementSibling;i.select();try{document.execCommand('copy');done()}catch(err){}}});
  m.querySelector('#vp20WebAlpha').onchange=e=>{if(typeof vfxAlphaSet==='function')vfxAlphaSet(vp20WebKind,e.target.checked);msg((vp20WebKind==='vjloop'?'VJ Loop Output':'Project Output')+' in a browser: alpha output '+(e.target.checked?'on':'off'))};
  m.querySelector('#vp20WebLan').onchange=e=>{let O=window.vpDesktop?.overlay;if(!O)return;let c=e.target;c.disabled=true;O.setLan(c.checked).then(s=>{c.disabled=false;applyOverlayStatus(s);vp20Web=s;vp20WebPaint()},()=>{c.disabled=false})}}
 vp20WebPaint();vp20WebModal.classList.add('open');window.vpDesktop?.overlay?.status().then(s=>{vp20Web=s;vp20WebPaint()},()=>{})};

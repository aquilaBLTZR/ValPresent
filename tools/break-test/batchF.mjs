import fs from 'fs';import {connect,isMain,sleep,rec,saveResults} from './bt.mjs';import {DIR,REPO} from './bt.mjs';
let m=await connect(isMain);await m.ev(fs.readFileSync(DIR+'/setup.js','utf8'));
await m.ev(`__bt.load(['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'])`);m.logs.length=0;
// F1 search robustness
const qs=["pag-asa't","PAG-ASA’T","(",")","[*+?","'","   ","ñ","é","x".repeat(300),"\\\\","lahat ng","LAHAT  NG   BAGAY"];
let bad=[];for(const q of qs){const r=await m.ev(`(()=>{try{$('#librarySearch').value=${JSON.stringify(q)};renderLibraryResults();return $('#libraryResults').children.length}catch(e){return 'ERR '+e.message}})()`);if(String(r).startsWith('ERR'))bad.push(q+'→'+r)}
const hit=await m.ev(`searchLibrary("pag-asa't")[0]?.title||''`);
rec('F1','Library search with odd characters',bad.length===0&&/PAG-ASA/i.test(hit),bad.join(';')+' top hit for pag-asa\'t: '+hit);
await m.ev(`closeLibraryResults();$('#librarySearch').value=''`);
// F2 Enter in search opens first result; while editor already open
await m.ev(`beginNewSong();$('#name').value='DRAFT'`);const r2=await m.ev(`(()=>{openLibrarySong(libraryEntries[0]);return [$('#name').value,$('#toast').textContent]})()`);
rec('F2','Pick a library song while the editor already has a draft',r2[0]==='DRAFT',JSON.stringify(r2));await m.ev(`$('#cancel').click()`);
// F3 save with empty name / only section labels
const r3=await m.ev(`(()=>{beginNewSong();$('#name').value='';$('#lyrics').value='abc';saveSong();let a=$('#toast').textContent;$('#name').value='LAHAT NG BAGAY';$('#lyrics').value='CHORUS\\nVERSE 2';saveSong();let b=$('#toast').textContent;let open=$('#modal').classList.contains('open');$('#cancel').click();return {a,b,open,n:S.songs.length}})()`);
rec('F3','Save song with no name / only section labels',r3.open&&r3.n===2,JSON.stringify(r3));
// F4 minimum window size layout: key controls visible
await m.call('Emulation.setDeviceMetricsOverride',{width:900,height:600,deviceScaleFactor:1,mobile:false});await sleep(800);
const vis=await m.ev(`(()=>{const ids=['#showLyricsButton','#hideLyricsButton','#lyriclist','#songs','#outputScreen','.vpm-top[data-menu=window] .vpm-title','.vpm-top[data-menu=help] .vpm-title','.vpm-win [data-win=close]','#new'];return ids.map(s=>{let e=$(s);if(!e)return s+':missing';let r=e.getBoundingClientRect();return s+':'+(r.width>0&&r.height>0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0?'ok':'off '+Math.round(r.left)+','+Math.round(r.top)+' '+Math.round(r.width)+'x'+Math.round(r.height))})})()`);
await m.shot(DIR+'/results/F4-900x600.png');
rec('F4','Controls reachable at minimum window size 900x600',vis.every(x=>x.endsWith('ok')),vis.join(' '));
await m.call('Emulation.clearDeviceMetricsOverride');
// F5 1366x768 laptop
await m.call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});await sleep(800);
const vis2=await m.ev(`(()=>{const ids=['#showLyricsButton','#hideLyricsButton','#lyriclist','#songs','#outputScreen','.vpm-top[data-menu=window] .vpm-title','.vpm-top[data-menu=help] .vpm-title','.vpm-win [data-win=close]','#new'];return ids.map(s=>{let e=$(s);let r=e.getBoundingClientRect();return s+':'+(r.width>0&&r.height>0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0?'ok':'off')})})()`);
await m.shot(DIR+'/results/F5-1366x768.png');await m.call('Emulation.clearDeviceMetricsOverride');
rec('F5','Controls reachable at 1366x768 laptop',vis2.every(x=>x.endsWith('ok')),vis2.join(' '));
rec('F_exc','No exceptions',m.logs.filter(x=>x.startsWith('EXC')).length===0,m.logs.filter(x=>x.startsWith('EXC')).slice(0,3).join(' | '));
saveResults('resF.json');m.close();

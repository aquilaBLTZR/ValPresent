// vPresenter Pro 1.2: projects keep their own inputs, sources and looks; save / discard when closing. Run against a running TEST copy only.
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-projects.mjs      (the last step closes the copy with DISCARD AND EXIT; "after" then checks the next start)
import { connect, isMain, sleep } from './bt.mjs';
const m = await connect(isMain, +process.env.PORT || 9371), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(${s}))()`));
let bad = 0, d; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, v ? '' : JSON.stringify(x ?? '')); };
const until = async s => { for (let i = 0; i < 60; i++) { if (await ev(s)) return true; await sleep(100); } return false; };
const end = () => { const err = m.logs.filter(l => /^(error|exc)/i.test(l)); ok('no errors', !err.length, err.slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0); };
await until(`!!window.vpProject`); await ev(`vpProject.ready`);
if (process.argv[2] === 'after') { ok('after DISCARD AND EXIT: the saved project is back', (d = await J(`[S.inp.list.some(x=>x.name==='NOT SAVED'),S.inp.list.some(x=>x.name==='SAVED'),vpProject.dirty()]`)).join() === 'false,true,false', d); end(); }
await ev(`vpPlaylistManager.close();document.querySelector('#vpExit')?.remove();vpInp.dlg()?.close();vpInp.mode(true);vpProject.setAuto(true)`);
const A = await ev(`S.playlistId`);
ok('auto-save is on unless switched off', await ev(`(()=>{let v=S.autoSave;delete S.autoSave;let r=vpProject.auto();S.autoSave=v;return r})()`));
await ev(`vpInp.add([(S.vjLoops[2]||S.vjLoops[0]).id]);vpInp.by(S.inp.pv).name='ONLY A';S.inp.gn={'#c0392b':'Group A'};save()`);
// a new project starts empty, with nothing of A
await ev(`vpLibrary.add()`); await until(`S.playlistId!==${JSON.stringify(A)}`); await sleep(300); const B = await ev(`S.playlistId`);
ok('a new project has its own, empty inputs', (d = await J(`[S.inp.list.map(x=>x.name),S.inp.gn,S.feeds.src.length]`))[0].join() === 'Presentation,Blank' && !Object.keys(d[1]).length && !d[2], d);
await ev(`(async()=>{vpInp.mode(true);let c=new OffscreenCanvas(320,180),x=c.getContext('2d'),f=[];for(let i=0;i<3;i++){x.fillStyle='rgb('+i*80+',90,30)';x.fillRect(0,0,320,180);f.push(new File([await c.convertToBlob()],'b_'+i+'.png'))}let s=await vpInp.sting(f,25);s.name='ONLY B';window.__m=s.src;save()})()`);
ok('its picture sequence is stored', await ev(`(async()=>!!(await loadVJMedia(__m)))()`));
await ev(`vpLibrary.switchTo(${JSON.stringify(A)})`); await sleep(400); ok('back in the first one: its own inputs, nothing of the other', (d = await J(`[S.inp.list.map(x=>x.name),S.inp.gn['#c0392b']]`))[0].includes('ONLY A') && !d[0].includes('ONLY B') && d[1] === 'Group A', d);
ok('the closed one is untouched, its files are kept', await ev(`(async()=>!!(await loadVJMedia(__m))&&mediaIsReferenced(__m))()`));
await ev(`vpLibrary.switchTo(${JSON.stringify(B)})`); await sleep(400); ok('and the other way round', (d = await J(`[S.inp.list.map(x=>x.name),!!S.inp.sting]`))[0].join() === 'Presentation,Blank,ONLY B' && d[1], d);
// the whole project in one file, and back
d = await J(`await (async()=>{let o=window.downloadBlob,b;window.downloadBlob=x=>{b=x};try{await vpLibrary.exportPlaylist()}finally{window.downloadBlob=o}let n=S.playlists.length;await vpLibrary.importFile(new File([b],'t.vplibrary'));return[S.playlists.length-n,S.inp.list.map(x=>x.name),S.playlistId]})()`);
ok('saved to a file and opened again: the inputs come along', d[0] === 1, d); const C = await J(`S.playlists[S.playlists.length-1].id`); if (d[2] !== C) await ev(`vpLibrary.switchTo(${JSON.stringify(C)})`); await sleep(300);
ok('... with their pictures, as files of its own', (d = await J(`await (async()=>{let x=S.inp.list.find(x=>x.name==='ONLY B');return[!!x,x&&x.src!==__m,x&&!!(await loadVJMedia(x.src)),x&&x.sq?.n]})()`)).join() === 'true,true,true,3', d);
// deleted: with its inputs and files
const del = async id => { ev(`vpLibrary.switchTo(${JSON.stringify(id)}).then(()=>vpLibrary.removeActive())`).catch(() => {}); await until(`[...document.querySelectorAll('button')].some(b=>/^DELETE PROJECT$/.test(b.textContent.trim())&&b.offsetWidth)`); await ev(`[...document.querySelectorAll('button')].filter(b=>/^DELETE PROJECT$/.test(b.textContent.trim())&&b.offsetWidth).pop().click()`); await until(`!S.playlists.some(p=>p.id===${JSON.stringify(id)})`); await sleep(500); };
await del(C); await del(B); ok('a deleted project takes its inputs and files with it', (d = await J(`await (async()=>[S.playlists.length,!!(await loadVJMedia(__m).catch(()=>null)),S.inp.list.some(x=>x.name==='ONLY B')])()`)).slice(1).join() === 'false,false', d);
if (await ev(`S.playlistId`) !== A) { await ev(`vpLibrary.switchTo(${JSON.stringify(A)})`); await sleep(300); }
// auto-save off: another project asks first
await ev(`vpProject.setAuto(false);vpProject.save()`); await sleep(300); await ev(`vpInp.by(S.inp.pv).name='CHANGED';save()`); ev(`vpLibrary.add()`); ok('auto-save off: asks before another project opens', await until(`!!document.querySelector('#vpExit')`)); await ev(`document.querySelector('#vpExit [data-a=""]').click()`); await sleep(300); ok('× stays in the project', await ev(`S.playlistId===${JSON.stringify(A)}&&!document.querySelector('#vpExit')`)); await ev(`vpProject.setAuto(true)`);
// closing
await ev(`vpInp.by(S.inp.pv).name='SAVED';vpProject.save()`); await sleep(400); ok('Ctrl+S / Save Project: no changes left', !(await ev(`vpProject.dirty()`)));
await ev(`vpInp.by(S.inp.pv).name='NOT SAVED';save()`); ok('a change counts', await ev(`vpProject.dirty()`)); await ev(`vpInp.cut('in-blank');vpInp.cut('in-layers')`);
ev(`vpDesktop.win.action('close')`).catch(() => {}); ok('closing asks: save or discard', await until(`!!document.querySelector('#vpExit [data-a=discard]')`)); if (process.env.SHOT) await m.shot(process.env.SHOT);
await ev(`document.querySelector('#vpExit [data-a=""]').click()`); await sleep(3600); ok('× goes back, the app stays open', await ev(`!document.querySelector('#vpExit')&&vpProject.dirty()`));
ev(`vpDesktop.win.action('close')`).catch(() => {}); await until(`!!document.querySelector('#vpExit [data-a=discard]')`); ev(`document.querySelector('#vpExit [data-a=discard]').click()`).catch(() => {}); let gone = false; for (let i = 0; i < 60 && !gone; i++) { await sleep(200); gone = m.ws.readyState > 1; } ok('DISCARD AND EXIT closes the app', gone); end();

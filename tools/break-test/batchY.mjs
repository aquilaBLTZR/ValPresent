// Batch Y (2.0.18): Wireless Control's songs, presets and VJ loops from another device, on the same network and over
// Broadcast Link (a stand-in on this computer), on all three links: add a song from the library or typed, delete one after
// asking, what is live stays; text and animation presets from Full and Lyric Control; videos sent in pieces from Full and
// VJ Loop Control into SINGLE and LAYERS, through a lost connection, and into the song they were sent to when another one
// was opened meanwhile; what a link may not do is refused. The phone is headless Edge. Song text from the bundled library.
import fs from 'fs'; import path from 'path';
import { connect, isMain, sleep, rec, saveResults, DIR } from './bt.mjs';
import { startBrowser } from './overlay.mjs';
const J = JSON.stringify, m = await connect(isMain), ev = s => m.ev(s), evj = async s => JSON.parse(await ev(`JSON.stringify(${s})`));
const until = async (fn, ms = 9000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await fn(); } catch { v = null; } if (v) return v; await sleep(120); } return v; };
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
await ev(`vlibAdd('Y Service',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY','HIMNO #000 - DOXOLOGIA'])`);
await ev(`if(!lyricsVisible)showLyrics();showLyric(2);document.activeElement?.blur?.();1`); await sleep(700);
// test videos: a real one, the same one with an empty 9 MB part (three pieces), and one that is no video
const tmp = path.join(DIR, 'results', 'y-files'); fs.mkdirSync(tmp, { recursive: true });
const vid = Buffer.from(await ev(`(async()=>{let a=new Uint8Array(await(await __mkvid('#15803d',900)).arrayBuffer()),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)})()`), 'base64');
const pad = Buffer.alloc(9 << 20); pad.writeUInt32BE(pad.length, 0); pad.write('free', 4, 'latin1');
const F = n => path.join(tmp, n);
fs.writeFileSync(F('Y Small.mp4'), vid); fs.writeFileSync(F('Y Big.mp4'), Buffer.concat([vid, pad])); fs.writeFileSync(F('Y Broken.mp4'), Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(5000, 7)]));
await ev(`window.vpDesktop.control.setOn(true).then(s=>(vpcStatus=s,1))`); await ev(`window.vpDesktop.broadcast.set(true).then(()=>1)`);
const st = await until(async () => { const s = await evj('vpcStatus'); return s?.running && s; });
const base = await until(() => ev(`(overlayStatus&&overlayStatus.broadcast&&overlayStatus.broadcast.state==='live'&&overlayStatus.broadcast.base)||''`), 15000);
const url = (via, role) => via === 'link' ? base + '/control/' + st.keys[role] : st.urls[role][0];
const B = await startBrowser({ cdpPort: 9354, profile: path.join(DIR, 'results', '.y-phone'), width: 390, height: 844 });
let p = null;
async function join(via, role) {
  if (p) p.close();
  await ev(`Promise.all(['full','lyrics','vj'].map(r=>window.vpDesktop.control.release(r))).then(()=>1)`);
  p = await B.openWindow(url(via, role));
  await until(() => p.ev(`!!document.querySelector('#go')`));
  await p.ev(`(()=>{if(document.querySelector('#app').hidden){document.querySelector('#name').value='Y Phone';document.querySelector('#go').click()}return 1})()`);
  return until(() => p.ev(`!document.querySelector('#app').hidden&&!!document.querySelector('#title').textContent`));
}
const click = s => p.ev(`(()=>{let e=document.querySelector(${J(s)});if(!e||!e.getClientRects().length)throw new Error('not shown: '+${J(s)});e.click();return 1})()`);
const type = (s, v) => p.ev(`(()=>{let e=document.querySelector(${J(s)});e.value=${J(v)};e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
const files = async list => { const d = await p.call('DOM.getDocument', {}), q = await p.call('DOM.querySelector', { nodeId: d.result.root.nodeId, selector: '#fi' }); await p.call('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files: list.map(F) }); };
const ups = () => p.ev(`JSON.stringify([...document.querySelectorAll('#ul .up')].map(e=>[e.querySelector('b').textContent,e.className.replace('up','').trim(),e.querySelector('span').textContent]))`).then(JSON.parse);
const live = () => evj(`{song:song()?.name,live:S.live,vis:lyricsVisible,n:S.songs.length}`);
const raw = (via, role, sub, body) => p.ev(`fetch(${J(url(via, role))}+${J(sub)},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:localStorage.getItem('vp-control-device'),...${J(body)}})}).then(async r=>[r.status,await r.text()])`);
const shot = n => p.shot(path.join(DIR, 'results', n)).catch(() => {});
let n = 0;
for (const via of ['lan', 'link']) {
  const where = via === 'link' ? 'over Broadcast Link' : 'on the same network';
  for (const role of ['full', 'lyrics', 'vj']) {
    // songs
    n++;
    try {
      const joined = await join(via, role), a = await live(), pick = await evj(`(()=>{let e=searchLibrary('SA ISANG ARAW LANG')[0];return{t:e.title,first:vpcEntryLines(e.entry).find(x=>x.trim())}})()`);
      await click('#songsB'); await type('#q', pick.t);
      await until(() => p.ev(`!!document.querySelector('#sl [data-lib]')`)); if (role === 'full' && via === 'lan') await shot('y-search.png');
      await click('#sl [data-lib]'); await until(() => p.ev(`document.querySelector('#en').value===${J(pick.t)}`));
      const text = await p.ev(`document.querySelector('#el').value`);
      await click('#ea'); await until(async () => (await live()).n === a.n + 1);
      const b = await live(), added = await evj(`S.songs.at(-1)`);
      await until(() => p.ev(`document.querySelectorAll('#sl [data-del]').length===${a.n + 1}`)); if (role === 'full' && via === 'lan') await shot('y-songs.png');
      await click(`#sl [data-del="${a.n}"]`); const asked = await p.ev(`document.querySelector('.box b').textContent`), still = (await live()).n;
      await p.ev(`document.querySelector('.box .yes').click();1`); await until(async () => (await live()).n === a.n);
      const c = await live();
      rec('Y' + n, `${role}, ${where}: a library song is added and deleted (after asking) and what is live stays`, joined && text.includes(pick.first) && added.name === pick.t && added.lines[0] === pick.t && /GLORY/.test(added.lines.at(-1)) && b.song === a.song && b.live === a.live && b.vis && asked.includes(pick.t) && still === a.n + 1 && J(c) === J(a), J({ a, b, c, asked }));
    } catch (e) { rec('Y' + n, `${role}, ${where}: songs`, false, String(e.message || e)); }
    await p.ev(`document.querySelector('#shX').click();1`);
    // presets
    n++;
    try {
      if (role === 'vj') {
        const hid = await p.ev(`!document.querySelector('#preB').getClientRects().length`), no = await raw(via, role, '/ask', { action: 'preset', kind: 't', ref: 't3' });
        rec('Y' + n, `vj, ${where}: no presets on this link, and the command is refused`, hid && no[0] === 403, J({ hid, no }));
      } else {
        const i = role === 'full' ? 9 : 12, k = role === 'full' ? 4 : 7;
        await click('#preB'); await until(() => p.ev(`document.querySelectorAll('#pl2 .pt').length>=100`)); await click(`#pl2 [data-r="t${i}"]`);
        const t = await until(() => ev(`vpPresets.on().t.includes('t${i}')`)), tm = await until(() => p.ev(`document.querySelector('#pl2 [data-r="t${i}"]').classList.contains('on')`));
        if (role === 'full' && via === 'lan') await shot('y-presets.png');
        const over = await p.ev(`document.querySelector('#sheet').getBoundingClientRect().top>=document.querySelector('.pv').getBoundingClientRect().bottom`);
        await click('.ptabs [data-k=m]'); await click(`#pl2 [data-r="m${k}"]`);
        const a = await until(() => ev(`vpPresets.on().m.includes('m${k}')`)), am = await until(() => p.ev(`document.querySelector('#pl2 [data-r="m${k}"]').classList.contains('on')`));
        rec('Y' + n, `${role}, ${where}: a text and an animation preset are used, marked on the phone, with the preview in view`, t && tm && a && am && over, J({ t, tm, a, am, over }));
      }
    } catch (e) { rec('Y' + n, `${role}, ${where}: presets`, false, String(e.message || e)); }
    await p.ev(`document.querySelector('#shX').click();1`);
    // loops: full in SINGLE, vj in LAYERS
    n++;
    try {
      if (role === 'lyrics') {
        const hid = await p.ev(`!document.querySelector('#upB').getClientRects().length`), no = await raw(via, role, '/upload', { name: 'a.mp4', size: 5000 });
        rec('Y' + n, `lyrics, ${where}: no VJ loops on this link, and sending one is refused`, hid && no[0] === 403, J({ hid, no }));
      } else {
        const layers = role === 'vj'; await ev(`vpLayers.setLayout(${J(layers ? 'layers' : 'single')});1`); await sleep(400);
        if (role === 'full') await click('.tabs [data-tab=vj]');
        const a = await evj(`{n:S.vjLoops.length,live:S.liveLoop}`); await click('#upB');
        if (layers) { await until(() => p.ev(`document.querySelectorAll('#ly option').length===S?.comp?.layers?.length||!document.querySelector('#ly').hidden`)); await p.ev(`document.querySelector('#ly').value='1';1`); }
        await files(['Y Small.mp4', 'Y Big.mp4', 'Y Broken.mp4']);
        const u = await until(async () => { const x = await ups(); return x.length >= 3 && x.every(y => /ok|bad/.test(y[1])) && x; }, 40000) || await ups(); if (via === 'lan') await shot(`y-up-${role}.png`);
        const b = await evj(`{n:S.vjLoops.length,live:S.liveLoop,last:S.vjLoops.slice(-2).map(l=>l.name),thumb:S.vjLoops.slice(-2).every(l=>/^data:image/.test(l.thumbnail)),cells:S.comp?S.comp.layers[1].cells.filter(Boolean):[],ids:S.vjLoops.slice(-2).map(l=>l.id)}`);
        const size = await ev(`loadVJMedia(S.vjLoops.at(-1).id).then(x=>x.size)`), left = fs.readdirSync(path.join(DIR, '.profile', 'control-uploads')).length;
        const byName = Object.fromEntries(u.map(x => [x[0], x])), ok = byName['Y Small.mp4'][1] === 'ok' && byName['Y Big.mp4'][1] === 'ok' && byName['Y Broken.mp4'][1] === 'bad' && b.n === a.n + 2 && b.live === a.live && J(b.last) === J(['Y Small.mp4', 'Y Big.mp4']) && b.thumb && size === vid.length + pad.length && (!layers || b.ids.every(id => b.cells.includes(id)));
        rec('Y' + n, `${role}, ${where}: videos sent from the device (one of 9 MB, in pieces) are added ${layers ? 'to the chosen layer' : 'to the VJ loops'}, none starts by itself; a broken one says why`, ok && left <= 1, J({ u, a, b: { ...b, ids: 0, cells: b.cells.length }, size, left }));
      }
    } catch (e) { rec('Y' + n, `${role}, ${where}: VJ loops`, false, String(e.message || e)); }
  }
  // still on the vj link: the connection drops while a video is on its way, and another song is opened meanwhile
  n++;
  try {
    const a = await evj(`{s:S.song,name:song().name,n0:S.vjLoops.length}`);
    await p.call('Network.enable'); await p.call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: 3 << 20 });
    await files(['Y Big.mp4']); await until(async () => /^\d+% of/.test((await ups())[0][2]) && parseInt((await ups())[0][2]) > 45, 15000);
    await p.call('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await ev(`document.querySelectorAll('#songs .song')[1].click();1`); await sleep(1500); const cut = (await ups())[0];
    await p.call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const u = await until(async () => { const x = (await ups())[0]; return /ok|bad/.test(x[1]) && x; }, 30000) || (await ups())[0];
    const b = await evj(`{song:song().name,open:S.vjLoops.filter(l=>l.name==='Y Big.mp4').length,first:S.songs[${a.s}].settings.vjLoops.length,cells:S.songs[${a.s}].settings.comp.layers[1].cells.filter(Boolean).length}`);
    await ev(`document.querySelectorAll('#songs .song')[${a.s}].click();1`); await sleep(700);
    const c = await evj(`{song:song().name,n:S.vjLoops.length,cells:S.comp.layers[1].cells.filter(Boolean).length}`);
    rec('Y' + n, `${where}: a video goes on after a lost connection, into the song it was sent to, though another one was opened meanwhile`, cut[1] === 'up' && u[1] === 'ok' && u[2].includes(a.name) && b.song !== a.name && b.open === 0 && b.first === a.n0 + 1 && c.song === a.name && c.n === a.n0 + 1 && c.cells === b.cells, J({ a, cut, u, b, c }));
  } catch (e) { rec('Y' + n, `${where}: a lost connection`, false, String(e.message || e)); }
}
// typed song without lyrics is refused; the open song deleted from the phone; the last song too
n++;
try {
  const r1 = JSON.parse((await raw('link', 'vj', '/ask', { action: 'songadd', name: 'Y', lyrics: '' }))[1]), old = JSON.parse((await raw('link', 'vj', '/ask', { action: 'songdelete', index: 0, name: 'not this one' }))[1]);
  const names = await evj(`S.songs.map(s=>s.name)`), open = await ev(`song().name`), i = names.indexOf(open);
  const d = JSON.parse((await raw('link', 'vj', '/ask', { action: 'songdelete', index: i, name: open }))[1]), after = await live();
  rec('Y' + n, 'A song without lyrics, or a list that has changed, is refused with a reason; the open song can be deleted and the next one opens', !r1.ok && !!r1.error && !old.ok && !!old.error && d.ok && after.n === names.length - 1 && after.song !== open, J({ r1, old, d, after }));
} catch (e) { rec('Y' + n, 'Refusals', false, String(e.message || e)); }
const errs = m.logs.filter(x => /^EXC|^error/.test(x)), perrs = p ? p.logs.filter(x => /^EXC/.test(x)) : [];
rec('Y' + (n + 1), 'No errors in the app or on the phone page', !errs.length && !perrs.length, J([errs.slice(0, 4), perrs.slice(0, 4)]));
await ev(`window.vpDesktop.broadcast.set(false).then(()=>1)`).catch(() => {}); await ev(`window.vpDesktop.control.setOn(false).then(s=>(vpcStatus=s,1))`); await ev(`vpLayers.setLayout('single',true);1`);
if (p) p.close(); B.stop(); saveResults('resY.json'); process.exit(0);

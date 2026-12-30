// Batch R (2.0.9): Broadcast Link. The option under "Allow other computers" in the Lyrics Output, Subtitle Output and
// Project / VJ Loop Output · web browser dialogs; one link for all; the four pages and the vMix data over the link
// (loaded in headless Edge, as OBS would), counted as connected; a lyric change and Alpha output reach them; wrong keys
// and the old link after NEW LINK get nothing; off stops the link; the own-domain form checks what is typed.
// 2.0.10 (R9-R11): Wireless Control over the link: its dialog's option and three addresses, the phone page over the link
// in headless Edge (state, preview pictures, a command), DISCONNECT reaching it, and nothing while Wireless Control is off.
// 2.0.15 (R12): the link says it is live only once its address really opens (broadcast-unit.mjs, with a stand-in tunnel).
// run.mjs starts the app with --vp-broadcast-test: the link is a stand-in on this computer, never a real tunnel.
// Song text from the bundled library; the loop is a test video made in the page.
import fs from 'fs'; import path from 'path';
import { connect, isMain, isOut, isVJ, sleep, rec, saveResults, targets, DIR } from './bt.mjs';
import { startBrowser } from './overlay.mjs';
import { unit } from './broadcast-unit.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
const closeWins = async match => { for (const t of (await targets()).filter(t => t.type === 'page' && match(t.url))) { const c = await connect(u => u === t.url); await c.ev('setTimeout(()=>window.close(),20);1'); c.close(); } };
await closeWins(isOut); await closeWins(isVJ);
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8')); await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
await ev(`vlibAdd('R Broadcast',true)`); await sleep(500);
await ev(`__bt.load(['LAHAT NG BAGAY'])`); await sleep(300);
await ev(`__addLoop('R Blue.mp4','#1d4ed8')`);
await ev(`if(!lyricsVisible)showLyrics();showLyric(1);changeVJLoop(1);document.activeElement?.blur?.();1`); await sleep(800);
const bc = async () => JSON.parse(await ev(`JSON.stringify(overlayStatus&&overlayStatus.broadcast)`));
const closeDialogs = () => ev(`['overlayModal','subtitleModal','vp20WebModal','vpControlModal'].forEach(id=>document.getElementById(id)?.classList.remove('open'));1`);
const until = async (fn, ms = 6000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v) return v; await sleep(200); } return v; };
let b = null;

// R1 off at start; the option in the Lyrics Output dialog turns it on; the other dialogs follow, each with its own address
{ const first = await bc();
  await ev(`openOverlaySetup();1`); await sleep(300);
  await m.clickSel('#overlayModal [data-bc-on]');
  b = await until(async () => { const s = await bc(); return s && s.state === 'live' && s.base ? s : null; });
  const lyr = await ev(`J=JSON.stringify,J([overlayModal.querySelector('[data-bc-on]').checked,overlayModal.querySelector('.vp-bc-links input')?.value||''])`);
  await closeDialogs(); await ev(`vpOpenSubtitleOutput();1`); await sleep(500);
  const sub = await ev(`J=JSON.stringify,J([vpSubModal.querySelector('[data-bc-on]').checked,[...vpSubModal.querySelectorAll('.vp-bc-links input')].map(i=>i.value)])`);
  await closeDialogs(); await ev(`vpOpenWebOutput('vjloop');1`); await sleep(500);
  const web = await ev(`J=JSON.stringify,J([vp20WebModal.querySelector('[data-bc-on]').checked,vp20WebModal.querySelector('.vp-bc-links input')?.value||''])`);
  await closeDialogs();
  const base = b && b.base || '';
  rec('R1', 'Broadcast Link is off at start; its option in Lyrics Output turns it on, and Subtitle Output / VJ Loop Output show it on with their own addresses',
    first && first.on === false && first.state === 'off' && first.test === true && /^http:\/\/127\.0\.0\.1:\d+\/[a-z0-9]{20}$/.test(base) &&
    J(JSON.parse(lyr)) === J([true, base + '/overlay']) && J(JSON.parse(sub)) === J([true, [base + '/subtitle', base + '/data/lyrics.json']]) && J(JSON.parse(web)) === J([true, base + '/vjloop']),
    J({ first: first && first.state, base, lyr, sub, web }));
}
const base = b && b.base || 'http://127.0.0.1:1/none';
const origin = base.replace(/\/[a-z0-9]{20}$/, '');

// R2 only the link's key opens anything
{ const codes = [];
  for (const u of [origin + '/overlay', origin + '/aaaaaaaaaaaaaaaaaaaa/overlay', origin + '/', base + '/overlay-sw.js', base + '/overlay', base + '/data/lyrics.txt']) {
    try { codes.push((await fetch(u)).status); } catch { codes.push('x'); } }
  rec('R2', 'Without the key (or with another) the link answers 404; with it the page and the vMix data open (no service worker)', J(codes) === J([404, 404, 404, 404, 200, 200]), J(codes)); }

// R3 the four pages over the link in headless Edge: lyric, subtitle look, loop, VJ loop only; counted as connected
let br = null, pages = {};
const PG = `JSON.stringify((()=>{let t=document.querySelector('#outputText'),v=[...document.querySelectorAll('.vj-output')].find(x=>x.dataset.active==='true');return{text:t.textContent,op:Number(getComputedStyle(t).opacity),font:getComputedStyle(t).fontFamily,bg:getComputedStyle(document.body).backgroundColor,vjOnly:document.body.classList.contains('vj-only-output'),alpha:document.documentElement.classList.contains('vp-alpha'),loop:v?.dataset.loopId||'',ready:v?v.readyState:-1,base:typeof vpBcBase!=='undefined'?vpBcBase:null}})())`;
try {
  br = await startBrowser({ cdpPort: 9349, profile: path.join(DIR, 'results', '.r-web'), width: 960, height: 540 });
  for (const k of ['overlay', 'subtitle', 'project', 'vjloop']) pages[k] = await br.openWindow(base + '/' + k);
  await sleep(4500);
  const want = await ev(`J=JSON.stringify,J({line:formatOutputLyric(song().lines[S.live]),loop:S.vjLoops[0].id})`), w = JSON.parse(want);
  const got = {}; for (const k in pages) got[k] = JSON.parse(await pages[k].ev(PG));
  const s = await bc(), st = JSON.parse(await ev(`J=JSON.stringify,J({c:overlayStatus.clients,l:overlayStatus.lyricsClients,s:overlayStatus.subtitleClients,p:overlayStatus.projectClients,v:overlayStatus.vjloopClients})`));
  rec('R3', 'Over the link: Lyrics Output shows the lyric, Subtitle Output in its subtitle look, Project Output the lyric and the loop, VJ Loop Output the loop only; all counted as connected',
    got.overlay.text === w.line && got.overlay.op > 0.9 && got.overlay.bg === 'rgba(0, 0, 0, 0)' && /^\/[a-z0-9]{20}$/.test(got.overlay.base) &&
    got.subtitle.text === w.line && /Arial/.test(got.subtitle.font) &&
    got.project.text === w.line && got.project.loop === w.loop && got.project.ready >= 2 &&
    got.vjloop.vjOnly && got.vjloop.loop === w.loop && got.vjloop.ready >= 2 &&
    J(s.viewers) === J({ lyrics: 1, subtitle: 1, project: 1, vjloop: 1, scroll: 0 }) && st.l >= 1 && st.s >= 1 && st.p >= 1 && st.v >= 1,
    J({ want: w, got, viewers: s.viewers, st }));
} catch (e) { rec('R3', 'The pages over the link', false, String(e && e.message || e)); }

// R4 a lyric change reaches the link's pages
try {
  const prev = await ev(`formatOutputLyric(song().lines[S.live])`);
  // a line whose text differs from the one on screen
  await ev(`(()=>{let L=song().lines,cur=formatOutputLyric(L[S.live]);let j=L.findIndex((l,i)=>i>S.live&&formatOutputLyric(l)&&formatOutputLyric(l)!==cur);showLyric(j<0?0:j);return 1})()`);
  const t0 = Date.now();
  const line = await until(async () => { const l = await ev(`formatOutputLyric(song().lines[S.live])`); return l !== prev ? l : null; }, 3000);
  const ok = line && await until(async () => JSON.parse(await pages.overlay.ev(PG)).text === line && JSON.parse(await pages.project.ev(PG)).text === line, 5000);
  rec('R4', 'A new lyric reaches Lyrics Output and Project Output over the link', !!ok, `"${prev}" -> "${line}" after ${Date.now() - t0} ms`);
} catch (e) { rec('R4', 'A new lyric over the link', false, String(e && e.message || e)); }

// R5 Alpha output of VJ Loop Output reaches its page over the link
try {
  await ev(`vfxAlphaSet('vjloop',true);1`);
  const on = await until(async () => JSON.parse(await pages.vjloop.ev(PG)).alpha, 4000);
  await ev(`vfxAlphaSet('vjloop',false);1`);
  const off = await until(async () => !JSON.parse(await pages.vjloop.ev(PG)).alpha, 4000);
  rec('R5', 'Alpha output (VJ Loop Output) turns the page over the link see-through, and back', !!on && !!off, J({ on: !!on, off: !!off }));
} catch (e) { rec('R5', 'Alpha output over the link', false, String(e && e.message || e)); }

// R6 NEW LINK (asks first): the old link gets nothing, the new one works, the old pages stop counting
try {
  await ev(`openOverlaySetup();1`); await sleep(300);
  await m.clickSel('#overlayModal [data-bc-new]'); await sleep(300);
  const asked = await ev(`!!document.querySelector('.vp-confirm [data-ok]')`);
  await m.clickSel('.vp-confirm [data-ok]');
  const s = await until(async () => { const x = await bc(); return x.base && x.base !== base ? x : null; });
  const codes = [(await fetch(base + '/overlay')).status, (await fetch(s.base + '/overlay')).status];
  const viewers = Object.values(s.viewers).reduce((a, n) => a + n, 0);
  await closeDialogs();
  rec('R6', 'NEW LINK asks first, then the old link answers 404 and the new one works; the old pages stop counting', asked && J(codes) === J([404, 200]) && viewers === 0, J({ asked, codes, viewers, base: s.base }));
} catch (e) { rec('R6', 'NEW LINK', false, String(e && e.message || e)); }
try { br && br.stop(); } catch { }

// R7 off (from the Subtitle Output dialog): the link's server stops; the Lyrics Output dialog shows it off
try {
  const live = (await bc()).base;
  await ev(`vpOpenSubtitleOutput();1`); await sleep(400);
  await m.clickSel('#subtitleModal [data-bc-on]');
  const s = await until(async () => { const x = await bc(); return x.state === 'off' ? x : null; });
  let refused = false; try { await fetch(live + '/overlay'); } catch { refused = true; }
  await closeDialogs(); await ev(`openOverlaySetup();1`); await sleep(300);
  const box = await ev(`J=JSON.stringify,J([overlayModal.querySelector('[data-bc-on]').checked,overlayModal.querySelector('.vp-bc-body').hidden])`);
  await closeDialogs();
  rec('R7', 'Off (from Subtitle Output): the link stops answering, and Lyrics Output shows it off', !!s && refused && box === J([false, true]), J({ state: s && s.state, refused, box }));
} catch (e) { rec('R7', 'Broadcast Link off', false, String(e && e.message || e)); }

// R8 OWN DOMAIN… (shown while the link is on): the form checks the hostname and the token; a saved token is kept (not
// shown), FORGET removes it
try {
  await ev(`vpBroadcast.set(true)`); await until(async () => (await bc()).state === 'live');
  const tok = Buffer.from(J({ a: 'test-account', t: 'test-tunnel', s: 'test-secret' })).toString('base64');
  await ev(`openOverlaySetup();1`); await sleep(300);
  await m.clickSel('#overlayModal [data-bc-ownbtn]'); await sleep(300);
  const fill = (h, t, use) => ev(`(()=>{let o=overlayModal.querySelector('.vp-bc-own');o.querySelector('[data-bc-host]').value=${J(h)};o.querySelector('[data-bc-token]').value=${J(t)};o.querySelector('[data-bc-use]').checked=${use};return 1})()`);
  const err = () => ev(`(()=>{let e=overlayModal.querySelector('.vp-bc-err');return e.hidden?'':e.textContent})()`);
  await fill('not a host', '', true); await m.clickSel('#overlayModal [data-bc-save]'); await sleep(400); const e1 = await err();
  await fill('live.example.org', 'nonsense', true); await m.clickSel('#overlayModal [data-bc-save]'); await sleep(400); const e2 = await err();
  await fill('live.example.org', tok, false); await m.clickSel('#overlayModal [data-bc-save]'); await sleep(400); const e3 = await err();
  const saved = (await bc()).own, tokenField = await ev(`overlayModal.querySelector('[data-bc-token]').value`);
  const file = fs.readFileSync(path.join(DIR, '.profile', 'broadcast.json'), 'utf8');
  // (the "saved" message may still cover the button: the click goes to the button itself)
  await ev(`overlayModal.querySelector('[data-bc-forget]').click();1`); await sleep(300); await m.clickSel('.vp-confirm [data-ok]'); await sleep(500);
  const gone = (await bc()).own;
  await ev(`overlayModal.querySelector('[data-bc-ownbtn]').click();1`); await closeDialogs(); await ev(`vpBroadcast.set(false)`);
  rec('R8', 'OWN DOMAIN…: a wrong hostname or token is refused with a message; a saved token is kept encrypted, never shown; FORGET removes it',
    /hostname/i.test(e1) && /token/i.test(e2) && e3 === '' && J(saved) === J({ use: false, host: 'live.example.org', token: true }) && tokenField === '' && !file.includes(tok) && !file.includes('test-secret') && J(gone) === J({ use: false, host: '', token: false }),
    J({ e1, e2, e3, saved, gone, encrypted: !file.includes(tok) }));
} catch (e) { rec('R8', 'OWN DOMAIN form', false, String(e && e.message || e)); }

// R9 Wireless Control's dialog: under its three links, the Broadcast Link option (shown while Wireless Control is on)
// turns the link on and gives each control link its address over the internet
let ctlKeys = null, cbase = '';
try {
  await ev(`vpOpenControl();1`); await sleep(500);
  const hiddenOff = await ev(`(()=>{let b=vpControlModal.querySelector('.vp-bc');return !b||!b.offsetParent})()`);
  await m.clickSel('#vpcOn');
  await until(async () => (await ev(`!!(vpcStatus&&vpcStatus.running)`)));
  await sleep(300);
  await m.clickSel('#vpControlModal [data-bc-on]');
  const s = await until(async () => { const x = await bc(); return x && x.state === 'live' && x.base ? x : null; });
  await sleep(400);
  cbase = s && s.base || '';
  ctlKeys = JSON.parse(await ev(`JSON.stringify(vpcStatus.keys)`));
  const shown = JSON.parse(await ev(`JSON.stringify([...vpControlModal.querySelectorAll('.vp-bc-links input')].map(i=>i.value))`));
  const place = await ev(`(()=>{let b=vpControlModal.querySelector('.vp-bc'),n=vpControlModal.querySelector('.vpc-note');return !!b&&!!b.offsetParent&&n.nextElementSibling===b})()`);
  rec('R9', 'Wireless Control: the Broadcast Link option sits under its links (only while it is on) and gives Full / Lyric / VJ Loop / Scrolling Control each an address over the internet',
    hiddenOff && place && J(shown) === J(['full', 'lyrics', 'vj', 'scroll'].map(r => cbase + '/control/' + ctlKeys[r])),
    J({ hiddenOff, place, shown, keys: ctlKeys }));
} catch (e) { rec('R9', 'Wireless Control dialog', false, String(e && e.message || e)); }

// R10 the phone page over the link (headless Edge): it connects, shows the song and the live line, gets preview pictures,
// and a tap on a line changes the lyric here; the dialog shows the device as connected over the internet
let br2 = null, phone = null;
try {
  await closeDialogs(); await sleep(500); // the stage must be uncovered for the preview picture
  br2 = await startBrowser({ cdpPort: 9350, profile: path.join(DIR, 'results', '.r-phone'), width: 420, height: 860 });
  phone = await br2.openWindow(cbase + '/control/' + ctlKeys.full);
  await sleep(1500);
  await phone.ev(`document.querySelector('#name').value='R Phone';document.querySelector('#go').click();1`);
  const want = JSON.parse(await ev(`JSON.stringify({title:song().name,line:song().lines[S.live],live:S.live})`));
  const PH = `JSON.stringify({via:document.body.dataset.via,app:!document.querySelector('#app').hidden,title:document.querySelector('#title').textContent,live:document.querySelector('#lines button.live')?.textContent||'',liveI:document.querySelector('#lines button.live')?.dataset.i,pv:(document.querySelector('#pv').getAttribute('src')||'').slice(0,5),pvw:document.querySelector('#pv').naturalWidth,dot:document.querySelector('#dot').className,join:document.querySelector('#join').hidden?'':document.querySelector('#joinText').textContent})`;
  const got = await until(async () => { const g = JSON.parse(await phone.ev(PH)); return g.app && g.title === want.title && g.pv === 'blob:' && g.pvw > 0 ? g : null; }, 8000) || JSON.parse(await phone.ev(PH));
  const dev = JSON.parse(await ev(`JSON.stringify(vpcStatus.devices.full)`));
  // a line with other text than the live one
  const to = await ev(`(()=>{let L=song().lines;return L.findIndex((l,i)=>i!==S.live&&l&&l!==L[S.live])})()`);
  const t0 = Date.now();
  await phone.ev(`document.querySelector('#lines button[data-i="${to}"]').click();1`);
  const moved = await until(async () => Number(await ev(`S.live`)) === to, 5000);
  const back = await until(async () => JSON.parse(await phone.ev(PH)).liveI === String(to), 5000);
  const ms = Date.now() - t0;
  await ev(`vpOpenControl();1`); await sleep(400);
  const who = await ev(`vpControlModal.querySelector('.vpc-role[data-role="full"] .vpc-who').textContent`);
  const state = await ev(`vpControlModal.querySelector('.vp-bc-state').textContent`);
  rec('R10', 'The phone page over the link connects (no event stream), shows the song and the live line, gets preview pictures; a tap on a line changes the lyric here and comes back to the phone',
    got.via === 'link' && got.app && got.title === want.title && got.live === want.line && got.pv === 'blob:' && got.pvw > 0 &&
    dev && dev.online && dev.link && dev.name === 'R Phone' && moved && back && /over the internet/.test(who) && /1 connected over the internet/.test(state),
    J({ want, got, dev, to, moved: !!moved, back: !!back, ms, who, state }));
} catch (e) { rec('R10', 'The phone page over the link', false, String(e && e.message || e)); }

// R11 DISCONNECT reaches the phone over the link; with Wireless Control off, a wrong key, or a command it may not
// send, the link refuses; its WebRTC offer is not answered over the link (it would hand out this computer's addresses)
try {
  await m.clickSel('#vpControlModal [data-release="full"]');
  const told = await until(async () => { const j = JSON.parse(await phone.ev(`JSON.stringify({join:document.querySelector('#join').hidden?'':document.querySelector('#joinText').textContent})`)).join; return j || null; }, 6000);
  const dev = JSON.parse(await ev(`JSON.stringify(vpcStatus.devices.full)`));
  const post = (u, body) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J(body) }).then(r => r.status, () => 'x');
  const codes = {
    wrongKey: (await fetch(cbase + '/control/aaaaaaaaaa').catch(() => ({ status: 'x' }))).status,
    rtc: await post(cbase + '/control/' + ctlKeys.lyrics + '/rtc', { device: 'rtest-device-1', sdp: 'v=0\r\n' }),
    postOther: await post(cbase + '/overlay', {}),
    lyricLinkVj: 0
  };
  // a Lyric Control device over the link: it may change the lyric but not the VJ loop
  const hello = await fetch(cbase + '/control/' + ctlKeys.lyrics + '/hello', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J({ device: 'rtest-device-2', name: 'R Tablet' }) }).then(r => r.json());
  codes.lyricLinkVj = await post(cbase + '/control/' + ctlKeys.lyrics + '/cmd', { device: 'rtest-device-2', action: 'vjnext' });
  await m.clickSel('#vpcOn');
  await until(async () => !(await ev(`!!(vpcStatus&&vpcStatus.on)`)));
  const offPage = await fetch(cbase + '/control/' + ctlKeys.full).then(async r => [r.status, /turned off|is off/i.test(await r.text())]);
  await closeDialogs();
  rec('R11', 'DISCONNECT reaches the phone over the link; a wrong key, a VJ command on Lyric Control, a WebRTC offer or a POST to an output are refused; with Wireless Control off its links answer 404',
    /disconnected/i.test(told || '') && !dev && codes.wrongKey === 404 && codes.rtc === 404 && codes.postOther === 405 && hello.ok === true && codes.lyricLinkVj === 403 && J(offPage) === J([404, true]),
    J({ told, dev, codes, hello: hello.ok, offPage }));
} catch (e) { rec('R11', 'Wireless Control over the link: refusals', false, String(e && e.message || e)); }
try { br2 && br2.stop(); } catch { }
await ev(`vpBroadcast.set(false)`);

// R12 the link's checks, with a stand-in tunnel program and stand-in answers (the shell's own code, outside the app)
try { const u = await unit(), bad = u.filter(x => !x[1]);
  rec('R12', '2.0.15: the link is live only once its address opens; one that never opens is replaced; a missed check or no internet changes nothing; an own domain that does not reach vPresenter says which port to use', u.length >= 5 && !bad.length, J(bad.length ? bad : u.map(x => x[0])));
} catch (e) { rec('R12', 'The link says it is live only once its address opens', false, String(e && e.message || e)); }

saveResults('resR.json');
process.exit(0);

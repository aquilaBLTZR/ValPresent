// vPresenter Pro 1.8: what is Pro's own about the scrolling lyrics: their panel, Input mode, Space, undo, projects, a screen, the link.
// Against a running TEST copy (--vp-broadcast-test, --vp-test-screens): BT_SAFE=1 PORT=<DevTools port> node tools/break-test/pro-scroll.mjs [folder for pictures]
// The mode itself: scroll.mjs and scroll-control.mjs. Real songs from the bundled library.
import { PORT, connect, isMain, sleep, targets } from './bt.mjs';
const PICS = process.argv[2] || '', m = await connect(isMain, PORT), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(${s}))()`));
setTimeout(() => { console.log('FAILED: no answer in 90 s'); process.exit(2); }, 90000).unref();
let bad = 0, d; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'pass' : 'FAIL', n, v ? '' : JSON.stringify(x ?? '')); };
const until = async s => { for (let i = 0; i < 60; i++) { if (await ev(s)) return true; await sleep(100); } return false; };
const box = s => J(`(()=>{let r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return[r.x,r.y,r.width,r.height].map(Math.round)})()`), sc = () => J(`(()=>{let s=vpScroller.state();return{on:s.on,multi:s.multi,sync:s.sync,mk:s.mk,play:s.play,lyric:s.lyric,live:S.live,sp:s.sp}})()`);
const click = async p => { for (const type of ['mousePressed', 'mouseReleased']) await m.call('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await sleep(150); };
await until(`!!window.vpProject`); await ev(`vpProject.ready`);
await ev(`(()=>{vpPlaylistManager.close();document.querySelectorAll('.modalbg.open').forEach(x=>x.classList.remove('open'));vpInp.mode(false);vpScroller.set(false);Object.assign(S.scroller,{sync:false,multi:false,mk:.5,sp:1});vpDock.reset();vpProject.setAuto(true);const L=t=>libraryEntries.find(e=>e.title===t);S.songs=['LAHAT NG BAGAY','AMA'].map(t=>({name:t,lines:standardSongLines(t,L(t).lines.join('\\n')),settings:defaultSongSettings()}));S.song=0;S.live=0;restoreSongSettings(0);render();showLyrics();return 1})()`); await sleep(400);

// the panel
const mon = [await box('#outputScreen'), await box('#proPv')], lyr = await box('.panel.songlines');
await m.clickSel('#scrollModeButton'); await sleep(400);
let p = await box('#vpScroller'), l2 = await box('.panel.songlines');
ok('opens above the lyrics; both monitors keep their size', p[0] === lyr[0] && p[2] === lyr[2] && p[3] > 100 && l2[1] > p[1] + p[3] && JSON.stringify([await box('#outputScreen'), await box('#proPv')]) === JSON.stringify(mon), [p, lyr, l2]);
await ev(`vpDock.move('scroll','layers','left');1`); await sleep(200); p = await box('#vpScroller'); await ev(`vpDock.close('scroll');1`); await sleep(200);
ok('hiding its panel turns the mode off', !(await sc()).on && !(await ev(`document.querySelector('#vpScroller').offsetWidth`))); await ev(`vpDock.show('scroll');1`); await sleep(300);
ok('showing it turns it on, in the place it had', (await sc()).on && JSON.stringify(await box('#vpScroller')) === JSON.stringify(p), [p, await box('#vpScroller')]);
await ev(`vpDock.reset();vpInp.mode(true);1`); await sleep(500); d = await box('#vpScroller'); ok('Input mode has it too', d[3] > 100 && (await box('#vpInputsPanel'))[3] > 50, d);
if (PICS) await m.shot(PICS + '/pro-input.png');

// Space: the scroll's only while it is clicked, else Preview to Output
await ev(`window.__takes=0;window.__run=VPK_BY['pro.take'].run;VPK_BY['pro.take'].run=()=>{__takes++};1`);
let c = await box('#vpsView'); await click([c[0] + c[2] / 2, c[1] + c[3] / 4]); await m.key(' '); await sleep(150); ok('clicked: Space plays, nothing goes to Output', (await sc()).play && await ev(`__takes`) === 0);
for (const q of ['.inp-t .inp-h', '#proPv .pro-scr', '#outputScreen', '.vpl-cell']) { c = await box('#vpsView'); await click([c[0] + c[2] / 2, c[1] + c[3] / 4]); let was = await ev(`__takes`); c = await box(q); await click([c[0] + c[2] / 2, c[1] + c[3] / 2]); await m.key(' '); await sleep(150); ok('after a click on ' + q + ': Space sends Preview to Output', await ev(`__takes`) === was + 1 && (await sc()).play); }
await ev(`VPK_BY['pro.take'].run=__run;vpScroller.play(false);vpScroller.reset();1`);

// undo: the text, SYNC and the reading line; not on, speed or play
await sleep(700); await ev(`vpHistory.sync(true)`); await ev(`vpScroller.go(4);vpScroller.play(true);1`); await sleep(900); ok('playing and its speed are no steps', !(await ev(`vpHistory.can()`)), await J(`vpHistory.state()`)); await ev(`vpScroller.set(false);vpScroller.set(true);1`); await sleep(900); ok('nor is opening and closing', !(await ev(`vpHistory.can()`)), await J(`vpHistory.state()`));
await ev(`vpScroller.play(true);vpScroller.text(true);1`); await sleep(900); await ev(`vpScroller.sync(true);1`); await sleep(900); c = await box('.vps-mk'); await m.drag?.([c[0] + 40, c[1] + 7], [c[0] + 40, c[1] + 67]);
if (!m.drag) { const e = (type, y) => m.call('Input.dispatchMouseEvent', { type, x: c[0] + 40, y, button: 'left', buttons: 1, clickCount: 1 }); await e('mousePressed', c[1] + 7); for (let i = 1; i < 7; i++) await e('mouseMoved', c[1] + 7 + i * 10); await e('mouseReleased', c[1] + 67); } await sleep(1600);
let a = await sc(); ok('three steps: multilanguage, SYNC, the reading line', a.multi && a.sync && a.mk > .55 && (await J(`vpHistory.state().past.filter(x=>x==='scroll').length`)) === 3, [a, await J(`vpHistory.state()`)]);
await ev(`vpHistory.undo();1`); await sleep(200); let b = await sc(); ok('undo: the reading line, and it plays on', b.mk === .5 && b.sync && b.play, b); await ev(`vpHistory.undo();1`); await sleep(200); b = await sc(); ok('undo: SYNC off', !b.sync && b.multi && b.play, b); await ev(`vpHistory.undo();1`); await sleep(200); b = await sc(); ok('undo: regular', !b.multi && b.play, b); for (let i = 0; i < 3; i++) await ev(`vpHistory.redo();1`); await sleep(200); b = await sc(); ok('redo: all three', b.multi && b.sync && b.mk === a.mk && b.play, b);
await ev(`vpScroller.play(false);1`);

// each project has its own
await ev(`vpProject.save()`); await sleep(500); ok('saved: no changes left', !(await ev(`vpProject.dirty()`))); await ev(`vpScroller.go(7);vpScroller.set(false);vpScroller.set(true);1`); ok('opening it and its speed are no change of the project', !(await ev(`vpProject.dirty()`)));
const A = await ev(`S.playlistId`); await ev(`vpLibrary.add()`); await until(`S.playlistId!==${JSON.stringify(A)}`); await sleep(400); b = await sc(); const B = await ev(`S.playlistId`); ok('a new project starts without it', !b.on && !b.multi && !b.sync && b.mk === .5 && !(await ev(`document.querySelector('#vpScroller').offsetWidth`)), b);
await ev(`vpLibrary.switchTo(${JSON.stringify(A)})`); await sleep(700); b = await sc(); ok('back in the first: as it was, standing, its song in it', b.on && b.multi && b.sync && b.mk === a.mk && !b.play && await ev(`vpScroller.state().doc.multi&&document.querySelector('#vpsView p').textContent.includes('LAHAT NG BAGAY')`), b);
await ev(`(async()=>{let r=await vlibGet(${JSON.stringify(B)});r.x={...r.x,scroll:true};await vlibPut(r);await vpLibrary.switchTo(r.id)})()`); await sleep(500); b = await sc(); ok('a project saved with the old three lines on: starts closed, and opens clean', !b.on && !(await ev(`vpProject.dirty()`)), b);
await ev(`vpLibrary.switchTo(${JSON.stringify(A)})`); await sleep(500); await ev(`Object.assign(S.scroller,{sync:false,mk:.5,sp:1});vpScroller.back({multi:false,sync:false,mk:.5});vpInp.mode(false);1`);

// another project opens while it plays in SYNC: the old text never chooses a lyric of the new songs
await ev(`vlibDuplicate(${JSON.stringify(A)})`); const D = await ev(`S.playlists.find(p=>![${JSON.stringify(A)},${JSON.stringify(B)}].includes(p.id)&&!p.auto&&p.c>Date.now()-9000)?.id`); await ev(`vpScroller.sync(true);vpPickLyric(9);1`); await sleep(500); await ev(`vpScroller.play(true);window.__shown=[];window.__sl=window.showLyric;window.showLyric=function(i){__shown.push([S.playlistId,i]);return __sl.apply(this,arguments)};1`);
await ev(`vpLibrary.switchTo(${JSON.stringify(D)})`); await sleep(900); d = await J(`[S.playlistId,S.live,vpScroller.state().play,__shown.filter(x=>x[0]===S.playlistId)]`); ok('another project while it plays in SYNC: it stops, the new song stays at its first lyric', d[0] === D && d[1] === 0 && !d[2] && !d[3].length, d);
await ev(`window.showLyric=__sl;vpLibrary.switchTo(${JSON.stringify(A)})`); await sleep(500); await ev(`vpScroller.sync(false);1`);

// SYNC goes to Output, as a click on the lyric does
await ev(`vpScroller.sync(true);1`); await sleep(300); await ev(`vpScroller.section(1);1`); await sleep(900); b = await sc(); ok('SYNC: the lyric at the line is on Output', b.live === b.lyric && b.live > 0 && await ev(`document.querySelector('#outputText').textContent.replace(/\\s+/g,' ').trim()===song().lines[S.live].replace(/\\s+/g,' ').trim()`), [b, await ev(`document.querySelector('#outputText').textContent`)]); await ev(`vpScroller.sync(false);1`);

// outputs from the panel's menu, on a screen, over the link
const isSc = u => /scroll\.html/.test(u), closeAll = async () => { for (const t of await targets(PORT)) if (isSc(t.url)) await fetch(`http://127.0.0.1:${PORT}/json/close/${t.id}`); };
await m.clickSel('#vpsBar [data-out]'); await sleep(200); d = await J(`[...document.querySelectorAll('#vpMenu button')].map(b=>b.firstChild.textContent)`); ok('its menu: window, web address, the screens', d[0] === 'Open as a Window' && d[1] === 'Web Address…' && d.length > 4, d); if (PICS) await m.shot(PICS + '/pro-menu.png');
await ev(`document.querySelector('#vpMenu button').click();1`); await sleep(1200); ok('Open as a Window opens it', (await targets(PORT)).some(t => isSc(t.url))); await closeAll(); await sleep(400);
const scr = await J(`(await vpDesktop.screens.status()).displays.filter(x=>!x.controls).at(-1)`); await ev(`vpScreenSend('scroll',${scr.id})`); await sleep(1500);
const o = await connect(isSc, PORT); d = await o.ev(`[innerWidth,innerHeight,document.documentElement.className,V.doc&&V.doc.ps.length]`); ok('on a screen: fills it, no pointer, the song in it', d[2] === 'quiet' && d[3] > 5 && await ev(`vpScreenOn('scroll')`), [d, scr]); ok('... and is no Project Output', !(await ev(`outputConnected`))); o.close(); await ev(`vpScreenOff('scroll')`); await sleep(600); ok('off again', !(await targets(PORT)).some(t => isSc(t.url)) && !(await ev(`vpScreenOn('scroll')`)));
await ev(`vpDesktop.broadcast.set(true)`); await until(`overlayStatus?.broadcast?.links?.scroll`); d = await J(`overlayStatus.broadcast.links.scroll`); const page = await (await fetch(d)).text(), poll = await (await fetch(d.replace(/\/scroll$/, '') + '/poll?ch=scroll&kind=scroll&id=proscrolltest&since=0')).text();
ok('over the link: the page and its text', page.includes('vpScrollView') && /vp-scroll-doc/.test(poll) && /LAHAT NG BAGAY|Ang araw/.test(poll) && !/"type":"sync"/.test(poll), [d, poll.slice(0, 200)]); await ev(`vpDesktop.broadcast.set(false)`);
await ev(`vpScroller.set(false);vpLibrary.switchTo(${JSON.stringify(A)})`);
d = m.logs.filter(l => /EXC|^error|Undo:|Scrolling mode/i.test(l)); ok('no errors', !d.length, d.slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);

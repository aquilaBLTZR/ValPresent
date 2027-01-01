// 3.0 Scrolling mode, against a running test copy: PORT=<DevTools port> OVERLAY_PORT=<its overlay port> node tools/break-test/scroll.mjs [folder for pictures]
// (BT_SAFE=1: the copy has its own profile; the songs in it are replaced.) Real songs from the bundled library.
import fs from 'fs';
import { DIR, PORT, connect, isMain, sleep, targets } from './bt.mjs';
const OV = process.env.OVERLAY_PORT || 7391, PICS = process.argv[2] || '';
const t = setTimeout(() => { console.log('FAILED: no answer in 100 s'); process.exit(2); }, 100000); t.unref();
let bad = 0; const ok = (name, v, info = '') => { if (!v) bad++; console.log((v ? 'pass ' : 'FAIL ') + name + (info === '' ? '' : '  · ' + (typeof info === 'string' ? info : JSON.stringify(info)))); };
const m = await connect(isMain, PORT), st = () => m.ev(`(()=>{let s=vpScroller.state();return{...s,doc:s.doc&&{multi:s.doc.multi,n:s.doc.ps.length,an:s.doc.an},live:pendingLyric!==null?pendingLyric:S.live}})()`);
const pic = async (n, sel) => { if (!PICS) return; const r = await m.ev(`(()=>{let r=document.querySelector(${JSON.stringify(sel || 'body')}).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()`), s = await m.call('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: sel ? 1.6 : 1 } }); fs.writeFileSync(PICS + '/' + n + '.png', Buffer.from(s.result.data, 'base64')); };
const text = () => m.ev(`(()=>{let v=document.querySelector('#vpsView'),r=v.getBoundingClientRect(),y=r.top+r.height*S.scroller.mk+2,p=[...v.querySelectorAll('p')].find(p=>{let b=p.getBoundingClientRect();return b.top<=y&&y<b.bottom});return p?[...p.children].map(x=>x.textContent):null})()`);
await m.ev(fs.readFileSync(DIR + '/setup.js', 'utf8'));
await m.ev(`if(window.vpPlaylistManager?.isOpen())vpPlaylistManager.close();1`);
await m.ev(`(()=>{const L=t=>libraryEntries.find(e=>e.title===t);vpScroller.set(false);S.scroller.sync=S.scroller.multi=false;S.scroller.sp=1;S.scroller.mk=.5;S.songs=['LAHAT NG BAGAY','AMA','A SONG IN OUR HEARTS'].filter(L).map(t=>({name:t,lines:standardSongLines(t,L(t).lines.join('\\n')),settings:defaultSongSettings()}));S.song=0;S.live=0;restoreSongSettings(0);render();save();showLyrics();return 1})()`);

// DHN Prompter's numbers: prompter-window.css and prompter-view.js there. [font size as a part of the width, line height, above the first row, between two groups, font]
const look = () => m.ev(`(()=>{let v=document.querySelector('#vpsView'),d=v.querySelector('.vpsv-doc'),c=getComputedStyle(d),z=parseFloat(c.fontSize),p=[...d.children],t=p.map(x=>x.getBoundingClientRect()),g=t.slice(1).map((x,i)=>+((x.top-t[i].bottom)/z).toFixed(2));return{size:+(v.getBoundingClientRect().width/z).toFixed(2),line:+(parseFloat(c.lineHeight)/z).toFixed(2),top:+((t[0].top-d.getBoundingClientRect().top)/z).toFixed(2),gaps:[...new Set(g)].sort(),n:g.filter(Boolean).length,font:c.fontFamily,own:[...document.fonts].filter(f=>/DHN/.test(f.family)&&f.status==='loaded').length}})()`);

// 1. the button, the viewport, the keys
await m.clickSel('#scrollModeButton'); await sleep(600);
let s = await st(); ok('button opens the viewport', s.on && await m.ev(`document.querySelector('#vpsView').clientWidth>150`));
for (let i = 0; i < 40 && !/DHN/.test((await look()).font); i++) await sleep(300); let lk = await look();
ok("DHN Prompter's font is there (from its site the first time)", /DHN/.test(lk.font) && lk.own === 2, lk.font);
ok('regular: its size, line height and empty lines between the verses', lk.size === 13.35 && lk.line === 1.12 && lk.top === 1 && lk.gaps.join() === '0,1.12' && lk.n === await m.ev(`libraryEntries.find(e=>e.title==='LAHAT NG BAGAY').lines.filter((l,i,a)=>l.trim()&&i&&!a[i-1].trim()).length+1`), lk); // and after the title
{ const g = u => fetch(`http://127.0.0.1:${OV}${u}`).then(async r => [r.status, (await r.arrayBuffer()).byteLength]), f = await g('/scroll/font/bold.ttf'), x = await g('/scroll/font/other.ttf'); ok('the web page gets the font, and nothing else', f[0] === 200 && f[1] > 300000 && x[0] === 404, [f, x]); }
ok('both screens are 16:9', await m.ev(`['#vpsView','#outputScreen'].every(q=>{let e=document.querySelector(q);return Math.abs(e.offsetWidth/e.offsetHeight-16/9)<.03})`));
await m.ev(`document.activeElement.blur();1`); await m.key(' '); await sleep(200); ok('keys do nothing before a click on it', !(await st()).play);
await m.clickSel('#vpsView'); await m.key(' '); await sleep(100); let a = await st(); await sleep(1000); let b = await st();
ok('space plays', a.play && b.play); await m.key('5'); await sleep(60); a = await st(); const t0 = Date.now(); await sleep(1500); b = await st(); let v = (b.y - a.y) / ((Date.now() - t0) / 1000);
ok('speed 5 = 2.5 px a frame at 60 (150 a second)', Math.abs(v - 150) < 9, v.toFixed(1)); for (const [k, w] of [['4', 84], ['9', 900]]) { await m.key(k); await sleep(60); const [p, q] = JSON.parse(await m.ev(`(async()=>{const f=()=>[performance.now(),vpScroller.state().y,vpScroller.view.y],a=f();await new Promise(r=>setTimeout(r,350));const b=f();return JSON.stringify([(b[1]-a[1])/(b[0]-a[0])*1000,Math.abs(b[1]-b[2])])})()`)); ok('speed ' + k + ' = ' + w + ' a second, and the picture is there', Math.abs(p - w) < 6 && q < 1.5, [p.toFixed(0), q.toFixed(2)]); } await m.key('0'); a = await st(); await sleep(300); b = await st(); ok('0 pauses', !b.play && a.y === b.y);
await m.key('ArrowDown'); ok('down 50', Math.abs((await st()).y - b.y - 50) < .5); await m.key('ArrowDown', 2); ok('ctrl+down 1000', Math.abs((await st()).y - b.y - 1050) < .5); await m.key('ArrowUp', 1); let sec = await st(); ok('alt+up: a paragraph', sec.doc.an.some(x => x.i === sec.lyric)); 
await m.key('3', 1); await m.key(' '); await sleep(500); a = await st(); await sleep(400); ok('alt+3 goes backwards', (await st()).y < a.y - 5); await m.key('0', 1); s = await st(); ok('alt+0: to the top', !s.play && s.dir === 1 && s.y < 560); ok('without sync the lyric stayed', s.live === 0, s.live);
await pic('regular', '.stage');

// 2. multilanguage
ok('multilanguage is there', await m.ev(`!document.querySelector('[data-text="1"]').disabled`)); await m.clickSel('[data-text="1"]'); await sleep(500); s = await st();
ok('multilanguage text', s.doc.multi); lk = await look();
ok('multilanguage: its size, line height and empty line between the lyrics', lk.size === 20.35 && lk.line === 1 && lk.top === 1 && lk.gaps.join() === '1', lk);
let col = await m.ev(`['o','e','p','s'].map(k=>{let c=getComputedStyle(document.querySelector('#vpsView .'+k));return[c.color,c.fontWeight,c.fontStyle].join(' ')})`); ok('its four colours', col.join('|') === 'rgb(0, 0, 0) 600 normal|rgb(153, 0, 255) 600 normal|rgb(0, 0, 255) 600 normal|rgb(0, 0, 0) 400 italic', col); let song = await m.ev(`song().lines`); ok('every lyric has its place', s.doc.an.length === song.length - 1 && /^TO GOD BE THE GLORY/i.test(song.at(-1)), s.doc.an.length + ' of ' + song.length);
await pic('multi', '.stage');

// 3. sync
await m.clickSel('#lyriclist .lyric[data-line="4"], #lyriclist .lyric:nth-child(5)'); await sleep(700); s = await st(); ok('no sync: a lyric moves nothing', s.y < 560 && s.live === 4, [Math.round(s.y), s.live]);
await m.clickSel('[data-vps="scroll.sync"]'); await sleep(900); s = await st(); ok('sync on: goes to the live lyric, which stays', s.sync && s.live === 4 && s.lyric === 4, [s.live, s.lyric]);
let row = await text(); ok('that lyric is at the reading line', row && row[0].toLowerCase().slice(0, 12) === song[4].toLowerCase().slice(0, 12), row);
await m.clickSel('#lyriclist .lyric:nth-child(10)'); await sleep(900); s = await st(); ok('a chosen lyric scrolls to its place', s.live === 9 && s.lyric === 9, [s.live, s.lyric]);
await pic('sync', 'body');
await m.clickSel('[data-text="0"]'); await sleep(300); ok('regular again: at the same lyric', (await st()).lyric === 9); await m.key('9'); await m.key(' '); let seen = []; for (let i = 0; i < 32; i++) { await sleep(100); let q = await st(); if (seen.at(-1) !== q.live) seen.push(q.live); } await m.key('0'); await m.clickSel('[data-text="1"]'); await sleep(300); s = await st();
ok('while it plays the lyrics follow, one by one', seen.length > 2 && seen.every((x, i) => !i || x === seen[i - 1] + 1), seen); ok('live = the one at the line', s.live === s.lyric, [s.live, s.lyric]);
await m.ev(`document.querySelector('#lyriclist .lyric').focus();1`); await m.key('ArrowDown'); await sleep(900); let n = await st(); ok('lyrics clicked: the arrow is the lyrics\' again', n.live === s.live + 1 && n.lyric === n.live, [s.live, n.live, n.lyric]);

// the closing line is a lyric only: not in the scroll, and choosing it leaves the scroll where it is, also while SYNC is on
{ const last = song.length - 1; for (const multi of [true, false]) { await m.ev(`vpScroller.text(${multi});vpScroller.sync(true);showLyric(${last - 1});1`); await sleep(500); const p = await st(); await m.ev(`showLyric(${last});1`); await sleep(500); const q = await st(); await m.ev(`vpScroller.go(1);vpScroller.play(true);1`); await sleep(500); const r = await st(); await m.ev(`vpScroller.play(false);1`);
  ok((multi ? 'multilanguage' : 'regular') + ': TO GOD BE THE GLORY is not in the scroll, and stays live', !/glory!?"/i.test(await m.ev(`JSON.stringify(vpScroller.state().doc.ps.at(-1))`)) && p.live === last - 1 && q.y === p.y && q.live === last && r.live === last, [p.live, q.live, r.live, q.y - p.y]); } await m.ev(`vpScroller.text(true);showLyric(3);1`); await sleep(500); }
ok('credits: both names with their logos and links', (await m.ev(`[...document.querySelectorAll('.vps-cr a')].map(a=>[a.href,a.textContent,a.querySelector('img').naturalWidth,a.getBoundingClientRect().height>10].join())`)).join(' ') === 'https://dhnprompter.web.app/,DHPrompter,128,true https://eclyrics.web.app/,ECLyrics,128,true');
ok('credits: the sentence', (await m.ev(`document.querySelector('.vps-cr').innerText.replace(/\\s+/g,' ').trim()`)) === 'Lyrics outsourced from DHPrompter and ECLyrics');

// 4. outputs: the window, the browser page
const item = async t => { await m.clickSel('#vpScroller [data-out], [data-out]'); await sleep(200); const r = await m.ev(`(()=>{let b=[...document.querySelectorAll('#vpMenu button')],x=b.find(x=>x.textContent.includes(${JSON.stringify(t)}));if(!x)return b.map(x=>x.textContent);x.id='bt-item';return 1})()`); if (r === 1) await m.clickSel('#bt-item'); await sleep(300); return r; };
let it = await item('Web Address'); ok('its menu: Web Address opens that window', it === 1 && await m.ev(`document.querySelector('#vp20WebModal').classList.contains('open')`), it); await m.ev(`document.querySelector('#vp20WebModal').classList.remove('open');1`);
it = await item('Open as a Window'); await sleep(1500); ok('its menu: Open as a Window opens one', it === 1 && (await targets(PORT)).some(t => /scroll\.html/.test(t.url)), it); const isSc = u => /scroll\.html/.test(u); const o = await connect(isSc, PORT); const at = p => p.ev(`(()=>{let m=V.of(V.y);return[V.doc?.k,m.p,+m.f.toFixed(3),V.doc?.ps.length,V.doc?.multi]})()`);
const mine = () => m.ev(`(()=>{let s=vpScroller.state(),a=vpScroller.view.of(s.y);return[s.doc.k,a.p,+a.f.toFixed(3),s.doc.ps.length,s.doc.multi]})()`);
await sleep(500); let x = await at(o), y = await mine(); ok('the output window shows the same place', x[0] === y[0] && x[1] === y[1] && Math.abs(x[2] - y[2]) < .03, [x, y]);
await o.key(' '); await sleep(1200); s = await st(); ok('its own keys work', s.play); const both = async () => { const f = `(()=>{let V_=window.vpScroller?vpScroller.view:V,t=performance.timeOrigin+performance.now(),q=V_.of(V_.y);return JSON.stringify([t,q.p,q.f])})()`, [a, b] = (await Promise.all([m.ev(f), o.ev(f)])).map(JSON.parse); return m.ev(`(()=>{let V_=vpScroller.view,v=vpScroller.state().play?[.5,.7,1,1.4,2.5,4,6.5,10,15][S.scroller.sp-1]*60:0;return Math.abs(V_.yOf(${b[1]},${b[2]})-V_.yOf(${a[1]},${a[2]})-v*(${b[0]}-${a[0]})/1000)})()`); }; let dif = 0; for (let i = 0; i < 8; i++) { dif = Math.max(dif, await both()); await sleep(150); } ok('the window and the panel are at the same place at the same time', dif < 3, dif.toFixed(2)); x = await at(o); y = await mine(); ok('it keeps up while playing', Math.abs(x[1] + x[2] - y[1] - y[2]) < .12, [x, y]); await o.key('0'); if (PICS) await o.shot(PICS + '/window.png');
const F = p => fetch(`http://127.0.0.1:${OV}${p}`); ok('/scroll is served', (await (await F('/scroll')).text()).includes('vpScrollView'));
const got = await new Promise(async r => { const c = new AbortController(), res = await fetch(`http://127.0.0.1:${OV}/output/events?kind=scroll`, { signal: c.signal }); let buf = ''; setTimeout(() => { c.abort(); r(buf); }, 1500); try { for await (const d of res.body) buf += Buffer.from(d).toString(); } catch {} });
ok('a browser page gets the text and the place, and no lyrics messages', /vp-scroll-doc/.test(got) && /vp-scroll-st/.test(got) && !/"type":"sync"/.test(got), got.length + ' characters'); ok('its page is counted', (await m.ev(`vpDesktop.overlay.status()`)).scrollClients === 0);

// 5. another song, and off
await m.ev(`document.querySelectorAll('#songs .song')[1].click();1`); await sleep(500); s = await st(); ok('another song: from its first lyric, standing', !s.play && s.live === 0 && s.lyric === 0, [s.live, s.lyric]); x = await at(o); y = await mine(); ok('the output changed song too', x[0] === y[0]);
// another playlist while it plays in Sync: that song stands at its live lyric, nothing of the old place
const pl = await m.ev(`(async()=>{await vpLibrary.duplicate(S.playlistId);let o=vpLibrary.list().find(p=>!p.open);vpScroller.sync(true);vpScroller.go(9);vpScroller.play(true);await new Promise(r=>setTimeout(r,2500));let w=vpScroller.state();await vpLibrary.switchTo(o.id);return[w.play,w.lyric,S.playlistId===o.id]})()`); await sleep(500); s = await st();
ok('another playlist while it plays: it stands at the live lyric', pl[0] && pl[1] > 0 && pl[2] && !s.play && s.live === 0 && s.lyric === 0, [pl, s.live, s.lyric]);
// 6. every song starts with its title: a multilanguage text with its title rows, and a song loaded without its title with its name
{ const r = JSON.parse(await m.ev(`(()=>{let by=new Map(libraryEntries.map(e=>[e.title,e])),no=[],n=0;for(const e of libraryEntries){if(!/ \\(MULTI-LANGUAGE\\)$/.test(e.title))continue;let b=e.title.replace(/ \\(MULTI-LANGUAGE\\)$/,''),L=by.get(b)?.lines||e.lines.filter((_,i)=>e.g[i]==='o'),q=vpMulti({name:b,lines:standardSongLines(b,L.join('\\n'))});if(!q)continue;n++;if(!q.ps[0].some(r=>r[0]==='o'&&(r[1]===r[1].toUpperCase()||r[1]===b))||q.an[0]?.p!==0)no.push(b)}return JSON.stringify([n,no])})()`)); ok('every multilanguage song starts with its title', r[0] > 400 && !r[1].length, r); }
await m.ev(`(()=>{let s=S.songs[S.song];window.__ln=s.lines;s.lines=s.lines.slice(1);S.live=0;render();showLyrics();vpScroller.text(false);return 1})()`); await sleep(400);
{ const r = await m.ev(`(()=>{let p=[...document.querySelectorAll('#vpsView p')].map(x=>x.textContent);return[p[0],p[1],S.songs[S.song].name,S.songs[S.song].lines[0],vpScroller.state().lyric]})()`); ok('regular: a song without its title starts with its name, and its first lyric is still the first', r[0] === r[2] && r[1] === r[3] && r[4] === 0, r); }
await m.ev(`S.songs[S.song].lines=__ln;render();1`); await sleep(200);
await m.clickSel('#scrollModeButton'); await sleep(400); ok('off: the viewport goes, the output is empty', !(await st()).on && (await o.ev(`V.doc`)) === null); o.close(); for (const p of await targets(PORT)) if (isSc(p.url)) await fetch(`http://127.0.0.1:${PORT}/json/close/${p.id}`);
ok('no errors', !m.logs.filter(l => /EXC|Scrolling mode/.test(l)).length, m.logs.filter(l => /EXC|Scrolling mode/.test(l)).slice(0, 3));
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);

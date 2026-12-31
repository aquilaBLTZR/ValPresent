// New songs from DHPrompter, with a stand-in for its page, against a running test copy that was started with --vp-dhp-url=http://127.0.0.1:7451/
// PORT=<DevTools port> node tools/break-test/dhprompter.mjs
import http from 'node:http';
process.env.BT_SAFE = '1'; const { connect, isMain, targets, sleep } = await import('./bt.mjs');
const PORT = +process.env.PORT || 9361; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'pass' : 'FAIL', n, x === '' ? '' : ' · ' + JSON.stringify(x)); };
setTimeout(() => { console.log('timeout'); process.exit(2); }, 100000).unref();
const m = await connect(isMain, PORT), st = () => m.ev(`vpDesktop.songs.state()`), until = async (f, ms = 25000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(300); } };
const pages = async () => (await targets(PORT)).filter(t => t.url.startsWith('http://127.0.0.1:7451/'));
const row = t => t ? `<div>${t}</div>` : '<div><br></div>', lib = async t => m.ev(`libraryEntries.find(e=>e.title===${JSON.stringify(t)})?.lines`);
await m.ev(`vpDesktop.songs.signOut()`); await sleep(300);

// The songs there: one as vPresenter has it, one with a changed line, one that is new (words of a song in the library), its multilanguage text in DHPrompter's colours, a run-sheet
const same = await lib('AMA'), other = await lib('MAGWAWAGI'), multi = (await m.ev(`libraryEntries.find(e=>e.title==='LAHAT NG BAGAY (MULTI-LANGUAGE)')`)), blocks = multi.lines.join('\n').split('\n\n').slice(1, 7).map(b => b.split('\n').slice(0, 4));
const COLOUR = [t => t, t => `<span style="color: rgb(153,0,255);">${t}</span>`, t => `<span style="color: blue;">${t}</span>`, t => `<i>${t}</i>`];
let songs = [{ id: 'a', title: 'AMA', content: ['AMA', '', ...same].map(row).join('') }, { id: 'b', title: 'MAGWAWAGI', content: ['MAGWAWAGI', '', ...other.slice(0, -1), 'Awit at pasalamat'].map(row).join('') },
  { id: 'c', title: '[PROMPTER] LMI DAY', content: 'x' }], hits = [];
const fresh = { id: 'd', title: 'BAGONG AWIT SA PAGSUBOK', content: ['BAGONG AWIT SA PAGSUBOK', '', ...blocks.map(b => b[0])].map(row).join(''), multi_content: blocks.map(b => b.map((t, i) => COLOUR[i](t)).join('<br>')).join('<br><br>') };
const SONGPAGE = `<title>Songs</title><script>
let currentUser=localStorage.signed?{}:null,changelogUnsubscribe=null;const authReady=Promise.resolve(),firebase={auth:()=>({currentUser})};
(async()=>{const db=await new Promise(r=>{const q=indexedDB.open('prompterDB',3);q.onupgradeneeded=()=>{for(const s of['prompters','users'])q.result.createObjectStore(s,{keyPath:s==='users'?'uid':'id'});q.result.createObjectStore('metadata')};q.onsuccess=()=>r(q.result)});
const list=await(await fetch('/songs')).json(),t=db.transaction('prompters','readwrite');for(const s of list)t.objectStore('prompters').put({...s,modification_date:{seconds:1798700000}});await new Promise(r=>t.oncomplete=r);await new Promise(r=>setTimeout(r,2500));changelogUnsubscribe=()=>{}})()</script>`;
const server = http.createServer((q, r) => { hits.push(q.url); r.setHeader('Content-Type', q.url === '/songs' ? 'application/json' : 'text/html'); r.end(q.url === '/songs' ? JSON.stringify(songs) : q.url.startsWith('/text-prompter') ? SONGPAGE : `<title>DHPrompter</title><button onclick="localStorage.signed=1;location.href='/text-prompter/'">Sign in</button>`); });
await new Promise((r, no) => server.on('error', no).listen(7451, '127.0.0.1', r));

let s = await m.ev(`vpDesktop.songs.check()`); await sleep(500); ok('not signed in: nothing is opened', !s.on && !hits.length && !(await pages()).length, hits);
await m.ev(`vpSongs.open();document.querySelector('#vpmSongs [data-a=in]').click();1`); await until(async () => (await pages()).length); await sleep(1200); s = await st(); ok('SIGN IN shows DHPrompter\'s page', s.signing && !s.on && (await pages()).length === 1, s);
const page = await connect(u => u.startsWith('http://127.0.0.1:7451/'), PORT); ok('that page cannot reach vPresenter', await page.ev(`typeof vpDesktop+typeof require`) === 'undefinedundefined'); page.ev(`document.querySelector('button').click()`).catch(() => {});
s = await until(async () => { const x = await st(); return x.on && !x.busy && x; }); ok('signed in: the songs are read, the window is gone', s && !s.error && !(await pages()).length, s || await st());
ok('one song is newer than the library', s.count === 1, s.count); await sleep(300); ok('the changed line is in the song search', (await lib('MAGWAWAGI')).at(-1) === 'Awit at pasalamat'); ok('no run-sheets', !await lib('[PROMPTER] LMI DAY'));
songs.push(fresh); s = await m.ev(`vpDesktop.songs.check()`); await sleep(400);
ok('a song added there is found here after the next check', s.count === 2 && !s.busy && (await m.ev(`searchLibrary('bagong awit sa pagsubok').map(x=>x.title)`)).join() === 'BAGONG AWIT SA PAGSUBOK,BAGONG AWIT SA PAGSUBOK (MULTI-LANGUAGE)' && await m.ev(`libraryEntries.filter(e=>e.title.startsWith('BAGONG AWIT SA PAGSUBOK')).length`) === 2, s);
ok('its languages have DHPrompter\'s colours', await m.ev(`libraryEntries.find(e=>e.title==='BAGONG AWIT SA PAGSUBOK (MULTI-LANGUAGE)').g`) === blocks.map(b => b.map((t, i) => 'oeps'[i]).join('')).join('-'));
ok('multilanguage scrolling has it', (await m.ev(`(()=>{let e=libraryEntries.find(e=>e.title==='BAGONG AWIT SA PAGSUBOK'),r=vpMulti({name:e.title,lines:e.lines});return r&&r.an.length===e.lines.length&&r.title})()`)) === 'BAGONG AWIT SA PAGSUBOK (MULTI-LANGUAGE)');
await m.ev(`setTimeout(()=>location.reload(),30);1`); await sleep(4500); const m2 = await connect(isMain, PORT); await until(() => m2.ev(`!!window.vpSongs&&vpSongs.state().at>0`)); await sleep(400);
ok('they are still there after a restart of the page', await m2.ev(`libraryEntries.some(e=>e.title==='BAGONG AWIT SA PAGSUBOK')&&libraryEntries.find(e=>e.title==='MAGWAWAGI').lines.at(-1)==='Awit at pasalamat'`));
server.closeAllConnections(); await new Promise(r => server.close(r)); s = await m2.ev(`vpDesktop.songs.check()`); ok('no connection: it says so and keeps the songs', s.on && !s.busy && s.error === 'offline' && s.count === 2 && !(await pages()).length, s);
s = await m2.ev(`vpDesktop.songs.signOut()`); ok('signed out', !s.on && s.count === 2, s);
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);

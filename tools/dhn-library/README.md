# DHN Prompter → VPresenter library

The bundled lyrics library comes from DHN Prompter (https://dhnprompter.web.app/text-prompter/),
used with the DHN Prompter team's permission.

## Refresh the library
1. **Export.** Sign in to DHN Prompter in a browser. When the song list has loaded, run this in the
   page's developer console. It saves `dhn-prompter-export.json` with the song fields only (no account data):
   ```js
   const db=await new Promise((res,rej)=>{const r=indexedDB.open('prompterDB');r.onsuccess=()=>res(r.result);r.onerror=rej});
   const all=await new Promise(res=>{const r=db.transaction('prompters').objectStore('prompters').getAll();r.onsuccess=()=>res(r.result)});
   const F=['id','title','content','black_content','english_content','portuguese_content','spanish_content','multi_content','prompter_style'];
   const ts=v=>v&&v.seconds!=null?new Date(v.seconds*1000).toISOString():null;
   const exp=all.map(s=>{const o={};F.forEach(k=>{if(s[k]!=null)o[k]=s[k]});o.created=ts(s.creation_date);o.modified=ts(s.modification_date);return o});
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(exp)]));a.download='dhn-prompter-export.json';a.click();
   ```
2. **Convert** (from this folder; `<work>` is any empty folder outside the project):
   `node convert.cjs <export.json> <work>/library "../../assets/library/<any existing>.vplyrics"`
   The last argument supplies the default lyric style. It prints a report (songs, translations, skipped).
3. **Install:** `node install.cjs <work> ../..` replaces `assets/library/*.vplyrics`,
   `assets/library-index.js` and the library copy embedded in `index.html` (the one the app's search uses).
4. **Multilanguage:** `node multi.cjs` adds the texts read from the MMTK pictures (`*__mmtk-*.vplyrics`, which stay in
   `assets/library`) and marks the language of every line of the multilanguage texts (`g`), for 3.0's Scrolling mode.
   `node multi.cjs --check` measures those marks against the colours of the pictures.
5. Run the app, search a few songs, then commit.

## Rules
- The rules are in `electron/dhn-songs.cjs`, which the app uses too (new songs from DHPrompter).
- Songs only are kept. Playlists, event run-sheets (`[PROMPTER] …`, `LMI DAY …`, `PAGBATI …`, dated
  programs), empty entries and `[ARCHIVED] …` are left out. Add patterns to `PROGRAM` if new kinds appear.
- Each song gives one main entry, plus one entry per ENGLISH / PORTUGUESE / SPANISH / MULTI-LANGUAGE version
  that differs from the main lyrics. The Black Prompter version is kept inside the main file (`alternateVersions`).
- Title/credit lines at the top and section markers (Instrumental, Chorus, Roman numerals, `***`) are removed
  and listed in each file's `markerAudit`.
- Songs with the same title: the newest keeps the title, older ones get `(OLDER COPY)`.
- Filenames are ASCII-only: `TITLE__<DHN id>[-lang].vplyrics`.

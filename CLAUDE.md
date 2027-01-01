# VPresenter

## vPresenter Pro (branch `vpresenter-pro-1`; everything below about 2.0 still holds unless said here)
- Feature files are in `pro/feat` (committed, unlike 2.0's `.dev/feat`); splice with `node pro/feat/inject.cjs`. Never run 2.0's inject on this branch.
- Its own app: package name `vpresenter-pro` (profile `%APPDATA%\vpresenter-pro`), folder `C:\Users\<name>\vPresenter Pro`, its own update feed
  (`build.publish`: the release `pro-update`, which the workflow fills with the newest installer and `latest.yml`; never 2.0's latest release). `electron/bring-library.cjs` offers to copy 2.0's library once.
- The Layers panel is minimal (the user's wish): icons with tooltips, no hints or titles; the grid corner holds the title and the + buttons, `.vpl-bar`
  (under the grid) the decks and tools. 1.1: bigger (`VPL_SQ` 66 / `VPL_CW` 118). UI Size: `vpmUiSet`, the main window's own zoom.
- 1.1 panels (`dock.js`, `window.vpDock`, `S.dock` {L, I}: a layout for the layers alone and one for Input mode): a tree of tab groups. Panels never move in
  the page, they only get a rectangle (`position: fixed`, set with !important), or the Preview iframe would load again: no transform / contain / container-type on
  their ancestors. The old column rules (`--vpl-stage-x`, splitters, `applyPaneSizes`) still run but no longer decide anything. New look: `proui.css` (`--ui` variables).
- 1.1 layers hold sources too: a cell is a loop id or a source id (`feed-…`, `vplIsFeed`, `vplKnown()`); `vplMig` turns 1.0.4's feed layers (`S.feeds.layers`, kept in the data)
  into layers, once per composition (`mig`). Clip settings (`clip.js`, `window.vpClip`): `S.comp.fx[layer|column].set` (place `tf`, `CS_NUM`, mask, border; checked by
  `vplCsClean`), and `out` = what Output still shows while an edit waits in Preview. Each engine video sits in `.vpl-box` > `.vpl-pic`, painted by `csPaint`. Engines: `VPL` and `VPL.all`.
- 1.1 Input mode (`inputs.js`, `window.vpInp`, `S.inp`, for all songs; messages `vp-inputs`, `vp-tbar`): every output draws the inputs in `#vpInputs`. The layers' own stack moves
  into the input that shows it (`moveBefore`, so nothing restarts); a second place at the same time gets a copy engine until the first goes. One own Layers input, the rest virtual (`of`).
  1.2: the Layers input is "Presentation": layers and lyrics. `#vpPres` (PRES; holds `#vpFxo`, `#vpVis`, `#outputText`) moves with `VPL.root`; in Input mode those
  are not children of `#outputScreen` (insert next to `#outputText`, never into the screen). Other places show clones (`.pc-outputText` …). Views in the main window
  (settings, monitors: `view()`, `e.__mon`) never take the layers. Transitions `INP_TR`, overlays `INP_OVTR`. A clip or source is in the list once (`clean`, `prfKey`).
  Stinger = an input with `sq`; `seq.js` packs pictures into one file and answers through `VPCLoop`.
  `proTake` sends inputs first (`vpInp.take`), then the staged clips. Tests: `tools/break-test/pro-inputs.mjs`, `pro-effects.mjs` (against a running test copy).
- 1.2 projects (`library.js`, `project.js`, `window.vpProject`): each project's record has `x` = {inp, src, frame, scroll} beside its songs; anything new that belongs to a project
  goes in `vlibX` / `vlibXSet` / `vlibXIds` (its media ids, or they are deleted). The saved point is a copy in IndexedDB `VPresenterSaved`; main.cjs asks the page before closing
  (`vp:close-ask` / `-ack` / `-answer`, its own box after 3 s without an answer). Test: `tools/break-test/pro-projects.mjs` (closes the copy at the end; then run it with `after`).
- 1.3 undo (`undo.js`, `window.vpHistory`): one timeline of whole project states, compared after every `save()`; `VPH` / `lyrUndo` are only leftovers. A change that calls `save()` is a step by itself. Keys in `LIVE` (what plays,
  what is open) and `AUTO` never are: add new live state there. New project data needs a part in `snap()` and a way back in `apply()`. Media of steps is kept through `vpLibraryUses`. Test: `pro-undo.mjs`.
- 1.3 titles (`gtz.js`): `gtzRead(blob)`, `gtzWorker()` draws a vMix `.gtzip`; source kind `title` in `feeds.js` (`vpFeeds.title`): on air = TransitionIn, off = TransitionOut. vMix's own title files are never shipped.
- 1.3 inputs: `S.inp.tb` = the transition buttons {t, ms}; `held` / `wait(x)` = an input in both Preview and Output keeps its Output look until the next take; `vpInp.change` (another source), `vpInp.fxOn` (effects dropped on it).
- 1.3 audio (`audio.js`, `window.vpAudio`, `S.audio`, per project): the only AudioContext; feeds go through `vpAudio.feed`; video inputs with `snd` play their file again in time with the picture (`vpInpVid`).
- 2.0.1 mixer: source -> delay -> balance -> fader `c.g` (feeds.js sets a source's) -> meter -> send `c.ms` -> master; balance -> solo `c.so` -> `sob` -> speakers, past mute and send. While a solo is on, `spk` (the master's speakers) is 0
  and `prog` (the recording) goes on. `SOLO` is live only: never saved, never an undo step. Kept per strip: `v` / `vol` in % (100 = 0 dB), `mute`, `nm` (not to the master), `pan`. Test (no sound device): `pro-mixer.mjs [pictures]`.
- 1.3 recording (`recorder.js`, `electron/recorder.cjs`, `S.rec`, this computer's): records hidden output windows (`?output=1&rec=1|2`, `vj=1` = without lyrics; their messages are `vjOnly`). MP4 is written in pieces and gets one index
  when it ends (`indexMp4`). Files: `C:\Users\<name>\vPresenter Pro\Recordings`. Test: `pro-media.mjs <folder>`.
- 1.4 smooth playback. All windows share one renderer main thread and one GPU process; that thread is the limit. `share.js`: `vpLend` = Preview, VJ Loop Output and recording windows show Output's decoded pictures instead of
  playing the clip again (`v.__lend`, `v.__from`; effects too, from `__fxc`); `vpPace` = those windows give way when Output's clips fall under 87% of their rate and come back step by step. Pictures are looked at some ms AFTER the refresh
  (at it, the count is just changing: a third missed). A video behind an effect keeps a 5% corner in the picture (quite outside, Chromium hands its frames over a few times a second). Unseen layers rest (`v.__rest`, `vplWake`).
  `save()` is deferred (250 ms, at most 1 s; `saveNow`, `saveFlush`), loop pictures are stored once (`vpThumbs`, `vpSlim` / `vpFat`, `vlibSlim` / `vlibFat`), undo compares when changes rest (`soon` / `flush`).
  main.cjs: `keepAhead` (priority one step up), `keepSaved` (Chromium holds localStorage back from the disk for minutes). Opening a song must not write the current clips down first (`snap(true)`): S.song is already the new one.
  Test: `node tools/break-test/pro-stress.mjs <folder with h1-h8, k4a-k4d .mp4, v1-v2 .vpc, tone.mp3> [scenario…] [--load] [--gpu]` on a running test copy.
- 1.5 pause (`vpInp.pause(ids, on)`, `others`): `psd` / `pst` (seconds) on the root input, sent as `pz` in `spec`; live state (`LIVE` in undo.js and project.js), never an undo step, never held back in Preview. Output's video is stopped first, then read (`inpPos`),
  so every window seeks to the same picture. `vplHold(v)` / `v.__pz` (1 file or .vpc, 2 source), `vplHoldAll` = Presentation. A video lent by share.js is never paused itself, and a loan needs both sides paused or both playing. A paused source is closed: `FRZ` in feeds.js
  gives its last picture as a stream until it is open again. Test: `pro-pause.mjs <folder> [--ndi]`.
- 1.5 drops on the inputs (`vpInp.addFiles`): v20.js's document-wide drop handler leaves `#vpInputsPanel`, `#vpAudio`, `#prfDlg` alone (`inEditor`); a new place that takes files itself must be added there. Audio input = source kind `audio` (a see-through picture)
  whose `au` is a `music` strip of audio.js; it has no `psd`, it plays or not (`stands(x)`), and `airSync` starts and fades it with Output. Input, source and strip go together. Test: `pro-drop.mjs <folder>`.
- 1.6 one position for each video: the main window's clock (`CK` in inputs.js, root input -> {k, p, o, v, g}; `vpInp.at(id)`, sent as `ck` in `spec`; not saved). Playing = no `psd` and an entry in `CK`: use `start` / `stop`, never `psd` alone.
  `k` goes up with each start or jump; every window then joins there (`inpJoin` > `vplJoin`: a jump a little ahead; again, further ahead, when jumping takes long). `g`: all wait for Output's first picture (`began`). The clock is read from one video (`lead`: Output's, the main window's, Preview's),
  only when it is at its place (`v.__on`). `airs()`: what comes to Output starts, what leaves it stops after the transition; effect videos (`deco`) always run. The layers do the same with `VPLS` / `vplSpots` (only a window's first picture joins; a clip that is played starts at its first frame).
  Video sound follows `vpInp.where`. Playheads: `.pro-tl` in monitors.js (`vpInp.head`, `seek`; `FOOT` px of both monitors). Tests: `pro-playhead.mjs <folder>`, `pro-playhead-outs.mjs <folder> <recordings>` (`OVERLAY_PORT=7398`).
- 1.7 `kp` / `rs` on the root input (General settings): goes on while not in Output (`airs` does not stop it; an audio input stays heard) / starts at 0 each time it comes to Output. Project data, with undo. Test: `pro-keep.mjs <folder>`.
- 1.8 scrolling lyrics, from 3.0 (`scroll.js` / `.css`, `window.vpScroller`, `S.scroller` {on, multi, sync, mk, sp}): the whole song scrolls as in DHN Prompter (its keys, speeds and look), in a panel of its own,
  `#vpScroller` = `scroll` in dock.js. That panel is there only while the mode is on (`use(id)`, as `inputs` and `mix` with Input mode); its place in the tree is kept, a layout without one gets it beside Output (1.9; `S.dock.sc`: older layouts were moved once).
  Its keys (`vpScrollKey`) are asked first and only while `#vpsView` has the focus; a press anywhere else takes the focus away, so Space is Preview to Output again.
  Clock `E` {y, t, pl, dir} in the main window only (a worker ticks it, so it goes on minimized). y = pixels of a 1920 wide page; places travel as {p, f} (paragraph, part of the way to the next one, at the
  reading line), never as pixels. `scrollview.js` / `.css` draw it, in the panel and in `electron/scroll.html` (written by inject.cjs from `scrollpage.html`: edit that one).
  How it moves (1.9): `vp-scroll-st` carries `t` (the wall clock) and is sent 40 ms ahead (`soon`); every window makes a plan of places in time (`way`) from it and runs ONE Web Animation along it
  (`go`), so it is even while the page's thread is busy. Never move the text from requestAnimationFrame again. Pages on other computers (`far`) take the quickest of the last 20 messages as the difference of the clocks.
  Scrolling Control draws the same picture (inject.cjs puts scrollview.css / .js into `electron/control.html` too, between the VIEW marks: edit the feature files).
  The look is DHN Prompter's, to the pixel (the user's wish: one design standard): numbers from its `prompter-window.css` / `prompter-view.js`, its background picture inside `scrollview.css`,
  its two Garamond files. Those are Monotype's and this repository is public: never commit or package them; `electron/scroll-fonts.cjs` gets them from DHN Prompter's site once and keeps them in the profile
  (`vp-font://f/` in the app's windows, `/scroll/font/` and `/<control key>/font/` for other devices; EB Garamond without them). Letter spacing is one real pixel in the Scrolling Output, as there; in the panels
  it is scaled. Empty lines between verses come from the library's copy of the song (`vpMulti.verses`, `doc.gap`). `tops` leaves out the pixels a Spanish row is higher (`real`): keep y free of them, or windows of two sizes drift apart.
  Messages `vp-scroll-doc` (the text), `vp-scroll-st` (place, speed) on BroadcastChannel `vpresenter-scroll` and `vpDesktop.web.publish`; pages say `hello` and send `key`.
  Sync (eclyrics' rule, with their team's OK): the lyric at the reading line (`mk`, 0 to 1 of the height) goes live through `showLyric`; a lyric chosen elsewhere moves the scroll. It never shows hidden lyrics.
  Multilanguage: `vpMulti(song)` finds the library's multilanguage text (title first, then by its words) and places every lyric in it. Library entries carry `g` (one letter per line: o, e, p, s, c credits,
  - blank) and `m: 1` (read from the MMTK pictures by text recognition: words can be wrong; `tools/dhn-library/MULTILANGUAGE-TO-CHECK.md`). Made by `tools/dhn-library/multi.cjs`, after `install.cjs`.
  Titles (3.0.1 / Pro 2.0.1): a multilanguage entry's `t` = its title rows [[letter, text]], kept apart from `lines` (search and the DHPrompter comparison use those); made by `entryOf` (dhn-songs.cjs) and
  multi.cjs (from `markerAudit.removed` of the .vplyrics file), put on top by `titled` in scroll.js. `doc.named` = the regular scroll got the song's name as its first paragraph (then lyric i is paragraph i + 1).
  Project data: `x.scroll` = `S.scroller` (an older project's true / false counts as none); undo steps and unsaved changes are only multi, sync and mk (`vpScroller.look` / `back`).
  Scrolling Output: `?output=1&scroll=1` window (`vpOpenScrollOutput`), Screen Output kind `scroll`, `/scroll` on the overlay server and over Broadcast Link (`ch=scroll`); Wireless Control's fourth link (role `scroll`,
  commands `scroll…`). Tests: `scroll.mjs`, `scroll-control.mjs`, `pro-scroll.mjs`. `BT_OFFSCREEN=1` (second-screen.cjs) keeps test windows left of all screens.
- New songs from DHPrompter (`electron/dhprompter.cjs`, `songsync.js`, `window.vpSongs`; Settings > DHPrompter Songs…): after a sign-in on DHPrompter's own page (its own partition `persist:dhprompter`, no preload), that page
  is opened out of sight at the start and every 15 minutes; it updates its own copy (IndexedDB `prompterDB`), and `READ` takes the song texts from it once its change listener runs (`changelogUnsubscribe`). Its
  presence database is blocked in that partition, so a check shows nobody as online. `electron/dhn-songs.cjs` turns the texts into library entries (the same code as `tools/dhn-library`); only what differs from the
  packaged library is kept (`dhn-songs.json` in the profile) and merged into `libraryEntries` by title. If their page changes, checks end with "did not answer": follow it in `READ`. Never read their database
  directly and never without a sign-in (the user's decision). Test: `dhprompter.mjs`, a copy started with `--vp-dhp-url=http://127.0.0.1:7451/`.
- Credits (`credits.js` / `.css`): `vpCredit(name)` = logo and link, under the scroll and in Help > Credits. Links that may open the browser: `CREDIT_SITES` in main.cjs only.
- The closing TO GOD BE THE GLORY! (`vpsTail`, `doc.tail`) is not in the scroll; Sync leaves it alone while it is live.
- 1.9 hidden panels (`dock.js`): the x (`.dk-x`) or Show > Show Layout; `S.dock.hL` / `hI` (layers / Input mode) list them, their place in the tree stays (`vpDock.close`, `show`, `has`). The last one cannot be hidden. Anything that measures a panel
  must stand a size of 0 (Preview hidden: `monitors.js` fits by Output).
- Releases: pushing `vpresenter-pro-1` publishes one, tag `pro-v<version>`, with the installer and `vPresenter-Pro-Windows.zip` (2.0: no number in the files' names; `tools/release/update-test.ps1` first runs the new installer over the last version, on GitHub only). It must stay
  `make_latest: false`: the repository's latest release is what installed 2.0 copies update from and what the website links to.
  Its `latest.yml` is only in `pro-update`. Installed copies need a higher version. `RELEASE-NOTES.md` on this branch is Pro's only.
- 2.0's changes come in with a merge of `vpresenter-2.0`; the feature files are merged into `pro/feat` one by one, then injected.
- The two monitors (`monitors.js`, `window.vpMon`): nothing between them, except in Input mode (`#proMix`: transitions and the horizontal T-Bar). Each has a title bar
  (`.pro-head`, also the handle that moves the panel): Preview's holds `#proSend`, Output's `#scrollModeButton`, both the zoom. One fitted size for both (`--pro-w` / `--pro-h`);
  Preview is really laid out larger when zoomed, Output is a transform on `#outputScreen` (measure it with `clientWidth`, not its rect; `vpMon.seen()` is the part that shows).
  Zoomed in, the operator's preview is captured again at the output's full size (`vpProxy.sharp`: a running capture cannot change its size).
  The monitors' lyric size is the real output's formula scaled down (end of `pro.css`): change it together with `.output-mode .screen-text`.
- `pro.js`: Output is 2.0's path unchanged (`S.style`, live clips, `outputBus`). Preview is an iframe `?output=1&pv=1` on channel
  `vpresenter-pro-preview`, fed by `proPv()`. Staged state: `proS()` (`next`, `st`), `S.frame` {tf, out} (all layers as one); `proTake()` sends it.
  Style controls run between `proEnter` / `proExit`, where `S.style` is the staged look; `proUi` / `proText` split `applyStyle`.
- Decks: `S.comp.decks` + `deck` (the open deck is comp's own cells; `proDeckStore` writes them back). Layers are shared by all decks.
  `proEng` / `carry` keep another song's clips playing when the song changes.
- `feeds.js`: the sources (`S.feeds.src`) and the Add Source window (`vpAddSource({layer, col} | {input: true})`); not in the browser outputs. The main window opens each source once, other windows take the stream from `window.opener` / `parent` `.vpFeeds`.
  Shell: `electron/feeds.cjs`, NDI in `electron/ndi-worker.cjs` (koffi + the installed NDI runtime; `koffi.view` does not work in Electron).
  NDI (1.0.2): the worker starts with the app when a feed uses it; one finder knows every typed IP (`look`; whole addresses only, as a new
  finder starts empty), receivers open by address (at once when it is `known`) and are
  opened again when not connected; `ndiConfigDir` sets plain TCP (UDP does not come back across networks: listed, connected, no picture);
  each receiver holds a libuv thread while it waits (`UV_THREADPOOL_SIZE` 64 in feeds.cjs); frames go over the port to a Web Worker (`NDW` in feeds.js), never the main thread. `vpFeeds.count(id)` counts them.
  Chromium cannot leave the mouse pointer out of a capture. `transform.js`: handles and keys on the Preview (`window.proKey` comes first, only while Preview has the focus).

Electron desktop presentation / VJ app (lyrics presenter for MCGI music ministry).

## Layout
- `index.html` — the whole app (single large file, ~2.9 MB with the embedded library: UI, styles, logic).
  The 1.4.1 features (presets, letter previews, icons, light-mode contrast, VJ loop tools, VJ LAYERS, keyboard shortcuts)
  are one block just before `</body>`, between `<!-- VP141 BEGIN -->` and `<!-- VP141 END -->` (`#vp141Css`, `#vp141`).
  It runs after the main script and wraps main-script functions through `window.fn = wrapper(orig)` (top-level function
  declarations are global properties, so calls inside the main script reach the wrapper). Wrappers do NOT reach code that
  runs at main-script startup or listeners registered by function reference; those need a change in the main script itself
  (e.g. `pruneLyricMap` keeps `'@col:'` lyric links). Keys go through
  `window.vpKeyDispatch` (command registry `VPK`, bindings in `S.keys` as differences from the defaults); the lyric
  commands (`lyrics.next/prev/first/last`) are caught earlier by `window.vpLyricKey` (window capture) so they work from any
  focused control, except in the song / lyrics editor (`#modal`), the keyboard window, MAP MODE and text-typing keys;
  layers state is `S.vjLayout` + `S.comp` (also saved per song in `settings.comp`), sent to Project Output as `vp-layers`.
  SINGLE and LAYERS are exclusive. 2.0.1: the layout belongs to the playlist (meta `layers: true`, kept in `.vplibrary`
  files and duplicates; a new playlist has none, so it opens in SINGLE). LAYERS asks first, every time (`vplAskLayers`: a
  small box at the click, `#vplLockAsk`, no "don't ask again"), then stays on in that playlist: the SINGLE button is hidden
  and `layout.single` / Shift+L only say so (`vplWantLayout`; `vpLayers.want(mode, at)` for the keys, MIDI and song files).
  `vpLayers.setLayout(mode, quiet)` stays unrestricted (tests, `vlibSwitch`, which sets the opening playlist's layout with
  `nosave` because `save()` writes the loops in use into the open song before they are restored). The stage takes 40% of `.main`'s height until its
  splitter is dragged (`S.panes.stageRatio` 0; a dragged size is a ratio of `.main`'s width, as before; `S.panes.v20` resets
  it once). On a wide window the presets (`#lyricPresets`) are their own column, `#vpPresetsPanel` (`html.vpp-col`, class
  `panel settings` for its look; `S.panes.presets` from `#split-presets`) after Lyrics Settings, while the stage side keeps
  560 px; else they go back into Lyrics Settings (presets code, which wraps `applyPaneSizes`). In LAYERS (`body.vp-layers-mode`) the layer grid (`#vpDeck`) replaces the loop grid in the
  VJ panel, `.main` spans the full width so that panel runs along the bottom from the left edge to the lyrics (which keep
  their bottom-right place), and playlist / settings / stage sit above it. The main script sizes the stage from `.main`'s
  own box, so `.main` must keep a real box (no `display: contents`). A lyric linked to a whole column stores
  `'@col:<colId>'` (`S.comp.colIds`) in the same lyric map as loop ids.
  `vplRender` does not reach the stage or the outputs; `vplOutput()` does. 2.0.8: `vplCommit` ends with `vplOutputChanged()`
  (a microtask; sends only when `vplPayload()` differs from the last one sent, `VPLO`), so any grid change that changes what
  plays reaches them. Taking a playing clip off its cell / column / layer stops it (`vplSetCell` with no id, Delete column,
  Remove all clips from layer); changing the playing clip's loop leaves the old one playing until a clip is played. 2.0.7:
  deleting a playing loop goes through `vpLayersForget`, which sends; `vplRender` also sends when it drops a live clip whose
  loop is gone. 2.0.7 VJ loop watchdog (end of the layers code, every window that plays loops; `window.vpLoopWatch`): a
  playing loop file that has not moved for 1.2 s while its part is loaded gets a tiny seek (Chromium sometimes stalls one).
  2.0.15 clips kept ready (`VPLP`, `#vpWarm`): every output window (not the web pages) keeps the clips likely to be played next
  loaded and paused on their first frame (at most `VPL_WARM` 12 clips and as many Full HD pictures; order in `vplWarmList`:
  the column under the pointer, the next linked lyric's, the next column, the last played; sent as `vp-warm`). A change
  collects its layers (`vplSwitch`, `vplGroup`) and starts them in one frame; playing goes through `vplCommitLive` (outputs
  first, then the grid, saving after the transition). Old videos are only hidden at the end of a transition and parked one at a
  time later (`vplRetire`, `vplPark`): seeking or unloading them at once stalled the output.
  Undo / redo: one timeline per song (`VPH` in the layers code, `window.vpHistory`). Every `vplCommit` that changes the
  composition itself is recorded (playing / stopping clips is not); lyric edits keep the main script's `lyrUndo` and get
  redo. Change the composition through `vplCommit` so it can be undone. The main script's lyric clipboard keys send
  Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) to `window.vpHistory`. Layers and columns can be moved and layers stretched (`L.h`, the slot height; slots keep their width);
  `comp.base` keeps the original order for RESET.
  Operator's preview: while Project Output is open, the stage shows a live capture of the output window at up to 60 fps (`#vpProxy`,
  `body.vp-proxy-on`; the capture id comes from `vpDesktop.outputPreview`). Without the desktop app (browser / Pages
  version) the old stage view stays. The stage keeps its closed-output size and look while the preview is on, and the
  picture is cropped to the output's 16:9 screen (the output reports its size to `window.opener.vpProxy.geom`).
  `.stage` is `isolation: isolate`, so the preview (`#vpProxy`, z-index 60) stays under dialogs, menus and messages
  (New Song is z-index 5); in SINGLE `.main` makes no stacking context of its own (LAYERS gives it z-index 1).
  Do not use HTML fullscreen in the output window: while it is captured, Chromium shows it "within the tab" at the
  capture size. Its `requestFullscreen` is routed to the window's own fullscreen (`vpDesktop.outputFullscreen`). `.vpc` loops play from a worker (`VPCLoop.play` is replaced: OffscreenCanvas WebGL +
  `MediaStreamTrackGenerator`), so they keep playing while the shared main thread is busy; it falls back to the old
  main-thread player when that is not available.
  1.4.2 (same block): the header is a menu bar (`nav.vpm-bar`, panels in `body > .vpm-layer`, `html.vpm-on` hides the
  old `.top-actions` buttons, which stay in the page because the menus click them / call their functions). Submenus use the
  triangle rule (`vpmTowards`). `vpmConfirm(title, html, yes)` (menu bar code) is the "are you sure" box for songs and playlists; do not
  replace `window.vpConfirm` (the 1.4.1 box used by loops, layers and the keyboard editor). VPresenter Library
  (`window.vpLibrary`): `S.playlists` + `S.playlistId`; the open playlist stays in `S.songs` / localStorage, the
  others are in IndexedDB `VPresenterLibrary` (store `playlists`); `window.vpLibraryUses(id)` keeps loops used by a
  closed playlist from being deleted. A new library is empty: the open playlist is then a stand-in (`auto` in its meta:
  not listed by `vpLibrary.list()` / the managers / Wireless Control, no folder, its name not counted, dropped by
  `vlibSwitch` when another opens; a song (the render wrapper) or a name (`vlibRename`) makes it real); deleting the last
  playlist makes a new stand-in. `.vplibrary` = magic `VPLIB001` + uint32 LE manifest length + JSON + media blobs.
  Song files: `settings.layout` / `settings.preset` in .vpsong, `lyricsSettings.preset` / `.animation` in .vplyrics
  (still format version 1). Chroma Output is back: `?chroma=1` (`isChromaWindow`), fed over BroadcastChannel
  `vpresenter-13test-chroma-output` (`chromaBus` also publishes to the overlay); colour in `S.chromaColor`.
  `S.chromaGotham` (SUBTITLE MODE, G) is Chroma Output's only: chromaBus messages carry it, but the web pages override it
  (`isSubtitlePage`: `/subtitle` always, `/overlay` never), so the main window sends one set of line-change messages
  (`switch` and `exit` with `switching`) and each receiver applies its own mode.
  2.0.13: subtitles (Subtitle Output, Chroma Output's subtitle mode) end at 70% of the height (`#outputScreen.vp-sub`:
  flex-end with 30vh below; measure the text inside `.screen-text`'s bleed padding), so lower thirds stay clear; the vMix
  title's box too. Mirror presentation (`S.subMirror`, `window.vpSubMirror`, in both dialogs, command
  `output.subtitleMirror`): chromaBus messages carry `mirror`, and subtitles then take the lyric's own look and animation
  (`applyChromaGothamStyle`, `lyricMotion`, `lyricDuration` keep the plain look only without it) at the subtitle's place and
  size. Batch T.
  2.0.15 lyric motion (main script): `STYLE_MOTIONS` ends with TRACKING IN / TRACKING OUT (letters closing in / spreading out;
  always per letter, `piece.__dx` = the letter's distance from the middle of its row, `lyricMotion().track`), `STYLE_MOVES` =
  STILL / ZOOM IN / ZOOM OUT / WAVE, `S.style.movSpeed` (0.25 to 4, slider `#movSpeed` = 2^(v/10); `lyricMoveUpdate` changes a
  running zoom's playbackRate). WAVE (`lyricWave`, `lyricWaveTick`) is the SVG filter `#vpWave` on `#outputText`
  (`.vp-wave`): two small sine pictures (feImage) slide opposite ways and displace the line, four times a part of a pixel
  apart and averaged (the displacement takes whole pixels only: ragged edges otherwise). Keep those pictures small: Chromium
  decodes them for every frame. It does not run in the main window while the preview shows the output. Waits on a lyric
  animation go through `lyricMotionDone(animations, ms)`, never `.finished` alone: a minimized window draws no frames, so
  its animations never finish, and its timers are slowed to one a second or a minute (`lyricWait` uses a worker's). Likewise
  use `vpNextFrame(fn)`, not `requestAnimationFrame`, for work a phone or MIDI can ask for (faders). Batch V. Wave costs
  about one and a half processor cores while it runs with Project Output open, and more for each browser page that shows it.
  2.0.16 a look per part of a song (main script; batch W): `song.lyricLooks` = {line: {t: {n, v}, m: {n, v}}} (`t` text,
  `m` animation, `LOOK_KEYS`; the values are stored, not a preset's number). A mark counts from its line until the next one of
  the same kind (`lyricLookAt`). `S.style` is always what the live lyric uses; while the song has marks its own look is
  `lyricLook.base` (`lyricLookBase()`), and that is what `settings.style` saves. `lyricLookSync` (from `renderScreens`)
  changes the look, `lyricLookKeep` writes an edit made in Lyrics Settings back into the live part. Set marks through
  `assignLyricLook` / `clearLyricLook` (undo); anything that moves, copies or saves lyric lines must carry the looks as it
  carries the loop links. Outputs hold a changed style until the new line's text comes (`pendingOutputStyle`; chromaBus
  `switch` has `next`), and load the song's fonts beforehand (`lyricLookFonts`, `fonts` in the sync messages).
  My Presets: `S.myPresets` {t, m} of {id, n, v} (presets.js, tab `data-pt=mine`, a star icon: the user does not want its name there as words). Preset tiles carry `__it` and are dragged as
  `application/x-vp-preset`. Text and .txt files dropped on the app do nothing: a capture `dragstart` listener lets only
  `[draggable="true"]` things and text fields through, so anything new to drag needs that attribute.
  2.0.16 My effects (files `myfx.js` / `myfx.css`, after `visuals`; batch W): the user's own overlay videos, the EFFECTS tab's
  second part (`.mfx-tabs` BUILT-IN / MY EFFECTS; it wraps `vfxLibPane` and `vfxLibKey`). `S.myEffects` [{id, n, f, x, t, z}] is
  for all songs and playlists; the videos are in the loop store under the same id, which is also the id of the VJ loop made
  from one (`loop.over`, group `MY EFFECTS`), and `window.vpLibraryUses` keeps them. Drag type `application/x-vp-overlay`;
  `mfxPut(id, zone)`: on a slot with a clip it goes in the same column of a layer above (`mfxOver`; a new layer when none is
  free), never in that clip's place; `visScreen` sets the layer to Screen. `window.vpMyEffects`.
  A clip dragged onto another in LAYERS changes places with it (each keeps its effects; a playing one keeps playing in its
  layer); Ctrl / Alt+drag copies over it, and a loop dragged from the library replaces it.
  2.0.17 hidden lyrics (files `hidden.js` / `hidden.css`, after `preview`; batch X): while the lyrics are hidden the operator's stage shows
  them at 30% in `#vpGhost`, an element of its own in the main window only (`#outputText`, whose opacity and animations drive the
  outputs, is left alone). Over the preview it is laid out at the output's own size and scaled onto the picture (`vpGhostFit`): keep
  its rules the same as `.output-mode .screen` / `.screen-text`. Show by itself: `S.autoShow` (`#autoShowButton`, command
  `lyrics.auto`): the `showLyric` wrapper shows hidden lyrics when the live line changes; while a line is going out the new one waits
  (`want`). A choice of one line (row, phone, First / Last lyric) goes through `vpPickLyric(i)`, which also shows the live line itself;
  opening a song never shows anything.
  Scrolling mode: Pro 1.8's, see the top (2.0.19's three lines are gone).
  VJ Loop Output: `?output=1&vj=1` (`isVJOutput`, `body.vj-only-output` hides the lyric), opened by `vpOpenVJOutput`.
  Everything it posts on `outputBus` carries `vjOnly:true`; the main window answers its `request` with `publishOutput()`
  and ignores its other messages, so it never counts as Project Output (connection, preview, local playback).
  The Subtitle Output dialog (`vpOpenSubtitleOutput`, `#subtitleModal`) holds the vMix data, the vMix title and the OBS
  text file; the Lyrics Output dialog (`openOverlaySetup`) only the address and "Allow other computers".
  Performance Check (`S.showPerf`) reads `vpDesktop.perf()` once a second.
  2.0 (same block, files `v20`, `files`, `control`, `midi` in `.dev/feat`): the name is "vPresenter" wherever it shows
  (storage keys, file formats and window names keep their old spelling). VPCodec: the converter page is `VPCODEC_SRC` in
  the main script; the desktop app opens it in its own window (`vpDesktop.codecOpen`, `electron/vpcodec.cjs`), the browser
  version in the old panel (CLOSE hides it, so a conversion goes on); 2.0.14: the page hands each video to `vpcodec.exe`
  (`HOST.convert`, below) and uses its own converter only without it or when it fails. Videos are added as loops through `vp20AddLoops`;
  drops from Explorer and the file manager go through `vp20Import` (file manager drags carry `application/x-vp-files`).
  Web Project Output / VJ Loop Output: `isWebOutput` (`/project`, `/vjloop` over http) uses `vpWebBus()` (Server-Sent
  Events, opened at DOMContentLoaded so the 2.0 block has run) instead of the BroadcastChannel, and `loadVJMedia` fetches `/media/<id>`; the main window relays `outputBus`
  messages to `vpDesktop.web.publish` while such a page is connected (`vpOpenWebOutput`, `#vp20WebModal`). In these pages a
  `.vpc` is streamed: `loadVJMedia` returns a header-only stand-in (`__vpRemote`, answers `slice()`), the worker fetches the
  frames with Range requests and starts on the first ones, finished downloads come back and are kept (768 MB LRU), and the
  page's `requestAnimationFrame` paces the worker (`paced`, `{tick:1}`) instead of its timer; `VPCLoop.stats` counts it.
  File manager: `#vpFiles` (`html.vpf-on` above 1100 px wide; half the window high while `vpfState.h` is 0, LIST unless
  `view` says `icons`), state in localStorage `vp-files-2.0` (also `view`, `open`,
  `sort` per side for the LIST view, whose rows carry `depth`: folders open in place). Its DESKTOP side starts on This PC
  (`'::pc'`, `VPF_PC`): the Desktop folder (`desk`), then every drive (`drive`: fixed / external / removable / cd / ram);
  those items are never renamed, deleted or dragged, and Up from a drive or the Desktop goes back to `'::pc'`. Its PROJECT
  side is the open playlist's own folder, `Project\<playlist name>` (`vp:fm-project`; `vpfProject` when a playlist opens,
  `vpfRenamed` when one is renamed, which renames its folder; the folder's name is the playlist meta's `dir`; a deleted
  playlist's folder stays), and its tab shows the playlist's name; `vpFiles.roots().project` is that folder (`projects` the
  Project folder itself). In LIST a folder
  opens in place (double-click, Enter, triangle: `vpfToggle`), never on its own; only a row's icon and name (`.vpf-grab`) drag
  it, the rest starts the selection box (`vpfBox`, also from empty space), except, with several rows selected, on a selected
  row: a plain press there makes the row draggable until the mouse is let go, so the selection is dragged from anywhere on it. Undo / redo of file actions: one timeline for
  both sides (`VPF_H`, `vpfRecord` / `vpfHist`; kinds `mkdir`, `pairs` (rename / move / copy, `c` = a copy), `delete` with
  the bin tokens). Its keys come first in the window keydown capture through `window.vpFilesKey`, and the main script's
  lyric clipboard keys (`lyrOwns`) leave Ctrl+C / X / V / A / Z / Y to it while the focus is in it. In LAYERS it sits in the bottom row at the left (`--vpf-lw`, at most 30% of
  the window; `section.lower` gets that margin and the lyrics column is capped at 42%) so the layers stay the widest. Wireless Control: `vpOpenControl` (`#vpControlModal`)
  publishes `vpcState()` to `vpDesktop.control` and runs the phones' commands (`vpcCommand`). MIDI: `vpOpenMidi`
  (`#vpMidiModal`), settings in `S.midi` (`device` by name, `map` by command id: `{k:'n|c|p|b:channel:number', s, dir}`);
  commands are the `VPK` registry, plus `fader.*` (layer opacity); `vpMidi.testDevice(name)` feeds messages in tests.
  2.0.1: commands with `get` / `set` (on / off: `fx.flash`, `fx.blackout`, `fx.strobe`, bypass, solo, `lyrics.toggle`) follow
  the control by its kind (`s`): `note` switches once per press, `btn` (Momentary) is on while held and back on release
  (`vpmiHeld`), `tog` follows the control's value, `abs` / `pb` switch past the middle. 2.0.4: a Note on such a command
  can be `hold` or `tog` too, a CC `press` (the row's list: Press / Hold / Toggle); Hold = on while down, back to how it
  was when let go (`vpmiHeld` id → {was, k}: any release of that control lets go, before learning and the keyboard editor's
  stop; a controller that goes away lets go of all). LEARN learns Hold from a pad still down after 0.6 s (`vpmiHoldWatch`);
  Flash is Hold by default (`VPMI_HOLD`, and commands with `hold: true`). 2.0.5: `fx.L<n>.hold` (Layer N: effects while held):
  once it has a control (MIDI or a key, `vplFxHasCtl`), that layer's effects reach the outputs only while the control is on
  (`VFXH`, runtime only; `vplFxGated(L)` in the payload's `fxOff`, the FX mark (`.held`, dashed) and Effects Settings'
  `.vfx-held`); MIDI map changes call `vpmiMapped()`. 2.0.6: code reached from `vplRender` / `vplPayload` also runs while the
  block starts (a playlist that opens in LAYERS), before later files have run: it must not read their `let` / `const` (a
  ReferenceError there stopped the whole block: no menu bar, file manager or grid); guard it (`vplFxGated` catches). A Program Change set to no command
  plays the column (LAYERS, `vpLayers.triggerColumn`) or VJ loop (SINGLE) of its number unless `S.midi.pcPlay` is false.
  MIDI MAP MODE (its button in MIDI Shortcuts, `data-onscreen`; no Settings item) is the keyboard MAP MODE (keys code, `vpkMap(on,'midi')`, `window.vpMidiMap`, `body.vp-midimap`) with
  learning done by the MIDI code (`vpMidiArm`; `vpkMidiAssigned` reports back); a layer's opacity slider maps `fader.L<n>`.
  Screen Output (file `screens` in `.dev/feat`, shell side `electron/screens.cjs`): Output > Project Output to Screen /
  VJ Loop Output to Screen (`vpScreenMenu(kind)`, kind `project` / `vjloop`) sends that output straight to a screen, like
  vMix's External Output / OBS's Fullscreen Projector. `vpScreenSend(kind, displayId)` asks the shell for the screen
  (`vpDesktop.screens.send`: it closes that output's ordinary window, or moves the one already on a screen, which is not
  reloaded), then opens the output page with `screen=1` (a new window name each time; no pointer: `html.vp-screen-out`).
  One of each kind: `openProjectOutput` (main script) and `vpOpenVJOutput` do nothing but say where it is while it is on a
  screen (`vpScreenBusy`). Status in `window.vpScreens` (`vp:screens` events: lost / back / guard notices); the last
  screen per kind in `S.screenOut` (only marked in the menu; nothing opens by itself at start). Stretch to Fill: `S.outStretch`
  (with a fixed size in `S.resolution`, e.g. Square LED) scales the output's canvas across and down separately
  (`--res-sx` / `--res-sy`; the operator's preview draws it with `object-fit: fill`, so it keeps the true shape).
  File manager thumbnails (file `files`): `vpDesktop.files.thumb(path, size)` (JPEG bytes from `electron/thumbs.cjs`),
  kept per path + mtime in `VPF_TH`; icon sizes in `vpfState.zoom` (s / m / l), with `view` the four views of Ctrl + wheel.
  With both sides shown, the divider `.vpf-mid` sets DESKTOP's share (`vpfState.split`, 0.1 to 0.9; `vpFiles.split(v)`); its
  keys go through `vpFilesKey`, so the arrows never reach the lyric keys. The view buttons (`.vpf-views`, `data-view` list / icons) go
  through `vpfSetZoom` (icons = the last icon size). LIST to an icon view goes through `vpfSwitchView`:
  `vpfListPlace` picks the folder last worked in (the focused row's folder) and `vpfRowPath` spells its path as shown (folders
  open in place since a refresh are listed under their lower-case key).
  The live lyric is kept in the middle of `#lyriclist` (LIST and GRID) by `vpFollowLyric` (main script, called from
  `render`, which keeps the list's scroll across its redraw so a new line glides from where the list was); the phone page (`control.html`) does the same with its own `center()`, and never scrolls as a page (only
  `#lines`, `#loops`, `#grid` scroll).
  Updates (file `update`): `window.vpUpdate` (`open(check)`, `state()`, the Help item's label), the title-bar pill
  `.vpu-pill` and the update window `#vpmUpdates`, fed by `vpDesktop.update` (`electron/updates.cjs`). Before RESTART &
  UPDATE it asks with `vpmConfirm` when `vpDesktop.update.busy()` (the main window's close warning, `closeCost`) says
  something would be cut off. 2.0.3: "Update automatically" (the window's checkbox `.vpu-auto`, Settings > Update
  Automatically; `vpUpdate.auto()` / `setAuto`; the shell keeps it). Off, a new version (state `available`, not portable)
  opens the window by itself (`vpuOffer`) with SKIP THIS VERSION / REMIND ME TOMORROW / DOWNLOAD NOW (`vpDesktop.update.download`,
  `prefs`); a skipped version or one before `remindAt` shows no pill and opens nothing, but Help's check finds it. Either way
  the window opens again when the download is `ready`. Once per version per run, never over the Playlist Manager, the
  walkthrough or another `.modalbg` (tried again every 20 s), and without the focus.
  Playlist Manager (file `pm`): the start screen. At each start of the app (not after a reload or the crash auto-reload:
  sessionStorage `vp-pm-shown`) a fixed window in the middle (`#vpPM` > `.vppm-win`, z-index 4 under the title bar,
  `html.vp-pm-on`; the rest of `.app` is `inert`) lists every playlist (`vlibAll`); the Basic Walkthrough starts on top of it (each start until it is finished).
  Each tile's picture shows the playlist's name over its open song's loop (2.0.12; no song lines). Only IMPORT…, NEW
  PLAYLIST and OPEN are buttons; Open / Rename / Duplicate / Save / Delete are on the right-click menu
  (`vpMenu`) and keys (Enter, F2, Ctrl+D, Ctrl+S, Delete). Its keys come first (`pmKey`, window capture): every key but
  typing stops there, and `vpLyricKey`, `vpFilesKey` and `vpKeyDispatch` do nothing while it is open, except the
  `PM_CMDS` commands (`playlist.manager`, Shift+P, toggles it; File > Playlist Manager…). Playlists carry dates in
  `S.playlists`: `c` made, `o` last opened (`vlibSwitch`, closing the manager), `t` modified (the render wrapper,
  `vlibSigOf`); `vlibDuplicate` copies one (its loops are shared). View, sort and size in localStorage `vp-pm-2.0`.
  `window.vpPlaylistManager` (`open`, `close`, `isOpen`, `newPlaylist`, `state()`). The books icon next to PLAYLIST
  (`.vlib-btn`) opens it; its right-click opens the old short library list (`vlibOpenPanel`). File > New Playlist asks in
  the manager (name and aspect ratio). Aspect ratio per playlist: each playlist's meta has `res` (as `S.resolution`) and
  `stretch` (as `S.outStretch`); the open playlist's are `S.resolution` / `S.outStretch` themselves, copied into its meta by
  the `outputSettingsChanged` wrapper (library code), and `vlibSwitch` applies the other's (`vlibApplyShape`). Change the
  size only through `outputSettingsChanged` (Output Settings and the Screen Output menu do). `.vplibrary` files carry them
  in `playlist`; playlists from before take the size in use (`vlibShape`).
  Walkthrough (file `walk`): the Walkthrough menu (between Show and Help: Basic / Full) and `window.vpWalkthrough`
  (`start('basic'|'full')`, `stop()`, `state()`: `running`, `step`, `title`, `ok`, `mode` spot / lift / dim). Steps are lists
  in `wkBasic` / `wkFull` (Full's carry a chapter, `ch`): `t` the part to light (selector, element, list or function), `done(ctx)`
  for a "Your turn" step (true moves on, `'back'` goes back), `when` (skipped when false), `enter` / `keep` / `leave` (menu steps
  open their menu with `inMenu(id)`, or light the menu title until it is open with `viaMenu(id, ...labels)`), `nc` (not counted:
  shares the number of the counted step before it, `'next'` the one after), `also` (more holes in the dim and guard, not
  ringed), `away` (popups the card keeps clear of; open menu bar menus always count), `opt()` (Next instead of Skip step).
  The saves are counted by wrappers on `exportSong` / `exportLyrics` / `vlibExport` (`wkCalls`). The card goes beside the lit
  part, narrower (down to 300 px) if it must, else in a corner of it that covers no popup, else the free place nearest it.
  Its classes all start with `vpw-`: a bare common name picks up the app's own rules (a button class `main` got `.main`'s
  flex column). `#vpWalk` is not positioned: dim 99990, click guard 99991 (a `clip-path` hole over the lit part and the
  window buttons; it refuses drops too), card 99992, all under the menus (100000), the ring 100001 over them; messages
  (`.toast`) 99991; a visible dialog that is not the lit part (`wkForeign`) lifts the dim and guard. The card never takes the focus.
  Saved in localStorage `vp-walk-2.0` (`basic` / `full`: `done` or `skipped`; `start:false` from the welcome card's "Don't
  show this when vPresenter opens"); Basic starts by itself at each start of the app (once per run: sessionStorage
  `vp-walk-shown`) until `basic` is `done`, unless `start` is false. Basic's "Your files" step (only while the file manager
  is shown) comes before the loop, which is then dragged from the file manager. Tests set `vp-walk-2.0` to
  `{basic:'test',full:'test',start:false}` (run.mjs, batch O, `.dev/dev.mjs`) so it never covers the app.
  2.0.1 Effects (files `effects.js` / `effects.css` in `.dev/feat`; in inject.cjs after `keys`, whose `VPK` it extends):
  VJ LAYERS only. A clip's effects are `S.comp.fx[layerId|colId] = {loop, list:[{id, t, on, p}]}` (at most 8; `vplFxOf`,
  `vplFxClean`, pruned by `vplCommit` when the slot's loop changes); a cell move / Ctrl-copy carries them, undo restores them,
  `fxOff` per layer and `fxSel` (the clip shown in Effects Settings). 2.0.3: the clip's FX mark (`.vpl-fxb`, `role=switch`) is
  its on / off switch (`vfxClipToggle`): `off: true` in the entry (kept by `vplFxClean`, carried by moves, undoable; each
  effect keeps its own `on`); turning on also turns on its effects when none was, and its layer's when `fxOff`. CLIP EFFECTS
  in Effects Settings switches `off` alone. `vplFxLive` sends nothing for a clip that is off. `vplPayload` sends the live clip's effects that are
  on (`fx`) per layer. Every window draws them with one WebGL2 context (`VFXE`): per video, passes through FBO pairs and a
  premultiplied present pass, copied into a 2D canvas `.vpl-fxc` after the video (the video gets `filter: opacity(0)`; the
  canvas copies its opacity), size capped to the box and 2,073,600 px. The list is `VFX_LIST` (34, GLSL each, categories
  `VFX_CATS`). Library: the file manager's EFFECTS tab (on a narrow file manager, a container query on `.vpf-head` under 400 px,
  the tabs not shown are icons; `vpfShown()` is empty there; `vfxLibPane`, drag type
  `application/x-vp-effect`), right-click a clip > Add effect… (`vfxPick`). Effects Settings: `#vpFxPanel` before
  `.vpl-trans`. Flash / Blackout / Strobe: `#vpFxo` before `#outputText` (z-index 1, under the lyric), sent as `vp-fxo`; the box is the
  Blackout's black, its `::after` the white of Flash, a pulse and Strobe, so they combine.
  Alpha output (web Project Output / VJ Loop Output): `S.webAlpha` {project, vjloop}, sent as `vp-alpha`; the page sets
  `html.vp-alpha` (transparent backgrounds). Its UI uses the app's own blues (`#58a7ff`, `--blue-hi`, the VJ panel's greys),
  never a colour of its own. `window.vpEffects` (`add`, `set`, `select`, `engine()`, `flash` …) for tests (batch Q).
  2.0.2 light mode: buttons are filled with `--lt-fill` (the light theme's accent, blue by default; made in `light.js` with
  `--lt-fill-hover`, `--lt-fill-on` for on / selected, `--lt-fill-line`) and white text; songs and lyric lines stay white rows,
  and `.vpm-danger` / `.danger` stay red (`light.css` leaves them out of its button rule).
  2.0.11 Visuals (files `visdata.js` (written by `tools/visuals/make-data.mjs`, never by hand), `visuals.js`, `visuals.css` in
  `.dev/feat`, before `files`): the file manager's VISUALS tab (`data-root="visuals"`, between the playlist and EFFECTS;
  `vpfShown()` is empty there, its keys go to `visLibKey`; `window.vpVisPane` builds it), holding VIDEO EFFECTS > FLASH
  (`VIS_FX`: Flash / Fade Flash × Fast / Medium / Slow): white bars from `VIS_FLASH` (the clips in `D:\MCGI\VPRESENTER\EFFECTS\FLASH`
  read by `tools/visuals/flash.mjs`: edges in 1920ths, one digit 0-8 per bar per frame) drawn as a CSS gradient on `#vpVis`
  (after `#vpFxo`, under the lyric) in every window with `#outputScreen`; sent as `vp-vis` {id, seq} (and by the
  `publishOutput` wrapper). One at a time (`VISS`), looping; played by keys and MIDI only (2.0.15: a tile only selects and drags);
  commands `vis.<type>.<speed>` (`hold: true`, so MIDI learns Hold) and `vis.off`. `window.vpVisuals` for tests (batch S).
  2.0.12: each effect is also a VJ loop: a tile dragged (type `application/x-vp-visual`; document capture handlers,
  `vp20DropZone` cell / vj) or its right-click menu adds `assets/visuals/<type>-<speed>.mp4` (fetched from the app's own
  files; written by `tools/visuals/fx-videos.mjs`: the bars in grey on black) through `vplImportFiles` / `vp20AddLoops`,
  with the loop's `vis` = the effect id, group `VISUALS` and a drawn picture; one already a VJ loop goes in as it is
  (`visAdd`). A layer on Alpha that holds no other kind of clip is set to Screen first (`visScreen`), in the same commit.
  2.0.15: the tiles are drag and drop only (the user's wish: no accidental play over the show); a click or Enter plays nothing,
  the right-click menu puts one in the layer / the VJ loops, or turns off one that plays (Esc in the library too).
  (Library VJ loops downloaded from a release were built and then left out of 2.0.11; that work is on the local branch
  `visuals-loops-wip`.)
- vPresenter's own folder is `C:\Users\<name>\vPresenter` (`vpHomeDir` in main.cjs): the Project folder, the OBS text file and
  VPCodec's spare folder. Never Documents, Desktop, Pictures, Videos or Music: Windows Security's Controlled folder access
  blocks writes there by apps it does not know (it blocked 2.0's Project folder in Documents). The old
  `Documents\vPresenter\Project` is copied over once and left as it was (`moveProject` in files.cjs, `files.json` in the profile).
- `electron/main.cjs` — desktop shell: splash window (7 s, `SPLASH_MS`; `--vp-splash-ms=N`; the main window loads hidden
  behind it at its final size and is maximized and shown after it), maximized main window, and the
  allowed pop-out windows (`?output=1` Project Output, `?output=1&vj=1` VJ Loop Output, `?chroma=1` Chroma Output; with
  `screen=1` only right after `vp:screen-send`, as a Screen Output: see `electron/screens.cjs`).
  All other popups are denied.
  Also: only one VPresenter at a time (single-instance lock, plus a startup check that refuses to open while an older
  `VPresenter 1.x.exe` without the lock is running; 2.x names do not count, so a test copy starts beside the installed one), auto-reload of a crashed window (main and output share one renderer process),
  covered windows keep drawing (`CalculateNativeWinOcclusion` off, so OBS capture of a covered Project Output does not freeze),
  drawing on the faster of two graphics chips (`force_high_performance_gpu`, unless `gpu.json` in the profile says
  `{"gpu":"saving"}` or `--vp-gpu=saving`; `vp:gpu` / `vp:gpu-set`, the Settings item shows only with two chips),
  and a warning before closing the main window while an output window is open or an overlay is connected.
  It keeps track of the open Project Output window (not VJ Loop Output) and gives only the main window a capture id for it
  (`vp:output-preview-source`, for the operator's preview), and switches that window's fullscreen for it
  (`vp:output-fullscreen`). It also runs VPCodec's window, the file manager's file access and Wireless Control (below),
  and asks before closing while VPCodec converts or controllers are connected.
  The main window is frameless (`frame:false`); the page draws minimize / maximize / close (`vp:win`, state sent back as
  `vp:win-state`). `vp:perf` returns CPU / RAM of the app's
  processes and GPU memory from the Windows "GPU Process Memory" counters, read by a PowerShell helper that runs only while
  Performance Check asks (it stops 6 s after the last call).
- `electron/overlay-server.cjs` — Lyrics Output and Subtitle Output for OBS / vMix (Lyrics Output was OVERLAY OUTPUT; it
  replaced Chroma Output in 1.4, which came back in 1.4.2 as its own window):
  a read-only local web server, `http://127.0.0.1:7350/overlay` (Lyrics Output) and `/subtitle` (Subtitle Output) by
  default (next free port if busy; `--vp-overlay-port=N` overrides). Both serve `index.html`, which sees that address and
  runs as a transparent, lyrics-only output fed by Server-Sent Events (`/overlay/events`, `?kind=subtitle` from the
  subtitle page). Status: `clients` = all pages (the main window re-sends its snapshot while any is connected),
  `lyricsClients` / `subtitleClients` per page, `subtitle` / `networkSubtitle` its addresses. "Allow other computers" (`overlay.json` in the profile) listens on the network.
  vMix data source: `/data/lyrics.json`, `.xml`, `.txt` (the current lyric, empty while hidden). SAVE THE vMIX TITLE (`vpGtTitle`
  in the 1.4.2 block) writes a GT title (`.gtzip`: a stored, uncompressed zip like vMix's own) whose text fades on each change
  (`DataChangeOut` / `DataChangeIn` storyboards); a XAML title cannot animate a text change. Optional OBS text file
  `vPresenter Lyrics.txt` in `C:\Users\<name>\vPresenter` (`--vp-text-dir=DIR` overrides; the setting is in `overlay.json`).
  2.0: `/project` and `/vjloop` (Project Output / VJ Loop Output for a browser source) also serve `index.html`, fed by
  `/output/events` (SSE; `/output/request` asks the main window for a snapshot; the cached last state is dropped when the
  last such page goes, so a later page never starts on an old loop) and `/media/<id>` (loop files, with
  Range, read from the main window's IndexedDB in pieces). Status adds `projectClients` / `vjloopClients`.
  2.0.9 Broadcast Link: a second server (`broadcastListen`, 127.0.0.1 only, 7360 by default, `--vp-broadcast-port`) that the
  tunnel reaches and that answers only under the link's secret key (`/<key>/overlay`, `/subtitle`, `/project`, `/vjloop`,
  `/media/<id>`, `/data/lyrics.*`, `/output/request`; 404 otherwise; no service worker). Its pages poll `/<key>/poll`
  (`ch=overlay|output`, `kind`, `id`, `since`; waits up to 20 s; `{seq, reset, msgs}`, `reset` = the latest state) instead
  of the event streams, which Cloudflare's quick tunnels do not carry; the 300 ms lyric re-sends go out at most once a
  second; a page that polled in the last 30 s counts, inside `clients` / `projectClients` / `vjloopClients` too (so the
  main window feeds it as any page), and its own counts are in `status.broadcast.viewers`. Page side (main script):
  `vpBcBase` (`/<key>` or ''), `vpOutPath` (the address without it: every page-kind test uses it, also `isVJOutput`),
  `vpBcPoll`; the 2.0 block's `.vpc` streaming fetches `vpBcBase + '/media/'`.
- `electron/broadcast.cjs` — Broadcast Link (2.0.9): runs Cloudflare's `cloudflared` (Apache 2.0; bundled in
  `resources\cloudflared` through `build.extraResources` from `vendor/cloudflared`, which `tools/cloudflared/get.mjs` fills
  with the pinned version, SHA-256 checked; the release workflow runs it; `vendor/` is git-ignored). A quick tunnel
  (`tunnel --url`, a new `*.trycloudflare.com` address each start, never started by itself) or the user's own tunnel
  (`tunnel run` with `TUNNEL_TOKEN`, a fixed hostname they point at `http://localhost:<port>`; reconnects at start if it
  was on). An empty config file of its own (`broadcast-cloudflared.yml`), so a user's `.cloudflared\config.yaml` cannot stop
  a quick tunnel. `broadcast.json` in the profile: `key` (20 characters, NEW LINK replaces it), `own`, `host`, `tokenEnc`
  (safeStorage / DPAPI), `on`, `pid` (a cloudflared left by a crash is stopped at the next start). IPC `broadcast:set`,
  `broadcast:new-link`, `broadcast:own` (main window only); `vpDesktop.broadcast`. UI: feature files `broadcast.js` /
  `broadcast.css` (`window.vpBroadcast`): the option goes under "Allow other computers" in the Lyrics Output, Subtitle
  Output and web Project / VJ Loop Output dialogs (wrappers on `renderOverlayStatus`, `vpSubPaint`, `vp20WebPaint`); the
  Lyrics Output dialog removes every `<p>` (1.4.2: "only what is needed"), so its text is in `div`s. OWN DOMAIN… shows
  only while the link is on. 2.0.10: also in Wireless Control (after `.vpc-note`, so only while it is on; wrapper on
  `vpcPaint`): each control link at `<link>/control/<key>` (`vpcStatus.keys`). The link server hands those requests,
  POSTs included, to `control.handleLink` (`overlay.setControlLink` in main.cjs; 404 while Wireless Control is off).
  2.0.15: Cloudflare publishes a quick link's address up to half a minute after "Registered tunnel connection" (before that:
  NXDOMAIN, or 530 / 1016 from its servers), so the link is `live` only when `/<key>/up` answers this run's own word through
  Cloudflare and its name servers know the host (`probe`; never through this computer's DNS, which would remember the "no such
  address"). `info().wait` says what it waits for (tunnel / address / internet); checked again every 20 s, a quick link that
  stops working is replaced (`renewed`: the dialogs say to copy it again). `tools/break-test/broadcast-unit.mjs` tests it
  without a tunnel (R12).
  2.0.20 Low bandwidth (`low` in `broadcast.json`, `broadcast:low`, `setLow`, the box in `broadcast.js`; feature file `low.js`, `window.vpLow`): over
  the link only, `/media/<id>` answers with a small WebM copy (`X-VP-Low`; 503 while it is being made, the page asks again), made by playing the
  loop once into a VideoEncoder (`vpWebm` writes the file) and kept in IndexedDB `VPresenterLow`; the open song's loops are made ahead. A loop that is
  small already, cannot be encoded, or is asked for while the window is minimized goes out as it is.
- `electron/vpcodec.cjs` + `vpcodec-preload.cjs` — VPCodec's own window (hidden, not closed, by CLOSE; it keeps
  converting) and its file writing: `<video folder>\vpcodecs\<name>.vpc` (written as `.part`, renamed when done), or
  `C:\Users\<name>\vPresenter\vpcodecs` when the `.part` file cannot be opened there (read-only, or Controlled folder access).
  2.0.14: the conversion is `vpcodec.exe` (`native/vpcodec`), run below normal priority; it streams the frames on stdout
  (messages: type byte, uint32 LE length, payload: `I` info JSON, `F` a frame, `H` header + frame table, `E` an error) and
  this file writes them, so Controlled folder access still judges vPresenter (`vp:codec-native`, `vp:codec-convert`,
  progress `vp:codec-progress`). Its path: `resources\vpcodec\vpcodec.exe` when packaged (`build.extraResources` from
  `vendor/vpcodec`), else `vendor/vpcodec` or cargo's `native/vpcodec/target/release`. A failed native job is aborted and
  begun again for the page's converter (`.job` `data-via`: `native`, `native-gpu`, `page`).
- `native/vpcodec` — VPCodec's converter in Rust (2.0.14): `decode.rs` (Media Foundation: the graphics chip's decoder
  through Direct3D 11 when it works, else software; NV12 out; frame rate from the packets' times, length from the packets
  when the header has none, as in fragmented MP4), `scale.rs` (tent-filter resize, YUV to RGB with the video's matrix and
  range, rotation), `bc1.rs` (BC1: principal axis + least-squares rounds; `encode_old` is the page's encoder, for `bench`),
  `main.rs` (`convert`, `bench <video> [--frames N] [--dump dir] [--sw] [--rgb]` for quality and speed against the old
  encoder). `node tools/vpcodec/build.mjs` builds it into `vendor/vpcodec` with its crates' licences
  (`THIRD-PARTY-LICENSES.txt`); the release workflow runs it (Rust is on the runner, MSVC). On the development machine
  Rust is the GNU toolchain in `%USERPROFILE%\.cargo\bin` (not on the PATH), and `windows` stays at 0.58: newer ones link
  through raw-dylib, which needs `as` / dlltool that the GNU toolchain lacks here.
- `electron/files.cjs` — the file manager: This PC (`'::pc'`: the Desktop folder, then every drive letter that answers,
  checked every 2 s while it or a folder on a drive is shown; types and labels from `Win32_LogicalDisk`, a USB hard disk is
  "external" (`MSFT_Disk` BusType 7); network drives are left out) and `C:\Users\<name>\vPresenter\Project` (one folder per
  playlist, made or renamed by `vp:fm-project`; those folders count as top folders, which the file manager never renames,
  deletes or drags); listing (items
  Windows hides are left out, from `dir /a:h`), watching, new folder, rename, delete (Recycle Bin), copy / move, and undo: a deleted item's token (`vp:fm-restore`) points at
  its `$R` item and `$I` record in the drive's `$Recycle.Bin\<SID>` (found right after `shell.trashItem` from the records that
  are new and name that path), `vp:fm-move-to` puts items at exact names, `vp:fm-rmdir` removes an empty new folder. Inside a
  folder given by the test switches (decided per item) Delete moves items to `fm-test-bin` in the profile instead (a
  stand-in SD card or USB stick: removed directly, as a real one has no Recycle Bin). Never changed from here: Windows, the program
  folders, ProgramData, AppData, a drive itself, the system items at a drive's top, and Users / the profile / Desktop /
  Documents / Downloads / Music / Pictures / Videos themselves. Test switches: `--vp-desktop-dir`, `--vp-project-dir`,
  `--vp-drives-dir` (its folders stand in for drives; "SD" or "USB" in a name = removable, "External" = external). With
  `--vp-desktop-dir` alone the DESKTOP side is that one folder (no drive list).
- `electron/screens.cjs` — Screen Output: the screens (`screen.getAllDisplays`: name, pixel size, refresh rate, which one
  has the controls) and an output window on a screen: no frame, not in the taskbar or Alt-Tab, not focusable, always on
  top, no rounded corners, exactly the screen's bounds (set again after 300 ms for screens with other scaling). When its
  screen goes away it is hidden (Windows would move it over the controls) and shown there again when it returns (same
  id, else same name); a size change is followed; the main window is moved off a screen that shows an output; a hidden
  one still counts for the close warning. Chromium times every window to the primary screen's refresh (measured: a
  window on the 75 Hz monitor ran at the laptop's 144 Hz), so a screen with another rate is marked in the menu.
  Test switch `--vp-test-screens`: three stand-in screens inside the main window's screen (real screen events are then
  ignored) and `vp:screens-test` (remove / add / resize / move-main / bounds).
- `electron/thumbs.cjs` + `thumbs-preload.cjs` — the file manager's thumbnails, made in a hidden helper window with its own
  process (Windows' `nativeImage.createThumbnailFromPath` blocks the thread that calls it for up to a second, and the main
  process also feeds OBS / vMix and the phones); .vpc loops are decoded there (DXT1, the frame a quarter in). It starts for the
  first thumbnail and closes after a minute without work; one that hangs (10 s) or crashes is replaced.
- `electron/control-rtc.cjs` + `control-rtc-preload.cjs` + `control-rtc.html` — Wireless Control's live preview: a hidden
  helper window (own process; a local page, as capture needs a secure page) captures Project Output, or the main window cropped
  to the stage (`chromeMediaSource: "tab"` with `getMediaSourceId`), crops it with insertable streams and sends it to each phone
  over WebRTC (no ICE servers; `WebRtcHideLocalIpsWithMdns` is off so phones get real addresses). Signalling: the phone POSTs
  its offer to `/<key>/rtc` and gets the answer. `control:rtc-stats` reports each connection (tests).
- `electron/control-server.cjs` + `control.html` — Wireless Control: its own server, only while it is on
  (`control.json` in the profile: on / off and the four secret link words), default port 7380 (next free;
  `--vp-control-port`), listening on the network (`--vp-control-host=127.0.0.1` keeps it on this computer, as tests
  do). Links `/<key>` (Full / Lyric / VJ Loop / Scrolling Control), one device each (held 2 minutes after it goes away), `/hello`,
  `/events` (state), `/cmd` (checked against the link), `/rtc` (the live preview's WebRTC offer / answer), `/preview` (JPEG
  stream of Project Output, or of the stage: the fallback for a phone without WebRTC),
  `/thumb/<id>`. 2.0.18: `/ask` (questions the main window answers: `onAsk` in main.cjs, `control:ask` / `control:answer`, `vpcAsk` in control.js;
  `ASKS` lists each link's: songs for all, presets for full / lyrics) and `/upload` (VJ loops from the device, full / vj only,
  `electron/control-uploads.cjs`: 4 MB pieces into `control-uploads` in the profile, read by the main window with `readUpload`, then deleted).
  A loop goes to the song that was open when its upload began (`vpcUps`), a song added from a phone is never opened by itself. Batch Y.
  2.0.10 over Broadcast Link (`handleLink`, the page gets `data-via="link"`): `/poll` (`?device=&since=`,
  long poll, `{v, state}` or `{released: why}`; a device let go is told at its next poll, `gone`) instead of `/events`,
  `/frame` (one JPEG, about 3 a second) instead of `/preview` and WebRTC (`/rtc` answers 404 over the link: its answer
  holds this computer's local addresses); a device that polled in the last 30 s is online (`devices[r].link`).
- `electron/updates.cjs` — updates, as vSplits does them: electron-updater reads the GitHub releases of
  aquilaBLTZR/ValPresent (`build.publish` in package.json writes `app-update.yml`; the release needs `latest.yml`,
  `vPresenter-Setup-<version>.exe` and its `.blockmap`, unrenamed). Checks 8 s after start and every 4 hours, downloads in
  the background (`%LOCALAPPDATA%\vpresenter-updater`), installs on Restart & Update (`quitAndInstall`, silent, opens
  again; `beforeInstall` lets the main window close without its warning) or at the next close. Only the packaged app; the
  portable .exe only links to the download page (`updatePage` in package.json). IPC `vp:update-*`, state sent as `vp:update`.
  Test switches: `--vp-update-feed=<url>` (a generic feed, also from the source folder) and `--vp-update-cache=<dir>`; a test
  copy never installs (no install on quit, Restart & Update only sets `installRequested`). 2.0.3: `update.json` in the profile
  (`auto`, default on: `autoDownload`; `skip`, a version; `remindAt`, 24 h after Remind Me Tomorrow); without `auto` a new
  version stays `available` until `vp:update-download`; `vp:update-prefs` sets them. With the feed only, `vp:update-test`
  (`reset`) goes back to before any check, so one test run can try both ways.
- `electron/preload.cjs` — `window.vpDesktop` bridge for the main window (overlay publish/status, text file, copy to
  clipboard, Project Output capture id for the operator's preview, Project Output fullscreen, window buttons, perf;
  2.0: `codecOpen`, `pathFor`, `readFile`, `web`, `files`, `control`, `gpu`, `setGpu`, `screens`, `update`; 2.0.9: `broadcast`).
- `electron/splash.html` — splash screen (960 × 375): the pictures `assets/splash/1-9.webp` (1920 × 750, from the brand
  kit's `2.0 Splash` zip; they share the same blue panel) in a random order, a new one fading in every 2 s, and a 7 s
  loading bar whose lines name what really starts (live checks on this PC: graphics chip, DXT1 for .vpc loops, H.264 /
  H.265 decoding; the shell sends `vpSplashInfo`: library songs, chip, Lyrics Output port, screens; the playlist from
  localStorage, read only).
- `assets/library/*.vplyrics` + `assets/library-index.js` — bundled lyrics library, imported from DHN Prompter.
  The app's search uses a third copy embedded in `index.html` (`window.VPRESENTER_LIBRARY`); all three must match.
  Refresh with the scripts in `tools/dhn-library` (see its README) — never hand-edit the embedded copy.
- `tools/visuals` — 2.0.11 Visuals: `flash.mjs` reads the flash clips into `flash.json`, `make-data.mjs` writes `visdata.js`,
  `fx-videos.mjs` the six effects as VJ loops (`assets/visuals`, 2.0.12).
- `.github/workflows/` — Windows build and GitHub Pages.
- `tools/break-test` — scripted event-scenario tests (`node tools/break-test/run.mjs`); report in `BREAK-TEST-1.4.md`.
  The overlay checks load it in headless Microsoft Edge (as OBS would), so they need Edge installed.
  On the development machine the 1.4.1 / 1.4.2 / 2.0 block is edited as separate files in `tools/break-test/.dev/feat`
  (git-ignored; `index.html` is the committed copy) and spliced in with `node inject.cjs` there.

## Commands
- `npm ci` then `npm start` — run the app.
- If `node_modules/electron/dist/electron.exe` is missing after install (npm skips install scripts),
  run `node node_modules/electron/install.js`.
- `npm run dist:win` — Windows NSIS installer into `dist/`.
- `node tools/vpcodec/build.mjs` — builds VPCodec's converter into `vendor/vpcodec` (needs Rust; the app falls back to the
  page's converter without it). `node tools/cloudflared/get.mjs` — Broadcast Link's cloudflared into `vendor/cloudflared`.

## Test data safety
`npm start` and the installed app (1.3 and 1.4 builds named `vpresenter`) use the SAME profile, `%APPDATA%\vpresenter`.
Anything that changes songs, loops or settings while testing must run with its own profile
(`--user-data-dir=...`, as `tools/break-test/run.mjs` does), never on that folder.
Use real lines from the bundled library for test text, never invented lyrics.
Test launches must not open on the user's primary screen or take focus: `run.mjs` loads
`tools/break-test/second-screen.cjs` with `electron -r <full path>` (a bare relative path does not load).
It also passes `--vp-splash-ms=0`, so a test start does not wait out the 7 s splash.
It also stops message boxes from showing (they are logged to `bt-dialogs.json` in the test profile).
Tests wait for the page with `ready()` (`bt.mjs`: loaded and started, up to 60 s), never a fixed time after a launch: on this
laptop a start takes 4 to 14 s.
Test launches also use their own overlay port (`--vp-overlay-port`, 7391+), never the default 7350, and pass
`--vp-text-dir` inside the test profile so Lyrics Output's OBS text file never lands in the user's Documents.
Do not turn on "Allow other computers" in tests: listening on the network makes Windows Firewall ask the user.
For the same reason tests pass `--vp-control-host=127.0.0.1` (Wireless Control on this computer only) and their own
`--vp-control-port`. They also pass `--vp-desktop-dir`, `--vp-project-dir` and `--vp-drives-dir` inside the test profile, so
the file manager never touches the user's Desktop, Documents or drives (deletes there go to `fm-test-bin` in the test profile, never the Recycle Bin).
And `--vp-test-screens`: Screen Output only sees stand-in screens inside the test screen, so no real screen is covered.
And `--vp-update-feed` / `--vp-update-cache`: updates come from a stand-in feed on this computer (`updatefeed.mjs`, filler bytes,
never an installer) into the test profile, never `%LOCALAPPDATA%\vpresenter-updater`, and a test copy never installs.
And `--vp-broadcast-test` with their own `--vp-broadcast-port` (run.mjs 7481, batch O 7482, batch N 7483): Broadcast Link's
link is then a stand-in on this computer and no tunnel is opened (a real one publishes the outputs on the internet: only
by hand, with the user's OK, in a dev copy with test lines from the bundled library).
Tests run the source folder, not the packaged build (`dist/win-unpacked`): `second-screen.cjs` is loaded with
`electron -r`, which the packaged exe is not started with.

## Versioning
Version strings to bump for a release: `package.json` (`version`, `build.productName`, `build.nsis.shortcutName`)
and `package-lock.json` (use `npm version X.Y.Z --no-git-tag-version`); `index.html` (`<title>`, `.brand`,
`VP_VERSION`, changelog at the top of the main script); `electron/splash.html`;
`.github/workflows/build-windows.yml` (branch, workflow and artifact names; the tag, release title and installer name
follow package.json's version). The splash pictures `assets/splash/*.webp` have the
version number in the picture; new ones come from the brand kit (`D:\MCGI\VPRESENTER\BRAND KIT`).
Branches are per version (`vpresenter-1.3`, `vpresenter-1.4`, `vpresenter-2.0`).

Do NOT rename the storage keys when bumping (localStorage `vp-html-1.3-v1`, `vp-guide-seen-1.3`, `vp-files-2.0`, `vp-pm-2.0`, `vp-walk-2.0`,
IndexedDB name, BroadcastChannels): users would lose their songs, loops and settings on upgrade.

Pushing to the version branch triggers the release workflow, which publishes a GitHub Release.
Installed copies (2.0 and later) update themselves from the latest release: every build that should reach them needs a
higher version (`npm version X.Y.Z --no-git-tag-version`; the same version again is not offered), and its "What's new" is
`RELEASE-NOTES.md` (the release text, shown in the update window). The workflow marks the release as latest
(`make_latest`): a later release from an older branch without `latest.yml` would break the update check.

Log changes in the changelog comment at the top of the main `<script>` in `index.html`.

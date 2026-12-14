# VPresenter

Electron desktop presentation / VJ app (lyrics presenter for MCGI music ministry).

## Layout
- `index.html` — the whole app (single large file, ~2.9 MB with the embedded library: UI, styles, logic).
  The 1.4.1 features (presets, letter previews, icons, light-mode contrast, VJ loop tools, VJ LAYERS, keyboard shortcuts)
  are one block just before `</body>`, between `<!-- VP141 BEGIN -->` and `<!-- VP141 END -->` (`#vp141Css`, `#vp141`).
  It runs after the main script and wraps main-script functions through `window.fn = wrapper(orig)` (top-level function
  declarations are global properties, so calls inside the main script reach the wrapper). Wrappers do NOT reach code that
  runs at main-script startup or listeners registered by function reference; those need a change in the main script itself
  (e.g. `pruneLyricMap` keeps `'@col:'` lyric links). Keys go through
  `window.vpKeyDispatch` (command registry `VPK`, bindings in `S.keys` as differences from the defaults);
  layers state is `S.vjLayout` + `S.comp` (also saved per song in `settings.comp`), sent to Project Output as `vp-layers`.
  SINGLE and LAYERS are exclusive. In LAYERS (`body.vp-layers-mode`) the layer grid (`#vpDeck`) replaces the loop grid in the
  VJ panel, `.main` spans the full width so that panel runs along the bottom from the left edge to the lyrics (which keep
  their bottom-right place), and playlist / settings / stage sit above it. The main script sizes the stage from `.main`'s
  own box, so `.main` must keep a real box (no `display: contents`). A lyric linked to a whole column stores
  `'@col:<colId>'` (`S.comp.colIds`) in the same lyric map as loop ids.
- `electron/main.cjs` — desktop shell: splash window, maximized main window, and the one
  allowed pop-out window (`?output=1` Project Output). All other popups are denied.
  Also: only one VPresenter at a time (single-instance lock, plus a startup check that refuses to open while an older
  `VPresenter 1.x.exe` without the lock is running), auto-reload of a crashed window (main and output share one renderer process),
  covered windows keep drawing (`CalculateNativeWinOcclusion` off, so OBS capture of a covered Project Output does not freeze),
  and a warning before closing the main window while an output window is open or an overlay is connected.
- `electron/overlay-server.cjs` — lyrics overlay for OBS / vMix (OVERLAY OUTPUT; it replaced Chroma Output in 1.4):
  a read-only local web server, `http://127.0.0.1:7350/overlay` by default (next free port if busy;
  `--vp-overlay-port=N` overrides). It serves `index.html`, which sees that address and runs as a transparent,
  lyrics-only output fed by Server-Sent Events. "Allow other computers" (`overlay.json` in the profile) listens on the network.
- `electron/preload.cjs` — `window.vpDesktop` bridge for the main window (overlay publish/status, copy to clipboard).
- `electron/splash.html` — splash screen.
- `assets/library/*.vplyrics` + `assets/library-index.js` — bundled lyrics library, imported from DHN Prompter.
  The app's search uses a third copy embedded in `index.html` (`window.VPRESENTER_LIBRARY`); all three must match.
  Refresh with the scripts in `tools/dhn-library` (see its README) — never hand-edit the embedded copy.
- `assets/guide/1-10.webp` — starting-guide slides.
- `.github/workflows/` — Windows build and GitHub Pages.
- `tools/break-test` — scripted event-scenario tests (`node tools/break-test/run.mjs`); report in `BREAK-TEST-1.4.md`.
  The overlay checks load it in headless Microsoft Edge (as OBS would), so they need Edge installed.

## Commands
- `npm ci` then `npm start` — run the app.
- If `node_modules/electron/dist/electron.exe` is missing after install (npm skips install scripts),
  run `node node_modules/electron/install.js`.
- `npm run dist:win` — Windows NSIS installer into `dist/`.

## Test data safety
`npm start` and the installed app (1.3 and 1.4 builds named `vpresenter`) use the SAME profile, `%APPDATA%\vpresenter`.
Anything that changes songs, loops or settings while testing must run with its own profile
(`--user-data-dir=...`, as `tools/break-test/run.mjs` does), never on that folder.
Use real lines from the bundled library for test text, never invented lyrics.
Test launches must not open on the user's primary screen or take focus: `run.mjs` loads
`tools/break-test/second-screen.cjs` with `electron -r <full path>` (a bare relative path does not load).
It also stops message boxes from showing (they are logged to `bt-dialogs.json` in the test profile).
Test launches also use their own overlay port (`--vp-overlay-port`, 7391+), never the default 7350.
Do not turn on "Allow other computers" in tests: listening on the network makes Windows Firewall ask the user.

## Versioning
Version strings to bump for a release: `package.json` (`version`, `build.productName`, `build.nsis.shortcutName`)
and `package-lock.json` (use `npm version X.Y.Z --no-git-tag-version`); `index.html` (`<title>`, `.brand`,
`#vpGuide` aria-label, `VP_VERSION`, changelog at the top of the main script); `electron/splash.html`;
`.github/workflows/build-windows.yml` (branch, file names, tag). The splash image `assets/splash.png` has the
version number in the picture; a new one comes from the brand kit (`D:\MCGI\VPRESENTER\BRAND KIT`).
Branches are per version (`vpresenter-1.3`, `vpresenter-1.4`).

Do NOT rename the storage keys when bumping (localStorage `vp-html-1.3-v1`, `vp-guide-seen-1.3`, IndexedDB name,
BroadcastChannels): users would lose their songs, loops and settings on upgrade.

Pushing to the version branch triggers the release workflow, which publishes a GitHub Release.

Log changes in the changelog comment at the top of the main `<script>` in `index.html`.

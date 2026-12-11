# VPresenter

Electron desktop presentation / VJ app (lyrics presenter for MCGI music ministry).

## Layout
- `index.html` — the whole app (single large file, ~770 KB: UI, styles, logic).
- `electron/main.cjs` — desktop shell: splash window, maximized main window, and the two
  allowed pop-out windows (`?output=1` projector output, `?chroma=1` chroma output). All other popups are denied.
- `electron/splash.html` — splash screen.
- `assets/library/*.vplyrics` + `assets/library-index.js` — bundled lyrics library, imported from DHN Prompter.
  The app's search uses a third copy embedded in `index.html` (`window.VPRESENTER_LIBRARY`); all three must match.
  Refresh with the scripts in `tools/dhn-library` (see its README) — never hand-edit the embedded copy.
- `assets/guide/1-10.webp` — starting-guide slides.
- `.github/workflows/` — Windows build and GitHub Pages.

## Commands
- `npm ci` then `npm start` — run the app.
- If `node_modules/electron/dist/electron.exe` is missing after install (npm skips install scripts),
  run `node node_modules/electron/install.js`.
- `npm run dist:win` — Windows NSIS installer into `dist/`.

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

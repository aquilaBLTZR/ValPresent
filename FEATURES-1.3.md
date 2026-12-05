# VPresenter 1.3 — feature baseline

Compiled from the 1.3 source (`index.html` in-file changelog, UI, shortcut guide) and git history.
Last 1.3 commit: `4290075` (2026-11-28). `package.json` version 1.3.0. Branch for next release: `vpresenter-1.4`.

## App & packaging
- Windows desktop app (Electron 44), NSIS installer, desktop/Start-menu shortcut "VPresenter 1.3".
- Splash screen, then maximized main window. App fills the whole window.
- 10-slide starting guide (`assets/guide`).
- GitHub Actions: Windows installer build → GitHub Release (zip + exe); GitHub Pages web version.
- Data isolated from 1.2 (own localStorage key, IndexedDB, BroadcastChannels).

## Playlist & songs
- PLAYLIST & PROJECT panel; right-click a song to edit or delete.
- Bundled lyrics library: **370 songs** (`.vplyrics`), opened with Load Songs / Add Songs.
- New Song / Text Editor: paste, IMPORT .TXT, AUTO-SEPARATE, REMOVE MARKERS (Verse/Chorus/Bridge…), Save song.
- Files: `.vplyrics` (lyrics), `.vpsong` (full song package incl. settings and VJ loops, up to 10 GB).
- Songs get a locked title line and standard closing lines.

## Lyrics control
- Up/Down = previous/next live lyric; click a lyric to make it live.
- Z / X = show / hide lyrics (hidden at startup). Orange "pending" indicator during transitions.
- Lyrics view: LIST or GRID (16:9 frame stills, FreeShow/ProPresenter-style).
- Selection without going live: right-click, Ctrl+Click, Shift+Click (range).
- Edit in place: drag to move, Ctrl+drag to duplicate, Ctrl+C/X/V, Ctrl+D, Ctrl+A, Ctrl+Z undo, Esc.
  On-screen COPY / CUT / PASTE / DUPLICATE buttons. Edits update the real song text.

## Lyric styling (LYRICS SETTINGS)
- Fonts: Allura, Arial, Cinzel, Dancing Script, Georgia, Great Vibes, Inter, Montserrat, Playfair Display,
  Poppins, Roboto, Tangerine, Times New Roman.
- Bold, italic, outline stroke, drop shadow, colour palette + custom colour, GRADIENT on/off.
- Size slider, X/Y position sliders, CENTER POSITION; all synced to the output.
- Transition-in / Movement / Transition-out, each with its own ms slider
  (e.g. STILL, ZOOM IN, ZOOM OUT, ASCEND, DESCEND, POP, BLUR; continuous slow zoom per line).
- Per-song lyric styling.

## VJ loops
- Up to 10 loops, keys 1–9 and 0. ＋ ADD LOOP / ADD FOLDER (folder groups) / drag-drop MP4 or MOV.
- Formats: .mp4, .mov, .vpc (VPCodec, GPU/DXT1). Up to 1 GB per loop.
- Built-in VPCodec converter (MP4/MOV → .vpc).
- Multiview tile grid; green border = live loop; right-click to delete.
- VJ transitions: FADE, CUT, F-T-B (Q/W/E). Duration presets 300 / 500 / 1000 ms (A/S/D), editable.
- Drag a loop onto a lyric: the loop switches when that lyric is shown; dimmed thumbnail badge on the lyric.
  Saved per song.
- VJ LOOP SIZE & POSITION: visual placement editor (8 handles, snap guides, Shift/Alt, px fields, nudge,
  presets, Fill/Fit/Stretch, proportion lock). Applies to all loops.

## Output
- PROJECT OUTPUT (Shift+F): separate output window, no header.
- CHROMA OUTPUT (Shift+G): keyable output.
- OUTPUT SETTINGS: resolution presets + custom; lyric size scales with output width (4K/LED-safe).
- Pop-up-blocked banner with TRY AGAIN.

## Interface
- UI LOOK (eye button): Dark (default), Classic navy, Light, Custom (colour wheel + shade).
- Resizable panels with thin splitters; sizes remembered.
- SHORTCUTS guide (Shift+S). Shift+D = add a song; Enter = save song and close editor.

## Known gaps / housekeeping for 1.4
- README.md still describes the old "ValPresent Beta" browser prototype.
- In-file changelog header still says "1.3 TEST"; `VP_VERSION` constant is '1.3.0'.
- Version strings to bump: `package.json` version, productName, shortcutName; `<title>`; `VP_VERSION`.

# VPresenter

Lyrics presenter and VJ software for MCGI Productions — a Windows desktop app (Electron).

Current version: **1.4.0** (in development on branch `vpresenter-1.4`). Full 1.3 feature list: [FEATURES-1.3.md](FEATURES-1.3.md).

## What it does
- **Songs** — playlist, built-in library from DHN Prompter (536 songs + 949 translations; see `tools/dhn-library`), text editor with Auto-separate, Remove Markers and .txt import.
  Save/load lyrics as `.vplyrics` or whole songs (settings + loops) as `.vpsong`.
- **Lyrics** — show, hide and step through lines live; List or Grid (16:9 stills) view; select, move, copy, paste and undo lines in place.
- **Styling** — 13 fonts, outline, shadow, gradient, colours, size and position; separate entrance, movement and exit animations with their own speeds,
  previewed on a letter while hovered. 50 style presets and 50 animation presets (speed set separately).
- **VJ loops** — up to 50 loops per song (MP4, MOV, `.vpc`) up to 1 GB each, built-in VPCodec converter, Fade / Cut / Fade-to-black transitions,
  loops assigned to lyric lines, multi-select, drag to reorder, and a visual size/position editor.
- **VJ LAYERS** — a Resolume-style composition: layers with blend modes, opacity, bypass and solo; columns of clip slots;
  drag loops into slots; one composition per song. SINGLE (one loop at a time) stays the classic layout.
- **Output** — Project Output window, lyrics overlay for OBS / vMix, resolution presets and custom sizes (4K / LED-safe text scaling).
- **Look** — Dark, Classic, Light or Custom theme; resizable panels; 10-slide starting guide.

## Keyboard
Defaults below. Every shortcut can be changed in Keyboard Customization (Shift+S) or with MAP MODE (click a control, press a key).

| Key | Action |
| --- | --- |
| ↑ / ↓ | Previous / next lyric |
| Z / X | Show / hide lyrics |
| 1–9, 0 | VJ loop 1–10 (SINGLE) · play column 1–10 (LAYERS) |
| Q / W / E | FADE / CUT / F-T-B |
| A / S / D | Transition duration preset |
| Shift+F / Shift+G | Project Output / Overlay Output (OBS / vMix) |
| Shift+D | Add a song |
| Shift+S | Keyboard Customization |
| Shift+L | Switch SINGLE / LAYERS |
| Shift+1–0 | LAYERS: play the clip in column 1–10 on the selected layer |
| Alt+1–8 | LAYERS: select layer 1–8 (Ctrl+↑ / ↓ select the layer above / below) |
| Ctrl+← / → | LAYERS: selected layer opacity −10 % / +10 % |
| B / N | LAYERS: bypass / solo the selected layer |
| Del / Shift+Del | LAYERS: clear the selected layer / all layers |
| Ctrl+C / X / V / D / A / Z | Copy / cut / paste / duplicate / select all / undo lyrics |

## Development
```
npm ci
npm start
```
If `node_modules/electron/dist/electron.exe` is missing after `npm ci` (npm skipped install scripts), run
`node node_modules/electron/install.js`.

Build the Windows installer locally with `npm run dist:win` (output in `dist/`).

## Releases
`.github/workflows/build-windows.yml` builds the installer on every push to `vpresenter-1.4` and publishes it as the
GitHub Release `v1.4.0` (zip + exe). `.github/workflows/pages.yml` deploys the repository root to GitHub Pages.

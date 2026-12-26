# vPresenter

Lyrics presenter and VJ software for MCGI Productions — a Windows desktop app (Electron).

Current version: **2.0.0** (in development on branch `vpresenter-2.0`). Full 1.3 feature list: [FEATURES-1.3.md](FEATURES-1.3.md).

## What it does
- **Songs** — playlist, built-in library from DHN Prompter (536 songs + 949 translations; see `tools/dhn-library`), text editor with Auto-separate, Remove Markers and .txt import.
  Save/load lyrics with their look and animation as `.vplyrics`, or whole songs (every setting, loops, layers and layout) as `.vpsong`.
- **Playlist Manager** — the first thing vPresenter shows each time it opens: a window in the middle with every playlist
  (its first song's first line and loop picture, move the pointer across it to see its songs; its aspect ratio), search by
  playlist or song, sort, grid or list. Double-click or OPEN to open one, NEW PLAYLIST to start one (name and aspect
  ratio; a new vPresenter starts with no playlist, so this is the first step), IMPORT… for a `.vplibrary` file; right-click a playlist to rename, duplicate, save or delete it. The books icon
  next to PLAYLIST, File > Playlist Manager… and Shift+P bring it back.
- **Aspect ratio per playlist** — the output size in Output Settings (and Stretch to Fill) belongs to the open playlist, so a
  Square LED playlist stays square while the others keep 16:9.
- **vPresenter Library** — several playlists; right-click the books icon next to PLAYLIST for the short list: ADD PLAYLIST,
  click a playlist to open it, right-click to save it as one `.vplibrary` file or delete it, double-click its name to rename it.
- **Lyrics** — show, hide and step through lines live; hidden lyrics stay on your own stage at 30%, and can show by themselves on the next lyric (the icon after HIDE); List or Grid (16:9 stills) view; select, move, copy, paste and undo lines in place.
- **Styling** — 13 fonts, outline, shadow, gradient, colours, size and position; separate entrance, movement and exit animations with their own speeds,
  previewed on a letter while hovered. 100 style presets and 80 animation presets (speed set separately), plus your own in My Presets (the star), in their own
  Presets column next to Lyrics Settings on a wide window (inside Lyrics Settings on a narrow one). Drag a preset onto a
  lyric to use it from that lyric on (medleys).
- **VJ loops** — up to 50 loops per song (MP4, MOV, `.vpc`) up to 1 GB each, built-in VPCodec converter (its own window that keeps converting when closed;
  files go to a `vpcodecs` folder next to each video, with ADD TO VJ LOOPS), Fade / Cut / Fade-to-black transitions,
  loops assigned to lyric lines, multi-select, drag to reorder, and a visual size/position editor.
- **VJ LAYERS** — a Resolume-style composition: layers with blend modes, opacity, bypass and solo; columns of clip slots;
  drag loops into slots; one composition per song. A playlist starts in SINGLE (one loop at a time); LAYERS asks first, in a
  small box next to the click, and then stays on in that playlist (SINGLE comes back only in another or a new playlist).
- **Effects** (VJ LAYERS) — the file manager's EFFECTS tab: 34 effects (Chroma Key with an eyedropper, Luma Key, Shape Mask,
  Invert, Brightness / Contrast, Hue / Saturation, Colorize, Duotone, Black & White, Posterize, Blur, Glow, Zoom Blur,
  Sharpen, Transform, Mirror, Kaleidoscope, Tile, Wave, Twirl, Shake, Pixelate, RGB Split, Edge Detect, Vignette, Film Grain,
  Scanlines, Trails, Strobe, Pulse and more). Drag one onto a clip (or right-click a clip > Add effect…); its settings show
  in Effects Settings under the layers and stay with that clip when it is moved or copied. The FX mark on a clip switches
  its effects off and on. Flash, Blackout and Strobe
  cover the VJ picture (keys and MIDI; under the lyrics). MY EFFECTS, in the same tab, holds your own overlay videos (light
  leaks, particles, flashes on black): dragged onto a clip, one goes on a layer above it, blended with Screen.
- **Output** — Project Output window, VJ Loop Output (the loop only, no lyrics), Chroma Output (lyrics on a flat key colour, with
  Subtitle Mode in its colour square), Lyrics Output for OBS / vMix (transparent browser source in the lyric's own look),
  Subtitle Output (a second browser source, always Arial with a hard drop shadow, plus the vMix data source, a vMix title
  that fades between lines and the OBS text file), Project Output and VJ Loop Output as browser sources too (the globe in the
  Output menu; Alpha output makes them see-through where no picture is, such as keyed parts), Project Output and VJ Loop Output straight on a screen (Output > Project Output to Screen, like vMix's
  External Output and OBS's Fullscreen Projector: no window around it, no mouse pointer, and back by itself when an LED
  processor or cable drops the signal; Stretch to Fill for an LED wall of another shape, such as a square one), resolution
  presets and custom sizes (4K / LED-safe text scaling).
- **File manager** — under the playlist, Lyrics Settings and Presets, half the window high (drag its top edge to change it; in LAYERS at the bottom left, beside the VJ layers): DESKTOP shows This PC, your
  Desktop and every drive (C:, D:, and any SSD, hard disk, USB stick or SD card as soon as it is plugged in; all kept up
  to date; Windows and program folders are never changed from here), and the open playlist's own folder (its tab carries the playlist's name: every playlist has its own folder in
  vPresenter\Project in your user folder (C:\Users\<name>), renamed with the playlist and kept when the playlist is deleted), one at a time or side by side (drag the line between them to give either side more room), as icons
  (each side has a List and an Icons button) as thumbnails (pictures, videos and .vpc loops show what is in them; Small, Medium and Large icons, Ctrl + mouse wheel)
  or as a list (the default) whose folders open in place (double-click; rest the pointer on a video to see it bigger; back in icons it
  opens the folder you were working in), with Explorer's keys and right-click menu, a selection box
  (drag over items; several selected files are dragged from anywhere on their rows) and Undo / Redo (Ctrl+Z / Ctrl+Y) for new folder, rename, move, copy and delete. Drag videos, songs
  and playlists from it, or from Explorer, straight into vPresenter.
- **Wireless Control** — phones, tablets or other computers on the same network control vPresenter from a link (Control
  menu): Full Control, Lyric Control and VJ Loop Control, one device each, all with playlists, songs and a live preview of
  Project Output (video at 30 frames a second over the local network). The page fits the phone's screen, so PREV / NEXT
  never move, and the live lyric stays in the middle of the list (as it does in the app), with the next lines below it.
- **MIDI shortcuts** — Settings > MIDI Shortcuts: confirm the controller, then LEARN any command (pads, buttons, toggles,
  foot switches, faders, knobs and encoders); faders set the layer opacity. Its MIDI MAP MODE button: click a control on screen, then
  press a pad or move a fader to assign it. On / off commands (Flash, Blackout, bypass, solo…) follow the control: Press
  runs once per press, Hold is on while the pad is held (a manual flash: LEARN, then keep the pad down for a moment; Flash
  is Hold by default), Toggle follows the control's own on / off, a fader switches past the middle. "Layer N: effects while
  held" makes a layer's effects show only while its pad is held (or its toggle / fader is on). A Program Change runs the command it is set to; one set to nothing plays the column (LAYERS) or
  VJ loop (SINGLE) of its number.
- **Graphics** — on laptops with two graphics chips vPresenter draws on the faster one (Settings > High-Performance
  Graphics). The web versions of Project Output and VJ Loop Output stream .vpc loops and pace them to the browser
  source's own frame timing, for smoother playback in vMix and OBS.
- **Menus** — File / Edit / Output / Control / Settings / Show / Walkthrough / Help menu bar with its own minimize / maximize / close buttons; Show > Performance Check
  shows the CPU, RAM and VRAM vPresenter uses and its frames per second.
- **Look** — Dark, Classic, Light or Custom theme; resizable panels.
- **Walkthrough** — a hands-on run-through inside the real app, in the Walkthrough menu. The Basic Walkthrough (started when
  vPresenter opens, until it is finished) runs one song from start to finish: a new playlist, a song from the library,
  the file manager and a VJ loop dragged from it, Project Output, going live, the lyric keys, a look, and saving the song, lyrics and playlist. The Full Walkthrough covers
  every feature, chapter by chapter. A spotlight shows one part at a time and you do each thing yourself; skip it at any time.
- **Updates** — the installed app tells you when a new version is out, downloads it in the background and installs it when
  you click Restart & Update (or the next time you close it); it never restarts by itself. Help > Check for Updates. With
  "Update automatically" off (a checkbox in the update window, or Settings > Update Automatically) a new version is shown
  first: Download Now, Remind Me Tomorrow or Skip This Version. When a download is ready the update window opens again.

## Keyboard
Defaults below. Every shortcut can be changed in Keyboard Customization (Shift+S) or with MAP MODE (click a control, press a key).

| Key | Action |
| --- | --- |
| ↑ / ↓ | Previous / next lyric |
| Z / X | Show / hide lyrics |
| 1–9, 0 | VJ loop 1–10 (SINGLE) · play column 1–10 (LAYERS) |
| Q / W / E | FADE / CUT / F-T-B |
| A / S / D | Transition duration preset |
| Shift+F / Shift+G | Project Output / Lyrics Output (OBS / vMix) |
| F11 | Full screen (desktop app) |
| Shift+D | Add a song |
| Shift+P | Playlist Manager |
| Shift+S | Keyboard Customization |
| Shift+L | Switch to LAYERS (asks; it then stays on in the playlist) |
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
`.github/workflows/build-windows.yml` builds the installer on every push to `vpresenter-2.0` and publishes it as the
GitHub Release `v<version>` (from package.json), with the zip for a first install and `latest.yml`, `vPresenter-Setup-<version>.exe`
and its `.blockmap` for the installed copies' updates. Raise the version for every build that should reach them; the
release text (and the app's "What's new") is `RELEASE-NOTES.md`. `.github/workflows/pages.yml` deploys the repository root to GitHub Pages.

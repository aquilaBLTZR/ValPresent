# vPresenter break tests

Scripted "try to break it" tests based on things that happen at real events: key mashing during
transitions, editing the live song, outputs closed and reopened mid-show, corrupt files, a crashed
window, a double-clicked shortcut. The full findings and fixes are in `BREAK-TEST-1.4.md` at the repo root.

## Run

```powershell
node tools/break-test/run.mjs
```

Run a subset with batch letters: `node tools/break-test/run.mjs A C`.

`run.mjs` starts the app from this checkout with its **own throw-away profile** (`tools/break-test/.profile`,
wiped at every run) and a debugging port (9333), runs the batches, then closes the app. Lyrics Output's OBS text file goes
into that profile too (`--vp-text-dir`), never into Documents. Results go to
`tools/break-test/results/`. The batch scripts refuse to run on their own (without `run.mjs`).
The app's lyrics overlay listens on port 7391 during the tests (`--vp-overlay-port`), not the default 7350.
Wireless Control listens on 127.0.0.1:7385 only (`--vp-control-host`, `--vp-control-port`), so Windows Firewall never asks,
and the file manager's Desktop and Project folders are `fm-desktop` and `fm-project` in the test profile
(`--vp-desktop-dir`, `--vp-project-dir`), and its drives are the folders in `fm-drives` (`--vp-drives-dir`), never your
Desktop, Documents or drives.

All test windows open on a screen other than the primary one and do not take keyboard focus
(`second-screen.cjs`, loaded with `electron -r`), so you can keep working on the main screen. The main window takes the
left part of that screen and the outputs sit in a column on the right. Check G8 briefly slides the outputs under the
main window (`cover.ps1`, without taking focus) to test that covered outputs keep drawing.
Message boxes are not shown either (they would take focus): `second-screen.cjs` writes them to `bt-dialogs.json` in the
test profile and answers with the default button.

The lyrics overlay (OBS / vMix) is loaded the way OBS loads it: in a separate browser, here **Microsoft Edge in headless
mode** (`overlay.mjs`, own throw-away profile `tools/break-test/.overlay-browser`), so nothing opens on screen.
When two pages run at once (Lyrics Output and Subtitle Output), `openWindow` gives each its own window: a second tab in
one window is a hidden page, and the browser pauses its animations.
Batch O starts its own VPresenter (profile `tools/break-test/.profile-overlay`, ports 9335 and 7392) because it closes
and reopens the app. Batch N does too (profile `tools/break-test/.profile-start`, ports 9337, 7393 and 7386), to test
the Playlist Manager on a real first start, a reload, a crash and a new start.
Close any older VPresenter (1.3 or earlier) first: 1.4 refuses to start while one is open.

Some checks sample a transition at a fixed moment. With another heavy program running (e.g. video editing), one of them
can fail now and then (a different one each time); run that batch again before treating it as a bug.

The batches of one run share one app, and each starts from what the one before left. G expects D or F before it: right after
Q (which ends in LAYERS) G7 and G8 fail, on 2.0.14 too. V minimizes the main window for V7 and brings it back
(`second-screen.cjs` does that on "maximize", without taking the focus); it says so if that fails, and the batches after it
would then run minimized.

**Never** point these scripts at a normal VPresenter profile: they replace the playlist and add and delete VJ loops.
The installed app and `npm start` both use `%APPDATA%\vpresenter`.

Test songs come from the app's own library (LAHAT NG BAGAY, HIMNO #000 - DOXOLOGIA, MILLENIAL REIGN, …).
Test VJ loops are small MP4 clips recorded inside the app, so no video files are needed.

## Batches

| Batch | Covers |
|---|---|
| A | Keyboard and playlist: key mashing, hide/show spam, Space/Enter on focused buttons, editing/deleting the live song, typing in search and editor, 473-line song, long lines |
| B | Saving and files: big playlist, corrupt or malformed saved data, extreme `.vplyrics` values, `.vpsong`/`.vplyrics` round trips, bundled library file, `.txt` import with CRLF/BOM |
| C | Project Output and the overlay: sync, double open, close/reopen while hidden, main window restart, song switch, X (hide) at awkward moments (during a line change, a long entry, Down while fading, subtitle mode with Subtitle Output open, after a main window restart) |
| D | VJ loops: rapid switching, interrupted fade-to-black, deleting the live loop, corrupt/fake/empty MP4, 51st loop, per-song loops, with output open |
| F | Library search with odd characters, editor guards, controls at 900×600 and 1366×768 |
| G | Fix checks: live-song edits, settings kept across restart, hidden state after restart, renderer crash recovery, output keeps drawing while covered |
| H | Transitions and REVEAL: every transition with FULL / WORD / CHARACTER in and out, pieces placed on the real letters, interrupted and mashed transitions, X/Z and style changes mid-reveal, saved/per-song/.vpsong settings, Project Output and the overlay (Gotham keeps FULL), no jump when a piece line comes to rest or starts to leave (glow / outline included), every lyric animation on the compositor, italic / script / gradient letters not cropped when a line splits (H15) |
| I | 1.4.1 features: style and animation presets (100 style looks with 25 more typefaces, 80 animations, one IN / OUT speed slider, big preset view), letter previews only while hovered, icon buttons (all different, Output settings a gear), light-mode contrast (4.5:1 on every control), 50 loops, loop multi-select / right-click menu / drag reorder / delete all, VJ LAYERS (SINGLE / LAYERS exclusive, deck along the bottom left of the lyrics, columns and clips on Project Output, blend / opacity / bypass / solo, slot strips and picker, empty slot fades the layer out, video files dropped on slots, slot drags, columns linked to lyrics in both modes, per-song compositions, restart), operator's preview of Project Output on the stage (cropped to the output picture, same stage box as without it), Project Output fullscreen at full resolution while previewed, fixed-size square layer slots and VPCODEC in LAYERS, moving layers and columns by dragging, layer height, RESET, undo / redo of layer changes and lyric edits (Ctrl+Z / Ctrl+Y), the transition editor above Font, lyric keys from any focused control, reveal in / out under the speed slider, yellow MAP MODE marks, .vpc loops played from a worker (and its fallback), keyboard shortcuts (defaults, editor, conflicts, reserved keys, presets, LAYERS keys, map mode with area highlight and key confirmation) |
| J | 1.4.2 features: the menu bar (words, top-down menus and submenus, triangle rule, keyboard, commands, MAP MODE on menu commands, "are you sure" boxes for deleting a song or playlist), window buttons, the VPresenter Library (add, switch, reload, `.vplibrary` save / load, delete and loop cleanup), `.vpsong` layout and presets, `.vplyrics` preset and animation, Chroma Output (colours, follows the lyrics, does not save) and its Subtitle mode (Arial, hard drop shadow), Lyrics Output and Subtitle Output side by side (two pages, own looks, own counts), the trimmed Lyrics Output window, Subtitle Output data for vMix (JSON / XML / text), the vMix title and the OBS text file, VJ Loop Output (loop only, LAYERS, not taken for Project Output), Performance Check, light mode |
| K | 2.0 features: name and version, VPCodec in its own window (keeps converting while closed, `vpcodecs` folder next to each video, ADD ALL TO VJ LOOPS), real file drops from Explorer (video on the VJ panel and on a layer slot, a dropped `.txt` does nothing), Project Output and VJ Loop Output as web pages (headless Edge), the file manager (Desktop listing, keys, new folder, Desktop to Project copy and move inside Project, watcher, rename, delete with confirm, folder dragged into the app with the converted `.vpc` preferred), Wireless Control (two headless Edge "phones": connect, commands, song switch, one device per link and one link per device, Lyric Control refuses VJ commands, disconnect, new link, off), MIDI shortcuts with a test controller (detect and confirm, note, CC button, CC toggle, program change, encoder direction, other controller ignored, conflicts, fader and pitch-bend opacity, Escape); the phones' live video preview (about 30 frames a second) and its picture-stream fallback; the phone page at a phone's size (never scrolls, compact rows, live line in the middle) |
| L | 2.0 fixes: the file manager's LIST view (columns, sort, folders opened in place, Right / Left, new folder in a row, the watcher in an open folder, each side's own view), its LAYERS place (bottom left, the layers the widest, splitter up to 30%, hidden rail), High-Performance Graphics (the faster chip by default, the Settings item writes `gpu.json` in the test profile, Performance Check names the chip), MIDI MAP MODE (test controller: pad, fader on a layer's opacity, Backspace, no controller chosen, the MIDI Shortcuts button, no Settings item), web VJ Loop Output with `.vpc` loops in headless Edge (streamed, paced, kept for switching back, a new page starts on the current loop), and the DESKTOP side's drive list with stand-in drives (`--vp-drives-dir`: This PC, a drive opened, an SD card plugged in and pulled out, what cannot be changed, delete on a card, hidden items), and the finishing touches (LIST opens folders in place on double-click / Enter, the selection box, undo / redo of new folder, rename, delete from the stand-in bin `fm-test-bin`, move and copy, the file manager's own Ctrl+C / Ctrl+V / Ctrl+A) |
| M | 2.0 Screen Output, with stand-in screens inside the test screen (`--vp-test-screens`): the Output menu's screen lists (size, refresh rate, the controls' screen off, another refresh rate marked), filling a screen with no window around it (always on top, never focused), no pointer, the operator's preview, the lyric following, one Project Output at a time, the screen going away and coming back, a size change, what is refused, the refresh-rate warning, moving to another screen without a reload, the controls kept off an output's screen, the close warning while an output waits, Off; and the operator's preview staying under the New Song box in SINGLE; Stretch to Fill (Square LED on a wide screen); the file manager's thumbnails (.mp4, picture, a .vpc decoded with its colours right), icon sizes and hover preview; the live lyric kept in the middle (LIST and GRID); the DESKTOP / PROJECT divider (drag, presets, keys, LAYERS); LIST to icons keeping the folder; updates from a stand-in feed (`updatefeed.mjs`: background download into the test profile, pill, Help, update window, RESTART & UPDATE asking first; nothing installs); 2.0.3 "Update automatically" off (M22: the window opens by itself with Skip / Remind Me Tomorrow / Download Now, waits for another dialog, Remind and Skip hide it, Help still finds it, the window opens again when the download is ready, Settings > Update Automatically) |
| P | 2.0 Walkthrough, driven with real clicks, keys and a real file drop: the Walkthrough menu (Basic / Full), the welcome card (its buttons line up), the click guard (only the lit part and the window buttons take clicks; a drop elsewhere is refused), Basic's whole song (NEW PLAYLIST with CANCEL going back, then a name and CREATE; the library search and the song editor with CANCEL going back and SAVE moving on; "Your files": a folder opened in the file manager, then a video dragged from it onto the loop panel and played; Window > Project Output with the ring above the menu and the card clear of it; a slide, ↓, X / Z; a dialog lifting the spotlight; a preset; Save song, Save lyrics and Save Playlist… from their right-click menus, the files caught before the Save As box), the end card's Full Walkthrough, chapters and Skip chapter, × saving it as skipped, starting by itself at each start until finished (not when done, not with its "Don't show" box ticked, never on a reload) |
| Q | 2.0.1: the Output menu (was Window); dragging several selected files from anywhere on their rows; LAYERS stays on in its playlist (the box at the click, focus on CANCEL, Esc, SINGLE gone, Shift+L, a new playlist in SINGLE, each playlist keeping its loops and its SINGLE loop playing); EFFECTS (the library tab, a drop on a clip, Effects Settings, Invert and Chroma Key drawn in Project Output, effects going with a moved or copied clip, undo); Flash and Blackout in the output; MIDI Note / Momentary / Toggle / fader / Program Change; Alpha output of the browser Project Output (headless Edge); 2.0.3 (Q9): the FX mark on a clip as its effects' on / off switch; 2.0.4 (Q10): MIDI Hold (Note pads, letting go while learning or when the controller goes away, learning Hold by keeping the pad down), Flash over Blackout, Strobe after a Flash pulse; 2.0.5 (Q11): Layer N: effects while held; 2.0.6 (Q12): a reload into a LAYERS playlist with effects starts whole; 2.0.7 (Q13, Q14): deleting a playing loop clears the outputs and the stage, a frozen loop is started again; 2.0.8 (Q15): a playing clip taken off the grid (Remove clip, columns, layers) stops |
| R | 2.0.9 Broadcast Link, with a stand-in link on this computer (`--vp-broadcast-test`, never a real tunnel): off at start; its option in Lyrics Output turns it on and Subtitle Output / VJ Loop Output show it with their own addresses; only the link's key opens anything (no service worker); the four pages over the link in headless Edge (lyric, subtitle look, loop, VJ loop only, transparent) and counted as connected; a new lyric and Alpha output reach them; NEW LINK asks first and the old link stops; off (from another dialog) stops the link; OWN DOMAIN… checks the hostname and the token, keeps the token encrypted and FORGET removes it; 2.0.10: Wireless Control over the link (its dialog's option and three addresses, the phone page in headless Edge: state, preview pictures, a tap that changes the lyric; DISCONNECT reaching it; wrong key, VJ command on Lyric Control, WebRTC offer and POSTs to outputs refused; nothing while Wireless Control is off) |
| S | 2.0.11 Visuals: the VISUALS tab between the playlist and EFFECTS with VIDEO EFFECTS > FLASH (Flash / Fade Flash × Fast / Medium / Slow); a click switching and a press held; the tab's keys; the effect on the stage and Project Output at each speed, over the VJ picture and under the lyric; the commands and a MIDI pad on Hold; 2.0.12: an effect dragged onto a layer slot becomes a VJ loop there (the layer set to Screen when it holds nothing else, a message otherwise), not added twice, played on Project Output over the picture; SINGLE: right-click > Add to the VJ loops |
| T | 2.0.13 subtitles: Subtitle Output (/subtitle in headless Edge, 1920 × 1080) and Chroma Output's subtitle mode end at 70% of the height (lower thirds clear), the vMix title too; Mirror presentation (Subtitle Output dialog, Chroma Output dialog, command) gives them the lyric's own look and animation at the subtitle's place and size |
| U | 2.0.14 VPCodec in Rust: `vpcodec.exe` found (needs `vendor/vpcodec`: `node tools/vpcodec/build.mjs`), a video converted by it into the `vpcodecs` folder (not by the page), the `.vpc` whole (size, frame rate, frame table) and its frames decoded here (BC1: colours, the moving bar), Frame rate 25 and Smaller files Off reaching it, a video it cannot read (a WebM that changes size part way) converted by the page instead, PREVIEW and ADD TO VJ LOOPS |
| V | 2.0.15 lyric motion and columns: Tracking In / Tracking Out (letter positions on every frame, both ways), the Movement speed slider (0.5× / 1× / 2×, changed while a line zooms), Wave on Project Output and `/overlay` in headless Edge (not on a plain subtitle, not twice in the main window), all kept after a restart, LAYERS columns (clips ready beforehand, every layer changing in the same frame), lines changing on time with vPresenter minimized (the test window is minimized for a few seconds) |
| W | 2.0.16: Zoom In / Out keeping its pace while a line leaves (frame by frame), highlighted text and .txt files that cannot be dragged in, the 80 animation presets, My Presets (save, size and position, rename, update, delete, after a restart), presets dragged onto lyrics with the mouse, the look of each part on Project Output, `/overlay` and a mirrored `/subtitle` in headless Edge (never the old line in the new look), edits belonging to the live part, marks moving with their lines, undo / redo, `.vpsong` / `.vplyrics` / `.vplibrary`, broken marks in a file, clips changing places when dragged onto each other in VJ LAYERS (with effects, playing, undo, Ctrl), My effects (videos dropped in, over a clip on a Screen layer, on Project Output, after a restart, rename, remove) |
| X | 2.0.17: hidden lyrics on the operator's stage at 30%, measured against the real line with Project Output closed and against the output itself at four shapes, and on no output (Project Output, /overlay, /subtitle in headless Edge); Show by itself (the icon after HIDE): keys, clicks, fast keys while a line goes out, the live line, the end of a song, another song, the command, a phone, a restart |
| Y | 2.0.18: Wireless Control from a phone page in headless Edge, on the same network and over Broadcast Link (a stand-in), on all three links: a library song added and deleted while the live one stays; text and animation presets (Full, Lyric); videos sent in pieces (Full in SINGLE, VJ Loop Control in LAYERS), a broken one, a lost connection with another song opened meanwhile; what a link may not do is refused |
| N | 2.0 Playlist Manager (the start screen): shown first at a fresh start with an empty library (fixed window in the middle, the app dimmed and inert, the Basic Walkthrough on top of it and skipped), Esc back to the playlist, Shift+P, the app's keys blocked behind it, tiles (first line, songs, loops, dates, CURRENT), search by song, the pointer going through a playlist's songs, arrows / Enter / double-click to open, the right-click menu (Rename with F2, Duplicate, Delete asking first), NEW PLAYLIST, LIST view and sorting, Ctrl + wheel sizes, a `.vplibrary` dropped on it (with its aspect ratio), dialogs and messages above it, the books icon (click: the manager, right-click: the short list), File > New Playlist, each playlist's own aspect ratio (Square LED in one, 16:9 in another, NEW PLAYLIST with Portrait, Duplicate), the file manager's PROJECT side as the open playlist's own folder (named in its tab, a file in one playlist's folder not in another's, renamed with the playlist, kept when it is deleted), not shown again after a reload or a crash but shown at the next start (with the playlist's own ratio and folder; the next start also opens in SINGLE and brings back the unfinished Basic Walkthrough); the 1920 × 1080 layout (Playlist, Lyrics Settings and Presets as three columns, the file manager under them half the window high in LIST, the preview 40% and the VJ loops and lyrics 60%; LAYERS too; presets back in Lyrics Settings on a narrow window) |
| O | Lyrics overlay for OBS / vMix: what the server answers (read-only, this computer only), starts hidden, true transparency (only the lyric is drawn, soft edges partly transparent), connected count, two overlays, main window restart, close warning, VPresenter closed (lyric fades out) and reopened (reconnects by itself), overlay loaded while VPresenter is closed, busy port |
| E | (in `run.mjs`) a second launch hands over to the running copy |

## Scrolling mode (Pro 1.8, from 3.0)

Three checks that run against a test copy that is already open (its own profile; the songs in it are replaced), about 25 s each:

- `scroll.mjs [folder for pictures]` (`PORT`, `OVERLAY_PORT`, `BT_SAFE=1`): the button and its viewport, DHN Prompter's keys and speeds, multilanguage with every
  lyric in its place, Sync both ways, the Scrolling Output window, the browser page, changing songs.
- `scroll-control.mjs`: the Scrolling Control link next to Lyric Control (each keeps to its own), Sync from a phone, the page itself in a browser (its picture, keys, dragging, three screen sizes), and scrolling while the window is minimized.
- `pro-scroll.mjs`: Pro's own part: the panel and its place, hiding panels and Show Layout, Input mode, when Space is Preview to Output, undo, each project's own settings, a stand-in screen and the stand-in link.

`BT_OFFSCREEN=1` keeps every test window left of all screens and off the taskbar. Use it: a test window that is minimized draws nothing, and checks then fail.

## Not covered automatically

"Allow other computers" (overlay on another PC) and Wireless Control from a real phone: listening on the network makes
Windows Firewall ask, so they are not run here. Check them by hand with a second device on the same network.
Broadcast Link through a real Cloudflare tunnel (it publishes the outputs on the internet): batch R uses a stand-in link;
turn it on by hand in a test copy to try a real one.
MIDI is tested with a test controller (`vpMidi.testDevice`) that feeds messages through the same code as a real port;
check a real controller by hand once.

## Manual check: closing the main window while an output is open

`closetest.ps1` sends the same message as clicking the main window's X and answers the warning
(`-Choice "Keep vPresenter open"` or `-Choice "Close vPresenter"`). Start the app and open Project Output first.

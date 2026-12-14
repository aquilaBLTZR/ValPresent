# VPresenter break tests

Scripted "try to break it" tests based on things that happen at real events: key mashing during
transitions, editing the live song, outputs closed and reopened mid-show, corrupt files, a crashed
window, a double-clicked shortcut. The full findings and fixes are in `BREAK-TEST-1.4.md` at the repo root.

## Run

```powershell
node tools/break-test/run.mjs
```

Run a subset with batch letters: `node tools/break-test/run.mjs A C`.

`run.mjs` starts the app from this checkout with its **own throw-away profile** (`tools/break-test/.profile`,
wiped at every run) and a debugging port (9333), runs the batches, then closes the app. Results go to
`tools/break-test/results/`. The batch scripts refuse to run on their own (without `run.mjs`).
The app's lyrics overlay listens on port 7391 during the tests (`--vp-overlay-port`), not the default 7350.

All test windows open on a screen other than the primary one and do not take keyboard focus
(`second-screen.cjs`, loaded with `electron -r`), so you can keep working on the main screen. The main window takes the
left part of that screen and the outputs sit in a column on the right. Check G8 briefly slides the outputs under the
main window (`cover.ps1`, without taking focus) to test that covered outputs keep drawing.
Message boxes are not shown either (they would take focus): `second-screen.cjs` writes them to `bt-dialogs.json` in the
test profile and answers with the default button.

The lyrics overlay (OBS / vMix) is loaded the way OBS loads it: in a separate browser, here **Microsoft Edge in headless
mode** (`overlay.mjs`, own throw-away profile `tools/break-test/.overlay-browser`), so nothing opens on screen.
Batch O starts its own VPresenter (profile `tools/break-test/.profile-overlay`, ports 9335 and 7392) because it closes
and reopens the app.
Close any older VPresenter (1.3 or earlier) first: 1.4 refuses to start while one is open.

Some checks sample a transition at a fixed moment. With another heavy program running (e.g. video editing), one of them
can fail now and then (a different one each time); run that batch again before treating it as a bug.

**Never** point these scripts at a normal VPresenter profile: they replace the playlist and add and delete VJ loops.
The installed app and `npm start` both use `%APPDATA%\vpresenter`.

Test songs come from the app's own library (LAHAT NG BAGAY, HIMNO #000 - DOXOLOGIA, MILLENIAL REIGN, …).
Test VJ loops are small MP4 clips recorded inside the app, so no video files are needed.

## Batches

| Batch | Covers |
|---|---|
| A | Keyboard and playlist: key mashing, hide/show spam, Space/Enter on focused buttons, editing/deleting the live song, typing in search and editor, 473-line song, long lines |
| B | Saving and files: big playlist, corrupt or malformed saved data, extreme `.vplyrics` values, `.vpsong`/`.vplyrics` round trips, bundled library file, `.txt` import with CRLF/BOM |
| C | Project Output and the overlay: sync, double open, close/reopen while hidden, main window restart, song switch, X (hide) at awkward moments (during a line change, a long entry, Down while fading, Gotham on, after a main window restart) |
| D | VJ loops: rapid switching, interrupted fade-to-black, deleting the live loop, corrupt/fake/empty MP4, 51st loop, per-song loops, with output open |
| F | Library search with odd characters, editor guards, controls at 900×600 and 1366×768 |
| G | Fix checks: live-song edits, settings kept across restart, hidden state after restart, renderer crash recovery, output keeps drawing while covered |
| H | Transitions and REVEAL: every transition with FULL / WORD / CHARACTER in and out, pieces placed on the real letters, interrupted and mashed transitions, X/Z and style changes mid-reveal, saved/per-song/.vpsong settings, Project Output and the overlay (Gotham keeps FULL), no jump when a piece line comes to rest or starts to leave (glow / outline included), every lyric animation on the compositor, italic / script / gradient letters not cropped when a line splits (H15) |
| I | 1.4.1 features: style and animation presets (100 style looks with 25 more typefaces, 50 animations, one IN / OUT speed slider, big preset view), letter previews only while hovered, icon buttons (all different, Output settings a gear), light-mode contrast (4.5:1 on every control), 50 loops, loop multi-select / right-click menu / drag reorder / delete all, VJ LAYERS (SINGLE / LAYERS exclusive, deck along the bottom left of the lyrics, columns and clips on Project Output, blend / opacity / bypass / solo, slot strips and picker, empty slot fades the layer out, video files dropped on slots, slot drags, columns linked to lyrics in both modes, per-song compositions, restart), operator's preview of Project Output on the stage (cropped to the output picture, same stage box as without it), Project Output fullscreen at full resolution while previewed, fixed-size square layer slots and VPCODEC in LAYERS, moving layers and columns by dragging, layer height, RESET, undo / redo of layer changes and lyric edits (Ctrl+Z / Ctrl+Y), the transition editor above Font, lyric keys from any focused control, reveal in / out under the speed slider, yellow MAP MODE marks, .vpc loops played from a worker (and its fallback), keyboard shortcuts (defaults, editor, conflicts, reserved keys, presets, LAYERS keys, map mode with area highlight and key confirmation) |
| O | Lyrics overlay for OBS / vMix: what the server answers (read-only, this computer only), starts hidden, true transparency (only the lyric is drawn, soft edges partly transparent), connected count, two overlays, main window restart, close warning, VPresenter closed (lyric fades out) and reopened (reconnects by itself), overlay loaded while VPresenter is closed, busy port |
| E | (in `run.mjs`) a second launch hands over to the running copy |

## Not covered automatically

"Allow other computers" (overlay on another PC): listening on the network makes Windows Firewall ask, so it is not run
here. Check it by hand on two computers.

## Manual check: closing the main window while an output is open

`closetest.ps1` sends the same message as clicking the main window's X and answers the warning
(`-Choice "Keep VPresenter open"` or `-Choice "Close VPresenter"`). Start the app and open Project Output first.

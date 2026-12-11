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

**Never** point these scripts at a normal VPresenter profile: they replace the playlist and add and delete VJ loops.
The installed app and `npm start` both use `%APPDATA%\vpresenter`.

Test songs come from the app's own library (LAHAT NG BAGAY, HIMNO #000 - DOXOLOGIA, MILLENIAL REIGN, …).
Test VJ loops are small MP4 clips recorded inside the app, so no video files are needed.

## Batches

| Batch | Covers |
|---|---|
| A | Keyboard and playlist: key mashing, hide/show spam, Space/Enter on focused buttons, editing/deleting the live song, typing in search and editor, 473-line song, long lines |
| B | Saving and files: big playlist, corrupt or malformed saved data, extreme `.vplyrics` values, `.vpsong`/`.vplyrics` round trips, bundled library file, `.txt` import with CRLF/BOM |
| C | Project Output and Chroma Output: sync, double open, close/reopen while hidden, main window restart, song switch |
| D | VJ loops: rapid switching, interrupted fade-to-black, deleting the live loop, corrupt/fake/empty MP4, 11th loop, per-song loops, with output open |
| F | Library search with odd characters, editor guards, controls at 900×600 and 1366×768 |
| G | Fix checks: live-song edits, settings kept across restart, hidden state after restart, renderer crash recovery |
| E | (in `run.mjs`) a second launch hands over to the running copy |

## Manual check: closing the main window while an output is open

`closetest.ps1` sends the same message as clicking the main window's X and answers the warning
(`-Choice "Keep VPresenter open"` or `-Choice "Close VPresenter"`). Start the app and open Project Output first.

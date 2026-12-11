# VPresenter 1.4 — Break test report

**Goal:** try to break VPresenter in ways that can really happen during an event, fix what breaks, and make sure
the fixes do not change features that already worked.

**How:** the app was driven from scripts with real keyboard and mouse events through the Chrome DevTools Protocol.
That covers the main window, Project Output and Chroma Output, with VJ loops recorded as real MP4 clips inside the app.
Test songs came from the app's own library (LAHAT NG BAGAY, HIMNO #000 - DOXOLOGIA, MILLENIAL REIGN,
HIMNO #136 - AWIT SA ABULUYAN (MULTI-LANGUAGE) with 473 lines, PANANAMPALATAYA, PAG-ASA'T PAG-IBIG for very long lines).
The scripts are in `tools/break-test` (run `node tools/break-test/run.mjs`).

**Result:** 68 automated checks plus 3 manual checks of the close warning (Keep, Close, no output open).
Before the fixes, 10 problems were found (table below; the placeholder part of #7 was found while fixing it).
After the fixes, every check passes. The whole suite was re-run on a clean profile to check for regressions.

## What broke, ranked

| # | Severity | Scenario (realistic event situation) | What happened | Fixed |
|---|---|---|---|---|
| 1 | Critical | A window's renderer crashes (bad video decode, GPU driver hiccup, out of memory) | The main window and Project Output share one renderer process, so one crash froze **both** the operator's controls and the projector, with no recovery | Yes |
| 2 | Critical | The shortcut is double-clicked (common while the splash is up) | A second copy opened with an **empty playlist**; its VJ storage failed ("Internal error") and nothing done there was saved | Yes |
| 3 | High | Operator clicks the main window's X (or Alt+F4) by mistake mid-service | The app quit at once and Project Output / Chroma Output went black, without a question | Yes |
| 4 | High | Fixing lyrics in the song that is live (adding or removing a line above the current one) | The projector jumped to a **different line** | Yes |
| 5 | High | Sharing a song as `.vpsong` with another laptop | Lyric position and size reset to default; DESCEND / POP / BLUR transitions turned into FADE | Yes |
| 6 | Medium | Clicking the song that is already live in the playlist (misclick) | Projector cut straight back to the song title | Yes (behaviour change, see below) |
| 7 | Medium | Main window restarts while Project Output stays open (crash recovery, Ctrl+R) | Main window no longer knew the output was there: VJ video decoded twice, hidden lyrics came back on, and the placeholder "TEXT 1" was briefly sent to the projector | Yes |
| 8 | Low | Saved data unreadable (disk/power problem) | Playlist started empty and the unreadable data was silently overwritten | Yes: a copy is kept and a warning is shown |
| 9 | Low | Saved data from an older/partial version contains a malformed song | Startup crashed (empty lyric list, script error) | Yes |
| 10 | Low | A `.vplyrics` file with out-of-range values (hand-edited or from another tool), e.g. a 10-minute transition | Next lyric stuck on WAIT; outline/glow sizes unlimited | Yes: values are clamped to the app's own slider ranges |

## Fixes

All in `index.html` unless noted. Every fix is logged in the changelog at the top of the main script.

1. **Crash recovery** (`electron/main.cjs`): when a window's renderer dies, Electron reloads it, at most 3 times a minute.
   The playlist, live lyric, hidden/shown state and VJ loop come back from saved state, and the windows find each other again (fix 7).
   Tested: after a crash the main window and Project Output came back on the same lyric with the same loop playing.
2. **Single copy** (`electron/main.cjs`): a second launch hands over to the running copy (restores and focuses it) and exits.
3. **Close warning** (`electron/main.cjs`): closing the main window while an output window is open asks
   "An output window is still open." with **Keep VPresenter open** (default) / **Close VPresenter**.
   There is no question when no output is open, and none when Windows shuts down.
4. **Edit the live song:** the live line follows its text. With repeated lines (choruses) it stays on the same
   occurrence. If the live line itself was edited (typo fix), it stays at that position and shows the correction.
5. **`.vpsong` import** keeps lyric position, size and all five transitions.
6. **Clicking the live song** in the playlist does nothing. Clicking another song switches as before.
7. **Main window restart:** the main window sends nothing to the outputs until its saved state is loaded, then asks any open
   Project Output for its state and adopts its hidden/shown state.
8. **Unreadable saved data** is copied to the storage key `vp-html-1.3-v1-unreadable` and a warning is shown.
   Existing storage keys are unchanged.
9. **Malformed songs** in saved data are repaired on load (name and lines made valid) instead of crashing.
10. **One style check (`cleanStyle`)** for startup, song switch, `.vplyrics` and `.vpsong`: fonts must be in the font list, colours
    `#rrggbb`, sizes and durations clamped to the sliders' ranges (transitions 0–3000 ms, outline 0–10, glow/shadow 0–30,
    position ±40 %, size 50–200 %). Valid settings are left exactly as they were (checked with all 24 settings
    changed from default, across a restart and a song switch).

## Behaviour changes to be aware of

- Clicking the song that is already live no longer jumps to its title. To go back to the title, click the title line
  in the lyric list, or press Up.
- Closing the main window while an output is open now asks first.
- Only one copy of VPresenter 1.4 can run at a time. VPresenter 1.3 and 1.4 keep their songs, loops and settings in the
  same place (that is how 1.4 picks up 1.3 data), but 1.3 has no such lock: do not run 1.3 and 1.4 at the same time.

## What held up (no change needed)

- Key mashing: 25× Down at 25 ms, Up/Down alternating mid-transition, Z/X spam, holding Down through a 473-line song.
  The output always ended on the right lyric, fully visible, with no stuck WAIT.
- Space / Enter after clicking a song or the HIDE button, and typing Z, X or digits in the library search or the song editor:
  none of these change the output.
- Deleting the live song mid-transition; digits with no VJ loops; editing a different song while one is live.
- Outputs: sync during key mashing, Shift+F twice (still one window), close and reopen while hidden (no flash),
  opening while hidden (no flash), Chroma + Project Output together, song switch, italic toggle.
- VJ loops: mashing 1–5 during FADE, interrupting a 3-second fade-to-black twice, deleting the live loop (with and without output),
  corrupt MP4, a text file renamed `.mp4`, a 0-byte `.mp4`, an 11th loop (refused), per-song loops, and no double decoding while the output is open.
- Files: 220 songs × 10 loops saved and reloaded (16 MB of settings); bundled library `.vplyrics`; `.txt` with CRLF, BOM and section labels.
- Library search with `(`, `[*+?`, `'`, curly apostrophes, accents, 300 characters; picking a library song while the editor has a draft.
- Layout: all main controls reachable at the minimum window size (900×600) and at 1366×768.

## Not covered

- Real projector hardware, multi-monitor moves and HDMI hot-plugging. Outputs were tested as windows at the
  sizes listed above.
- A real GPU or driver crash. A renderer crash was simulated with the DevTools `Page.crash` command, which
  takes the same recovery path.
- Long-running stability (hours of playback with large 4K loops) and the built installer. These tests ran
  from the source checkout.
- Known from earlier: at very large lyric sizes (160–200 %) long lyrics can overflow the **connected preview**.
  The projected output is not affected. Unchanged.

## Note on test data

The installed app and `npm start` share the same profile folder (`%APPDATA%\vpresenter`). The first test runs used it.
At that time it held no saved playlist and no 1.3 VJ loops: its storage was created by the first test launch.
All test songs and test loops were removed from it afterwards; the older video data in that folder was not touched.
The test runner now always uses its own throw-away profile (`tools/break-test/.profile`).

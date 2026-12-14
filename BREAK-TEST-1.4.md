# VPresenter 1.4 — Break test report

**Goal:** try to break VPresenter in ways that can really happen during an event, fix what breaks, and make sure
the fixes do not change features that already worked.

**How:** the app was driven from scripts with real keyboard and mouse events through the Chrome DevTools Protocol.
That covers the main window, Project Output and the lyrics overlay for OBS / vMix (Chroma Output until it was replaced,
see below), with VJ loops recorded as real MP4 clips inside the app.
Test songs came from the app's own library (LAHAT NG BAGAY, HIMNO #000 - DOXOLOGIA, MILLENIAL REIGN,
HIMNO #136 - AWIT SA ABULUYAN (MULTI-LANGUAGE) with 473 lines, PANANAMPALATAYA, PAG-ASA'T PAG-IBIG for very long lines).
The scripts are in `tools/break-test` (run `node tools/break-test/run.mjs`).

**Result:** 152 automated checks (112 for 1.4, 40 in batch I for 1.4.1) plus 3 manual checks of the close warning
(Keep, Close, no output open).
Before the fixes, 12 problems were found (table below; the placeholder part of #7 was found while fixing it, #11
when the tests were moved to a second screen, and #12 while testing the new transitions).
After the fixes, every check passes. The whole suite was re-run on a clean profile to check for regressions.
24 of the checks (batch H) cover the transitions and REVEAL options added later in 1.4 (H13–H15 came with 1.4.1).
12 more (batch O) cover the lyrics overlay for OBS / vMix that replaced Chroma Output.
A few checks sample a transition at a fixed moment (e.g. 380 ms in). With another heavy program running (video editing
was using 2–3 CPU cores during the last runs), one of them can fail now and then, a different one each time; it passes
when that batch is run again.

## What broke, ranked (#11 and #12 were found later and are listed last)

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
| 11 | Medium | Chroma Output captured in OBS while the operator's window covers it, or an output on the same screen as the main window | Chromium treated the covered output as hidden: the VJ loop paused (0 frames drawn) and lyric changes were not drawn, so the capture froze | Yes |
| 12 | High | Operator presses X (hide) right after Down, during a long transition-in, or presses Down while the hide is still fading | The lyric stayed on screen after X. Project Output stayed lit when X came within 250 ms of Down; Chroma Output kept the line until its transition-in ended, and after a main-window restart did not hide at all; Down during the fade left the main window half-visible marked ON OUTPUT and both outputs lit again. While fading out, the next line also flashed briefly | Yes |

## Fixes

All in `index.html` unless noted. Every fix is logged in the changelog at the top of the main script.

1. **Crash recovery** (`electron/main.cjs`): when a window's renderer dies, Electron reloads it, at most 3 times a minute.
   The playlist, live lyric, hidden/shown state and VJ loop come back from saved state, and the windows find each other again (fix 7).
   Tested: after a crash the main window and Project Output came back on the same lyric with the same loop playing.
2. **Only one VPresenter at a time** (`electron/main.cjs`): a second launch of 1.4 brings the open one to the front and exits.
   If an older VPresenter (1.3 or earlier, which has no such lock) is already open, 1.4 does not start and says
   "VPresenter 1.3 is already open. Only one VPresenter can run at a time." Installers running at the same time
   (e.g. the installer's "Run VPresenter" box) are not mistaken for the app.
   Tested: second 1.4 launch, a running 1.3, and running installers. Project Output and Chroma Output also stay single:
   clicking them again, after a main-window restart or after a crash, never opens a second one.
3. **Close warning** (`electron/main.cjs`): closing the main window while an output window is open asks
   "An output window is still open." with **Keep VPresenter open** (default) / **Close VPresenter**.
   There is no question when no output is open, and none when Windows shuts down.
4. **Edit the live song:** the live line follows its text. With repeated lines (choruses) it stays on the same
   occurrence. If the live line itself was edited (typo fix), it stays at that position and shows the correction.
5. **`.vpsong` import** keeps lyric position, size, every transition and the reveal settings.
6. **Clicking the live song** in the playlist does nothing. Clicking another song switches as before.
7. **Main window restart:** the main window sends nothing to the outputs until its saved state is loaded, then asks any open
   Project Output for its state and adopts its hidden/shown state.
8. **Unreadable saved data** is copied to the storage key `vp-html-1.3-v1-unreadable` and a warning is shown.
   Existing storage keys are unchanged.
9. **Malformed songs** in saved data are repaired on load (name and lines made valid) instead of crashing.
10. **One style check (`cleanStyle`)** for startup, song switch, `.vplyrics` and `.vpsong`: fonts must be in the font list, colours
    `#rrggbb`, sizes and durations clamped to the sliders' ranges (transitions 0–3000 ms, outline 0–10, glow/shadow 0–30,
    position ±40 %, size 50–200 %). Valid settings are left exactly as they were (checked with all 26 settings
    changed from default, across a restart and a song switch).
11. **Covered outputs keep drawing** (`electron/main.cjs`): Chromium's covered-window detection (`CalculateNativeWinOcclusion`)
    is turned off, so a completely covered output keeps playing its loop and showing lyric changes.
    (`backgroundThrottling: false` alone was tried first and did not help.) A minimized window still stops drawing,
    as before; OBS cannot capture a minimized window anyway.
    Tested (G8): Project Output slid underneath the main window stays visible, the loop keeps playing, and it follows
    the next lyric. The same check fails without the fix. (It also covered Chroma Output until that was replaced.)
12. **X always hides everywhere.** Three causes, three fixes:
    - Main window: X during a line change published "visible" with the next line before it marked itself as hiding.
      Project Output held that text for 250 ms and then showed it at full opacity, after its own fade had ended.
      It now marks itself hiding first. While the fade runs, every screen keeps the line that is fading out; the new
      live line goes in once nothing shows (that was the brief flash of the next line).
    - Main window: Down (or Up) while the hide was fading cancelled the fade without finishing the hide. It now changes
      the line quietly and lets the hide finish. Z during the fade brings back the live line.
    - Chroma Output ignored every update while its own transition ran, and only caught up from a 300 ms re-send that a
      restarted main window does not run. "Hidden" now hides it at once, even mid-transition or mid-Gotham switch.
    Project Output also drops a held "show this text" when a hide arrives.
    Tested (C10–C15): X at 0, 120, 250 and 450 ms after Down; X during a 2.5 s transition-in (plain and CHARACTER);
    Down while fading; X then Z; Down, X, Z; X, Down, Up; Gotham on; and after a main-window restart. Every window ends
    hidden, no window shows the next line while fading, and Z shows the live line everywhere. 8 of these failed before.
    The overlay that replaced Chroma Output uses the same receiving code, and C10–C15 now run against it.

## Chroma Output replaced by the lyrics overlay for OBS / vMix

After the break test, Chroma Output (a green-screen window that OBS had to capture and key) was replaced by
**OVERLAY OUTPUT**: VPresenter serves the lyrics as a web page with a truly transparent background at
`http://127.0.0.1:7350/overlay`. OBS adds it as a Browser source, vMix as a Web Browser input, with no key. Glow, shadow,
blur and letter-by-letter reveals keep their soft edges, which a colour key cut off or fringed.

- The page gets every change from the main window (text, style, show/hide, transitions, reveal, Gotham) and reconnects
  by itself. Restarting the main window does not interrupt it.
- If VPresenter closes or crashes, the lyric fades out after 1.5 s instead of freezing on the stream. When VPresenter
  opens again, the overlay comes back by itself without a refresh in OBS / vMix.
- After the first time, OBS / vMix on the same computer can start before VPresenter: the page loads from a saved copy
  and waits. (Without this, a source that fails to load stays blank in OBS until it is refreshed by hand.)
- The server only serves that page and its updates and accepts no commands. It listens on this computer only, unless
  "Allow other computers" is turned on in the setup panel. If port 7350 is taken it uses the next free port, and the panel says so.
- The main window shows whether an overlay is connected (a green dot on the button). Closing VPresenter while one
  is connected asks first, as with Project Output.

Tested in batch O (12 checks) and in C7, C10–C15, H9 and H11, with the overlay loaded in a separate headless browser as
OBS loads it. The tests check the picture itself: only the lyric is drawn, the rest is fully transparent, and glow and shadow
edges are partly transparent.

## Behaviour changes to be aware of

- Clicking the song that is already live no longer jumps to its title. To go back to the title, click the title line
  in the lyric list, or press Up.
- Closing the main window while an output window is open, or while an overlay is connected in OBS / vMix, now asks first.
- Chroma Output and its green / blue background colour are gone; OVERLAY OUTPUT replaces them (Shift+G opens its setup).
  The **G** button (Gotham font, plain fade) now applies to the overlay. OBS / vMix setups that captured the Chroma
  Output window with a colour key need to be changed to the overlay address once.
- Only one VPresenter runs at a time. Opening it again brings the open one to the front. If VPresenter 1.3 is open,
  1.4 will not start until it is closed. The 1.4 installer has the same app ID and uninstall key as 1.3,
  so it should replace 1.3 the way 1.3 replaced 1.2 (not yet checked with a 1.4 installer build). Songs, loops and settings
  are kept because both use the same storage.

## What held up (no change needed)

- Key mashing: 25× Down at 25 ms, Up/Down alternating mid-transition, Z/X spam, holding Down through a 473-line song.
  The output always ended on the right lyric, fully visible, with no stuck WAIT.
- Space / Enter after clicking a song or the HIDE button, and typing Z, X or digits in the library search or the song editor:
  none of these change the output.
- Deleting the live song mid-transition; digits with no VJ loops; editing a different song while one is live.
- Outputs: sync during key mashing, Shift+F twice (still one window), close and reopen while hidden (no flash),
  opening while hidden (no flash), the overlay and Project Output together, song switch, italic toggle.
- VJ loops: mashing 1–5 during FADE, interrupting a 3-second fade-to-black twice, deleting the live loop (with and without output),
  corrupt MP4, a text file renamed `.mp4`, a 0-byte `.mp4`, a 51st loop (refused; 1.4.1 raised the limit from 10 to 50), per-song loops, and no double decoding while the output is open.
- Files: 220 songs × 10 loops saved and reloaded (16 MB of settings); bundled library `.vplyrics`; `.txt` with CRLF, BOM and section labels.
- Library search with `(`, `[*+?`, `'`, curly apostrophes, accents, 300 characters; picking a library song while the editor has a draft.
- Layout: all main controls reachable at the minimum window size (900×600) and at 1366×768.

## 1.4.1 features (batch I)

Batch I (40 checks) covers what 1.4.1 adds. Each one passed in the final run:

- **Presets**: a style preset changes font, colours and effects but keeps position and size. An animation preset sets
  in / out / reveal / movement, leaves the speeds alone, and shows the speed slider that drives the real transition
  speed. There are 100 style + 50 animation presets, all different and all valid (every font is in the Font list, which
  has 38 typefaces now), and together the animations use every transition and reveal.
- **Speed slider** (I32): IN and OUT are one slider. IN runs left to right from the left end, OUT right to left from the
  right end. Setting OUT to 1500 ms sets the real TRANSITION-OUT slider to 1500, the label reads 1500 ms and the OUT fill
  covers half of its side.
- **Previews**: the letter tiles animate only while hovered. Nothing runs while idle.
- **Big preset view** (I23): the inline style tiles are larger and named. The big view shows 100 + 50 16:9 tiles with the
  current lyric line. An animation plays while pointed at and stops on leave, and the one in use keeps playing. A click
  applies the preset (inline tiles follow), and Esc closes the view.
- **Icons**: the header buttons are icons with names, and the Project Output tooltip shows its key. All four icons are
  different, and Output settings is a gear. SHOW / HIDE keep their text.
- **Light mode**: text on all 103 visible controls reads at 4.5:1 contrast or better, and borders are 1.5–2 px.
- **VJ loops**:
  - A song holds 50 loops. A 51st is refused and ADD LOOP turns off.
  - Ctrl / Shift selection works like lyric selection, and the right-click menu has every action.
  - Deleting the selected loops keeps the live loop playing.
  - Drag reorders loops, a selection moves as a group, the live loop follows, and no drag state is left behind.
  - Delete all asks first, then stops playback and frees the videos.
- **VJ LAYERS**:
  - SINGLE and LAYERS are separate modes. In LAYERS the loop grid is hidden and the VJ panel shows the layers along
    the bottom, from the left edge of the window to the lyrics. The lyrics stay at the bottom right, with the same right
    edge as in SINGLE. Playlist, settings and stage sit above the deck, and the stage is exactly where it is in SINGLE.
    SINGLE is unchanged. The deck toolbar has VPCODEC, which opens the converter (I31).
  - Clip slots are a fixed 64 px square like Resolume (I33: 65 px measured with the border, and the same after the deck
    was made taller).
  - Moving (I34): dragging column 1's number onto the right half of column 3 moved it there with its clip, and the lyric
    linked to it now shows COL 3. Dragging Layer 1's grip onto the top half of Layer 3 put it on top, still named
    Layer 1, with its clip, and its picture is stacked above the others. A blue line marked the drop place both times.
  - Resizing and RESET (I35): dragging the top layer's bottom edge 40 px down stretched its slots to 105 px tall, still
    65 px wide, while the others stayed 65; Shift-dragging made every layer 49 px tall; double-clicking the edge gave
    that layer 65 px again. RESET put
    the layers and columns back in their first order and size (names, clips and the COL 1 lyric link included), and
    then turned itself off.
  - Undo / redo (I36), with real keys: after a lyric duplicate (Ctrl+D), a bypass, a column move and an opacity change,
    four Ctrl+Z steps undid them newest first, and the clip that was playing kept playing throughout. Ctrl+Y redid the
    lyric edit, Ctrl+Shift+Z the bypass, and the deck's undo / redo arrows undid and redid the bypass again.
  - Lyrics settings order (I37): presets, lyric position, the transition editor, then font.
  - MAP MODE colours (I40): column and slot headers, layer heads, VJ transitions, durations, SHOW and Project Output
    all had a dashed yellow outline (gold in light mode); the area ring, its tag, the bar and the picked control's thick
    solid outline (3 px, no longer hidden behind the dashed one) were yellow, and the selected duration button kept its blue border, in dark and light mode.
  - Reveal under the speed slider (I39): REVEAL IN sits under the IN end and REVEAL OUT under the OUT end, at least 22 px
    apart with the divider in the middle of the gap; the six ABC tiles are 30 x 20 px (a little narrower, never under
    22 px, in a very narrow panel). Real clicks on "letter by letter" (in) and
    "word by word" (out) set both reveals, named LETTER / WORD, and the transition editor showed the same; a change in
    the editor showed on the tiles, the big preset view showed the same choices, and a click there worked too. In light
    mode the chosen IN tile stays blue and the chosen OUT tile orange.
  - Lyric keys from any control (I38), with real keys: Up / Down with focus on the position slider, the transition speed
    slider, the font list and a number box moved the lyric and left the control's value as it was; a custom Next lyric
    key (J) did the same on a slider and on the font list, but in the song search it typed "j" and the lyric stayed. The
    search kept Down while it listed songs (it moved to the first song), the right-click menu kept it (it moved to the
    next item), and with the song / lyrics editor or the Keyboard Customization window open the lyric did not move.
    A10 (batch A) now types only letters, digits and Space in the song search, since Up / Down there change the lyric
    when it lists no songs.
  - On Project Output, a column plays every layer, and a layer whose slot in that column is empty is cleared.
    Blend, opacity, bypass and solo all reach the output. The control window shows stills while the output is open.
  - Every slot has a strip under it (I26) with the clip name, or + ADD on an empty slot when pointed at. Clicking the
    strip opens the loop picker. Choosing a loop fills the slot without playing it, and the strip of a playing slot does
    not change what plays. Slots can be moved or Ctrl-copied (I13).
  - Clicking an empty slot fades its layer out to nothing with the VJ transition (I26: the clip was at 52 % opacity
    350 ms into a 1-second FADE, and gone after it).
  - Video files dropped on a slot (I25) become loops in that slot and the next ones. A column is added past the end, a
    text file in the same drop is skipped, and the message says so.
  - Columns linked to lyrics (I24): dragging a column number onto a lyric links it (badge COL n). Showing that lyric
    plays the whole column in LAYERS and the column's Layer 1 clip in SINGLE. A lyric linked to a single loop plays it on
    Layer 1 in LAYERS.
  - Each song keeps its own composition.
  - Closing the output plays the layers in the control window. Layout, composition and lyric column links survive a
    restart.
- **Operator's preview** (I27, I29): with Project Output open, the stage shows a live copy of the output window, filling
  the stage screen, with no label. The test played a red clip, then a green one: the preview turned red, then green.
  The capture is 16:9 and no larger than the output window (640×360 for a 784×411 test window), at most 1280×720.
  The picture is cropped to the output's 16:9 screen: its edge rows and columns are red, not the black of the window's
  sides. Closing the output turns the preview off, the stage shows the lyrics and layers again, and the stage screen
  has exactly the box it had with the preview.
- **Project Output fullscreen** (I30): double-clicking the output while the preview runs gives the window's own
  fullscreen. The page is then the screen's full size (1920×1080 on the test screen; not the 640×360 capture size Chromium used for HTML fullscreen
  while the window was captured), the preview follows the new size, and Esc goes back to the window.
- **.vpc loops in a worker** (I28): a .vpc built in the test (256×144, 30 fps, compressed) plays from a worker. While
  the shared main thread was blocked for 1 second, 31 frames still reached the screen (the old player showed 1).
  Switching away ends the worker's video track. When the worker cannot run, the old player takes over and plays.
- **Keyboard**:
  - The defaults work.
  - In the editor, changing a key asks before taking a key that is already used, and the old key stops working.
  - Keys the app keeps (Ctrl+C) cannot be assigned, and Esc cancels capture, then closes.
  - Presets can be saved, switched and restored, and they survive a restart.
  - All LAYERS keys were exercised.
  - Map mode binds a key with selected-layer routing, controls do not fire while mapping, and the key works afterwards.
    While a control is armed, its area is outlined and tagged ("MAPPING · VJ LAYERS") and the rest of the app dims. The
    bar names what is being mapped, and after the key press it confirms "✓ M → VJ LAYERS › …".
- No console errors.

H14 (every lyric animation on the compositor) found one more main-thread animation in 1.4.1. When the transition is not a
blur, the hidden pre-blurred copy of each piece was "animated" from opacity 0 to 0. Chromium does not put an animation that
changes nothing on the compositor, so these ran on the main thread. The copy is now kept hidden without an animation.
H14 also counted wrongly: the trace reuses ids, so several animations were merged into one record. It now starts a new record at
every begin event (1067 animations checked, none on the main thread).

H15 (new) checks the italic crop fix. Project Output is shown at 1920×1080 with the VJ video hidden, and 8 italic, script
and gradient presets are tried with WORD and CHARACTER on two lines each. Every bright pixel of the plain line must still
be drawn (within 2 px) once the line is split into pieces. With the 1.4.1 piece code only the italic gradient preset (Dawn)
lost ink, up to 2.4 % of the letter. Clipping the pieces back to their old boxes makes the check fail, at up to 8 %. With the
fix, nothing is missing.

The operator's preview changed how batch H looks at Project Output. While the control window captures the output window,
Chromium returns a black picture for a *clipped* DevTools screenshot of that window. The window itself, a full screenshot
and the preview all show the lyric. H13 and H15 now take a full screenshot and cut out the box themselves. H14 counts
only animations that are drawn. The control window's copy of the lyric under the preview is not drawn, so Chromium runs
its animations on the main thread with nothing to paint (534 in the last run, listed apart). A second pass with the
preview off checks the control window's own stage (192 animations, all on the compositor).

## Playback smoothness (1.4.1)

These were measured with scripts in the output window (every frame each video showed, plus long tasks). Project Output
was on a 75 Hz monitor, and the laptop panel was 144 Hz. The control window and Project Output share one main thread,
so anything heavy in the control window can delay the output.

- **.vpc loops**: the old player read, inflated and drew every frame on that shared thread. When the control window had
  a 40 ms job every 300 ms, a .vpc loop stuttered 19 times in 8 seconds. Now a worker plays it: 0 stutters in the same
  test, and frames keep coming even when the thread is blocked for a full second (I28).
- **Lyric changes** were the biggest regular load. Each change cost about 128 ms of style work in the two windows, plus
  37 ms of paint. Much of that was the copy of the lyric under the operator's preview, which nobody can see. While the
  preview is on, that copy is no longer drawn (its timing still drives the transitions), the hidden thumbnails are not
  rebuilt, and the layer grid is rebuilt only when something in it changed. After the change the cost was 39 ms of
  style work and 19 ms of paint per lyric change, even with a heavier style (glow and letter-by-letter reveal).
- **The preview capture** is no larger than the output window. A larger capture made Chromium draw the whole output
  at 1.75× its size, only for the capture.
- **Not fixed in the app:** Chromium paces every window to the main display (144 Hz here). Under load it drops to 72 Hz,
  and a 60 fps clip shown at 72 Hz cannot show its frames evenly. The fix is outside the app: give the laptop screen and
  the projector the same refresh rate (both 60 Hz, for example). The Intel GPU and the NVIDIA one gave similar results.

H13 then caught a side effect of the first version of that fix. Glow / shadow / outline lines moved by 0.15–0.33 px at the
end of an entry and the start of an exit, because enlarged pieces sat under the composited glow filter. The margin is now
used only by pieces that paint a gradient (face and blur layers). The glow layer's pieces draw the solid start colour in
their old boxes. Both glow cases, with and without a gradient, measure 0.000 px again.

The test helper that records sample videos (`mkvid.js`) now records again when the first recording in a freshly started
app comes back empty. That happened once per fresh profile and made a loop import look like a failure.

Batch D's limit check now fills a song to 50 loops and expects the 51st to be refused (it was the 11th).

## Not covered

- Real projector hardware, multi-monitor moves and HDMI hot-plugging. Outputs were tested as windows at the
  sizes listed above.
- OBS and vMix themselves. The overlay was loaded in headless Microsoft Edge, which uses Chromium like OBS's Browser
  source and vMix's Web Browser input. The saved copy for starting before VPresenter relies on the browser keeping
  its storage; it is not confirmed in OBS or vMix.
- "Allow other computers" (the overlay on a second PC): listening on the network makes Windows Firewall ask, so it was
  not run in the tests.
- G8 checks that a covered Project Output keeps drawing, which is what a window capture records.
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

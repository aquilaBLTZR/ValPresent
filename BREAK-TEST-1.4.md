# VPresenter 1.4 — Break test report

**Goal:** try to break VPresenter in ways that can really happen during an event, fix what breaks, and make sure
the fixes do not change features that already worked.

**How:** the app was driven from scripts with real keyboard and mouse events through the Chrome DevTools Protocol.
That covers the main window, Project Output and the lyrics overlay for OBS / vMix (Chroma Output until it was replaced,
see below), with VJ loops recorded as real MP4 clips inside the app.
Test songs came from the app's own library (LAHAT NG BAGAY, HIMNO #000 - DOXOLOGIA, MILLENIAL REIGN,
HIMNO #136 - AWIT SA ABULUYAN (MULTI-LANGUAGE) with 473 lines, PANANAMPALATAYA, PAG-ASA'T PAG-IBIG for very long lines).
The scripts are in `tools/break-test` (run `node tools/break-test/run.mjs`).

**Result:** 310 automated checks (112 for 1.4, 40 in batch I for 1.4.1, 28 in batch J for 1.4.2, 38 in batch K, 35 in batch L, 21 in batch M, 16 in batch P and 20 in batch N for 2.0) plus 3 manual checks of the close warning
(Keep, Close, no output open).
Before the fixes, 12 problems were found (table below; the placeholder part of #7 was found while fixing it, #11
when the tests were moved to a second screen, and #12 while testing the new transitions).
After the fixes, every check passes. The whole suite was re-run on a clean profile to check for regressions.
24 of the checks (batch H) cover the transitions and REVEAL options added later in 1.4 (H13–H15 came with 1.4.1).
12 more (batch O) cover the lyrics overlay for OBS / vMix that replaced Chroma Output.
A few checks sample a transition at a fixed moment (e.g. 380 ms in). With another heavy program running (video editing
was using 2–3 CPU cores during the last runs), one of them can fail now and then, a different one each time; it passes
when that batch is run again.
Once, in a full run during the 1.4.2 work, batch H lost its place partway: the live line went back to 0 and a song
was missing, so the rest of H failed. It did not happen again, in H on its own or in the next full run (178 of 178), and
the cause was not found.
The last full run, for 2.0, passed 292 of 293. The one that failed, N16, was a fault in the check itself (it read the
PROJECT side without showing it, and only the side on view is watched); the check was fixed afterwards but not run again.
The alignment changes (title bar logo, playlist header, LYRIC POSITION), the splash and the walkthrough came after that run;
batches P and N were run on their own after the walkthrough (32 of 32 passed, with N16 fixed), and again after it was
reworked into a hands-on run of a whole song (34 of 34; P twice more on its own, 15 of 15 each time), and after the
file manager step, the start in SINGLE and the removal of the 1.3 starting guide (P 16 of 16, N 19 of 19).
After the empty library, the file manager at half the window in LIST, the Presets column and the 40 / 60 stage: F 6 of 6,
I 40 of 40 and P 16 of 16; N19 (the new layout check) passed. Checks that still expected the old defaults were brought up
to date (I5 and J1: the Walkthrough menu; I11: the playlist runs down to the file manager; J12: the last playlist leaves
the library empty; K12-K19 switch to icons first and, like L, use the open playlist's folder; L7: PROJECT set to icons;
M: its test picture is made by the batch, as assets/splash.png is gone), and Esc now closes an empty Playlist Manager (N2).
That re-run was stopped during batch J (I 40 of 40, J 8 of 8 so far); J, K, L, M and N were not run again since.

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
OBS loads it. Since 1.4.2 the subtitle-mode parts of C14 and H11 use Subtitle Output (`/subtitle`), opened in its own
window next to Lyrics Output, as each OBS / vMix source is its own page. The tests check the picture itself: only the lyric is drawn, the rest is fully transparent, and glow and shadow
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
  speed. There are 100 style + 80 animation presets (50 before 2.0.16), all different and all valid (every font is in the Font list, which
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

## 1.4.2 features (batch J)

Batch J (28 checks) covers what 1.4.2 adds. Each one passed in the final run:

- **Menu bar** (J1–J6): the header is File / Edit / Window / Settings / Show / Help in words, with no icons. Every
  menu opens top-down under its title. The File categories (Import, Save as.., Delete) open their own top-down
  submenus beside them (Import includes Load Playlist). Window has Project Output, VJ Loop Output, Chroma Output,
  Lyrics Output and Subtitle Output. A click opens a menu, hovering another title while one is open switches to it, and Escape or a
  click outside closes it. Arrows, Enter and Escape work, and the lyric keys do not move the lyric while a menu is open.
  Every command opens its window: About (with the version), the three Help placeholders, Keyboard Settings, Output
  Settings, Themes, Lyrics Output and Subtitle Output.
- **Triangle rule** (J4): a diagonal mouse path from Import to the bottom of its submenu passes over "Save as.." on
  the way. The Import submenu stays open the whole time. Moving straight down onto "Save as.." still switches to it.
- **"Are you sure"** (J7, J11): Delete Current Song, Delete Song and Delete Playlist ask in the app first. Cancel keeps
  the song or playlist.
- **VPresenter Library** (J8–J12, J25): the library shows only ADD PLAYLIST, with no other buttons or help text.
  ADD PLAYLIST opens a clean, empty playlist under the new name. A click on a playlist opens it and the library stays
  open. Switching back brings the first playlist's songs, look and loop links back, with the loop video still there.
  Both playlists and the open one survive a reload. Right-click on a playlist gives Save Playlist and Delete Playlist.
  Save Playlist writes one `.vplibrary` (header `VPLIB001`) with the songs, settings, loop links and loop videos.
  Loading it adds "Playlist 1 (2)" with everything back. Delete Playlist asks first. Deleting a playlist removes its
  loop videos, but keeps any that another playlist still uses. Deleting the last playlist leaves the library
  empty (2.0: nothing listed, no name next to PLAYLIST), and a song added then makes "Playlist 1". Double-clicking a playlist's name, in the library or next to PLAYLIST, renames it in place.
- **Song files** (J13, J14): a `.vplyrics` names its look preset (or none) and spells out the animation (in / out,
  reveal, speeds, movement). Loading it brings them back. A hand-made file with only the animation block still gets
  that animation. A `.vpsong` saved in LAYERS opens in LAYERS, with its layer composition, a lyric linked to a whole
  column, and the preset names.
- **Chroma Output** (J15, J17): it opens from the Window menu with lyrics only on green, then blue, then a custom
  colour typed in the box that the colour square on its menu item opens. It follows line changes and hide, and closes cleanly. Its own save does not touch the
  playlist in storage; only the main window saves.
- **Subtitle mode (G)** (J16): Chroma Output's own switch, in the colour square's box (not a Window menu item). Arial,
  with a drop shadow straight down-right (same x and y offset, 0 blur). Project Output keeps the normal look.
- **Lyrics Output and Subtitle Output** (J26, J27): two web pages for OBS / vMix, `/overlay` and `/subtitle`, open
  at the same time in headless Edge, each in its own window. Lyrics Output keeps the lyric's own look and Subtitle
  Output is always Arial with the hard shadow, with Chroma Output's Subtitle Mode off and on. The server counts each
  page apart and the Window menu shows a dot for each. The Lyrics Output window has only its address (with COPY) and
  "Allow other computers": no subtitle switch, no vMix data, no how-to text. The Subtitle Output window has its own
  address, the vMix data, the vMix title and the OBS text file, and no switch of its own.
- **Subtitle Output for vMix and OBS** (J18–J20): `/data/lyrics.json`, `.xml` and `.txt` give the current library line,
  empty while hidden. The XML is escaped (`&` and `<` tested by adding them to a real line for one check). The OBS
  text file follows the lyric, is empty while hidden, and stops changing when turned off. In the tests it is written
  inside the test profile (`--vp-text-dir`), never in Documents. SAVE THE vMIX TITLE gives a vMix GT title (`.gtzip`).
  The test reads the zip with node's own CRC: the entries are stored like vMix's own titles, in the same order, with
  the right CRCs. Inside is a text field "Lyric" in Arial Bold with a 0-blur drop shadow down-right, and fades out and
  in on every text change (0.3 s).
- **VJ Loop Output** (J28): opened from the Window menu, it plays the live loop with the lyric hidden, follows a loop
  change, and in LAYERS plays the layer composition. The main window does not take it for Project Output: with only
  VJ Loop Output open the main window is not "output connected" and the lyrics stay on; Project Output opened next to it
  shows the lyric as usual and stays connected after VJ Loop Output closes.
- **Performance Check** (J21): CPU, RAM and VRAM in percent and the frames per second, in the header; unticking it
  hides them. On this laptop the app ran on the Intel GPU, which has no memory of its own. VRAM first read 0 % because only
  memory on a graphics card was counted; it now counts the shared GPU memory when the app uses none on a card.
- **Light mode** (J22): menus, submenus and the library panel are light with dark text.
- **MAP MODE on the menus** (J24): the commands moved off the header into menus, so MAP MODE now works on menu
  items too. A click on Window > Chroma Output arms it without running it, the next key becomes its key, and the menu
  shows the new key. Plain menu items (Help > About) do nothing while mapping. The open menu sits above the MAP MODE
  bar, which covered it at first.

Behaviour change in 1.4.2: Subtitle Mode (G) no longer changes Lyrics Output. An OBS / vMix source that used Lyrics
Output with Subtitle Mode on needs the Subtitle Output address (`/subtitle`) instead.

Found and fixed while building 1.4.2:
- A `.vpsong` saved in LAYERS opened in SINGLE. Loading a song saves it once, and that save wrote the current layout
  over the one in the file before it was read. The layout is now read while the file is checked.
- The test helper's main-window matcher also matched the new Chroma Output window (`?chroma=1`). It now leaves out
  both output windows (`isChroma` added).
- The first vMix title was a XAML title, and vMix cut between lines: XAML titles cannot animate a text change. It is
  now a GT title with `DataChangeOut` / `DataChangeIn` fades, in the format of the GT titles that come with vMix.
- The menu bar replaced `window.vpConfirm` (the 1.4.1 "are you sure" box) with its own box, so deleting a loop
  waited for a button that was never there (batch I stopped). The menu bar now keeps its own box (`vpmConfirm`) and
  leaves the 1.4.1 one alone.
- With Lyrics Output and Subtitle Output open as two tabs of one headless browser, the first page's lyric stayed at
  opacity 0: a tab that is not in front is a hidden page, and the browser pauses its animations. Not an app problem
  (each OBS / vMix source is its own visible page); the test helper now opens each page in its own window
  (`openWindow` in `overlay.mjs`).
- Older checks that used the header icon buttons were updated: F4 / F5 now look for the menu titles and the close
  button at 900×600 and 1366×768, and I5 checks the menu bar instead of the icons.

## 2.0 features (batch K)

Batch K (35 checks) covers what 2.0 adds. Its test files are made in the page (two short MP4 clips) and written to the
file manager's Desktop folder, which is inside the test profile (`--vp-desktop-dir`); the lyric file is SA ISANG ARAW
LANG from the bundled library. Wireless Control listens on 127.0.0.1 only during the tests.

- **Name and version** (K1): the title and the brand read vPresenter 2.0, `VP_VERSION` is 2.0.0.
- **VPCodec** (K2–K5): the VPCodec button opens its own window (no panel in the page). With two videos queued, CLOSE
  hides the window and the conversion goes on, with the progress on the VPCodec button. Each .vpc (header "VPC1") is
  written to a `vpcodecs` folder next to its own video (two different folders here). ADD ALL TO VJ LOOPS adds both.
- **Drag and drop from Explorer** (K6–K8, real file drops through `Input.dispatchDragEvent`): a video on the VJ panel
  becomes a loop and the panel lights up while dragging; a .txt opened the lyric editor (since 2.0.16 it does nothing); a video on an
  empty layer slot fills that slot.
- **Web Project Output / VJ Loop Output** (K9–K11, headless Edge): both pages connect and are counted; /project shows the
  live line and the live loop (video playing), /vjloop the same loop with the lyric hidden.
- **File manager** (K12–K19): Desktop lists its folder; arrow keys move the file selection, not the lyric;
  Ctrl+Shift+N makes a folder named in place; side by side, a drag from Desktop to Project copies and a drag onto a
  folder inside Project moves; a file added on disk shows up by itself; double-clicking the name renames; Delete asks,
  then deletes; a folder dragged onto the VJ panel adds its video (the converted .vpc from its `vpcodecs` folder in place
  of the original, see below).
- **Wireless Control** (K20–K27, two headless Edge windows as phones): three links on this computer; a phone gets the
  song's lines, the loops and the preview, and the operator sees its name; it changes the line, the next line, the loop
  and the song; a second device is turned away from a link in use, and the first device cannot take a second link;
  Lyric Control has no VJ part and its VJ commands are refused (403); DISCONNECT tells the phone, NEW LINK makes the old
  address answer 404; turning it off stops the server.
- **MIDI shortcuts** (K28–K34, a test controller that feeds bytes through the same code as a real port): the controller
  lights up with its message (Note 36) and is confirmed; a learned note runs Next lyric; a CC button fires once per press
  (not on release) and a CC toggle on every press; a program change plays loop 2; an encoder learned turning right steps
  only when turned right; another controller is ignored; learning a control already in use moves it (with a message);
  a CC fader and a pitch-bend fader set layer opacities (0, 0.5, 1) and the value is saved; Escape stops learning.

Found and changed while testing 2.0:
- A folder whose videos were already converted would have been added twice (the video and its .vpc). A folder now brings
  the .vpc in place of a video that has one in its `vpcodecs` folder.
- The phone preview captured the operator's dialogs when they covered the stage; it now keeps the last picture while a
  dialog or menu is over the stage. With Project Output open it is cropped to the output's 16:9 picture.
- The phone page grew wider than a phone with long song names; the controls now fit 390 px.
- Escape did not stop MIDI learning unless the focus was inside the dialog; it now works from anywhere.
- I25 (1.4.1) caught a change from the new drop handling: files dropped on a layer slot together with a .txt opened the
  text in the lyric editor and lost the slot's "(1 skipped)" message. A layer slot takes videos only again, as in 1.4.1;
  songs and playlists still load when dropped anywhere else (a .txt too, until 2.0.16).

## 2.0 fixes (batch L)

Batch L (35 checks) covers the fixes asked for after the first 2.0 build. Its folder "L Songs" (with "Week 1" inside, and
lyrics from the bundled library) is made in the test profile's Desktop folder; the two .vpc loops are made by the script
(solid colours, 2 s at 30 fps). The drives are folders in the test profile standing in for drives (`--vp-drives-dir`):
"Local Disk (C)" and "Data (D)", and "SD Card (E)", which the checks make and remove to plug a card in and pull it out.

- **LIST view** (L1–L7): the list button turns a side into rows with Name / Size (Type and Modified when it is wide
  enough) and closed triangles on folders; a column click sorts by it, again the other way, folders first; the triangle
  opens a folder in place (its items follow it one level in) and the open folder is saved; Right opens and then steps in,
  Left goes back and then closes, the lyric does not move; a file written into an open folder shows up under it;
  Ctrl+Shift+N names the new folder in its row; Project keeps its icons.
- **LAYERS place** (L8–L10): the file manager at the bottom left, the layers next to it in the same row and wider than
  both it and the lyrics, playlist and settings as tall as the stage; its splitter widens it up to 30% of the window;
  dragged to the edge it becomes a rail (40 px at most) and the layers grow; its button brings it back.
- **High-Performance Graphics** (L11–L13): with two graphics chips the app draws on the faster one (WebGL names it);
  the Settings item is checked, turning it off writes `{"gpu":"saving"}` to `gpu.json` in the test profile and says it
  applies at the next start, turning it on again writes "performance"; Performance Check reports the chip.
- **MIDI MAP MODE** (L14–L19, the test controller): from the Settings menu, click Show lyrics, press a pad: learned, with
  an N40 badge; letter keys do not map, Backspace removes; after leaving, the pad shows the lyrics; in LAYERS a layer's
  opacity slider learns a CC fader, which then sets 0.5 and 1; without a chosen controller it asks for one and arms
  nothing; MIDI Shortcuts > MIDI MAP MODE closes the dialog and starts the mode, and the Settings menu no longer has its
  own MIDI Map Mode item (the mode starts from the MIDI Shortcuts dialog, L14 too).
- **Web VJ Loop Output with .vpc** (L20–L22, headless Edge): the loop is streamed (`VPCLoop.stats.remote`) and paced by
  the page, at 24 frames a second or more (requestVideoFrameCallback); switching to the other loop takes under 2 s and back
  under 1.5 s from the kept download; with the page closed, the main window changes the loop, and a new page shows only
  the current loop from its first moment (the server used to replay the old one).
  L20 also caught a race now and then: when the page's first loop message came in before the 2.0 block had run, that
  loop was downloaded whole (`remote` 0, `paced` 1). The page now opens its event stream only once it is fully parsed.
  The drive checks caught one more: a listing that came back after a newer one (the LIST switch, then This PC) showed
  the folder that was left; an older answer is now dropped.
- **DESKTOP drives** (L23–L28): DESKTOP starts on This PC, with the Desktop first and then every drive with its type,
  none of them draggable, Up and New folder off; a drive opens (This PC > Data (D)) and Up from it comes back; an SD card
  plugged in shows up by itself as a Removable Disk within 3.5 s, and pulled out while open the panel goes back to This
  PC; a drive cannot be renamed, deleted or given a folder at This PC, and its menu has only Open and Show in Explorer;
  Delete on the card warns that it has no Recycle Bin, then deletes; at a drive's top, System Volume Information,
  $RECYCLE.BIN and a folder with the hidden attribute are not listed, and System Volume Information cannot be renamed.
- **Finishing touches** (L29–L34, the Project side in LIST): a double-click on a folder (or Enter) opens it in place, the
  folder shown stays the same and the other folders stay beside it, and again closes it. The selection box: dragged from
  the blank part of a row over two rows it selects both, Ctrl+box takes one off, in icons from empty space it selects all
  it covers, and a click on empty space clears. Undo / Redo: a new folder named right away is one step (Undo removes it,
  Redo makes it with its name); a rename goes back and forth with Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z (the redo arrow names
  it); Delete moves the file to the test profile's stand-in Recycle Bin and Undo puts it back, Redo deletes it again; a
  move into a folder goes back and again; Undo of a Desktop-to-Project copy removes only the copy; when an item has the
  name again, Undo says so and keeps the step, which works once the name is free. Ctrl+C, Ctrl+V and Ctrl+A now work in
  the file manager: the lyric clipboard keys used to take them whenever the focus was not in a text field (found while
  adding Ctrl+Z; nothing had checked them by keyboard before).
  The real Recycle Bin was checked once outside the app, with the file manager's own handlers: a scratch file in the
  repository's ignored `.dev` folder on D: was deleted (to the Recycle Bin, record found in 169 ms), put back (and its
  bin record removed), and a second put-back of the same item was refused.
- Older checks updated for 2.0 (the app changed on purpose, the checks did not test anything less): I5 and J2 (the
  Control menu and MIDI Shortcuts), J6, J15, J20 and O10 (the name vPresenter in titles and file names), I11 (the file
  manager now sits under the playlist and settings, so it is the file manager that meets the stage's bottom edge), I31
  (VPCodec opens its own window in the desktop app), K12 (DESKTOP now starts on This PC; its Desktop entry lists the
  Desktop folder), L26 (a drive's menu says Expand instead of Open in LIST, where folders open in place), J2 (no MIDI Map
  Mode item in Settings; the Window menu now has Project Output to Screen and VJ Loop Output to Screen), J27 (it now waits up to 8 s for the closed Lyrics / Subtitle Output pages to drop off and records
  how long it took, 0.25 s when run; in two full runs they were still counted at its old single check 1.5 s after the
  browser was stopped) and O6 (it now also prints which part failed: it failed once in four runs of batch O, with every
  part it printed then correct). In the full run with batch M, H3 failed once (one Down arrow did not move the lyric, so the
  next line never came; Screen Output does not touch the lyric keys) and passed when batches H and J were run again and O7 (the close warning now says "browser source", since Project
  Output and VJ Loop Output can be browser sources too).

Not covered automatically: a real phone on the network (needs the Windows Firewall question), a real MIDI controller,
and a real SD card or USB drive being plugged in (the checks use stand-in folders). The real drive list of the
development laptop was read once, outside the app and read-only: C: Local Disk, D: New Volume and H: (a USB 3.0
hard disk) as External Disk, with no hidden or system items at the top of C:.

## 2.0 Screen Output (batch M)

Batch M (21 checks) covers Project Output and VJ Loop Output sent straight to a screen (Window > Project Output to
Screen / VJ Loop Output to Screen), the way vMix's External Output and OBS's Fullscreen Projector do it. The screens
are stand-ins (`--vp-test-screens`): three areas of the test screen, a 60 Hz "Laptop screen" (the main screen, where
the controls are), a 60 Hz "Test LED" and a 75 Hz "Test TV", so no real screen is covered.

- The menu lists every screen with its pixel size and refresh rate; the controls' screen cannot be picked; a screen
  whose rate differs from the main screen is marked, and its tip says loops can judder there and what to set.
- On a screen the output fills it exactly, is always on top, never takes the focus and shows no mouse pointer; the
  operator's preview shows it and the lyric follows the operator.
- Project Output (Shift+F) and VJ Loop Output do not open a second copy while theirs is on a screen.
- The screen going away (a pulled cable, an LED processor restarted): the output hides and waits instead of landing on
  the controls, and comes back on that screen, the same page, when it returns. A size change is followed.
- Refused: the controls' screen, and a screen that already shows the other output. Picking another screen moves the
  output without reloading it. vPresenter's own window put on an output's screen is moved back to a free one.
- Closing vPresenter while an output waits for its screen asks first; Off closes it; sending Project Output to a
  screen replaces an open Project Output window.
- M14: the operator's preview stays under the New Song box in SINGLE. Found by hand while trying Screen Output: since
  1.4.1 the preview (z-index 60) was drawn over any dialog, menu or message that overlapped the stage in SINGLE (in
  LAYERS the middle column has its own z-index, which kept it in). The stage now isolates its layers. The check makes
  the preview take clicks for a moment and reads which element is on top where the two overlap; with the fix turned off
  it finds the preview.
- A full run after the Screen Output work and this fix passed every check (265 of 265).
- M15: Stretch to Fill. A Square LED picture (1080 x 1080) on the wide stand-in LED keeps its shape with black bars, fills
  the whole screen with Stretch to Fill, and goes back; the screen menu has both, and Output Settings the box and the size.
- M16: the file manager's thumbnails. An .mp4 made in the page, a picture and a .vpc written by the test (left half red,
  right half blue) all get thumbnails, made in the helper process (a hidden page of its own); the .vpc one has red on the
  left and blue on the right, so its DXT1 frames are decoded the right way round. Ctrl + wheel and the right-click menu change
  the icon size, and in LIST the hover preview shows the loop's size, rate and length. Item text stays the file name (an
  earlier try wrote the MP4 / VPC mark as text, which batch K read as part of the names).
- Measured while building it: Windows' thumbnailer took 135-750 ms for a video's first thumbnail and blocks the thread
  that calls it, so it runs in the helper; the main process never paused more than 13 ms meanwhile.
- Wireless Control's live preview (batch K): K36 counts the frames a headless Edge "phone" shows, about 29-30 a second
  (H.264, from the helper process) where the picture stream sent about 3; K37 checks that a phone without WebRTC still gets
  the picture stream and that DISCONNECT ends the live video. Not covered: real phones (iPhone Safari, Android Chrome) on
  Wi-Fi; the test phone is on this computer.
- K38: the phone page at a phone's size (390 x 844): after ten NEXT presses the page has not scrolled, NEXT is where it
  was, the rows are compact (34 px) and the live line is in the middle of the list.
- M17: the app's lyrics keep the live line in the middle, in LIST and in GRID (the first line leaves the list at the top).
- M18: the DESKTOP / PROJECT divider, with real mouse events: dragged to 70% (saved), the right-click presets, the arrow
  keys (which do not move the lyric: the lyric keys are caught first at window level, so the divider's keys go through the
  file manager's own key handler), double-click evens them, and in LAYERS the sides are stacked with the same share.
- M19: LIST to an icon view (by the Icons button, which then is the lit one) opens the folder last opened in place, or the folder of the item last clicked (still
  selected; by Ctrl + wheel), and a closed folder at the top keeps the top folder.
- M20: updates from a stand-in feed (`updatefeed.mjs`: latest.yml for the version after package.json's (2.0.1 at first) and filler bytes, served slowly on this
  computer): the background download into the test profile, the title-bar pill, the message, Help's Restart to Update, the
  update window (notes as text), and RESTART & UPDATE asking first while Project Output is open; the test copy only
  records the install. Not covered: the real GitHub release and the installer replacing the app (a first 2.0.x release
  with latest.yml is needed; a local `--publish never` build checked the files: latest.yml, the installer, its .blockmap
  and app-update.yml pointing at the ValPresent releases).
- A full run after these revisions passed every check (274 of 274); batch M passed again (21 of 21) after the last
  change (the lyric list keeps its scroll across a redraw, so a new line glides from where the list was).
- L23 failed when batch L ran on its own: an empty folder returned before the list's view classes were set, so the list
  kept LIST's look in icon view. Fixed (the classes are set first); L passes alone and in the full run.

Why the refresh-rate mark: a vPresenter window on the 75 Hz monitor of the development laptop updated 145 times a
second, the rate of the laptop's own 144 Hz screen (the main screen). Chromium times every window to the main screen,
so on an LED wall at 60 Hz next to a 144 Hz laptop screen the loops judder; setting the laptop screen to 60 Hz too
removes most of it (the two screens still run on separate clocks).

Not covered automatically: a real screen being unplugged and plugged in again (the real events go through the same
code as the stand-ins' remove / add), screens with different scaling (the bounds are set again 300 ms later for that
case), and a real LED processor.

## 2.0 Playlist Manager (batch N)

Batch N (20 checks) covers the Playlist Manager, the window vPresenter now shows first each time it opens. Like batch O it
runs its own vPresenter, so it can test real starts: a fresh profile, a reload, a renderer crash and a new start.

- N1–N2: at a fresh start the manager comes first: a fixed window in the middle, under the title bar, with the rest of the
  app dimmed and inert (nothing of it answers a click around the window) and only IMPORT…, NEW PLAYLIST and OPEN as buttons.
  The library is empty ("No playlists yet", 0 playlists, OPEN off, no name next to PLAYLIST): 2.0 no longer makes a
  "Playlist 1" of its own.
  The Basic Walkthrough starts on top of it (its welcome card) and a real click on Skip walkthrough ends it (saved as
  skipped; its "Don't show this when vPresenter opens" box is there, unticked); the 1.3 starting guide is gone (removed
  in 2.0 with its slides), and nothing comes up after Esc.
- N3: found while writing the batch: with the manager open, X still hid the lyrics. The app's shortcut handler listens on
  the document before the manager's own element sees a key, and the manager only stopped the keys it used. Now every key
  but typing stops at the manager, and the shortcut dispatcher, like the lyric and file manager keys, does nothing while it
  is open (Shift+P still closes it).
- N4–N8: the tiles (the first song's first line (2.0.12: the playlist's name), songs, loops, "Opened Today", CURRENT, the open playlist first), search by
  a song title, the pointer across a picture going through the songs (2.0.12: keeping the name), arrows and Enter, double-click, clicks around the
  window doing nothing.
- N9–N11: the right-click menu (Open, Rename, Duplicate, Save Playlist…, Delete Playlist…; Esc closes only the menu), F2
  renaming in place, Duplicate, Delete asking first (Cancel keeps it), NEW PLAYLIST asking for a name.
- N12: LIST view with its dates and sorting, Ctrl + wheel sizes, all remembered. Found here: the first song change after a
  start did not count as a change (the songs drawn before the 2.0 block ran were not taken as the starting point); fixed.
  Playlists from before 2.0 have no dates yet, so their cells show a dash until they are opened or changed.
- N13: a `.vplibrary` dropped on the manager is added and selected, with the aspect ratio it was saved with; Help > About
  and messages show above it.
- N14: the books icon next to PLAYLIST opens the manager (its right-click the short library list); File > New Playlist
  opens the manager's NEW PLAYLIST box. Found by batch J: the library list was to show only ADD PLAYLIST, and a PLAYLIST
  MANAGER button added there was taken out again.
- N15: each playlist keeps its own aspect ratio: Square LED (stretched) set in one playlist through the same path as
  Output Settings, another playlist opens on its own 16:9 and the first comes back on 1:1 (checked on the stage's canvas);
  the tiles show 1:1 and 16:9; NEW PLAYLIST with Portrait opens on 9:16 and leaves the others alone; Duplicate keeps it.
- N16–N17: the file manager's PROJECT side is the open playlist's own folder (Project\<playlist name>), named in its tab: a
  file put in one playlist's folder is not in another's and is there again on going back; renaming the playlist renames its
  folder (the file kept); deleting a playlist asks first and says its folder stays.
- N18: a reload and a renderer crash (the automatic reload) go straight back to the playlist; a new start shows the manager
  again with the last opened playlist selected, on its own aspect ratio and folder. LAYERS stays through the reload and the
  crash, and the new start opens in SINGLE; the Basic Walkthrough, skipped in N1 and not finished, starts again, and its
  "Don't show this when vPresenter opens" box is saved.
- N19: the layout on a 1920 × 1080 screen (emulated): Playlist, Lyrics Settings and Presets are three columns on top, the
  file manager under all three is half the window high and in LIST, the preview takes 40% of the right side and the VJ
  loops and lyrics 60%; LAYERS keeps the three columns with its stage after Presets; at 1120 px wide the presets go back
  into Lyrics Settings.
- N20: no script errors.

## 2.0 Walkthrough (batch P)

Batch P (16 checks) drives the walkthrough as a new user would, with real clicks and keys, a song from the bundled library
(A SONG IN OUR HEARTS) and a test video dropped as from Explorer (made in the page, written to the test profile's desktop
folder). Saving is caught before the Save As box (the file names are recorded).

- P1: the Walkthrough menu sits between Show and Help with Basic and Full; Basic opens on a welcome card in the middle
  whose buttons line up (same top, 36 px, Start's arrow beside the word: found from a screenshot, the arrow had dropped
  below the word because the button's class `main` picked up the app's `.main` rule, a flex column; the walkthrough's
  classes now all start with `vpw-`); a click anywhere on the app reaches the guard, the window buttons still work.
- P2–P3: only the books icon takes a click; the Playlist Manager opens and NEW PLAYLIST is ringed while the rest of the
  manager still works; CANCEL on the name goes back a step; a name and CREATE make the playlist, close the manager and
  start "Find a song" with the focus in the search.
- P4: typing a title (the lit part grows over the results), opening the song (CANCEL goes back with nothing added) and
  SAVE AND EXIT each move the walkthrough on.
- P5: "Your files" (before the loop) lights the file manager; double-clicking a folder in it (LIST: it opens in place)
  moves on, and the loop step's card says to drag a video from the file manager.
- P6: a video dropped on the slides (guarded) is refused; one dragged from the file manager onto the loop panel is added, and clicking it plays it.
- P7: the Window menu's items are ringed above the menu with the card clear of it; Project Output opens the output.
- P8: a click on a slide, ↓, X and Z each move it on, with the slide live, the next one, hidden and shown again.
- P9: a dialog opened during a step (Output Settings) lifts the spotlight and takes clicks; closing it brings it back.
- P10–P11: a preset moves on to saving; the song's right-click menu opens clear of the card (found in the dev copy: the card
  covered it; the card now keeps clear of the popups a step names and of open menus); Save song, Save lyrics and, from the
  Playlist Manager's right-click menu, Save Playlist… each save their file (.vpsong, .vplyrics, .vplibrary) and move on.
- P12–P14: the end card's Full Walkthrough saves Basic as done and starts Full; chapters (1 / 9), Skip chapter, Back to the
  chapter before; the card's × saves Full as skipped and leaves nothing behind.
- P15: Basic starts by itself at a start with nothing saved and after a skip, not once it is done or with "Don't show this
  when vPresenter opens" ticked, and never on a plain reload.

The Full Walkthrough was also run end to end in the dev copy (LAYERS) by a script: all 51 steps moved on from real clicks,
keys and menus, with no errors. Found on the way and fixed: Themes opens the look picker (not a submenu), so that step now
opens it and closes it; a click on a slide or a column could be missed when the list or deck redrew between press and
release (now taken from the press); the deck tools step only took a new column (now a new layer too); where the card does
not fit beside the lit part it narrows, and where a popup sits in the middle of the lit part (the slot picker) it moves to
the free place nearest it; the card's buttons stay together when its footer has to wrap; messages stay under the card.

Also found while trying the first version: a key cap could wrap away from its bracket ("( / Shift+S )"); key caps in
brackets now stay together.

## 2.0.1 features (batch Q)

Batch Q (10 checks) runs in a playlist of its own with a song from the bundled library (LAHAT NG BAGAY) and test videos
made in the page; the browser output is loaded in headless Edge, as OBS would.

- Q1: the menu bar reads File, Edit, Output, Control, Settings, Show, Walkthrough, Help.
- Q2: in LIST, with two rows selected, a press on a selected row's size or date (away from its icon and name) keeps both
  selected and makes the row draggable, only while pressed; on an unselected row it still starts a selection box.
  (L30 found that the first version also did this with a single selected row, where a press on the row's blank part must
  still start a selection box; it now needs several rows selected, as asked.)
- Q3: a click on LAYERS opens the box next to the click (focus on CANCEL, no "don't show again"); Esc cancels; SWITCH TO
  LAYERS hides SINGLE and marks the playlist; Shift+L keeps LAYERS and says so; a new playlist opens in SINGLE; going back
  brings LAYERS with the playlist's loops.
- Q3b: SINGLE playlist (one loop playing) → LAYERS playlist → back: each keeps its loops and the SINGLE loop plays again.
  Found by Q3 in its first run and fixed: opening a playlist set its layout through `vplSetLayout`, which saves, and
  `save()` wrote the loops still in use (the other playlist's, here none) into the opening playlist's song before its own
  were restored, so its loops were lost. The layout is now set without saving (`nosave`); `vlibSwitch` saves once loaded.
  Setting the layout after the restore instead would have stopped a SINGLE playlist's loop when coming from LAYERS.
- Q4: the EFFECTS tab lists 34 effects; Invert dragged onto a clip is added, the clip gets its FX mark and Effects
  Settings shows its card.
- Q5: Project Output draws the live clip's effects: the blue loop inverted is yellow; a Chroma Key on that yellow makes it
  see-through and keeps the inverted (black) box. Note: Chroma Key works on colour only (as OBS's does), so with a dull key
  colour and the default similarity (0.4) black and white are keyed too; the test uses 0.2, users lower Similarity. Flash
  and Blackout cover the VJ picture in the output and go away.
- Q6: a clip's effects go with it when it is dragged, Ctrl+drag copies them, another loop in the slot drops them, undo
  brings them back.
- Q7: MIDI (test device): Momentary on while held, Toggle following the control, a Note switching once per press (its
  Note Off ignored), a fader switching past the middle; a Program Change set to a column command plays that column, one
  set to nothing plays the column of its number.
- Q8: Alpha output in Output > Project Output · web browser: the page in Edge turns see-through (body and screen
  transparent, effects drawn there too) and black again when it is off; saved as `S.webAlpha`.

Also checked by hand in the dev copy: the effects keep animating with the video (the moving box in the test loop moves
frame by frame through Invert), Glow in the browser Project Output (screenshot), and the effects UI in the app's blues.
Batches I (I20: Shift+L now keeps LAYERS), J (J14: a LAYERS .vpsong opened in a SINGLE playlist asks first, and the test
answers SWITCH TO LAYERS) and N (N18: a new start keeps LAYERS in its playlist) were changed to the new rule; K1 now
checks the version against package.json.

Test helper fix found in this round: `overlay.mjs`'s `stop()` killed only the first Edge process, which now hands over to
another one, so the headless browsers of batches J, K and L stayed open and their pages stayed connected (J27 and L22 then
saw connected pages that were closed, and L21 ran slower). `stop()` now also ends the headless Edge that owns its DevTools port.

## 2.0.17 (X1-X7: hidden lyrics at 30% on the stage, show by itself)

- Batch X, 7 of 7. X1: with Project Output closed, the hidden lyric stays on the stage at 30%, exactly in its place, and
  follows position, size and look. X2: over the live preview it lies within 0.4% of where the output shows the line, for auto,
  Full HD, square and square stretched. X3: Project Output, Lyrics Output and Subtitle Output show nothing. X4: with the icon on,
  the next lyric (key or click) shows on every output with its own animation. X5: fast keys while the old line is going out. X6:
  the live line itself, Ctrl + click, the last line, another song. X7: command, MAP MODE, phone, restart.
- Found on the way: with Project Output open, another output size left the stage in its old shape until it was resized, so
  Stretch to Fill looked squashed there. Fixed (`applyOutputSettings` in the preview code), checked in X2.
- Passing on this code: A 17, C 19, G 10, H 24, M 22, T 5, V 7, W 13, X 7. The rest of the round was stopped to release: J was
  cut short (J9 and J10 failed only because W had run before it and left its playlists, which J expects not to be there; run J
  before W), and I, K, L, N, O, P were not run to the end for 2.0.17. Not run: B, D, F, Q, R, S, U.
- Batch M now forgets its stand-in update at the end: its "ready" window opened over the presets in a later batch (W5).

## 2.0.16 (W1-W13: zoom fix, no text drops, My Presets, a look per part of a song, clips changing places, My effects)

- Batch W, 13 of 13. W1: Zoom In and Zoom Out, measured on every frame: the size changes as fast while the line leaves
  (0.0557 / 0.0554) as just before it (0.0589 / 0.0585). On 2.0.15 Zoom In at 5 s jumped by 2.31% during the exit, against
  0.79% in the same time before it. W2: a real mouse drag on highlighted text starts nothing, on the page and in the song
  editor; dropped text and a dropped .txt open and change nothing; IMPORT .TXT still reads a file. W3: 80 animation presets,
  all different. W4: My Presets, also after a restart. W5: presets dragged with the mouse from the panel, My Presets and the
  big view onto lyrics in LIST and GRID. W6: each part's look on Project Output, `/overlay` and a mirrored `/subtitle`, going
  forward, back and jumping; on every frame drawn during a change (57 to 59 of the old line, 193 to 216 of the new) no old
  line in the new look and no new line in the old one. W7: an edit belongs to the live part. W8: marks move with their
  lines, undo and redo. W9: `.vpsong`, `.vplyrics`, `.vplibrary`, broken marks left out. W10: another song keeps its own look.
  W11: clips dragged onto each other with the mouse change places in a layer and across layers, with their effects; the one
  that plays goes on playing; one undo puts both back; Ctrl+drag copies over. W12: overlay videos dropped on MY EFFECTS, a
  broken and a repeated one left out; dragged onto a clip, one goes to the layer above on Screen and Project Output blends
  it; a second one gets a new layer. W13: they outlive their VJ loop and a restart, and their video goes only when nothing
  uses it.
- W6 compares the frames without Wave. With Wave on Project Output and on two Full HD pages in Edge at once, this laptop's
  processor was full and Project Output fell to 5 to 18 frames a second (measured by hand; other programs were open). Wave
  alone, with Project Output open, takes about one and a half of its 8 threads; Still takes almost none. It is the same
  Wave as in 2.0.15.
- Changed to the new rules: K7 (a dropped .txt does nothing), I3 and I23 (80 animation presets, Wave and Tracking among them),
  J2 (Settings has Update Automatically since 2.0.3) and J26 (Broadcast Link's option in Lyrics Output since 2.0.9). K3 watches
  the conversion's progress without gaps.
- The runner and batches N and O waited a fixed 2.5 to 4 s for the app; it now takes 4 to 14 s to start on this laptop, so whole
  runs stopped before the first test. They wait for the app itself now (`ready()` in `bt.mjs`), and the app is closed when a
  run stops on an error.
- All passing on the final code: B 11, C 19, I 40, J 28, K 38, L 35, N 20, O 12, P 16, Q 16, S 9, T 5, W 13; H 24 and V 7 on the
  same main script, before the clip swap and My effects were added. J21 (Performance Check) failed once, when its first menu
  click did not register, and passed in the next run. Not run for 2.0.16: A, D, F, G, M, R, U.

## 2.0.15 (V1-V7, R12, S2 / S3: Tracking, Wave, movement speed, columns, Broadcast Link)

- Batch V, 7 of 7. V1: with Tracking Out the old line's letters spread to 1.43 times its width, with Tracking In the new
  one's close up from there to their places, the last frames without a jump. V2: the other way round (closing to 0.71 times
  as a line leaves, opening from there as one comes in). V3: Zoom In's clock runs at 0.50 / 0.99 / 2.01 at 0.5× / 1× / 2×;
  the slider moved while a line zooms changes the scale by at most 0.0013 in one frame; double-click = 1×; off on Still.
  V4: kept after a restart; out-of-range values put right. V5: Wave ripples on Project Output (142 frames a second here) and
  on `/overlay` in headless Edge, not on a plain subtitle and not in the main window while the preview is on; Still stops it.
  V6: LAYERS, 2 layers × 3 columns: the other columns' clips are ready before they are played; a column starts 33-41 ms after
  the click, both layers in the same frame. V7: main window minimized: the next line comes after 458-472 ms at 400 ms of
  transition (fade, letters, blur, tracking); Hide and Show finish, the VJ loop changes, a MIDI fader sets a layer's opacity.
- V7's fault is older than 2.0.15: on 2.0.14 no line changed at all while the main window was minimized (tried with five
  transitions). The change waited for `Animation.finished`, which a window that draws no frames never gives. MIDI faders and
  knobs (`requestAnimationFrame`) and a loop change in SINGLE without Project Output had the same fault (seen when batch V
  first left the window minimized for batch K).
- Column changes measured by hand, 4 layers × 3 columns of 1080p MP4 and .vpc clips, 9 changes: the transition started
  334 ms after the click on average (712 at worst), the layers 266 ms apart; now 81 ms (150 at worst) and 0 ms apart; the
  output's longest pause between frames went from 62 to 43 ms on average. Eight Full HD clips kept ready take about 350 MB.
- Wave's first version ran at 12 frames a second: Chromium decodes the filter's pictures for every frame, and they were
  1920 px wide. With small ones, smoothed in the filter, it runs at 126 or more.
- Broadcast Link tried by hand with a real quick tunnel (test lines, closed afterwards): Cloudflare connected after 4.7 s, but
  the address answered only about 33 s later (NXDOMAIN, then error 530). 2.0.14 said "live" at 4.7 s; now it does at 37.7 s,
  and the link opens at once. R12 (`broadcast-unit.mjs`, no tunnel): the states before and after the address works, no
  internet, a dropped quick link replaced by a new one, an own domain that points elsewhere.
- S2 / S3: an effect tile only drags; a click, a press held and Enter play nothing, its command still does.
- Every batch but U was run with the changes: A 17, B 11, C 19, D 12, F 6, G 10, H 24, I 40, K 38, L 35, M 22, N 20, O 12, P 16,
  Q 16, R 12, S 9, T 5 and V 7, all passing; J 26/28 (J2 and J26, the two older checks named under 2.0.13). K3 (VPCodec's
  progress on its button) fails now and then since 2.0.14: the new converter can be done before the check looks.
- Batch order: G7 / G8 fail right after Q, on 2.0.14 too (see the README). M19 made its folder in the Project folder itself and
  not in the open playlist's, which stopped the batch there; it now makes its own playlist, so M runs alone too.

## 2.0.14 (U1-U7: VPCodec in Rust)

- Batch U, 7 of 7. U1: the VPCodec window finds `vpcodec.exe`. U2: a 1.5 s H.264 MP4 recorded in the page (blue, a white
  bar moving) is converted by vpcodec.exe on the graphics chip (not the page) into `vpcodecs\U Blue.vpc` next to it.
  U3: 320 × 180, 30 fps, 45 frames, deflated, the frame table adding up to the file. U4: the middle frame decoded here
  (BC1): the blue within 5 of #1d4ed8 in the corner and low down, the white bar 39 px of its 40, and it moves between
  frames. U5: Frame rate 25 and Smaller files Off: 25 fps, 37 frames of exactly 28,800 bytes, green right. U6: a WebM that
  grows from 320 × 180 to 480 × 270 half way (vpcodec.exe stops: "The video changes size part way") is converted by the
  page's converter into the same place. U7: PREVIEW plays it and ADD TO VJ LOOPS adds it.
- Batch K, 38 of 38: K2-K5 (VPCodec's own window, converting while closed, the `vpcodecs` folders, ADD ALL) now run
  through vpcodec.exe.
- Measured by hand with `vpcodec bench` / `convert` on stock clips (i5-10300H, 8 threads, Intel UHD + RTX 2070):
  10 s of 1920 × 1080 at Max 1280 wide, 300 frames: the page's converter 66.7 s (headless Edge, 84.9 MB), vpcodec.exe
  7.0 s with the software decoder and 5.8 s with the graphics chip's (87.5 MB); 50 s of 3840 × 2160 H.264, 1250 frames:
  54.5 s software, 33 s on the graphics chip. Quality against the scaled source: 39.7 dB against the old encoder's
  37.2 dB at 1280 wide, 43.6 against 37.3 dB on a 1920 × 1072 clip. The graphics chip's frames are identical to the
  software decoder's. vpcodec.exe stops with a message on a H.264 High 4:2:2 file, which Windows cannot decode (the
  page's converter then tries, as in U6); a video turned 90° comes out upright, as ffmpeg shows it.

## 2.0.13 (T1-T5: subtitles higher, Mirror presentation)

- Batch T, 5 of 5. T1: Subtitle Output in headless Edge at 1920 × 1080 puts the subtitle's text line with its bottom at
  756 px (70%), centred, still white Arial with a hard shadow. T2: Chroma Output's subtitle mode puts it at 70% of its own
  window; with subtitle mode off the lyric is back in the middle with its own look. T3: Mirror presentation switched on in
  the Subtitle Output dialog (saved): Subtitle Output and Chroma Output take the lyric's font, yellow and black outline and
  reveal it letter by letter from the left, at the same place and the same 40 px size. T4: switched off in the Chroma Output
  dialog: white Arial and a plain fade again; the command switches it on and off (get / set for MIDI). T5: the vMix title's
  lyric box is 586-756 of 1080.
- The measure is the text line: `.screen-text` keeps a bleed padding (0.35em) round the text for outlines and glows, so its
  box ends 14 px under the text at 40 px.
- Batches C (19/19) and H (24/24) pass with the change; J 26/28: J2 (the Settings menu has had Update Automatically since
  2.0.3) and J26 (Broadcast Link's option in the Lyrics Output dialog since 2.0.9) are older checks the app outgrew, not
  this change; J15-J17 and J27 (Chroma Output, subtitle mode, the two web pages) pass.

## 2.0.12 (S6-S9, N4 / N6: effects as VJ loops, playlist names on the Playlist Manager's pictures)

- Batch S, 9 of 9 (S1-S5 as in 2.0.11, with the tile's new press: a click switches, held 0.35 s plays while held).
  S6: the Fade Flash Fast tile starts a drag carrying its id; dropped on an empty layer's slot it becomes VJ loop
  "Fade Flash · Fast" (group VISUALS, its drawn picture) in that slot, the layer is set to Screen and the tile shows IN
  LOOPS. S7: dropped again on the next slot it goes in as the same loop (no copy); Flash Slow dropped on a layer that has a
  picture clip leaves that layer on Alpha and the message says to set Screen or Add. S8: Project Output plays the column:
  the picture clip, and over it the effect clip (1080 px) on its Screen layer, both moving. S9: SINGLE: right-click > Add
  to the VJ loops adds Flash Fast, and its menu then says "Already VJ loop 4" (greyed).
- The six loops were checked against the bar data: decoded, they differ by at most 2 of 255 inside the bars. On the
  stage, Flash Medium on a Screen layer over a blue loop shows white bars with the blue between them.
- Batch N, 20 of 20: N4 now checks that each tile's picture shows the playlist's name, N6 that it keeps the name while
  the pointer moves across it (it used to go through the songs).

## 2.0.11 (S1-S5, Visuals)

- Batch S, 5 of 5. S1: VISUALS sits between the playlist and EFFECTS and holds VIDEO EFFECTS > FLASH: Flash and Fade
  Flash, each Fast / Medium / Slow, every tile drawing its bars. S2: a real click switches Fade Flash Fast on (the stage,
  the ON mark, the note under the tiles) and off; a press held 0.8 s plays it while held. S3: in the tab the arrows move
  between the tiles, Enter switches the effect on and Escape stops it, and the lyric does not move.
- S4: Project Output draws it over the VJ picture and under the lyric, at 24 frames a second (Fade Flash Fast), 6 (Flash
  Slow) and 12 (Flash Medium), one at a time; "Video effects off" stops it. S5: seven commands (the six effects learned
  by MIDI as Hold); a key switches one on and off; a learned pad plays Fade Flash Slow while held.
- The flash bars were checked against the clips: rendered back at 1920 px they differ from the clips only at bar edges
  (anti-aliasing; 318 of 138,240 pixels for Flash, about 100 for each Fade Flash).
- Batch Q (the EFFECTS tab beside it, Flash / Blackout / Strobe, MIDI Hold) was run with this tab in place: 16 of 16.

## 2.0.10 (R9-R11, Wireless Control over Broadcast Link)

- R9: in Wireless Control the Broadcast Link option shows only while Wireless Control is on, right under its note, and gives
  Full / Lyric / VJ Loop Control each an address over the link (`<link>/control/<its key>`). R10: the phone page over the
  stand-in link in headless Edge connects without the event stream (it asks for the state), shows the song and the live
  line, gets preview pictures (480 px JPEG), and a tap on a line changes the lyric here and comes back to the phone in
  about 0.8 s; the dialog shows the device "over the internet" and the link's state counts it. R11: DISCONNECT reaches
  the phone at its next answer; a wrong key (404), a VJ command from Lyric Control (403), a WebRTC offer over the link
  (404: its answer would hold this computer's local addresses) and a POST to an output page (405) are refused; with
  Wireless Control off its links answer 404.
- No real tunnel this time: the requests are the same kinds (long polls, POSTs, single pictures) that passed through
  Cloudflare in the 2.0.9 test. Batch K (Wireless Control on this computer) was run again: its Wireless
  Control checks (K20-K27, K36-K38, the live video included) passed, 37 of 38 in all. K30 (MIDI) still expected a CC
  button held 1.7 s while learning to be learned as Toggle, as before 2.0.4; it now checks 2.0.4's learning: a CC held
  down while learning is Hold (lyrics on while held, hidden again when let go), one that sends only its on value is
  Toggle after 4 s (off, then on at each press).

## 2.0.9 (R1-R8, Broadcast Link)

- Batch R runs with a stand-in link (`--vp-broadcast-test`: the link is the Broadcast Link server's own address on this
  computer, no tunnel). R1: off at start; its option in Lyrics Output turns it on, and Subtitle Output / VJ Loop Output
  show it on with their own addresses. R2: without the key, with another key, at the root and for the service worker the
  link answers 404. R3: the four pages over the link in headless Edge show the lyric (transparent), the subtitle look
  (Arial), the lyric and the loop, the loop only; each counts as connected. R4: a new lyric reaches them (about 0.4 s,
  most of it the lyric's own fade). R5: Alpha output reaches VJ Loop Output's page. R6: NEW LINK asks first, then the old
  link answers 404, the new one works and the old pages stop counting. R7: off from Subtitle Output stops the link and
  Lyrics Output shows it off. R8: OWN DOMAIN… refuses a wrong hostname or token with a message, keeps a saved token
  encrypted (not in broadcast.json as text, never shown) and FORGET removes it.
- Found while testing: the VJ Loop Output page over the link took itself for Project Output (its address carries the
  key before /vjloop), so it showed the lyric and ignored Alpha output; it now reads its address without the key. The
  first answer of a poll had number 0, which also means "a new page", so a page could miss the state sent right after
  it connected; numbering starts at 1.
- One real tunnel, by hand, with the user's OK (dev copy, test playlist lines from the bundled library and test-pattern
  loops): a quick tunnel was up in about 5 s; the same checks as above passed through Cloudflare, Project Output played
  the loop in a browser and showed a new lyric 0.6 s after it changed (0.34 s on the stand-in); turned off, cloudflared
  ended and the address answered 502.
- Batches O and Q (the overlay pages and the browser Project Output, whose address handling changed) were run again:
  O 12 passed, Q 16 passed.

## 2.0.8 (Q15)

- Q15: a clip is played on the stage and then taken off the grid through the real right-click menus: Remove clip, Remove
  all clips in column, Delete column, Remove all clips from layer, Delete layer (with its DELETE box). Each time the stage
  stops playing it, and undo brings the grid back. 2.0.7 kept playing it until another clip was played. Batch I (the
  VJ LAYERS checks) was run again with this change: 40 passed.

## 2.0.7 (Q13, Q14)

- Q13: a loop played on layer 1 in LAYERS is deleted (vpDeleteLoops) with Project Output open: the output no longer plays
  it and the payload has no live clip on that layer; then the same with Project Output closed, on the stage. 2.0.6 kept
  showing it until another clip was played.
- Q14: a playing loop on the stage is made to look frozen (its currentTime stands still): in the 2 s before, nothing is
  nudged; after 1.2 s the watchdog (vpLoopWatch) seeks it once at the frozen time and it moves again.

## 2.0.6 (Q12)

- Q12: with an effect on a clip in a LAYERS playlist and a pad saved for "Layer 1: effects while held", the main window is
  reloaded: it opens in LAYERS with the menu bar, the file manager, the layer grid and the song list, and layer 1 waits for
  its pad (FX mark grey and dashed, the outputs get no effects). 2.0.5 stopped while starting there.

## 2.0.5 (Q11)

- Q11: "Layer 1: effects while held" is listed in MIDI Shortcuts (search "while held": the eight layer rows); a pad tap
  while learning gives it Hold; then layer 1's effects are left out of the outputs (payload fxOff) while the pad is up and
  sent while it is held, with the FX mark grey and dashed and Effects Settings saying WHILE HELD, then HELD; a toggle CC
  does the same while on; the layer's own fxOff stays false throughout; with the control removed nothing is held back.

## 2.0.4 (Q10)

- Q10: a Note pad set to Hold keeps Flash on while held (still on after 0.7 s) and off when let go; Hold leaves a Blackout
  that was already on as it was; a pad let go while LEARN waits for another command still lets go (nothing left held);
  LEARN + keeping the pad down 0.9 s learns Hold (the row's list shows Hold, marked), a tap learns Press, a tap on Flash
  learns Hold; a CC pad held 2 s while learning is still being learned and becomes Hold at its 0; a Note row offers
  Press / Hold / Toggle; Flash over Blackout shows white with the black kept, and the black stays after the Flash; Strobe
  flickers (its animation) after a Flash pulse; a controller that goes away while a pad holds Flash lets go.
- Q5 now reads the cover's two layers (the box's black, the ::after's white).

## 2.0.3 (M22, Q9)

- M22: "Update automatically" off, from the stand-in feed: a new version opens the update window by itself, only after
  another dialog has closed (it waits) and without taking the focus, with SKIP THIS VERSION, REMIND ME TOMORROW and
  DOWNLOAD NOW and the checkbox unticked; Remind closes it and hides the pill for 24 h (a new check opens nothing); Skip
  does the same for that version; Help's check still shows it ("You skipped this version"); DOWNLOAD NOW downloads (only
  CLOSE shown), and with the window closed it opens again by itself when the download is ready (LATER / RESTART &
  UPDATE); Settings > Update Automatically shows it off and turns it on. One test run tries both ways through the test
  copy's `vp:update-test` reset (the feed only).
- M20 now offers the version after package.json's (it offered 2.0.1, which 2.0.1 itself no longer counts as new).
- Q9: the FX mark on a clip (a real click) switches its effects off (grey, `aria-checked` false, the outputs get none,
  each effect keeps its own on / off) and on; on a layer whose effects are off it turns them back on; CLIP EFFECTS in
  Effects Settings switches the clip off; undo brings it back.

Run: batch Q 10/10. Batch M alone crashed in M19 (it lists the open playlist's PROJECT folder, which a fresh profile's
stand-in playlist does not have: it needs the batches before it), so M20 and M22 were run on their own: both pass.
Checked by hand in the dev copy: the window waits while the Playlist Manager is open, the dark and light looks, the FX mark
off in both themes.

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
- The vMix data source and title, and the OBS text source, inside vMix and OBS themselves. The tests check what
  VPresenter serves and writes. vMix's own data source panel and title designer were not driven. The `.gtzip` title
  was compared with the GT titles that come with vMix 28 and opened with .NET's zip, package and XML readers, but it was
  not loaded in vMix itself.
- Maximize / restore and Full Screen (F11) of the main window. The test launcher keeps the window to part of the
  second screen on purpose, so it replaces maximize, and full screen would cover that screen. Minimize and close were
  not pressed either (close is covered by the close warning checks).
- VRAM depends on the Windows "GPU Process Memory" counters. On Windows in another language their names differ, and
  VRAM shows as unknown.
- G8 checks that a covered Project Output keeps drawing, which is what a window capture records.
- VJ Loop Output and Project Output open together both play the loops in the shared renderer process. Their frame
  pacing with both open was not measured.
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

## 2.0.18 (Y1-Y22: songs, presets and VJ loops from Wireless Control)

- Y: 22 passed: each of the three links on the same network and over Broadcast Link (stand-in link, no real tunnel).
- R: 12 passed on the final code (R10, the phone's preview picture, failed once while a second test copy was running).
- K: 36 of 38 passed. K10 and K11 (the loop in the browser outputs) failed: a new function in main.cjs hid the one they need. Fixed;
  checked with R3 and a separate run (the loop shows within half a second). K itself was not run again after the fix.
- Not run for 2.0.18: the other batches, and a real Cloudflare tunnel.

## 2.0.19 (Scrolling mode)

- Released without test runs, as asked: only the code was parsed. To test: the three lines on every output, a glide, a jump, hide / show, looks per part.

## 2.0.20 (Low bandwidth for Broadcast Link)

- Released without test runs, as asked: the code was parsed, and `vpWebm`'s file checked with ffprobe (VP9 frames, length, seeking). To test: a page over
  the link with the option on (MP4 and .vpc), the wait for a copy, turning it off, LAYERS, the CPU while copies are made.

## 3.0.0-beta.1 (Scrolling mode as in DHN Prompter, Sync, Multilanguage, Scrolling Output, Scrolling Control)

- `scroll.mjs`: all passed (the button and its viewport, DHN Prompter's keys and speeds, multilanguage with all 32 lyrics of LAHAT NG BAGAY in their places, Sync
  both ways one lyric at a time, the output window, the browser page, another song, off).
- `scroll-control.mjs`: all passed (its own link beside Lyric Control, each kept to its own; Sync from a phone; the scroll and the lyrics go on while minimized).
- By hand in a test copy: the scroll over a stand-in Broadcast Link, on a stand-in screen, the reading line dragged, LAYERS, a square output, light mode.
- R: 12 passed. It found that Scrolling Control had no address over the link: fixed. Y: 22 passed. M: 21 of 22 (M19 failed after batch R left its folder; it
  passed when M ran first), with the update from beta 1 to beta 2. K: 37 of 38: K36 (the phone's preview at 30 pictures a second) got 12 on a busy computer.
- Multilanguage texts read from the MMTK pictures, against the library's own text where it has the same words: original 98.3%, English 97.5%, Portuguese 99.4%,
  Spanish 99.5% of the words right. Not read by a person yet: `tools/dhn-library/MULTILANGUAGE-TO-CHECK.md`.
- A test window that is minimized draws nothing, and checks fail: use `BT_OFFSCREEN=1`.
- O: 12 passed when run alone, as on 2.0.21. Twice before, on a busy computer, it failed at O2, O8 and O11 (the closed app let its port go too late).
- Not run: the other batches, a real Cloudflare tunnel, a real second screen, a real phone.

## 3.0.0-beta.2 (the Scrolling Output button's menu)

- `scroll.mjs`: all passed, now also through that button's menu (window, web address) and with another playlist opened while it plays in Sync. The menu's
  screens by hand: sent to a stand-in screen, then off. Nothing else was run again: only the menu's three lines changed.

## 3.0.0-beta.3 (an even scroll, faster speeds, Scrolling Control)

- `scroll.mjs` and `scroll-control.mjs`: all passed, with new checks: the speeds, the app and the Scrolling Output at the same place at the same time (under 3 px), and
  the Scrolling Control page itself in headless Edge (its picture, keys, dragging, phone / tablet / laptop).
- Measured in Pro 1.9.0, which has the same scroll code, with clips playing, Project Output open and Sync on: from an even line 1.03 px on average, 7.8 at worst before; now 0.47
  and 2.1. A browser page with each message 5 to 125 ms late: 15.1 px at worst before, 4.4 now. Without Sync, with clips playing, old and new were about the same.
- Not run: the other batches, a real phone, a real network, a real second screen.

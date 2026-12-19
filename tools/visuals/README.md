# Visuals (vPresenter 2.0.11)

The VISUALS tab's ready-made video effects: Flash and Fade Flash, each Fast / Medium / Slow.

- `flash.mjs <EFFECTS\FLASH folder> [ffmpeg]` — reads the bars of the flash clips (`D:\MCGI\VPRESENTER\EFFECTS\FLASH`) into
  `flash.json`: for each clip the bar edges (pixels of 1920) and, per frame, one digit 0-8 per bar (its brightness in eighths).
- `make-data.mjs` — writes `tools/break-test/.dev/feat/visdata.js` (`VIS_FLASH`) from `flash.json`; `node inject.cjs` there
  puts it into `index.html`.

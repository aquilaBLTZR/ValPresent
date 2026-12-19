// Writes the Visuals data (visdata.js in tools/break-test/.dev/feat, spliced into index.html by inject.cjs): the bars of the
// flash clips (flash.json, from flash.mjs).
// node make-data.mjs
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(fs.readFileSync(path.join(here, "flash.json"), "utf8")), pat = n => ({ e: F[n].E, f: F[n].f });
const flash = { hard: pat(1), fade1: pat(4), fade2: pat(5), fade3: pat(6) };
const out = "/* 2.0.11 Visuals data, written by tools/visuals/make-data.mjs: the bars of the flash clips (see visuals.js).\n" +
  "   Do not edit by hand. */\nconst VIS_FLASH=" + JSON.stringify(flash) + ";\n";
fs.writeFileSync(path.join(here, "..", "break-test", ".dev", "feat", "visdata.js"), out);
console.log("flash patterns:", Object.entries(flash).map(([k, v]) => k + " " + v.f.length + " frames").join(", "));

// The scrolling lyrics' font (electron/scroll-fonts.cjs) with a stand-in site: node tools/break-test/scroll-fonts-unit.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const { createScrollFonts } = createRequire(import.meta.url)('../../electron/scroll-fonts.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-font-')), font = Buffer.concat([Buffer.from([0, 1, 0, 0]), Buffer.alloc(30000, 7)]);
let asked = 0, answer = () => { throw new Error('no internet'); };
const f = createScrollFonts({ dir: dir + '/fonts', fetch: async () => { asked++; return answer(); } });
assert.equal(await f.read('bold.ttf'), null, 'no internet: no font, no error');
answer = () => new Response('<html>Sign in to the Wi-Fi</html>'.padEnd(40000)); assert.equal(await f.read('bold.ttf'), null, 'a sign-in page is not a font');
answer = () => new Response(font, { status: 500 }); assert.equal(await f.read('bold.ttf'), null, 'an error is not a font'); assert.equal(fs.existsSync(dir + '/fonts/bold.ttf'), false, 'and nothing was kept');
answer = () => new Response(font); asked = 0; const both = await Promise.all([f.read('bold.ttf'), f.read('bold.ttf')]); assert.ok(both.every(b => b.equals(font)) && asked === 1, 'two pages at once: fetched once');
answer = () => { throw new Error('no internet'); }; assert.ok((await f.read('bold.ttf')).equals(font), 'kept: works offline'); assert.equal(asked, 1);
for (const n of ['other.ttf', '../overlay.json', 'constructor', '__proto__']) assert.equal(await f.read(n), null, n + ' is refused'); assert.equal(asked, 1);
fs.rmSync(dir, { recursive: true }); console.log('all passed');

// Splices pro/feat into index.html between the VP141 markers (vPresenter Pro's copy of the feature files; run: node pro/feat/inject.cjs)
const fs = require('fs'), path = require('path');
const F = path.join(__dirname, '..', '..', 'index.html'), D = __dirname;
const CSS = ['light.css', 'icons.css', 'motionpreview.css', 'presets.css', 'loops.css', 'layers.css', 'effects.css', 'keys.css', 'preview.css', 'hidden.css', 'scrollview.css', 'scroll.css', 'credits.css', 'outputs.css', 'library.css', 'menubar.css', 'v20.css', 'broadcast.css', 'visuals.css', 'myfx.css', 'files.css', 'control.css', 'midi.css', 'screens.css', 'update.css', 'pm.css', 'walk.css', 'pro.css', 'proui.css'];
const JS = ['core.js', 'light.js', 'icons.js', 'motionpreview.js', 'presets.js', 'loops.js', 'layers.js', 'keys.js', 'effects.js', 'preview.js', 'hidden.js', 'scrollview.js', 'credits.js', 'scroll.js', 'vpcworker.js', 'seq.js', 'outputs.js', 'screens.js', 'songfiles.js', 'library.js', 'control.js', 'midi.js', 'menubar.js', 'songsync.js', 'v20.js', 'broadcast.js', 'low.js', 'visdata.js', 'visuals.js', 'myfx.js', 'files.js', 'update.js', 'pm.js', 'pro.js', 'gtz.js', 'audio.js', 'feeds.js', 'clip.js', 'transform.js', 'monitors.js', 'inputs.js', 'share.js', 'project.js', 'recorder.js', 'undo.js', 'dock.js', 'walk.js'];
const read = f => fs.readFileSync(path.join(D, f), 'utf8').trim();
let h = fs.readFileSync(F, 'utf8');
const B = '<!-- VP141 BEGIN -->', E = '<!-- VP141 END -->';
const css = CSS.map(read).join('\n'), js = JS.map(read).join('\n');
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('closing tag inside a block');
const a = h.indexOf(B), b = h.indexOf(E); if (a < 0 || b < 0) throw new Error('no markers');
h = h.slice(0, a) + B + '<style id="vp141Css">\n' + css + '\n</style><script id="vp141">\n' + js + '\n</script>' + h.slice(b);
for (const m of h.matchAll(/<script(?: id="[^"]*")?>([\s\S]*?)<\/script>/g)) new Function(m[1]);
fs.writeFileSync(F, h);
/* the Scrolling Output's page: a small one of its own, with the same viewport */
fs.writeFileSync(path.join(D, '..', '..', 'electron', 'scroll.html'), read('scrollpage.html').replace('/*VIEW-CSS*/', () => read('scrollview.css')).replace('/*VIEW-JS*/', () => read('scrollview.js')) + '\n');
/* Wireless Control's page has the same picture */
const C = path.join(D, '..', '..', 'electron', 'control.html'); let c = fs.readFileSync(C, 'utf8');
for (const [k, f] of [['CSS', 'scrollview.css'], ['JS', 'scrollview.js']]) { const a = c.indexOf(`/*VIEW-${k}*/`), b = c.indexOf(`/*VIEW-${k}-END*/`); if (a < 0 || b < 0) throw new Error('no place for ' + f + ' in control.html'); c = c.slice(0, a) + `/*VIEW-${k}*/\n` + read(f) + '\n' + c.slice(b); }
fs.writeFileSync(C, c);
console.log('injected css', css.length, 'js', js.length);

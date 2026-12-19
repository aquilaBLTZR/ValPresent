// Batch U (2.0.14): VPCodec's converter in Rust (native/vpcodec, vpcodec.exe). The VPCodec window hands each video to
// vpcodec.exe (Windows' decoders, every core but one); the main process writes the .vpc as before. A video it cannot read
// goes to the page's own converter. The test videos are made in the page (MediaRecorder, as mkvid.js) and written into
// the file manager's Desktop folder, which is inside the test profile; the .vpc files are read and decoded here (BC1).
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { connect, isMain, sleep, rec, saveResults, DIR } from './bt.mjs';
const J = JSON.stringify;
let m = await connect(isMain);
const ev = s => m.ev(s);
await ev(fs.readFileSync(DIR + '/setup.js', 'utf8'));
await ev(fs.readFileSync(DIR + '/mkvid.js', 'utf8'));
await ev(`vpkClose&&vpkClose(true);if(vpPlaylistManager.isOpen())vpPlaylistManager.close();vpWalkthrough.stop();1`);
const roots = await ev(`window.vpDesktop.files.roots()`);
const DESK = roots.desktopDir || roots.desktop;
if (!/bt-profile|break-test/i.test(DESK)) { rec('U0', 'The Desktop folder is in the test profile', false, DESK); saveResults('resU.json'); process.exit(1); }
const DIRU = path.join(DESK, 'U Tests');
fs.rmSync(DIRU, { recursive: true, force: true }); fs.mkdirSync(DIRU, { recursive: true });

// a recording of a canvas: a solid colour with a white bar moving along y 80-100; `grow` makes the canvas bigger half way
// (a video that changes size part way, which Windows' decoders do not follow and the page's converter does)
await ev(`window.__mkvidU=async(color,ms,grow)=>{
  let c=document.createElement('canvas');c.width=320;c.height=180;let g=c.getContext('2d');
  let mime=grow?['video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t)):['video/mp4;codecs=avc1.42E01E','video/mp4;codecs=avc1','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  let st=c.captureStream(30),rec=new MediaRecorder(st,{mimeType:mime}),chunks=[];rec.ondataavailable=e=>chunks.push(e.data);
  let t0=performance.now();const draw=()=>{let t=(performance.now()-t0)/1000;if(grow&&t>ms/2000&&c.width===320){c.width=480;c.height=270}g.fillStyle=color;g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.fillRect((t*120)%320,80,40,20)};
  let iv=setInterval(draw,33);draw();rec.start(200);await new Promise(r=>setTimeout(r,ms));rec.stop();await new Promise(r=>rec.onstop=r);clearInterval(iv);
  let b=new Blob(chunks),a=new Uint8Array(await b.arrayBuffer()),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)}`);
const make = async (file, color, ms, grow = false) => {
  let b64 = '';
  for (let i = 0; i < 3 && !b64; i++) b64 = await ev(`__mkvidU(${J(color)},${ms},${grow})`); // a fresh app's first recording can be empty
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  return fs.statSync(file).size;
};
const BLUE = path.join(DIRU, 'U Blue.mp4'), GREEN = path.join(DIRU, 'U Green.mp4'), GROW = path.join(DIRU, 'U Grows.webm');
await make(BLUE, '#1d4ed8', 1500); await make(GREEN, '#15803d', 1500); await make(GROW, '#b91c1c', 1600, true);

// .vpc: 36-byte header, frame lengths, frames (BC1, raw-deflated when the flag is set)
function readVpc(file) {
  const b = fs.readFileSync(file);
  const u = o => b.readUInt32LE(o);
  const h = { magic: b.subarray(0, 4).toString('latin1'), w: u(8), h: u(12), fps: +b.readFloatLE(16).toFixed(3), n: u(20), z: u(28), size: b.length };
  h.lens = []; for (let i = 0; i < h.n; i++) h.lens.push(u(36 + i * 4));
  h.sum = 36 + h.n * 4 + h.lens.reduce((a, x) => a + x, 0);
  h.frame = i => { let o = 36 + h.n * 4; for (let k = 0; k < i; k++) o += h.lens[k]; const f = b.subarray(o, o + h.lens[i]); return h.z ? zlib.inflateRawSync(f) : f; };
  return h;
}
// one pixel of a BC1 picture
function pixel(dxt, w, x, y) {
  const o = ((y >> 2) * (w >> 2) + (x >> 2)) * 8;
  const c = v => [((v >> 11) & 31) * 255 / 31, ((v >> 5) & 63) * 255 / 63, (v & 31) * 255 / 31];
  const v0 = dxt.readUInt16LE(o), v1 = dxt.readUInt16LE(o + 2), a = c(v0), b = c(v1);
  const pal = v0 > v1 ? [a, b, a.map((x, i) => (2 * x + b[i]) / 3), a.map((x, i) => (x + 2 * b[i]) / 3)] : [a, b, a.map((x, i) => (x + b[i]) / 2), [0, 0, 0]];
  const idx = (dxt.readUInt32LE(o + 4) >> (((y & 3) * 4 + (x & 3)) * 2)) & 3;
  return pal[idx].map(Math.round);
}
const near = (p, q, d = 14) => p.every((x, i) => Math.abs(x - q[i]) <= d);

// the VPCodec window
await ev(`document.getElementById('openVPCodec').click();1`); await sleep(1200);
let c = null; try { c = await connect(u => u.startsWith('data:text/html')); } catch (e) {}
if (!c) { rec('U1', 'VPCodec opens', false, 'no window'); saveResults('resU.json'); process.exit(1); }
const native = await c.ev(`(async()=>!!(window.vpCodecHost&&vpCodecHost.native&&await vpCodecHost.native()))()`);
rec('U1', 'VPCodec finds its converter, vpcodec.exe (vendor/vpcodec in the source folder, resources\\vpcodec when installed)', native === true, J(native));

const setOpts = (fps, z) => c.ev(`(()=>{let f=document.getElementById('oFps'),z=document.getElementById('oZ');f.value=${J(String(fps))};z.value=${J(z)};return f.value+'/'+z.value})()`);
const jobs = () => c.ev(`[...document.querySelectorAll('.job')].map(e=>({name:e.querySelector('.name').textContent,done:e.classList.contains('done'),err:e.classList.contains('err'),st:e.querySelector('.st').textContent,via:e.dataset.via||'',out:e._out||''}))`);
async function convert(files) {
  const doc = await c.call('DOM.getDocument', {});
  const q = await c.call('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#file' });
  await c.call('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files });
  const names = files.map(f => path.basename(f));
  let js = [];
  for (let i = 0; i < 240; i++) {
    await sleep(250);
    js = (await jobs()).filter(j => names.includes(j.name));
    if (js.length === names.length && js.every(j => j.done || j.err)) break;
  }
  return names.map(n => js.find(j => j.name === n) || { name: n, st: 'no job' });
}

// U2-U4 the default settings (auto frame rate, smaller files on)
await setOpts(0, '1');
const t0 = Date.now();
const [blue] = await convert([BLUE]);
const secs = (Date.now() - t0) / 1000;
const vb = blue.out && fs.existsSync(blue.out) ? readVpc(blue.out) : null;
rec('U2', 'A video converts with vpcodec.exe (not the page\'s converter) and is saved in a vpcodecs folder next to it',
  !!blue.done && /^native/.test(blue.via) && blue.out === path.join(DIRU, 'vpcodecs', 'U Blue.vpc') && !!vb && vb.magic === 'VPC1',
  J({ st: blue.st, via: blue.via, out: blue.out, secs }));
rec('U3', 'Its .vpc is whole: 320 × 180, 30 fps, about 1.5 s of frames, deflated, the frame table matching the file',
  !!vb && vb.w === 320 && vb.h === 180 && vb.fps === 30 && vb.n >= 40 && vb.n <= 50 && vb.z === 1 && vb.sum === vb.size && vb.lens.every(l => l > 0),
  vb ? J({ w: vb.w, h: vb.h, fps: vb.fps, n: vb.n, z: vb.z, size: vb.size, sum: vb.sum }) : 'no file');
if (vb) {
  const k = Math.floor(vb.n / 2), f = vb.frame(k);
  const corner = pixel(f, 320, 6, 6), low = pixel(f, 320, 160, 160);
  let bar = 0; for (let x = 0; x < 320; x++) { const p = pixel(f, 320, x, 90); if (p.every(v => v > 200)) bar++; }
  const moved = (() => { const f0 = vb.frame(2), f1 = vb.frame(vb.n - 3); for (let x = 0; x < 320; x += 4) if (pixel(f0, 320, x, 90).join() !== pixel(f1, 320, x, 90).join()) return true; return false; })();
  rec('U4', 'Its frames are the video\'s picture: the blue (#1d4ed8 = 29, 78, 216) in the right colours, the white bar 40 px wide, moving',
    f.length === 320 * 180 / 2 && near(corner, [29, 78, 216]) && near(low, [29, 78, 216]) && bar >= 32 && bar <= 48 && moved,
    J({ corner, low, bar, moved, frame: k }));
} else rec('U4', 'Its frames are the video\'s picture', false, 'no file');

// U5 the settings reach vpcodec.exe: 25 fps, smaller files off (plain BC1 frames of w × h / 2 bytes)
await setOpts(25, '0');
const [green] = await convert([GREEN]);
const vg = green.out && fs.existsSync(green.out) ? readVpc(green.out) : null;
const gp = vg ? pixel(vg.frame(5), 320, 6, 6) : null;
rec('U5', 'Frame rate 25 and Smaller files Off reach vpcodec.exe: 25 fps, about 37 frames, each a plain 28,800-byte BC1 picture, green',
  !!green.done && /^native/.test(green.via) && !!vg && vg.fps === 25 && vg.n >= 33 && vg.n <= 42 && vg.z === 0 && vg.lens.every(l => l === 28800) && near(gp, [21, 128, 61]),
  vg ? J({ via: green.via, fps: vg.fps, n: vg.n, z: vg.z, len: vg.lens[0], color: gp }) : J(green));
await setOpts(0, '1');

// U6 a video Windows' decoders cannot follow (it changes size part way): the page's own converter takes over
const [grow] = await convert([GROW]);
const vr = grow.out && fs.existsSync(grow.out) ? readVpc(grow.out) : null;
rec('U6', 'A video vpcodec.exe cannot read (a WebM that changes size part way) is converted by the page\'s own converter instead, into the same place',
  !!grow.done && grow.via === 'page' && grow.out === path.join(DIRU, 'vpcodecs', 'U Grows.vpc') && !!vr && vr.magic === 'VPC1' && vr.sum === vr.size && vr.n >= 30,
  J({ st: grow.st, via: grow.via, n: vr && vr.n, w: vr && vr.w }));

// U7 the converted loop opens in VPCodec's PREVIEW and goes into the VJ loops
{
  const before = await ev(`S.vjLoops.length`);
  const pv = await c.ev(`(async()=>{let e=[...document.querySelectorAll('.job')].find(j=>j.querySelector('.name').textContent==='U Blue.mp4');e.querySelector('[data-a=prev]').click();await new Promise(r=>setTimeout(r,800));let on=document.getElementById('modal').classList.contains('on');document.getElementById('close').click();e.querySelector('[data-a=add]').click();return on})()`);
  await sleep(2500);
  const after = await ev(`({n:S.vjLoops.length,last:S.vjLoops.at(-1)?.name})`);
  rec('U7', 'The converted loop plays in PREVIEW and ADD TO VJ LOOPS adds it', pv === true && after.n === before + 1 && after.last === 'U Blue.vpc', J({ preview: pv, ...after }));
}

await c.ev(`document.getElementById('hide').click();1`);
c.close();
saveResults('resU.json');
process.exit(0);

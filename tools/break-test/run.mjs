// Runs the VPresenter break tests against a throw-away profile.
// Usage (from the repo root):  node tools/break-test/run.mjs [A B C D F G H I J K L M P N O Q R]
// The app is started with --user-data-dir=tools/break-test/.profile, so real playlists and VJ loops are never touched.
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(DIR, '..', '..');
const PROFILE = path.join(DIR, '.profile');
// Windows open on a non-primary screen and never take focus (see second-screen.cjs).
const SECOND_SCREEN = ['-r', path.join(DIR, 'second-screen.cjs')];
const PORT = '9333';
// The app's lyrics overlay listens here during the tests (not the default 7350, which a running VPresenter may use).
// Lyrics Output's OBS text file goes into the test profile (--vp-text-dir), never into Documents; so do the file
// manager's Desktop and Project folders (--vp-desktop-dir, --vp-project-dir) and stand-in drives (--vp-drives-dir), never
// the real Desktop, Documents or drives.
// Wireless Control listens on this computer only (--vp-control-host=127.0.0.1): no Windows Firewall question.
// Screen Output uses stand-in screens inside the test screen (--vp-test-screens): no real screen is covered.
const OVERLAY_PORT = '7391';
// Updates come from a stand-in feed on this computer (updatefeed.mjs, started by batch M), downloaded into the test profile;
// a test copy never installs anything (electron/updates.cjs).
const UPDATE_PORT = 7394;
// Broadcast Link (2.0.9) never opens a real tunnel in a test: --vp-broadcast-test makes its link a stand-in on this
// computer (electron/broadcast.cjs), on its own port.
const BROADCAST = ['--vp-broadcast-test', '--vp-broadcast-port=7481'];
const exe = path.join(REPO, 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
const batches = (process.argv.slice(2).length ? process.argv.slice(2) : ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'N', 'O']).map(x => x.toUpperCase());
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (!fs.existsSync(exe)) { console.error('Electron is missing: run "node node_modules/electron/install.js" first.'); process.exit(1); }
try { await fetch(`http://127.0.0.1:${PORT}/json`); console.error(`Port ${PORT} is already in use; close the other debug session first.`); process.exit(1); } catch {}

fs.rmSync(PROFILE, { recursive: true, force: true });
// the DESKTOP side's drive list: stand-in drives (folders) inside the test profile, never the computer's own drives
for (const d of ['Local Disk (C)', 'Data (D)']) fs.mkdirSync(path.join(PROFILE, 'fm-drives', d), { recursive: true });
const launch = () => spawn(exe, [...SECOND_SCREEN, REPO, '--vp-test-screens', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, `--vp-overlay-port=${OVERLAY_PORT}`, `--vp-text-dir=${path.join(PROFILE, 'text')}`, `--vp-desktop-dir=${path.join(PROFILE, 'fm-desktop')}`, `--vp-project-dir=${path.join(PROFILE, 'fm-project')}`, `--vp-drives-dir=${path.join(PROFILE, 'fm-drives')}`, '--vp-control-host=127.0.0.1', '--vp-control-port=7385', `--vp-update-feed=http://127.0.0.1:${UPDATE_PORT}/`, `--vp-update-cache=${path.join(PROFILE, 'updater-test')}`, ...BROADCAST], { stdio: 'ignore' });
const app = launch();
process.on('exit', () => { try { app.kill(); } catch {} }); // also when this script stops on an error
process.env.BT_SAFE = '1';
const { ready } = await import('./bt.mjs');
for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json`); break; } catch { await sleep(500); } }
await ready(PORT); await sleep(1000);
fs.rmSync(path.join(DIR, 'results'), { recursive: true, force: true });
// Fresh profile: keep the walkthrough from starting by itself (it would cover the controls), then reload.
{
  const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(p => p.type === 'page' && !/output=1/.test(p.url));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: "localStorage.setItem('vp-walk-2.0',JSON.stringify({basic:'test',full:'test',start:false}));window.__btOld=true;setTimeout(()=>location.reload(),50);1" } }));
  await sleep(500); ws.close(); await ready(PORT); await sleep(1000);
}

const summary = [];
// Shell check: a second launch on the same profile must hand over to the running copy and exit.
{
  const second = spawn(exe, [...SECOND_SCREEN, REPO, '--vp-test-screens', `--user-data-dir=${PROFILE}`, `--vp-overlay-port=${OVERLAY_PORT}`, `--vp-text-dir=${path.join(PROFILE, 'text')}`, `--vp-desktop-dir=${path.join(PROFILE, 'fm-desktop')}`, `--vp-project-dir=${path.join(PROFILE, 'fm-project')}`, `--vp-drives-dir=${path.join(PROFILE, 'fm-drives')}`, '--vp-control-host=127.0.0.1', '--vp-control-port=7385', ...BROADCAST], { stdio: 'ignore' });
  const code = await Promise.race([new Promise(r => second.on('exit', c => r(c))), sleep(8000).then(() => 'still running')]);
  if (code === 'still running') second.kill();
  const ok = code === 0;
  console.log((ok ? 'PASS' : 'FAIL') + ' E1 Second launch hands over to the running copy :: exit ' + code);
  summary.push(['E', ok ? 1 : 0, ok ? 0 : 1]);
}

for (const b of batches) {
  const file = path.join(DIR, `batch${b}.mjs`);
  if (!fs.existsSync(file)) { console.error('No batch ' + b); continue; }
  console.log(`\n=== Batch ${b}`);
  const code = await new Promise(r => {
    const p = spawn(process.execPath, [file], { cwd: DIR, env: { ...process.env, BT_SAFE: '1', PORT, OVERLAY_PORT }, stdio: 'inherit' });
    const t = setTimeout(() => p.kill(), 8 * 60 * 1000);
    p.on('exit', c => { clearTimeout(t); r(c); });
  });
  let pass = 0, fail = 0;
  try {
    for (const x of JSON.parse(fs.readFileSync(path.join(DIR, 'results', `res${b}.json`), 'utf8'))) x.pass === true ? pass++ : x.pass === false ? fail++ : 0;
  } catch { fail++; }
  if (code !== 0) fail++;
  summary.push([b, pass, fail]);
}

app.kill();
console.log('\nSummary:');
for (const [b, p, f] of summary) console.log(`  ${b}: ${p} passed, ${f} failed`);
process.exit(summary.some(x => x[2]) ? 1 : 0);

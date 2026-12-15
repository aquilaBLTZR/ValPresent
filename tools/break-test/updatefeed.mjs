// A stand-in update feed for the update checks (electron/updates.cjs with --vp-update-feed): latest.yml for a newer
// version and its "installer", which is only filler bytes (a test copy never installs, and nothing here can run).
// Served on this computer only, a little slowly, so the download can be watched.
import http from 'node:http';
import crypto from 'node:crypto';

export function startFeed({ port, version = '2.0.1', notes = '', size = 6 * 1048576, chunk = 65536, every = 15 } = {}) {
  const name = `vPresenter-Setup-${version}.exe`;
  const body = Buffer.alloc(size);
  Buffer.from('NOT AN INSTALLER: vPresenter break-test update feed filler\n').copy(body);
  for (let i = 4096; i < size; i += 4096) crypto.randomFillSync(body, i, Math.min(64, size - i)); // not one long run of zeros
  const sha512 = crypto.createHash('sha512').update(body).digest('base64');
  const yml = [`version: ${version}`, 'files:', `  - url: ${name}`, `    sha512: ${sha512}`, `    size: ${size}`, `path: ${name}`, `sha512: ${sha512}`,
    `releaseDate: '${new Date().toISOString()}'`, `releaseNotes: ${JSON.stringify(notes)}`, ''].join('\n');
  const hits = [];
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    hits.push(url);
    if (url === '/latest.yml') { res.writeHead(200, { 'Content-Type': 'text/yaml', 'Cache-Control': 'no-store' }); return res.end(yml); }
    if (url === '/' + name) {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size });
      let at = 0;
      const t = setInterval(() => {
        if (res.destroyed) return clearInterval(t);
        const end = Math.min(size, at + chunk); res.write(body.subarray(at, end)); at = end;
        if (at >= size) { clearInterval(t); res.end(); }
      }, every);
      return;
    }
    res.writeHead(404); res.end();
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${port}/`, name, size, sha512, hits, close: () => new Promise(r => { server.closeAllConnections?.(); server.close(() => r()); }) }));
  });
}

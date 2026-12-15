// Een kleine http-server voor de app, voor tests die herladen. Op file:// gaf Chromium onder CPU-druk bij herladen soms de
// localStorage van de vorige pagina niet door (na herladen 0 sleutels, ook met een persistente context); via http gedraagt de
// opslag zich zoals bij de gepubliceerde app (https). Gebruik: const srv = await serve(); page.goto(srv.url('#bal')); ... srv.close();
const http = require('http'), fs = require('fs'), path = require('path');
const { APP } = require('./paths');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
module.exports = (root = APP) => new Promise((resolve, reject) => {
  const base = path.resolve(root);
  const srv = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch (e) { res.writeHead(400); res.end(); return; }
    const f = path.resolve(base, '.' + (rel === '/' ? '/index.html' : rel));
    if (f !== base && !f.startsWith(base + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (err, body) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    });
  });
  srv.on('error', reject);
  srv.listen(0, '127.0.0.1', () => {
    const origin = `http://127.0.0.1:${srv.address().port}`;
    resolve({ origin, url: (hash = '') => `${origin}/index.html${hash}`, close: () => new Promise(r => srv.close(() => r())) });
  });
});

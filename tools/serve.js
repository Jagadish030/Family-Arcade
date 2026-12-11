// Tiny static server for testing on this PC: node tools/serve.js [port]
// Open http://localhost:8090/tv.html?local and http://localhost:8090/play.html?local&sim in two tabs.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'web'), port = +process.argv[2] || 8090;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(root, p));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'Content-Type': (types[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(d); });
}).listen(port, () => console.log('Family Arcade test server: http://localhost:' + port + '/tv.html?local'));

// Draws the Family Arcade icons in a browser (so the real Yatra One lettering is used) and saves them.
//   node tools/make-icons.js      then open http://localhost:8091/tools/icons.html once; it saves and says "done".
// Writes web/icons/*.png and android/res/{mipmap-*,drawable-xhdpi}/*.png
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), port = 8091;
const allowed = /^(web\/icons\/[\w-]+\.png|android\/res\/(mipmap-\w+\/ic_launcher|drawable-xhdpi\/banner)\.png)$/;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/save') {
    const rel = url.searchParams.get('to') || '';
    if (!allowed.test(rel)) { res.writeHead(400); return res.end('bad path'); }
    const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => {
      const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.concat(chunks));
      console.log('saved', rel); res.writeHead(200); res.end('ok');
    }); return;
  }
  const f = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(port, () => console.log('open http://localhost:' + port + '/tools/icons.html'));

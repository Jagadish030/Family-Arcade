/* Family Arcade offline cache.
   Pages, code and styles: network first, so an update shows up straight away; the saved copy is used offline.
   Files that never change (libraries, fonts, icons): cache first, so the second visit starts instantly.
   Bump VERSION when a file in vendor/ or fonts/ changes. */
const VERSION = 'fa-3.0.1', CORE = 'core-' + VERSION, BIG = 'big-' + VERSION;
const CORE_FILES = ['./', 'index.html', 'play.html', 'tv.html', 'config.js', 'manifest.webmanifest', 'css/base.css', 'css/phone.css', 'css/tv.css', 'css/moves.css',
  'js/core/util.js', 'js/core/proto.js', 'js/core/art.js', 'js/core/catalog.js', 'js/core/transport.js', 'js/core/moves.js', 'js/core/style.js', 'js/phone/main.js', 'js/phone/motion.js', 'js/phone/touch.js',
  'vendor/peerjs.min.js', 'fonts/yatra-one.woff2', 'fonts/teko-400.woff2', 'fonts/teko-600.woff2', 'fonts/hind-500.woff2', 'fonts/hind-700.woff2', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CORE).then((c) => c.addAll(CORE_FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CORE && k !== BIG).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (/\/(vendor|fonts|icons|env|models)\//.test(u.pathname)) {
    e.respondWith(caches.open(BIG).then(async (c) => { const hit = await c.match(r); if (hit) return hit; const res = await fetch(r); if (res.ok && res.status === 200) c.put(r, res.clone()); return res; }));
    return;
  }
  e.respondWith(fetch(r).then((res) => { if (res.ok && res.status === 200) { const cp = res.clone(); caches.open(CORE).then((c) => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match('index.html'))));
});

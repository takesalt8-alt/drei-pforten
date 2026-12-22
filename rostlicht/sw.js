// Offline-Cache. Bei jeder Änderung am Spiel VERSION erhöhen, dann holen sich Geräte die neue Fassung.
const VERSION = 1, PRE = 'rostlicht-', NAME = PRE + VERSION;
const JS = 'util save kit gfx themes props world fx audio state viewmodels weapons player input bots enemies bosses level levels hud preview ui story main'.split(' ').map(n => `js/${n}.js`);
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/three.module.min.js', 'fonts/rostlicht.woff2', 'icons/icon-192.png', 'icons/icon-180.png', 'icons/icon-512.png', ...[1, 2, 3, 4, 5, 6].map(n => `img/l${n}.jpg`), ...JS];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PRE) && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(NAME).then(async c => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('./')) || fetch(e.request)));
});

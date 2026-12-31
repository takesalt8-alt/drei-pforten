// Erst Netz, sonst Speicher: Updates kommen sofort an, ohne Netz läuft die letzte Fassung.
const CACHE = 'gezeiteninsel';
const JS = 'util daten speicher ton welt figuren wasser spiel bild eingabe menue main'.split(' ').map(n => `js/${n}.js`);
const DATEIEN = ['./', 'style.css', ...JS, 'fonts/jersey-15.woff2', 'fonts/nunito.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || Response.error())));
});

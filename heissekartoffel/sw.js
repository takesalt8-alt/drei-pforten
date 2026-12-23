// Erst Netz, sonst Speicher: Updates kommen sofort an, ohne Netz läuft die letzte Fassung.
const CACHE = 'heissekartoffel';
const DATEIEN = ['./', 'style.css', 'js/kategorien.js', 'js/themen.js', 'js/kartoffel.js', 'js/ton.js', 'js/main.js', 'fonts/lilita-one.woff2', 'fonts/nunito.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || Response.error())));
});

// Erst Netz, sonst Speicher: Updates kommen sofort an. Ohne Netz oder bei lahmem Netz läuft die gespeicherte Fassung.
const CACHE = 'partykiste';
const DATEIEN = ['./', 'style.css', 'js/inhalte.js', 'js/kategorien.js', 'js/figuren.js', 'js/ton.js', 'js/buehne.js', 'js/spiele.js', 'js/tauchen.js', 'js/finger.js', 'js/netz.js', 'js/online.js', 'js/main.js', 'fonts/titan-one.woff2', 'fonts/baloo-2.woff2', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const gespeichert = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? c.match('./') : undefined)));
  const netz = fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  });
  const lahm = new Promise(ok => setTimeout(ok, 3000)).then(gespeichert).then(r => r || netz);
  e.respondWith(Promise.race([netz, lahm]).catch(() => gespeichert().then(r => r || Response.error())));
});

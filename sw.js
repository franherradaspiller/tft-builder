// Service worker de TFT Builder: guarda los archivos de la página para que abra sin conexión.
// Siempre pide primero la versión nueva a internet (así cada deploy se ve al toque) y usa
// la copia guardada solo si no hay conexión. Las fotos (de otros sitios) no se guardan acá.
const CACHE = 'tft-builder-v1';
const FILES = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/anims.js', 'data/set19.js', 'data/augments19.js',
  'data/unlocks19.js', 'data/comps19.js', 'data/planner19.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/logo.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});

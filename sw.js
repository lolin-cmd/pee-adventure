// Offline cache for PEE ADVENTURE (PWA). Bump VERSION on release.
// Network-first for code/pages so updates always reach players;
// cache is the offline fallback.
const VERSION = 'pee-adventure-v4-landscape';
const ASSETS = [
  '.', 'index.html', 'src/style.css', 'src/main.js', 'src/levels.js',
  'src/physics.js', 'src/audio.js', 'src/storage.js',
  'manifest.webmanifest', 'public/icons/icon.svg',
  'public/icons/icon-192.png', 'public/icons/icon-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })
      .then(hit => hit || caches.match('index.html')))
  );
});

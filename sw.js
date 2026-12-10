// Anne'atomie : mode hors ligne. Changer VERSION à chaque mise à jour du site.
const VERSION = 'v1';
const CACHE = 'anneatomie-' + VERSION;
const FICHIERS = ['./', 'index.html', 'three.min.js', 'calques.js', 'recherche.js', 'quiz.js',
  'model.json', 'manifest.webmanifest', 'icones/apple-touch-icon.png', 'icones/icone-192.png', 'icones/icone-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('anneatomie-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Fichiers du site : d'abord le cache (hors ligne), sinon le réseau.
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req).then(res => {
      if (res.ok) { const copie = res.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // Police Figtree : gardée en cache dès le premier chargement en ligne.
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copie = res.clone(); caches.open(CACHE).then(c => c.put(req, copie)); return res;
    })));
  }
});

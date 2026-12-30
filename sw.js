// Offline cache: app shell is cached on first visit, then served instantly (updates in background).
const CACHE = 'dukaan-bill-v4';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/icon.svg',
  'js/app.js', 'js/store.js', 'js/seed.js', 'js/parser.js', 'js/calc.js', 'js/service.js', 'js/reports.js', 'js/answers.js',
  'js/receipt.js', 'js/ui.js', 'js/upi.js', 'js/i18n.js', 'js/i18n/packs.js', 'js/i18n/en.js', 'js/i18n/hi.js', 'js/accounts.js', 'js/views/accounts.js', 'js/voice.js', 'js/sync.js', 'js/vendor/qrcode.mjs',
  'js/views/bill.js', 'js/views/khata.js', 'js/views/items.js', 'js/views/reports.js', 'js/views/more.js', 'js/views/shared.js'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network-first: when online you always get the newest files (and the cache is refreshed); offline falls back to the cache.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
});

/* ReciBooth: keeps a copy of the app so it opens without internet. */
const CACHE = 'recibooth-v2';
const NEEDED = ['link.js', 'default-layouts.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'];
const HOSTS = [self.location.host, 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('message', (e) => {
  const page = e.data && e.data.cache;
  if (!page) return;
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll([page, ...NEEDED]))
    .then(() => e.source.postMessage('offline-ready'))
    .catch((err) => console.warn('Offline copy failed', err)));
});

/* Internet first, so updates still arrive. The saved copy is used when that fails or takes too long. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !HOSTS.includes(new URL(req.url).host)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(req, { ignoreSearch: req.mode === 'navigate', ignoreVary: true });
    const fresh = fetch(req).then(async (res) => {
      if (res.ok || res.type === 'opaque') await cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    if (!saved) return fresh;
    const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 4000));
    return Promise.race([fresh.then((res) => (res.status >= 500 ? saved : res)), slow]).catch(() => saved);
  })());
});

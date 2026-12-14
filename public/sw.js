/*
 * Geta service worker: the app shell only (§17). It caches hashed static assets, icons and fonts,
 * and an offline page. It never caches API responses, pages (they carry personal data and a
 * per-request CSP nonce), the proxy, auth routes or the mock backend.
 */
const VERSION = 'geta-shell-v1';
const OFFLINE = '/offline';
const SHELL = [OFFLINE, '/icons/icon.svg', '/icons/icon-192.png'];
// Fetched without cookies so the cached copy never carries anything about the customer.
const anonymous = (path) => new Request(path, { credentials: 'omit' });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(SHELL.map(anonymous)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isShellAsset = (url) => url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/images/placeholder/');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/__mock')) return;

  if (req.mode === 'navigate') {
    // Network first, always; the offline page only when the network is gone.
    event.respondWith(fetch(req).catch(() => caches.match(anonymous(OFFLINE))));
    return;
  }
  if (isShellAsset(url)) {
    // Content-hashed or versioned: cache first is safe.
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

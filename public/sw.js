/* Tactical Awareness — hand-written service worker (offline-first app shell). */
const VERSION = 'oe-v10';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './data/content.json',
  './data/rules.json',
  './data/tables.json',
  './icons/logo.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await cache.addAll(SHELL);
      // Precache the hashed JS/CSS bundle referenced by index.html.
      try {
        const res = await fetch('./index.html', { cache: 'no-store' });
        const html = await res.text();
        const urls = new Set();
        const re = /(?:src|href)="([^"]+)"/g;
        let m;
        while ((m = re.exec(html))) {
          const u = m[1];
          if (u.startsWith('http') || u.startsWith('data:') || u.startsWith('#')) continue;
          urls.add(new URL(u, self.registration.scope).href);
        }
        await Promise.all(
          [...urls].map((u) => cache.add(u).catch(() => undefined)),
        );
      } catch (e) {
        /* ignore: runtime caching will pick the bundle up on first load */
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // App shell for every navigation (hash routing never hits the network twice).
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        // Network-first for the shell so a rebuilt version is picked up when online;
        // the cached copy is the offline fallback.
        try {
          const res = await fetch(req, { cache: 'no-store' });
          if (res && res.ok) {
            cache.put('./index.html', res.clone()).catch(() => undefined);
            return res;
          }
        } catch (e) {
          /* offline: fall through to cache */
        }
        const cached = (await cache.match('./index.html')) || (await cache.match('./'));
        if (cached) return cached;
        return new Response('Offline', { status: 503 });
      })(),
    );
    return;
  }

  // Everything else: cache-first, fill the cache on miss.
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req, { ignoreSearch: false });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') {
          cache.put(req, res.clone());
        }
        return res;
      } catch (e) {
        const fallback = await cache.match('./index.html');
        if (fallback && req.destination === 'document') return fallback;
        return new Response('Offline', { status: 503 });
      }
    })(),
  );
});

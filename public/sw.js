const CACHE_NAME = 'travel-app-v3';
const TILE_CACHE_NAME = 'travel-app-map-tiles-v1';
const MAX_CACHED_TILES = 200;
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/wayfarer-icon.svg',
  '/demo/glencoe.svg',
  '/demo/loch-lomond.svg',
  '/demo/edinburgh-castle.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];
const OFFLINE_TILE = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#eef2f6"/><path d="M0 0h256v256H0z" fill="none" stroke="#d7dee8"/><text x="128" y="128" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="13">Offline map tile</text></svg>';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => ![CACHE_NAME, TILE_CACHE_NAME].includes(key))
          .map((key) => caches.delete(key)),
      ),
    ),
    self.clients.claim(),
  ]));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (url.hostname === 'tile.openstreetmap.org') {
    event.respondWith((async () => {
      const cache = await caches.open(TILE_CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;

      try {
        const response = await fetch(event.request);
        if (response.ok || response.type === 'opaque') {
          await cache.put(event.request, response.clone());
          const requests = await cache.keys();
          const oldRequests = requests.slice(0, Math.max(0, requests.length - MAX_CACHED_TILES));
          await Promise.all(oldRequests.map((request) => cache.delete(request)));
        }
        return response;
      } catch {
        return new Response(OFFLINE_TILE, {
          headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' },
        });
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      let response;
      try {
        response = await fetch(event.request);
      } catch {
        return await cache.match(event.request) ||
          await cache.match('/') ||
          new Response('<h1>Wayfarer Log is offline</h1>', {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
      }

      if (response.ok) {
        try {
          await cache.put('/', response.clone());
        } catch (error) {
          console.error('Navigation response could not be cached:', error);
        }
      }
      return response;
    })());
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

const SHELL_CACHE = 'koma-shell-v1';
const OFFLINE_CACHE = 'koma-offline-chapters-v1';

const SHELL_ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== OFFLINE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  event.respondWith(
    (async () => {
      // 1. Offline saved chapters
      const offlineCache = await caches.open(OFFLINE_CACHE);
      const offlineHit = await offlineCache.match(request, { ignoreSearch: false });
      if (offlineHit) {
        return offlineHit;
      }

      const isSameOrigin = url.origin === self.location.origin;
      const isCatalog = isSameOrigin && url.pathname.endsWith('/catalog.json');
      const isNavigation = request.mode === 'navigate';

      // 2. Network-first for HTML navigations and catalog.json
      if (isNavigation || isCatalog) {
        try {
          const response = await fetch(request);
          if (response.ok && isSameOrigin) {
            const shellCache = await caches.open(SHELL_CACHE);
            shellCache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          const shellCache = await caches.open(SHELL_CACHE);
          const cached = await shellCache.match(request);
          if (cached) return cached;
          if (isNavigation) {
            const fallback =
              (await shellCache.match('./index.html')) ||
              (await shellCache.match('./'));
            if (fallback) return fallback;
          }
          throw new Error('Sin conexión');
        }
      }

      // 3. Cache-first for same-origin static assets (JS/CSS)
      if (isSameOrigin && url.pathname.includes('/assets/')) {
        const shellCache = await caches.open(SHELL_CACHE);
        const cached = await shellCache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          shellCache.put(request, response.clone()).catch(() => {});
        }
        return response;
      }

      return fetch(request);
    })()
  );
});

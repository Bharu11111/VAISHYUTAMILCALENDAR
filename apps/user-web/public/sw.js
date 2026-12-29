/**
 * Vaishyu Tamil Calendar — Lightweight Offline-First PWA Service Worker
 * Caches app shell, assets, and verified DE440s offline-pack JSONs for web offline use.
 * (Skipped automatically inside Capacitor native Android WebView, where assets are already local.)
 */
const CACHE_NAME = 'vaishyu-calendar-offline-v5';
const CORE_PRECACHE = [
  '/',
  '/index.html',
  '/assets/home-gopuram-sunlit.jpg',
  '/assets/hero/hero-day-sun.jpg',
  '/assets/hero/hero-day-mon.jpg',
  '/assets/hero/hero-diwali.jpg',
  '/assets/hero/hero-pongal.jpg',
  '/assets/hero/hero-shiva.jpg',
  '/assets/hero/hero-murugan.jpg',
  '/assets/hero/hero-vinayagar.jpg',
  '/assets/hero/hero-vishnu.jpg',
  '/assets/hero/hero-amman.jpg',
  '/assets/hero/hero-eid.jpg',
  '/assets/hero/hero-christmas.jpg',
  '/assets/hero/hero-national.jpg',
  '/assets/hero/hero-govt-holiday.jpg',
  '/offline-pack/manifest.json',
  '/offline-pack/cultural.json',
  '/offline-pack/home-services.json',
  '/offline-pack/predictions-current.json',
  '/offline-pack/biodata-template.json',
  '/offline-pack/calendar-2026.json',
  '/offline-pack/panchangam-2026.json',
  '/offline-pack/gochara-2026.json',
  '/offline-pack/calendar-2027.json',
  '/offline-pack/panchangam-2027.json',
  '/offline-pack/gochara-2027.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept cross-origin or live API calls — offlineStore.ts handles API fallback cleanly
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigation requests: network-first, fallback to cached index.html for SPA offline routing
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('/index.html', clone)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Dynamic prediction & cultural JSON packs: network-first so updated dates/festivals appear immediately
  if (
    url.pathname === '/offline-pack/predictions-current.json' ||
    url.pathname === '/offline-pack/cultural.json' ||
    url.pathname === '/offline-pack/manifest.json'
  ) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static assets & immutable year offline-pack JSONs: cache-first, then network & cache
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      });
    })
  );
});

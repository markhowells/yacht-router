/**
 * Service Worker for offline capability.
 * Implements cache-first strategy for static assets and chart tiles.
 */

const CACHE_NAME = 'yacht-router-v1';
const STATIC_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/src/web/app.js',
  '/src/web/map.js',
  '/src/web/route-display.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Service Worker: Caching static assets');
      return cache.addAll(STATIC_CACHE);
    })
  );

  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );

  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip API requests (always fetch from network)
  if (request.url.includes('/api/')) {
    return;
  }

  // Cache-first strategy for chart tiles
  if (
    request.url.includes('tile.openstreetmap.org') ||
    request.url.includes('tiles.openseamap.org')
  ) {
    event.respondWith(
      caches.match(request).then((response) => {
        if (response) {
          return response;
        }

        return fetch(request).then((networkResponse) => {
          // Cache the tile for future use
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, networkResponse.clone());
            return networkResponse;
          });
        });
      })
    );
    return;
  }

  // Cache-first for static assets
  event.respondWith(
    caches.match(request).then((response) => {
      return response || fetch(request);
    })
  );
});

// Message event - handle cache management requests
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'CACHE_TILES') {
    const { tiles } = event.data;
    cacheTiles(tiles);
  }
});

/**
 * Cache a list of tile URLs.
 * @param {Array} tiles - Array of tile URLs
 */
async function cacheTiles(tiles) {
  const cache = await caches.open(CACHE_NAME);

  for (const tileUrl of tiles) {
    try {
      const response = await fetch(tileUrl);
      await cache.put(tileUrl, response);
    } catch (error) {
      console.error('Failed to cache tile:', tileUrl, error);
    }
  }

  console.log(`Cached ${tiles.length} tiles`);
}

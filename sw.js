// Service worker: saves the app's files so it opens without internet.
const CACHE = 'kitchen-dev';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './src/app.js',
  './src/recipes.js',
  './src/pantry.js',
  './src/search.js',
  './src/backup.js',
  './src/storage.js',
  './src/settings.js',
  './src/assistant.js',
  './src/tools.js',
  './src/lookup.js',
  './src/photo.js',
  './src/html.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// Shows the saved copy at once, then updates it in the background.
// Only this app's own files are saved. Calls to other sites (like Gemini) are left alone.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const saved = await cache.match(request, { ignoreSearch: true });
      const fresh = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => saved);
      return saved || fresh;
    }),
  );
});

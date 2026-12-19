// Service worker: keeps a copy of the app so it opens and works offline.
// requirements.md §6. Data lives in localStorage, never in this cache.
//
// When you change any file in FILES, bump VERSION (CLAUDE.md rule 7).
// The new version installs on the next online visit, and the old copy
// is removed only after the new one is fully saved.
const VERSION = 'kitchen-v10';

const FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/app.js',
  './src/store.js',
  './src/collection.js',
  './src/item-list.js',
  './src/assistant.js',
  './src/scan.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  // addAll saves all files or none. Offline it fails, so this version
  // doesn't install and the current one keeps working.
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // Only this app's old caches: other apps on the same github.io origin share Cache Storage.
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((n) => n.startsWith('kitchen-') && n !== VERSION).map((n) => caches.delete(n)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(answer(request));
});

async function answer(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode === 'navigate') {
      const page = await caches.match('./index.html');
      if (page) return page;
    }
    throw error;
  }
}

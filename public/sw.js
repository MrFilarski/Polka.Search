const CACHE = 'polka-v4';
const PRECACHE = ['/manifest.json', '/icons/search-192.png', '/icons/search.svg', '/icons/notes.svg', '/icons/calendar.svg', '/icons/drive.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

// Notatki, kalendarz i dysk działają bez internetu: strona i jej pliki trafiają do pamięci przy pierwszej wizycie
self.addEventListener('message', e => {
  if (e.data?.type !== 'cache-page') return;
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(e.data.urls)));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // obce serwery (konto, pogoda, mapy) omijają pamięć podręczną: dane konta nie mogą zostać na urządzeniu ani się zestarzeć
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // network-first for pages and API (live data), cache-first for assets
  if (e.request.mode === 'navigate' || e.request.url.includes('/api/')) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreVary: true })));
  } else {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      }))
    );
  }
});

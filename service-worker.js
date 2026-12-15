const CACHE_NAME = 'agong-app-v16';

const URLS_TO_CACHE = [
  './',
  './index.html',
  './activity.html',
  './agong.png',
  './manifest.json'
];

self.addEventListener('install', event => {
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(URLS_TO_CACHE);
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => {
        return Promise.all(
          keys.map(key => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        );
      })
      .then(async () => {
        try {
          const subscription = await self.registration.pushManager?.getSubscription();
          if (subscription) await subscription.unsubscribe();
        } catch (error) { console.warn('Push cleanup failed', error); }
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Admin pages must always use the current network version.
  if (url.origin === self.location.origin && /\/webapp\/admin(?:-login)?\.html$/.test(url.pathname)) {
    event.respondWith(fetch(event.request, {cache: 'no-store'}));
    return;
  }

  if (
    url.pathname.endsWith('/webapp/') ||
    url.pathname.endsWith('/webapp/index.html') ||
    url.pathname.endsWith('/webapp/activity.html')
  ) {
    event.respondWith(
      fetch(event.request)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(res => {
      return res || fetch(event.request).then(fetchRes => {
        const copy = fetchRes.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        return fetchRes;
      });
    })
  );
});


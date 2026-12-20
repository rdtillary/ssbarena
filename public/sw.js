// SSB Arena service worker. Kept deliberately simple: the site always loads fresh
// from the network (tests, results and payments must never be stale). Static files
// are cached for speed, and an offline page is shown when there is no connection.
const CACHE = 'ssb-arena-v2';
const OFFLINE_URL = '/offline.html';

// In an Android WebView (the old sideloaded APK, or an in-app browser; the user agent has "; wv)") a
// service worker takes page loads away from the app, so the app can no longer add its
// own bridge to the page. There the worker removes itself and its caches and does nothing.
const IN_WEBVIEW = /;\s*wv\)/.test(self.navigator.userAgent);

self.addEventListener('install', (event) => {
  if (IN_WEBVIEW) {
    self.skipWaiting();
    return;
  }
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll([OFFLINE_URL, '/icons/icon-192.png'])).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  if (IN_WEBVIEW) {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.registration.unregister())
    );
    return;
  }
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (IN_WEBVIEW) return;
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Pages: network first, offline page if the network fails.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Next.js build files, icons and /media pictures never change at the same URL: cache first.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/media/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});

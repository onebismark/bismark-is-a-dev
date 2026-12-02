// MXPass offline cache. Same-origin, own scope only. No data is sent anywhere.
const CACHE = 'mxpass-6a4c9b57ee87';
const PAGE = new URL("/tools/mxpass", self.location).href;
const ASSETS = ["/tools/mxpass","/tools/mxpass/assets/index-BJZRBFkx.js","/tools/mxpass/assets/index-N3MOIabO.css","/tools/mxpass/icon.svg","/tools/mxpass/icon-192.png","/tools/mxpass/icon-512.png","/tools/mxpass/manifest.webmanifest"];
const SCOPE = self.registration.scope;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mxpass-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(SCOPE)) return;
  if (e.request.mode === 'navigate') {
    // Page: network first (so site/app updates show immediately), cached copy when offline.
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(PAGE, copy)); }
      return res;
    }).catch(() => caches.match(PAGE)));
    return;
  }
  // Hashed assets: cache first.
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});

// MXPass offline cache. Same-origin, own scope only. No data is sent anywhere.
const CACHE = 'mxpass-16144cceb156';
const PAGE = new URL("/tools/mxpass", self.location).href;
const ASSETS = ["/tools/mxpass","/tools/mxpass/assets/index-ac0ddabW.js","/tools/mxpass/assets/index-DehprJ2m.css","/tools/mxpass/icon.svg","/tools/mxpass/icon-192.png","/tools/mxpass/icon-512.png","/tools/mxpass/manifest.webmanifest"];
const SCOPE = self.registration.scope;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mxpass-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(SCOPE)) return;
  const isPage = e.request.mode === 'navigate';
  e.respondWith(caches.match(isPage ? PAGE : e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((res) => {
    if (res.ok && res.type === 'basic' && !isPage) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(PAGE))));
});

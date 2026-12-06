// MXPass offline cache (version 6cd150384059).
// Privacy: this worker only stores MXPass's own app files. It never sees, stores or sends your vault,
// passwords or files, and it never contacts any server other than the one MXPass was loaded from.
const VERSION = '6cd150384059';
const CACHE = 'mxpass-' + VERSION;
const PAGE = new URL("/tools/mxpass", self.location).href;
const CLOUD = new URL("/tools/mxpass/cloud", self.location).href; // optional cloud connector page
const ASSETS = ["/tools/mxpass","/tools/mxpass/cloud","/tools/mxpass/assets/cloud-DpU0KfYG.js","/tools/mxpass/assets/main-TGvSrX5_.js","/tools/mxpass/assets/cloudui-CnYwDHCt.js","/tools/mxpass/assets/config-BJTzxUHC.js","/tools/mxpass/assets/diceware-wordlist-en-eff-BfZJtHcv.js","/tools/mxpass/assets/io-DqoDloTB.js","/tools/mxpass/assets/jsQR-CHXVa3l4.js","/tools/mxpass/assets/kdb-CeQYMakB.js","/tools/mxpass/assets/qrcode-B5qZJ9Yy.js","/tools/mxpass/assets/cloud-BptacdCm.css","/tools/mxpass/assets/instrument-serif-latin-400-italic-DKMiL14s.woff2","/tools/mxpass/assets/instrument-serif-latin-400-italic-u__WvvIK.woff","/tools/mxpass/assets/jetbrains-mono-latin-400-normal-6-qcROiO.woff","/tools/mxpass/assets/jetbrains-mono-latin-400-normal-V6pRDFza.woff2","/tools/mxpass/assets/main-BnXCDyti.css","/tools/mxpass/assets/syne-latin-600-normal-BiwQbQXw.woff2","/tools/mxpass/assets/syne-latin-600-normal-dRu9QuIh.woff","/tools/mxpass/assets/syne-latin-800-normal-BuJcbPcX.woff","/tools/mxpass/assets/syne-latin-800-normal-EehdNYzx.woff2","/tools/mxpass/icon.svg","/tools/mxpass/icon-192.png","/tools/mxpass/icon-512.png","/tools/mxpass/icon-maskable-512.png","/tools/mxpass/manifest.webmanifest"].map((u) => new URL(u, self.location).href);
const SCOPE = self.registration.scope;

self.addEventListener('install', (e) => {
  // Bypass the HTTP cache so the offline copy is exactly this version.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('mxpass-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'VERSION' && e.source) e.source.postMessage({ type: 'VERSION', version: VERSION });
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || !u.href.startsWith(SCOPE)) return;
  if (req.mode === 'navigate' && u.pathname === new URL(CLOUD).pathname) {
    e.respondWith(caches.match(CLOUD, { ignoreVary: true }).then((r) => r || fetch(req)));
    return;
  }
  if (req.mode === 'navigate') {
    // App shell: always the cached page, instantly, online or offline.
    e.respondWith(caches.match(PAGE, { ignoreVary: true }).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});

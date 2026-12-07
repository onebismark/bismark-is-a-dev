// MXPass offline cache (version 32cbcdd51e97).
// Privacy: this worker only stores MXPass's own app files. It never sees, stores or sends your vault,
// passwords or files, and it never contacts any server other than the one MXPass was loaded from.
const VERSION = '32cbcdd51e97';
const CACHE = 'mxpass-' + VERSION;
const PAGE = new URL("/tools/mxpass", self.location).href;
const CLOUD = new URL("/tools/mxpass/cloud", self.location).href; // optional cloud connector page
const ASSETS = ["/tools/mxpass","/tools/mxpass/cloud","/tools/mxpass/assets/cloud-CoOjrraB.js","/tools/mxpass/assets/main-Brd9OK3C.js","/tools/mxpass/assets/android-extra-CRPIJUpW.js","/tools/mxpass/assets/androidui-DTZtm6RD.js","/tools/mxpass/assets/ar-IE-XZKAS.js","/tools/mxpass/assets/biometric-BhPv2tW4.js","/tools/mxpass/assets/breach-BLBlGJFi.js","/tools/mxpass/assets/cloudui-C8Lyaas7.js","/tools/mxpass/assets/config-BJTzxUHC.js","/tools/mxpass/assets/dialogs-HEwgmfjx.js","/tools/mxpass/assets/diceware-wordlist-en-eff-B3s_3BP2.js","/tools/mxpass/assets/emergency-BVg0QfjP.js","/tools/mxpass/assets/es-HqwGXNk3.js","/tools/mxpass/assets/fr-DHeRwP0o.js","/tools/mxpass/assets/import-formats-DqSwgIvU.js","/tools/mxpass/assets/io-DKyEd3e2.js","/tools/mxpass/assets/jsQR-C8_JUL7g.js","/tools/mxpass/assets/kdb-BEf1J5Ku.js","/tools/mxpass/assets/otp-DJJJjh_L.js","/tools/mxpass/assets/pt-CjXBkdVr.js","/tools/mxpass/assets/qrcode-B5qZJ9Yy.js","/tools/mxpass/assets/vault-6henXHtg.js","/tools/mxpass/assets/vault-B2aQfOtd.js","/tools/mxpass/assets/yubikey-host-CYN8nWli.js","/tools/mxpass/assets/cloud-BptacdCm.css","/tools/mxpass/assets/instrument-serif-latin-400-italic-DKMiL14s.woff2","/tools/mxpass/assets/instrument-serif-latin-400-italic-u__WvvIK.woff","/tools/mxpass/assets/jetbrains-mono-latin-400-normal-6-qcROiO.woff","/tools/mxpass/assets/jetbrains-mono-latin-400-normal-V6pRDFza.woff2","/tools/mxpass/assets/main-kP3MUYzU.css","/tools/mxpass/assets/syne-latin-600-normal-BiwQbQXw.woff2","/tools/mxpass/assets/syne-latin-600-normal-dRu9QuIh.woff","/tools/mxpass/assets/syne-latin-800-normal-BuJcbPcX.woff","/tools/mxpass/assets/syne-latin-800-normal-EehdNYzx.woff2","/tools/mxpass/icon.svg","/tools/mxpass/icon-192.png","/tools/mxpass/icon-512.png","/tools/mxpass/icon-maskable-512.png","/tools/mxpass/manifest.webmanifest"].map((u) => new URL(u, self.location).href);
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
  const u = new URL(req.url);
  if (req.method === 'POST' && u.origin === self.location.origin && u.searchParams.has('share-target')) {
    // A file shared to the installed app. It stays on this device: parked in a local cache that
    // MXPass reads once and deletes, then the app opens it.
    e.respondWith((async () => {
      try {
        const form = await req.formData();
        const files = form.getAll('file').filter((f) => f && typeof f === 'object');
        const c = await caches.open('mxshare');
        await Promise.all((await c.keys()).map((k) => c.delete(k)));
        await Promise.all(files.slice(0, 3).map((f, i) => c.put(new Request(self.location.origin + '/__mxshare/' + i),
          new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'vault.kdbx'), 'x-mtime': String(f.lastModified || Date.now()) } }))));
      } catch (err) { /* the app shows "nothing was shared" */ }
      const to = new URL(PAGE);
      to.searchParams.set('shared', '1');
      return Response.redirect(to.href, 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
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

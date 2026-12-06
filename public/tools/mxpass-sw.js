// MXPass offline cache (version 22f323998d2b).
// Privacy: this worker only stores MXPass's own app files. It never sees, stores or sends your vault,
// passwords or files, and it never contacts any server other than the one MXPass was loaded from.
const VERSION = '22f323998d2b';
const CACHE = 'mxpass-' + VERSION;
const PAGE = new URL("/tools/mxpass", self.location).href;
const CLOUD = new URL("/tools/mxpass/cloud", self.location).href; // optional cloud connector page
const ASSETS = ["/tools/mxpass","/tools/mxpass/cloud","/tools/mxpass/assets/cloud-CoOjrraB.js","/tools/mxpass/assets/main-CBCrH15B.js","/tools/mxpass/assets/android-extra-8P2bDB0n.js","/tools/mxpass/assets/androidui-D0d19_IV.js","/tools/mxpass/assets/ar-Bn2k5UZk.js","/tools/mxpass/assets/biometric-Bdn85QIe.js","/tools/mxpass/assets/breach-BeqtCdwW.js","/tools/mxpass/assets/cloudui-DbjSPO23.js","/tools/mxpass/assets/config-BJTzxUHC.js","/tools/mxpass/assets/dialogs-DI7gQVnd.js","/tools/mxpass/assets/diceware-wordlist-en-eff-DLgmyaLv.js","/tools/mxpass/assets/emergency-CANo4PKs.js","/tools/mxpass/assets/es-CIXALifX.js","/tools/mxpass/assets/fr-Del5y9_J.js","/tools/mxpass/assets/import-formats-CJh0ItJT.js","/tools/mxpass/assets/io-B5Yty-M1.js","/tools/mxpass/assets/jsQR-BkY_ZwW4.js","/tools/mxpass/assets/kdb-BxxmQYB1.js","/tools/mxpass/assets/otp-CnWo0dw4.js","/tools/mxpass/assets/pt-DJwnPlJn.js","/tools/mxpass/assets/qrcode-B5qZJ9Yy.js","/tools/mxpass/assets/vault-BVIS8wKu.js","/tools/mxpass/assets/vault-CkMWcuqx.js","/tools/mxpass/assets/yubikey-host-CYN8nWli.js","/tools/mxpass/assets/cloud-BptacdCm.css","/tools/mxpass/assets/instrument-serif-latin-400-italic-DKMiL14s.woff2","/tools/mxpass/assets/instrument-serif-latin-400-italic-u__WvvIK.woff","/tools/mxpass/assets/jetbrains-mono-latin-400-normal-6-qcROiO.woff","/tools/mxpass/assets/jetbrains-mono-latin-400-normal-V6pRDFza.woff2","/tools/mxpass/assets/main-kP3MUYzU.css","/tools/mxpass/assets/syne-latin-600-normal-BiwQbQXw.woff2","/tools/mxpass/assets/syne-latin-600-normal-dRu9QuIh.woff","/tools/mxpass/assets/syne-latin-800-normal-BuJcbPcX.woff","/tools/mxpass/assets/syne-latin-800-normal-EehdNYzx.woff2","/tools/mxpass/icon.svg","/tools/mxpass/icon-192.png","/tools/mxpass/icon-512.png","/tools/mxpass/icon-maskable-512.png","/tools/mxpass/manifest.webmanifest"].map((u) => new URL(u, self.location).href);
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

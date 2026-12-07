// MXPass has moved to the Markmix Digital website (markmix-digital.vercel.app/tools/mxpass).
//
// This replaces MXPass's old offline worker on lordbismark.me. Browsers check for a new worker on
// the next visit; this one removes MXPass's offline copy of the app (NOT your saved vaults, which stay
// in this browser) and steps aside, so lordbismark.me/tools/mxpass shows the "moved" page, where you
// can download any vaults saved here and open them in MXPass on the Markmix site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('mxpass') || n === 'mxshare').map((n) => caches.delete(n)));
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: 'window' });
    windows.forEach((w) => w.navigate(w.url).catch(() => {}));
  })());
});
// No fetch handler: every request goes straight to the network.

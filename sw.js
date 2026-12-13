/* Retire the previous portfolio cache on returning browsers. */
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => /^4ofl-v\d+$/.test(key)).map(key => caches.delete(key)));
  await self.registration.unregister();
})()));

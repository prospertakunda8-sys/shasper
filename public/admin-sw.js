self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
// Deliberately use the network for every administration request.
self.addEventListener('fetch', () => {});

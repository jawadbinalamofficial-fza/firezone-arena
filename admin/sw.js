// খুব ছোট Service Worker: শুধু Install করা যাওয়ার জন্য; কিছু Cache করে না (সব সময় সর্বশেষ ডেটা)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

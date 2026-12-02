// SB Staff service worker.
//
// It does one thing: when a page cannot load because the phone is offline, it shows /offline.html instead of the
// browser's error page. Pages and data always come from the network. Nothing about bookings, customers or cash is
// ever cached on the phone (a lost phone must not hold customer documents or bookings).
//
// Bump VERSION whenever the offline page or its icon changes, so phones fetch the new copy.
const VERSION = "sb-staff-offline-v1";
const OFFLINE_URL = "/offline.html";
const OFFLINE_FILES = [OFFLINE_URL, "/icon/192"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(OFFLINE_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  // Only page loads. Everything else (data, images, scripts) goes straight to the network untouched.
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});

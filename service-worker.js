const cacheName = "app-gimnasio-v1";
const assetsToCache = [
  "/",
  "/index.html",
  "/style.css",
  "/script.js",
  "/themes.pt",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assetsToCache)));
});

self.addEventListener("fetch", (event) => {
  event.respondWith(caches.match(event.request).then((resp) => resp || fetch(event.request)));
});
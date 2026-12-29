/* Série 21 · service worker
   - appli : réseau d'abord (chaque déploiement arrive dès qu'il y a du réseau), cache en secours hors ligne ;
   - polices Google : cache d'abord ;
   - API GitHub : jamais interceptée (gérée par store.js). */
var CACHE = "serie21-app-v24", FONTS = "serie21-fonts-v1";
var SHELL = ["./", "index.html", "store.js", "coach.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/splash-1320x2868-v2.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(function (c) {
      return c.match(r).then(function (hit) {
        return hit || fetch(r).then(function (res) { if (res.ok || res.type === "opaque") c.put(r, res.clone()); return res; });
      });
    }));
    return;
  }
  if (u.origin !== self.location.origin) return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(r, { ignoreSearch: true }).then(function (hit) { return hit || (r.mode === "navigate" ? caches.match("index.html") : undefined); });
  }));
});

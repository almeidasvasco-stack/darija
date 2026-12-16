// Bump VERSION on every release so phones and PCs pick up the new app.
const VERSION = "darija-v1.4.0";
const FILES = ["./", "index.html", "style.css", "app.js", "data.js", "games.js", "village.js", "audio/clips.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-512-maskable.png", "icons/apple-touch-icon.png"];
// Recorded word clips are listed in audio/clips.js; cache them too so they play offline.
try { importScripts("audio/clips.js"); FILES.push(...Object.values(AUDIO)); } catch (e) {}
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match("index.html"))));
});

// Bump VERSION on every release so phones and PCs pick up the new app.
const VERSION = "darija-v2.1.0", VOICES = "darija-voices";
const FILES = ["./", "index.html", "style.css", "manifest.webmanifest", "audio/clips.js",
  ...["content", "srs", "store", "audio", "ui", "session", "talk", "views"].map(f => `js/${f}.js`),
  "fonts/hanken.woff2", "fonts/plex-arabic.woff2", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-512-maskable.png", "icons/apple-touch-icon.png"];
importScripts("audio/clips.js");
const CLIP_FILES = Object.values(AUDIO).flatMap(c => Object.values(c).flat());

self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION && k !== VOICES) await caches.delete(k);
  const keep = new Set(CLIP_FILES.map(f => new URL(f, self.registration.scope).href)), c = await caches.open(VOICES);
  for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));

// Clips have their own cache, filled in the background, so an app update doesn't download them again.
let filling = false;
async function fillAudio() {
  if (filling) return; filling = true;
  try {
    const c = await caches.open(VOICES), have = new Set((await c.keys()).map(r => r.url)), todo = CLIP_FILES.filter(f => !have.has(new URL(f, self.registration.scope).href));
    for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(f => c.add(f).catch(() => {})));
  } finally { filling = false; }
}
self.addEventListener("message", e => { if (e.data === "fill-audio") e.waitUntil(fillAudio()); });

// Safari asks for media in byte ranges and refuses a plain 200 answer, so cut the range from the cached file.
async function ranged(req, res) {
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get("range") || ""); if (!m || res.status !== 200) return res;
  const buf = await res.arrayBuffer(), from = +m[1], to = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(from, to + 1), { status: 206, headers: { "Content-Type": "audio/mpeg", "Accept-Ranges": "bytes", "Content-Range": `bytes ${from}-${to}/${buf.byteLength}`, "Content-Length": String(to - from + 1) } });
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.endsWith(".mp3")) return e.respondWith((async () => {
    const c = await caches.open(VOICES), key = u.origin + u.pathname; let hit = await c.match(key);
    if (!hit) { hit = await fetch(key); if (hit.status === 200) await c.put(key, hit.clone()); }
    return ranged(e.request, hit);
  })());
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request).catch(async () => e.request.mode === "navigate" ? caches.match("index.html") : Response.error())));
});

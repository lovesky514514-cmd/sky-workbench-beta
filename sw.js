const cacheName = "sky-p04-" + encodeURIComponent(self.registration.scope) + "-e9f6a120dbc85274";
const core = ["./", "index.html", "workbench.html", "style.css","refined.js","motion.js","devices.js","bootstrap.js","local.js","scope.js","landing.js", "app.js", "storage.js", "worker.js", "plate.svg", "icon.png", "pages.js", "modules/sky_web/sky_web.js", "modules/sky_web/sky_web_bg.wasm"];
self.addEventListener("install", event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(core)).then(() => self.skipWaiting())));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(cacheName.slice(0, -16)) && key !== cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.registration.scope)) return;
  const relative = event.request.url.slice(self.registration.scope.length);
  if (relative.startsWith("downloads/") || relative.startsWith("desktop/")) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const res = await fetch(event.request);
    if (res.ok) await cache.put(event.request, res.clone());
    return res;
  })());
});

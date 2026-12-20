const CACHE_NAME = "morning-reader-shell-v2";
const SHELL = ["./", "./index.html", "./styles.css", "./reader-enhancements.css", "./app.js", "./manifest.webmanifest", "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./data/feed.json", "./images/pfas-lab-team.png", "./images/pfas-sensor-setup.png", "./images/principal-aquifer-viewer.png"];
const FEED_CONFIG_URL = new URL("./feed-config.json", self.registration.scope);
const FEED_CACHE_URL = new URL("./cached-feed.json", self.registration.scope);

async function getFeedUrl() {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(FEED_CONFIG_URL);
  if (saved) {
    try {
      const value = await saved.json();
      const url = new URL(value.url);
      if (/^https?:$/.test(url.protocol)) return url;
    } catch { /* Fall back to the bundled daily feed. */ }
  }
  return new URL("./data/feed.json", self.registration.scope);
}

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("morning-reader-") && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("message", event => {
  const message = event.data || {};
  if (message.type === "configure-feed") {
    event.waitUntil((async () => {
      try {
        const url = new URL(message.url);
        if (!/^https?:$/.test(url.protocol)) return;
        const cache = await caches.open(CACHE_NAME);
        await cache.put(FEED_CONFIG_URL, new Response(JSON.stringify({ url: url.href }), { headers: { "Content-Type": "application/json" } }));
      } catch { /* Invalid settings are ignored by the service worker. */ }
    })());
  }
  if (message.type === "get-cached-feed" && event.ports?.[0]) {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(FEED_CACHE_URL);
      if (saved) event.ports[0].postMessage(await saved.json());
    })());
  }
});
self.addEventListener("periodicsync", event => {
  if (event.tag !== "daily-reader-sync") return;
  event.waitUntil((async () => {
    const feedUrl = await getFeedUrl();
    const response = await fetch(feedUrl, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Feed refresh failed: ${response.status}`);
    const payload = await response.clone().json();
    if (!Array.isArray(payload.articles)) throw new Error("Feed is missing articles");
    const cache = await caches.open(CACHE_NAME);
    await cache.put(FEED_CACHE_URL, response);
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/feed.json")) {
    event.respondWith(fetch(request, { cache: "no-store" }).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});

// Service worker: встановлення на телефон і сповіщення.
// Завжди бере свіжі файли з мережі, а без мережі показує збережені.
const CACHE = "gochat-v25";
const SHELL = ["./", "index.html", "style.css", "app.js", "config.js", "manifest.webmanifest", "gochat-icon-192.png", "gochat-icon-180.png", "gochat-icon-32.png", "gochat-badge-96.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request)),
  );
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Go Chating", {
    body: d.body || "",
    tag: d.tag,
    icon: "gochat-icon-192.png",
    badge: "gochat-badge-96.png",
    data: { chat_id: d.chat_id },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const chat = e.notification.data?.chat_id;
  const target = new URL(chat ? `./?chat=${chat}` : "./", self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (c.url.startsWith(self.registration.scope)) { await c.navigate(target); return c.focus(); }
    }
    return self.clients.openWindow(target);
  })());
});

// Service worker: встановлення на телефон і сповіщення.
// Завжди бере свіжі файли з мережі, а без мережі показує збережені.
const CACHE = "gochat-v52";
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
    // no-cache: завжди питаємо сервер, чи є новіша версія (інакше телефон до 10 хв показує стару)
    fetch(e.request, { cache: "no-cache" })
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request)),
  );
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil((async () => {
    // Програма зараз відкрита на екрані — не пілікаємо, а просто оновлюємо чат
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const seen = all.filter((c) => c.visibilityState === "visible");
    seen.forEach((c) => c.postMessage({ type: "push", chat_id: d.chat_id }));
    if (seen.length && !d.urgent) return;
    return self.registration.showNotification(d.title || "GoChat", {
      body: d.body || "",
      tag: d.tag,
      renotify: !!d.renotify, // те саме сповіщення чату оновлюється тихо
      silent: !!d.silent,
      icon: "gochat-icon-192.png",
      badge: "gochat-badge-96.png",
      data: { chat_id: d.chat_id },
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const chat = e.notification.data?.chat_id;
  const target = new URL(chat ? `./?chat=${chat}` : "./", self.registration.scope).href;
  e.waitUntil((async () => {
    // Спершу — показати вже відкритий Гочат (focus має бути першим, поки діє дотик), потім сказати йому відкрити чат.
    // Якщо Гочат закритий — відкрити його одразу на потрібному чаті.
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const mine = all.find((c) => c.url.startsWith(self.registration.scope));
    if (mine) {
      try {
        await mine.focus();
        mine.postMessage({ type: "open-chat", chat_id: chat });
        return;
      } catch { /* не вдалося — відкриємо нове вікно */ }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});

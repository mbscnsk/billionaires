// Service worker: офлайн-кэш оболочки сайта и приём push-уведомлений
const CACHE = "billionaires-v3";
// Пути относительно папки, где лежит sw.js (корень сайта или /billionaires/)
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png"];
const inScope = (u) => new URL(String(u || "").replace(/^\//, ""), self.registration.scope).href;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Сеть в приоритете, при отсутствии связи — кэш (для GET-запросов своего сайта)
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
  );
});

// Число на значке приложения: сколько стаканов воды осталось (0 — убрать значок)
function setBadge(n) {
  if (n == null || !self.navigator.setAppBadge) return Promise.resolve();
  return (n > 0 ? self.navigator.setAppBadge(n) : self.navigator.clearAppBadge()).catch(() => {});
}

// Входящее уведомление
self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) { data = { body: e.data && e.data.text() }; }
  const title = data.title || "Billionaires";
  const opts = {
    body: data.body || "",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    tag: data.tag || undefined,
    data: { url: inScope(data.url), quick: data.quick || null },
  };
  // Кнопки «Выпил(а)» — на Android и компьютере; iPhone кнопки в веб-уведомлениях не показывает
  if (data.quick) opts.actions = [{ action: "drink250", title: "💧 Выпил(а) 250 мл" }, { action: "drink500", title: "+500 мл" }];
  e.waitUntil(Promise.all([self.registration.showNotification(title, opts), setBadge(data.badge)]));
});

// Нажатие на уведомление — открыть нужный раздел
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const quick = e.notification.data && e.notification.data.quick;
  // Кнопка «Выпил(а)»: записать воду, не открывая приложение
  if (quick && e.action && e.action.startsWith("drink")) {
    const ml = e.action === "drink500" ? 500 : 250;
    e.waitUntil(
      fetch(`${quick}&ml=${ml}&format=json`)
        .then((r) => r.json())
        .then((d) => Promise.all([self.registration.showNotification("Записано 💧", { body: d.text, tag: "water", icon: "./icons/icon-192.png" }), setBadge(d.glasses)]))
        .catch(() => self.registration.showNotification("Не получилось записать воду", { body: "Нет связи. Отметьте на сайте.", tag: "water" }))
    );
    return;
  }
  const url = (e.notification.data && e.notification.data.url) || inScope("");
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ("focus" in c) { c.navigate(url); return c.focus(); } }
      return self.clients.openWindow(url);
    })
  );
});

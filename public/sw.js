const name = "shinkoma-v5";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(name)
      .then((cache) =>
        cache.addAll([
          "/",
          ...[
            "spring",
            "hayate",
            "fuuka",
            "homura",
            "tsukuyo",
            "gantetsu",
            "ouga",
            "fox",
            "fox-blue",
            "rin",
            "yu",
            "rin-smile",
            "yu-wink",
          ].map((asset) => "/cast/" + asset + ".webp"),
          "/paw.svg",
          "/comic-sky.svg",
          "/pop.svg",
          "/corner.svg",
          "/bg.webp",
          ...Array.from({ length: 3 }, (_, i) => "/mode" + i + ".webp"),
        ]),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.delete("shinkoma-v1"),
      caches.delete("shinkoma-v2"),
      caches.delete("shinkoma-v3"),
      caches.delete("shinkoma-v4"),
    ]),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    u.search ||
    !(
      u.pathname === "/" ||
      u.pathname.startsWith("/_next/static/") ||
      /\.(webp|svg|webmanifest)$/.test(u.pathname)
    )
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(name),
        hit = await cache.match(e.request);
      if (hit && u.pathname !== "/") return hit;
      try {
        const res = await fetch(e.request);
        if (res.ok) await cache.put(e.request, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        if (hit) return hit;
        throw err;
      }
    })(),
  );
});
self.addEventListener("message", (e) => {
  if (!Array.isArray(e.data)) return;
  e.waitUntil(
    (async () => {
      const c = await caches.open(name);
      await Promise.allSettled(
        e.data.map(async (path) => {
          const u = new URL(path);
          if (
            u.origin === location.origin &&
            u.pathname.startsWith("/_next/static/") &&
            !u.search &&
            !(await c.match(path))
          )
            await c.add(path);
        }),
      );
    })(),
  );
});

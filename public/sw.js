/* LabLuyen service worker.
 *  - Tệp tĩnh của SPA (index.html, *.js, *.css, data-*.js, phông Font Awesome): cache-first, nạp sẵn lúc cài đặt → luyện tập từ ngân hàng câu hỏi dùng được khi mất mạng.
 *  - /api/*: network-first (chỉ GET, không phải mọi API); TUYỆT ĐỐI không cache /api/live, /api/ai-explain và mọi API nhạy cảm/ghi dữ liệu.
 *  - Điều hướng: có mạng thì lấy mạng; mất mạng thì dùng bản đã lưu hoặc trang offline.html.
 *  - Bản mới KHÔNG tự kích hoạt: trang hiện "Có bản mới – Làm mới", bấm mới gửi SKIP_WAITING.
 * VERSION do scripts/stamp-sw.mjs đóng dấu theo nội dung các tệp trong PRECACHE (chạy ở `pnpm build`). */
const VERSION = "a5212ce1f5";
const PRECACHE = ["/index.html","/offline.html","/manifest.webmanifest","/icon.svg","/icon-192.png","/icon-512.png","/tw.css","/fa.css","/fa/fa-solid.woff2","/fa/fa-regular.woff2","/fa/fa-brands.woff2","/fonts/onest.woff2","/fonts/podkova.woff2","/tokens.css","/style.css","/theme.css","/shell.css","/personalize.css","/live.css","/fx.css","/pages.css","/config.js","/auth.js","/analytics.js","/ai.js","/data.js","/data-extra.js","/data-passages.js","/data-math.js","/data-english.js","/app.js","/sync.js","/boot.js","/export.js","/features.js","/game.js","/game-ui.js","/privacy.js","/live.js","/about.js","/prefs-boot.js","/theme.js","/shell.js","/layout.js","/personalize.js","/fx.js","/fx-p5.js","/qr.js","/pwa.js","/math.js","/p7.css","/p7.js","/today.js","/start.css","/start.js","/mistakes.js","/study.js","/graph.js","/graph.css","/backup.js","/builder.js","/tools.js","/data-elements.js","/cards.js","/plan.js","/tutor.js","/diagnose.css","/diagnose-core.js","/diagnose-errors.js","/diagnose-data.js","/diagnose-map.js","/diagnose-scenes.js","/diagnose.js","/ai-stream.js","/check.css","/check-core.js","/check-data.js","/check.js"];
const STATIC_CACHE = `labluyen-static-${VERSION}`;
const EXT_CACHE = "labluyen-ext-v1"; // KaTeX (jsdelivr) — ít đổi, giữ qua các bản
// Không bao giờ qua cache: dữ liệu thời gian thực, AI, quản trị, ghi dữ liệu
const NEVER_CACHE = /^\/api\/(live|ai-explain|ai-plan|admin|generate-quiz|analytics|auth|session)/;
const EXT_HOSTS = ["cdn.jsdelivr.net"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      // Từng tệp một: thiếu một tệp phụ không làm hỏng cả lần cài đặt
      await Promise.all(PRECACHE.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => {})));
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, EXT_CACHE]);
      for (const k of await caches.keys()) if (k.startsWith("labluyen-") && !keep.has(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

const cacheFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok && (res.type === "basic" || res.type === "cors")) cache.put(request, res.clone());
  return res;
};

const networkFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res && res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    return new Response(JSON.stringify({ error: "Bạn đang ngoại tuyến." }), { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // POST (nộp bài, AI, live…) đi thẳng ra mạng
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (EXT_HOSTS.includes(url.hostname) && /\/katex/.test(url.pathname)) event.respondWith(cacheFirst(req, EXT_CACHE).catch(() => Response.error()));
    return; // Firebase…: để trình duyệt tự xử lý
  }

  if (url.pathname.startsWith("/api/")) {
    if (NEVER_CACHE.test(url.pathname)) return; // không respondWith → đi thẳng ra mạng, không bao giờ vào cache
    event.respondWith(networkFirst(req, STATIC_CACHE));
    return;
  }

  // Trang SPA: index.html nạp từ cache (cache-first); hash route nằm ngoài URL nên cùng một tài liệu.
  if (req.mode === "navigate") {
    if (url.pathname === "/index.html") {
      event.respondWith(cacheFirst(new Request("/index.html"), STATIC_CACHE).catch(() => caches.match("/offline.html")));
      return;
    }
    event.respondWith(fetch(req).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match("/offline.html"))));
    return;
  }

  // Tệp tĩnh cùng nguồn: cache-first
  if (/\.(?:js|css|woff2?|svg|png|jpe?g|webp|ico|webmanifest|json)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req, STATIC_CACHE).catch(() => Response.error()));
  }
});

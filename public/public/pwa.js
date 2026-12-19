/* pwa.js — đăng ký service worker, toast "Có bản mới – Làm mới" và banner cài đặt (Android/Chrome + hướng dẫn iOS Safari).
 * Nạp defer ở cuối index.html nên không chặn lần vẽ đầu. Service worker CHỈ đăng ký ở production (https, không phải localhost);
 * để thử trên máy dev: localStorage.setItem("labluyen_sw", "1") rồi tải lại. Tắt hẳn: localStorage.removeItem("labluyen_sw") + hủy đăng ký ở DevTools. */
(() => {
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };
  const isLocal = /^(localhost|127\.|\[::1\]|.*\.local)/.test(location.hostname);
  const swAllowed = (location.protocol === "https:" && !isLocal) || store.get("labluyen_sw") === "1";
  const standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

  /* ---------- 1) Service worker + toast bản mới ---------- */
  function showUpdate(reg) {
    const root = document.getElementById("toast-root");
    if (!root || root.querySelector(".pwa-update")) return;
    const t = el("div", "toast info pwa-update", '<span>Có bản mới</span><button type="button" class="pwa-btn" data-pwa="refresh">Làm mới</button><button type="button" class="pwa-x" data-pwa="later" aria-label="Để sau">×</button>');
    t.setAttribute("role", "status");
    t.dataset.fx = "1"; // fx-p5.js bỏ qua
    // shell.js gọi setPointerCapture trên mọi .toast (vuốt để tắt) → click bị đẩy về thẻ toast thay vì nút bên trong.
    // Toast này cần bấm nút và phải ở lại tới khi người dùng chọn, nên không cho sự kiện nhấn lọt tới trình xử lý đó.
    t.addEventListener("pointerdown", (e) => e.stopPropagation());
    t.querySelector('[data-pwa="refresh"]').addEventListener("click", () => {
      const w = reg.waiting;
      if (w) w.postMessage({ type: "SKIP_WAITING" });
      else location.reload();
    });
    t.querySelector('[data-pwa="later"]').addEventListener("click", () => t.remove());
    root.appendChild(t);
  }
  if ("serviceWorker" in navigator && swAllowed) {
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading || !sessionStorage.getItem("labluyen_sw_updating")) return;
      reloading = true;
      location.reload();
    });
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").then((reg) => {
        const watch = (w) => w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) { sessionStorage.setItem("labluyen_sw_updating", "1"); showUpdate(reg); } });
        if (reg.waiting && navigator.serviceWorker.controller) { sessionStorage.setItem("labluyen_sw_updating", "1"); showUpdate(reg); }
        reg.addEventListener("updatefound", () => watch(reg.installing));
        document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
        setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
      }).catch(() => { /* không hỗ trợ / bị chặn: bỏ qua, web vẫn chạy như trước */ });
    });
  }

  /* ---------- 2) Banner "Cài LabLuyen lên màn hình chính" (tối đa 1 lần / 7 ngày) ---------- */
  const KEY = "labluyen_install_prompt";
  const WEEK = 7 * 24 * 3600 * 1000;
  const due = () => !standalone && Date.now() - (Number(store.get(KEY)) || 0) > WEEK;
  const UA = navigator.userAgent || "";
  const iPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const iosSafari = (/iphone|ipad|ipod/i.test(UA) || iPadOS) && !/crios|fxios|edgios|opios|gsa\//i.test(UA);
  let deferred = null;
  let shown = false;

  const busy = () => {
    const v = document.body.dataset.view;
    return document.body.classList.contains("ar-room") || v === "take" || v === "practice" || document.querySelector("#modal-root > *");
  };
  function hide(banner) {
    banner.classList.add("is-out");
    setTimeout(() => banner.remove(), 250);
    shown = false;
  }
  function showBanner(kind) {
    if (shown || !due()) return;
    if (busy()) return void setTimeout(() => showBanner(kind), 20000);
    shown = true;
    store.set(KEY, String(Date.now())); // tính là đã hiện: không hiện lại trong 7 ngày dù người dùng bỏ qua
    const share = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
    const body = kind === "ios"
      ? `<p class="pwa-t">Cài LabLuyen lên màn hình chính</p><p class="pwa-s">Chạm nút Chia sẻ ${share} ở thanh công cụ Safari, rồi chọn <strong>“Thêm vào Màn hình chính”</strong>.</p>`
      : `<p class="pwa-t">Cài LabLuyen lên màn hình chính</p><p class="pwa-s">Mở nhanh như một ứng dụng và luyện tập được cả khi mất mạng.</p>`;
    const b = el("aside", "pwa-banner", `<img src="/icon-192.png" alt="" width="44" height="44" loading="lazy"><div class="pwa-txt">${body}</div>
      <div class="pwa-act">${kind === "ios" ? "" : '<button type="button" class="pwa-btn" data-pwa="install">Cài đặt</button>'}<button type="button" class="pwa-ghost" data-pwa="dismiss">Để sau</button></div>`);
    b.setAttribute("role", "region");
    b.setAttribute("aria-label", "Cài đặt ứng dụng LabLuyen");
    b.addEventListener("click", async (e) => {
      const act = e.target.closest("[data-pwa]")?.dataset.pwa;
      if (act === "dismiss") hide(b);
      if (act === "install" && deferred) {
        deferred.prompt();
        try { await deferred.userChoice; } catch { /* ignore */ }
        deferred = null;
        hide(b);
      }
    });
    document.body.appendChild(b);
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // tự quyết định lúc hiện, không để trình duyệt bật hộp thoại ngay
    deferred = e;
    if (due()) setTimeout(() => showBanner("prompt"), 5000);
  });
  window.addEventListener("appinstalled", () => { store.set(KEY, String(Date.now())); document.querySelector(".pwa-banner")?.remove(); });
  if (iosSafari && due()) setTimeout(() => showBanner("ios"), 8000);
})();

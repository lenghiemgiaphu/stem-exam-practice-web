/* LabLuyen — theme.js (P1): chế độ sáng/tối, reveal, count-up, chuyển trang. Nạp SAU about.js.
 * D1: nút ở header (#theme-toggle) không còn mở menu 3 mục mà mở bảng "Giao diện & Cá nhân hóa" (personalize.js, window.LabPrefs.togglePanel).
 *     Chế độ Sáng/Tối/Theo hệ thống chuyển vào bảng đó và vẫn gọi LabTheme.set → mọi logic chế độ màu giữ nguyên (khóa labluyen_theme, API LabTheme).
 *     theme.js dựng nút TRƯỚC khi personalize.js tồn tại: nút chỉ gọi LabPrefs.togglePanel LÚC BẤM (đã nạp xong); nếu personalize.js không nạp được
 *     thì rơi về hành vi cũ "bấm để đổi Sáng → Tối → Theo hệ thống". Tắt chuyển động dùng LabPrefs.reducedMotion() (tùy chọn người dùng HOẶC hệ thống). */
(() => {
  const KEY = "labluyen_theme";
  const root = document.documentElement;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => (window.LabPrefs && window.LabPrefs.reducedMotion ? window.LabPrefs.reducedMotion() : reduceMq.matches);
  const META_COLORS = { light: "#4f46e5", dark: "#0B1020" };
  const MODES = [
    { id: "light", label: "Sáng", icon: "fa-sun" },
    { id: "dark", label: "Tối", icon: "fa-moon" },
    { id: "system", label: "Theo hệ thống", icon: "fa-circle-half-stroke" },
  ];
  const listeners = new Set();

  const read = () => { try { const v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : "system"; } catch { return "system"; } };
  const isDark = (mode) => mode === "dark" || (mode === "system" && mq.matches);
  // Màu thanh trình duyệt: sáng bám theo màu nhấn đang chọn (LabPrefs), tối giữ nguyên.
  const metaColor = (dark) => (window.LabPrefs && window.LabPrefs.metaColor ? window.LabPrefs.metaColor(dark) : (dark ? META_COLORS.dark : META_COLORS.light));

  function apply() {
    const mode = read();
    const dark = isDark(mode);
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", metaColor(dark));
    syncUi(mode, dark);
    listeners.forEach((fn) => { try { fn(mode, dark); } catch {} });
  }

  function setMode(mode) {
    try { localStorage.setItem(KEY, mode); } catch {}
    apply();
  }
  function cycle() { const order = ["light", "dark", "system"]; setMode(order[(order.indexOf(read()) + 1) % 3]); }
  mq.addEventListener?.("change", () => { if (read() === "system") apply(); });
  window.addEventListener("storage", (e) => { if (e.key === KEY) apply(); });

  /* ---------- Nút giao diện & cá nhân hóa (mở bảng của personalize.js) ---------- */
  let wrap, btn;
  function buildToggle() {
    if (document.getElementById("theme-toggle")) return;
    const auth = document.getElementById("auth-area");
    const host = auth && auth.parentElement;
    if (!host) return;
    wrap = document.createElement("div");
    wrap.className = "theme-wrap";
    wrap.innerHTML = `
      <button id="theme-toggle" type="button" class="theme-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="pz-panel" aria-label="Giao diện và cá nhân hóa">
        <i class="fa-solid fa-sun" aria-hidden="true"></i>
      </button>`;
    host.insertBefore(wrap, auth);
    btn = wrap.querySelector("#theme-toggle");
    btn.addEventListener("click", () => {
      const P = window.LabPrefs;
      if (P && typeof P.togglePanel === "function") P.togglePanel(btn);
      else cycle(); // dự phòng: personalize.js chưa nạp được
    });
    syncUi(read(), root.classList.contains("dark"));
  }
  function syncUi(mode, dark) {
    if (!btn) return;
    const icon = btn.querySelector("i");
    icon.className = `fa-solid ${dark ? "fa-moon" : "fa-sun"}`;
    const cur = MODES.find((m) => m.id === mode);
    btn.setAttribute("aria-label", `Giao diện và cá nhân hóa (đang dùng: ${cur ? cur.label : "Theo hệ thống"})`);
  }

  /* ---------- Reveal khi cuộn ---------- */
  const STEP = 60, MAX_STAGGER = 8;
  const seen = new WeakSet();
  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
  }
  function watch(el, index = 0) {
    if (seen.has(el)) return;
    seen.add(el);
    if (!io || reduced()) { el.classList.add("is-in"); return; }
    el.style.setProperty("--reveal-delay", `${Math.min(index, MAX_STAGGER) * STEP}ms`);
    el.setAttribute("data-reveal", el.getAttribute("data-reveal") || "");
    io.observe(el);
  }
  function scanReveal(scope) {
    scope.querySelectorAll("[data-reveal]").forEach((el, i) => watch(el, i));
  }
  // Tự gắn cho #view section > *, .card, article — CHỈ ngay sau khi đổi route (không gắn lại khi app render lại từng phần).
  let armedUntil = 0;
  function autoReveal(view) {
    if (document.body.dataset.view === "take" || document.body.dataset.view === "practice") return;
    const targets = view.querySelectorAll("section > *, .card, article");
    let i = 0;
    targets.forEach((el) => {
      if (seen.has(el) || el.hasAttribute("data-no-reveal") || el.closest(".modal-panel")) return;
      if (el.parentElement && el.parentElement.closest("[data-reveal]") && el.matches(".card")) return; // tránh lồng nhiều tầng
      el.setAttribute("data-reveal", "");
      watch(el, i++);
    });
  }

  /* ---------- Count-up ---------- */
  const counted = new WeakSet();
  let cio = null;
  const fmt = (n, dec) => n.toLocaleString("vi-VN", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  function runCount(el) {
    const raw = el.getAttribute("data-countup") || el.textContent;
    const target = parseFloat(String(raw).replace(",", ".").replace(/[^\d.\-]/g, ""));
    if (!isFinite(target)) return;
    const dec = (String(raw).split(/[.,]/)[1] || "").replace(/\D/g, "").length;
    if (reduced()) { el.textContent = fmt(target, dec); return; }
    const dur = 900, t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * e, dec);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function scanCount(scope) {
    scope.querySelectorAll("[data-countup]").forEach((el) => {
      if (counted.has(el)) return;
      counted.add(el);
      if (!("IntersectionObserver" in window)) { runCount(el); return; }
      cio = cio || new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { cio.unobserve(en.target); runCount(en.target); } });
      }, { threshold: 0.4 });
      cio.observe(el);
    });
  }

  /* ---------- Tạm dừng animation nền ---------- */
  document.addEventListener("visibilitychange", () => root.classList.toggle("tab-hidden", document.hidden));
  let heroIo = null;
  function scanHero(scope) {
    if (!("IntersectionObserver" in window)) return;
    heroIo = heroIo || new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle("is-offscreen", !en.isIntersecting)));
    scope.querySelectorAll(".hero-bg, .float-slow").forEach((el) => { if (!el.__heroSeen) { el.__heroSeen = true; heroIo.observe(el); } });
  }

  /* ---------- Chuyển trang ---------- */
  function pageEnter(view) {
    if (reduced() || document.body.dataset.view === "take") return;
    view.classList.remove("page-enter");
    void view.offsetWidth;
    view.classList.add("page-enter");
    setTimeout(() => view.classList.remove("page-enter"), 220);
  }

  /* ---------- Khởi động ---------- */
  function boot() {
    root.classList.add("js-reveal");
    buildToggle();
    const view = document.getElementById("view");
    if (!view) return;
    let rafId = 0;
    const flush = () => {
      rafId = 0;
      scanCount(view); scanHero(view); scanReveal(view);
      if (performance.now() < armedUntil) autoReveal(view);
    };
    const mo = new MutationObserver(() => {
      // chạy ở microtask → áp trạng thái ẩn trước khi paint, tránh nháy
      if (performance.now() < armedUntil) { flush(); }
      else if (!rafId) rafId = requestAnimationFrame(flush);
    });
    mo.observe(view, { childList: true, subtree: true });
    const onRoute = () => { armedUntil = performance.now() + 400; pageEnter(view); };
    window.addEventListener("hashchange", onRoute);
    armedUntil = performance.now() + 600; // lần render đầu
    flush();
  }

  window.LabTheme = { get: read, set: setMode, cycle, isDark: () => root.classList.contains("dark"), onChange: (fn) => (listeners.add(fn), () => listeners.delete(fn)) };
  apply();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

/* LabLuyen — theme.js (P1): chế độ sáng/tối, chuyển trang. Nạp SAU about.js.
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
  const META_COLORS = { light: "#3e5eab", dark: "#17201d" };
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
    buildToggle();
    const view = document.getElementById("view");
    if (!view) return;
    window.addEventListener("hashchange", () => pageEnter(view));
  }

  window.LabTheme = { get: read, set: setMode, cycle, isDark: () => root.classList.contains("dark"), onChange: (fn) => (listeners.add(fn), () => listeners.delete(fn)) };
  apply();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

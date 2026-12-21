/* LabLuyen — layout.js (B+C → D1): động cơ ẩn/hiện khối ngay trên từng trang + chế độ chân trang.
 * Nạp NGAY SAU shell.js. Không phụ thuộc Auth/Firebase/LabP7.
 *
 * D1: dữ liệu KHÔNG còn nằm ở khóa riêng "labluyen_layout" mà ở labluyen_prefs (hide / footer / footerHide) qua window.LabPrefs
 * (prefs-boot.js, nạp trong <head>) → một nguồn sự thật duy nhất, landing Next.js đọc/ghi cùng khóa. Khóa cũ được prefs-boot.js di trú
 * một lần rồi xóa. Bảng cũ "Tùy chỉnh trang này" (modal) đã được thay bằng bảng "Giao diện & Cá nhân hóa" (personalize.js): LabLayout.open()
 * và mọi nút [data-lay="open"] giờ mở bảng mới, ở mục "Trang này". Động cơ (đăng ký khối, áp class, quan sát DOM) giữ NGUYÊN.
 *
 * Cơ chế ẩn: CHỈ thêm/bớt class .lay-off (display:none !important). Không dùng thuộc tính `hidden` (today.js đang dùng), không đổi cấu trúc DOM.
 * MutationObserver trên #view chạy ở microtask → áp trạng thái ẩn trước lần paint kế tiếp.
 *
 * API (các trang khác đăng ký ở lượt sau, không cần sửa lõi):
 *   LabLayout.register("stats", [{ id, label, selector, group?, locked?, hint?, hintFrom?, wrap?, needsContent? }], { title?, controls? })
 *     - pageKey = document.body.dataset.view.
 *     - wrap: selector của "vỏ" — ẩn phần tử con trực tiếp của vỏ đó chứa phần tử khớp selector (vd. wrap:"#view").
 *     - needsContent: chỉ liệt kê khi phần tử không mang thuộc tính hidden (vd. thẻ chỉ hiện khi có dữ liệu).
 *     - controls: công tắc tùy biến không gắn với một khối DOM: { id, label, hint?, group?, present(), get(), set(bool), reset() }.
 *   LabLayout.get() / isHidden(page,id) / setHidden(page,id,bool) / reset(page) / resetAll() / resetControls() / setFooter(mode) / setFooterGroup(g,bool) / resetFooter()
 *             / items(page) / open(opener?) / close() / apply() / onChange(fn) / blocks(page) */
(() => {
  "use strict";
  if (window.LabLayout) return;

  const INTRO_KEY = "labluyen_home_intro"; // cùng khóa với today.js: giá trị JSON "0" = đã thu gọn phần giới thiệu
  const OFF = "lay-off";
  const FOOT_MODES = ["full", "compact", "hidden"];
  const FOOT_NAMES = ["learn", "tools", "info"];
  const PAGE_RE = /^[a-z0-9][a-z0-9-]{0,29}$/;
  const ID_RE = /^[A-Za-z0-9][\w.:-]{0,59}$/;
  const MAX_IDS = 60;

  const $ = (s, r = document) => r.querySelector(s);
  const micro = (fn) => (typeof queueMicrotask === "function" ? queueMicrotask(fn) : Promise.resolve().then(fn));
  const pageKey = () => (document.body && document.body.dataset.view) || "home";

  /* =====================================================================
   * 1. Trạng thái: bản sao làm việc của {hide, footer, footerHide} trong LabPrefs
   * ===================================================================== */
  const P = window.LabPrefs || null; // null chỉ khi prefs-boot.js không nạp được: chạy tạm trong bộ nhớ, không lưu
  const fromPrefs = (p) => {
    const hide = {};
    Object.keys((p && p.hide) || {}).forEach((k) => { hide[k] = p.hide[k].slice(); });
    return { hide, footer: (p && p.footer) || "full", footerHide: ((p && p.footerHide) || []).slice() };
  };
  const canon = (s) => JSON.stringify({ h: Object.keys(s.hide).sort().map((k) => [k, s.hide[k]]), f: s.footer, g: s.footerHide });
  const same = (a, b) => canon(a) === canon(b);

  let state = fromPrefs(P ? P.get() : null);
  let saveOk = true;
  function save() {
    if (!P) return false;
    P.set({ hide: state.hide, footer: state.footer, footerHide: state.footerHide });
    saveOk = P.canSave();
    return saveOk;
  }

  const listeners = new Set();
  function get() {
    const s = fromPrefs({ hide: state.hide, footer: state.footer, footerHide: state.footerHide });
    return { v: 1, hide: s.hide, footer: s.footer, footerHide: s.footerHide };
  }
  const emit = () => listeners.forEach((fn) => { try { fn(get()); } catch { /* bỏ qua */ } });

  /* =====================================================================
   * 2. Đăng ký khối (registry)
   * ===================================================================== */
  const registry = new Map(); // page → { title, blocks:Map, controls:Map }
  const validSelector = (sel) => { try { document.createDocumentFragment().querySelector(sel); return true; } catch { return false; } };

  function register(page, blocks, opts) {
    if (!PAGE_RE.test(String(page))) return false;
    const reg = registry.get(page) || { title: "", blocks: new Map(), controls: new Map() };
    if (opts && typeof opts.title === "string") reg.title = opts.title;
    (Array.isArray(blocks) ? blocks : []).forEach((b) => {
      if (!b || typeof b.id !== "string" || !ID_RE.test(b.id) || typeof b.selector !== "string" || !b.label) return;
      if (!validSelector(b.selector) || (b.wrap && !validSelector(b.wrap))) return;
      reg.blocks.set(b.id, {
        id: b.id, label: b.label, selector: b.selector, group: b.group || "", locked: !!b.locked,
        hint: b.hint || "", hintFrom: b.hintFrom || "", wrap: b.wrap || "", needsContent: !!b.needsContent,
      });
    });
    ((opts && Array.isArray(opts.controls)) ? opts.controls : []).forEach((c) => {
      if (!c || typeof c.id !== "string" || !ID_RE.test(c.id) || !c.label || typeof c.get !== "function" || typeof c.set !== "function") return;
      reg.controls.set(c.id, c);
    });
    registry.set(page, reg);
    if (page === pageKey()) applyBlocks();
    return true;
  }

  /** Lên tới phần tử con TRỰC TIẾP của vỏ (hostSel) chứa el; không tìm thấy vỏ thì trả về chính el. */
  function climb(el, hostSel) {
    let n = el;
    while (n && n.parentElement) {
      if (n.parentElement.matches(hostSel)) return n;
      n = n.parentElement;
    }
    return el;
  }
  function resolve(b, root) {
    let list;
    try { list = Array.from(root.querySelectorAll(b.selector)); } catch { return []; }
    if (b.wrap) list = list.map((el) => climb(el, b.wrap));
    return Array.from(new Set(list));
  }
  const labelOf = (b, els) => { try { return typeof b.label === "function" ? String(b.label(els) || "") : String(b.label); } catch { return String(b.id); } };
  function hintOf(b, els) {
    try {
      if (typeof b.hint === "function") return String(b.hint(els) || "");
      if (b.hint) return String(b.hint);
      if (b.hintFrom && els[0]) {
        const t = ((els[0].querySelector(b.hintFrom) || {}).textContent || "").replace(/\s+/g, " ").trim();
        return t.length > 90 ? `${t.slice(0, 87)}…` : t;
      }
    } catch { /* bỏ qua */ }
    return "";
  }

  /* =====================================================================
   * 3. Áp dụng: khối (class .lay-off) và chân trang (thuộc tính trên <html>)
   * ===================================================================== */
  const hiddenIds = (page) => state.hide[page] || [];
  const isHidden = (page, id) => hiddenIds(page).includes(id);

  function applyBlocks() {
    const view = document.getElementById("view");
    const reg = registry.get(pageKey());
    if (!view || !reg) return;
    const hide = new Set(hiddenIds(pageKey()));
    reg.blocks.forEach((b) => {
      if (b.locked) return;
      const off = hide.has(b.id);
      resolve(b, view).forEach((el) => { if (el.classList.contains(OFF) !== off) el.classList.toggle(OFF, off); });
    });
  }

  function applyFooter() {
    const h = document.documentElement;
    if (state.footer === "full") h.removeAttribute("data-foot-mode"); else h.setAttribute("data-foot-mode", state.footer);
    if (!state.footerHide.length) h.removeAttribute("data-foot-hide"); else h.setAttribute("data-foot-hide", state.footerHide.join(" "));
  }
  const apply = () => { applyFooter(); applyBlocks(); };

  function commit() { save(); apply(); emit(); }

  function setHidden(page, id, hide) {
    if (!PAGE_RE.test(String(page)) || !ID_RE.test(String(id))) return false;
    const reg = registry.get(page);
    const blk = reg && reg.blocks.get(id);
    if (blk && blk.locked) return false;
    const cur = hiddenIds(page).filter((x) => x !== id);
    if (hide) {
      if (cur.length >= MAX_IDS) return false;
      cur.push(id);
    }
    if (cur.length) state.hide[page] = cur; else delete state.hide[page];
    commit();
    return true;
  }
  function reset(page) {
    page = page || pageKey();
    if (state.hide[page]) delete state.hide[page];
    const reg = registry.get(page);
    if (reg) reg.controls.forEach((c) => { try { if (c.reset) c.reset(); } catch { /* bỏ qua */ } });
    commit();
  }
  function setFooter(mode) {
    if (!FOOT_MODES.includes(mode)) return false;
    state.footer = mode;
    commit();
    return true;
  }
  function setFooterGroup(group, visible) {
    if (!FOOT_NAMES.includes(group)) return false;
    const cur = state.footerHide.filter((g) => g !== group);
    if (!visible) cur.push(group);
    state.footerHide = FOOT_NAMES.filter((g) => cur.includes(g));
    commit();
    return true;
  }
  function resetFooter() {
    state.footer = "full";
    state.footerHide = [];
    commit();
  }
  /** Bật/tắt một công tắc tùy biến (controls) đã đăng ký — bảng cài đặt dùng cho mục như "Phần giới thiệu bên dưới". */
  function setControl(page, id, on) {
    const reg = registry.get(page);
    const c = reg && reg.controls.get(id);
    if (!c) return false;
    try { c.set(!!on); } catch { return false; }
    emit();
    return true;
  }
  /** Đưa các công tắc tùy biến (controls) của mọi trang về mặc định, vd. "Phần giới thiệu bên dưới" ở trang chủ. */
  function resetControls() {
    registry.forEach((reg) => reg.controls.forEach((c) => { try { if (c.reset) c.reset(); } catch { /* bỏ qua */ } }));
    emit();
  }
  /** Khôi phục mọi thứ thuộc động cơ này: khối ẩn của MỌI trang, chân trang, công tắc tùy biến. */
  function resetAll() {
    state.hide = {};
    state.footer = "full";
    state.footerHide = [];
    registry.forEach((reg) => reg.controls.forEach((c) => { try { if (c.reset) c.reset(); } catch { /* bỏ qua */ } }));
    commit();
  }

  /* =====================================================================
   * 4. Danh sách khối cho bảng "Giao diện & Cá nhân hóa" (mục "Trang này") + lối mở bảng
   * ===================================================================== */
  function itemsFor(page) {
    const reg = registry.get(page);
    const out = [];
    if (!reg) return out;
    const view = document.getElementById("view");
    const hideSet = new Set(hiddenIds(page));
    const groupOrder = [];
    const note = (g) => { if (!groupOrder.includes(g)) groupOrder.push(g); };
    reg.blocks.forEach((b) => note(b.group));
    reg.controls.forEach((c) => note(c.group || ""));

    reg.controls.forEach((c) => {
      let present = true;
      try { present = !c.present || !!c.present(); } catch { present = false; }
      if (!present) return;
      let on = true;
      try { on = !!c.get(); } catch { /* bỏ qua */ }
      out.push({ kind: "control", id: c.id, label: String(c.label), hint: c.hint || "", group: c.group || "", on, order: 0 });
    });
    reg.blocks.forEach((b) => {
      const els = view ? resolve(b, view) : [];
      if (!els.length) return; // chỉ liệt kê khối thực sự có trên DOM
      if (b.locked) { out.push({ kind: "locked", id: b.id, label: labelOf(b, els), hint: hintOf(b, els), group: b.group, order: 2 }); return; }
      if (b.needsContent && !hideSet.has(b.id) && els.every((e) => e.hidden)) return; // chưa có dữ liệu → chưa có gì để ẩn
      out.push({ kind: "block", id: b.id, label: labelOf(b, els), hint: hintOf(b, els), group: b.group, on: !hideSet.has(b.id), order: 1 });
    });
    return out
      .map((it, i) => ({ it, i }))
      .sort((a, b) => groupOrder.indexOf(a.it.group) - groupOrder.indexOf(b.it.group) || a.it.order - b.it.order || a.i - b.i)
      .map((x) => x.it);
  }

  const items = (page) => itemsFor(page || pageKey());

  /** Mở bảng mới ở mục "Trang này". Trả về false nếu bảng chưa sẵn sàng (personalize.js chưa nạp). */
  function open(openerEl) {
    if (!window.LabPrefs || typeof window.LabPrefs.openPanel !== "function") return false;
    const opener = openerEl && openerEl.nodeType === 1 ? openerEl : document.activeElement;
    window.LabPrefs.openPanel(opener, { section: "page" });
    return true;
  }
  function close() { try { window.LabPrefs && window.LabPrefs.closePanel && window.LabPrefs.closePanel(); } catch { /* bỏ qua */ } }

  /* =====================================================================
   * 5. Sự kiện chung + khởi động
   * ===================================================================== */
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest('[data-lay="open"]');
    if (!b) return;
    e.preventDefault();
    open(b);
  });

  // Đồng bộ khi LabPrefs đổi từ nơi khác (tab khác, landing, "Khôi phục mặc định", di trú): nạp lại + áp dụng.
  if (P) {
    P.subscribe((p) => {
      const next = fromPrefs(p);
      if (same(next, state)) return; // thay đổi do chính mình vừa ghi
      state = next;
      apply();
      emit();
    });
  }

  function boot() {
    applyFooter();
    const view = document.getElementById("view");
    // Chỉ childList/subtree (KHÔNG theo dõi thuộc tính) và chỉ đổi class → không tạo vòng lặp quan sát.
    if (view) new MutationObserver(applyBlocks).observe(view, { childList: true, subtree: true });
    window.addEventListener("hashchange", () => micro(applyBlocks));
    applyBlocks();
  }

  window.LabLayout = {
    register, get, isHidden, setHidden, reset, resetAll, resetControls, setControl, setFooter, setFooterGroup, resetFooter, items, open, close, apply,
    onChange: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    blocks: (page) => { const r = registry.get(page); return r ? Array.from(r.blocks.values()).map((b) => ({ id: b.id, label: b.label, group: b.group, locked: b.locked })) : []; },
  };

  /* =====================================================================
   * 6. ĐĂNG KÝ KHỐI CỦA TỪNG TRANG (lượt này: Trang chủ + bảng Hôm nay, Thành tích)
   *    Trang khác: gọi LabLayout.register("<trang>", [...]) ở lượt sau — không sửa phần lõi phía trên.
   * ===================================================================== */

  /* ---- Phần giới thiệu bên dưới bảng "Hôm nay": cùng khóa/logic với today.js (applyIntro) ---- */
  const introShown = () => {
    try { return JSON.parse(localStorage.getItem(INTRO_KEY)) !== "0"; } catch { return true; }
  };
  function applyIntroDom(show) {
    const today = document.getElementById("p7-today");
    let n = today && today.nextElementSibling;
    while (n) { n.hidden = !show; n = n.nextElementSibling; } // đúng như applyIntro() của today.js
    const t = document.querySelector(".p7-intro-toggle");
    if (t) { t.textContent = show ? "Thu gọn phần giới thiệu" : "Hiện phần giới thiệu"; t.setAttribute("aria-pressed", String(!show)); }
  }
  function setIntro(show) {
    try { localStorage.setItem(INTRO_KEY, JSON.stringify(show ? "1" : "0")); } catch { /* không lưu được: vẫn áp dụng cho phiên này */ }
    applyIntroDom(show);
  }

  const TODAY = "Bảng Hôm nay";
  const HOME = "Nội dung trang chủ";
  register("home", [
    { id: "today.countdown", label: "Đếm ngược kỳ thi", selector: ".p7-countdown", group: TODAY },
    { id: "today.goal", label: "Mục tiêu hằng ngày", selector: ".p7-goal", group: TODAY },
    { id: "today.streak", label: "Chuỗi ngày", selector: ".p7-streak", group: TODAY },
    { id: "today.due", label: "Cần ôn hôm nay", selector: "#p7-due", group: TODAY },
    { id: "today.topic", label: "Chuyên đề nên luyện tiếp", selector: "#p7-topic", group: TODAY },
    { id: "today.plan", label: "Kế hoạch học", selector: "#p7-plan", group: TODAY, needsContent: true },
    { id: "today.cards", label: "Thẻ ghi nhớ", selector: "#p7-cards", group: TODAY, needsContent: true },
    { id: "today.quests", label: "Nhiệm vụ hôm nay", selector: "#p7-quests-slot", group: TODAY },
    { id: "today.weekly", label: "Tuần này so với tuần trước", selector: "#p7-weekly-slot", group: TODAY },
    { id: "today.shortcuts", label: "Lối tắt", selector: ".p7-shortcuts", group: TODAY },
    // Các khối do renderHome (app.js) dựng, nằm trực tiếp trong #view.
    { id: "home.hero", label: "Banner đầu trang", selector: ".hero-bg", wrap: "#view", group: HOME, hintFrom: "h1, h2" },
    { id: "home.new", label: "Giới thiệu tính năng mới", selector: 'section[aria-labelledby="new-title"]', group: HOME, hintFrom: "h2" },
    { id: "home.engage", label: "Khối động lực học tập", selector: 'section[aria-labelledby="engage-title"]', group: HOME, hintFrom: "h2" },
    { id: "home.features", label: "Tính năng chính", selector: 'section[aria-labelledby="features-title"]', group: HOME, hintFrom: "h2" },
    { id: "home.flow", label: "Học theo 3 bước", selector: 'section[aria-labelledby="flow-title"]', group: HOME, hintFrom: "h2" },
    { id: "home.cta", label: "Lời kêu gọi cuối trang", selector: "#view > section.mt-20.max-w-6xl:not([aria-labelledby])", group: HOME, hintFrom: "h2" },
  ], {
    title: "Trang chủ",
    controls: [{
      id: "home.intro", group: HOME, label: "Phần giới thiệu bên dưới",
      hint: "Tắt = thu gọn phần giới thiệu, giống nút “Thu gọn phần giới thiệu” ở mục Lối tắt.",
      present: () => !!document.getElementById("p7-today"),
      get: introShown,
      set: setIntro,
      reset: () => { if (!introShown()) setIntro(true); },
    }],
  });

  register("profile", [
    { id: "profile.level", label: "Cấp độ và XP", selector: '[data-block="profile.level"]', group: "Thành tích" },
    { id: "profile.streak", label: "Chuỗi ngày và 7 ngày gần nhất", selector: '[data-block="profile.streak"]', group: "Thành tích" },
    { id: "profile.stats", label: "Số liệu tổng hợp", selector: '[data-block="profile.stats"]', group: "Thành tích" },
    { id: "profile.quests", label: "Nhiệm vụ hôm nay", selector: '[data-block="profile.quests"]', group: "Thành tích" },
    { id: "profile.weekly", label: "Tuần này so với tuần trước", selector: '[data-block="profile.weekly"]', group: "Thành tích" },
    { id: "profile.badges", label: "Huy hiệu", selector: '[data-block="profile.badges"]', group: "Thành tích" },
    { id: "profile.xpguide", label: "Cách nhận XP", selector: '[data-block="profile.xpguide"]', group: "Thành tích" },
    { id: "profile.activity", label: "Hoạt động gần đây", selector: '[data-block="profile.activity"]', group: "Thành tích" },
    // Điều khiển dữ liệu/riêng tư: không cho ẩn (vỏ #p7-profile-slot chứa Cá nhân hóa, Sao lưu & khôi phục, Dữ liệu trên thiết bị).
    { id: "profile.privacy", label: "Cá nhân hóa, Sao lưu & khôi phục, Dữ liệu trên thiết bị", selector: "#p7-profile-slot", group: "Luôn hiển thị", locked: true },
  ], { title: "Thành tích" });

  boot();
})();

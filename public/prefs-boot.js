/* LabLuyen — prefs-boot.js (D1): mô hình dữ liệu "Giao diện & Cá nhân hóa" + áp thuộc tính lên <html> TRƯỚC khi vẽ.
 * Nạp ĐỒNG BỘ trong <head> (sau script chống nháy sáng/tối). Dùng chung cho SPA (public/index.html) và landing Next.js (app/layout.tsx).
 *
 * ===== HỢP ĐỒNG DỮ LIỆU (không đổi tên; landing lượt D2 đọc/ghi đúng dạng này) =====
 * localStorage["labluyen_prefs"] (theo THIẾT BỊ, không có uid, không đồng bộ Firestore; sync.js bỏ qua; wipeLocalData() xóa theo tiền tố labluyen_)
 *   { v:1,
 *     accent:   "indigo"|"teal"|"purple"|"amber"|"rose",   // mặc định "indigo"  (= giao diện hiện tại)
 *     fontSize: "sm"|"md"|"lg",                            // mặc định "md"
 *     radius:   "sharp"|"md"|"round",                      // mặc định "md"
 *     density:  "cozy"|"compact",                          // mặc định "cozy"
 *     motion:   "auto"|"reduce",                           // mặc định "auto"
 *     sound:    boolean, confetti: boolean,                // mặc định true, true (= hành vi cũ của fx.js)
 *     nav:      { xp:boolean, search:boolean, tabbar:boolean },   // mặc định true cả ba
 *     hide:     { "<trang>": ["<idKhối>", ...] },          // mặc định {}   (landing dùng trang "landing")
 *     footer:   "full"|"compact"|"hidden",                 // mặc định "full"
 *     footerHide: ["learn"|"tools"|"info", ...] }          // mặc định []
 * Khi MỌI giá trị là mặc định thì khóa bị xóa (người dùng chưa chỉnh gì → không có gì được lưu).
 *
 * ===== THUỘC TÍNH TRÊN <html> (mặc định = KHÔNG đặt) =====
 *   data-accent, data-fs, data-radius, data-density, data-motion="reduce", data-hide-xp, data-hide-search, data-hide-tabbar,
 *   data-foot-mode ("compact"|"hidden"), data-foot-hide ("learn tools info"), data-hide-landing ("landing.arena landing.faq")
 *
 * API: window.LabPrefs = { KEY, DEFAULTS, ACCENTS, get, opt, set, reset, subscribe, isDefault, canSave, reducedMotion,
 *                          metaColor, syncMeta, accentColors, onStorageOnly }  (openPanel/togglePanel/closePanel do personalize.js bổ sung)
 * Mọi đọc/ghi bọc try/catch; tự sửa dữ liệu hỏng / khóa lạ / giá trị ngoài danh sách; chạy được khi localStorage bị chặn. */
(function () {
  "use strict";
  if (window.LabPrefs) return;

  var KEY = "labluyen_prefs";
  var LEGACY = "labluyen_layout"; // B+C cũ: được di trú một lần vào labluyen_prefs rồi xóa (một nguồn sự thật)
  var root = document.documentElement;

  var ACCENTS = ["indigo", "teal", "purple", "amber", "rose"];
  var FONTS = ["sm", "md", "lg"];
  var RADII = ["sharp", "md", "round"];
  var DENS = ["cozy", "compact"];
  var MOTIONS = ["auto", "reduce"];
  var FOOT_MODES = ["full", "compact", "hidden"];
  var FOOT_GROUPS = ["learn", "tools", "info"];
  var NAV_KEYS = ["xp", "search", "tabbar"];
  var PAGE_RE = /^[a-z0-9][a-z0-9-]{0,29}$/;
  var ID_RE = /^[A-Za-z0-9][\w.:-]{0,59}$/;
  var MAX_PAGES = 40, MAX_IDS = 60;
  // Màu thương hiệu (nút chính) và màu thứ hai (đầu kia của gradient) — bảng hex đầy đủ nằm trong personalize.css / personalize.js.
  var BRAND = { indigo: "#4f46e5", teal: "#0f766e", purple: "#9333ea", amber: "#b45309", rose: "#e11d48" };
  var BRAND2 = { indigo: "#7c3aed", teal: "#0e7490", purple: "#c026d3", amber: "#c2410c", rose: "#db2777" };
  var META_DARK = "#0B1020";

  var isObj = function (v) { return v && typeof v === "object" && !Array.isArray(v); };
  var oneOf = function (v, list, d) { return list.indexOf(v) >= 0 ? v : d; };
  var bool = function (v, d) { return typeof v === "boolean" ? v : d; };

  function sanitizeHide(raw) {
    var out = {};
    if (!isObj(raw)) return out;
    var pages = 0;
    Object.keys(raw).forEach(function (page) {
      if (pages >= MAX_PAGES || !PAGE_RE.test(page) || !Array.isArray(raw[page])) return;
      var ids = [];
      raw[page].forEach(function (id) {
        if (ids.length < MAX_IDS && typeof id === "string" && ID_RE.test(id) && ids.indexOf(id) < 0) ids.push(id);
      });
      if (ids.length) { out[page] = ids; pages++; }
    });
    return out;
  }

  function sanitize(raw) {
    var o = isObj(raw) ? raw : {};
    var nav = isObj(o.nav) ? o.nav : {};
    return {
      v: 1,
      accent: oneOf(o.accent, ACCENTS, "indigo"),
      fontSize: oneOf(o.fontSize, FONTS, "md"),
      radius: oneOf(o.radius, RADII, "md"),
      density: oneOf(o.density, DENS, "cozy"),
      motion: oneOf(o.motion, MOTIONS, "auto"),
      sound: bool(o.sound, true),
      confetti: bool(o.confetti, true),
      nav: { xp: bool(nav.xp, true), search: bool(nav.search, true), tabbar: bool(nav.tabbar, true) },
      hide: sanitizeHide(o.hide),
      footer: oneOf(o.footer, FOOT_MODES, "full"),
      footerHide: FOOT_GROUPS.filter(function (g) { return Array.isArray(o.footerHide) && o.footerHide.indexOf(g) >= 0; })
    };
  }

  var DEFAULTS = sanitize({});
  // Thứ tự khóa cố định → so sánh chuỗi để biết "đã là mặc định" và để tự sửa bản lưu lệch chuẩn.
  function serialize(s) {
    var hide = {};
    Object.keys(s.hide).sort().forEach(function (p) { hide[p] = s.hide[p].slice(); });
    return JSON.stringify({
      v: 1, accent: s.accent, fontSize: s.fontSize, radius: s.radius, density: s.density, motion: s.motion,
      sound: s.sound, confetti: s.confetti, nav: { xp: s.nav.xp, search: s.nav.search, tabbar: s.nav.tabbar },
      hide: hide, footer: s.footer, footerHide: s.footerHide.slice()
    });
  }
  var DEFAULT_TEXT = serialize(DEFAULTS);
  var isDefaultState = function (s) { return serialize(s) === DEFAULT_TEXT; };
  var clone = function (s) { return sanitize(JSON.parse(serialize(s))); };

  /* ---------- Đọc / ghi an toàn ---------- */
  function readLegacy() {
    try {
      var t = localStorage.getItem(LEGACY);
      if (t == null) return null;
      var p = null;
      try { p = JSON.parse(t); } catch (e) { p = null; }
      return sanitize({ hide: isObj(p) ? p.hide : null, footer: isObj(p) ? p.footer : null, footerHide: isObj(p) ? p.footerHide : null });
    } catch (e) { return null; }
  }

  var saveOk = true;
  var state = DEFAULTS;

  function load() {
    var text = null;
    try { text = localStorage.getItem(KEY); } catch (e) { return clone(DEFAULTS); } // bộ nhớ bị chặn
    var parsed = null;
    if (text != null) { try { parsed = JSON.parse(text); } catch (e) { parsed = null; } }
    var s = sanitize(parsed);
    var dirty = false;
    // Di trú một lần: bản "Tùy chỉnh trang này" cũ (labluyen_layout) → hide/footer/footerHide.
    var legacy = readLegacy();
    if (legacy) {
      if (!Object.keys(s.hide).length) s.hide = legacy.hide;
      if (s.footer === "full") s.footer = legacy.footer;
      if (!s.footerHide.length) s.footerHide = legacy.footerHide;
      try { localStorage.removeItem(LEGACY); } catch (e) { /* bỏ qua */ }
      dirty = true;
    }
    // Tự sửa: bản lưu khác bản chuẩn (hỏng, khóa lạ, giá trị ngoài danh sách) → ghi lại bản sạch hoặc xóa nếu là mặc định.
    var canon = isDefaultState(s) ? null : serialize(s);
    if (dirty || canon !== text) {
      try { if (canon == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, canon); } catch (e) { /* bỏ qua */ }
    }
    return s;
  }

  function persist() {
    try {
      if (isDefaultState(state)) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, serialize(state));
      saveOk = true;
    } catch (e) { saveOk = false; }
    return saveOk;
  }

  /* ---------- Áp lên <html> ---------- */
  function attr(name, on, value) {
    if (on) { if (root.getAttribute(name) !== value) root.setAttribute(name, value); }
    else if (root.hasAttribute(name)) root.removeAttribute(name);
  }
  function syncMeta() {
    try {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) return;
      meta.setAttribute("content", root.classList.contains("dark") ? META_DARK : BRAND[state.accent]);
    } catch (e) { /* bỏ qua */ }
  }
  function apply() {
    var s = state;
    attr("data-accent", s.accent !== "indigo", s.accent);
    attr("data-fs", s.fontSize !== "md", s.fontSize);
    attr("data-radius", s.radius !== "md", s.radius);
    attr("data-density", s.density !== "cozy", s.density);
    attr("data-motion", s.motion === "reduce", "reduce");
    attr("data-hide-xp", !s.nav.xp, "");
    attr("data-hide-search", !s.nav.search, "");
    attr("data-hide-tabbar", !s.nav.tabbar, "");
    attr("data-foot-mode", s.footer !== "full", s.footer);
    attr("data-foot-hide", s.footerHide.length > 0, s.footerHide.join(" "));
    var land = s.hide.landing || [];
    attr("data-hide-landing", land.length > 0, land.join(" "));
    syncMeta();
  }

  /* ---------- Sự kiện ---------- */
  var listeners = [];
  function emit(source) {
    var snap = get();
    listeners.slice().forEach(function (fn) { try { fn(snap, source || "set"); } catch (e) { /* bỏ qua */ } });
  }
  function subscribe(fn) {
    listeners.push(fn);
    return function () { listeners = listeners.filter(function (f) { return f !== fn; }); };
  }

  function get() { return clone(state); }
  // Đọc nhanh một khóa (không sao chép) — dùng ở chỗ nóng như fx.js.
  function opt(k) { return state[k]; }

  /** set({accent:"teal"}) · set({nav:{xp:false}}) · set({hide:{home:["home.hero"]}}). Giá trị sai bị bỏ/ép về mặc định. */
  function set(patch) {
    if (!isObj(patch)) return saveOk;
    var next = clone(state);
    Object.keys(patch).forEach(function (k) {
      if (k === "nav" && isObj(patch.nav)) NAV_KEYS.forEach(function (n) { if (n in patch.nav) next.nav[n] = patch.nav[n]; });
      else if (k !== "v") next[k] = patch[k];
    });
    next = sanitize(next);
    if (serialize(next) === serialize(state)) return saveOk;
    state = next;
    persist();
    apply();
    emit("set");
    return saveOk;
  }
  function reset() {
    state = clone(DEFAULTS);
    persist();
    apply();
    emit("reset");
    return saveOk;
  }

  var mq = null;
  try { mq = window.matchMedia("(prefers-reduced-motion: reduce)"); } catch (e) { mq = null; }
  // = tùy chọn của người dùng HOẶC prefers-reduced-motion của hệ thống
  function reducedMotion() { return state.motion === "reduce" || !!(mq && mq.matches); }

  state = load();
  apply();

  // Các tab cùng thiết bị (và landing ↔ SPA) cập nhật theo nhau. key === null: localStorage.clear() (vd. xóa dữ liệu thiết bị).
  window.addEventListener("storage", function (e) {
    if (e.key !== null && e.key !== KEY) return;
    state = load();
    apply();
    emit("storage");
  });

  window.LabPrefs = {
    KEY: KEY, DEFAULTS: clone(DEFAULTS), ACCENTS: ACCENTS.slice(),
    get: get, opt: opt, set: set, reset: reset, subscribe: subscribe,
    isDefault: function () { return isDefaultState(state); },
    canSave: function () { return saveOk; },
    reducedMotion: reducedMotion,
    metaColor: function (dark) { return dark ? META_DARK : BRAND[state.accent]; },
    syncMeta: syncMeta,
    accentColors: function () { return { brand: BRAND[state.accent], brand2: BRAND2[state.accent] }; }
  };
})();

/* LabLuyen — shell.js (P3): header, tab dưới, XP chip, Ctrl+K, toast/modal, trạng thái trống. Nạp SAU theme.js.
 * Không sửa logic router: chỉ ĐỌC location.hash, localStorage (labluyen_game_*, labluyen_aiquiz_*) và window.LabGame. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  // D1: tùy chọn "Giảm chuyển động" của người dùng HOẶC prefers-reduced-motion của hệ thống (LabPrefs.reducedMotion)
  const reduced = () => (window.LabPrefs && window.LabPrefs.reducedMotion ? window.LabPrefs.reducedMotion() : reduceMq.matches);
  const uid = () => (typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest");
  const hashName = () => (location.hash || "#/").replace(/^#\/?/, "").split(/[/?]/)[0];
  const readJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };

  /* =====================================================================
   * 1. Header: thu nhỏ khi cuộn, gạch chân trượt, menu "Thêm", aria-current
   * ===================================================================== */
  const header = $("#site-header");
  const nav = header && $("nav", header);
  const ink = $("#nav-ink");

  function onScroll() { header && header.setAttribute("data-scrolled", String(window.scrollY > 8)); }
  window.addEventListener("scroll", onScroll, { passive: true });

  function moveInk() {
    if (!nav || !ink) return;
    const list = $("#main-nav");
    const visible = list && list.offsetParent !== null;
    const target = visible && ($("#main-nav > li > a.is-active") || ($("#more-toggle.is-active")));
    if (!target) { ink.style.opacity = "0"; return; }
    const nr = nav.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    ink.style.width = `${r.width - 8}px`;
    ink.style.transform = `translateX(${r.left - nr.left + 4}px)`;
    ink.style.opacity = "1";
  }

  function syncActive() {
    const name = hashName();
    // Router đặt navKey = "" cho #/profile nên tự bật is-active cho mục "Tôi/Thành tích".
    $$('[data-nav="profile"]').forEach((a) => a.classList.toggle("is-active", name === "profile"));
    $$("[data-nav]").forEach((a) => (a.classList.contains("is-active") ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    const toggle = $("#more-toggle");
    if (toggle) toggle.classList.toggle("is-active", !!$("#more-menu .is-active"));
    moveInk();
  }

  // Menu "Thêm"
  const moreToggle = $("#more-toggle");
  const moreMenu = $("#more-menu");
  const moreItems = () => $$("[role='menuitem']", moreMenu);
  function openMore(focusFirst) {
    if (!moreMenu) return;
    moreMenu.classList.remove("hidden");
    moreToggle.setAttribute("aria-expanded", "true");
    moreItems().forEach((a, i) => a.setAttribute("tabindex", i === 0 ? "0" : "-1"));
    if (focusFirst) (moreItems().find((a) => a.classList.contains("is-active")) || moreItems()[0]).focus();
  }
  function closeMore(refocus) {
    if (!moreMenu || moreMenu.classList.contains("hidden")) return;
    moreMenu.classList.add("hidden");
    moreToggle.setAttribute("aria-expanded", "false");
    if (refocus) moreToggle.focus();
  }
  if (moreToggle && moreMenu) {
    moreToggle.addEventListener("click", () => (moreMenu.classList.contains("hidden") ? openMore(false) : closeMore(false)));
    moreToggle.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); openMore(true); }
    });
    moreMenu.addEventListener("keydown", (e) => {
      const items = moreItems();
      const i = items.indexOf(document.activeElement);
      const go = (n) => { items.forEach((a) => a.setAttribute("tabindex", "-1")); items[n].setAttribute("tabindex", "0"); items[n].focus(); };
      if (e.key === "ArrowDown") { e.preventDefault(); go((i + 1) % items.length); }
      else if (e.key === "ArrowUp") { e.preventDefault(); go((i - 1 + items.length) % items.length); }
      else if (e.key === "Home") { e.preventDefault(); go(0); }
      else if (e.key === "End") { e.preventDefault(); go(items.length - 1); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMore(true); }
      else if (e.key === "Tab") closeMore(false);
    });
    document.addEventListener("click", (e) => { if (!moreMenu.classList.contains("hidden") && !e.target.closest(".more-wrap")) closeMore(false); });
    moreMenu.addEventListener("click", () => closeMore(false));
  }

  window.addEventListener("hashchange", () => { closeMore(false); syncActive(); renderChip(true); });
  window.addEventListener("resize", moveInk);
  if (nav && "ResizeObserver" in window) new ResizeObserver(moveInk).observe(nav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveInk);

  /* =====================================================================
   * 2. XP chip (chỉ ĐỌC dữ liệu; game.js ghi đè #game-chip mỗi lần renderChip → tự dựng lại)
   * ===================================================================== */
  const LEVEL_BASE = 60; // khớp LEVEL_BASE trong game.js (levelFloor = 60·(level−1)²)
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

  function chipData() {
    const st = readJson(`labluyen_game_${uid()}`, null);
    const xp = st && Number.isFinite(st.xp) ? Math.max(0, st.xp) : 0;
    const G = window.LabGame || {};
    const level = G.levelOf ? G.levelOf(xp) : Math.floor(Math.sqrt(xp / LEVEL_BASE)) + 1;
    const title = G.titleOf ? G.titleOf(level) : "";
    const floor = LEVEL_BASE * (level - 1) ** 2;
    const next = LEVEL_BASE * level ** 2;
    const pct = Math.max(0, Math.min(1, (xp - floor) / (next - floor)));
    const s = st && st.streak ? st.streak : {};
    const streak = s.lastDay === dayKey() || s.lastDay === yesterday() ? Number(s.current) || 0 : 0;
    return { xp, level, title, next, pct, streak };
  }

  function renderChip(force) {
    const host = $("#game-chip");
    if (!host) return;
    if (!force && host.querySelector("[data-xp-chip]")) return;
    const d = chipData();
    const C = 2 * Math.PI * 15;
    host.innerHTML = `<div class="xp-chip" data-xp-chip>
      <a href="#/profile" class="xp-link" aria-describedby="xp-pop" aria-label="Chuỗi ${d.streak} ngày, cấp ${d.level}. Mở trang thành tích">
        <span class="xp-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="bg" cx="18" cy="18" r="15"/><circle class="fg" cx="18" cy="18" r="15" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - d.pct)).toFixed(2)}"/></svg><b>${d.level}</b></span>
        <span class="xp-streak ${d.streak ? "on" : ""}"><i class="fa-solid fa-fire" aria-hidden="true"></i>${d.streak}</span>
      </a>
      <div id="xp-pop" class="xp-pop" role="tooltip">
        <p class="t">Cấp ${d.level}${d.title ? ` · ${esc(d.title)}` : ""}</p>
        <p class="s">Còn ${Math.max(0, d.next - d.xp).toLocaleString("vi-VN")} XP để lên cấp ${d.level + 1}</p>
        <div class="bar" aria-hidden="true"><i style="width:${Math.round(d.pct * 100)}%"></i></div>
        <div class="row"><span>${d.xp.toLocaleString("vi-VN")} XP</span><span>🔥 ${d.streak} ngày</span></div>
      </div></div>`;
  }
  const chipHost = $("#game-chip");
  if (chipHost) new MutationObserver(() => renderChip(false)).observe(chipHost, { childList: true });

  /* =====================================================================
   * 3. Tab dưới: ẩn khi bàn phím ảo mở
   * ===================================================================== */
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const check = () => document.documentElement.classList.toggle("kb-open", window.innerHeight - vv.height > 140);
    vv.addEventListener("resize", check);
    check();
  }

  /* =====================================================================
   * 4. Footer: nút đổi giao diện
   * ===================================================================== */
  const footTheme = $("#footer-theme");
  function syncFootTheme() {
    if (!footTheme || !window.LabTheme) return;
    const m = window.LabTheme.get();
    footTheme.querySelector("span").textContent = m === "light" ? "Giao diện: Sáng" : m === "dark" ? "Giao diện: Tối" : "Giao diện: Theo hệ thống";
    footTheme.querySelector("i").className = `fa-solid ${m === "light" ? "fa-sun" : m === "dark" ? "fa-moon" : "fa-circle-half-stroke"}`;
  }
  if (footTheme) {
    footTheme.addEventListener("click", () => window.LabTheme && window.LabTheme.cycle());
    if (window.LabTheme) window.LabTheme.onChange(syncFootTheme);
    syncFootTheme();
  }

  // Thanh đáy: điền năm hiện tại (HTML đã có năm dự phòng) và nút "Lên đầu trang".
  const footYear = $("#foot-year");
  if (footYear) footYear.textContent = String(new Date().getFullYear());
  const footTop = $("#foot-top");
  if (footTop) {
    footTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
      const main = $("#view");
      if (main) main.focus({ preventScroll: true }); // người dùng bàn phím không bị kẹt ở cuối trang
    });
  }

  /* =====================================================================
   * 5. Command palette Ctrl/⌘+K
   * ===================================================================== */
  const foldChar = (c) => { const b = c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return b === "đ" || b === "Đ" ? "d" : b.toLowerCase(); };
  const fold = (s) => Array.from(String(s ?? "")).map((ch) => { const f = foldChar(ch); return f.length === 1 ? f : ch.toLowerCase(); }).join("");

  const RECENT_KEY = "labluyen_cmdk_recent";
  const PAGES = [
    { id: "p:home", label: "Trang chủ", href: "#/", icon: "fa-house", extra: "home" },
    { id: "p:bank", label: "Ngân hàng câu hỏi", href: "#/bank", icon: "fa-book-open", extra: "luyen tap cau hoi" },
    { id: "p:exams", label: "Đề thi thử", href: "#/exams", icon: "fa-file-pen", extra: "de thi thu kiem tra" },
    { id: "p:ai", label: "Quiz AI", href: "#/ai-quiz", icon: "fa-wand-magic-sparkles", extra: "tao quiz tai lieu" },
    { id: "p:live", label: "Đấu trực tiếp", href: "#/live", icon: "fa-bolt", extra: "live phong dau" },
    { id: "p:stats", label: "Thống kê kiến thức", href: "#/stats", icon: "fa-chart-column", extra: "thong ke" },
    { id: "p:review", label: "Ôn tập ngắt quãng", href: "#/review", icon: "fa-rotate", extra: "on tap" },
    { id: "p:mistakes", label: "Sổ tay lỗi sai", href: "#/mistakes", icon: "fa-list-check", extra: "so tay loi sai cau sai on lai danh dau" },
    { id: "p:flashcards", label: "Thẻ ghi nhớ", href: "#/flashcards", icon: "fa-layer-group", extra: "flashcard the ghi nho on the" },
    { id: "p:plan", label: "Kế hoạch học", href: "#/plan", icon: "fa-calendar-check", extra: "ke hoach hoc lich on thi hom nay lam gi" },
    { id: "p:builder", label: "Trình tạo đề", href: "#/builder", icon: "fa-pen-to-square", extra: "tao de ma de in xuat de giao vien" },
    { id: "p:history", label: "Lịch sử làm bài", href: "#/history", icon: "fa-clock-rotate-left", extra: "lich su ket qua" },
    { id: "p:profile", label: "Thành tích", href: "#/profile", icon: "fa-trophy", extra: "xp huy hieu cap do streak" },
    { id: "p:about", label: "Giới thiệu", href: "#/about", icon: "fa-circle-info", extra: "about" },
    { id: "p:privacy", label: "Quyền riêng tư & dữ liệu", href: "#/privacy", icon: "fa-lock", extra: "privacy du lieu xoa du lieu rieng tu bao mat" },
  ];
  const ACTIONS = [
    { id: "a:host", label: "Tạo phòng đấu", sub: "Đấu trắc nghiệm trực tiếp", href: "#/live/host", icon: "fa-plus", extra: "tao phong dau live host" },
    { id: "a:review", label: "Bắt đầu ôn tập hôm nay", sub: "Các câu cần ôn lại", href: "#/review", icon: "fa-play", extra: "on tap hom nay" },
    { id: "a:mistakes", label: "Luyện lại câu sai", sub: "Mở sổ tay lỗi sai", href: "#/mistakes", icon: "fa-list-check", extra: "lam lai cau sai so tay" },
    { id: "a:cards", label: "Ôn thẻ ghi nhớ hôm nay", sub: "Thẻ đến hạn", href: "#/flashcards", icon: "fa-layer-group", extra: "flashcard on the" },
    { id: "a:plan", label: "Hôm nay làm gì?", sub: "Xem kế hoạch học", href: "#/plan", icon: "fa-calendar-check", extra: "ke hoach hom nay lam gi nhiem vu" },
    { id: "a:build", label: "Tạo đề mới", sub: "Trình tạo đề, nhiều mã đề", href: "#/builder", icon: "fa-pen-to-square", extra: "tao de moi ma de" },
    { id: "a:backup", label: "Sao lưu & khôi phục tiến độ", sub: "Trong trang Thành tích", href: "#/profile", icon: "fa-file-export", extra: "sao luu khoi phuc backup xuat nhap" },
    { id: "a:look", label: "Giao diện & cá nhân hóa", sub: "Màu nhấn, cỡ chữ, bo góc, hiệu ứng, chân trang…", action: () => window.LabPrefs && window.LabPrefs.openPanel && window.LabPrefs.openPanel(), icon: "fa-circle-half-stroke", extra: "giao dien ca nhan hoa tuy chinh mau nhan accent co chu font bo goc mat do am thanh phao hoa confetti theme cai dat settings" },
    { id: "a:theme", label: "Đổi giao diện", sub: "Sáng → Tối → Theo hệ thống", action: () => window.LabTheme && window.LabTheme.cycle(), icon: "fa-circle-half-stroke", extra: "theme dark mode sang toi" },
    { id: "a:layout", label: "Tùy chỉnh trang này", sub: "Ẩn/hiện khối trên trang hiện tại", action: () => window.LabLayout && window.LabLayout.open(), icon: "fa-pen-to-square", extra: "tuy chinh trang an hien khoi bo cuc chan trang footer customize layout" },
  ];
  // Một số chương trong chương trình có tên chung dùng khi học sinh gõ tìm.
  const ALIASES = [[/^Dao động/, "Dao động cơ"], [/^Sóng (cơ|dừng)|^Giao thoa sóng/, "Sóng cơ"], [/^Sóng điện từ/, "Điện từ"]];

  function buildIndex() {
    const items = [];
    const add = (it) => { it.hay = fold(`${it.label} ${it.sub || ""} ${it.extra || ""}`); it.lab = fold(it.label); items.push(it); };
    ACTIONS.forEach((a) => add({ ...a, type: "Hành động" }));
    PAGES.forEach((p) => add({ ...p, type: "Trang" }));
    const SUB = typeof SUBJECTS !== "undefined" ? SUBJECTS : {};
    Object.keys(SUB).forEach((k) => add({ id: `s:${k}`, type: "Môn", label: SUB[k].label, sub: "Ngân hàng câu hỏi", href: `#/bank/${k}`, icon: SUB[k].icon || "fa-book", extra: k }));
    if (typeof questionBank !== "undefined") {
      const map = new Map();
      for (const q of questionBank) {
        const key = `${q.subject}|${q.grade}|${q.topic}`;
        map.set(key, (map.get(key) || 0) + 1);
      }
      for (const [key, n] of map) {
        const [s, g, topic] = key.split("|");
        const alias = ALIASES.filter(([re]) => re.test(topic)).map(([, a]) => a).join(" ");
        add({ id: `t:${key}`, type: "Chuyên đề", label: topic, sub: `${(SUB[s] && SUB[s].label) || s} · Lớp ${g} · ${n} câu`, href: `#/practice/${s}/${g}/${encodeURIComponent(topic)}`, icon: (SUB[s] && SUB[s].icon) || "fa-layer-group", extra: alias });
      }
    }
    if (typeof mockExams !== "undefined") {
      for (const e of mockExams) {
        if (e.hidden) continue;
        add({ id: `e:${e.examId}`, type: "Đề thi", label: e.title, sub: `${e.defaultTimeMinutes || ""} phút · ${(e.questions || []).length} câu`, href: "#/exams", icon: "fa-file-lines", extra: "de thi" });
      }
    }
    const quizzes = readJson(`labluyen_aiquiz_${uid()}`, []);
    if (Array.isArray(quizzes)) quizzes.forEach((q) => q && q.id && add({ id: `q:${q.id}`, type: "Quiz AI", label: q.title || "Quiz AI", sub: `${(q.questions || []).length} câu · ${q.sourceLabel || "Quiz AI"}`, href: `#/ai-quiz/${q.id}`, icon: "fa-wand-magic-sparkles", extra: "quiz ai" }));
    return items;
  }

  function scoreItem(it, tokens, strict) {
    let total = 0;
    for (const t of tokens) {
      const i = it.hay.indexOf(t);
      if (i >= 0) {
        const wordStart = i === 0 || it.hay[i - 1] === " ";
        total += 100 - Math.min(i, 60) + (wordStart ? 40 : 0) + (it.lab.indexOf(t) >= 0 ? 30 : 0);
        continue;
      }
      if (strict) return -1;
      let p = 0, gaps = 0, last = -1;
      for (const ch of t) {
        const j = it.hay.indexOf(ch, p);
        if (j < 0) return -1;
        if (last >= 0) gaps += j - last - 1;
        last = j; p = j + 1;
      }
      total += Math.max(5, 40 - gaps);
    }
    return total + ({ "Hành động": 6, "Trang": 4, "Môn": 3, "Chuyên đề": 2 }[it.type] || 0);
  }

  function highlight(label, tokens) {
    const f = fold(label);
    const mark = new Array(label.length).fill(false);
    tokens.forEach((t) => { const i = f.indexOf(t); if (i >= 0 && f.length === label.length) for (let k = i; k < i + t.length; k++) mark[k] = true; });
    let out = "", open = false;
    Array.from(label).forEach((ch, i) => {
      if (mark[i] && !open) { out += '<mark class="cmdk-mark">'; open = true; }
      if (!mark[i] && open) { out += "</mark>"; open = false; }
      out += esc(ch);
    });
    return open ? out + "</mark>" : out;
  }

  let cmdk = null; // { root, prevFocus, items, shown, sel }
  function openPalette() {
    if (cmdk || document.body.dataset.view === "take") return;
    const host = $("#modal-root");
    if (!host) return;
    const items = buildIndex();
    const root = document.createElement("div");
    root.className = "cmdk-backdrop";
    root.innerHTML = `<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Tìm kiếm nhanh">
      <div class="cmdk-head"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input class="cmdk-input" type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Tìm trang, chuyên đề, đề thi… (gõ không dấu cũng được)" aria-label="Tìm kiếm" />
        <span class="cmdk-esc" aria-hidden="true">Esc</span></div>
      <ul id="cmdk-list" class="cmdk-list" role="listbox" aria-label="Kết quả"></ul>
      <div class="cmdk-foot" aria-hidden="true"><span><kbd>↑</kbd> <kbd>↓</kbd> di chuyển</span><span><kbd>Enter</kbd> mở</span><span><kbd>Esc</kbd> đóng</span></div></div>`;
    host.appendChild(root);
    document.body.classList.add("overflow-hidden");
    cmdk = { root, prevFocus: document.activeElement, items, shown: [], sel: 0 };
    const input = $(".cmdk-input", root);
    input.focus();
    paintPalette("");
    input.addEventListener("input", () => { cmdk.sel = 0; paintPalette(input.value); });
    root.addEventListener("mousedown", (e) => { if (e.target === root) closePalette(true); });
    $("#cmdk-list", root).addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) runItem(cmdk.shown[Number(li.dataset.i)]); });
    $("#cmdk-list", root).addEventListener("mousemove", (e) => { const li = e.target.closest("[data-i]"); if (li && Number(li.dataset.i) !== cmdk.sel) { cmdk.sel = Number(li.dataset.i); markSel(false); } });
  }

  function paintPalette(q) {
    const list = $("#cmdk-list", cmdk.root);
    const tokens = fold(q).split(/\s+/).filter(Boolean);
    let shown, groupFirst = false;
    if (!tokens.length) {
      const rec = readJson(RECENT_KEY, []);
      const recItems = rec.map((id) => cmdk.items.find((x) => x.id === id)).filter(Boolean).map((x) => ({ ...x, recent: true }));
      const rest = cmdk.items.filter((x) => x.type === "Hành động" || x.type === "Trang").filter((x) => !recItems.some((r) => r.id === x.id));
      shown = [...recItems, ...rest];
      groupFirst = true;
    } else {
      // Ưu tiên khớp chính xác (mọi từ đều là chuỗi con); chỉ khi không có kết quả nào mới dùng khớp mờ.
      const rank = (strict) => cmdk.items.map((it) => ({ it, s: scoreItem(it, tokens, strict) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s);
      let ranked = rank(true);
      if (!ranked.length) ranked = rank(false);
      shown = ranked.slice(0, 30).map((x) => x.it);
    }
    cmdk.shown = shown;
    cmdk.tokens = tokens;
    if (!shown.length) { list.innerHTML = `<li class="cmdk-empty" role="presentation">Không tìm thấy kết quả cho “${esc(q)}”.</li>`; $(".cmdk-input", cmdk.root).removeAttribute("aria-activedescendant"); return; }
    let html = "", lastGroup = "";
    shown.forEach((it, i) => {
      const g = groupFirst ? (it.recent ? "Gần đây" : it.type === "Hành động" ? "Hành động nhanh" : "Trang") : "";
      if (g && g !== lastGroup) { html += `<li class="cmdk-group" role="presentation">${g}</li>`; lastGroup = g; }
      html += `<li id="cmdk-opt-${i}" class="cmdk-item" role="option" aria-selected="false" data-i="${i}">
        <span class="cmdk-ico"><i class="fa-solid ${esc(it.icon || "fa-circle")}" aria-hidden="true"></i></span>
        <span class="cmdk-main"><span class="cmdk-label">${highlight(it.label, tokens)}</span>${it.sub ? `<span class="cmdk-sub">${esc(it.sub)}</span>` : ""}</span>
        <span class="cmdk-type">${esc(it.type)}</span></li>`;
    });
    list.innerHTML = html;
    markSel(true);
  }

  function markSel(scroll) {
    const opts = $$("[role='option']", cmdk.root);
    opts.forEach((o, i) => o.setAttribute("aria-selected", String(i === cmdk.sel)));
    const cur = opts[cmdk.sel];
    const input = $(".cmdk-input", cmdk.root);
    if (cur) { input.setAttribute("aria-activedescendant", cur.id); if (scroll) cur.scrollIntoView({ block: "nearest" }); }
  }

  function closePalette(restoreFocus) {
    if (!cmdk) return;
    const { root, prevFocus } = cmdk;
    cmdk = null;
    root.remove();
    // Chỉ gỡ khóa cuộn nếu không còn modal của app đang mở.
    if (!$("#modal-root .modal-backdrop")) document.body.classList.remove("overflow-hidden");
    if (restoreFocus && prevFocus && document.contains(prevFocus)) prevFocus.focus();
  }

  function runItem(it) {
    if (!it) return;
    const rec = [it.id, ...readJson(RECENT_KEY, []).filter((x) => x !== it.id)].slice(0, 5);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(rec)); } catch {}
    closePalette(false);
    if (it.action) { it.action(); return; }
    if (location.hash === it.href && window.LabApp && window.LabApp.route) window.LabApp.route();
    else location.hash = it.href;
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      cmdk ? closePalette(true) : openPalette();
      return;
    }
    if (!cmdk) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePalette(true); }
    else if (e.key === "ArrowDown") { e.preventDefault(); if (cmdk.shown.length) { cmdk.sel = (cmdk.sel + 1) % cmdk.shown.length; markSel(true); } }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (cmdk.shown.length) { cmdk.sel = (cmdk.sel - 1 + cmdk.shown.length) % cmdk.shown.length; markSel(true); } }
    else if (e.key === "Enter") { e.preventDefault(); runItem(cmdk.shown[cmdk.sel]); }
    else if (e.key === "Tab") e.preventDefault(); // focus trap: chỉ có ô nhập
  }, true);

  // router (closeModal) có thể xóa #modal-root → dọn trạng thái của palette
  window.addEventListener("hashchange", () => { if (cmdk) closePalette(false); });
  $("#cmdk-open") && $("#cmdk-open").addEventListener("click", () => openPalette());

  /* =====================================================================
   * 6. Toast (tối đa 3, vuốt để tắt) và focus trap cho modal của app
   * ===================================================================== */
  const toastRoot = $("#toast-root");
  if (toastRoot) {
    new MutationObserver(() => { const t = $$(".toast", toastRoot); while (t.length > 3) dismissToast(t.shift(), 0, true); }).observe(toastRoot, { childList: true });
    let drag = null;
    toastRoot.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".toast");
      if (!el) return;
      drag = { el, x: e.clientX, dx: 0, id: e.pointerId };
      el.classList.add("is-dragging");
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    toastRoot.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dx = e.clientX - drag.x;
      drag.el.style.transform = `translateX(${drag.dx}px)`;
      drag.el.style.opacity = String(Math.max(0.2, 1 - Math.abs(drag.dx) / 220));
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { el, dx } = drag;
      drag = null;
      el.classList.remove("is-dragging");
      if (Math.abs(dx) > 70) dismissToast(el, dx);
      else { el.style.transform = ""; el.style.opacity = ""; }
    };
    toastRoot.addEventListener("pointerup", end);
    toastRoot.addEventListener("pointercancel", end);
  }
  function dismissToast(el, dx, instant) {
    if (!el || !el.isConnected) return;
    if (instant || reduced()) { el.remove(); return; }
    el.style.setProperty("--dx", `${dx || 0}px`);
    el.style.transform = ""; el.style.opacity = "";
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), 200);
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || cmdk) return;
    const panel = $("#modal-root .modal-panel");
    if (!panel) return;
    const f = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', panel).filter((n) => n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!panel.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* =====================================================================
   * 7. Trạng thái trống (.empty-art) và skeleton — gắn sau mỗi lần router render
   * ===================================================================== */
  const ART = {
    history: '<svg viewBox="0 0 200 140" aria-hidden="true"><ellipse class="a" cx="100" cy="118" rx="70" ry="10"/><circle class="c bob" cx="100" cy="62" r="40"/><path class="b" d="M100 38v26l16 10"/><path class="b" d="M62 40a44 44 0 0 1 14-10M138 40l4-10 10 4"/><circle class="d" cx="100" cy="64" r="3"/></svg>',
    stats: '<svg viewBox="0 0 200 140" aria-hidden="true"><ellipse class="a" cx="100" cy="118" rx="72" ry="10"/><rect class="c" x="44" y="72" width="24" height="42" rx="5"/><rect class="c bob" x="88" y="44" width="24" height="70" rx="5"/><rect class="c" x="132" y="60" width="24" height="54" rx="5"/><path class="e" d="M40 40l32 18 36-26 44 22"/></svg>',
    quiz: '<svg viewBox="0 0 200 140" aria-hidden="true"><ellipse class="a" cx="100" cy="118" rx="70" ry="10"/><rect class="c" x="58" y="22" width="84" height="96" rx="10"/><path class="b" d="M74 50h52M74 68h52M74 86h30"/><path class="e bob" d="M150 22l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/></svg>',
    review: '<svg viewBox="0 0 200 140" aria-hidden="true"><ellipse class="a" cx="100" cy="118" rx="70" ry="10"/><rect class="c" x="52" y="40" width="80" height="60" rx="9" transform="rotate(-8 92 70)"/><rect class="c bob" x="68" y="34" width="80" height="60" rx="9"/><path class="b" d="M92 64l10 10 20-22"/></svg>',
    live: '<svg viewBox="0 0 200 140" aria-hidden="true"><ellipse class="a" cx="100" cy="118" rx="70" ry="10"/><rect class="c" x="40" y="34" width="52" height="84" rx="10"/><rect class="c bob" x="108" y="26" width="52" height="84" rx="10"/><path class="b" d="M56 56h20M124 48h20"/><path class="e" d="M100 20l-6 12h10l-6 12"/></svg>',
  };
  const EMPTY_MAP = [
    ["Chưa có lượt làm bài nào", "history"], ["Chưa có dữ liệu làm bài", "stats"], ["Chưa có dữ liệu lớp học", "stats"],
    ["Hôm nay bạn chưa có câu nào cần ôn", "review"], ["Chưa bật được tính năng này", "review"],
    ["Chưa có quiz nào", "quiz"], ["Chưa có câu trắc nghiệm nào phù hợp", "live"],
  ];

  function enhanceView() {
    const view = $("#view");
    if (!view) return;
    // Minh họa trống
    $$("h2, p", view).forEach((el) => {
      const text = el.textContent.trim();
      const hit = EMPTY_MAP.find(([t]) => text.startsWith(t));
      if (!hit) return;
      const box = el.closest(".card, .border-dashed") || el.parentElement;
      if (!box || box.querySelector(":scope > .empty-art")) return;
      const art = document.createElement("div");
      art.className = "empty-art";
      art.setAttribute("aria-hidden", "true");
      art.innerHTML = ART[hit[1]];
      box.classList.add("has-empty-art");
      box.insertBefore(art, box.firstChild);
    });
    // Skeleton: Ôn tập đang gọi /api/analytics/due-review
    $$(".card", view).forEach((c) => {
      if (c.querySelector(".fa-spinner") && /^Đang tải danh sách/.test(c.textContent.trim()) && !c.querySelector(".skeleton-block")) {
        c.insertAdjacentHTML("beforeend", '<div class="skeleton-block" aria-hidden="true"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>');
      }
    });
    // Skeleton: Quiz AI đang tạo (nút gửi đang quay)
    const gen = $('form button[type="submit"] .fa-spinner', view);
    const existing = $("#gen-skeleton", view);
    if (gen && !existing) {
      const form = gen.closest("form");
      form.insertAdjacentHTML("afterend", '<div id="gen-skeleton" class="card gen-skeleton" role="status" aria-live="polite"><p class="text-sm font-bold" style="color:var(--muted)">AI đang soạn câu hỏi…</p><div class="skeleton-block"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div></div>');
    } else if (!gen && existing) existing.remove();
  }
  let raf = 0;
  const view = $("#view");
  if (view) {
    new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; enhanceView(); }); }).observe(view, { childList: true, subtree: true });
  }

  /* ---------- Khởi động ---------- */
  onScroll();
  renderChip(true);
  syncActive();
  enhanceView();
})();
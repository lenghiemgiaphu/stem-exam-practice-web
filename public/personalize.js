/* LabLuyen — personalize.js (D1): bảng "Giao diện & Cá nhân hóa" ở header (+ chân trang, Ctrl+K).
 * Nạp SAU theme.js, shell.js, layout.js (index.html). Dữ liệu và hợp đồng nằm trong prefs-boot.js (window.LabPrefs); file này CHỈ là giao diện.
 *
 * Thứ tự nạp: prefs-boot.js (head, đồng bộ) → theme.js dựng nút #theme-toggle (chưa có bảng) → ... → personalize.js bổ sung
 * LabPrefs.openPanel / togglePanel / closePanel. Nút của theme.js chỉ gọi togglePanel LÚC BẤM nên không phụ thuộc thứ tự; nếu file này
 * không nạp được thì nút rơi về "bấm để đổi Sáng → Tối → Theo hệ thống".
 *
 * Màu nhấn, cỡ chữ, bo góc là token trong tokens.css, đổi theo thuộc tính data-* trên <html>; file này không đụng tới bảng kiểu. */
(() => {
  "use strict";
  const P = window.LabPrefs;
  if (!P || P.openPanel) return;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const ACCENT_LABELS = { indigo: "Chàm", teal: "Xanh ngọc", purple: "Tím", amber: "Hổ phách", rose: "Hồng" };
  const ACCENT_ORDER = ["indigo", "teal", "purple", "amber", "rose"];

  /* =====================================================================
   * 3. Bảng "Giao diện & Cá nhân hóa"
   * ===================================================================== */
  const PAGE_TITLES = {
    home: "Hôm nay", bank: "Luyện tập", practice: "Luyện tập", exams: "Đề thi", take: "Làm bài", result: "Kết quả", history: "Lịch sử",
    "ai-quiz": "Quiz AI", "check-ai": "Bắt lỗi AI", review: "Ôn tập", stats: "Thống kê", live: "Đấu trực tiếp", about: "Giới thiệu", privacy: "Quyền riêng tư & dữ liệu",
    profile: "Thành tích", mistakes: "Sổ tay lỗi sai", flashcards: "Thẻ ghi nhớ", plan: "Kế hoạch học", builder: "Trình tạo đề",
  };
  const PAGE_NOTES = { profile: "Các mục Cá nhân hóa, Sao lưu và Xóa dữ liệu luôn hiển thị." };
  const pageKey = () => (document.body && document.body.dataset.view) || "home";
  const osReduce = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)"); } catch { return { matches: false }; } })();

  const ICON_X = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const ICON_LOCK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const ICON_NEXT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  let root = null, panel = null, returnTo = null, panelPage = "home", unsubPrefs = null, unsubLayout = null, seq = 0;

  /* ---------- HTML ---------- */
  function seg(name, legend, options, cur, extra = "") {
    const opts = options.map(([v, label, pre]) =>
      `<label class="pz-opt"><input type="radio" name="${name}" value="${v}"${cur === v ? " checked" : ""} /><span>${pre || ""}${label}</span></label>`).join("");
    return `<fieldset class="pz-field"><legend class="pz-legend">${legend}</legend><div class="pz-segs" style="--n:${options.length}">${opts}</div>${extra}</fieldset>`;
  }
  function switchRow(label, hint, attrs, on, disabled) {
    const n = ++seq;
    return `<li class="pz-row"><label class="pz-label" for="pz-sw${n}"><span class="pz-text"><span class="pz-name" id="pz-n${n}">${esc(label)}</span>${hint ? `<span class="pz-hint" id="pz-d${n}">${esc(hint)}</span>` : ""}</span></label>` +
      `<input id="pz-sw${n}" class="pz-switch" type="checkbox" role="switch" ${attrs} aria-labelledby="pz-n${n}"${hint ? ` aria-describedby="pz-d${n}"` : ""} aria-checked="${on}"${on ? " checked" : ""}${disabled ? " disabled" : ""} /></li>`;
  }
  function pageRow(it) {
    const n = ++seq;
    const text = `<span class="pz-text"><span class="pz-name" id="pz-n${n}">${esc(it.label)}</span>${it.hint ? `<span class="pz-hint" id="pz-d${n}">${esc(it.hint)}</span>` : ""}</span>`;
    if (it.kind === "locked") return `<li class="pz-row">${text}<span class="pz-badge">${ICON_LOCK}Luôn hiển thị</span></li>`;
    const attr = it.kind === "control" ? `data-lay-control="${esc(it.id)}"` : `data-lay-block="${esc(it.id)}"`;
    return `<li class="pz-row"><label class="pz-label" for="pz-sw${n}">${text}</label><input id="pz-sw${n}" class="pz-switch" type="checkbox" role="switch" ${attr} aria-labelledby="pz-n${n}"${it.hint ? ` aria-describedby="pz-d${n}"` : ""} aria-checked="${it.on}"${it.on ? " checked" : ""} /></li>`;
  }
  function pageSectionInner(page) {
    const L = window.LabLayout;
    let items = [];
    try { items = L ? L.items(page) : []; } catch { items = []; }
    const note = PAGE_NOTES[page];
    if (note) items = items.filter((it) => it.kind !== "locked");
    let html;
    if (!items.length) html = `<p class="pz-empty">Trang này chưa có khối tùy chỉnh.</p>`;
    else {
      const order = [];
      items.forEach((it) => { if (!order.includes(it.group)) order.push(it.group); });
      html = order.map((g) => `${g ? `<p class="pz-gh">${esc(g)}</p>` : ""}<ul class="pz-list">${items.filter((it) => it.group === g).map(pageRow).join("")}</ul>`).join("");
    }
    if (note) html += `<p class="pz-note">${esc(note)}</p>`;
    return html;
  }

  function panelHtml() {
    const p = P.get();
    const mode = window.LabTheme ? window.LabTheme.get() : "system";
    panelPage = pageKey();
    const title = PAGE_TITLES[panelPage] || "Trang hiện tại";
    const sw = (a) => `<label class="pz-sw"><input type="radio" name="pz-accent" value="${a}"${p.accent === a ? " checked" : ""} /><span class="pz-dot" style="--c1:${P.ACCENTS[a].brand}">${ICON_CHECK}</span><span class="pz-sw-name">${ACCENT_LABELS[a]}</span></label>`;
    const fa = (id) => `<i class="fa-solid ${id}" aria-hidden="true"></i>`;
    const shape = (r) => `<i class="pz-sq" style="border-top-left-radius:${r}" aria-hidden="true"></i>`;
    const fgDisabled = p.footer === "hidden";
    const fg = [["learn", "Học & luyện tập"], ["tools", "Công cụ"], ["info", "Thông tin"]];
    return `<div class="pz-grab" aria-hidden="true"></div>
      <div class="pz-head"><div><h2 class="pz-title" id="pz-title">Giao diện &amp; Cá nhân hóa</h2><p class="pz-sub">Áp dụng ngay, chỉ lưu trên thiết bị này</p></div>
        <button type="button" class="pz-x" data-pz-close aria-label="Đóng">${ICON_X}</button></div>
      <div class="pz-body" id="pz-body">
        <p class="pz-warn" data-pz-warn role="status"${P.canSave() ? " hidden" : ""}>Không lưu được trên thiết bị này (bộ nhớ trình duyệt bị chặn). Thay đổi chỉ có tác dụng trong phiên hiện tại.</p>

        <section class="pz-sec" aria-labelledby="pz-h-look"><h3 class="pz-h" id="pz-h-look" tabindex="-1">Giao diện</h3>
          <div class="pz-preview" aria-hidden="true"><div class="pz-pv-row"><span class="btn btn-primary btn-sm">Nút chính</span><span class="pz-pv-chip">Chip</span><span class="pz-pv-link">Liên kết</span></div>
            <p class="pz-pv-text">Dao động điều hòa: x = A cos(ωt + φ)</p><div class="pz-pv-bar"><i></i></div></div>
          ${seg("pz-theme", "Chế độ màu", [["light", "Sáng", fa("fa-sun")], ["dark", "Tối", fa("fa-moon")], ["system", "Theo hệ thống", fa("fa-circle-half-stroke")]], mode)}
          <fieldset class="pz-field"><legend class="pz-legend">Màu nhấn</legend><div class="pz-swatches">${ACCENT_ORDER.map(sw).join("")}</div></fieldset>
          ${seg("pz-fontSize", "Cỡ chữ", [["sm", "Nhỏ", '<span class="pz-aa" style="font-size:.8rem">Aa</span>'], ["md", "Vừa", '<span class="pz-aa" style="font-size:.95rem">Aa</span>'], ["lg", "Lớn", '<span class="pz-aa" style="font-size:1.15rem">Aa</span>']], p.fontSize)}
          ${seg("pz-radius", "Độ bo góc", [["sharp", "Vuông", shape("0")], ["md", "Vừa", shape("5px")], ["round", "Tròn", shape("10px")]], p.radius)}
          ${seg("pz-density", "Mật độ", [["cozy", "Thoáng"], ["compact", "Gọn"]], p.density)}
          ${seg("pz-motion", "Giảm chuyển động", [["auto", "Theo hệ thống"], ["reduce", "Luôn giảm"]], p.motion, osReduce.matches ? '<p class="pz-note">Hệ thống của bạn đang yêu cầu giảm chuyển động nên hiệu ứng đã được giảm.</p>' : "")}
        </section>

        <section class="pz-sec" aria-labelledby="pz-h-fx"><h3 class="pz-h" id="pz-h-fx" tabindex="-1">Hiệu ứng</h3>
          <ul class="pz-list">${switchRow("Âm thanh", "Tiếng phản hồi khi trả lời và trong trận đấu", 'data-pz-sw="sound"', p.sound)}${switchRow("Pháo hoa", "Hiệu ứng chúc mừng khi hoàn thành", 'data-pz-sw="confetti"', p.confetti)}</ul></section>

        <section class="pz-sec" aria-labelledby="pz-h-nav"><h3 class="pz-h" id="pz-h-nav" tabindex="-1">Thanh điều hướng</h3>
          <ul class="pz-list">${switchRow("Chip XP và chuỗi ngày", "Ở góc phải header", 'data-pz-nav="xp"', p.nav.xp)}${switchRow("Nút Tìm kiếm", "Ctrl + K vẫn dùng được khi ẩn nút", 'data-pz-nav="search"', p.nav.search)}${switchRow("Thanh tab dưới", "Chỉ có trên điện thoại và máy tính bảng", 'data-pz-nav="tabbar"', p.nav.tabbar)}</ul></section>

        <section class="pz-sec" aria-labelledby="pz-h-page"><h3 class="pz-h" id="pz-h-page" tabindex="-1">Trang này: ${esc(title)}</h3>
          <div data-pz-page>${pageSectionInner(panelPage)}</div></section>

        <section class="pz-sec" aria-labelledby="pz-h-foot"><h3 class="pz-h" id="pz-h-foot" tabindex="-1">Chân trang</h3>
          ${seg("pz-footer", "Chế độ hiển thị", [["full", "Đầy đủ"], ["compact", "Gọn"], ["hidden", "Ẩn"]], p.footer, '<p class="pz-note">Gọn: logo và liên kết trên một vùng nhỏ. Ẩn: chỉ còn dòng bản quyền và nút Tùy chỉnh.</p>')}
          <ul class="pz-list" aria-label="Nhóm liên kết hiển thị ở chân trang">${fg.map(([g, l]) => switchRow(l, "", `data-pz-fg="${g}"`, !p.footerHide.includes(g), fgDisabled)).join("")}</ul></section>

        <section class="pz-sec" aria-labelledby="pz-h-prof"><h3 class="pz-h" id="pz-h-prof" tabindex="-1">Hồ sơ học tập</h3>
          <a class="pz-link" href="#/profile" data-pz-profile><span>Hồ sơ học tập (lớp, môn, mục tiêu, ngày thi)</span>${ICON_NEXT}</a></section>

        <section class="pz-sec" aria-labelledby="pz-h-reset"><h3 class="pz-h" id="pz-h-reset" tabindex="-1">Khôi phục mặc định</h3>
          <div class="pz-actions" data-pz-reset-row><button type="button" class="btn btn-secondary" data-pz-reset aria-expanded="false">Khôi phục mặc định</button></div>
          <div class="pz-confirm" data-pz-confirm hidden><p id="pz-confirm-text">Đưa toàn bộ giao diện, hiệu ứng, thanh điều hướng, khối ẩn và chân trang về mặc định?</p>
            <div class="pz-actions"><button type="button" class="btn btn-primary btn-sm" data-pz-reset-yes>Khôi phục</button><button type="button" class="btn btn-secondary btn-sm" data-pz-reset-no>Hủy</button></div></div>
          <p class="pz-note" data-pz-status role="status"></p></section>
      </div>`;
  }

  /* ---------- Đồng bộ trạng thái điều khiển ---------- */
  function setChecked(el, on) { if (el.checked !== on) el.checked = on; el.setAttribute("aria-checked", String(on)); }
  function syncControls() {
    if (!root) return;
    const p = P.get();
    const mode = window.LabTheme ? window.LabTheme.get() : "system";
    const radio = (name, val) => panel.querySelectorAll(`input[name="${name}"]`).forEach((el) => { el.checked = el.value === val; });
    radio("pz-theme", mode); radio("pz-accent", p.accent); radio("pz-fontSize", p.fontSize); radio("pz-radius", p.radius);
    radio("pz-density", p.density); radio("pz-motion", p.motion); radio("pz-footer", p.footer);
    panel.querySelectorAll("[data-pz-sw]").forEach((el) => setChecked(el, !!p[el.dataset.pzSw]));
    panel.querySelectorAll("[data-pz-nav]").forEach((el) => setChecked(el, !!p.nav[el.dataset.pzNav]));
    panel.querySelectorAll("[data-pz-fg]").forEach((el) => { setChecked(el, !p.footerHide.includes(el.dataset.pzFg)); el.disabled = p.footer === "hidden"; });
    const L = window.LabLayout;
    if (L) {
      let map = null;
      panel.querySelectorAll("[data-lay-block],[data-lay-control]").forEach((el) => {
        map = map || new Map(L.items(panelPage).map((it) => [`${it.kind}:${it.id}`, it.on]));
        const k = el.dataset.layBlock ? `block:${el.dataset.layBlock}` : `control:${el.dataset.layControl}`;
        if (map.has(k)) setChecked(el, !!map.get(k));
      });
    }
    const warn = panel.querySelector("[data-pz-warn]");
    if (warn) warn.hidden = P.canSave();
  }

  /* ---------- Vị trí: popover dưới nút (máy tính) hoặc bottom sheet (điện thoại) ---------- */
  function place() {
    if (!root) return;
    const btn = document.getElementById("theme-toggle");
    const r = btn ? btn.getBoundingClientRect() : null;
    const visible = !!(r && r.width > 0 && btn.offsetParent !== null);
    const sheet = window.innerWidth < 640 || !visible;
    root.classList.toggle("is-sheet", sheet);
    const st = panel.style;
    if (sheet) { st.left = st.top = st.width = st.maxHeight = ""; return; }
    const w = Math.min(384, window.innerWidth - 16);
    const top = Math.round(r.bottom + 8);
    st.width = `${w}px`;
    st.left = `${Math.round(Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)))}px`;
    st.top = `${top}px`;
    st.maxHeight = `${Math.max(260, window.innerHeight - top - 12)}px`;
  }
  let raf = 0;
  const placeSoon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };

  function setExpanded(on) {
    const btn = document.getElementById("theme-toggle");
    if (btn) { btn.setAttribute("aria-expanded", String(on)); btn.setAttribute("aria-controls", "pz-panel"); }
  }

  /* ---------- Bàn phím / sự kiện ---------- */
  function focusables() {
    const all = Array.from(panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((n) => n.offsetParent !== null);
    // Trong một nhóm radio chỉ ô đang chọn (hoặc ô đầu) nhận Tab
    const seen = new Set();
    return all.filter((n) => {
      if (n.type !== "radio") return true;
      if (seen.has(n.name)) return false;
      const group = all.filter((x) => x.type === "radio" && x.name === n.name);
      const stop = group.find((x) => x.checked) || group[0];
      seen.add(n.name);
      return n === stop;
    });
  }
  function onKey(e) {
    if (!root) return;
    if (e.key === "Escape") {
      if ($(".cmdk-backdrop")) return; // palette Ctrl+K đang mở tự xử lý Esc
      e.preventDefault(); e.stopPropagation(); closePanel(true);
    } else if (e.key === "Tab") {
      const f = focusables();
      if (!f.length) { e.preventDefault(); panel.focus(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (!panel.contains(a) || (a === panel && !e.shiftKey)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (a === first || a === panel)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
      closePanel(false); // palette (z thấp hơn) sẽ mở ngay sau đó
    }
  }

  const FIELD = { "pz-accent": "accent", "pz-fontSize": "fontSize", "pz-radius": "radius", "pz-density": "density", "pz-motion": "motion", "pz-footer": "footer" };
  function onChange(e) {
    const t = e.target;
    if (!t || !t.matches) return;
    const L = window.LabLayout;
    if (t.name === "pz-theme") { if (window.LabTheme) window.LabTheme.set(t.value); }
    else if (FIELD[t.name]) P.set({ [FIELD[t.name]]: t.value });
    else if (t.dataset.pzSw) P.set({ [t.dataset.pzSw]: t.checked });
    else if (t.dataset.pzNav) P.set({ nav: { [t.dataset.pzNav]: t.checked } });
    else if (t.dataset.pzFg) { if (L) L.setFooterGroup(t.dataset.pzFg, t.checked); }
    else if (t.dataset.layBlock) { if (!L || !L.setHidden(panelPage, t.dataset.layBlock, !t.checked)) t.checked = !t.checked; }
    else if (t.dataset.layControl) { if (L) L.setControl(panelPage, t.dataset.layControl, t.checked); }
    else return;
    syncControls();
    placeSoon(); // cỡ chữ / mật độ đổi → kích thước nút ở header đổi
  }
  function onClick(e) {
    const t = e.target.closest ? e.target.closest("[data-pz-close],[data-pz-reset],[data-pz-reset-yes],[data-pz-reset-no],[data-pz-profile]") : null;
    if (!t) return;
    const confirmBox = panel.querySelector("[data-pz-confirm]");
    const resetBtn = panel.querySelector("[data-pz-reset]");
    if (t.hasAttribute("data-pz-close")) closePanel(true);
    else if (t.hasAttribute("data-pz-profile")) closePanel(false); // liên kết #/profile tự điều hướng
    else if (t.hasAttribute("data-pz-reset")) {
      confirmBox.hidden = false; resetBtn.setAttribute("aria-expanded", "true");
      panel.querySelector("[data-pz-reset-no]").focus();
    } else if (t.hasAttribute("data-pz-reset-no")) {
      confirmBox.hidden = true; resetBtn.setAttribute("aria-expanded", "false"); resetBtn.focus();
    } else if (t.hasAttribute("data-pz-reset-yes")) doReset();
  }
  function doReset() {
    P.reset();
    if (window.LabLayout) window.LabLayout.resetControls();
    if (window.LabTheme) window.LabTheme.set("system");
    const box = panel.querySelector("[data-pz-page]");
    if (box) box.innerHTML = pageSectionInner(panelPage);
    panel.querySelector("[data-pz-confirm]").hidden = true;
    const resetBtn = panel.querySelector("[data-pz-reset]");
    resetBtn.setAttribute("aria-expanded", "false");
    syncControls();
    placeSoon();
    const st = panel.querySelector("[data-pz-status]");
    if (st) st.textContent = "Đã khôi phục mặc định.";
    resetBtn.focus();
  }

  /* ---------- Mở / đóng ---------- */
  function jump(section) {
    const id = { page: "pz-h-page", look: "pz-h-look", foot: "pz-h-foot" }[section];
    const h = id && panel.querySelector(`#${id}`);
    const body = panel.querySelector("#pz-body");
    if (!h || !body) return false;
    body.scrollTop = Math.max(0, h.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 8);
    h.focus({ preventScroll: true });
    return true;
  }
  function openPanel(opener, opts) {
    opts = opts || {};
    if (root) { if (opts.section) jump(opts.section); return; }
    returnTo = opener && opener.nodeType === 1 ? opener : document.activeElement;
    root = document.createElement("div");
    root.className = "pz-root";
    root.innerHTML = `<div class="pz-backdrop" data-pz-close></div><div class="pz-panel" id="pz-panel" role="dialog" aria-modal="true" aria-label="Giao diện và cá nhân hóa" tabindex="-1">${panelHtml()}</div>`;
    document.body.appendChild(root);
    panel = $("#pz-panel", root);
    place();
    setExpanded(true);
    root.addEventListener("click", onClick);
    panel.addEventListener("change", onChange);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", placeSoon);
    window.addEventListener("scroll", placeSoon, { passive: true });
    window.addEventListener("hashchange", onHash);
    unsubPrefs = P.subscribe(() => { syncControls(); placeSoon(); });
    unsubLayout = window.LabLayout ? window.LabLayout.onChange(syncControls) : null;
    if (!(opts.section && jump(opts.section))) panel.focus({ preventScroll: true });
  }
  function onHash() { closePanel(false); }
  function closePanel(restore) {
    if (!root) return;
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", placeSoon);
    window.removeEventListener("scroll", placeSoon);
    window.removeEventListener("hashchange", onHash);
    if (unsubPrefs) unsubPrefs();
    if (unsubLayout) unsubLayout();
    unsubPrefs = unsubLayout = null;
    root.remove();
    root = panel = null;
    setExpanded(false);
    const back = returnTo;
    returnTo = null;
    if (restore === false) return;
    const ok = (n) => n && n.isConnected && n.offsetParent !== null && typeof n.focus === "function";
    const target = ok(back) ? back : ok($("#menu-toggle")) ? $("#menu-toggle") : $("#view");
    if (target) { try { target.focus({ preventScroll: true }); } catch { /* bỏ qua */ } }
  }
  const togglePanel = (opener, opts) => (root ? closePanel(true) : openPanel(opener, opts));

  P.openPanel = openPanel;
  P.togglePanel = togglePanel;
  P.closePanel = closePanel;
  P.isPanelOpen = () => !!root;

  // Đổi chế độ màu từ nơi khác (footer, Ctrl+K, tab khác) → cập nhật nhóm "Chế độ màu" của bảng đang mở
  if (window.LabTheme) window.LabTheme.onChange(() => { if (root) syncControls(); });

  /* =====================================================================
   * 4. Lối vào phụ: menu thu gọn ở điện thoại (nút sáng/tối bị ẩn dưới 480px)
   * ===================================================================== */
  const mobileList = $("#mobile-menu ul");
  if (mobileList && !$("[data-pz-open]", mobileList)) {
    const li = document.createElement("li");
    li.innerHTML = '<button type="button" class="nav-link block w-full text-left" data-pz-open aria-haspopup="dialog"><i class="fa-solid fa-circle-half-stroke mr-2" aria-hidden="true"></i>Giao diện &amp; cá nhân hóa</button>';
    mobileList.appendChild(li);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-pz-open]");
    if (!b) return;
    e.preventDefault();
    const burger = $("#menu-toggle");
    let opener = b;
    // Đóng menu thu gọn trước (nút vừa bấm sẽ ẩn đi) rồi trả focus về nút ☰
    if (burger && burger.getAttribute("aria-expanded") === "true") { burger.click(); opener = burger; }
    openPanel(opener);
  });
})();

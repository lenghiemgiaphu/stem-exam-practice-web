/* backup.js — P7·M1.5: sao lưu & khôi phục tiến độ (mục trong trang Thành tích).
 * Xuất: gom khóa labluyen_<tên>_<uid> của người dùng hiện tại (+ theme/focus/fontscale) → labluyen-backup-YYYYMMDD.json.
 * Nhập: kiểm tra kích thước/schema/checksum, chặn __proto__/constructor/prototype, xem trước, Gộp hoặc Thay thế, có Hoàn tác.
 * Tệp KHÔNG mã hóa. Không xuất token, khóa phòng Live, mã ẩn danh hay phiên làm bài. */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P) return;
  const { App, esc, ICON, isObj } = P;

  const MAX_BYTES = 5 * 1024 * 1024;
  const MAX_VALUE = 3 * 1024 * 1024;
  const UID_NAMES = ["history", "game", "aiquiz", "class", "profile", "mistakes", "marks", "cards", "custom_exams", "tools", "plan"];
  const PLAIN_KEYS = ["labluyen_theme", "labluyen_focus", "labluyen_fontscale"];
  const KEY_RE = new RegExp(`^labluyen_(${UID_NAMES.join("|")})_([A-Za-z0-9_-]{1,128})$`);
  const BAD = new Set(["__proto__", "constructor", "prototype"]);

  /* ---------- Tiện ích ---------- */
  const ymd = () => P.dayKey().replace(/-/g, "");
  async function checksum(text) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return "sha256:" + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      }
    } catch { /* dùng bản dự phòng */ }
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "fnv:" + (h >>> 0).toString(16);
  }
  // Quét sâu: không cho phép khóa nguy hiểm, giới hạn độ sâu và số nút.
  function clean(value) {
    let nodes = 0;
    const walk = (v, depth) => {
      if (depth > 14 || ++nodes > 400000) return false;
      if (Array.isArray(v)) return v.every((x) => walk(x, depth + 1));
      if (isObj(v)) return Object.keys(v).every((k) => !BAD.has(k) && walk(v[k], depth + 1));
      return true;
    };
    return walk(value, 0);
  }
  const parseJson = (raw) => { try { return JSON.parse(raw); } catch { return undefined; } };
  const arr = (x) => (Array.isArray(x) ? x : []);
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

  /* ---------- Xuất ---------- */
  function currentKeys() {
    const uid = P.uid();
    return [...UID_NAMES.map((n) => `labluyen_${n}_${uid}`), ...PLAIN_KEYS];
  }
  async function build() {
    const data = {};
    currentKeys().forEach((k) => {
      let v = null;
      try { v = localStorage.getItem(k); } catch { v = null; }
      if (v != null && v.length <= MAX_VALUE) data[k] = v;
    });
    const body = { app: "labluyen", v: 1, exportedAt: new Date().toISOString(), sourceUid: P.uid(), data };
    return JSON.stringify({ ...body, checksum: await checksum(JSON.stringify(body.data)) }, null, 1);
  }

  /* ---------- Kiểm tra tệp nhập ---------- */
  // Trả về { ok, error?, sourceUid, items:{name→value}, plain:{key→string}, summary }
  async function validate(text) {
    if (typeof text !== "string" || text.length > MAX_BYTES) return { ok: false, error: "Tệp quá lớn (tối đa 5 MB)." };
    const j = parseJson(text);
    if (!isObj(j) || j.app !== "labluyen" || j.v !== 1 || !isObj(j.data) || typeof j.sourceUid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(j.sourceUid))
      return { ok: false, error: "Đây không phải tệp sao lưu LabLuyen hợp lệ." };
    if (!clean(j)) return { ok: false, error: "Tệp chứa dữ liệu không an toàn nên bị từ chối." };
    const keys = Object.keys(j.data);
    if (keys.length > 40) return { ok: false, error: "Tệp có quá nhiều mục." };
    if (typeof j.checksum !== "string" || j.checksum !== (await checksum(JSON.stringify(j.data))))
      return { ok: false, error: "Tệp đã bị sửa hoặc hỏng (checksum không khớp)." };

    const items = {};
    const plain = {};
    for (const k of keys) {
      const raw = j.data[k];
      if (typeof raw !== "string" || raw.length > MAX_VALUE) continue;
      const m = KEY_RE.exec(k);
      if (m) {
        if (m[2] !== j.sourceUid) continue; // khóa của uid khác: bỏ qua
        const v = parseJson(raw);
        if (v === undefined || !clean(v)) continue;
        items[m[1]] = v;
      } else if (PLAIN_KEYS.includes(k)) {
        if (!clean(parseJson(raw) ?? raw)) continue;
        plain[k] = raw; // theme: chuỗi thường; focus/fontscale: JSON
      } // khóa lạ: bỏ qua
    }
    if (!Object.keys(items).length && !Object.keys(plain).length) return { ok: false, error: "Tệp không có dữ liệu nào dùng được." };
    const game = isObj(items.game) ? items.game : {};
    const summary = {
      attempts: arr(items.history).length,
      xp: num(game.xp),
      mistakes: isObj(items.mistakes) && isObj(items.mistakes.items) ? Object.keys(items.mistakes.items).length : 0,
      marks: isObj(items.marks) && isObj(items.marks.items) ? Object.keys(items.marks.items).length : 0,
      cards: isObj(items.cards) && isObj(items.cards.cards) ? Object.keys(items.cards.cards).length : 0,
      exams: isObj(items.custom_exams) ? arr(items.custom_exams.items).length : 0,
      quizzes: arr(items.aiquiz).length,
      exportedAt: String(j.exportedAt || "").slice(0, 30),
    };
    return { ok: true, sourceUid: j.sourceUid, items, plain, summary };
  }

  /* ---------- Gộp (hàm thuần, có test) ---------- */
  const byIdUnion = (a, b, idOf, order) => {
    const m = new Map();
    [...arr(b), ...arr(a)].forEach((x) => { const id = isObj(x) ? idOf(x) : null; if (typeof id === "string" && id && !m.has(id)) m.set(id, x); });
    const out = [...m.values()];
    return order ? out.sort(order) : out;
  };
  function mergeGame(local, inc) {
    const L = isObj(local) ? local : {};
    const I = isObj(inc) ? inc : {};
    const out = { ...I, ...L };
    out.xp = Math.max(num(L.xp), num(I.xp));
    const ls = isObj(L.streak) ? L.streak : {};
    const is = isObj(I.streak) ? I.streak : {};
    const later = String(ls.lastDay || "") >= String(is.lastDay || "") ? ls : is;
    out.streak = { current: num(later.current), best: Math.max(num(ls.best), num(is.best)), lastDay: later.lastDay || null };
    out.days = [...new Set([...arr(L.days), ...arr(I.days)].filter((d) => typeof d === "string"))].sort().slice(-60);
    out.badges = { ...(isObj(I.badges) ? I.badges : {}) };
    Object.keys(isObj(L.badges) ? L.badges : {}).forEach((k) => { out.badges[k] = out.badges[k] ? Math.min(out.badges[k], L.badges[k]) : L.badges[k]; });
    const st = {};
    const lst = isObj(L.stats) ? L.stats : {};
    const ist = isObj(I.stats) ? I.stats : {};
    new Set([...Object.keys(lst), ...Object.keys(ist)]).forEach((k) => {
      if (BAD.has(k)) return;
      const a = lst[k], b = ist[k];
      if (Array.isArray(a) || Array.isArray(b)) st[k] = [...new Set([...arr(a), ...arr(b)])].slice(-300);
      else st[k] = Math.max(num(a), num(b));
    });
    out.stats = st;
    out.freezes = Math.min(2, Math.max(num(L.freezes), num(I.freezes)));
    out.liveAwarded = [...new Set([...arr(L.liveAwarded), ...arr(I.liveAwarded)])].slice(0, 30);
    out.log = arr(L.log).length ? L.log : arr(I.log);
    out.quests = isObj(L.quests) ? L.quests : { day: "", items: [], bonusClaimed: false };
    out.weekly = isObj(L.weekly) ? L.weekly : { week: "", xp: 0, questions: 0, correct: 0 };
    out.lastWeekly = isObj(L.lastWeekly) ? L.lastWeekly : { week: "", xp: 0, questions: 0, correct: 0 };
    out.seenEvents = arr(L.seenEvents);
    return out;
  }
  function mergeItem(name, local, inc) {
    switch (name) {
      case "history":
        return byIdUnion(local, inc, (a) => a.id, (x, y) => num(y.createdAt) - num(x.createdAt)).slice(0, 200);
      case "game":
        return mergeGame(local, inc);
      case "aiquiz":
        return byIdUnion(local, inc, (q) => q.id).slice(0, 20);
      case "mistakes": {
        const L = isObj(local) && isObj(local.items) ? local.items : {};
        const I = isObj(inc) && isObj(inc.items) ? inc.items : {};
        const items = {};
        new Set([...Object.keys(L), ...Object.keys(I)]).forEach((k) => {
          if (BAD.has(k)) return;
          const a = L[k], b = I[k];
          if (!a || !b) { items[k] = a || b; return; }
          const win = num(a.lastWrongAt) >= num(b.lastWrongAt) ? a : b;
          items[k] = { ...win, wrongCount: Math.max(num(a.wrongCount), num(b.wrongCount)), lastWrongAt: Math.max(num(a.lastWrongAt), num(b.lastWrongAt)), note: a.note || b.note || "" };
        });
        return { v: 2, items, syncedAt: Math.max(num(local && local.syncedAt), num(inc && inc.syncedAt)), done: [...new Set([...arr(local && local.done), ...arr(inc && inc.done)])].slice(0, 400) };
      }
      case "marks": {
        const L = isObj(local) && isObj(local.items) ? local.items : {};
        const I = isObj(inc) && isObj(inc.items) ? inc.items : {};
        const items = {};
        new Set([...Object.keys(L), ...Object.keys(I)]).forEach((k) => {
          if (BAD.has(k)) return;
          const a = L[k] || {}, b = I[k] || {};
          items[k] = { star: !!(a.star || b.star), note: String(a.note || b.note || "").slice(0, P.NOTE_MAX) };
        });
        return { v: 1, items };
      }
      case "cards": {
        const L = isObj(local) && isObj(local.cards) ? local.cards : {};
        const I = isObj(inc) && isObj(inc.cards) ? inc.cards : {};
        const cards = { ...I };
        Object.keys(L).forEach((k) => { if (!BAD.has(k)) cards[k] = cards[k] && num(cards[k].reps) > num(L[k].reps) ? cards[k] : L[k]; });
        return { v: 1, cards, daily: isObj(local && local.daily) ? local.daily : { day: "", new: 0, review: 0 } };
      }
      case "custom_exams":
        return { v: 1, items: byIdUnion(local && local.items, inc && inc.items, (e) => e.examId).slice(0, 60) };
      default: // profile, class, tools: giữ bản trên máy nếu có, nếu không lấy từ tệp
        return local != null ? local : inc;
    }
  }

  /* ---------- Áp dụng + hoàn tác ---------- */
  let undoSnap = null; // chỉ trong bộ nhớ của phiên trang
  const snapshot = () => {
    const snap = {};
    currentKeys().forEach((k) => { try { snap[k] = localStorage.getItem(k); } catch { snap[k] = null; } });
    return snap;
  };
  // Thay cả bộ đếm XP thì máy này phải mang mã mới: ô đếm của một mã chỉ được phép tăng (xem `by` trong game.js).
  const newDevice = (yes) => { if (yes) try { localStorage.removeItem("labluyen_device_id"); } catch { /* bỏ qua */ } };
  function apply(parsed, mode) {
    const uid = P.uid();
    undoSnap = snapshot();
    const wrote = [];
    let failed = false;
    newDevice(mode === "replace");
    const put = (k, raw) => { try { localStorage.setItem(k, raw); wrote.push(k); } catch { failed = true; } };
    Object.keys(parsed.items).forEach((name) => {
      const key = `labluyen_${name}_${uid}`;
      const incoming = parsed.items[name];
      let value = incoming;
      if (mode === "merge") {
        let localRaw = null;
        try { localRaw = localStorage.getItem(key); } catch { /* bỏ qua */ }
        const local = localRaw == null ? null : parseJson(localRaw);
        value = local == null ? incoming : mergeItem(name, local, incoming);
        if (name === "history" && !Array.isArray(value)) value = incoming;
      } else if (name === "history") value = arr(incoming).slice(0, 200);
      put(key, JSON.stringify(value));
    });
    Object.keys(parsed.plain).forEach((k) => {
      if (mode === "merge") { try { if (localStorage.getItem(k) != null) return; } catch { /* bỏ qua */ } }
      put(k, parsed.plain[k]);
    });
    if (failed) { undo(); return { ok: false, error: "Bộ nhớ trình duyệt đã đầy hoặc bị chặn. Đã hoàn tác." }; }
    if (window.LabGame && window.LabGame.renderChip) window.LabGame.renderChip();
    return { ok: true, wrote: wrote.length };
  }
  function undo() {
    if (!undoSnap) return false;
    newDevice(true);
    Object.keys(undoSnap).forEach((k) => {
      try { if (undoSnap[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, undoSnap[k]); } catch { /* bỏ qua */ }
    });
    undoSnap = null;
    if (window.LabGame && window.LabGame.renderChip) window.LabGame.renderChip();
    return true;
  }

  /* ---------- Giao diện ---------- */
  function previewHtml(s) {
    const row = (label, n) => `<li><span>${label}</span><b>${n.toLocaleString("vi-VN")}</b></li>`;
    return `<ul class="p7-preview">${row("Lần làm bài", s.attempts)}${row("XP", s.xp)}${row("Câu trong sổ tay lỗi sai", s.mistakes)}${row("Câu đã đánh dấu/ghi chú", s.marks)}${row("Thẻ ghi nhớ", s.cards)}${row("Đề tự tạo", s.exams)}${row("Quiz AI", s.quizzes)}</ul>`;
  }

  function openPreview(parsed) {
    let confirmReplace = false;
    const paint = () => {
      const panel = document.querySelector("#modal-root .modal-panel");
      if (!panel) return;
      panel.innerHTML = `<div class="p7-modal">${P.modalHead("Khôi phục tiến độ", parsed.summary.exportedAt ? `Tệp tạo lúc ${parsed.summary.exportedAt}` : "")}
        <p class="p7-muted">Nội dung trong tệp:</p>${previewHtml(parsed.summary)}
        <fieldset class="p7-fieldset"><legend class="p7-label">Cách khôi phục</legend><div class="p7-choices p7-col">
          <label class="p7-choice"><input type="radio" name="mode" value="merge" checked /><span><b>Gộp</b> (khuyên dùng): giữ tất cả, XP/chuỗi lấy giá trị lớn hơn, hợp lịch sử, huy hiệu và sổ tay.</span></label>
          <label class="p7-choice"><input type="radio" name="mode" value="replace" /><span><b>Thay thế</b>: ghi đè các mục có trong tệp bằng nội dung của tệp.</span></label></div></fieldset>
        <p class="p7-note-info">Bạn có thể hoàn tác ngay sau khi nhập (chỉ trước khi tải lại trang). Các mục không có trong tệp được giữ nguyên.</p>
        <div class="p7-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Hủy</button><button type="button" class="btn btn-primary" data-p7b="apply" autofocus>Tiếp tục</button></div></div>`;
      panel.querySelector("#modal-title")?.setAttribute("tabindex", "-1");
    };
    App.openModal('<div class="p7-modal"></div>');
    paint();
    const panel = document.querySelector("#modal-root .modal-panel");
    panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-p7b]");
      if (!b) return;
      const mode = panel.querySelector("input[name=mode]:checked")?.value || "merge";
      if (mode === "replace" && !confirmReplace) {
        confirmReplace = true;
        b.textContent = "Xác nhận THAY THẾ";
        b.classList.remove("btn-primary");
        b.classList.add("btn-danger");
        panel.querySelector(".p7-note-info").textContent = "Thay thế sẽ ghi đè dữ liệu hiện có của các mục trong tệp. Bấm lần nữa để xác nhận.";
        return;
      }
      const r = apply(parsed, mode);
      App.closeModal();
      if (!r.ok) return App.toast(r.error, "error");
      showDone(mode);
    });
    panel.addEventListener("change", (e) => {
      if (e.target.name !== "mode") return;
      confirmReplace = false;
      const b = panel.querySelector("[data-p7b=apply]");
      b.textContent = "Tiếp tục";
      b.classList.add("btn-primary");
      b.classList.remove("btn-danger");
    });
  }

  function showDone(mode) {
    const host = document.getElementById("p7-backup-msg");
    const html = `<p role="status"><b>Đã ${mode === "merge" ? "gộp" : "khôi phục"} tiến độ.</b> Tải lại trang để áp dụng đầy đủ.</p>
      <div class="p7-actions p7-left"><button type="button" class="btn btn-primary btn-sm" data-p7b="reload">Tải lại trang</button><button type="button" class="btn btn-secondary btn-sm" data-p7b="undo">${ICON.undo}Hoàn tác</button></div>`;
    if (host) host.innerHTML = html;
    App.toast("Đã khôi phục tiến độ", "success");
  }

  async function onFile(input) {
    const msg = document.getElementById("p7-backup-msg");
    const f = input.files && input.files[0];
    input.value = "";
    if (!f) return;
    if (f.size > MAX_BYTES) { msg.innerHTML = '<p class="p7-err" role="alert">Tệp quá lớn (tối đa 5 MB).</p>'; return; }
    msg.innerHTML = '<p class="p7-muted" role="status">Đang kiểm tra tệp…</p>';
    let text = "";
    try { text = await f.text(); } catch { msg.innerHTML = '<p class="p7-err" role="alert">Không đọc được tệp.</p>'; return; }
    const r = await validate(text);
    if (!r.ok) { msg.innerHTML = `<p class="p7-err" role="alert">${esc(r.error)}</p>`; return; }
    msg.innerHTML = "";
    openPreview(r);
  }

  function renderBackup(host) {
    const card = document.createElement("section");
    card.className = "p7-card p7-profile-card";
    card.setAttribute("aria-labelledby", "p7-bk-t");
    card.innerHTML = `<h2 id="p7-bk-t" class="p7-h2">Sao lưu &amp; khôi phục tiến độ</h2>
      <p class="p7-muted">Tiến độ lưu trên thiết bị này; khi đăng nhập sẽ tự đồng bộ lên tài khoản. Nên sao lưu định kỳ, nhất là trước khi xóa dữ liệu trình duyệt hoặc đổi máy.</p>
      <p class="p7-muted" data-sync-status="long" role="status" aria-live="polite"></p>
      <div class="p7-actions p7-left">
        <button type="button" class="btn btn-primary" data-p7b="export">${ICON.download}Xuất tệp sao lưu</button>
        <label class="btn btn-secondary p7-filebtn">${ICON.upload}Nhập tệp sao lưu<input type="file" accept="application/json,.json" data-p7b="file" class="p7-sr" /></label>
      </div>
      <p class="p7-note-info"><b>Tệp này không mã hóa; đừng chia sẻ công khai.</b> Tệp gồm lịch sử làm bài, XP, sổ tay lỗi sai, thẻ ghi nhớ, đề tự tạo và cài đặt giao diện. Không gồm mật khẩu hay phòng đấu.</p>
      <div id="p7-backup-msg" aria-live="polite"></div>`;
    host.appendChild(card);
    if (window.LabSync && window.LabSync.refresh) window.LabSync.refresh();
  }

  if (!window.__p7bBound) {
    window.__p7bBound = true;
    document.addEventListener("click", async (e) => {
      const b = e.target.closest && e.target.closest("[data-p7b]");
      if (!b) return;
      if (b.dataset.p7b === "export") {
        try {
          P.downloadBlob(await build(), `labluyen-backup-${ymd()}.json`);
          App.toast("Đã tạo tệp sao lưu", "success");
        } catch { App.toast("Không tạo được tệp sao lưu", "error"); }
      } else if (b.dataset.p7b === "undo") {
        const ok = undo();
        const host = document.getElementById("p7-backup-msg");
        if (host) host.innerHTML = ok ? '<p role="status"><b>Đã hoàn tác.</b> Tải lại trang để áp dụng.</p><div class="p7-actions p7-left"><button type="button" class="btn btn-primary btn-sm" data-p7b="reload">Tải lại trang</button></div>' : '<p class="p7-err">Không còn bản để hoàn tác.</p>';
      } else if (b.dataset.p7b === "reload") location.reload();
    });
    document.addEventListener("change", (e) => {
      if (e.target.matches && e.target.matches("input[data-p7b=file]")) onFile(e.target);
    });
  }

  P.renderBackup = renderBackup;
  P.Backup = { build, validate, mergeItem, mergeGame, apply, undo, clean, checksum };
})();

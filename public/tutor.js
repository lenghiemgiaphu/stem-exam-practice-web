/* tutor.js — P7·M4.2: lớp nâng cao cho khung chat Gia sư AI (nạp lười khi bấm "Hỏi gia sư AI", KHÔNG sửa app.js).
 *  - Mức giải thích: Đơn giản (như lớp 8) / Chuẩn / Chuyên sâu — nhớ lựa chọn trong localStorage (labluyen_tutor).
 *  - Hiển thị dần (streaming SSE) vào một bong bóng tạm; xong thì app.js vẽ lại bằng mdLite + KaTeX như cũ.
 *  - Chip gợi ý hỏi tiếp lấy từ server (≤3, ≤60 ký tự); server không trả thì giữ chip mặc định (không bịa phía client).
 * Phụ thuộc: window.AITutor (ai.js), window.LabApp. Thiếu một trong hai → không làm gì, chat vẫn chạy như cũ. */
(() => {
  "use strict";
  const T = window.AITutor;
  if (!T || !T.options || window.LabTutor) return;
  const KEY = "labluyen_tutor";
  const LEVELS = [
    ["basic", "Đơn giản", "Như lớp 8"],
    ["normal", "Chuẩn", ""],
    ["deep", "Chuyên sâu", ""],
  ];

  const read = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      return v && LEVELS.some((l) => l[0] === v.level) ? v.level : "normal";
    } catch {
      return "normal";
    }
  };
  const save = (level) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, level }));
    } catch {
      /* đầy bộ nhớ: bỏ qua */
    }
  };

  T.options.level = read();
  T.options.stream = true;
  T.options.suggest = true;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Bộ chọn mức giải thích ---------- */
  function levelHtml(cur) {
    return `<div class="p7t-levels" role="radiogroup" aria-label="Mức giải thích của gia sư AI">
      ${LEVELS.map(
        ([id, label, hint]) =>
          `<button type="button" role="radio" class="p7t-level" data-p7t-level="${id}" aria-checked="${id === cur}" tabindex="${id === cur ? 0 : -1}"${hint ? ` title="${esc(hint)}"` : ""}>${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ""}</button>`
      ).join("")}
      <span class="p7-sr" id="p7t-live" role="status" aria-live="polite"></span>
    </div>`;
  }

  function setLevel(root, id) {
    if (!LEVELS.some((l) => l[0] === id)) return;
    T.options.level = id;
    save(id);
    root.querySelectorAll("[data-p7t-level]").forEach((b) => {
      const on = b.dataset.p7tLevel === id;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const live = root.querySelector("#p7t-live");
    if (live) live.textContent = `Mức giải thích: ${LEVELS.find((l) => l[0] === id)[1]}`;
  }

  function enhance() {
    const log = document.getElementById("chat-log");
    if (!log || log.dataset.p7t) return;
    log.dataset.p7t = "1";
    const sugg = document.getElementById("chat-suggestions");
    if (!sugg || !sugg.parentNode) return;
    const box = document.createElement("div");
    box.innerHTML = levelHtml(T.options.level);
    const group = box.firstElementChild;
    sugg.parentNode.insertBefore(group, sugg);
    group.addEventListener("click", (e) => {
      const b = e.target.closest("[data-p7t-level]");
      if (b) setLevel(group, b.dataset.p7tLevel);
    });
    group.addEventListener("keydown", (e) => {
      if (!/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
      const ids = LEVELS.map((l) => l[0]);
      const i = ids.indexOf(T.options.level);
      const next = ids[(i + (/Right|Down/.test(e.key) ? 1 : ids.length - 1)) % ids.length];
      e.preventDefault();
      setLevel(group, next);
      const nb = group.querySelector(`[data-p7t-level="${next}"]`);
      if (nb) nb.focus();
    });
  }

  /* ---------- Hiển thị dần ---------- */
  let raf = 0;
  let pending = null;
  function paintStream() {
    raf = 0;
    const log = document.getElementById("chat-log");
    if (!log || pending == null) return;
    let live = log.querySelector(".p7t-live");
    if (!live) {
      const wrap = document.createElement("div");
      wrap.className = "flex";
      wrap.innerHTML = '<div class="bubble model p7t-live" aria-hidden="true"></div>';
      log.appendChild(wrap);
      live = wrap.firstElementChild;
      const typing = log.querySelector(".typing");
      if (typing && typing.parentNode) typing.parentNode.style.display = "none"; // ẩn chấm "đang trả lời" khi đã có chữ
    }
    live.textContent = pending; // textContent: không bao giờ diễn giải HTML
    log.scrollTop = log.scrollHeight;
  }
  T.onDelta = (text) => {
    if (text == null) {
      // luồng hỏng → ai.js sẽ thử lại không stream: gỡ phần hiển thị dở, hiện lại chấm chờ
      pending = null;
      const log = document.getElementById("chat-log");
      const live = log && log.querySelector(".p7t-live");
      if (live && live.parentNode) live.parentNode.remove();
      const typing = log && log.querySelector(".typing");
      if (typing && typing.parentNode) typing.parentNode.style.display = "";
      return;
    }
    pending = text;
    if (!raf) raf = requestAnimationFrame(paintStream);
  };

  /* ---------- Chip gợi ý hỏi tiếp ---------- */
  function applySuggestions(list) {
    const host = document.getElementById("chat-suggestions");
    if (!host || !list || !list.length) return;
    host.innerHTML = list
      .map((s) => `<button type="button" data-action="chat-suggest" data-text="${esc(s)}" class="p7t-chip">${esc(s)}</button>`)
      .join("");
    host.dataset.src = "server";
  }
  window.addEventListener("labtutor:done", (e) => {
    pending = null;
    const list = (e.detail && e.detail.suggestions) || [];
    // app.js vẽ lại #chat-log sau khi promise trả về; đợi xong rồi mới thay chip
    setTimeout(() => applySuggestions(list), 0);
  });

  const root = document.getElementById("modal-root");
  if (root) new MutationObserver(enhance).observe(root, { childList: true, subtree: true });
  enhance();
  window.LabTutor = { setLevel: (id) => setLevel(document, id), levels: LEVELS.map((l) => l[0]) };
})();

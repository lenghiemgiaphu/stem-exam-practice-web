/* study.js — P7: lớp quan sát DOM cho màn luyện tập / làm đề / kết quả (nạp lười bởi fx.js, KHÔNG sửa app.js).
 *  - M1.4: nút ⭐ và ô ghi chú (≤500 ký tự) dưới phần giải thích của mỗi câu (luyện tập sau khi kiểm tra, trang kết quả).
 *  - M1.3: liên kết "Xem sổ tay lỗi sai" ở trang kết quả; sửa liên kết "Luyện lại" của bài luyện từ sổ tay.
 *  - P11: nút "Mở đồ thị" cho câu có hàm số đa thức; graph.js và graph.css nạp khi bấm. Chỉ hiện sau khi đã có lời giải.
 *  - M2.3: nút "Công cụ" (máy tính, bảng tuần hoàn, hằng số) — tools.js nạp khi bấm.
 * Mỗi bước idempotent (đánh dấu data-p7). Bỏ tệp này thì app vẫn chạy bình thường. */
(() => {
  "use strict";
  const P = window.LabP7;
  const view = document.getElementById("view");
  if (!P || !view) return;
  if (window.__p7study) return;
  window.__p7study = true;
  const { App, esc, ICON, Marks } = P;
  const body = document.body;
  const viewName = () => body.dataset.view || "";

  /* ---------- ⭐ + ghi chú ---------- */
  function enhanceMarks() {
    view.querySelectorAll("article[data-qid] .explain-box:not([data-p7])").forEach((box) => {
      box.dataset.p7 = "1";
      const qid = box.closest("article[data-qid]").dataset.qid;
      if (!App.bankById.has(qid)) return;
      const m = Marks.get(qid);
      const wrap = document.createElement("div");
      wrap.className = "p7-mark";
      wrap.innerHTML = `<button type="button" class="p7-markbtn" data-p7s="star" data-q="${esc(qid)}" aria-pressed="${m.star}">${m.star ? ICON.starFill : ICON.star}<span>${m.star ? "Đã đánh dấu" : "Đánh dấu"}</span></button>
        <button type="button" class="p7-markbtn" data-p7s="note" data-q="${esc(qid)}" aria-expanded="${!!m.note}" aria-controls="p7sn-${esc(qid)}">${ICON.note}<span>${m.note ? "Ghi chú của bạn" : "Thêm ghi chú"}</span></button>
        <div class="p7-notebox" id="p7sn-${esc(qid)}" ${m.note ? "" : "hidden"}><label class="p7-sr" for="p7st-${esc(qid)}">Ghi chú cho câu này</label>
          <textarea id="p7st-${esc(qid)}" class="field p7-textarea" rows="2" maxlength="${P.NOTE_MAX}" data-p7s="text" data-q="${esc(qid)}" placeholder="Viết lại điều cần nhớ (tối đa ${P.NOTE_MAX} ký tự)">${esc(m.note)}</textarea>
          <small class="p7-muted">Lưu trên thiết bị; tự đồng bộ khi đăng nhập. Xem lại ở Sổ tay lỗi sai.</small></div>`;
      box.appendChild(wrap);
      if (POLY.test(App.bankById.get(qid).questionText || "") && !/nguyên hàm/i.test(App.bankById.get(qid).questionText)) {
        const g = document.createElement("div");
        g.className = "p7-graph";
        g.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" data-p7s="graph" data-q="${esc(qid)}" aria-expanded="false">Mở đồ thị và kéo thử</button><div data-p7="graph" hidden></div>`;
        box.insertBefore(g, wrap);
      }
    });
  }
  // Lọc nhanh "$y = đa thức theo x$" để khỏi nạp graph.js cho câu khác; LabGraph.parse mới là nơi quyết định.
  const POLY = /\$\s*(?:y|f\(x\))\s*=\s*[-+0-9x^.,{}\s]*x[-+0-9x^.,{}\s]*\$/;
  async function toggleGraph(btn, qid) {
    const slot = btn.nextElementSibling;
    if (!slot.firstChild) {
      btn.disabled = true;
      try {
        await App.loadModules(["graph.css", "graph.js"]);
      } catch {
        btn.disabled = false;
        App.toast("Không tải được đồ thị. Hãy kiểm tra kết nối mạng.", "error");
        return;
      }
      btn.disabled = false;
      const c = window.LabGraph.parse(App.bankById.get(qid).questionText);
      if (!c) { btn.parentElement.remove(); return; }
      slot.innerHTML = `<p class="p7-muted">Kéo điểm M dọc đồ thị của ${window.LabGraph.name(c)}. Tiếp tuyến và y′ đổi theo.</p>${window.LabGraph.html(c, { id: `g-${qid}` })}`;
      window.LabGraph.mount(slot);
    }
    slot.hidden = !slot.hidden;
    btn.setAttribute("aria-expanded", String(!slot.hidden));
    btn.textContent = slot.hidden ? "Mở đồ thị và kéo thử" : "Đóng đồ thị";
    if (!slot.hidden) slot.scrollIntoView({ block: "nearest" }); // đồ thị thường nằm dưới mép màn hình
  }

  /* ---------- Trang kết quả ---------- */
  function enhanceResult() {
    const hist = view.querySelector('a.btn-ghost[href="#/history"]');
    if (hist && !hist.parentElement.querySelector("[data-p7=mlink]")) {
      const a = document.createElement("a");
      a.href = "#/mistakes";
      a.className = "btn btn-secondary";
      a.dataset.p7 = "mlink";
      a.innerHTML = `${ICON.book}Xem sổ tay lỗi sai`;
      hist.before(a);
    }
    // Bài luyện từ sổ tay: liên kết "Luyện lại" mặc định trỏ tới một chuyên đề không có → đưa về sổ tay.
    view.querySelectorAll('a.btn-primary[href^="#/practice/"]').forEach((a) => {
      let h = "";
      try { h = decodeURIComponent(a.getAttribute("href")); } catch { /* bỏ qua */ }
      if (h.includes("Sổ tay lỗi sai")) a.setAttribute("href", "#/mistakes");
    });
  }

  /* ---------- M2.2: mục "Đề của tôi" ở đầu #/exams ---------- */
  function enhanceExams() {
    if (view.querySelector("[data-p7=myexams]")) return;
    const anchor = view.querySelector('[role="group"][aria-label="Bộ lọc đề thi"]');
    if (!anchor) return;
    const list = P.CustomExams.list();
    const sec = document.createElement("section");
    sec.dataset.p7 = "myexams";
    sec.className = "p7-myexams";
    sec.setAttribute("aria-labelledby", "p7-my-t");
    sec.innerHTML = `<div class="p7-myhead"><h2 id="p7-my-t" class="p7-h2">Đề của tôi</h2><a class="btn btn-secondary btn-sm" href="#/builder">${ICON.plus}Tạo đề mới</a></div>
      ${list.length ? `<ul class="p7-mylist">${list.map((e) => `<li class="p7-card"><div><b>${esc(e.title)}</b><p class="p7-muted">${e.questions.length} câu · ${e.minutes} phút${e.versions.shuffle ? ` · ${e.versions.count} mã đề` : ""}</p></div>
        <div class="p7-qactions"><button type="button" class="btn btn-primary btn-sm" data-action="open-exam-settings" data-exam="${esc(e.examId)}">Bắt đầu</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="export-exam" data-exam="${esc(e.examId)}">Xuất đề</button>
        <a class="btn btn-secondary btn-sm" href="#/builder?edit=${esc(e.examId)}">Sửa</a>
        <button type="button" class="btn btn-ghost btn-sm" data-p7s="del-exam" data-q="${esc(e.examId)}" aria-label="Xóa đề ${esc(e.title)}">${ICON.trash}Xóa</button></div></li>`).join("")}</ul>`
        : `<p class="p7-muted">Bạn chưa có đề nào. Tạo đề từ ngân hàng câu hỏi, in nhiều mã đề hoặc chia sẻ bằng liên kết.</p>`}`;
    anchor.parentElement.insertBefore(sec, anchor);
  }

  /* ---------- Nút "Công cụ" ---------- */
  const toolsPref = () => {
    const t = P.read(P.KEYS.tools(), null);
    return { hideInExam: !(t && t.hideInExam === false) };
  };
  function enhanceToolsButton() {
    const v = viewName();
    if (v !== "practice" && v !== "take") return;
    if (v === "take" && toolsPref().hideInExam) return; // mặc định tắt ở đề thi nghiêm túc
    if (document.getElementById("p7-tools-open")) return;
    const before = v === "take" ? document.getElementById("timer-pill") : view.querySelector('#pr-tools [data-action="reset-practice"]');
    if (!before) return;
    const b = document.createElement("button");
    b.type = "button";
    b.id = "p7-tools-open";
    b.className = "btn btn-secondary btn-sm p7-toolsbtn";
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-expanded", "false");
    b.innerHTML = `${ICON.tool}<span>Công cụ</span>`;
    before.parentElement.insertBefore(b, before);
  }

  let raf = 0;
  function enhance() {
    raf = 0;
    const v = viewName();
    if (v === "practice" || v === "result") enhanceMarks();
    if (v === "result") enhanceResult();
    if (v === "exams") enhanceExams();
    enhanceToolsButton();
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(enhance); };
  new MutationObserver(schedule).observe(view, { childList: true, subtree: true });
  new MutationObserver(() => {
    document.getElementById("p7-tools-open")?.remove();
    window.LabTools && window.LabTools.close && window.LabTools.close();
    schedule();
  }).observe(body, { attributes: true, attributeFilter: ["data-view"] });
  schedule();

  /* ---------- Sự kiện ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-p7s],#p7-tools-open");
    if (!t) return;
    if (t.id === "p7-tools-open") {
      App.loadModules(["tools.js"]).then(() => window.LabTools && window.LabTools.toggle(t)).catch(() => App.toast("Không tải được công cụ. Hãy kiểm tra kết nối mạng.", "error"));
      return;
    }
    const qid = t.dataset.q;
    if (t.dataset.p7s === "del-exam") {
      const ex = P.CustomExams.get(qid);
      if (!ex) return;
      App.openModal(`<div class="p7-modal">${P.modalHead("Xóa đề này?", ex.title)}<p class="p7-muted">Đề chỉ bị xóa khỏi “Đề của tôi”; lịch sử làm bài vẫn giữ nguyên.</p>
        <div class="p7-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Hủy</button><button type="button" class="btn btn-danger" data-p7s="del-exam-ok" data-q="${esc(qid)}">Xóa đề</button></div></div>`);
      return;
    }
    if (t.dataset.p7s === "del-exam-ok") {
      P.CustomExams.remove(qid);
      App.closeModal();
      view.querySelector("[data-p7=myexams]")?.remove();
      schedule();
      App.toast("Đã xóa đề", "success");
      return;
    }
    if (t.dataset.p7s === "graph") { toggleGraph(t, qid); return; }
    if (t.dataset.p7s === "star") {
      const next = !Marks.get(qid).star;
      Marks.set(qid, { star: next });
      t.setAttribute("aria-pressed", String(next));
      t.innerHTML = `${next ? ICON.starFill : ICON.star}<span>${next ? "Đã đánh dấu" : "Đánh dấu"}</span>`;
      P.live(next ? "Đã đánh dấu câu này" : "Đã bỏ đánh dấu");
    } else if (t.dataset.p7s === "note") {
      const box = document.getElementById(`p7sn-${qid}`);
      if (!box) return;
      const open = box.hidden;
      box.hidden = !open;
      t.setAttribute("aria-expanded", String(open));
      if (open) box.querySelector("textarea").focus();
    }
  });
  let timer = 0;
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!t.matches || !t.matches('textarea[data-p7s="text"]')) return;
    clearTimeout(timer);
    timer = setTimeout(() => Marks.set(t.dataset.q, { note: t.value }), 500);
  });
  document.addEventListener("focusout", (e) => {
    const t = e.target;
    if (t.matches && t.matches('textarea[data-p7s="text"]')) { clearTimeout(timer); Marks.set(t.dataset.q, { note: t.value }); }
  });
})();

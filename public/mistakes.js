/* mistakes.js — P7·M1.3/M1.4: #/mistakes (Sổ tay lỗi sai + tab "Bẫy hay mắc" + tab "Đã đánh dấu").
 * Nguồn lỗi do LabP7.Mistakes.sync() tính từ lịch sử; ghi chú/⭐ do LabP7.Marks (dùng chung với study.js). */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P) return;
  const { App, esc, ICON, Mistakes, Marks } = P;
  const SUBJ = typeof SUBJECTS !== "undefined" ? SUBJECTS : {};
  const DIFF = typeof DIFFICULTY !== "undefined" ? DIFFICULTY : {};
  const QT = typeof QUESTION_TYPES !== "undefined" ? QUESTION_TYPES : {};
  const PAGE = 20;
  const TRAPS = ["diagnose.css", "diagnose-core.js", "diagnose-errors.js", "diagnose-data.js", "diagnose-map.js"]; // tab "Bẫy hay mắc"

  const state = { tab: "all", subject: "", grade: "", topic: "", level: "", status: "open", shown: PAGE };
  let entries = [];


  function build() {
    const marks = Marks.load().items;
    const byId = {};
    Mistakes.entries().forEach((e) => (byId[e.id] = e));
    // Tab "Đã đánh dấu": mọi câu có ⭐ (kể cả chưa từng sai)
    Marks.starred().forEach((id) => {
      if (!byId[id]) byId[id] = { id, q: App.bankById.get(id), mastered: false, streak: 0, note: "", lastWrongAt: 0, wrongCount: 0, onlyStar: true };
    });
    entries = Object.values(byId).map((e) => ({ ...e, mark: marks[e.id] || { star: false, note: "" } }));
    entries.sort((a, b) => (b.lastWrongAt || 0) - (a.lastWrongAt || 0));
  }

  const filtered = () =>
    entries.filter((e) => {
      const q = e.q;
      if (state.tab === "star") return e.mark.star;
      if (e.onlyStar) return false;
      if (state.subject && q.subject !== state.subject) return false;
      if (state.grade && String(q.grade) !== state.grade) return false;
      if (state.topic && q.topic !== state.topic) return false;
      if (state.level && q.difficulty !== state.level) return false;
      if (state.status === "open" && e.mastered) return false;
      if (state.status === "done" && !e.mastered) return false;
      if (state.status === "note" && !e.mark.note) return false;
      return true;
    });

  const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(label)}</option>`;

  function overviewHtml() {
    const real = entries.filter((e) => !e.onlyStar);
    const open = real.filter((e) => !e.mastered);
    const by = {};
    open.forEach((e) => (by[e.q.subject] = (by[e.q.subject] || 0) + 1));
    const chips = Object.keys(by).map((k) => `<span class="p7-chip-subj ${(SUBJ[k] || {}).badge || ""}">${esc((SUBJ[k] || { label: "Tổng hợp" }).label)} · ${by[k]}</span>`).join("");
    return `<div class="p7-stats" role="list">
      <div class="p7-stat" role="listitem"><b>${real.length}</b><span>Tổng câu từng sai</span></div>
      <div class="p7-stat" role="listitem"><b>${open.length}</b><span>Chưa thuộc</span></div>
      <div class="p7-stat" role="listitem"><b>${real.length - open.length}</b><span>Đã thuộc</span></div>
      <div class="p7-stat p7-stat-wide" role="listitem"><span>Chưa thuộc theo môn</span><div>${chips || '<em class="p7-muted">Không có</em>'}</div></div></div>`;
  }

  function filtersHtml() {
    const real = entries.filter((e) => !e.onlyStar);
    const subjects = [...new Set(real.map((e) => e.q.subject))];
    const grades = [...new Set(real.map((e) => e.q.grade).filter(Boolean))].sort();
    const topics = [...new Set(real.filter((e) => (!state.subject || e.q.subject === state.subject) && (!state.grade || String(e.q.grade) === state.grade)).map((e) => e.q.topic))].sort((a, b) => a.localeCompare(b, "vi"));
    return `<form class="p7-filters" id="p7m-filters" aria-label="Bộ lọc sổ tay" onsubmit="return false">
      <label>Môn<select class="field" name="subject"><option value="">Tất cả</option>${subjects.map((s) => opt(s, (SUBJ[s] || { label: "Tổng hợp" }).label, state.subject)).join("")}</select></label>
      <label>Lớp<select class="field" name="grade"><option value="">Tất cả</option>${grades.map((g) => opt(g, `Lớp ${g}`, state.grade)).join("")}</select></label>
      <label>Chuyên đề<select class="field" name="topic"><option value="">Tất cả</option>${topics.map((t) => opt(t, t, state.topic)).join("")}</select></label>
      <label>Mức độ<select class="field" name="level"><option value="">Tất cả</option>${Object.keys(DIFF).map((k) => opt(k, DIFF[k].label, state.level)).join("")}</select></label>
      <label>Trạng thái<select class="field" name="status">${[["open", "Chưa thuộc"], ["done", "Đã thuộc"], ["note", "Có ghi chú"], ["all", "Tất cả"]].map(([v, l]) => opt(v, l, state.status)).join("")}</select></label>
    </form>`;
  }

  function cardHtml(e) {
    const q = e.q;
    const last = Mistakes.lastAnswer(e.id);
    const subj = SUBJ[q.subject] || { label: "Tổng hợp", badge: "" };
    const diff = DIFF[q.difficulty];
    const stem = String(App.displayText(q, 0) || "").trim();
    return `<li class="p7-qcard ${e.mastered ? "is-done" : ""}" data-qid="${esc(e.id)}">
      <details>
        <summary>
          <span class="p7-qmeta"><span class="p7-chip-subj ${subj.badge}">${esc(subj.label)}</span>${q.grade ? `<span class="p7-tag">Lớp ${q.grade}</span>` : ""}<span class="p7-tag">${esc(q.topic || "")}</span>${diff ? `<span class="p7-tag">${esc(diff.label)}</span>` : ""}${QT[q.type] ? `<span class="p7-tag">${esc(QT[q.type].label)}</span>` : ""}
            ${e.wrongCount ? `<span class="p7-tag p7-tag-bad">Sai ${e.wrongCount} lần</span>` : ""}${e.mastered ? '<span class="p7-tag p7-tag-ok">Đã thuộc</span>' : ""}${e.mark.star ? `<span class="p7-tag p7-tag-star">${ICON.starFill}<span class="p7-sr">Đã đánh dấu</span></span>` : ""}${e.mark.note ? `<span class="p7-tag">${ICON.note}Có ghi chú</span>` : ""}</span>
          <span class="p7-qtext">${App.rich(stem.length > 220 ? `${stem.slice(0, 220)}…` : stem)}</span>
        </summary>
        <div class="p7-qbody">
          ${App.passageOf(q) ? '<p class="p7-muted">Câu này thuộc một đoạn văn dùng chung; hãy luyện lại để xem đầy đủ đoạn văn.</p>' : ""}
          <dl class="p7-ans">
            <div><dt>Đáp án của bạn${last ? ` <small>(${esc(App.fmtDate(last.at))})</small>` : ""}</dt><dd class="bad">${esc(last ? P.answerText(q, last.answer) : "—")}</dd></div>
            <div><dt>Đáp án đúng</dt><dd class="ok">${esc(P.correctText(q))}</dd></div>
          </dl>
          ${q.explanation ? `<p class="p7-expl"><b>Giải thích:</b> ${App.rich(q.explanation)}</p>` : ""}
          <label class="p7-label" for="p7n-${esc(e.id)}">Ghi chú của bạn <small>(tối đa ${P.NOTE_MAX} ký tự)</small></label>
          <textarea id="p7n-${esc(e.id)}" class="field p7-textarea" maxlength="${P.NOTE_MAX}" rows="2" data-p7m="note" data-q="${esc(e.id)}" placeholder="Ví dụ: nhớ đổi đơn vị trước khi thay số">${esc(e.mark.note)}</textarea>
          <div class="p7-qactions">
            ${e.onlyStar ? "" : `<button type="button" class="btn btn-secondary btn-sm" data-p7m="toggle-done" data-q="${esc(e.id)}">${ICON.check}${e.mastered ? "Bỏ đánh dấu đã thuộc" : "Đánh dấu đã thuộc"}</button>`}
            <button type="button" class="btn btn-secondary btn-sm" data-p7m="toggle-star" data-q="${esc(e.id)}" aria-pressed="${e.mark.star}">${e.mark.star ? ICON.starFill : ICON.star}${e.mark.star ? "Bỏ ⭐" : "Đánh dấu ⭐"}</button>
            <button type="button" class="btn btn-secondary btn-sm" data-p7m="practice-one" data-q="${esc(e.id)}">${ICON.play}Luyện câu này</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="ask-ai" data-q="${esc(e.id)}"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>Hỏi gia sư AI</button>
            <button type="button" class="btn btn-secondary btn-sm" data-p7m="to-card" data-q="${esc(e.id)}">${ICON.cards}Tạo thẻ ghi nhớ</button>
          </div>
        </div>
      </details></li>`;
  }

  function emptyHtml(hasAny) {
    return `<div class="p7-empty"><svg viewBox="0 0 200 140" aria-hidden="true"><ellipse cx="100" cy="118" rx="70" ry="10" fill="currentColor" opacity=".08"/><rect x="58" y="22" width="84" height="96" rx="10" fill="none" stroke="currentColor" stroke-width="3"/><path d="M74 50h52M74 68h52M74 86h30" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M96 98l8 8 18-20" stroke="var(--ok)" stroke-width="4" fill="none" stroke-linecap="round"/></svg>
      <h2>${hasAny ? "Không có câu nào khớp bộ lọc" : "Sổ tay của bạn đang trống"}</h2>
      <p class="p7-muted">${hasAny ? "Hãy thử đổi hoặc xóa bộ lọc." : "Những câu bạn làm sai sẽ tự động xuất hiện ở đây để ôn lại. Làm một bài luyện tập để bắt đầu."}</p>
      ${hasAny ? "" : '<a class="btn btn-primary" href="#/bank">Làm một bài luyện tập</a>'}</div>`;
  }

  function paintList() {
    const list = filtered();
    const host = document.getElementById("p7m-list");
    if (!host) return;
    const real = entries.length;
    const top = document.getElementById("p7m-bar");
    const practicable = list.filter((e) => App.bankById.has(e.id));
    if (top) {
      top.innerHTML = `<p class="p7-muted" role="status">${list.length} câu</p>
        <button type="button" class="btn btn-primary" data-p7m="practice-filtered" ${practicable.length ? "" : "disabled"}>${ICON.play}Luyện lại ${practicable.length} câu đang lọc</button>`;
    }
    if (!list.length) {
      host.innerHTML = emptyHtml(real > 0);
      return;
    }
    const shown = list.slice(0, state.shown);
    host.innerHTML = `<ul class="p7-qlist">${shown.map(cardHtml).join("")}</ul>${list.length > shown.length ? `<div class="p7-center"><button type="button" class="btn btn-secondary" data-p7m="more">Hiện thêm (${list.length - shown.length})</button></div>` : ""}`;
  }

  function render() {
    build();
    const real = entries.filter((e) => !e.onlyStar);
    const full = App.Store.list().length >= 200;
    App.view.innerHTML = `<section class="page">
      ${App.pageHead("Sổ tay lỗi sai", "Tự gom câu bạn làm sai. Làm đúng 2 lần liên tiếp thì câu chuyển sang “đã thuộc”.")}
      ${full ? '<p class="p7-note-info">Sổ tay dựa trên 200 lần làm gần nhất.</p>' : ""}
      ${overviewHtml()}
      <div class="p7-tabs" role="tablist" aria-label="Loại sổ tay">
        <button type="button" role="tab" id="p7m-tab-all" aria-selected="${state.tab === "all"}" data-p7m="tab" data-tab="all">Câu từng sai (${real.length})</button>
        <button type="button" role="tab" id="p7m-tab-traps" aria-selected="${state.tab === "traps"}" data-p7m="tab" data-tab="traps">Bẫy hay mắc</button>
        <button type="button" role="tab" id="p7m-tab-star" aria-selected="${state.tab === "star"}" data-p7m="tab" data-tab="star">Đã đánh dấu ⭐ (${entries.filter((e) => e.mark.star).length})</button>
      </div>
      <div id="p7m-panel" role="tabpanel">
        ${state.tab === "all" ? filtersHtml() : ""}
        ${state.tab === "traps" ? '<div id="p7m-traps" aria-busy="true"><p class="p7-muted" role="status">Đang tải…</p></div>' : '<div id="p7m-bar" class="p7-bar"></div><div id="p7m-list"></div>'}
      </div></section>`;
    if (state.tab === "traps") {
      App.callHook("trapMap", TRAPS, () => { const host = document.getElementById("p7m-traps"); if (host) host.innerHTML = '<p class="p7-muted" role="alert">Không tải được phần này. Hãy kiểm tra kết nối mạng rồi thử lại.</p>'; });
    } else paintList();
  }

  function startPractice(ids) {
    const qs = ids.map((id) => App.bankById.get(id)).filter(Boolean);
    if (!qs.length) return;
    const first = qs[0];
    App.startPracticeSession({
      list: qs,
      meta: { subject: first.subject, grade: first.grade, topic: "Sổ tay lỗi sai", types: [], levels: [], mistakes: true },
      heading: "Luyện lại câu sai",
    });
  }

  function onClick(e) {
    const b = e.target.closest("[data-p7m]");
    if (!b || !document.getElementById("p7m-panel")) return;
    const act = b.dataset.p7m;
    const qid = b.dataset.q;
    if (act === "tab") { state.tab = b.dataset.tab; state.shown = PAGE; render(); document.getElementById(`p7m-tab-${state.tab}`)?.focus(); }
    else if (act === "more") { state.shown += PAGE; paintList(); }
    else if (act === "practice-filtered") startPractice(filtered().map((x) => x.id).slice(0, 40));
    else if (act === "practice-one") startPractice([qid]);
    else if (act === "toggle-star") { Marks.set(qid, { star: !Marks.get(qid).star }); build(); paintList(); P.live("Đã cập nhật đánh dấu"); }
    else if (act === "toggle-done") {
      const cur = entries.find((x) => x.id === qid);
      Mistakes.setMastered(qid, !(cur && cur.mastered));
      render();
      P.live(cur && cur.mastered ? "Đã bỏ đánh dấu đã thuộc" : "Đã đánh dấu đã thuộc");
    } else if (act === "to-card") {
      const r = P.Cards && P.createCardFromQuestion ? P.createCardFromQuestion(qid) : null;
      App.toast(r === "dup" ? "Thẻ này đã có" : r ? "Đã tạo thẻ ghi nhớ" : "Chưa tạo được thẻ", r && r !== "dup" ? "success" : "info");
    }
  }
  function onChange(e) {
    if (e.target.closest("#p7m-filters")) {
      state[e.target.name] = e.target.value;
      if (e.target.name === "subject" || e.target.name === "grade") state.topic = "";
      state.shown = PAGE;
      const keep = e.target.name;
      render();
      document.querySelector(`#p7m-filters [name=${keep}]`)?.focus();
    } else if (e.target.matches('textarea[data-p7m="note"]')) {
      Marks.set(e.target.dataset.q, { note: e.target.value });
      P.live("Đã lưu ghi chú");
    }
  }
  // Nút "Hỏi gia sư AI" (xử lý ở app.js) cần biết đáp án người dùng: đặt gợi ý ở pha capture, trước listener của app.js.
  function onAskAiCapture(e) {
    const b = e.target.closest && e.target.closest('[data-p7m-card] [data-action="ask-ai"], .p7-qcard [data-action="ask-ai"]');
    if (b) P.aiHint.set(b.dataset.q, P.Mistakes.aiAnswerFor(b.dataset.q));
  }
  if (!window.__p7mBound) {
    window.__p7mBound = true;
    document.addEventListener("click", onAskAiCapture, true);
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
  }

  window.LabFeatures = Object.assign(window.LabFeatures || {}, {
    mistakes() {
      state.shown = PAGE;
      render();
    },
  });
})();

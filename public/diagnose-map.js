/* diagnose-map.js — tab "Bẫy hay mắc" trong Sổ tay lỗi sai (nạp lười, mistakes.js gọi LabFeatures.trapMap()).
 *
 * Tính lại từ lịch sử làm bài mỗi lần mở: không lưu thêm gì, không gọi mạng. Cách theo dõi ở Core.traps (diagnose-core.js).
 * Đây là suy đoán từ đáp án, chưa hỏi lại học sinh, nên lời văn luôn nói "có vẻ" và cho xem bằng chứng.
 */
(() => {
  "use strict";
  const App = window.LabApp;
  const Core = window.LabDxCore;
  const { ERRORS } = window.LabDxErrors || {};
  const { MODELS } = window.LabDxData || {};
  if (!App || !Core || !ERRORS || !MODELS) return;
  const { esc, rich } = App;
  const SET = 8; // số câu tối đa trong một lượt luyện
  const GROUPS = [
    ["often", "Hay mắc", "Đã sập ít nhất hai lần, và gần đây vẫn chưa tránh được."],
    ["watch", "Mới thấy, chưa chắc", "Có thể chỉ là trùng hợp. Làm thêm vài câu thì sẽ rõ hơn."],
    ["past", "Gần đây đã tránh được", "Từng sập, nhưng những lần sau đã làm đúng."],
  ];

  /** Các câu đã làm mà gia sư có mô hình, từ cũ tới mới. */
  function answered() {
    const out = [];
    for (const at of [...App.Store.list()].reverse()) {
      for (const id of Array.isArray(at?.questionIds) ? at.questionIds : []) {
        const q = App.bankById.get(id);
        if (!q || !MODELS[id]) continue;
        const g = App.gradeQuestion(q, at.answers?.[id]);
        if (!g.answered) continue;
        const seen = g.fraction === 1 ? null : Core.readAnswer(q.type, at.answers[id]);
        if (g.fraction === 1 || seen) out.push({ id, model: MODELS[id], observed: seen && seen.value, slack: seen?.slack });
      }
    }
    return out;
  }

  /** Các câu mà riêng bẫy này đã dẫn tới một đáp án sai. Ưu tiên câu chưa làm; không vượt quá lớp cao nhất đã làm. */
  function practiceFor(trap, items) {
    const done = new Set(items.map((x) => x.id));
    const grade = Math.max(...items.map((x) => App.bankById.get(x.id).grade || 0));
    const subject = App.bankById.get(trap.seen[0].id).subject;
    return Object.keys(MODELS)
      .filter((id) => Core.hypotheses(MODELS[id]).some((h) => h.errs.length === 1 && h.errs[0] === trap.err && h.picks.length))
      .map((id) => App.bankById.get(id))
      .filter((q) => q && q.subject === subject && q.grade <= grade)
      .sort((a, b) => done.has(a.id) - done.has(b.id))
      .slice(0, SET);
  }

  /** Dòng tính có vẻ đã dẫn tới đáp án sai đó, hoặc "" khi không dựng được. */
  function lineOf(trap, item) {
    const h = item.model.line && Core.explain(item.model, [trap.err], item.observed, item.slack);
    const parts = h && item.model.line((e) => e === trap.err, item.observed);
    return parts ? Core.lineText(parts) : "";
  }

  const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function cardHtml(trap, items) {
    const count = practiceFor(trap, items).length;
    const falls = [...new Map(items.filter((x) => x.observed !== null && trap.seen.some((s) => s.fell && s.id === x.id)).map((x) => [x.id, x])).values()].slice(-3).reverse();
    const dots = trap.seen.slice(-10).map((s) => `<i class="${s.fell ? "is-fall" : ""}"></i>`).join("");
    return `<li class="dxm-card">
      <h3>${rich(upper(ERRORS[trap.err].name))}</h3>
      <p class="dxm-count"><span class="dxm-dots" aria-hidden="true">${dots}</span>Sập ${trap.falls} lần${trap.dodges ? `, tránh được ${trap.dodges} lần` : ""}</p>
      <p>${rich(ERRORS[trap.err].fix)}</p>
      <details><summary>Vì sao Lò Xo nghĩ vậy?</summary><ul>${falls.map((x) => {
        const q = App.bankById.get(x.id);
        const stem = String(App.displayText(q, 0) || "").trim();
        const line = lineOf(trap, x);
        const said = q.type === "multiple_choice" ? `phương án ${x.observed}` : String(x.observed).replace(".", ",");
        return `<li>${rich(stem.length > 160 ? `${stem.slice(0, 160)}…` : stem)}<span>${line ? `Bạn trả lời ${esc(said)}. Có vẻ bạn đã tính: <b>${esc(line)}</b>` : `Bạn trả lời ${esc(said)}, đúng đáp án mà bẫy này dẫn tới.`}</span></li>`;
      }).join("")}</ul></details>
      ${count ? `<button type="button" class="btn ${trap.state === "often" ? "btn-primary" : "btn-secondary"} btn-sm" data-dxm="${esc(trap.err)}">Luyện ${count} câu có bẫy này</button>` : ""}</li>`;
  }

  function trapMap() {
    const host = document.getElementById("p7m-traps");
    if (!host) return;
    const items = answered();
    const traps = Core.traps(items);
    const groups = GROUPS.map(([state, title, note]) => {
      const list = traps.filter((t) => t.state === state);
      if (!list.length) return "";
      const more = list.slice(4);
      return `<section class="dxm-group" aria-labelledby="dxm-${state}"><h2 id="dxm-${state}">${title}</h2><p class="p7-muted">${note}</p>
        <ul class="dxm-list">${list.slice(0, 4).map((t) => cardHtml(t, items)).join("")}</ul>
        ${more.length ? `<details class="dxm-more"><summary>Xem thêm ${more.length} bẫy</summary><ul class="dxm-list">${more.map((t) => cardHtml(t, items)).join("")}</ul></details>` : ""}</section>`;
    }).join("");
    host.removeAttribute("aria-busy");
    host.innerHTML = `<div class="dxm">${groups ? `<p class="p7-muted">Lò Xo suy ra từ ${items.length} lượt trả lời Toán và Vật lí của bạn. Đây là suy đoán, có thể nhầm: bấm “Vì sao” để xem bằng chứng.</p>${groups}`
      : `<div class="p7-empty"><h2>Chưa thấy bẫy nào</h2><p class="p7-muted">${items.length ? "Trong các câu Toán và Vật lí bạn đã làm, chưa có đáp án sai nào khớp với một bẫy Lò Xo biết." : "Làm vài câu Toán hoặc Vật lí, Lò Xo sẽ gom những chỗ hay nhầm vào đây."}</p><a class="btn btn-primary" href="#/bank">Làm một bài luyện tập</a></div>`}</div>`;
    host.onclick = (e) => {
      const err = e.target.closest("[data-dxm]")?.dataset.dxm;
      const trap = err && traps.find((t) => t.err === err);
      if (!trap) return;
      const list = practiceFor(trap, items);
      App.startPracticeSession({ list, meta: { subject: list[0].subject, grade: list[0].grade, topic: "Bẫy hay mắc", types: [], levels: [], added: true }, heading: "Luyện một bẫy" });
    };
  }

  (window.LabFeatures = window.LabFeatures || {}).trapMap = trapMap;
})();

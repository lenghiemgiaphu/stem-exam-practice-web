/* diagnose.js — giao diện của gia sư tìm chỗ hiểu sai trong màn luyện tập (nạp lười, app.js gọi LabFeatures.diagnose()).
 *
 * Một vòng: làm sai → giấu đáp án, hỏi một câu nhỏ (đoán trước, xem hình sau) → chưa thật chắc thì hỏi thêm một câu: "dòng nào giống
 *   cách bạn vừa làm?" hoặc cùng ý đó với số khác → nói chỗ lệch và dựng lại đường tính ra đúng đáp án sai đó, hoặc nói thẳng là chưa biết
 *   → làm lại → một câu khác có cùng bẫy để biết đã sửa được chưa.
 * Người học luôn mở được lời giải ngay. Mọi thứ chạy trên máy, không gọi AI, không lưu thêm gì.
 *
 * Tệp đi kèm: diagnose-core.js (tính toán), diagnose-errors.js (lỗi), diagnose-data.js (mô hình từng câu), diagnose-scenes.js (hình).
 */
(() => {
  "use strict";
  const App = window.LabApp;
  const Core = window.LabDxCore;
  const Scenes = window.LabDxScenes;
  const { ERRORS, probeOf } = window.LabDxErrors || {};
  const { MODELS } = window.LabDxData || {};
  if (!App || !Core || !Scenes || !ERRORS || !MODELS) return;
  const { esc, rich } = App;
  const TUTOR = "Lò Xo";
  const pct = (p) => `${Math.round(p * 100)}%`;

  /* ---------- Trí nhớ trong lúc mở trang ---------- */
  const sessions = new Map(); // mã câu → lượt hỏi đang dở của câu vừa sai
  const firsts = new Map(); // mã câu → kết quả lần làm ĐẦU TIÊN trong phiên: null khi đúng, phân phối xác suất khi sai
  const watch = new Map(); // mã câu → { errs, kind }: "retry" làm lại câu cũ, "transfer" câu khác có cùng bẫy
  const newest = () => App.Store.list()[0]?.id;
  let saved = newest();

  const read = (q, raw) => Core.readAnswer(q.type, raw);

  /** Bằng chứng về từng lỗi, lấy từ bài đã làm và từ phiên đang mở (trừ chính câu này). */
  function history(skip) {
    const items = [];
    for (const at of App.Store.list()) {
      for (const qid of Array.isArray(at?.questionIds) ? at.questionIds : []) {
        const q = App.bankById.get(qid);
        if (!q || !MODELS[qid]) continue;
        const g = App.gradeQuestion(q, at.answers?.[qid]);
        const seen = g.answered && g.fraction < 1 ? read(q, at.answers[qid]) : null;
        if (g.answered && (g.fraction === 1 || seen)) items.push({ model: MODELS[qid], observed: seen && seen.value, slack: seen?.slack });
      }
    }
    const hist = Core.historyFrom(items);
    for (const [qid, post] of firsts) if (qid !== skip) Core.addEvidence(hist, MODELS[qid], post);
    return hist;
  }

  /* ---------- Một lượt hỏi ---------- */
  function begin(q, answer) {
    const model = MODELS[q.id];
    const seen = read(q, answer);
    if (!seen) return null;
    const post = Core.diagnose(model, seen.value, history(q.id), seen.slack);
    const s = { q, model, answer, seen, post, start: post, results: [], picked: null, closed: false, fresh: !firsts.has(q.id) };
    if (s.fresh) firsts.set(q.id, post);
    if ((Core.marginals(post)[0]?.p || 0) < Core.P.clue) return null; // không khớp lỗi nào đã biết → để lời giải bình thường, không đoán bừa
    s.pick = Core.picker();
    s.probes = [...new Map(Core.errorsOf(model).map((e) => probeOf(e, s.pick)).map((p) => [p.id, p])).values()];
    ask(s, Core.nextProbe(post, s.probes)?.probe);
    return s.probe ? s : null;
  }

  function ask(s, probe) {
    s.again = !!s.probe && probe?.id === s.probe.id;
    s.probe = probe;
    s.picked = null;
    if (!probe) return;
    s.order = probe.options.map((_, i) => i).sort(() => Math.random() - 0.5);
    if (probe.lines) s.order = [...s.order.filter((i) => i < probe.lines.length), probe.lines.length]; // "không dòng nào" luôn ở cuối
  }

  function choose(s, i) {
    s.picked = i;
    s.post = Core.update(s.post, s.probe, i);
    s.results.push(Core.answered(s.probe, i));
    if (s.fresh) firsts.set(s.q.id, s.post);
    s.more = Core.followUp(s.post, s.probes, s.results, {
      line: () => Core.lineProbe(s.model, s.post, s.seen.value, s.seen.slack),
      again: (e) => Core.renew(s.probe, () => probeOf(e, s.pick)),
    })?.probe;
    s.end = s.more ? null : Core.verdict(s.post, s.results);
    if (s.end?.kind === "found") watch.set(s.q.id, { errs: s.end.errs, kind: "retry", again: watch.get(s.q.id)?.errs });
  }

  /* ---------- Câu khác có cùng bẫy ---------- */
  let byErr = null; // lỗi → các câu mà chỉ riêng lỗi đó đã dẫn tới một đáp án sai
  function sibling(q, errs) {
    if (!byErr) {
      byErr = {};
      for (const [id, m] of Object.entries(MODELS)) for (const h of Core.hypotheses(m)) if (h.errs.length === 1 && h.picks.length) (byErr[h.errs[0]] = byErr[h.errs[0]] || []).push(id);
    }
    const todo = new Set(App.practiceTodo());
    const done = new Set(App.Store.list().flatMap((at) => (Array.isArray(at?.questionIds) ? at.questionIds : [])));
    const rank = (x) => (todo.has(x.id) ? 8 : 0) + (done.has(x.id) ? 0 : 4) + (x.topic === q.topic ? 2 : 0) + (x.difficulty === q.difficulty ? 1 : 0);
    return [...new Set(errs.flatMap((e) => byErr[e] || []))]
      .filter((id) => id !== q.id && !firsts.has(id))
      .map((id) => App.bankById.get(id))
      .filter((x) => x && x.subject === q.subject && x.grade <= q.grade)
      .sort((a, b) => rank(b) - rank(a))[0] || null;
  }

  function goSibling(q, errs) {
    const next = sibling(q, errs);
    if (!next) return;
    const inside = App.practiceTodo().includes(next.id);
    watch.set(next.id, { errs, kind: "transfer" });
    App.practiceGo(next.id);
    if (!inside) App.toast("Đã thêm một câu có cùng bẫy vào bài", "info");
  }

  /* ---------- Vẽ ---------- */
  // Nhân vật: một chiếc lò xo có mắt. Con ngươi nhìn theo thanh trượt của hình (--look).
  const mascot = (mood) => {
    const y = mood === "think" ? 42 : 44.5;
    return `<svg class="dx-pal is-${mood}" viewBox="0 0 56 64" aria-hidden="true">
      <path class="dx-coil" d="M28 2v6l-9 3 18 5-18 5 18 5-9 3v3"/><rect class="dx-mass" x="8" y="31" width="40" height="30" rx="11"/>
      <circle class="dx-eye" cx="21" cy="44" r="5"/><circle class="dx-eye" cx="35" cy="44" r="5"/>
      <g class="dx-pupils"><circle class="dx-pupil" cx="21" cy="${y}" r="2.4"/><circle class="dx-pupil" cx="35" cy="${y}" r="2.4"/></g>
      <path class="dx-mouth" d="${mood === "glad" ? "M23 52q5 4 10 0" : "M25 53h6"}"/></svg>`;
  };
  const fixHtml = (list = []) => list.map((t) => `<p class="dx-fix">${rich(t)}</p>`).join("");
  const headHtml = (mood, say, more) => `<div class="dx-head">${mascot(mood)}<div class="dx-say" tabindex="-1"><p>${rich(say)}</p>${fixHtml(more)}</div></div>`;
  const button = (kind, attr, label) => `<button type="button" class="btn btn-${kind} btn-sm" ${attr}>${label}</button>`;
  const nameOf = (errs) => errs.map((e) => ERRORS[e].name).join("; ");

  /** Dựng lại phép tính dẫn tới đáp án của học sinh, tô chỗ lệch, rồi nói cách sửa. Không dựng được thì trả "". */
  function traceHtml(s, errs) {
    const h = s.model.line && Core.explain(s.model, errs, s.seen.value, s.seen.slack);
    const parts = h && s.model.line((e) => h.errs.includes(e), s.seen.value);
    if (!parts) return "";
    const typed = s.q.type !== "multiple_choice";
    const tile = (p, i) => (typeof p === "string" ? `<span style="--i:${i}">${esc(p)}</span>`
      : p.miss !== undefined ? `<mark class="is-miss" style="--i:${i}">${esc(p.miss)}<span class="sr-only"> (phần bị bỏ sót)</span></mark>`
        : `<mark style="--i:${i}">${esc(p.bad)}<span class="sr-only"> (chỗ lệch)</span></mark>`);
    const exact = !typed || Math.abs(h.value - s.seen.value) < 1e-9;
    const result = typed ? esc(s.answer) : rich(s.q.options[s.seen.value].replace(/\.$/, ""));
    return `<div class="dx-trace"><p>Mình tính thử theo chỗ lệch đó:</p>
      <div class="dx-calc">${parts.map(tile).join("")}<span style="--i:${parts.length}">${exact ? "=" : "≈"}</span><b style="--i:${parts.length + 1}">${result}</b></div>
      <p>${typed ? "Ra đúng con số bạn đã điền." : `Ra đúng phương án ${s.seen.value} bạn đã chọn.`}${parts.some((p) => p.miss !== undefined) ? " Ô nét đứt là phần bị bỏ sót." : ""}</p>
      ${fixHtml(errs.map((e) => ERRORS[e].fix))}</div>`;
  }

  /** Lộ hẳn cách đoán: xác suất của từng lỗi lúc mới thấy đáp án, và sau các câu trả lời. Chỉ hiện khi đã hỏi xong, để không mớm lời. */
  function beliefHtml(s) {
    const was = Object.fromEntries(Core.marginals(s.start).map((m) => [m.err, m.p]));
    const other = (post) => post.find((h) => h.key === Core.OTHER).p;
    const rows = Core.marginals(s.post).filter((m) => m.p >= 0.05 || was[m.err] >= 0.15).slice(0, 3).map((m) => [ERRORS[m.err].name, was[m.err], m.p]);
    rows.push(["nguyên nhân khác", other(s.start), other(s.post)]);
    return `<details class="dx-why"><summary>${TUTOR} đoán bằng cách nào?</summary>
      <p>${TUTOR} giải lại câu này với từng lỗi thường gặp, xem lỗi nào ra đúng đáp án của bạn. Các câu bạn trả lời làm những con số dưới đây thay đổi. Vạch đứng là mức lúc chưa hỏi gì.</p>
      <ul>${rows.map(([name, a, b]) => `<li><span class="dx-who">${rich(name)}</span><span class="dx-meter"><i style="width:${pct(b)}"></i><u style="left:${pct(a)}"></u></span><b>${pct(a)} → ${pct(b)}</b></li>`).join("")}</ul>
      <p>${s.results.some((r) => r.denied || r.setup) ? `Bạn không nhận dòng tính mà ${TUTOR} nghi, nên ${TUTOR} tin bạn hơn các con số này và không kết luận.` : `Chưa thật chắc thì ${TUTOR} hỏi thêm một câu. Vẫn chưa chắc thì ${TUTOR} nói là chưa biết, chứ không đoán bừa.`}</p>
      <p>Đây là ước lượng ban đầu, chưa được kiểm chứng với học sinh thật. Hai lỗi có thể xảy ra cùng lúc nên tổng có thể vượt 100%.</p></details>`;
  }

  function viewOf(s) {
    if (s.picked === null) {
      if (s.probe.lines) return { mood: "think", say: "Mình đoán được một chỗ rồi, nhưng chưa muốn nói bừa. Cho mình hỏi cách bạn đã làm nhé." };
      if (s.results.length) return { mood: "think", say: s.again ? "Vẫn ý lúc nãy, nhưng đổi số khác." : "Thêm một câu nữa thôi." };
      return { mood: "think", say: watch.get(s.q.id)?.kind === "transfer" ? "Chưa đúng rồi. Đoán thử câu nhỏ này, mình xem có phải vẫn chỗ lúc nãy không." : "Chưa đúng rồi. Khoan xem lời giải, đoán thử câu nhỏ này trước nhé." };
    }
    const { right, denied } = s.results[s.results.length - 1];
    if (s.more) return { mood: right ? "glad" : "think", say: right ? "Đúng rồi, chỗ này bạn đã nắm được. Mình hỏi thêm một câu." : "Chỗ này nên xem lại. Mình hỏi thêm một câu để chắc hơn." };
    const { kind, errs } = s.end;
    if (kind === "found") {
      const again = watch.get(s.q.id).again?.some((e) => errs.includes(e));
      const trace = traceHtml(s, errs);
      const firm = Core.marginals(s.post).every((m) => !errs.includes(m.err) || m.p >= Core.P.sure);
      return { mood: "think", say: `${again ? "Vẫn là chỗ lúc nãy" : firm ? "Mình nghĩ chỗ lệch là" : "Có thể chỗ lệch là"}: ${nameOf(errs)}.`, more: trace ? [] : errs.map((e) => ERRORS[e].fix), trace };
    }
    if (kind === "slip") return { mood: "glad", say: "Bạn trả lời đúng phần kiểm tra. Có thể lúc nãy bạn chỉ tính nhầm, thử làm lại xem." };
    if (kind === "setup") return { mood: "glad", say: "Dòng đó đặt đúng rồi. Nếu bạn đã tính như vậy thì chỉ nhầm lúc bấm máy thôi, thử làm lại xem." };
    if (denied) return { mood: "think", say: "Vậy là mình đoán chưa trúng. Mình không biết bạn vướng ở đâu, nên không đoán bừa nữa. Bạn xem lời giải rồi so với cách của mình nhé." };
    if (right && s.again) return { mood: "think", say: "Lần này bạn trả lời đúng, nên mình không còn chắc đó là chỗ vướng. Bạn thử làm lại, hoặc xem lời giải rồi so với cách của mình nhé." };
    return { mood: "think", say: "Mình chưa đoán chắc được bạn vướng ở đâu. Bạn xem lời giải rồi so với cách làm của mình nhé.", more: right || !ERRORS[s.probe.id] ? [] : [ERRORS[s.probe.id].fix] };
  }

  function paint(card, s) {
    const v = viewOf(s);
    const p = s.probe;
    const done = s.picked !== null;
    const option = (i) => {
      const [cls, tag] = !done ? ["", ""] : i === (p.lines ? p.setup : p.ok) ? ["is-ok", "Đúng"] : ["is-bad", "Bạn chọn"];
      const text = !p.lines ? rich(p.options[i]) : p.lines[i] ? esc(p.lines[i]) : "Không dòng nào, hoặc mình không nhớ";
      return `<button type="button" class="dx-opt ${cls}" data-dx-pick="${i}" ${done ? "disabled" : ""}><span${p.lines?.[i] ? ' class="dx-line"' : ""}>${text}</span>${tag ? `<span class="dx-tag">${tag}</span>` : ""}</button>`;
    };
    // Câu "dòng nào": trả lời xong thì chỉ giữ lại dòng đặt đúng. Dòng sai đã được dựng lại ở trên, có tô chỗ lệch.
    const shown = s.order.filter((i) => !done || (p.lines ? i === s.picked && i === p.setup : i === p.ok || i === s.picked));
    card.innerHTML = `${headHtml(v.mood, v.say, v.more)}${v.trace || ""}
      ${shown.length ? `<div class="dx-probe" role="group" aria-label="Câu hỏi của gia sư">
        <p class="dx-ask">${p.lines ? "Dòng nào giống cách bạn vừa tính?" : rich(p.ask)}</p>${p.lines ? "" : '<div class="dx-stage"></div>'}
        <div class="dx-opts${p.lines ? " is-lines" : ""}">${shown.map(option).join("")}</div>
      </div>` : ""}
      ${done && s.end ? beliefHtml(s) : ""}
      <div class="dx-foot">
        ${s.more && done ? button("primary", "data-dx-next", "Câu tiếp theo") : ""}
        ${s.end && done ? button("primary", `data-action="retry-question" data-q="${esc(s.q.id)}"`, "Làm lại câu này") : ""}
        ${done && s.end?.kind === "found" && sibling(s.q, s.end.errs) ? button("secondary", "data-dx-sibling", "Câu khác cùng bẫy") : ""}
        ${button("secondary", "data-dx-reveal", "Xem lời giải")}
      </div>`;
    if (!p.lines) Scenes.mount(card.querySelector(".dx-stage"), p.scene, { seen: done, picked: s.picked, look: (k) => card.style.setProperty("--look", k) });
  }

  /** Giấu mọi dấu vết của đáp án đúng trong thẻ câu hỏi; trả hàm khôi phục. */
  function conceal(article) {
    const hidden = [...article.querySelectorAll(".explain-box, .sa-box.is-key, .opt.is-correct .fa-circle-check")].filter((el) => !el.hidden);
    const marked = [...article.querySelectorAll(".opt.is-correct")];
    hidden.forEach((el) => { el.hidden = true; el.classList.add("dx-hide"); });
    marked.forEach((el) => el.classList.remove("is-correct"));
    return () => {
      hidden.forEach((el) => { el.hidden = false; el.classList.remove("dx-hide"); });
      marked.forEach((el) => el.classList.add("is-correct"));
    };
  }

  function cardAfter(box) {
    const card = document.createElement("section");
    card.className = "dx";
    card.setAttribute("aria-label", `Gia sư ${TUTOR}`);
    box.after(card);
    return card;
  }

  /** Vừa làm đúng một câu đang theo dõi: xác nhận đã tránh được bẫy, hoặc mời thử câu khác. */
  function praise(q, box) {
    const w = watch.get(q.id);
    if (!w) return;
    const moved = w.kind === "transfer";
    const next = !moved && sibling(q, w.errs);
    const card = cardAfter(box);
    card.innerHTML = `${moved ? headHtml("glad", "Câu này có cùng bẫy với câu lúc nãy, và lần này bạn đã tránh được.", [`Bẫy đó là: ${nameOf(w.errs)}.`])
      : headHtml("glad", next ? "Lần này đúng rồi. Thử một câu khác có cùng bẫy để chắc là bạn đã nắm nhé." : "Lần này đúng rồi.", next ? [] : [`Nhớ chỗ lệch lúc nãy: ${nameOf(w.errs)}.`])}
      ${next ? `<div class="dx-foot">${button("primary", "data-dx-sibling", "Câu khác cùng bẫy")}</div>` : ""}`;
    card.querySelector("[data-dx-sibling]")?.addEventListener("click", () => goSibling(q, w.errs));
    card.scrollIntoView({ block: "nearest" });
  }

  function mount() {
    const article = document.querySelector("#practice-stage article[data-qid]");
    const q = App.bankById.get(article?.dataset.qid);
    if (!q || !MODELS[q.id] || article.querySelector(".dx")) return;
    if (saved !== newest()) { // phiên vừa rồi đã được lưu vào lịch sử: đừng tính hai lần
      saved = newest();
      firsts.clear();
      watch.clear();
    }
    const box = article.querySelector(".explain-box");
    if (!box) return void sessions.delete(q.id); // chưa kiểm tra, hoặc vừa bấm làm lại
    if (box.classList.contains("ok")) {
      if (!firsts.has(q.id)) firsts.set(q.id, null);
      return praise(q, box);
    }
    if (!box.classList.contains("bad")) return;
    const answer = q.type === "multiple_choice"
      ? article.querySelector("input[type=radio]:checked")?.value
      : article.querySelector(".sa-box:not(.is-key) .sa-box-value")?.textContent.trim();
    let s = sessions.get(q.id);
    if (!s || s.answer !== answer) {
      s = begin(q, answer);
      if (!s) return;
      sessions.set(q.id, s);
    }
    if (s.closed) return;

    const reveal = conceal(article);
    const card = cardAfter(box);
    paint(card, s);
    card.addEventListener("click", (e) => {
      const { dataset } = e.target.closest("button") || {};
      if (!dataset) return;
      if (dataset.dxPick !== undefined) choose(s, Number(dataset.dxPick));
      else if (dataset.dxNext !== undefined) ask(s, s.more);
      else if (dataset.dxSibling !== undefined) return goSibling(q, s.end.errs);
      else if (dataset.dxReveal !== undefined) {
        s.closed = true;
        reveal();
        card.remove();
        box.tabIndex = -1;
        box.focus({ preventScroll: true });
        return box.scrollIntoView({ block: "nearest" });
      } else return;
      paint(card, s);
      card.querySelector(".dx-say").focus({ preventScroll: true }); // trình đọc màn hình đọc lời gia sư vừa đổi
      card.querySelector(".dx-head").scrollIntoView({ block: "nearest" });
    });
    card.scrollIntoView({ block: "nearest" });
  }

  (window.LabFeatures = window.LabFeatures || {}).diagnose = mount;
})();

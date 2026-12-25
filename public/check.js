/* check.js — "Bắt lỗi AI" (#/check-ai): đọc một lời giải, chỉ ra bước sai đầu tiên hoặc nói mọi bước đều đúng, kèm mức chắc chắn.
 * Nạp lười qua LAZY của app.js, sau p7.js, check-core.js (tính toán) và check-data.js (lời giải mẫu).
 * Lời giải được soạn sẵn, KHÔNG gọi AI. Kết quả lưu trên máy ở labluyen_check_<uid>, không đồng bộ, không gửi đi đâu.
 * Lượt đang làm chỉ nằm trong bộ nhớ của trang: sang trang khác rồi quay lại vẫn còn, tải lại trang thì bắt đầu lượt mới. */
(() => {
  "use strict";
  const P = window.LabP7;
  const Core = window.LabCheckCore;
  const { ITEMS } = window.LabCheckData || {};
  if (!P || !Core || !ITEMS) return;
  const { App, esc } = P;
  const { rich, bankById } = App;

  const POOL = ITEMS.filter((it) => bankById.has(it.id));
  const byId = new Map(POOL.map((it) => [it.id, it]));
  const SUBJ = { Math: "Toán", Physics: "Vật lí" };
  const KEY = () => `labluyen_check_${P.uid()}`;
  const load = () => Core.clean(P.read(KEY(), null), POOL);
  const tagOf = (q) => `${SUBJ[q.subject]} ${q.grade}`;

  let subject = "all";
  let S = null; // { uid, list, i, rows, pick, conf, done }

  /* ---------- Mở đầu ---------- */
  function intro() {
    const log = load();
    const past = Core.summary(Object.values(log.first));
    App.view.innerHTML = `<section class="page page-narrow ck">
      ${App.pageHead("Bắt lỗi AI", "Lời giải nghe trơn tru vẫn có thể sai. Luyện cách kiểm tra trước khi tin.")}
      <div class="ck-panel">
        <ol class="ck-how">
          <li>Đọc lời giải của AI mẫu cho một bài Toán hoặc Vật lí.</li>
          <li>Chạm vào bước sai đầu tiên. Có lời giải đúng hết, đừng nghi ngờ mọi thứ.</li>
          <li>Cho biết bạn chắc tới đâu.</li>
        </ol>
        <div class="chip-row" role="group" aria-label="Chọn môn">${[["all", "Cả hai môn"], ...Object.entries(SUBJ)].map(([k, label]) => `<button type="button" class="chip" data-ck="subject" data-v="${k}" aria-pressed="${k === subject}">${label}</button>`).join("")}</div>
        <button type="button" class="btn btn-primary btn-lg" data-ck="start">Bắt đầu ${Core.ROUND} câu</button>
      </div>
      <p class="ck-note"><b>Bản thử.</b> Lời giải do LabLuyen soạn sẵn để đóng vai AI, không phải câu trả lời của một AI thật. Nội dung chưa được giáo viên duyệt.</p>
      ${past.total ? pastHtml(past) : ""}</section>`;
  }

  const frac = (a, b) => (b ? `${a}/${b}` : "chưa có");
  const pastHtml = (s) => `<section class="ck-past" aria-labelledby="ck-past-h"><h2 id="ck-past-h">Từ trước tới nay</h2>
    <dl><div><dt>Lời giải sai mà bạn nhận ra</dt><dd>${frac(s.caught, s.wrong)}</dd></div>
      <div><dt>Lời giải đúng mà bạn tin</dt><dd>${frac(s.trusted, s.right)}</dd></div>
      <div><dt>Phán đoán đúng khi chọn "Rất chắc"</dt><dd>${frac(s.conf[2].ok, s.conf[2].n)}</dd></div></dl>
    <p>Chỉ tính lần đầu gặp mỗi câu.${s.total < 20 ? " Còn ít câu nên các con số này dễ thay đổi." : ""} Lưu trên máy này, không gửi đi đâu.</p></section>`;

  function start() {
    const log = load();
    const grade = P.Profile.get()?.grade || 12;
    const items = POOL.filter((it) => subject === "all" || bankById.get(it.id).subject === subject);
    S = { uid: P.uid(), list: Core.round(items, { seen: log.seen, fits: (it) => bankById.get(it.id).grade <= grade }), i: 0, rows: [], pick: null, conf: null, done: false };
    task();
  }

  /* ---------- Một câu ---------- */
  const optionsHtml = (q) => (q.options ? `<ul class="ck-options">${Object.entries(q.options).map(([k, v]) => `<li><b>${k}.</b> <span>${rich(v)}</span></li>`).join("")}</ul>` : "");

  function task() {
    const row = S.list[S.i];
    const it = byId.get(row.id);
    const q = bankById.get(row.id);
    App.view.innerHTML = `<section class="page ck">
      <div class="ck-top"><button type="button" class="btn btn-ghost btn-sm" data-ck="quit">Thoát</button>
        <h1 tabindex="-1">Câu ${S.i + 1} / ${S.list.length}</h1>
        <span class="ck-track" aria-hidden="true">${S.list.map((_, i) => `<i class="${i < S.i ? "is-done" : i === S.i ? "is-now" : ""}"></i>`).join("")}</span></div>
      <div class="ck-cols">
        <article class="ck-q" aria-label="Đề bài"><p class="ck-tag">${tagOf(q)}</p><div class="ck-stem">${rich(q.questionText)}</div>${optionsHtml(q)}</article>
        <div class="ck-work">${S.done ? resultHtml(it, q, S.rows[S.i]) : formHtml(it, row)}</div>
      </div></section>`;
  }

  function formHtml(it, row) {
    const steps = Core.stepsOf(it, row.flaw);
    const radio = (name, v, on) => `<input type="radio" name="${name}" value="${v}" ${on ? "checked" : ""}>`;
    return `<form data-ck="form" novalidate>
      <fieldset class="ck-steps"><legend>AI mẫu giải như sau. Bước nào sai đầu tiên?</legend>
        ${steps.map((t, i) => `<label class="ck-step">${radio("ck-pick", i, S.pick === i)}<span class="ck-no" aria-hidden="true">${i + 1}</span><span class="ck-tx"><span class="sr-only">Bước ${i + 1}: </span>${rich(t)}</span></label>`).join("")}
        <label class="ck-step is-all">${radio("ck-pick", -1, S.pick === -1)}<span class="ck-no" aria-hidden="true">✓</span><span class="ck-tx">Mọi bước đều đúng</span></label></fieldset>
      <fieldset class="ck-conf"><legend>Bạn chắc tới đâu?</legend><div>${Core.CONF.map((c, i) => `<label>${radio("ck-conf", i, S.conf === i)}<span>${c}</span></label>`).join("")}</div></fieldset>
      <p class="ck-need" role="alert"></p>
      <button type="submit" class="btn btn-primary btn-lg">Chốt</button></form>`;
  }

  const VERDICT = {
    hit: () => ["ok", "Bạn bắt đúng chỗ sai."],
    near: (r) => ["half", `Lời giải có sai thật, nhưng sai từ bước ${r.at + 1}.`],
    missed: (r) => ["bad", `Lời giải này sai ở bước ${r.at + 1}.`],
    trusted: () => ["ok", "Bạn tin đúng: lời giải này không sai bước nào."],
    doubted: (r) => ["bad", `Lời giải này đúng hết, kể cả bước ${r.pick + 1}.`],
  };

  function resultHtml(it, q, row) {
    const [tone, say] = VERDICT[Core.outcome(row)](row);
    const flaw = Core.flawOf(it, row.flaw);
    const steps = Core.stepsOf(it, row.flaw);
    const step = (t, i) => {
      const tags = [i === row.at && '<span class="ck-chip is-bad">Bước sai</span>', i === row.pick && '<span class="ck-chip">Bạn chọn</span>'].filter(Boolean).join("");
      return `<li class="ck-step ${i === row.at ? "is-flaw" : ""}"><span class="ck-no" aria-hidden="true">${i + 1}</span><div class="ck-tx">${tags ? `<p class="ck-chips">${tags}</p>` : ""}<div>${rich(t)}</div>
        ${i === row.at ? `<div class="ck-fix"><p>${rich(flaw.why)}</p><p><b>Sửa lại:</b> ${rich(Core.stepsOf(it)[i])}</p></div>` : ""}</div></li>`;
    };
    const last = S.i === S.list.length - 1;
    return `<div class="ck-verdict is-${tone}" tabindex="-1"><p>${say}</p></div>
      <ol class="ck-steps">${steps.map(step).join("")}</ol>
      ${flaw ? `<div class="ck-tip"><h2>Cách phát hiện nhanh</h2><p>${rich(flaw.tip)}</p></div>` : ""}
      <details class="ck-more"><summary>Lời giải trong ngân hàng câu hỏi</summary><p>${rich(q.explanation || "")}</p></details>
      <button type="button" class="btn btn-primary btn-lg" data-ck="next">${last ? "Xem kết quả" : "Câu tiếp theo"}</button>`;
  }

  function submit(form) {
    const val = (name) => { const el = form.querySelector(`input[name="${name}"]:checked`); return el ? Number(el.value) : null; };
    S.pick = val("ck-pick");
    S.conf = val("ck-conf");
    const need = S.pick === null ? ["ck-pick", 'Hãy chọn một bước, hoặc "Mọi bước đều đúng".'] : S.conf === null ? ["ck-conf", "Hãy chọn mức chắc chắn."] : null;
    if (need) {
      form.querySelector(".ck-need").textContent = need[1];
      return form.querySelector(`input[name="${need[0]}"]`).focus();
    }
    const row = { ...S.list[S.i], pick: S.pick, conf: S.conf };
    S.rows.push(row);
    P.write(KEY(), Core.record(load(), row));
    S.done = true;
    task();
    const v = App.view.querySelector(".ck-verdict");
    v.focus({ preventScroll: true });
    v.scrollIntoView({ block: "nearest" });
  }

  function next() {
    S.i++;
    Object.assign(S, { pick: null, conf: null, done: false });
    if (S.i < S.list.length) task();
    else result();
    window.scrollTo(0, 0);
    App.view.querySelector("h1").focus({ preventScroll: true });
  }

  /* ---------- Hết lượt ---------- */
  const ADVICE = {
    sure: ["Có lần bạn rất chắc mà vẫn nhầm", 'Lần sau, trước khi chọn "Rất chắc", hãy thử lại một bước bằng cách khác: thay số ngược lại hoặc xem đơn vị.'],
    missed: ["Bạn đã tin một lời giải sai", "Lần sau, hãy xem dữ kiện nào của đề chưa được dùng tới, rồi thử lại kết quả cuối."],
    doubted: ["Bạn đã nghi một lời giải đúng", "Khi thấy một bước đáng ngờ, hãy tự tính lại đúng bước đó. Khớp thì tin và đi tiếp."],
    near: ["Bạn biết lời giải sai, nhưng chưa chỉ đúng bước", "Lần sau, hãy đi từ trên xuống và dừng ở bước đầu tiên không khớp với bước trước nó."],
    clean: ["Lượt này bạn phán đoán đúng cả", "Thử lượt mới: các câu sẽ khác, và số lời giải sai cũng thay đổi."],
  };
  const LINE = { hit: "Lời giải sai, bạn bắt đúng bước", near: "Lời giải sai, bạn chọn nhầm bước", missed: "Lời giải sai, bạn đã tin", trusted: "Lời giải đúng, bạn đã tin", doubted: "Lời giải đúng, bạn đã nghi" };

  function result() {
    const s = Core.summary(S.rows);
    const [title, tip] = ADVICE[Core.advice(s)];
    const row = (label, list, good, note) => `<div class="ck-row"><h3>${label}</h3><span class="ck-pips" aria-hidden="true">${list.map((r) => `<i class="${Core.judged(r) ? "is-ok" : ""}"></i>`).join("")}</span><p>${good}${note ? ` ${note}` : ""}</p></div>`;
    App.view.innerHTML = `<section class="page page-narrow ck">
      <header class="page-head"><div class="page-head-t"><h1 class="page-title" tabindex="-1">${title}</h1><p class="page-lead">${tip}</p></div></header>
      <div class="ck-panel">
        ${row("Lời giải sai", S.rows.filter((r) => r.at >= 0), `Bạn nhận ra ${s.caught}/${s.wrong}.`, `Chỉ đúng bước sai ${s.hit}/${s.wrong}.`)}
        ${row("Lời giải đúng", S.rows.filter((r) => r.at < 0), `Bạn tin ${s.trusted}/${s.right}.`)}
        <div class="ck-row is-conf"><h3>Mức chắc chắn</h3><ul>${Core.CONF.map((c, i) => `<li>${c}: ${s.conf[i].n ? `đúng ${s.conf[i].ok}/${s.conf[i].n}` : "không chọn lần nào"}</li>`).join("")}</ul></div>
      </div>
      <ol class="ck-list">${S.rows.map((r) => { const q = bankById.get(r.id); return `<li class="${Core.judged(r) ? "is-ok" : "is-bad"}"><span>${rich(q.questionText)}</span><small>${tagOf(q)} · ${LINE[Core.outcome(r)]} · ${Core.CONF[r.conf]}</small></li>`; }).join("")}</ol>
      <div class="ck-foot"><button type="button" class="btn btn-primary btn-lg" data-ck="start">Lượt mới</button><button type="button" class="btn btn-secondary btn-lg" data-ck="quit">Kết thúc</button></div>
      <p class="ck-note">Một lượt chỉ có ${S.rows.length} câu, chưa đủ để kết luận về khả năng của bạn.</p></section>`;
  }

  /* ---------- Sự kiện ---------- */
  const here = () => document.body.dataset.view === "check-ai";
  App.view.addEventListener("click", (e) => {
    const b = here() && e.target.closest("button[data-ck]");
    if (!b) return;
    const act = b.dataset.ck;
    if (act === "subject") {
      subject = b.dataset.v;
      App.view.querySelectorAll('[data-ck="subject"]').forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    } else if (act === "next") next();
    else if (act === "start" || act === "quit") {
      if (act === "start") start();
      else { S = null; intro(); }
      window.scrollTo(0, 0);
      const h = App.view.querySelector("h1");
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  });
  App.view.addEventListener("submit", (e) => { if (here() && e.target.dataset.ck === "form") { e.preventDefault(); submit(e.target); } });
  App.view.addEventListener("change", (e) => { // giữ lựa chọn khi sang trang khác rồi quay lại
    if (!here() || !S || !/^ck-/.test(e.target.name || "")) return;
    S[e.target.name === "ck-pick" ? "pick" : "conf"] = Number(e.target.value);
    App.view.querySelector(".ck-need").textContent = "";
  });

  (window.LabFeatures = window.LabFeatures || {})["check-ai"] = () => {
    if (S && S.uid !== P.uid()) S = null; // đổi tài khoản giữa lượt: không ghi lẫn
    if (!S) intro();
    else if (S.i < S.list.length) task();
    else result();
  };
})();

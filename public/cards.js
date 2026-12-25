/* cards.js — P7·M3.2: Thẻ ghi nhớ (#/flashcards) với lặp lại ngắt quãng SM-2 chạy hoàn toàn ở máy.
 * SM-2 là bản cổng sang JS của lib/analytics/sm2.ts (cùng hằng số; có test so khớp trên 20 chuỗi đánh giá).
 * Dữ liệu: labluyen_cards_<uid> = { v:1, cards:{[id]:{front,back,src,ef,interval,reps,due,lapses}}, daily:{day,new,review} }. */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P) return;
  const { App, esc, ICON, Cards } = P;

  /* ====================== SM-2 (hàm thuần) ====================== */
  const SM2 = { INITIAL_EF: 2.5, MIN_EF: 1.3, FIRST: 1, SECOND: 6, MAX: 365, PASS: 3 };
  const RATINGS = [
    { key: "again", label: "Lại", q: 1, hint: "Chưa nhớ" },
    { key: "hard", label: "Khó", q: 3, hint: "Nhớ nhưng khó" },
    { key: "good", label: "Được", q: 4, hint: "Nhớ được" },
    { key: "easy", label: "Dễ", q: 5, hint: "Nhớ rất dễ" },
  ];
  /** Cùng công thức với sm2Next trong lib/analytics/sm2.ts. */
  function sm2Next(prev, quality) {
    if (quality < SM2.PASS) return { intervalDays: SM2.FIRST, easeFactor: prev.easeFactor, repetitions: 0 };
    let intervalDays;
    if (prev.repetitions === 0) intervalDays = SM2.FIRST;
    else if (prev.repetitions === 1) intervalDays = SM2.SECOND;
    else intervalDays = Math.round(Math.max(prev.intervalDays, 1) * prev.easeFactor);
    const delta = 5 - quality;
    const easeFactor = Math.max(SM2.MIN_EF, prev.easeFactor + 0.1 - delta * (0.08 + delta * 0.02));
    return { intervalDays: Math.min(intervalDays, SM2.MAX), easeFactor: Math.round(easeFactor * 100) / 100, repetitions: prev.repetitions + 1 };
  }
  /** Áp một lần đánh giá lên thẻ; today là khóa ngày "YYYY-MM-DD". */
  function review(card, quality, today) {
    const n = sm2Next({ intervalDays: card.interval, easeFactor: card.ef, repetitions: card.reps }, quality);
    return { ...card, ef: n.easeFactor, interval: n.intervalDays, reps: n.repetitions, due: P.shiftDay(today, n.intervalDays), lapses: card.lapses + (quality < SM2.PASS ? 1 : 0) };
  }
  const isNew = (c) => c.reps === 0 && c.interval === 0;
  /** Hàng đợi một phiên: thẻ đến hạn (không mới) tối đa còn lại trong ngày + thẻ mới tối đa còn lại trong ngày. */
  function buildQueue(cards, daily, limits, today) {
    const d = daily.day === today ? daily : { day: today, new: 0, review: 0 };
    const ids = Object.keys(cards);
    const due = ids.filter((id) => !isNew(cards[id]) && cards[id].due <= today).sort((a, b) => cards[a].due.localeCompare(cards[b].due));
    const fresh = ids.filter((id) => isNew(cards[id]));
    return { due: due.slice(0, Math.max(0, limits.review - d.review)), fresh: fresh.slice(0, Math.max(0, limits.new - d.new)), dueTotal: due.length, freshTotal: fresh.length };
  }
  P.Sm2 = { sm2Next, review, buildQueue, isNew, RATINGS, SM2 };

  /* ====================== DỮ LIỆU ====================== */
  const LIM_KEY = "labluyen_cards_limits"; // {new, review} — cài đặt chung, không gắn uid
  const limits = () => {
    const l = P.read(LIM_KEY, null);
    const n = (x, d, max) => Math.min(max, Math.max(0, Math.floor(Number(x)))) || d;
    return { new: n(l && l.new, 10, 100), review: n(l && l.review, 50, 500) };
  };
  const store = () => Cards.load();
  const putCard = (st, id, card) => { st.cards[id] = Cards.clean(card); };
  const newId = () => `u:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const today = () => P.dayKey();
  const rich = (s) => App.rich(String(s || "")).replace(/\n/g, "<br>");

  function importMistakes() {
    const st = store();
    let added = 0;
    P.Mistakes.unmastered().forEach((m) => {
      const id = `q:${m.id}`;
      if (st.cards[id] || Object.keys(st.cards).length >= P.CARD_CAP) return;
      const q = m.q;
      const stemText = String(q.questionText || "").replace(/\{\{n\}\}/g, "…").trim();
      putCard(st, id, { front: stemText.length > 300 ? `${stemText.slice(0, 300)}…` : stemText, back: `${P.correctText(q)}${q.explanation ? `\n\n${q.explanation}` : ""}`, src: "mistake", due: today() });
      added++;
    });
    Cards.save(st);
    return added;
  }
  const aiQuizzes = () => { const r = P.read(`labluyen_aiquiz_${P.uid()}`, []); return Array.isArray(r) ? r.filter((q) => P.isObj(q) && Array.isArray(q.keyPoints) && q.keyPoints.length) : []; };
  function importKeyPoints(quizId) {
    const quiz = aiQuizzes().find((q) => q.id === quizId);
    if (!quiz) return 0;
    const st = store();
    let added = 0;
    quiz.keyPoints.slice(0, 20).forEach((k, i) => {
      const id = `k:${String(quiz.id).slice(0, 40)}:${i}`;
      if (typeof k !== "string" || st.cards[id] || Object.keys(st.cards).length >= P.CARD_CAP) return;
      putCard(st, id, { front: `Nhớ lại ý chính số ${i + 1} của bài “${String(quiz.title || "Quiz AI").slice(0, 60)}”`, back: k, src: "keypoint", due: today() });
      added++;
    });
    Cards.save(st);
    return added;
  }

  /* ====================== GIAO DIỆN ====================== */
  let S = null; // phiên đang chạy
  const SRC = { mistake: "Sổ tay lỗi sai", keypoint: "Ý chính Quiz AI", own: "Tự tạo" };
  const hasEnglish = (t) => /[A-Za-z]{3,}/.test(t) && !/[\u00C0-\u1EF9]/.test(t);
  const ttsOK = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const speak = (t) => {
    if (!ttsOK()) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(t).replace(/\s+/g, " ").slice(0, 400));
    u.lang = "en-US";
    speechSynthesis.speak(u);
  };

  // Thẻ mẫu để thử lật, không lưu lại
  const DEMO = ["<b>Đạo hàm của sin x là gì?</b><small>Bấm để lật thẻ</small>", "<b>cos x</b><small>Bấm để lật lại</small>"];
  let demoSide = 0;

  function home(msg = "") {
    demoSide = 0;
    const st = store();
    const total = Object.keys(st.cards).length;
    const lim = limits();
    const q = buildQueue(st.cards, st.daily, lim, today());
    const sessionN = q.due.length + q.fresh.length;
    const quizzes = aiQuizzes();
    const openM = P.Mistakes.unmastered().length;
    App.view.innerHTML = `<section class="page p7-cards-page" data-p7-cards>
      ${App.pageHead("Thẻ ghi nhớ", "Ôn đúng lúc sắp quên. Thẻ lưu trên thiết bị này, đồng bộ khi bạn đăng nhập.")}
      <p class="p7-note-info" role="status" aria-live="polite" ${msg ? "" : "hidden"}>${esc(msg)}</p>
      ${total
        ? `<ul class="st-facts"><li><b>${q.dueTotal}</b><span>thẻ đến hạn hôm nay</span></li><li><b>${q.freshTotal}</b><span>thẻ mới</span></li><li><b>${total}</b><span>thẻ tất cả</span></li></ul>
      <div class="p7-gap-top">${sessionN ? `<button type="button" class="btn btn-primary btn-lg" data-c="start">${ICON.play}Bắt đầu ôn ${sessionN} thẻ</button>` : `<h2 class="p7-h3">Hôm nay bạn đã ôn xong</h2><p class="p7-muted">Quay lại vào ngày mai, hoặc thêm thẻ mới bên dưới.</p>`}</div>`
        : `<div class="fl-intro"><button type="button" class="fl-demo" data-c="demo" aria-live="polite">${DEMO[0]}</button>
        <div><h2>Nhớ trước, lật sau</h2><p>Tự trả lời trong đầu rồi mới lật thẻ. Thẻ nào nhớ rõ thì lâu sau mới gặp lại, thẻ nào quên thì gặp lại sớm.</p>
        ${openM ? `<button type="button" class="btn btn-primary" data-c="imp-mistakes">Tạo thẻ từ ${openM} câu chưa thuộc</button>` : `<a class="btn btn-primary" href="#/bank">Làm bài để có câu đưa vào thẻ</a>`}</div></div>`}
      <div class="p7-grid p7-grid-2 p7-gap-top">
        <section class="p7-card" aria-labelledby="p7c-add"><h2 class="p7-h3" id="p7c-add">${total ? "Thêm thẻ" : "Hoặc tự viết thẻ đầu tiên"}</h2>
          ${total ? `<div class="p7-addrow"><button type="button" class="btn btn-secondary" data-c="imp-mistakes" ${openM ? "" : "disabled"}>${ICON.book}Từ sổ tay lỗi sai (${openM} câu chưa thuộc)</button></div>` : ""}
          ${quizzes.length ? `<div class="p7-addrow"><label class="p7-sr" for="p7c-quiz">Chọn bài Quiz AI</label><select id="p7c-quiz" class="field">${quizzes.map((z) => `<option value="${esc(z.id)}">${esc(z.title || "Quiz AI")} (${z.keyPoints.length} ý)</option>`).join("")}</select>
            <button type="button" class="btn btn-secondary" data-c="imp-keypoints">Thêm ý chính</button></div>` : ""}
          <form class="p7-ownform" data-c="own" novalidate>${total ? '<h3 class="p7-label">Tự viết thẻ</h3>' : ""}<p class="p7-muted">Có thể viết công thức LaTeX giữa hai dấu đô la.</p>
            <label class="p7-sr" for="p7c-front">Mặt trước</label><textarea id="p7c-front" class="field p7-textarea" rows="2" maxlength="600" placeholder="Mặt trước (câu hỏi / thuật ngữ)"></textarea>
            <label class="p7-sr" for="p7c-back">Mặt sau</label><textarea id="p7c-back" class="field p7-textarea" rows="2" maxlength="1200" placeholder="Mặt sau (đáp án / giải thích)"></textarea>
            <button type="submit" class="btn btn-primary">${ICON.plus}Thêm thẻ</button></form></section>
        <details class="p7-card fl-set"><summary>Giới hạn mỗi ngày và phím tắt</summary>
          <label class="p7-label" for="p7c-lnew">Thẻ mới tối đa</label><select id="p7c-lnew" class="field p7-input" data-c="limit" data-k="new">${[5, 10, 15, 20, 30].map((n) => `<option ${n === lim.new ? "selected" : ""}>${n}</option>`).join("")}</select>
          <label class="p7-label" for="p7c-lrev">Thẻ ôn lại tối đa</label><select id="p7c-lrev" class="field p7-input" data-c="limit" data-k="review">${[20, 50, 100, 200].map((n) => `<option ${n === lim.review ? "selected" : ""}>${n}</option>`).join("")}</select>
          <p class="p7-muted">Phím tắt khi ôn: phím cách để lật thẻ; 1, 2, 3, 4 để chọn Lại, Khó, Được, Dễ.</p></details></div>
      ${total ? `<details class="p7-card p7-gap-top"><summary>Danh sách thẻ (${total})</summary><ul class="p7-cardlist">${Object.keys(st.cards).slice(0, 200).map((id) => { const c = st.cards[id]; return `<li><div><span class="p7-tag">${esc(SRC[c.src] || SRC.own)}</span> <span class="p7-tag">${isNew(c) ? "Mới" : `Ôn ${c.due}`}</span><p>${rich(c.front.length > 160 ? `${c.front.slice(0, 160)}…` : c.front)}</p></div><button type="button" class="btn btn-ghost btn-sm" data-c="del" data-id="${esc(id)}" aria-label="Xóa thẻ">${ICON.trash}Xóa</button></li>`; }).join("")}</ul></details>` : ""}</section>`;
  }

  function startSession() {
    const st = store();
    const q = buildQueue(st.cards, st.daily, limits(), today());
    const queue = [...q.due, ...q.fresh];
    if (!queue.length) return home("Hôm nay bạn không còn thẻ nào cần ôn.");
    S = { queue, total: queue.length, done: 0, reviewed: 0, remembered: 0, flipped: false, next: [], results: {} };
    showCard();
  }
  function showCard() {
    const st = store();
    const id = S.queue[0];
    const card = st.cards[id];
    if (!card) { S.queue.shift(); return S.queue.length ? showCard() : finish(); }
    S.flipped = false;
    const pct = Math.round((S.done / S.total) * 100);
    App.view.innerHTML = `<section class="p7-page p7-study" data-p7-cards><div class="p7-study-top"><a href="#/flashcards" class="p7-crumbs" data-c="quit">← Thoát</a>
        <div class="p7-bar-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${S.total}" aria-valuenow="${S.done}" aria-label="Tiến độ phiên ôn"><span style="width:${pct}%"></span></div><span class="p7-muted">${S.done}/${S.total}</span></div>
      <div class="p7-flip" id="p7c-card"><button type="button" class="p7-flip-in" data-c="flip" aria-pressed="false" aria-label="Thẻ ghi nhớ. Bấm hoặc nhấn Space để lật">
        <span class="p7-face p7-front"><small>${esc(SRC[card.src] || SRC.own)}${isNew(card) ? " · thẻ mới" : ""}</small><span class="p7-ctext">${rich(card.front)}</span></span>
        <span class="p7-face p7-back" aria-hidden="true"><small>Đáp án</small><span class="p7-ctext">${rich(card.back)}</span></span></button></div>
      ${ttsOK() && hasEnglish(card.front + card.back) ? `<button type="button" class="btn btn-ghost btn-sm" data-c="speak">🔊 Đọc to</button>` : ""}
      <div class="p7-rate" id="p7c-rate" role="group" aria-label="Bạn nhớ thẻ này thế nào?" hidden>${RATINGS.map((r, i) => `<button type="button" class="btn btn-secondary p7-r-${r.key}" data-c="rate" data-q="${r.q}"><b>${i + 1}</b> ${r.label}<small>${r.hint}</small></button>`).join("")}</div>
      <p class="p7-muted p7-center" id="p7c-tip">Nhớ câu trả lời trong đầu rồi bấm vào thẻ (hoặc Space) để lật.</p></section>`;
    document.querySelector(".p7-flip-in").focus();
  }
  function flip() {
    if (!S || S.flipped) return;
    S.flipped = true;
    const b = document.querySelector(".p7-flip-in");
    document.getElementById("p7c-card").classList.add("is-flipped");
    b.setAttribute("aria-pressed", "true");
    b.querySelector(".p7-back").removeAttribute("aria-hidden");
    b.querySelector(".p7-front").setAttribute("aria-hidden", "true");
    document.getElementById("p7c-rate").hidden = false;
    document.getElementById("p7c-tip").hidden = true;
    P.live("Đáp án: " + (b.querySelector(".p7-back .p7-ctext").textContent || ""));
  }
  function rate(q) {
    if (!S || !S.flipped) return;
    const st = store();
    const id = S.queue.shift();
    const card = st.cards[id];
    if (!card) return showCard();
    const wasNew = isNew(card);
    st.cards[id] = Cards.clean(review(card, q, today()));
    const d = st.daily.day === today() ? st.daily : { day: today(), new: 0, review: 0 };
    if (!S.results[id]) { // chỉ lần đánh giá đầu tiên trong phiên tính vào giới hạn ngày
      S.results[id] = q;
      if (wasNew) d.new += 1; else d.review += 1;
      S.reviewed += 1;
      if (q >= SM2.PASS) S.remembered += 1;
    }
    st.daily = d;
    Cards.save(st);
    if (q < SM2.PASS) S.queue.splice(Math.min(3, S.queue.length), 0, id); // "Lại": gặp lại sau vài thẻ
    else S.done += 1;
    S.queue.length ? showCard() : finish();
  }
  function finish() {
    const st = store();
    const ids = Object.keys(S.results);
    const nextDue = ids.map((id) => st.cards[id] && st.cards[id].due).filter(Boolean).sort()[0];
    const rate = S.reviewed ? Math.round((S.remembered / S.reviewed) * 100) : 0;
    const reviewed = S.reviewed;
    if (reviewed && window.LabGame) window.LabGame.noteEvent({ type: "cards", count: reviewed, id: `s${Date.now()}` });
    S = null;
    App.view.innerHTML = `<section class="p7-page" data-p7-cards><h1 class="p7-h1" tabindex="-1" id="p7c-done">Hoàn thành phiên ôn!</h1>
      <div class="p7-stats" role="list"><div class="p7-stat" role="listitem"><b>${reviewed}</b><span>Thẻ đã ôn</span></div><div class="p7-stat" role="listitem"><b>${rate}%</b><span>Tỉ lệ nhớ</span></div><div class="p7-stat" role="listitem"><b>${nextDue ? esc(nextDue.split("-").reverse().join("/")) : "—"}</b><span>Ngày ôn kế tiếp</span></div></div>
      <div class="p7-actions p7-left"><a class="btn btn-primary" href="#/flashcards" data-c="again">Về trang thẻ</a><a class="btn btn-secondary" href="#/">Trang chủ</a></div></section>`;
    document.getElementById("p7c-done")?.focus();
  }

  /* ---------- Sự kiện ---------- */
  function onClick(e) {
    const b = e.target.closest("[data-c]");
    if (!b || !document.querySelector("[data-p7-cards]")) return;
    const c = b.dataset.c;
    if (c === "demo") { demoSide = 1 - demoSide; b.innerHTML = DEMO[demoSide]; }
    else if (c === "start") startSession();
    else if (c === "flip") flip();
    else if (c === "rate") rate(Number(b.dataset.q));
    else if (c === "quit") { S = null; if (ttsOK()) speechSynthesis.cancel(); }
    else if (c === "speak") { const cd = store().cards[S && S.queue[0]]; if (cd) speak(S.flipped ? `${cd.front}. ${cd.back}` : cd.front); }
    else if (c === "imp-mistakes") { const n = importMistakes(); home(n ? `Đã thêm ${n} thẻ từ sổ tay lỗi sai.` : "Không có thẻ mới (các câu này đã có thẻ)."); }
    else if (c === "imp-keypoints") { const n = importKeyPoints(document.getElementById("p7c-quiz").value); home(n ? `Đã thêm ${n} thẻ từ ý chính.` : "Không có thẻ mới (đã thêm trước đó)."); }
    else if (c === "del") { const st = store(); delete st.cards[b.dataset.id]; Cards.save(st); home("Đã xóa thẻ."); }
  }
  document.addEventListener("click", onClick);
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest('form[data-c="own"]');
    if (!f) return;
    e.preventDefault();
    const front = f.querySelector("#p7c-front").value.trim();
    const back = f.querySelector("#p7c-back").value.trim();
    if (!front || !back) return home("Hãy nhập cả mặt trước và mặt sau.");
    const st = store();
    if (Object.values(st.cards).some((c) => c.front === front && c.back === back)) return home("Thẻ này đã có (chặn trùng).");
    if (Object.keys(st.cards).length >= P.CARD_CAP) return home(`Đã đạt tối đa ${P.CARD_CAP} thẻ.`);
    putCard(st, newId(), { front, back, src: "own", due: today() });
    Cards.save(st);
    home("Đã thêm thẻ.");
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.c === "limit") { const l = limits(); l[t.dataset.k] = Number(t.value); P.write(LIM_KEY, l); home("Đã lưu giới hạn."); }
  });
  document.addEventListener("keydown", (e) => {
    if (!S || !document.querySelector(".p7-study") || P.typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " || e.key === "Enter") { if (!S.flipped) { e.preventDefault(); flip(); } }
    else if (/^[1-4]$/.test(e.key) && S.flipped) { e.preventDefault(); rate(RATINGS[Number(e.key) - 1].q); }
  });

  window.LabFeatures = Object.assign(window.LabFeatures || {}, {
    flashcards() {
      S = null;
      home();
    },
  });
})();

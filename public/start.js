/* start.js — câu đầu tiên của người mới, làm được ngay ở trang chủ (app.js gọi LabFeatures.firstQuestion khi chưa có dấu vết học).
 * Câu hỏi, đáp án và lời giải lấy nguyên từ ngân hàng (bankById). Tệp này chỉ thêm một hình kéo được cho mỗi câu:
 *   FIGS[id] = { try: lời mời, max, at: giá trị ban đầu, box: [y, cao] phần khung vẽ được dùng (rộng 320), draw(v) → SVG, say(v) → câu mô tả đọc được }
 * Hình cho thấy hiện tượng, không nói phương án nào đúng. Trả lời xong thì hình tự chạy một lượt. */
(() => {
  "use strict";
  const App = window.LabApp;
  if (!App) return;
  const { esc, rich, bankById, subjOf } = App;
  const W = 320;
  const f1 = (v) => +v.toFixed(1);
  const num = (v) => String(+v.toFixed(2)).replace(".", ",").replace("-", "−");
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const line = (x1, y1, x2, y2, c) => `<path class="${c}" d="M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}"/>`;
  const dot = (x, y, r, c) => `<circle class="${c}" cx="${f1(x)}" cy="${f1(y)}" r="${r}"/>`;
  const text = (x, y, s, c = "", a = "middle") => `<text class="${c}" x="${f1(x)}" y="${f1(y)}" text-anchor="${a}">${s}</text>`;

  /* ---------- Vật lí: xe tăng tốc, mỗi giây để lại một vạch ---------- */
  const V0 = 10, ACC = 4;
  const run = (t) => V0 * t + (ACC * t * t) / 2;
  const carX = (t) => 26 + run(t) * 3.35;
  const car = {
    try: "Kéo để cho xe chạy, rồi nhìn các vạch xe để lại sau mỗi giây.",
    box: [66, 86], max: 4, step: 0.1, at: 0,
    draw: (t) => {
      const full = Math.floor(t + 1e-6);
      return line(10, 112, 310, 112, "ax") +
        seq(full + 1, (i) => line(carX(i), 106, carX(i), 122, "tick")) +
        seq(full, (i) => text((carX(i) + carX(i + 1)) / 2, 142, `${run(i + 1) - run(i)} m`, "b")) +
        `<g transform="translate(${f1(carX(t) - 18)} 78)"><path class="fill" d="M0 24V15q0-4 5-5l5-8q1-2 4-2h9q3 0 5 3l5 7q5 1 5 5v9z"/><path class="glass" d="M12 9l3-5h7l4 5z"/><circle class="wheel" cx="9" cy="26" r="5.5"/><circle class="wheel" cx="29" cy="26" r="5.5"/></g>`;
    },
    say: (t) => { const n = Math.floor(t + 1e-6); return n ? `Sau ${n} giây, mỗi giây xe đi thêm được: ${Array.from({ length: n }, (_, i) => `${run(i + 1) - run(i)} m`).join(", ")}.` : "Xe đang ở vạch đầu tiên."; },
  };

  /* ---------- Toán: điểm chạy trên parabol y = x² − 4x + 3 ---------- */
  const par = (x) => x * x - 4 * x + 3;
  const px = (x) => 60 + x * 50;
  const py = (y) => 118 - y * 21;
  const parabola = {
    try: "Kéo điểm M dọc đường cong và tìm chỗ thấp nhất.",
    box: [0, 168], max: 4.5, min: -0.5, step: 0.25, at: 0,
    draw: (x) => line(14, py(0), 306, py(0), "ax") + line(px(0), 6, px(0), 164, "ax") +
      seq(4, (i) => line(px(i + 1), py(0) - 3, px(i + 1), py(0) + 3, "ax") + text(px(i + 1), py(0) + 16, i + 1, "s")) +
      `<path class="ln" d="M${Array.from({ length: 41 }, (_, i) => { const u = -0.5 + i / 8; return `${f1(px(u))} ${f1(py(par(u)))}`; }).join("L")}"/>` +
      line(px(x), py(0), px(x), py(par(x)), "dash") + dot(px(x), py(par(x)), 7, "pt") +
      text(px(x) + (x >= 3 ? -14 : 12), Math.max(16, py(par(x)) + (par(x) < 0 ? 22 : -8)), `M(${num(x)}; ${num(par(x))})`, "b halo", x >= 3 ? "end" : "start"),
    say: (x) => `M đang ở (${num(x)}; ${num(par(x))}).`,
  };

  /* ---------- Hóa: thêm từng electron vào các lớp ---------- */
  const SHELL = [[2, 24], [8, 46], [8, 68]];
  const SUB = [["1s", 2], ["2s", 2], ["2p", 6], ["3s", 2]];
  const SUP = "⁰¹²³⁴⁵⁶";
  const config = (n) => { let left = n; return SUB.map(([s, cap]) => { const k = Math.min(cap, left); left -= k; return k ? s + SUP[k] : ""; }).join(""); };
  const outer = (n) => (n <= 2 ? n : n <= 10 ? n - 2 : n - 10);
  const atom = {
    try: "Kéo để thêm từng electron, cho tới khi được đúng cấu hình trong đề.",
    box: [10, 150], max: 11, min: 1, step: 1, at: 4,
    draw: (n) => {
      let left = n;
      return SHELL.map(([cap, r], s) => {
        const k = Math.min(cap, left); left -= k;
        const last = k && !left;
        return `<circle class="${k ? "orb" : "orb off"}" cx="100" cy="85" r="${r}"/>` +
          seq(k, (i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / cap + s * 0.35; return dot(100 + r * Math.cos(a), 85 + r * Math.sin(a), 5, last ? "pt" : "e"); });
      }).join("") + dot(100, 85, 11, "fill") + text(100, 89, "+", "on") +
        text(190, 70, config(n), "big", "start") + text(190, 94, `Lớp ngoài cùng: ${outer(n)}`, "", "start") + text(190, 112, `Tổng: ${n} electron`, "", "start");
    },
    say: (n) => `${n} electron, cấu hình ${config(n)}, lớp ngoài cùng có ${outer(n)} electron.`,
  };

  /* ---------- Sinh: ghép nucleotide theo mạch khuôn ---------- */
  const DNA = "TACGGATTC";
  const PAIR = { A: "U", T: "A", G: "C", C: "G" };
  const strand = {
    try: "Kéo để máy đọc mạch khuôn DNA và ghép thêm từng nucleotide.",
    box: [8, 146], max: 9, step: 1, at: 2,
    draw: (n) => {
      const x = (i) => 30 + i * 32.5;
      const box = (i, y, s, c) => `<rect class="${c}" x="${f1(x(i) - 12)}" y="${y}" width="24" height="26" rx="5"/>${text(x(i), y + 18, s, c === "nt" ? "b" : "on")}`;
      return text(18, 24, "Mạch khuôn DNA", "", "start") + line(14, 47, 306, 47, "tick") + seq(9, (i) => box(i, 34, DNA[i], "nt")) +
        seq(n, (i) => line(x(i), 62, x(i), 94, "dash") + box(i, 96, PAIR[DNA[i]], "rna")) +
        text(18, 146, n ? "Mạch mới, có U thay cho T" : "Chưa ghép nucleotide nào", "", "start");
    },
    say: (n) => (n ? `Đã ghép ${n} trên 9 nucleotide: ${[...DNA].slice(0, n).map((c) => PAIR[c]).join("")}.` : "Chưa ghép nucleotide nào."),
  };

  /* ---------- Tiếng Anh: trục thời gian của "since 2018" ---------- */
  const T18 = 112, NOW = 284;
  const since = {
    try: "Kéo từ quá khứ tới hôm nay và xem việc “sống ở đó” kéo dài tới đâu.",
    box: [44, 94], max: 100, step: 1, at: 20,
    draw: (v) => {
      const x = 30 + (v / 100) * (NOW - 30);
      return line(20, 98, 304, 98, "ax") + (x > T18 ? line(T18, 98, x, 98, "band") : "") +
        line(T18, 86, T18, 110, "tick") + text(T18, 130, "2018", "b") + line(NOW, 86, NOW, 110, "tick") + text(NOW, 130, "hôm nay", "b") +
        `<g transform="translate(${f1(x - 11)} 50)"><path class="${x >= T18 ? "fill" : "ghost"}" d="M11 0L22 10H19V22H3V10H0z"/></g>` + dot(x, 98, 7, "pt");
    },
    say: (v) => { const x = 30 + (v / 100) * (NOW - 30); return x < T18 ? "Trước 2018: chưa sống ở thành phố này." : v < 100 ? "Sau 2018: đang sống ở đó." : "Tới hôm nay: vẫn đang sống ở đó."; },
  };

  const FIRST = [["phy_10_01", car], ["mat_10_05", parabola], ["che_10_01", atom], ["bio_12_02", strand], ["eng_10_02", since]].filter(([id]) => bankById.has(id));
  const reduced = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

  let cur = 0;
  let picked = null;
  let openedAt = 0;
  let frame = 0;

  function firstQuestion() {
    if (!document.getElementById("start") || !FIRST.length) return;
    cur = 0;
    paint();
  }

  function paint() {
    const host = document.getElementById("start");
    cancelAnimationFrame(frame);
    picked = null;
    openedAt = Date.now();
    const [id, fig] = FIRST[cur];
    const q = bankById.get(id);
    if (host.hasAttribute("aria-busy")) {
      host.removeAttribute("aria-busy");
      host.innerHTML = `<h1 class="page-title">Thử một câu xem sao</h1>
        <div class="chip-row start-subj" role="group" aria-label="Chọn môn">${FIRST.map(([qid], i) => { const s = subjOf(bankById.get(qid).subject); return `<button type="button" class="chip" data-start="${i}"><i class="fa-solid ${s.icon}" aria-hidden="true"></i>${esc(s.label)}</button>`; }).join("")}</div>
        <div class="card start-card"></div>`;
    }
    host.querySelectorAll("[data-start]").forEach((b, i) => b.setAttribute("aria-pressed", String(i === cur)));
    host.querySelector(".start-card").innerHTML = `
      <p class="q-text start-ask">${rich(q.questionText)}</p>
      <div class="start-fig">
        <svg viewBox="0 ${fig.box[0]} ${W} ${fig.box[1]}" aria-hidden="true"></svg>
        <label for="start-range">${esc(fig.try)}</label>
        <input id="start-range" type="range" min="${fig.min || 0}" max="${fig.max}" step="${fig.step}" value="${fig.at}">
      </div>
      <div class="start-q">
        <div class="start-opts" role="group" aria-label="Các phương án trả lời">${Object.entries(q.options).map(([k, v]) => `<button type="button" class="opt" data-pick="${k}"><span class="opt-key">${k}</span><span class="min-w-0 flex-1">${rich(v)}</span></button>`).join("")}</div>
        <div id="start-fb" class="start-fb" aria-live="polite"></div>
      </div>`;
    show(fig.at);
  }

  function show(v) {
    const fig = FIRST[cur][1];
    const range = document.getElementById("start-range");
    if (!range) return false;
    document.querySelector("#start .start-fig svg").innerHTML = fig.draw(v);
    range.setAttribute("aria-valuetext", fig.say(v));
    return true;
  }

  /** Trả lời xong: hình chạy lại một lượt từ đầu tới cuối để đối chiếu với lời giải. */
  function replay() {
    const fig = FIRST[cur][1];
    const lo = fig.min || 0;
    const range = document.getElementById("start-range");
    const go = (v) => { const s = lo + Math.round((v - lo) / fig.step) * fig.step; range.value = s; return show(s); };
    if (reduced()) return go(fig.max);
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, now - t0) / 1800);
      if (go(lo + (fig.max - lo) * p) && p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  function answer(k) {
    if (picked) return;
    picked = k;
    const q = bankById.get(FIRST[cur][0]);
    const right = k === q.correctAnswer;
    document.querySelectorAll("#start [data-pick]").forEach((b) => {
      const ok = b.dataset.pick === q.correctAnswer;
      const mine = b.dataset.pick === k;
      b.setAttribute("aria-disabled", "true");
      b.classList.add("is-locked");
      if (ok) b.classList.add("is-correct");
      else if (mine) b.classList.add("is-wrong");
      if (ok || mine) b.insertAdjacentHTML("beforeend", `<i class="fa-solid ${ok ? "fa-circle-check" : "fa-circle-xmark"} start-mark" aria-hidden="true"></i><span class="sr-only">${ok ? "đáp án đúng" : "bạn chọn, chưa đúng"}</span>`);
    });
    const left = Math.min(5, questionBank.filter((x) => x.subject === q.subject && x.grade === q.grade && x.topic === q.topic).length) - 1;
    const fb = document.getElementById("start-fb");
    fb.innerHTML = `<p><b>${right ? "Đúng rồi." : `Chưa đúng, đáp án là ${esc(q.correctAnswer)}.`}</b> ${rich(q.explanation || "")}</p>
      <button type="button" class="btn btn-primary" data-start-go>${left > 0 ? `Làm tiếp ${left} câu nữa` : "Xem kết quả"}</button>
      <p class="start-topic">${esc(q.topic)}, ${esc(subjOf(q.subject).label)} lớp ${q.grade}. Không cần tài khoản.</p>`;
    fb.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
    replay();
  }

  document.addEventListener("input", (e) => {
    if (e.target.id !== "start-range") return;
    cancelAnimationFrame(frame);
    show(Number(e.target.value));
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("#start button");
    if (!b) return;
    if (b.dataset.start) {
      cur = Number(b.dataset.start);
      paint();
      b.scrollIntoView({ block: "nearest", inline: "center" });
    } else if (b.dataset.pick) answer(b.dataset.pick);
    else if ("startGo" in b.dataset) App.continueFrom(FIRST[cur][0], picked, Math.min(Date.now() - openedAt, 600000));
  });

  window.LabFeatures = Object.assign(window.LabFeatures || {}, { firstQuestion });
})();

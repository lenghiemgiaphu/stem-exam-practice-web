/* diagnose.js — giao diện của gia sư tìm chỗ hiểu sai trong màn luyện tập (nạp lười, app.js gọi LabFeatures.diagnose()).
 *
 * Khi câu vừa kiểm tra bị sai và có mô hình trong diagnose-data.js: tạm giấu đáp án, hỏi một hoặc hai câu kiểm tra kèm hình
 * kéo được, rồi nói chỗ có thể đã nghĩ sai. Người học luôn mở được lời giải ngay. Mọi thứ chạy trên máy, không gọi AI, không lưu thêm gì.
 */
(() => {
  "use strict";
  const App = window.LabApp;
  const Core = window.LabDxCore;
  const Data = window.LabDxData;
  if (!App || !Core || !Data) return;
  const { esc, rich } = App;
  const TUTOR = "Lò Xo";
  const MIN_CLUE = Core.P.clue; // phương án sai không khớp lỗi nào đã biết → để lời giải bình thường, không đoán bừa
  const num = (v, d = 2) => (Math.abs(v) < 1e-9 ? "0" : String(+v.toFixed(d)).replace(".", ",").replace("-", "−"));

  /* ---------- Hình minh họa: mỗi hình trả { svg, slider?, action?, draw(root, v), note? } ---------- */
  const W = 320;
  const line = (x1, y1, x2, y2, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  const text = (x, y, s, cls = "dx-t") => `<text x="${x}" y="${y}" class="${cls}" text-anchor="middle">${s}</text>`;
  const coil = (x0, x1, y) => {
    const n = 9;
    const step = (x1 - x0 - 16) / n;
    let d = `M${x0} ${y}h8`;
    for (let i = 0; i < n; i++) d += `l${step / 4} -9l${step / 2} 18l${step / 4} -9`;
    return `${d}H${x1}`;
  };
  const arrow = (x, y, len, cls) => {
    if (Math.abs(len) < 3) return "";
    const s = Math.sign(len);
    return `<path class="${cls}" d="M${x} ${y}H${x + len}m${-7 * s} -5l${7 * s} 5l${-7 * s} 5"/>`;
  };
  const svg = (h, body, label) => `<svg class="dx-svg" font-size="12" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;

  // Vật gắn lò xo trên trục −A … O … A
  const CX = 190;
  const HALF = 100;
  const springBody = (u, y, A) =>
    `${line(14, y - 24, 14, y + 18, "dx-wall")}<path class="dx-coil" d="${coil(14, CX + u * HALF - 14, y)}"/>
     <rect class="dx-mass" x="${CX + u * HALF - 14}" y="${y - 14}" width="28" height="28" rx="7"/>
     ${line(CX - HALF, y + 26, CX + HALF, y + 26, "dx-axis")}
     ${[-1, 0, 1].map((k) => line(CX + k * HALF, y + 21, CX + k * HALF, y + 31, "dx-axis") + text(CX + k * HALF, y + 46, k ? `${k < 0 ? "−" : ""}${A}` : "O")).join("")}`;

  const SCENES = {
    spring({ A, show }) {
      return {
        label: "Vật gắn lò xo dao động quanh vị trí cân bằng O", h: 120,
        slider: { name: "Li độ của vật", min: -1, max: 1, step: 0.05, value: show === "range" ? -1 : 0.6 },
        draw(u) {
          const v = Math.sqrt(Math.max(0, 1 - u * u));
          const x = CX + u * HALF;
          const extra = show === "v" ? arrow(x, 28, v * 60, "dx-arrow") : show === "a" ? arrow(x, 28, -u * 60, "dx-arrow") : "";
          return {
            body: springBody(u, 66, A) + extra,
            note: `Li độ x = ${num(u * A, 1)} cm${show === "v" ? ` · tốc độ bằng ${num(v * 100, 0)}% của ωA` : show === "a" ? ` · gia tốc bằng ${num(Math.abs(u) * 100, 0)}% của ω²A, hướng về O` : ""}`,
          };
        },
      };
    },
    energy({ A }) {
      return {
        label: "Vật dao động, kèm hai cột động năng và thế năng", h: 170,
        slider: { name: "Li độ của vật", min: -1, max: 1, step: 0.05, value: 0.2 },
        draw(u) {
          const wt = u * u;
          const bar = (y, k, name, cls) => `<text x="14" y="${y + 11}" class="dx-t">${name}</text><rect class="dx-track" x="96" y="${y}" width="200" height="14" rx="7"/><rect class="${cls}" x="96" y="${y}" width="${200 * k}" height="14" rx="7"/>`;
          return {
            body: springBody(u, 40, A) + bar(108, 1 - wt, "Động năng", "dx-fill-a") + bar(136, wt, "Thế năng", "dx-fill-b"),
            note: `Li độ x = ${num(u * A, 1)} cm · động năng ${num((1 - wt) * 100, 0)}%, thế năng ${num(wt * 100, 0)}% cơ năng`,
          };
        },
      };
    },
    path({ A, periods }) {
      return {
        label: "Vật dao động từ biên phải, kèm quãng đường đã đi", h: 120, play: true,
        slider: { name: "Thời gian", min: 0, max: periods, step: 0.01, value: 0 },
        draw(t) {
          const half = Math.floor(t * 2 + 1e-9);
          const s = half * 2 + (1 - Math.cos(Math.PI * (t * 2 - half))); // quãng đường theo A
          return { body: springBody(Math.cos(2 * Math.PI * t), 50, A), note: `Sau ${num(t)} chu kì, vật đã đi ${num(s, 1)}A` };
        },
      };
    },
    circle() {
      return {
        label: "Chất điểm chuyển động tròn đều ứng với dao động có tần số 1 Hz", h: 150, play: true,
        slider: { name: "Thời gian", min: 0, max: 1, step: 0.01, value: 0.15 },
        draw(t) {
          const a = 2 * Math.PI * t;
          const [x, y] = [160 + 55 * Math.cos(a), 72 - 55 * Math.sin(a)];
          return {
            body: `<circle class="dx-ring" cx="160" cy="72" r="55"/>${line(95, 72, 225, 72, "dx-axis")}${line(160, 72, x, y, "dx-coil")}<circle class="dx-mass" cx="${x}" cy="${y}" r="8"/>
              ${line(x, y, x, 72, "dx-dash")}<circle class="dx-dot-b" cx="${x}" cy="72" r="5"/>`,
            note: `Sau ${num(t)} s: ${num(t)} dao động, bán kính quét góc ${num(a)} rad`,
          };
        },
      };
    },
    ruler({ cm }) {
      return {
        label: `Đoạn ${cm} cm đặt trên thước dài 1 m`, h: 76,
        draw: () => ({
          body: `<rect class="dx-track" x="20" y="26" width="280" height="18" rx="4"/><rect class="dx-fill-a" x="20" y="26" width="${2.8 * cm}" height="18" rx="4"/>
            ${Array.from({ length: 11 }, (_, i) => line(20 + 28 * i, 44, 20 + 28 * i, 50, "dx-axis")).join("")}
            ${text(34, 18, `${cm} cm`)}${text(20, 66, "0")}${text(160, 66, "½ m")}${text(300, 66, "1 m")}`,
        }),
      };
    },
    graph({ f, x: [x0, x1], y: [y0, y1], start, tangent }) {
      const H = 180;
      const X = (x) => 12 + ((x - x0) / (x1 - x0)) * (W - 24);
      const Y = (y) => H - 10 - ((y - y0) / (y1 - y0)) * (H - 20);
      const pts = Array.from({ length: 97 }, (_, i) => x0 + ((x1 - x0) * i) / 96).filter((x) => f(x) >= y0 && f(x) <= y1);
      const curve = `M${pts.map((x) => `${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`).join("L")}`;
      const lo = Math.ceil(pts[0] * 10) / 10;
      const hi = Math.floor(pts[pts.length - 1] * 10) / 10;
      return {
        label: "Đồ thị hàm số với một điểm kéo được", h: H,
        slider: { name: "Hoành độ của điểm", min: lo, max: hi, step: 0.1, value: Math.min(hi, Math.max(lo, start)) },
        draw(x) {
          const k = (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
          const dx = 34 / Math.hypot((W - 24) / (x1 - x0), (k * (H - 20)) / (y1 - y0));
          const ticks = [];
          for (let i = Math.ceil(x0); i <= x1; i++) if (i) ticks.push(line(X(i), Y(0) - 3, X(i), Y(0) + 3, "dx-axis") + text(X(i), Y(0) + 15, num(i)));
          return {
            body: `${line(12, Y(0), W - 12, Y(0), "dx-axis")}${line(X(0), 8, X(0), H - 8, "dx-axis")}${ticks.join("")}<path class="dx-curve" d="${curve}"/>
              ${tangent ? line(X(x - dx), Y(f(x) - k * dx), X(x + dx), Y(f(x) + k * dx), "dx-tan") : ""}<circle class="dx-mass" cx="${X(x)}" cy="${Y(f(x))}" r="7"/>`,
            note: `x = ${num(x, 1)} · y = ${num(f(x), 2)}${tangent ? ` · hệ số góc tiếp tuyến = ${num(k, 1)}` : ""}`,
          };
        },
      };
    },
    area({ f, x: [x0, x1], y: [y0, y1], b }) {
      const H = 170;
      const X = (x) => 24 + ((x - x0) / (x1 - x0)) * (W - 48);
      const Y = (y) => H - 24 - ((y - y0) / (y1 - y0)) * (H - 36);
      return {
        label: "Phần diện tích dưới đồ thị, tính từ 0 đến cận trên", h: H,
        slider: { name: "Cận trên", min: x0, max: x1, step: 0.1, value: b },
        draw(v) {
          const ticks = [];
          for (let i = x0; i <= x1; i++) ticks.push(text(X(i), H - 8, num(i)));
          return { // các hàm dùng ở đây đều bậc nhất nên hình thang cho diện tích đúng
            body: `<path class="dx-area" d="M${X(0)} ${Y(0)}V${Y(f(0))}L${X(v)} ${Y(f(v))}V${Y(0)}Z"/>${line(X(x0), Y(0), X(x1), Y(0), "dx-axis")}${line(X(0), 8, X(0), Y(0), "dx-axis")}
              ${line(X(x0), Y(f(x0)), X(x1), Y(f(x1)), "dx-curve")}${line(X(v), Y(0), X(v), Y(f(v)), "dx-tan")}${ticks.join("")}`,
            note: `Cận trên = ${num(v, 1)} · chiều cao tại đó = ${num(f(v), 1)} · diện tích = ${num(((f(0) + f(v)) / 2) * v, 2)}`,
          };
        },
      };
    },
    steps({ start, d, n }) {
      const X = (i) => 40 + (i * 240) / (n - 1);
      return {
        label: `Dãy ${n} số hạng, bắt đầu từ ${start}, mỗi bước cộng ${d}`, h: 100,
        draw: () => ({
          body: Array.from({ length: n }, (_, i) => `${i ? `<path class="dx-dash" d="M${X(i - 1)} 54Q${(X(i - 1) + X(i)) / 2} 8 ${X(i)} 54"/>${text((X(i - 1) + X(i)) / 2, 20, `+${d}`)}` : ""}<circle class="${i ? "dx-dot-b" : "dx-mass"}" cx="${X(i)}" cy="60" r="8"/>${text(X(i), 88, i ? `u${"₁₂₃₄₅₆"[i]}` : `u₁ = ${start}`)}`).join(""),
        }),
      };
    },
    bars({ values }) {
      const top = Math.max(...values);
      return {
        label: `Các số hạng ${values.join(", ")}`, h: 140,
        draw: () => ({
          body: values.map((v, i) => { const h = (v / top) * 90; const x = 70 + i * 70; return `<rect class="dx-fill-a" x="${x}" y="${112 - h}" width="40" height="${h}" rx="6"/>${text(x + 20, 104 - h, v)}${text(x + 20, 132, `u${"₁₂₃₄"[i]}`)}`; }).join(""),
        }),
      };
    },
    mid({ a, b }) {
      const X = (v) => 24 + (v * (W - 48)) / 12;
      return {
        label: `Trục số từ 0 đến 12, đánh dấu ${a} và ${b}`, h: 70,
        draw: () => ({
          body: `${line(X(0), 34, X(12), 34, "dx-axis")}${line(X(a), 34, X(b), 34, "dx-curve")}${Array.from({ length: 13 }, (_, i) => line(X(i), 29, X(i), 39, "dx-axis") + (i % 2 ? "" : text(X(i), 58, i))).join("")}
            <circle class="dx-mass" cx="${X(a)}" cy="34" r="8"/><circle class="dx-mass" cx="${X(b)}" cy="34" r="8"/>`,
        }),
      };
    },
    dots({ total, a, both, b, la, lb }) {
      return {
        label: `${total} trường hợp: ${a} thuộc ${la}, ${b} thuộc ${lb}, ${both} thuộc cả hai`, h: 128,
        draw: () => ({
          body: `${Array.from({ length: total }, (_, i) => { const inA = i < a; const inB = i >= a - both && i < a - both + b; const [x, y] = [34 + (i % 10) * 28, 26 + Math.floor(i / 10) * 32]; return `<circle class="${inA ? "dx-fill-a" : "dx-track"}" cx="${x}" cy="${y}" r="8"/>${inB ? `<circle class="dx-loop" cx="${x}" cy="${y}" r="12"/>` : ""}`; }).join("")}
            <circle class="dx-fill-a" cx="40" cy="108" r="7"/><text x="54" y="112" class="dx-t">${esc(la)}</text><circle class="dx-loop" cx="180" cy="108" r="8"/><text x="196" y="112" class="dx-t">${esc(lb)}</text>`,
        }),
      };
    },
    bag({ red, green }) {
      return {
        label: `Hộp có ${red} bi đỏ (Đ) và ${green} bi xanh (X)`, h: 84, toggle: ["Lấy ra 1 bi đỏ", "Trả lại hộp"],
        draw(taken) {
          const all = [...Array(red).fill("Đ"), ...Array(green).fill("X")];
          return {
            body: `<rect class="dx-box" x="10" y="10" width="300" height="64" rx="14"/>${all.map((c, i) => (taken && i === 0 ? `<circle class="dx-loop dx-gone" cx="38" cy="42" r="14"/>` : `<circle class="${c === "Đ" ? "dx-red" : "dx-green"}" cx="${38 + i * 35}" cy="42" r="14"/>${text(38 + i * 35, 47, c, "dx-t dx-on")}`)).join("")}`,
            note: taken ? "Đã lấy ra 1 bi đỏ, không trả lại." : "Hộp lúc đầu.",
          };
        },
      };
    },
  };

  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduce-motion");

  function mountScene(host, spec) {
    if (!spec) return;
    const s = SCENES[spec.type](spec);
    const sl = s.slider;
    host.innerHTML = `<div class="dx-scene">${svg(s.h, "", s.label)}<p class="dx-note no-math"></p>
      ${sl || s.toggle ? `<div class="dx-ctl">
        ${s.play && !reduced() ? '<button type="button" class="dx-btn" data-dx-play>Chạy</button>' : ""}
        ${sl ? `<input type="range" class="dx-range" aria-label="${esc(sl.name)}" min="${sl.min}" max="${sl.max}" step="${sl.step}" value="${sl.value}">` : ""}
        ${s.toggle ? `<button type="button" class="dx-btn" data-dx-toggle aria-pressed="false">${s.toggle[0]}</button>` : ""}
      </div>` : ""}</div>`;
    const g = host.querySelector("svg");
    const note = host.querySelector(".dx-note");
    const range = host.querySelector(".dx-range");
    let state = sl ? sl.value : false;
    const paint = () => {
      const r = s.draw(state);
      g.innerHTML = r.body;
      note.textContent = r.note || "";
      note.hidden = !r.note;
      if (range && r.note) range.setAttribute("aria-valuetext", r.note);
    };
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    range?.addEventListener("input", () => { stop(); state = Number(range.value); paint(); });
    host.querySelector("[data-dx-play]")?.addEventListener("click", () => {
      stop();
      const t0 = performance.now();
      const tick = (now) => {
        if (!g.isConnected) return;
        state = Math.min(sl.max, Math.max(0, (now - t0) / 2200)); // 2,2 giây cho một chu kì
        range.value = state;
        paint();
        raf = state < sl.max ? requestAnimationFrame(tick) : 0;
      };
      raf = requestAnimationFrame(tick);
    });
    const toggle = host.querySelector("[data-dx-toggle]");
    toggle?.addEventListener("click", () => {
      state = !state;
      toggle.textContent = s.toggle[state ? 1 : 0];
      toggle.setAttribute("aria-pressed", String(state));
      paint();
    });
    paint();
  }

  /* ---------- Nhân vật: một chiếc lò xo có mắt ---------- */
  const mascot = (mood) => `<svg class="dx-pal is-${mood}" viewBox="0 0 56 64" aria-hidden="true">
    <path class="dx-coil" d="M28 2v6l-9 3 18 5-18 5 18 5-9 3v3"/><rect class="dx-mass" x="8" y="31" width="40" height="30" rx="11"/>
    <circle class="dx-eye" cx="21" cy="44" r="5"/><circle class="dx-eye" cx="35" cy="44" r="5"/>
    <circle class="dx-pupil" cx="${mood === "think" ? 22.5 : 21}" cy="${mood === "think" ? 42 : 44.5}" r="2.4"/><circle class="dx-pupil" cx="${mood === "think" ? 36.5 : 35}" cy="${mood === "think" ? 42 : 44.5}" r="2.4"/>
    ${mood === "glad" ? '<path class="dx-mouth" d="M23 52q5 4 10 0"/>' : '<path class="dx-mouth" d="M25 53h6"/>'}</svg>`;

  /* ---------- Lịch sử → xác suất tiên nghiệm ---------- */
  // Số trong ô điền: dùng dấu phẩy hoặc dấu chấm thập phân; không đọc được thì coi như không có mô hình.
  const parse = (raw) => {
    const s = String(raw ?? "").trim().replace("−", "-").replace(",", ".");
    return /^[-+]?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  };
  const observe = (q, a) => (q.type === "multiple_choice" ? a || null : parse(a));

  function history() {
    const items = [];
    for (const at of App.Store.list()) {
      for (const qid of Array.isArray(at?.questionIds) ? at.questionIds : []) {
        const q = App.bankById.get(qid);
        const model = Data.MODELS[qid];
        if (!q || !model) continue;
        const a = at.answers?.[qid];
        const g = App.gradeQuestion(q, a);
        if (!g.answered) continue;
        const observed = g.fraction === 1 ? null : observe(q, a);
        if (g.fraction < 1 && observed === null) continue;
        items.push({ model, observed });
      }
    }
    return Core.historyFrom(items);
  }

  /* ---------- Phiên hỏi của từng câu (chỉ trong bộ nhớ) ---------- */
  const sessions = new Map();

  function begin(q, answer) {
    const model = Data.MODELS[q.id];
    const observed = observe(q, answer);
    if (!model || observed === null) return null;
    const post = Core.diagnose(model, observed, history());
    if ((Core.marginals(post)[0]?.p || 0) < MIN_CLUE) return null;
    const s = { answer, post, results: [], probes: Core.errorsOf(model).map(Data.probeOf), probe: null, picked: null, closed: false };
    ask(s);
    return s.probe ? s : null;
  }

  function ask(s) {
    const next = Core.nextProbe(s.post, s.probes, s.results.map((r) => r.err));
    s.picked = null;
    s.probe = next && next.probe;
    if (s.probe) s.order = s.probe.options.map((_, i) => i).sort(() => Math.random() - 0.5);
  }

  function pick(s, i) {
    s.picked = i;
    s.post = Core.update(s.post, s.probe, i);
    s.results.push({ err: s.probe.err, right: i === s.probe.ok });
    s.more = !!Core.followUp(s.post, s.probes, s.results);
  }

  /* ---------- Vẽ ---------- */
  const beliefHtml = (s) => {
    const rows = Core.marginals(s.post).filter((m) => m.p >= 0.05).slice(0, 3).map((m) => [Data.ERRORS[m.err].name, m.p]);
    rows.push(["nguyên nhân khác", s.post.find((h) => h.key === Core.OTHER).p]);
    return `<details class="dx-why"><summary>${TUTOR} đoán bằng cách nào?</summary>
      <p>${TUTOR} giải lại câu này với từng lỗi thường gặp, xem lỗi nào ra đúng đáp án bạn chọn, rồi chỉnh lại sau mỗi câu bạn trả lời.</p>
      <ul>${rows.map(([name, p]) => `<li><span>${esc(name)}</span><span class="dx-meter"><i style="width:${Math.round(p * 100)}%"></i></span><b>${Math.round(p * 100)}%</b></li>`).join("")}</ul>
      <p>Các con số là ước lượng ban đầu, chưa được kiểm chứng với học sinh. Hai lỗi có thể xảy ra cùng lúc nên tổng có thể vượt 100%.</p></details>`;
  };

  function viewOf(s) {
    const first = s.results.length === (s.picked === null ? 0 : 1);
    if (s.picked === null) return { mood: "think", say: first ? "Chưa đúng rồi. Khoan xem lời giải nhé, thử trả lời câu nhỏ này trước." : "Thêm một câu nữa thôi.", probe: s.probe };
    const right = s.results[s.results.length - 1].right;
    if (s.more) return { mood: right ? "glad" : "think", say: right ? "Đúng rồi. Vậy chỗ này bạn đã nắm được." : "Chỗ này bạn nên xem lại, nhưng mình muốn hỏi thêm một câu.", probe: s.probe, next: true };
    const v = Core.verdict(s.post, s.results);
    if (v.kind === "found") return { mood: "think", say: `Mình nghĩ chỗ lệch là: ${v.errs.map((e) => Data.ERRORS[e].name).join("; ")}.`, fixes: v.errs, probe: s.probe, end: true };
    if (v.kind === "slip") return { mood: "glad", say: "Bạn trả lời đúng phần kiểm tra. Có thể lúc nãy bạn chỉ tính nhầm, thử làm lại xem.", probe: s.probe, end: true };
    return { mood: "think", say: "Mình chưa đoán chắc được bạn vướng ở đâu. Bạn xem lời giải rồi so với cách làm của mình nhé.", fixes: right ? [] : [s.probe.err], probe: s.probe, end: true };
  }

  function paint(card, q, s) {
    const v = viewOf(s);
    const p = v.probe;
    const done = s.picked !== null;
    card.innerHTML = `
      <div class="dx-head">${mascot(v.mood)}<div class="dx-say" tabindex="-1"><p>${rich(v.say)}</p>${(v.fixes || []).map((e) => `<p class="dx-fix">${rich(Data.ERRORS[e].fix)}</p>`).join("")}</div></div>
      <div class="dx-probe" role="group" aria-label="Câu hỏi của gia sư">
        <p class="dx-ask">${rich(p.ask)}</p><div class="dx-stage"></div>
        <div class="dx-opts">${s.order.map((i) => {
          const cls = !done ? "" : i === p.ok ? "is-ok" : i === s.picked ? "is-bad" : "is-off";
          const tag = !done ? "" : i === p.ok ? '<span class="dx-tag">Đúng</span>' : i === s.picked ? '<span class="dx-tag">Bạn chọn</span>' : "";
          return `<button type="button" class="dx-opt ${cls}" data-dx-pick="${i}" ${done ? "disabled" : ""}><span>${rich(p.options[i])}</span>${tag}</button>`;
        }).join("")}</div>
      </div>
      ${done ? beliefHtml(s) : ""}
      <div class="dx-foot">
        ${v.next ? '<button type="button" class="btn btn-primary btn-sm" data-dx-next>Câu tiếp theo của gia sư</button>' : ""}
        ${v.end ? `<button type="button" class="btn btn-primary btn-sm" data-action="retry-question" data-q="${esc(q.id)}">Làm lại câu này</button>` : ""}
        <button type="button" class="btn btn-secondary btn-sm" data-dx-reveal>Xem lời giải</button>
      </div>`;
    mountScene(card.querySelector(".dx-stage"), p.scene);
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

  function mount() {
    const article = document.querySelector("#practice-stage article[data-qid]");
    if (!article || article.querySelector(".dx")) return;
    const qid = article.dataset.qid;
    const box = article.querySelector(".explain-box.bad");
    if (!box) return void sessions.delete(qid); // chưa kiểm tra, làm đúng, hoặc vừa bấm làm lại
    const q = App.bankById.get(qid);
    if (!q || !Data.MODELS[qid]) return;
    const answer = q.type === "multiple_choice"
      ? article.querySelector("input[type=radio]:checked")?.value
      : article.querySelector(".sa-box:not(.is-key) .sa-box-value")?.textContent;
    let s = sessions.get(qid);
    if (!s || s.answer !== answer) {
      s = begin(q, answer);
      if (!s) return;
      sessions.set(qid, s);
    }
    if (s.closed) return;

    const reveal = conceal(article);
    const card = document.createElement("section");
    card.className = "dx";
    card.setAttribute("aria-label", `Gia sư ${TUTOR}`);
    box.after(card);
    paint(card, q, s);
    card.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.dxPick !== undefined) pick(s, Number(btn.dataset.dxPick));
      else if (btn.dataset.dxNext !== undefined) ask(s);
      else if (btn.dataset.dxReveal !== undefined) {
        s.closed = true;
        reveal();
        card.remove();
        box.tabIndex = -1;
        box.focus({ preventScroll: true });
        return box.scrollIntoView({ block: "nearest" });
      } else return;
      paint(card, q, s);
      card.querySelector(".dx-say").focus({ preventScroll: true }); // trình đọc màn hình đọc lời gia sư vừa đổi
      card.scrollIntoView({ block: "nearest" });
    });
    card.scrollIntoView({ block: "nearest" });
  }

  (window.LabFeatures = window.LabFeatures || {}).diagnose = mount;
})();

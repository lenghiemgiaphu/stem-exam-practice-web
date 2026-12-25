/* diagnose-scenes.js — hình minh họa cho câu kiểm tra của gia sư (diagnose.js gọi LabDxScenes.mount).
 *
 * Trình tự "đoán trước, xem sau": trước khi người học chọn, hình đứng yên và không lộ đáp án (cover = giấu hẳn);
 * chọn xong hình mới chạy một lượt, hiện số đo và cho kéo.
 *
 * SCENES[loại](spec, picked) → { label, h, draw(state, seen) → { body, note }, slider?, sweep?, ms?, toggle?, cover? }
 *   h       = chiều cao, hoặc [trước khi chọn, sau khi chọn].
 *   state   = giá trị thanh trượt, hoặc true/false của nút bật tắt.
 *   sweep(t)= state tại thời điểm t (0 đến 1) khi hình tự chạy; ms = thời gian chạy một lượt, tối đa 5 giây.
 */
(() => {
  "use strict";
  const { PI, sin, cos, sqrt, abs, sign, round, floor, max, min } = Math;
  const TAU = 2 * PI;
  const W = 280;
  const MID = W / 2;
  const f1 = (v) => +v.toFixed(1);
  const num = (v, d = 2) => (abs(v) < 1e-9 ? "0" : String(+v.toFixed(d)).replace(".", ",").replace("-", "−"));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  /** Thông số có thể khai riêng cho từng phương án: at: [a, b, c] → giá trị ứng với phương án vừa chọn (chưa chọn: phương án đúng). */
  const byPick = (v, picked) => (Array.isArray(v) ? v[picked ?? 1] : v);
  /** k·π/12 → "−π/6" */
  const pi12 = (k) => {
    const m = round(k);
    if (!m) return "0";
    const g = [12, 6, 4, 3, 2, 1].find((d) => m % d === 0);
    const [a, b] = [abs(m) / g, 12 / g];
    return `${m < 0 ? "−" : ""}${a === 1 ? "" : a}π${b === 1 ? "" : `/${b}`}`;
  };

  /* ---------- Nét vẽ ---------- */
  const line = (x1, y1, x2, y2, c) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" class="${c}"/>`;
  const text = (x, y, s, c = "", anchor = "middle") => `<text x="${f1(x)}" y="${f1(y)}" class="dx-t ${c}" text-anchor="${anchor}">${esc(s)}</text>`;
  const dot = (x, y, r, c) => `<circle class="${c}" cx="${f1(x)}" cy="${f1(y)}" r="${r}"/>`;
  const rect = (x, y, w, h, c, r = 0) => `<rect class="${c}" x="${f1(x)}" y="${f1(y)}" width="${f1(max(0, w))}" height="${f1(h)}" rx="${r}"/>`;
  const path = (d, c) => `<path class="${c}" d="${d}"/>`;
  const curve = (x0, x1, f, c, n = 72) => path(`M${Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return `${f1(x)} ${f1(f(x))}`; }).join("L")}`, c);
  /** Mũi tên từ (x0, y0) tới (x1, y1); quá ngắn thì không vẽ. */
  const vec = (x0, y0, x1, y1, c) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 4) return "";
    const [ux, uy, k] = [(x1 - x0) / L, (y1 - y0) / L, min(7, L * 0.6)];
    const at = (s) => `${f1(x1 - ux * k - uy * k * s)} ${f1(y1 - uy * k + ux * k * s)}`;
    return path(`M${f1(x0)} ${f1(y0)}L${f1(x1)} ${f1(y1)}M${at(0.7)}L${f1(x1)} ${f1(y1)}L${at(-0.7)}`, c);
  };
  /** Đoạn đo có hai vạch chặn và nhãn; hot = số đo cần chú ý; up = nhãn nằm trên. */
  const span = (x0, x1, y, s, hot, up) => {
    const c = hot ? "dx-hot" : "dx-axis";
    return `${line(x0, y, x1, y, c)}${line(x0, y - 4, x0, y + 4, c)}${line(x1, y - 4, x1, y + 4, c)}${s ? text((x0 + x1) / 2, up ? y - 8 : y + 17, s, hot ? "dx-b" : "") : ""}`;
  };
  const bar = (y, name, k, c) => `${text(8, y + 12, name, "", "start")}${rect(112, y, 160, 14, "dx-track", 7)}${k === null ? "" : rect(112, y, 160 * k, 14, c, 7)}`;

  // Vật gắn lò xo: u = li độ tính theo A, từ −1 đến 1
  const [O, HALF] = [160, 88];
  const coil = (x0, x1, y) => {
    const s = (x1 - x0 - 12) / 8;
    return path(`M${x0} ${y}h6${`l${f1(s / 4)} -8l${f1(s / 2)} 16l${f1(s / 4)} -8`.repeat(8)}H${f1(x1)}`, "dx-coil");
  };
  const spring = (u, y, left = "", right = "") => {
    const x = O + u * HALF;
    return `${line(12, y - 22, 12, y + 20, "dx-wall")}${coil(12, x - 13, y)}${rect(x - 13, y - 13, 26, 26, "dx-mass", 7)}${line(O - HALF, y + 25, O + HALF, y + 25, "dx-axis")}
      ${[[-1, left], [0, "O"], [1, right]].map(([k, s]) => line(O + k * HALF, y + 20, O + k * HALF, y + 30, "dx-axis") + (s ? text(O + k * HALF, y + 45, s) : "")).join("")}`;
  };

  /** Chạy qua lại hết thanh trượt rồi về đúng chỗ xuất phát. */
  const swing = ({ min: a, max: b, value }) => {
    const [mid, half] = [(a + b) / 2, (b - a) / 2];
    const p0 = Math.asin(max(-1, min(1, (value - mid) / half)));
    return (t) => mid + half * sin(p0 + TAU * t);
  };
  const run = ({ min: a, max: b }) => (t) => a + (b - a) * t;
  const time = (to = 1, name = "Thời gian") => ({ name, min: 0, max: to, step: 0.01, value: 0 });

  const SCENES = {
    /* ---------- Dao động ---------- */
    spring({ A, show, at = 0.6, L }) {
      const slider = { name: "Kéo để đổi li độ", min: -1, max: 1, step: 0.05, value: at };
      const range = show === "range";
      return {
        label: "Vật gắn lò xo dao động quanh vị trí cân bằng O", h: range ? (L ? [104, 142] : [76, 110]) : 96, slider, sweep: swing(slider),
        draw(u, seen) {
          const y = range ? 24 : 46;
          const x = O + u * HALF;
          let body = L ? spring(u, y) : spring(u, y, `−${A}`, A);
          let note = `x = ${num(u * A, 1)} cm`;
          if (range) {
            if (L) body += span(O - HALF, O + HALF, y + 58, `${L} cm`);
            if (seen) body += span(O, O + HALF, L ? y + 96 : y + 62, `A = ${num(A)} cm`, true);
          } else if (seen && show === "v") {
            const v = sqrt(max(0, 1 - u * u));
            body += vec(x, 16, x + v * 56, 16, "dx-arrow");
            note += ` · tốc độ = ${num(v * 100, 0)}% của ωA`;
          } else if (seen) {
            body += vec(x, 16, x - u * 56, 16, "dx-arrow");
            note += ` · gia tốc = ${num(abs(u) * 100, 0)}% của ω²A${abs(u) > 0.01 ? ", hướng về O" : ""}`;
          }
          return { body, note };
        },
      };
    },
    energy({ A, at = 0.2, count }) {
      const slider = count ? time() : { name: "Kéo để đổi li độ", min: -1, max: 1, step: 0.05, value: at };
      return {
        label: "Vật dao động, kèm hai cột động năng và thế năng", h: 134, slider, sweep: count ? run(slider) : swing(slider), ms: count ? 4000 : 2600,
        draw(s, seen) {
          const u = count ? cos(TAU * s) : s;
          const wt = u * u;
          return {
            body: spring(u, 24, `−${A}`, A) + bar(86, "Động năng", seen ? 1 - wt : null, "dx-fill-a") + bar(112, "Thế năng", seen ? wt : null, "dx-fill-b"),
            note: count ? `Sau ${num(s)} chu kì, động năng đã đạt cực đại ${(s >= 0.25) + (s >= 0.75)} lần` : `x = ${num(u * A, 1)} cm: động năng ${num((1 - wt) * 100, 0)}% + thế năng ${num(wt * 100, 0)}% = 100% cơ năng`,
          };
        },
      };
    },
    path({ A, periods }) {
      const slider = time(periods);
      const n = periods * 4;
      const w = min(24, 256 / n);
      const x0 = MID - (n * w) / 2;
      return {
        label: "Vật dao động từ biên phải, kèm quãng đường đã đi", h: [76, 112], slider, sweep: run(slider), ms: min(4800, 1800 * periods),
        draw(t, seen) {
          const half = floor(t * 2 + 1e-9);
          const s = half * 2 + (1 - cos(PI * (t * 2 - half))); // quãng đường, tính theo A
          return {
            body: spring(cos(TAU * t), 24, `−${A}`, A) + (seen ? `${rect(x0, 86, s * w, 16, "dx-fill-a")}${seq(n + 1, (i) => line(x0 + i * w, 84, x0 + i * w, 104, "dx-axis"))}` : ""),
            note: `Sau ${num(t)} chu kì, vật đã đi ${num(s, 1)}A (mỗi ô dài A)`,
          };
        },
      };
    },
    circle({ f }) {
      const slider = time();
      return {
        label: `Chất điểm chuyển động tròn đều ứng với dao động có tần số ${f} Hz`, h: 128, slider, sweep: run(slider), ms: min(4800, 1600 * f),
        draw(t) {
          const a = TAU * f * t;
          const [x, y] = [MID + 52 * cos(a), 64 - 52 * sin(a)];
          return {
            body: `${dot(MID, 64, 52, "dx-ring")}${line(MID - 62, 64, MID + 62, 64, "dx-axis")}${line(MID, 64, x, y, "dx-coil")}${line(x, y, x, 64, "dx-dash")}${dot(x, y, 8, "dx-mass")}${dot(x, 64, 5, "dx-dot-b")}`,
            note: `Sau ${num(t)} s: ${num(f * t, 1)} vòng, góc quét ${num(2 * f * t, 1)}π rad`,
          };
        },
      };
    },
    xt({ T, from }) {
      const slider = time();
      const fromO = from === "O";
      const pos = (s) => (fromO ? sin((PI / 2) * s) : cos((PI / 2) * s)); // s = phần thời gian đã trôi, 0 đến 1
      const turn = fromO ? 1 / 3 : 2 / 3; // lúc đi được nửa đoạn đường
      const X = (u) => 30 + 210 * u;
      const Q = T / 4;
      return {
        label: "Vật đi giữa vị trí cân bằng O và biên, chụp sau những khoảng thời gian bằng nhau", h: [74, 118], slider, sweep: run(slider), ms: 3600,
        draw(s, seen) {
          const B = (k) => 30 + 210 * k; // thanh thời gian
          return {
            body: `${line(X(0), 44, X(1), 44, "dx-axis")}${[[0, "O"], [0.5, "½"], [1, "biên"]].map(([u, t]) => line(X(u), 38, X(u), 50, "dx-axis") + text(X(u), 66, t)).join("")}
              ${seen ? seq(7, (i) => (i / 6 <= s + 1e-9 ? dot(X(pos(i / 6)), 24, 9, "dx-ghost") : "")) : ""}${dot(X(pos(s)), 24, 9, "dx-mass")}
              ${seen ? `${rect(B(0), 82, 210, 12, "dx-track")}${rect(B(0), 82, 210 * min(s, turn), 12, "dx-fill-a")}${s > turn ? rect(B(turn), 82, 210 * (s - turn), 12, "dx-fill-b") : ""}
                ${text(B(turn / 2), 111, `${num(Q * turn)} s`)}${text(B((1 + turn) / 2), 111, `${num(Q * (1 - turn))} s`)}` : ""}`,
            note: `Nửa đường đầu mất ${num(Q * turn)} s, nửa đường sau mất ${num(Q * (1 - turn))} s`,
          };
        },
      };
    },
    phasor({ at }, picked) {
      const p0 = (byPick(at, picked) * PI) / 12;
      const slider = time(1, "Cho thời gian chạy (chu kì)");
      return {
        label: "Vòng tròn pha và hình chiếu của chất điểm lên trục Ox", h: 134, slider, sweep: run(slider), ms: 3200, back: true,
        draw(t, seen) {
          const a = p0 + TAU * t;
          const [x, y, go] = [MID + 50 * cos(a), 62 - 50 * sin(a), -sin(a)];
          const c = cos(a);
          const where = abs(c) < 0.005 ? "x = 0" : `x = ${abs(abs(c) - 1) < 0.005 ? (c < 0 ? "−" : "") : num(c)}A`;
          return {
            body: `${dot(MID, 62, 50, "dx-ring")}${line(MID - 66, 62, MID + 66, 62, "dx-axis")}${line(MID, 58, MID, 66, "dx-axis")}${text(MID - 78, 67, "−A")}${text(MID + 76, 67, "A")}
              ${seen ? `${line(MID, 62, x, y, "dx-coil")}${line(x, y, x, 62, "dx-dash")}${dot(x, y, 7, "dx-mass")}${dot(x, 62, 5, "dx-dot-b")}${abs(go) > 0.02 ? vec(x, 128, x + sign(go) * 24, 128, "dx-arrow") : ""}` : ""}`,
            note: `${t ? `Sau ${num(t)} chu kì` : `Lúc t = 0, φ = ${pi12(byPick(at, picked))}`}: ${where}, ${abs(go) < 0.02 ? "dừng ở biên" : `đi theo chiều ${go > 0 ? "dương" : "âm"}`}`,
          };
        },
      };
    },
    lead({ at }) {
      const slider = { name: "Cho hai vectơ cùng quay", min: 0, max: 24, step: 1, value: 0 };
      return {
        label: "Hai vectơ quay: vận tốc đi trước li độ một góc π/2", h: 140, cover: true, slider, sweep: run(slider), ms: 3200, back: true,
        draw(k) {
          const kv = at + k;
          const wrap = (v) => ((((v + 11) % 24) + 24) % 24) - 11; // đưa về khoảng (−π; π]
          const tip = (m, r) => [MID + r * cos((m * PI) / 12), 70 - r * sin((m * PI) / 12)];
          const [vx, vy] = tip(kv, 50);
          const [xx, xy] = tip(kv - 6, 50);
          const [ax, ay] = tip(kv - 6, 20);
          const [bx, by] = tip(kv, 20);
          const [lx, ly] = tip(kv - 3, 34);
          return {
            body: `${dot(MID, 70, 50, "dx-ring")}${line(MID - 58, 70, MID + 58, 70, "dx-axis")}${path(`M${f1(ax)} ${f1(ay)}A20 20 0 0 0 ${f1(bx)} ${f1(by)}`, "dx-dash")}
              ${vec(MID, 70, xx, xy, "dx-vec-a")}${vec(MID, 70, vx, vy, "dx-arrow")}${text(lx, ly + 5, "π/2")}${text(...tip(kv, 62).map((c, i) => c + (i ? 5 : 0)), "v", "dx-b")}${text(...tip(kv - 6, 62).map((c, i) => c + (i ? 5 : 0)), "x", "dx-b")}`,
            note: `Pha của vận tốc: ${pi12(wrap(kv))} · pha của li độ: ${pi12(wrap(kv - 6))}`,
          };
        },
      };
    },
    arrows({ v, a }) {
      const slider = time(1.5, "Thời gian (giây)");
      const X = (t) => 252 + (v * t + (a * t * t) / 2) * 32;
      return {
        label: "Vật đi theo chiều âm, kèm mũi tên vận tốc và gia tốc", h: 90, slider, sweep: run(slider), ms: 2600, back: true,
        draw(t, seen) {
          const x = X(t);
          const vt = v + a * t;
          return {
            body: `${vec(14, 62, 268, 62, "dx-axis dx-nofill")}${text(262, 82, "+")}${seen ? seq(6, (i) => (i * 0.3 <= t + 1e-9 ? dot(X(i * 0.3), 62, 9, "dx-ghost") : "")) : ""}${dot(x, 62, 9, "dx-mass")}
              ${seen ? `${vec(x, 40, x + vt * 9, 40, "dx-vec-a")}${text(x + 12, 44, "v", "dx-b")}${vec(x, 18, x + a * 9, 18, "dx-arrow")}${text(x + 12, 22, "a", "dx-b")}` : ""}`,
            note: `v = ${num(vt, 1)} m/s, a = ${num(a)} m/s²: tốc độ ngày càng lớn`,
          };
        },
      };
    },
    /** Tăng gấp k thì đại lượng kia tăng gấp k²: hàng trên cùng dài k ô, cả hình có k × k ô. */
    squares({ by, to, max: top, k }) {
      const slider = { name: `${by} tăng gấp mấy`, min: 1, max: top, step: 1, value: k };
      return {
        label: `Hình vuông: ${by.toLowerCase()} là cạnh, ${to} là số ô`, h: 126, cover: true, slider, sweep: (t) => min(k, 1 + floor(t * k)), ms: 1800,
        draw(s) {
          const c = 23;
          const x0 = MID - (s * c) / 2;
          return {
            body: seq(s * s, (i) => rect(x0 + (i % s) * c, 64 + (floor(i / s) - s / 2) * c, c - 3, c - 3, i < s ? "dx-hl" : "dx-fill-a", 4)),
            note: `${by} gấp ${s} → ${to} gấp ${s} × ${s} = ${s * s}`,
          };
        },
      };
    },

    /** k dao động trải đều trong t giây. */
    osc({ k, t }) {
      const w = 256 / k;
      return {
        label: `${k} dao động trong ${t} giây`, h: 104,
        draw: (_, seen) => ({
          body: `${line(12, 50, 268, 50, "dx-axis")}${curve(12, 268, (x) => 50 - 24 * cos((TAU * (x - 12)) / w), "dx-curve dx-thin", 240)}${text(12, 96, "0", "", "start")}${text(268, 96, `${t} s`, "", "end")}
            ${seen ? `${span(12, 12 + w, 16, "", true)}${text(max(12, 18 + w), 21, `T = ${num(t / k)} s`, "dx-b", "start")}` : ""}`,
          note: `${k} dao động chia đều ${t} giây: mỗi dao động ${t} : ${k} = ${num(t / k)} s`,
        }),
      };
    },
    drive({ f0, f }) {
      const row = (y, name, hz, c) => `${text(8, y + 5, name, "", "start")}${curve(86, 270, (x) => y - 11 * sin((TAU * hz * (x - 86)) / 184), c, 150)}`;
      return {
        label: "Tần số riêng, ngoại lực và dao động của vật trong một giây", h: 112, cover: true,
        draw: () => ({
          body: row(18, "Riêng", f0, "dx-curve dx-thin dx-soft") + row(56, "Ngoại lực", f, "dx-curve dx-thin") + row(94, "Vật", f, "dx-sum"),
          note: `Trong 1 giây, vật dao động ${f} lần, theo đúng nhịp ngoại lực`,
        }),
      };
    },

    /* ---------- Sóng ---------- */
    /** Quãng đường sóng đi trong 1 giây (v mét) chứa đúng f bước sóng. */
    emit({ v, f }) {
      const slider = { name: "Số lần nguồn dao động mỗi giây", min: 1, max: 2 * f, step: 1, value: f };
      return {
        label: "Các bước sóng xếp trong quãng đường sóng đi được sau một giây", h: 106, cover: true, slider, sweep: (t) => 1 + round((f - 1) * t), ms: 2000,
        draw(k) {
          const w = 256 / k;
          return {
            body: `${curve(12, 268, (x) => 50 - 18 * sin((TAU * (x - 12)) / w), "dx-curve", 200)}${span(12, 12 + w, 14, "", true)}${text(k > 1 ? 20 + w : MID, k > 1 ? 19 : 10, k > 1 ? `λ = ${num(v / k)} m` : "", "dx-b", "start")}${span(12, 268, 82, `1 giây: ${v} m`)}`,
            note: `Trong 1 giây sóng đi ${v} m, gồm ${k} bước sóng: λ = ${v} : ${k} = ${num(v / k)} m`,
          };
        },
      };
    },
    wave() {
      const slider = time();
      return {
        label: "Sóng hình sin và hai điểm cách nhau nửa bước sóng", h: 104, slider, sweep: run(slider), ms: 3200,
        draw(t) {
          const y = (x) => 64 - 26 * sin(TAU * (x / 128 - t));
          const [a, b] = [84, 148];
          return {
            body: `${line(8, 64, 272, 64, "dx-axis")}${curve(8, 272, y, "dx-curve")}${span(a, b, 22, "½ bước sóng", false, true)}${line(a, 26, a, y(a), "dx-dash")}${line(b, 26, b, y(b), "dx-dash")}${dot(a, y(a), 7, "dx-dot-b")}${dot(b, y(b), 7, "dx-dot-b")}`,
            note: "Điểm này lên đỉnh thì điểm kia xuống đáy: ngược pha, lệch π rad",
          };
        },
      };
    },
    standing({ loops, d }) {
      const slider = time(2);
      const X = (s) => 20 + 240 * s;
      return {
        label: `Sóng dừng có ${loops} bó, hai nút liền nhau cách nhau ${d} cm`, h: 106, slider, sweep: run(slider), ms: 3600,
        draw(t, seen) {
          const y = (k) => (x) => 40 - 28 * k * sin((PI * loops * (x - 20)) / 240);
          return {
            body: `${curve(20, 260, y(1), "dx-dash")}${curve(20, 260, y(-1), "dx-dash")}${curve(20, 260, y(cos(TAU * t)), "dx-curve")}${seq(loops + 1, (i) => dot(X(i / loops), 40, 5, "dx-dot-b"))}
              ${span(X(0), X(1 / loops), 82, `${d} cm`)}${seen ? span(X(1 / loops), X(3 / loops), 82, `λ = ${2 * d} cm`, true) : ""}`,
            note: "Nút (chấm đen) đứng yên. Hai bó liền nhau mới đủ một bước sóng",
          };
        },
      };
    },
    modes({ free }) {
      const slider = { name: "Đổi kiểu dao động", min: 1, max: 3, step: 1, value: 1 };
      return {
        label: free ? "Dây một đầu cố định, một đầu tự do" : "Dây hai đầu cố định", h: 108, slider, sweep: (t) => min(3, 1 + floor(t * 3)), ms: 3000,
        draw(m, seen) {
          const k = free ? m - 0.5 : m;
          const y = (s) => (x) => 44 - (seen ? 30 : 0) * s * sin((PI * k * (x - 20)) / 240);
          return {
            body: `${line(20, 14, 20, 74, "dx-wall")}${free ? line(260, 10, 260, 78, "dx-axis") : line(260, 14, 260, 74, "dx-wall")}
              ${curve(20, 260, y(1), "dx-curve")}${seen ? curve(20, 260, y(-1), "dx-dash") : ""}${free ? dot(260, y(1)(260), 6, "dx-loop dx-bg") : ""}${text(20, 98, "buộc chặt", "", "start")}${text(260, 98, free ? "tự do" : "buộc chặt", "", "end")}`,
            note: `${num(k, 1)} bó sóng: ${free ? "đầu tự do luôn là bụng, nên dư nửa bó" : "hai đầu luôn là nút, nên số bó nguyên"}`,
          };
        },
      };
    },
    interf({ at }) {
      const slider = { name: "Hiệu đường đi của hai sóng", min: 0, max: 1, step: 0.05, value: at };
      return {
        label: "Hai sóng gặp nhau và sóng tổng hợp của chúng", h: 134, cover: true, slider, sweep: swing(slider), ms: 3200,
        draw(d) {
          const y = (x, late) => 11 * sin(TAU * ((x - 60) / 80 - late));
          const k = abs(cos(PI * d));
          return {
            body: `${text(8, 24, "Sóng 1", "", "start")}${curve(60, 272, (x) => 20 - y(x, 0), "dx-curve dx-thin")}${text(8, 58, "Sóng 2", "", "start")}${curve(60, 272, (x) => 54 - y(x, d), "dx-curve dx-thin")}
              ${text(8, 108, "Tổng", "dx-b", "start")}${curve(60, 272, (x) => 104 - y(x, 0) - y(x, d), "dx-sum")}`,
            note: `Lệch ${num(d)} bước sóng: ${k > 0.995 ? "mạnh nhất" : k < 0.005 ? "triệt tiêu, đứng yên" : `còn ${num(k * 100, 0)}% mức mạnh nhất`}`,
          };
        },
      };
    },
    /** Màn giao thoa ánh sáng, vân trung tâm ở mép trái. at = vị trí cần xem; from/to = hai vân cần đo khoảng cách. */
    fringes({ max: top, at, from, to }, picked) {
      const i = 244 / (top + 0.5);
      const X = (k) => 18 + k * i;
      const p = byPick(at, picked);
      const slider = at ? { name: "Vị trí trên màn (khoảng vân)", min: 0, max: top, step: 0.1, value: p } : null;
      return {
        label: "Vân sáng và vân tối trên màn, vân trung tâm ở bên trái", h: 104, slider, sweep: slider && ((t) => p * min(1, t * 1.2)), ms: 1800,
        draw(k, seen) {
          const near = round(k * 2) / 2;
          const on = abs(k - near) < 0.06;
          return {
            body: `${rect(8, 22, 264, 44, "dx-screen", 6)}${seq(66, (j) => { const x = 8 + j * 4; const b = cos((PI * (x + 2 - 18)) / i) ** 2; return b < 0.04 ? "" : `<rect class="dx-light" x="${x}" y="22" width="4" height="44" opacity="${b.toFixed(2)}"/>`; })}
              ${seen ? seq(top + 1, (j) => text(X(j), 86, j || "0")) : text(X(0), 86, "trung tâm", "", "start")}${seen && slider ? `${line(X(k), 12, X(k), 72, "dx-tan")}${path(`M${f1(X(k) - 6)} 4h12l-6 9z`, "dx-pin")}` : ""}${seen && to ? span(X(from), X(to), 13, "", true) : ""}`,
            note: slider ? `Cách vân trung tâm ${num(k, 1)} khoảng vân: ${!on ? "sáng dở dang" : near % 1 ? `vân tối thứ ${floor(near) + 1}` : near ? `vân sáng bậc ${near}` : "vân sáng trung tâm"}` : `Từ vân bậc ${from} tới vân bậc ${to} là ${to - from} khoảng vân`,
          };
        },
      };
    },
    crests({ n }) {
      const step = 232 / (n - 1);
      return {
        label: `${n} ngọn sóng liên tiếp`, h: 96,
        draw: (_, seen) => ({
          body: `${curve(24, 256, (x) => 62 - 18 * cos((TAU * (x - 24)) / step), "dx-curve", 120)}${seq(n, (i) => dot(24 + i * step, 44, 5, "dx-dot-b"))}
            ${seen ? seq(n - 1, (i) => `${path(`M${f1(28 + i * step)} 38Q${f1(24 + (i + 0.5) * step)} 18 ${f1(20 + (i + 1) * step)} 38`, "dx-dash")}${text(24 + (i + 0.5) * step, 18, i + 1, "dx-b")}`) : ""}`,
          note: `${n} ngọn sóng nhưng chỉ có ${n - 1} khoảng giữa chúng`,
        }),
      };
    },
    ints({ k }) {
      const X = (v) => MID + (v * 256) / (2 * k + 1);
      return {
        label: `Các số nguyên từ −${k} đến ${k} trên trục số`, h: 62, cover: true,
        draw: () => ({
          body: `${line(6, 22, 274, 22, "dx-axis")}${seq(2 * k + 1, (i) => `${dot(X(i - k), 22, i === k ? 9 : 6, i === k ? "dx-mass" : "dx-dot-b")}${text(X(i - k), 50, num(i - k), i === k ? "dx-b" : "")}`)}`,
          note: `${k} số âm + số 0 + ${k} số dương = ${2 * k + 1} số`,
        }),
      };
    },

    /* ---------- Điện ---------- */
    circuit({ E, r, R, power, open }) {
      const slider = open ? null : { name: "Đổi điện trở mạch ngoài", min: 0, max: power ? 4 * r : 4 * R, step: 0.5, value: power ? 0 : R };
      return {
        label: "Mạch điện gồm một nguồn và điện trở mạch ngoài", h: [84, power ? 138 : 134], slider, sweep: slider && swing(slider), ms: 3400,
        draw(v, seen) {
          const Ro = slider ? v : Infinity;
          const I = open ? 0 : E / (Ro + r);
          const Ur = I * r;
          const load = open
            ? `${line(232, 20, 232, 38, "dx-axis")}${line(232, 58, 232, 72, "dx-axis")}${line(232, 58, 246, 40, "dx-axis")}${dot(232, 38, 3, "dx-dot-b")}${dot(232, 58, 3, "dx-dot-b")}${text(222, 51, "hở mạch", "", "end")}`
            : `${line(232, 20, 232, 30, "dx-axis")}${line(232, 62, 232, 72, "dx-axis")}${rect(224, 30, 16, 32, "dx-box dx-bg", 3)}${text(216, 51, `R = ${num(seen ? v : power ? 0 : R, 1)} Ω`, "", "end")}`;
          const src = `${line(40, 20, 40, 40, "dx-axis")}${line(40, 52, 40, 72, "dx-axis")}${line(26, 40, 54, 40, "dx-axis")}${line(33, 52, 47, 52, "dx-wall")}${text(62, 43, `ℰ = ${E} V`, "", "start")}${text(62, 60, `r = ${r} Ω`, "", "start")}`;
          const loop = line(40, 20, 232, 20, "dx-axis") + line(40, 72, 232, 72, "dx-axis");
          let bars = "";
          if (seen && power) bars = bar(88, "Dòng điện", r / (Ro + r), "dx-fill-b") + bar(116, "P mạch ngoài", (4 * Ro * r) / (Ro + r) ** 2, "dx-fill-a");
          else if (seen) bars = `${rect(8, 90, (264 * Ur) / E, 16, "dx-fill-b")}${rect(8 + (264 * Ur) / E, 90, 264 * (1 - Ur / E), 16, "dx-fill-a")}${text(8, 126, `trong nguồn ${num(Ur, 1)} V`, "", "start")}${text(272, 126, `ngoài ${num(E - Ur, 1)} V`, "", "end")}`;
          return {
            body: loop + src + load + bars,
            note: open ? `Không có dòng điện nên nguồn không sụt áp: U = ${E} V` : power ? `R = ${num(v, 1)} Ω: I = ${num(I, 1)} A, P mạch ngoài = ${num(I * I * v, 1)} W` : `R = ${num(v, 1)} Ω: I = ${num(I, 2)} A, ${E} V chia thành ${num(Ur, 1)} V và ${num(E - Ur, 1)} V`,
          };
        },
      };
    },
    coulomb({ k }) {
      const slider = { name: "Khoảng cách gấp mấy lần", min: 1, max: 5, step: 0.5, value: k };
      return {
        label: "Hai điện tích và lực giữa chúng khi khoảng cách thay đổi", h: [76, 104], slider, sweep: (t) => 1 + (k - 1) * t, ms: 2000,
        draw(s, seen) {
          const v = seen ? s : 1;
          const x = 24 + v * 46;
          return {
            body: `${line(24, 26, x, 26, "dx-dash")}${dot(24, 26, 13, "dx-red")}${text(24, 31, "+", "dx-on")}${dot(x, 26, 13, "dx-red")}${text(x, 31, "+", "dx-on")}${span(24, x, 50, seen ? "" : "r")}
              ${seen ? `${text(8, 76, "Lực", "", "start")}${rect(8, 84, 264, 12, "dx-track", 6)}${rect(8, 84, 264 / (v * v), 12, "dx-fill-a", 6)}` : ""}`,
            note: `Xa gấp ${num(v, 1)} lần thì lực còn 1/${num(v * v, 2)}`,
          };
        },
      };
    },
    field({ dir }) {
      return {
        label: `Điện tích đặt trong điện trường hướng sang ${dir > 0 ? "phải" : "trái"}`, h: 112, toggle: ["Đổi thành điện tích dương", "Đổi lại điện tích âm"],
        draw(plus, seen) {
          const x = MID;
          return {
            body: `${[18, 56, 94].map((y) => vec(dir > 0 ? 14 : 266, y, dir > 0 ? 262 : 18, y, "dx-axis dx-nofill")).join("")}${text(dir > 0 ? 250 : 30, 42, "E", "dx-b")}
              ${seen ? vec(x, 56, x + dir * (plus ? 74 : -74), 56, "dx-arrow") + text(x + dir * (plus ? 60 : -60), 44, "F", "dx-b") : ""}${dot(x, 56, 14, plus ? "dx-red" : "dx-mass")}${text(x, 61, plus ? "+" : "−", "dx-on")}`,
            note: plus ? "Điện tích dương: lực cùng chiều điện trường" : "Điện tích âm: lực ngược chiều điện trường",
          };
        },
      };
    },
    caps({ mode, C }) {
      const par = mode === "parallel";
      const slider = { name: "Đẩy hai tụ sát lại", min: 0, max: 1, step: 0.05, value: 1 };
      return {
        label: par ? "Hai tụ điện ghép song song" : "Hai tụ điện ghép nối tiếp", h: 116, slider, sweep: run(slider), ms: 1800,
        draw(s, seen) {
          const t = seen ? s : 0;
          const joined = t > 0.97;
          if (par) {
            const g = 34 * (1 - t); // khoảng hở giữa hai tụ
            const x = [MID - g / 2 - 84, MID + g / 2];
            return {
              body: `${x.map((a) => rect(a, 32, 84, 6, "dx-plate") + rect(a, 72, 84, 6, "dx-plate") + (joined ? "" : text(a + 42, 60, `${C} μF`))).join("")}${line(MID, 8, MID, 18, "dx-axis")}${line(x[0] + 42, 18, x[1] + 42, 18, "dx-axis")}${line(MID, 92, MID, 104, "dx-axis")}${line(x[0] + 42, 92, x[1] + 42, 92, "dx-axis")}
                ${x.map((a) => line(a + 42, 18, a + 42, 32, "dx-axis") + line(a + 42, 78, a + 42, 92, "dx-axis")).join("")}${joined ? text(MID, 60, `${2 * C} μF`, "dx-b") : ""}`,
              note: "Song song: bản tụ rộng gấp đôi nên điện dung gấp đôi",
            };
          }
          const g = 26 * (1 - t); // khoảng hở giữa hai tụ
          const top = 21 - g / 2;
          const low = top + 34 + g; // bản trên của tụ dưới
          const plate = (y) => rect(MID - 42, y, 84, 6, "dx-plate");
          return {
            body: `${line(MID, 0, MID, top, "dx-axis")}${line(MID, low + 40, MID, 116, "dx-axis")}${plate(top)}${plate(low + 34)}
              ${joined ? `${line(MID - 42, top + 37, MID + 42, top + 37, "dx-dash")}${text(MID + 76, top + 42, `${num(C / 2)} μF`, "dx-b")}` : `${line(MID, top + 40, MID, low, "dx-axis")}${plate(top + 34)}${plate(low)}${text(MID + 76, top + 25, `${C} μF`)}${text(MID + 76, low + 25, `${C} μF`)}`}`,
            note: "Nối tiếp: khe giữa hai bản dày gấp đôi nên điện dung còn một nửa",
          };
        },
      };
    },

    wires() {
      const slider = { name: "Dây to gấp mấy lần", min: 1, max: 5, step: 0.5, value: 4 };
      return {
        label: "Đoạn dây dẫn to dần và điện trở của nó", h: 104, cover: true, slider, sweep: (t) => 1 + 3 * t, ms: 2000,
        draw(k) {
          const h = 11 * k;
          return {
            body: `${rect(8, 32 - h / 2, 264, h, "dx-track", 4)}${seq(floor(k) * 9, (i) => dot(20 + (i % 9) * 29 + (floor(i / 9) % 2) * 12, 32 + (floor(i / 9) - (floor(k) - 1) / 2) * 11, 3, "dx-dot-b"))}
              ${text(8, 82, "Điện trở", "", "start")}${rect(84, 72, 188, 12, "dx-track", 6)}${rect(84, 72, 188 / k, 12, "dx-fill-b", 6)}`,
            note: `Tiết diện gấp ${num(k, 1)}: nhiều chỗ cho electron đi, điện trở còn 1/${num(k, 1)}`,
          };
        },
      };
    },
    /** Điện tích Q âm và điểm M; gone = lúc đầu đã lấy điện tích thử đi. */
    test({ gone }) {
      return {
        label: "Điện tích Q âm và điểm M ở gần nó", h: 104, toggle: gone ? ["Đặt lại điện tích thử", "Lấy điện tích thử đi"] : ["Lấy điện tích thử đi", "Đặt lại điện tích thử"],
        draw(flip, seen) {
          const has = seen ? flip === !!gone : true;
          const [x, y] = [70, 52];
          return {
            body: `${seen ? seq(8, (i) => { const a = (i * PI) / 4; return vec(x + 42 * cos(a), y + 42 * sin(a), x + 19 * cos(a), y + 19 * sin(a), "dx-axis dx-nofill"); }) : ""}${dot(x, y, 15, "dx-mass")}${text(x, y + 5, "−", "dx-on")}${text(x + 48, 20, "Q", "dx-b")}
              ${seen ? vec(212, y, 152, y, "dx-arrow") + text(156, 40, has ? "F" : "E", "dx-b") : ""}${has ? dot(212, y, 11, "dx-red") + text(212, y + 5, "+", "dx-on") : dot(212, y, 4, "dx-dot-b")}${text(212, 82, "M")}`,
            note: has ? "Điện tích dương bị kéo về phía Q âm, nên điện trường ở M cũng hướng vào Q" : "Không còn điện tích thử, điện trường ở M vẫn còn nguyên",
          };
        },
      };
    },

    /* ---------- Cơ học, đo lường, hạt nhân ---------- */
    carts() {
      const slider = time();
      const cart = (x, y, n, m) => `${seq(n, (i) => rect(x, y - 12 - i * 10, 30, 9, "dx-fill-a", 2))}${dot(x + 7, y, 5, "dx-dot-b")}${dot(x + 23, y, 5, "dx-dot-b")}${vec(x - 26, y - 8, x - 3, y - 8, "dx-arrow")}${text(x + 36, y - 6, m, "", "start")}`;
      return {
        label: "Hai xe chịu lực đẩy như nhau, xe dưới nặng gấp ba", h: 116, slider, sweep: run(slider), ms: 2200,
        draw(t) {
          return {
            body: `${line(6, 46, 274, 46, "dx-axis")}${line(6, 106, 274, 106, "dx-axis")}${cart(32 + 168 * t * t, 41, 1, "nhẹ")}${cart(32 + 56 * t * t, 101, 3, "nặng")}`,
            note: "Lực đẩy như nhau: xe nặng gấp ba tăng tốc chậm hơn ba lần",
          };
        },
      };
    },
    pair({ a, b }) {
      return {
        label: `${cap(a)} đặt trên ${b}`, h: 128,
        draw: (_, seen) => ({
          body: `${rect(62, 34, 156, 26, "dx-fill-a", 5)}${rect(12, 60, 256, 28, "dx-track", 5)}${text(MID, 52, a, "dx-on")}${text(MID, 79, b, "dx-plain")}
            ${seen ? `${vec(200, 62, 200, 110, "dx-arrow")}${text(208, 112, "lực ép", "dx-b", "start")}${vec(80, 58, 80, 10, "dx-vec-a")}${text(88, 20, "phản lực", "dx-b", "start")}` : ""}`,
          note: `Lực ép đặt vào ${b}, phản lực đặt vào ${a}: hai vật khác nhau`,
        }),
      };
    },
    ruler({ cm }) {
      return {
        label: `Đoạn ${cm} cm đặt trên thước dài 1 m`, h: 72,
        draw: (_, seen) => ({
          body: `${rect(14, 24, 252, 16, "dx-track", 3)}${rect(14, 24, 2.52 * cm, 16, "dx-fill-a", 3)}${seq(11, (i) => line(14 + 25.2 * i, 40, 14 + 25.2 * i, i % 5 ? 45 : 49, "dx-axis"))}
            ${text(14, 16, seen ? `${cm} cm = ${num(cm / 100)} m` : `${cm} cm`, "dx-b", "start")}${text(14, 66, "0", "", "start")}${text(140, 66, "½ m")}${text(266, 66, "1 m", "", "end")}`,
          note: `${cm} cm chỉ là ${cm} phần trăm của một mét`,
        }),
      };
    },
    nucleus({ A, Z }) {
      const spot = [[0, 0], [1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87], [1.5, 0.87], [-1.5, 0.87], [-1.5, -0.87], [1.5, -0.87]];
      const isP = (i) => floor(((i + 1) * Z) / A) > floor((i * Z) / A);
      return {
        label: `Hạt nhân gồm ${A} hạt`, h: 96,
        draw: (_, seen) => ({
          body: spot.slice(0, A).map(([x, y], i) => { const [cx, cy] = [MID + x * 27, 48 + y * 27]; return seen && isP(i) ? dot(cx, cy, 13, "dx-red") + text(cx, cy + 5, "+", "dx-on") : dot(cx, cy, 13, seen ? "dx-ghost" : "dx-loop"); }).join(""),
          note: `${Z} proton (+) và ${A - Z} neutron, tất cả ${A} hạt`,
        }),
      };
    },

    /* ---------- Toán ---------- */
    graph({ f, x: [x0, x1], y: [y0, y1], start, tangent }, picked) {
      const H = 166;
      const X = (x) => 10 + ((x - x0) / (x1 - x0)) * (W - 20);
      const Y = (y) => H - 8 - ((y - y0) / (y1 - y0)) * (H - 16);
      const pts = Array.from({ length: 121 }, (_, i) => x0 + ((x1 - x0) * i) / 120).filter((x) => f(x) >= y0 - 1e-9 && f(x) <= y1 + 1e-9);
      const [lo, hi] = [Math.ceil(pts[0] * 10 - 1e-6) / 10, floor(pts[pts.length - 1] * 10 + 1e-6) / 10];
      const slider = { name: "Kéo để đổi hoành độ", min: lo, max: hi, step: 0.1, value: min(hi, max(lo, byPick(start, picked))) };
      return {
        label: "Đồ thị hàm số với một điểm kéo được", h: H, cover: true, slider, sweep: swing(slider), ms: 3400,
        draw(x, seen) {
          const k = (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
          const dx = 32 / Math.hypot((W - 20) / (x1 - x0), (k * (H - 16)) / (y1 - y0));
          const tick = (i) => (i && i > x0 + 0.2 && i < x1 - 0.2 ? line(X(i), Y(0) - 3, X(i), Y(0) + 3, "dx-axis") + text(X(i), Y(0) + 17, num(i)) : "");
          return {
            body: `${line(10, Y(0), W - 10, Y(0), "dx-axis")}${line(X(0), 6, X(0), H - 6, "dx-axis")}${path(`M${pts.map((p) => `${f1(X(p))} ${f1(Y(f(p)))}`).join("L")}`, "dx-curve")}
              ${seen ? seq(floor(x1) - Math.ceil(x0) + 1, (i) => tick(Math.ceil(x0) + i)) : ""}${seen ? `${tangent ? line(X(x - dx), Y(f(x) - k * dx), X(x + dx), Y(f(x) + k * dx), "dx-tan") : ""}${dot(X(x), Y(f(x)), 7, "dx-mass")}` : ""}`,
            note: `x = ${num(x, 1)} · y = ${num(f(x), 2)}${tangent ? ` · hệ số góc = ${num(round(k * 100) / 100, 1)}` : ""}`,
          };
        },
      };
    },
    area({ f, x: [x0, x1], y: [y0, y1], b, term }) {
      const H = 150;
      const X = (x) => 22 + ((x - x0) / (x1 - x0)) * (W - 44);
      const Y = (y) => H - 24 - ((y - y0) / (y1 - y0)) * (H - 34);
      const slider = { name: "Kéo để đổi cận trên", min: x0, max: x1, step: 0.1, value: b };
      return {
        label: "Phần diện tích dưới đồ thị, tính từ 0 đến cận trên", h: H, slider, sweep: run(slider), ms: 2200,
        draw(v, seen) {
          const u = seen ? v : b;
          return { // các hàm dùng ở đây đều bậc nhất nên hình thang cho diện tích đúng
            body: `${path(`M${f1(X(0))} ${f1(Y(0))}V${f1(Y(f(0)))}L${f1(X(u))} ${f1(Y(f(u)))}V${f1(Y(0))}Z`, "dx-area")}${line(X(x0), Y(0), X(x1), Y(0), "dx-axis")}${line(X(0), 8, X(0), Y(0), "dx-axis")}
              ${line(X(x0), Y(f(x0)), X(x1), Y(f(x1)), "dx-curve")}${line(X(u), Y(0), X(u), Y(f(u)), "dx-tan")}${seq(x1 - x0 + 1, (i) => text(X(x0 + i), H - 6, num(x0 + i)))}`,
            note: term ? `Riêng số hạng ${term} đã góp ${term}x: tới x = ${num(u, 1)} là ${num(term * u, 1)}` : `Cận trên ${num(u, 1)}: chiều cao ${num(f(u), 1)}, diện tích ${num(((f(0) + f(u)) / 2) * u, 2)}`,
          };
        },
      };
    },
    steps({ start, d, n }) {
      const X = (i) => 26 + (i * 228) / (n - 1);
      return {
        label: `${n} số hạng đầu của một dãy số`, h: 92,
        draw: (_, seen) => ({
          body: seq(n, (i) => `${i && seen ? `${path(`M${f1(X(i - 1))} 48Q${f1((X(i - 1) + X(i)) / 2)} 14 ${f1(X(i))} 48`, "dx-dash")}${text((X(i - 1) + X(i)) / 2, 18, `+${d}`, "dx-b")}` : ""}${dot(X(i), 55, 8, i ? "dx-dot-b" : "dx-mass")}${text(X(i), 84, `u${"₁₂₃₄₅₆"[i]}`)}`),
          note: `Bắt đầu từ ${start}, bước ${n - 1} lần, mỗi lần cộng ${d}: ${start} + ${n - 1} × ${d} = ${start + (n - 1) * d}`,
        }),
      };
    },
    bars({ values }) {
      const top = max(...values);
      const w = 200 / values.length;
      return {
        label: `Các số hạng ${values.join(", ")}`, h: 132,
        draw: () => ({
          body: values.map((v, i) => { const h = (v / top) * 84; const x = 40 + i * w + w / 2; return `${rect(x - 21, 106 - h, 42, h, "dx-fill-a", 5)}${text(x, 98 - h, v, "dx-b")}${text(x, 126, `u${"₁₂₃₄"[i]}`)}`; }).join(""),
          note: `Tổng = ${values.join(" + ")} = ${values.reduce((a, b) => a + b, 0)}`,
        }),
      };
    },
    mid({ a, b }) {
      const X = (v) => 20 + v * 20;
      const m = (a + b) / 2;
      return {
        label: `Trục số, đánh dấu ${a} và ${b}`, h: 80,
        draw: (_, seen) => ({
          body: `${line(X(0), 42, X(12), 42, "dx-axis")}${line(X(a), 42, X(b), 42, "dx-curve")}${seen ? `${seq(13, (i) => line(X(i), 38, X(i), 46, "dx-axis"))}${span(X(a), X(m), 22, num((b - a) / 2), false, true)}${span(X(m), X(b), 22, num((b - a) / 2), false, true)}${dot(X(m), 42, 8, "dx-hl")}${text(X(m), 70, num(m), "dx-b")}` : ""}
            ${dot(X(a), 42, 8, "dx-mass")}${dot(X(b), 42, 8, "dx-mass")}${text(X(a), 70, a)}${text(X(b), 70, b)}`,
          note: `${num(m)} cách ${a} và ${b} đều nhau, mỗi bên ${num((b - a) / 2)}`,
        }),
      };
    },
    /** total chấm: a chấm tô màu, b chấm khoanh, both chấm có cả hai. given = nhóm đã biết, các chấm ngoài nhóm mờ đi. */
    dots({ total, a, both, b, la, lb, given }) {
      return {
        label: `${total} trường hợp: ${a} thuộc ${la}, ${b} thuộc ${lb}, ${both} thuộc cả hai`, h: 104,
        draw: (_, seen) => ({
          body: `${seq(total, (i) => { const [inA, inB] = [i < a, i >= a - both && i < a - both + b]; const [x, y] = [23 + (i % 10) * 26, 18 + floor(i / 10) * 32]; const out = seen && !(given === "a" ? inA : inB); return `<g${out ? ' class="dx-out"' : ""}>${dot(x, y, 7, inA ? "dx-fill-a" : "dx-track")}${inB ? dot(x, y, 11, "dx-loop") : ""}</g>`; })}
            ${dot(18, 90, 7, "dx-fill-a")}${text(30, 95, cap(la), "", "start")}${dot(156, 90, 8, "dx-loop")}${text(170, 95, cap(lb), "", "start")}`,
          note: `Đã biết ${given === "a" ? la : lb}: chỉ còn xét ${given === "a" ? a : b} trường hợp, trong đó ${both} thuộc cả hai`,
        }),
      };
    },
    bag({ red, green }) {
      return {
        label: `Hộp có ${red} bi đỏ (Đ) và ${green} bi xanh (X)`, h: 72, toggle: ["Bỏ lại vào hộp", "Lấy ra 1 bi đỏ"],
        draw(back, seen) {
          const gone = seen && !back;
          const step = min(32, 250 / (red + green));
          const x0 = MID - (step * (red + green - 1)) / 2;
          return {
            body: `${rect(6, 8, 268, 56, "dx-box", 12)}${seq(red + green, (i) => (gone && i === 0 ? dot(x0, 36, 12, "dx-loop dx-gone") : `${dot(x0 + i * step, 36, 12, i < red ? "dx-red" : "dx-green")}${text(x0 + i * step, 41, i < red ? "Đ" : "X", "dx-on")}`))}`,
            note: gone ? `Đã lấy ra 1 bi đỏ: còn ${red - 1} đỏ và ${green} xanh, tất cả ${red + green - 1} bi` : `Lúc đầu: ${red} đỏ và ${green} xanh, tất cả ${red + green} bi`,
          };
        },
      };
    },
    venn({ a, b, c }) {
      return {
        label: "Hai tập hợp A và B có phần chung", h: 116,
        draw: (_, seen) => ({
          body: `${seen ? path("M140 25A48 48 0 0 1 140 99A48 48 0 0 1 140 25Z", "dx-hl") : ""}${dot(110, 62, 48, "dx-loop")}${dot(170, 62, 48, "dx-loop")}${text(52, 28, "A", "dx-b")}${text(228, 28, "B", "dx-b")}
            ${seen ? text(88, 67, a) + text(140, 67, b, "dx-b") + text(192, 67, c) : ""}`,
          note: `Chỉ số ${b} nằm trong cả hai vòng: đó là phần chung A ∩ B`,
        }),
      };
    },
    /** Nửa trục x ≥ a và phần còn lại. */
    ray({ a }) {
      const X = (v) => MID + (v - a) * 34;
      return {
        label: `Trục số với phần x ≥ ${a}`, h: 84,
        draw: (_, seen) => ({
          body: `${line(8, 44, 272, 44, "dx-axis")}${seq(7, (i) => (i === 3 ? "" : line(X(a - 3 + i), 40, X(a - 3 + i), 48, "dx-axis")))}${vec(MID, 44, 268, 44, "dx-vec-a")}${text(212, 26, `x ≥ ${a}`, "dx-b")}
            ${seen ? `${vec(MID, 58, 12, 58, "dx-arrow")}${dot(MID, 58, 5, "dx-loop dx-bg")}${text(66, 26, `x < ${a}`, "dx-b")}` : ""}${dot(MID, 44, 6, "dx-mass")}${text(MID, 80, a, "dx-b")}`,
          note: `Số ${a} đã thuộc x ≥ ${a}, nên phần còn lại không có số ${a}`,
        }),
      };
    },
    subsets({ k }) {
      const all = Array.from({ length: 2 ** k }, (_, i) => "abcd".split("").filter((_c, j) => (i >> j) & 1).join("; ")).sort((p, q) => p.length - q.length || p.localeCompare(q));
      const rows = all.length / 4;
      return {
        label: `Tất cả tập con của tập có ${k} phần tử`, h: rows * 26 + 8, cover: true,
        draw: () => ({
          body: all.map((t, i) => { const [x, y] = [8 + (i % 4) * 67, 6 + floor(i / 4) * 26]; return rect(x, y, 62, 21, i ? "dx-track" : "dx-hl", 5) + text(x + 31, y + 15, t || "∅", i ? "dx-plain" : "dx-plain dx-b"); }).join(""),
          note: `${Array(k).fill(2).join(" × ")} = ${2 ** k} tập con, tính cả tập rỗng ∅`,
        }),
      };
    },
    cube({ a }) {
      const s = a === 1 ? "" : a;
      return {
        label: `Hình lập phương cạnh ${a}`, h: 150,
        draw: (_, seen) => ({
          body: `${[[108, 14, 108, 104], [108, 104, 198, 104], [108, 104, 60, 138]].map((p) => line(...p, "dx-dash")).join("")}${path("M60 48H150V138H60ZM60 48L108 14H198L150 48M198 14V104L150 138", "dx-box")}
            ${seen ? `${line(60, 138, 198, 104, "dx-vec-a")}${line(60, 138, 198, 14, "dx-arrow")}${text(112, 121, `${s}√2`, "dx-b")}${text(104, 78, `${s}√3`, "dx-b")}` : ""}`,
          note: `Chéo mặt đáy ${s}√2, chéo xuyên lòng hộp ${s}√3: dài hơn vì còn góp thêm cạnh đứng`,
        }),
      };
    },
  };

  const reduced = () => (window.LabPrefs?.reducedMotion ? window.LabPrefs.reducedMotion() : matchMedia("(prefers-reduced-motion: reduce)").matches);

  /** Gắn hình vào host. seen = đã chọn; picked = phương án đã chọn; look(k) báo vị trí thanh trượt (0 đến 1) cho nhân vật nhìn theo. */
  function mount(host, spec, { seen = false, picked = null, look = () => {} } = {}) {
    if (!spec) return;
    const s = SCENES[spec.type](spec, picked);
    if (!seen && s.cover && !spec.open) {
      host.innerHTML = '<p class="dx-cover">Đoán trước nhé. Bạn chọn xong thì hình mới hiện ra để tự kiểm tra.</p>';
      return;
    }
    const sl = seen ? s.slider : null;
    const moving = seen && !!s.sweep && !reduced();
    host.innerHTML = `<div class="dx-scene"><svg class="dx-svg" viewBox="0 0 ${W} ${[s.h].flat().at(seen ? -1 : 0)}" role="img" aria-label="${esc(s.label)}"></svg>${seen ? '<p class="dx-note no-math"></p>' : ""}
      ${sl ? `<div class="dx-ctl">${moving ? '<button type="button" class="dx-btn" data-dx-play>Chạy lại</button>' : ""}
        <label class="dx-slide"><span>${esc(sl.name)}</span><input type="range" class="dx-range" min="${sl.min}" max="${sl.max}" step="${sl.step}" value="${sl.value}"></label></div>` : ""}
      ${seen && s.toggle ? `<div class="dx-ctl"><button type="button" class="dx-btn" data-dx-toggle>${esc(s.toggle[0])}</button></div>` : ""}</div>`;
    const [svg, note, range, toggle] = ["svg", ".dx-note", ".dx-range", "[data-dx-toggle]"].map((q) => host.querySelector(q));
    let state = s.slider ? s.slider.value : false;
    const paint = () => {
      const r = s.draw(state, seen);
      svg.innerHTML = r.body;
      if (!note) return;
      note.textContent = r.note || "";
      if (!range) return;
      range.value = state;
      range.setAttribute("aria-valuetext", r.note);
      look((state - sl.min) / (sl.max - sl.min));
    };
    let raf = 0;
    const play = () => {
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const tick = (now) => {
        if (!svg.isConnected) return;
        const t = min(1, (now - t0) / (s.ms || 2600));
        state = t < 1 ? s.sweep(max(0, t)) : s.back ? sl.value : s.sweep(1);
        paint();
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    // Phím hoặc ngón tay vừa chạm thanh kéo thì dừng tự chạy, kể cả khi giá trị chưa đổi (Home lúc đang ở 0 không phát "input").
    range?.addEventListener("keydown", (e) => { if (e.key !== "Tab") cancelAnimationFrame(raf); });
    range?.addEventListener("pointerdown", () => cancelAnimationFrame(raf));
    range?.addEventListener("input", () => { cancelAnimationFrame(raf); state = Number(range.value); paint(); });
    host.querySelector("[data-dx-play]")?.addEventListener("click", play);
    toggle?.addEventListener("click", () => { state = !state; toggle.textContent = s.toggle[state ? 1 : 0]; paint(); });
    if (sl && !moving && s.sweep && !s.back) state = s.sweep(1); // tắt chuyển động: đứng ở khung cuối
    paint();
    if (moving) play();
  }

  window.LabDxScenes = { SCENES, mount };
})();

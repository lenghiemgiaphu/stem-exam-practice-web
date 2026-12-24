/* LabLuyen — graph.js: đồ thị đa thức kéo được (bậc 1 đến 4).
 * Người học kéo điểm M dọc đồ thị: tiếp tuyến xoay theo, đoạn đã đi qua được tô màu theo dấu của y' (chàm = đi lên, cam = đi xuống).
 * Dùng chung cho hai nơi: màn đầu landing (components/landing/graph-play.tsx) và phần giải thích của câu hỏi hàm số (study.js nạp lười).
 * Không phụ thuộc thư viện. html() trả về chuỗi nên landing dựng sẵn được trên máy chủ; mount() chỉ gắn thao tác. Kiểu dáng: graph.css. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LabGraph = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const W = 480, H = 360, PAD = 14;
  const SUP = { 2: "²", 3: "³", 4: "⁴" };
  const evalAt = (c, x) => c.reduceRight((s, a) => s * x + a, 0);
  const derive = (c) => c.slice(1).map((a, i) => a * (i + 1));
  const n1 = (v) => Math.round(v * 10) / 10;
  const n2 = (v) => Math.round(v * 100) / 100 + 0; // + 0 để không in ra "-0"
  const vi = (v) => String(n2(v)).replace("-", "−").replace(".", ",");

  /** "$y = x^3 - 3x^2 + 2$" → [2, 0, -3, 1] (hệ số theo bậc tăng dần). Không phải đa thức một biến bậc 1–4 với hệ số thập phân thì trả về null. */
  function parse(text) {
    const m = String(text || "").match(/\$\s*(?:y|f\(x\))\s*=\s*([-+0-9x^.,{}\s]+)\$/);
    if (!m) return null;
    const src = m[1].replace(/[\s{}]/g, "").replace(/,/g, ".");
    const re = /([+-]?)(\d+(?:\.\d+)?)?(x(?:\^(\d))?)?/y;
    const c = [0, 0, 0, 0, 0];
    let i = 0;
    while (i < src.length) {
      re.lastIndex = i;
      const t = re.exec(src);
      if (!t || !t[0] || (!t[2] && !t[3]) || (i && !t[1])) return null;
      const deg = t[3] ? Number(t[4] || 1) : 0;
      if (deg > 4) return null;
      c[deg] += (t[1] === "-" ? -1 : 1) * Number(t[2] || 1);
      i = re.lastIndex;
    }
    while (c.length > 1 && !c[c.length - 1]) c.pop();
    return c.length > 1 ? c : null;
  }

  /** Nghiệm thực của y' trong khoảng nhìn (dò đổi dấu rồi chia đôi; đủ chính xác để vẽ và để bắt điểm cực trị). */
  function criticals(c, lo = -20, hi = 20) {
    const d = derive(c), out = [];
    let a = lo, fa = evalAt(d, a);
    for (let k = 1; k <= 4000; k++) {
      const b = lo + ((hi - lo) * k) / 4000, fb = evalAt(d, b);
      if (fb === 0) out.push(b);
      else if (fa * fb < 0) {
        let l = a, r = b;
        for (let s = 0; s < 50; s++) { const mid = (l + r) / 2; if (evalAt(d, l) * evalAt(d, mid) <= 0) r = mid; else l = mid; }
        out.push((l + r) / 2);
      }
      a = b; fa = fb;
    }
    return out.map((x) => (Math.abs(x - n2(x)) < 1e-6 ? n2(x) : x));
  }

  /** Khung nhìn: thấy trọn các điểm cực trị và phần đồ thị đi tiếp ở hai đầu. */
  function frame(c) {
    const cr = criticals(c);
    const mid = cr.length ? (cr[0] + cr[cr.length - 1]) / 2 : 0;
    const half = cr.length > 1 ? (cr[cr.length - 1] - cr[0]) / 2 + 1.5 : 3;
    const x0 = Math.floor(mid - half), x1 = Math.ceil(mid + half);
    const ys = cr.map((x) => evalAt(c, x));
    if (!ys.length) ys.push(evalAt(c, x0), evalAt(c, x1));
    if (cr.length === 1) ys.push(evalAt(c, mid - half), evalAt(c, mid + half)); // parabol: thấy cả hai nhánh
    const lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), pad = cr.length === 1 ? 1 : Math.max(1.5, (hi - lo) * 0.4);
    return { x0, x1, y0: Math.floor(lo - pad), y1: Math.ceil(hi + pad), cr };
  }

  function model(c) {
    const f = frame(c), d = derive(c);
    const sx = (x) => PAD + ((x - f.x0) / (f.x1 - f.x0)) * (W - 2 * PAD);
    const sy = (y) => H - PAD - ((y - f.y0) / (f.y1 - f.y0)) * (H - 2 * PAD);
    const ix = (px) => f.x0 + ((px - PAD) / (W - 2 * PAD)) * (f.x1 - f.x0);
    // chỉ cho M đi tới chỗ đồ thị còn nằm trong khung
    let lo = f.x0, hi = f.x1;
    const inside = (x) => { const y = evalAt(c, x); return y >= f.y0 && y <= f.y1; };
    while (!inside(lo) && lo < hi) lo = n1(lo + 0.1);
    while (!inside(hi) && hi > lo) hi = n1(hi - 0.1);
    return { ...f, c, d, sx, sy, ix, lo, hi };
  }

  function path(m, a, b) {
    const steps = Math.max(8, Math.round((b - a) * 24));
    let s = "";
    for (let k = 0; k <= steps; k++) { const x = a + ((b - a) * k) / steps; s += `${k ? "L" : "M"}${m.sx(x).toFixed(1)} ${m.sy(evalAt(m.c, x)).toFixed(1)}`; }
    return s;
  }
  const slope = (m, x) => { const v = evalAt(m.d, x); return Math.abs(v) < 0.005 ? 0 : v; };
  const isTurn = (m, x) => m.cr.some((t) => Math.abs(t - x) < 1e-6);
  function describe(m, x) {
    const s = slope(m, x);
    return s > 0 ? "đồ thị đang đi lên" : s < 0 ? "đồ thị đang đi xuống" : isTurn(m, x) ? "tiếp tuyến nằm ngang" : "đồ thị đi ngang";
  }
  const readout = (m, x) => `Tại x = ${vi(x)}: y′ = ${vi(slope(m, x))}, ${describe(m, x)}.`;

  function tangent(m, x) {
    const s = slope(m, x), y = evalAt(m.c, x);
    const ux = (W - 2 * PAD) / (m.x1 - m.x0), uy = (H - 2 * PAD) / (m.y1 - m.y0);
    const len = 78 / Math.hypot(ux, s * uy); // nửa độ dài không đổi trên màn hình
    return [m.sx(x - len), m.sy(y - s * len), m.sx(x + len), m.sy(y + s * len)].map((v) => v.toFixed(1));
  }

  /** Tên hàm số dạng chữ thường, dùng cho nhãn trợ năng: "y = x³ − 3x² + 2". */
  function name(c) {
    let s = "";
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k];
      if (!a) continue;
      s += `${s ? (a < 0 ? " − " : " + ") : a < 0 ? "−" : ""}${Math.abs(a) === 1 && k ? "" : vi(Math.abs(a))}${k ? "x" + (SUP[k] || "") : ""}`;
    }
    return `y = ${s}`;
  }

  /** Mã HTML của khối đồ thị. id phải khác nhau nếu trang có nhiều đồ thị; start là hoành độ ban đầu của M.
   * @param {number[]} c
   * @param {{ id?: string, start?: number }} [opts] */
  function html(c, { id = "g", start } = {}) {
    const m = model(c), x = start === undefined ? n1(m.lo + (m.hi - m.lo) * 0.12) : start;
    let grid = "", ticks = "";
    const every = (span) => (span > 24 ? 5 : span > 12 ? 2 : 1);
    const gx = every(m.x1 - m.x0), gy = every(m.y1 - m.y0);
    for (let k = Math.ceil(m.x0 / gx) * gx; k <= m.x1; k += gx) {
      grid += `M${m.sx(k).toFixed(1)} ${PAD}V${H - PAD}`;
      if (k) ticks += `<text x="${m.sx(k).toFixed(1)}" y="${(m.sy(0) + 17).toFixed(1)}" text-anchor="middle">${vi(k)}</text>`;
    }
    for (let k = Math.ceil(m.y0 / gy) * gy; k <= m.y1; k += gy) grid += `M${PAD} ${m.sy(k).toFixed(1)}H${W - PAD}`;
    const stops = [m.lo, ...m.cr.filter((t) => t > m.lo && t < m.hi), m.hi];
    let runs = "";
    for (let k = 0; k < stops.length - 1; k++) {
      const up = evalAt(m.d, (stops[k] + stops[k + 1]) / 2) > 0;
      runs += `<path class="gp-run ${up ? "is-up" : "is-down"}" d="${path(m, stops[k], stops[k + 1])}"/>`;
    }
    const [x1, y1, x2, y2] = tangent(m, x), mx = m.sx(x).toFixed(1), my = m.sy(evalAt(c, x)).toFixed(1);
    return `<div class="gp" data-gp="${c.join(",")}" data-x="${x}">
      <svg class="gp-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
        <defs><clipPath id="${id}-seen"><rect class="gp-seen" x="${mx}" y="0" width="0" height="${H}"/></clipPath></defs>
        <path class="gp-grid" d="${grid}"/>
        <path class="gp-axis" d="M${PAD} ${m.sy(0).toFixed(1)}H${W - PAD}${m.x0 <= 0 && m.x1 >= 0 ? `M${m.sx(0).toFixed(1)} ${PAD}V${H - PAD}` : ""}"/>
        <g class="gp-ticks">${ticks}</g>
        <path class="gp-curve" d="${path(m, m.lo, m.hi)}"/>
        <g clip-path="url(#${id}-seen)">${runs}</g>
        <line class="gp-tan" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>
        <g class="gp-m" transform="translate(${mx} ${my})"><circle class="gp-hit" r="26"/><circle class="gp-dot" r="9"/><text x="0" y="-17" text-anchor="middle">M</text></g>
      </svg>
      <input class="gp-range" type="range" min="${m.lo}" max="${m.hi}" step="0.1" value="${x}" aria-label="Hoành độ điểm M trên đồ thị ${name(c)}" aria-valuetext="${readout(m, x)}"/>
      <p class="gp-read" aria-hidden="true">${readout(m, x)}</p>
      <p class="gp-key" aria-hidden="true"><span><i class="is-up"></i>đi lên, y′ &gt; 0</span><span><i class="is-down"></i>đi xuống, y′ &lt; 0</span></p>
    </div>`;
  }

  /** Gắn thao tác cho một khối do html() tạo ra. onSeen(tỉ lệ) báo phần đồ thị đã được khám phá (0–1). Trả về hàm gỡ.
   * @param {Element} box
   * @param {{ onSeen?: (ratio: number) => void }} [opts] */
  function mount(box, { onSeen } = {}) {
    const el = box.matches(".gp") ? box : box.querySelector(".gp");
    if (!el || el.dataset.on) return () => {};
    el.dataset.on = "1";
    const m = model(el.dataset.gp.split(",").map(Number));
    const $ = (s) => el.querySelector(s);
    const svg = $(".gp-svg"), range = $(".gp-range"), seen = $(".gp-seen"), dot = $(".gp-m"), tan = $(".gp-tan"), read = $(".gp-read");
    let x = Number(el.dataset.x), lo = x, hi = x;
    const draw = (v) => {
      x = n2(Math.min(m.hi, Math.max(m.lo, v))); // tính bằng đúng số x đang hiện, để học sinh thay vào thấy khớp
      const near = m.cr.find((t) => Math.abs(t - x) < 0.06); // bắt nhẹ vào điểm cực trị để đọc được y' = 0
      if (near !== undefined) x = near;
      lo = Math.min(lo, x); hi = Math.max(hi, x);
      seen.setAttribute("x", m.sx(lo) - 1); seen.setAttribute("width", m.sx(hi) - m.sx(lo) + 2);
      dot.setAttribute("transform", `translate(${m.sx(x).toFixed(1)} ${m.sy(evalAt(m.c, x)).toFixed(1)})`);
      ["x1", "y1", "x2", "y2"].forEach((k, i) => tan.setAttribute(k, tangent(m, x)[i]));
      const s = slope(m, x);
      el.dataset.dir = s > 0 ? "up" : s < 0 ? "down" : "flat";
      const t = readout(m, x);
      read.textContent = t; range.setAttribute("aria-valuetext", t);
      if (onSeen) onSeen((hi - lo) / (m.hi - m.lo));
    };
    const onInput = () => { draw(Number(range.value)); };
    const toX = (e) => { const r = svg.getBoundingClientRect(); return m.ix(((e.clientX - r.left) / r.width) * W); };
    let drag = false;
    const down = (e) => { if (e.button) return; drag = true; svg.setPointerCapture(e.pointerId); el.classList.add("is-drag"); draw(toX(e)); range.value = x; e.preventDefault(); };
    const move = (e) => { if (!drag) return; draw(toX(e)); range.value = x; };
    const up = () => { drag = false; el.classList.remove("is-drag"); };
    range.addEventListener("input", onInput);
    svg.addEventListener("pointerdown", down); svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    el.dataset.dir = slope(m, x) > 0 ? "up" : "down";
    return () => { range.removeEventListener("input", onInput); svg.removeEventListener("pointerdown", down); svg.removeEventListener("pointermove", move); svg.removeEventListener("pointerup", up); svg.removeEventListener("pointercancel", up); delete el.dataset.on; };
  }

  return { parse, html, mount, name, criticals, evalAt, derive, model };
});

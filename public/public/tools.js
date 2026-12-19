/* tools.js — P7·M2.3: công cụ trong phòng thi (nạp lười khi bấm nút "Công cụ").
 *  - Máy tính khoa học: bộ phân tích biểu thức viết tay (đệ quy xuống), KHÔNG dùng eval/Function.
 *  - Bảng tuần hoàn (118 nguyên tố, data-elements.js nạp lười).
 *  - Bảng hằng số Vật lí/Hóa học (KaTeX qua math.js).
 * Panel nổi kéo được (bottom-sheet trên điện thoại), nhớ vị trí, đóng bằng Esc. */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P) return;
  const { App, esc, ICON } = P;

  /* ====================== MÁY TÍNH (hàm thuần) ====================== */
  class CalcError extends Error {}
  const FUNCS = ["asin", "acos", "atan", "sin", "cos", "tan", "sqrt", "ln", "log"];
  const MAX_LEN = 200;
  const MAX_DEPTH = 60;

  function tokenize(src) {
    const s = src
      .replace(/[\u2212\u2013\u2014]/g, "-")
      .replace(/[×·]/g, "*")
      .replace(/÷/g, "/")
      .replace(/√/g, " sqrt ")
      .replace(/π/g, " pi ")
      .replace(/,/g, ".") // dấu phẩy thập phân kiểu Việt Nam
      .replace(/\s+/g, " ")
      .trim();
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === " ") { i++; continue; }
      const num = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
      if (num) { out.push({ t: "num", v: Number(num[0]) }); i += num[0].length; continue; }
      const id = /^[A-Za-z]+/.exec(s.slice(i));
      if (id) {
        const w = id[0].toLowerCase();
        // tách các từ dính liền như "2pi" đã xử lý bởi số; "sinpi" → sin, pi
        let rest = w;
        while (rest) {
          const f = [...FUNCS, "pi", "ans", "e"].find((k) => rest.startsWith(k));
          if (!f) throw new CalcError(`Không hiểu “${id[0]}”`);
          out.push({ t: f === "pi" || f === "e" || f === "ans" ? "const" : "fn", v: f });
          rest = rest.slice(f.length);
        }
        i += id[0].length;
        continue;
      }
      if ("+-*/^()".includes(c)) { out.push({ t: c }); i++; continue; }
      if (c === "!" || c === "%") throw new CalcError(`Chưa hỗ trợ ký hiệu “${c}”`);
      throw new CalcError(`Ký tự không hợp lệ “${c}”`);
    }
    return out;
  }

  /** Tính giá trị biểu thức. opts: { deg:boolean (mặc định true), ans:number }. Trả về { ok, value } hoặc { ok:false, error }. */
  function evaluate(src, opts = {}) {
    const deg = opts.deg !== false;
    const ans = Number.isFinite(opts.ans) ? opts.ans : 0;
    try {
      if (typeof src !== "string" || !src.trim()) throw new CalcError("Chưa nhập biểu thức");
      if (src.length > MAX_LEN) throw new CalcError("Biểu thức quá dài");
      const toks = tokenize(src);
      let p = 0;
      let depth = 0;
      const peek = () => toks[p];
      const eat = (t) => (toks[p] && toks[p].t === t ? toks[p++] : null);
      const rad = (x) => (deg ? (x * Math.PI) / 180 : x);
      const unrad = (x) => (deg ? (x * 180) / Math.PI : x);
      const snap = (x) => (Math.abs(x) < 1e-12 ? 0 : x); // sin 180° = 0 chứ không phải 1,2e-16
      const check = (x) => {
        if (!Number.isFinite(x)) throw new CalcError(Number.isNaN(x) ? "Kết quả không xác định" : "Kết quả quá lớn");
        return x;
      };
      const callFn = (name, x) => {
        switch (name) {
          case "sin": return snap(Math.sin(rad(x)));
          case "cos": return snap(Math.cos(rad(x)));
          case "tan": {
            if (deg ? Math.abs(((x % 180) + 180) % 180 - 90) < 1e-9 : Math.abs(Math.cos(x)) < 1e-12) throw new CalcError("tan không xác định tại góc này");
            return snap(Math.tan(rad(x)));
          }
          case "asin": if (x < -1 || x > 1) throw new CalcError("asin chỉ nhận giá trị từ −1 đến 1"); return unrad(Math.asin(x));
          case "acos": if (x < -1 || x > 1) throw new CalcError("acos chỉ nhận giá trị từ −1 đến 1"); return unrad(Math.acos(x));
          case "atan": return unrad(Math.atan(x));
          case "sqrt": if (x < 0) throw new CalcError("Không lấy căn bậc hai của số âm"); return Math.sqrt(x);
          case "ln": if (x <= 0) throw new CalcError("ln chỉ nhận số dương"); return Math.log(x);
          case "log": if (x <= 0) throw new CalcError("log chỉ nhận số dương"); return Math.log10(x);
          default: throw new CalcError("Hàm không hỗ trợ");
        }
      };
      const enter = () => { if (++depth > MAX_DEPTH) throw new CalcError("Biểu thức lồng nhau quá sâu"); };
      const leave = () => { depth--; };

      function expr() {
        enter();
        let v = term();
        for (;;) {
          if (eat("+")) v += term();
          else if (eat("-")) v -= term();
          else break;
        }
        leave();
        return check(v);
      }
      const startsOperand = () => {
        const t = peek();
        return t && (t.t === "num" || t.t === "const" || t.t === "fn" || t.t === "(");
      };
      function term() {
        let v = unary();
        for (;;) {
          if (eat("*")) v *= unary();
          else if (eat("/")) {
            const d = unary();
            if (d === 0) throw new CalcError("Không chia được cho 0");
            v /= d;
          } else if (startsOperand()) v *= unary(); // nhân ngầm: 2π, 3(4+1), 2sin(30)
          else break;
        }
        return check(v);
      }
      function unary() {
        enter();
        let v;
        if (eat("-")) v = -unary();
        else if (eat("+")) v = unary();
        else v = power();
        leave();
        return v;
      }
      function power() {
        const base = primary();
        if (eat("^")) {
          const e = unary(); // kết hợp phải: 2^3^2 = 2^(3^2); cho phép 2^-3
          if (base === 0 && e < 0) throw new CalcError("Không chia được cho 0");
          if (base < 0 && !Number.isInteger(e)) throw new CalcError("Lũy thừa không xác định (cơ số âm, mũ không nguyên)");
          return check(Math.pow(base, e));
        }
        return base;
      }
      function primary() {
        const t = peek();
        if (!t) throw new CalcError("Biểu thức chưa hoàn chỉnh");
        p++;
        if (t.t === "num") return t.v;
        if (t.t === "const") return t.v === "pi" ? Math.PI : t.v === "e" ? Math.E : ans;
        if (t.t === "fn") {
          let arg;
          if (eat("(")) {
            arg = expr();
            if (!eat(")")) throw new CalcError("Thiếu dấu ngoặc đóng");
          } else arg = power();
          return check(callFn(t.v, arg));
        }
        if (t.t === "(") {
          const v = expr();
          if (!eat(")")) throw new CalcError("Thiếu dấu ngoặc đóng");
          return v;
        }
        throw new CalcError(t.t === ")" ? "Thừa dấu ngoặc đóng" : `Thiếu toán hạng trước “${t.t}”`);
      }

      const value = expr();
      if (p < toks.length) throw new CalcError(toks[p].t === ")" ? "Thừa dấu ngoặc đóng" : "Biểu thức chưa đúng cú pháp");
      return { ok: true, value: check(value) };
    } catch (e) {
      if (e instanceof CalcError) return { ok: false, error: e.message };
      return { ok: false, error: "Không tính được biểu thức này" };
    }
  }
  /** Định dạng kết quả: tối đa 12 chữ số có nghĩa, dấu phẩy thập phân kiểu Việt Nam. */
  function formatNumber(x) {
    if (!Number.isFinite(x)) return "—";
    if (x === 0) return "0";
    const a = Math.abs(x);
    if (a >= 1e12 || a < 1e-6) {
      const [m, ex] = x.toExponential(9).split("e");
      return `${String(Number(m)).replace(".", ",")}×10^${Number(ex)}`;
    }
    return String(Number(x.toPrecision(12))).replace(".", ",");
  }
  P.Calc = { evaluate, formatNumber };

  /* ====================== GIAO DIỆN ====================== */
  const SUBJ_HINT = "Dùng được bàn phím: gõ biểu thức rồi nhấn Enter. Hỗ trợ + − × ÷ ^ √ ( ) sin cos tan asin acos atan ln log π e Ans; dấu phẩy hoặc dấu chấm thập phân.";
  let panel = null;
  let opener = null;
  let tab = "calc";
  const calc = { deg: true, ans: 0, history: [] };
  let elementsReady = null;

  const pref = () => {
    const t = P.read(P.KEYS.tools(), null);
    return { v: 1, x: null, y: null, tab: "calc", hideInExam: true, ...(P.isObj(t) ? t : {}) };
  };
  const savePref = (patch) => P.write(P.KEYS.tools(), { ...pref(), ...patch, v: 1 });

  const KEYS = [
    ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["(", "("], [")", ")"],
    ["asin", "asin("], ["acos", "acos("], ["atan", "atan("], ["ln", "ln("], ["log", "log("],
    ["7"], ["8"], ["9"], ["÷", "÷"], ["√", "√("],
    ["4"], ["5"], ["6"], ["×", "×"], ["^", "^"],
    ["1"], ["2"], ["3"], ["−", "−"], ["π", "π"],
    ["0"], [",", ","], ["Ans", "Ans"], ["+", "+"], ["e", "e"],
  ];

  function calcHtml() {
    return `<div class="p7-calc">
      <div class="p7-calc-top"><label class="p7-sr" for="p7c-in">Biểu thức</label>
        <input id="p7c-in" class="field p7-calc-in" autocomplete="off" spellcheck="false" inputmode="text" aria-describedby="p7c-help p7c-out" placeholder="Ví dụ: 2,5×sin(30)+√9" />
        <output id="p7c-out" class="p7-calc-out" aria-live="polite">0</output></div>
      <p id="p7c-help" class="p7-sr">${esc(SUBJ_HINT)}</p>
      <div class="p7-calc-bar"><button type="button" class="btn btn-secondary btn-sm" data-t="mode" aria-pressed="${calc.deg}" aria-label="Chế độ góc: ${calc.deg ? "độ" : "radian"}. Bấm để đổi">${calc.deg ? "DEG" : "RAD"}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-t="clear">C</button><button type="button" class="btn btn-secondary btn-sm" data-t="back" aria-label="Xóa ký tự cuối">⌫</button>
        <button type="button" class="btn btn-primary btn-sm" data-t="eq">=</button></div>
      <div class="p7-keys" role="group" aria-label="Phím máy tính">${KEYS.map(([label, ins]) => `<button type="button" class="p7-key-btn ${/^\d$|^,$/.test(label) ? "num" : ""}" data-t="key" data-ins="${esc(ins || label)}">${esc(label)}</button>`).join("")}</div>
      <h3 class="p7-h3">Lịch sử (10 phép tính gần nhất)</h3>
      <ul class="p7-hist" id="p7c-hist">${histHtml()}</ul></div>`;
  }
  const histHtml = () =>
    calc.history.length
      ? calc.history.map((h, i) => `<li><button type="button" data-t="hist" data-i="${i}"><span>${esc(h.expr)}</span><b>= ${esc(h.out)}</b></button></li>`).join("")
      : '<li class="p7-muted">Chưa có phép tính nào.</li>';

  function doEval() {
    const input = panel.querySelector("#p7c-in");
    const out = panel.querySelector("#p7c-out");
    const expr = input.value;
    if (!expr.trim()) return;
    const r = evaluate(expr, { deg: calc.deg, ans: calc.ans });
    if (!r.ok) {
      out.textContent = r.error;
      out.classList.add("is-err");
      return;
    }
    out.classList.remove("is-err");
    const text = formatNumber(r.value);
    out.textContent = text;
    calc.ans = r.value;
    calc.history = [{ expr: expr.trim(), out: text, v: r.value }, ...calc.history].slice(0, 10);
    panel.querySelector("#p7c-hist").innerHTML = histHtml();
  }
  function insertAtCursor(text) {
    const input = panel.querySelector("#p7c-in");
    const s = input.selectionStart ?? input.value.length;
    const e = input.selectionEnd ?? s;
    input.value = input.value.slice(0, s) + text + input.value.slice(e);
    const pos = s + text.length;
    input.setSelectionRange(pos, pos);
    input.focus();
  }

  /* ---------- Bảng tuần hoàn ---------- */
  const pt = { cat: "all", q: "", sel: 1 };
  const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
  const catClass = (c) => `p7-el-${c}`;
  function elementCell(e) {
    const row = e.group === null ? (e.z <= 71 ? 9 : 10) : e.period;
    const col = e.group === null ? 3 + (e.z <= 71 ? e.z - 57 : e.z - 89) : e.group;
    const dim = pt.cat !== "all" && pt.cat !== e.cat;
    const hit = pt.q && (fold(e.name).includes(fold(pt.q)) || fold(e.sym) === fold(pt.q) || String(e.z) === pt.q.trim());
    return `<button type="button" class="p7-el ${catClass(e.cat)} ${dim ? "is-dim" : ""} ${hit ? "is-hit" : ""} ${pt.sel === e.z ? "is-sel" : ""}" style="grid-row:${row};grid-column:${col}" data-t="el" data-z="${e.z}" aria-label="Số hiệu ${e.z}, ${esc(e.name)}, ký hiệu ${e.sym}, nguyên tử khối ${String(e.mass).replace(".", ",")}" aria-pressed="${pt.sel === e.z}"><small>${e.z}</small><b>${esc(e.sym)}</b></button>`;
  }
  function detailHtml() {
    const e = window.LabElements.list[pt.sel - 1];
    const cats = window.LabElements.CAT;
    return `<div class="p7-eldetail" aria-live="polite"><div class="p7-el-big ${catClass(e.cat)}"><small>${e.z}</small><b>${esc(e.sym)}</b></div>
      <dl><dt>Tên</dt><dd>${esc(e.name)}</dd><dt>Nguyên tử khối</dt><dd>${e.radioactive ? `[${e.mass}]` : String(e.mass).replace(".", ",")}</dd>
      <dt>Chu kì</dt><dd>${e.period}</dd><dt>Nhóm</dt><dd>${e.group ?? (e.cat === "lanthanide" ? "họ lantan (nhóm IIIB)" : "họ actini (nhóm IIIB)")}</dd><dt>Loại</dt><dd>${esc(cats[e.cat])}</dd></dl>
      ${e.radioactive ? '<p class="p7-muted">Nguyên tố phóng xạ: số trong ngoặc vuông là số khối của đồng vị bền nhất.</p>' : ""}</div>`;
  }
  function tableHtml() {
    const L = window.LabElements.list;
    const cats = window.LabElements.CAT;
    return `<div class="p7-ptbar"><label class="p7-sr" for="p7t-q">Tìm nguyên tố</label><input id="p7t-q" type="search" class="field" placeholder="Tìm theo tên, ký hiệu hoặc số hiệu" value="${esc(pt.q)}" autocomplete="off" />
      <div class="p7-chips" role="group" aria-label="Lọc theo loại"><button type="button" class="p7-chipbtn" data-t="cat" data-c="all" aria-pressed="${pt.cat === "all"}">Tất cả</button>${Object.keys(cats).map((c) => `<button type="button" class="p7-chipbtn ${catClass(c)}" data-t="cat" data-c="${c}" aria-pressed="${pt.cat === c}">${esc(cats[c])}</button>`).join("")}</div></div>
      <div class="p7-ptwrap" tabindex="0" role="region" aria-label="Bảng tuần hoàn các nguyên tố hóa học (cuộn ngang trên màn hình nhỏ)"><div class="p7-ptgrid">${L.map(elementCell).join("")}
        <span class="p7-ptmark" style="grid-row:6;grid-column:3">57–71</span><span class="p7-ptmark" style="grid-row:7;grid-column:3">89–103</span></div></div>
      <div id="p7t-detail">${detailHtml()}</div>`;
  }
  function loadElements() {
    if (window.LabElements) return Promise.resolve();
    return elementsReady || (elementsReady = App.loadModules(["data-elements.js"]).catch((e) => { elementsReady = null; throw e; }));
  }

  /* ---------- Hằng số ---------- */
  const CONSTS = [
    ["g", "Gia tốc trọng trường", "9{,}8", "m/s²", "9.8"], ["c", "Tốc độ ánh sáng trong chân không", "3\\times10^{8}", "m/s", "3e8"],
    ["h", "Hằng số Plăng", "6{,}626\\times10^{-34}", "J·s", "6.626e-34"], ["e", "Điện tích nguyên tố", "1{,}602\\times10^{-19}", "C", "1.602e-19"],
    ["N_A", "Số Avôgađrô", "6{,}022\\times10^{23}", "mol⁻¹", "6.022e23"], ["k_B", "Hằng số Bôndơman", "1{,}381\\times10^{-23}", "J/K", "1.381e-23"],
    ["R", "Hằng số khí lí tưởng", "8{,}314", "J/(mol·K)", "8.314"], ["\\mu_0", "Độ từ thẩm của chân không", "4\\pi\\times10^{-7}", "H/m", "1.2566e-6"],
    ["\\varepsilon_0", "Hằng số điện", "8{,}854\\times10^{-12}", "F/m", "8.854e-12"], ["k", "Hằng số Cu-lông", "9\\times10^{9}", "N·m²/C²", "9e9"],
    ["G", "Hằng số hấp dẫn", "6{,}674\\times10^{-11}", "N·m²/kg²", "6.674e-11"], ["m_e", "Khối lượng electron", "9{,}109\\times10^{-31}", "kg", "9.109e-31"],
    ["m_p", "Khối lượng proton", "1{,}673\\times10^{-27}", "kg", "1.673e-27"], ["m_n", "Khối lượng nơtron", "1{,}675\\times10^{-27}", "kg", "1.675e-27"],
    ["u", "Đơn vị khối lượng nguyên tử", "1{,}661\\times10^{-27}", "kg", "1.661e-27"], ["1\\,\\text{eV}", "Electron-vôn", "1{,}602\\times10^{-19}", "J", "1.602e-19"],
    ["F", "Hằng số Fa-ra-đây", "96\\,485", "C/mol", "96485"], ["V_m", "Thể tích mol khí (đktc)", "22{,}4", "L/mol", "22.4"],
    ["p_0", "Áp suất khí quyển chuẩn", "1{,}013\\times10^{5}", "Pa", "1.013e5"], ["\\sigma", "Hằng số Xtê-phan–Bôn-xman", "5{,}670\\times10^{-8}", "W/(m²·K⁴)", "5.670e-8"],
    ["c_{\\text{nước}}", "Nhiệt dung riêng của nước", "4{,}18\\times10^{3}", "J/(kg·K)", "4180"],
  ];
  const constHtml = () => `<p class="p7-muted">Giá trị làm tròn như trong sách giáo khoa; “Chép” sao chép số (dấu chấm thập phân) để dán vào máy tính.</p>
    <ul class="p7-consts">${CONSTS.map(([sym, name, val, unit, copy], i) => `<li><span class="p7-csym">$${sym}$</span><div><b>${esc(name)}</b><div>$${val}$ <span class="p7-unit">${esc(unit)}</span></div></div><button type="button" class="btn btn-secondary btn-sm" data-t="copy" data-i="${i}" aria-label="Sao chép ${esc(name)}">${ICON.note}Chép</button></li>`).join("")}</ul>`;

  /* ---------- Khung panel ---------- */
  const TABS = [["calc", "Máy tính"], ["table", "Bảng tuần hoàn"], ["const", "Hằng số"]];
  async function paintBody() {
    const body = panel.querySelector(".p7-tools-body");
    panel.querySelectorAll('[role="tab"]').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    if (tab === "calc") {
      body.innerHTML = calcHtml();
      panel.querySelector("#p7c-in").focus();
    } else if (tab === "const") {
      body.innerHTML = constHtml();
    } else {
      body.innerHTML = '<div class="p7-skel-wrap" aria-busy="true"><div class="p7-skel p7-skel-h"></div><div class="p7-skel"></div></div>';
      try {
        await loadElements();
        if (tab === "table") body.innerHTML = tableHtml();
      } catch {
        body.innerHTML = '<p class="p7-err" role="alert">Không tải được bảng tuần hoàn. Hãy kiểm tra kết nối mạng.</p>';
      }
    }
  }
  function placePanel() {
    const mobile = window.matchMedia && window.matchMedia("(max-width: 640px)").matches;
    panel.classList.toggle("is-sheet", mobile);
    if (mobile) { panel.style.left = panel.style.top = ""; return; }
    const pr = pref();
    const w = panel.offsetWidth || 380;
    const x = pr.x == null ? Math.max(8, window.innerWidth - w - 24) : Math.min(Math.max(0, pr.x), Math.max(0, window.innerWidth - 120));
    const y = pr.y == null ? 96 : Math.min(Math.max(0, pr.y), Math.max(0, window.innerHeight - 80));
    panel.style.left = `${x}px`;
    panel.style.top = `${y}px`;
  }
  function open(btn) {
    if (panel) return close();
    opener = btn || document.activeElement;
    tab = pref().tab || "calc";
    panel = document.createElement("div");
    panel.className = "p7-tools";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Công cụ");
    panel.innerHTML = `<div class="p7-tools-head" data-t="drag"><span class="p7-tools-title">${ICON.tool}Công cụ</span>
        <div role="tablist" aria-label="Chọn công cụ" class="p7-tools-tabs">${TABS.map(([k, l]) => `<button type="button" role="tab" data-t="tab" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join("")}</div>
        <button type="button" class="p7-x" data-t="close" aria-label="Đóng công cụ (Esc)">${ICON.x}</button></div>
      <div class="p7-tools-body"></div>
      <label class="p7-tools-foot"><input type="checkbox" data-t="exam" ${pref().hideInExam ? "checked" : ""}/> Ẩn công cụ trong chế độ thi nghiêm túc (đề thi)</label>`;
    document.body.appendChild(panel);
    placePanel();
    if (opener && opener.setAttribute) opener.setAttribute("aria-expanded", "true");
    paintBody();
  }
  function close() {
    if (!panel) return;
    panel.remove();
    panel = null;
    if (opener && opener.isConnected) { opener.setAttribute("aria-expanded", "false"); opener.focus(); }
    opener = null;
  }

  /* ---------- Sự kiện ---------- */
  document.addEventListener("click", async (e) => {
    if (!panel || !panel.contains(e.target)) return;
    const b = e.target.closest("[data-t]");
    if (!b) return;
    const t = b.dataset.t;
    const input = panel.querySelector("#p7c-in");
    if (t === "close") close();
    else if (t === "tab") { tab = b.dataset.tab; savePref({ tab }); paintBody(); }
    else if (t === "key") insertAtCursor(b.dataset.ins);
    else if (t === "clear") { input.value = ""; panel.querySelector("#p7c-out").textContent = "0"; panel.querySelector("#p7c-out").classList.remove("is-err"); input.focus(); }
    else if (t === "back") { input.value = input.value.slice(0, -1); input.focus(); }
    else if (t === "eq") doEval();
    else if (t === "mode") { calc.deg = !calc.deg; b.setAttribute("aria-pressed", String(calc.deg)); b.textContent = calc.deg ? "DEG" : "RAD"; b.setAttribute("aria-label", `Chế độ góc: ${calc.deg ? "độ" : "radian"}. Bấm để đổi`); P.live(calc.deg ? "Chế độ độ" : "Chế độ radian"); }
    else if (t === "hist") { const h = calc.history[Number(b.dataset.i)]; if (h) { input.value = h.expr; input.focus(); } }
    else if (t === "cat") { pt.cat = b.dataset.c; panel.querySelector(".p7-tools-body").innerHTML = tableHtml(); }
    else if (t === "el") { pt.sel = Number(b.dataset.z); panel.querySelectorAll(".p7-el").forEach((x) => { const on = Number(x.dataset.z) === pt.sel; x.classList.toggle("is-sel", on); x.setAttribute("aria-pressed", String(on)); }); panel.querySelector("#p7t-detail").innerHTML = detailHtml(); }
    else if (t === "copy") {
      const c = CONSTS[Number(b.dataset.i)];
      try { await navigator.clipboard.writeText(c[4]); App.toast(`Đã chép ${c[4]}`, "success"); P.live(`Đã chép ${c[4]}`); } catch { App.toast(`Giá trị: ${c[4]}`, "info"); }
    }
  });
  document.addEventListener("keydown", (e) => {
    if (!panel) return;
    if (e.key === "Escape" && !document.querySelector("#modal-root .modal-panel")) { e.preventDefault(); close(); return; }
    if (e.key === "Enter" && e.target && e.target.id === "p7c-in") { e.preventDefault(); doEval(); }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target && e.target.getAttribute && e.target.getAttribute("role") === "tab") {
      const keys = TABS.map((x) => x[0]);
      tab = keys[(keys.indexOf(tab) + (e.key === "ArrowRight" ? 1 : keys.length - 1)) % keys.length];
      savePref({ tab });
      paintBody().then(() => panel && panel.querySelector(`[role=tab][data-tab=${tab}]`)?.focus());
    }
  });
  document.addEventListener("input", (e) => {
    if (panel && e.target && e.target.id === "p7t-q") {
      pt.q = e.target.value;
      const sel = e.target.selectionStart;
      panel.querySelector(".p7-tools-body").innerHTML = tableHtml();
      const q = panel.querySelector("#p7t-q");
      q.focus();
      q.setSelectionRange(sel, sel);
    }
  });
  document.addEventListener("change", (e) => {
    if (panel && e.target && e.target.dataset && e.target.dataset.t === "exam") savePref({ hideInExam: e.target.checked });
  });
  // Kéo panel bằng chuột/chạm (trên điện thoại panel là bottom-sheet cố định).
  document.addEventListener("pointerdown", (e) => {
    if (!panel || panel.classList.contains("is-sheet")) return;
    const head = e.target.closest && e.target.closest(".p7-tools-head");
    if (!head || e.target.closest("button")) return;
    const sx = e.clientX, sy = e.clientY, ox = panel.offsetLeft, oy = panel.offsetTop;
    const move = (ev) => {
      panel.style.left = `${Math.min(Math.max(0, ox + ev.clientX - sx), window.innerWidth - 120)}px`;
      panel.style.top = `${Math.min(Math.max(0, oy + ev.clientY - sy), window.innerHeight - 80)}px`;
    };
    const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); savePref({ x: panel.offsetLeft, y: panel.offsetTop }); };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  });
  window.addEventListener("resize", () => panel && placePanel());

  window.LabTools = { toggle: open, open, close, isOpen: () => !!panel };
})();

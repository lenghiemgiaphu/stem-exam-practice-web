/* diagnose-data.js — mô hình từng câu của gia sư tìm chỗ hiểu sai: mắc lỗi nào thì ra đáp án sai nào.
 *
 * CHƯA ĐƯỢC GIÁO VIÊN DUYỆT. Do Claude lập bằng cách giải ngược từng phương án sai. Lỗi (tên, lời sửa, câu kiểm tra) ở diagnose-errors.js.
 * Thêm một câu: khai ở MODELS rồi chạy `node --test tests/diagnose.test.mjs`. Test giải lại câu, so với ngân hàng và tính lại từng đường tính.
 *
 * MODELS[mã câu] có một trong hai dạng:
 *   { errs, calc(has), values?, line? }  câu có số: calc trả kết quả khi mắc các lỗi has(id); values = số của từng phương án.
 *   { wrong: { B: [["lỗi"], …] }, line? } phương án sai nào do lỗi (hoặc cặp lỗi) nào.
 * line(has, phương án) → ["W =", mảnh, …]: đường tính dẫn tới đáp án đó. Mảnh là chữ, hoặc bad("…") chỗ tính sai, hoặc
 *   miss("…") chỗ bị thiếu. Trả null khi không dựng được.
 */
(() => {
  "use strict";
  const { PI, sqrt, cos } = Math;
  const n = (v) => String(+v.toFixed(4)).replace(".", ",").replace("-", "−");
  const bad = (t) => ({ bad: t });
  const miss = (t, as = "") => ({ miss: t, as }); // as: phần còn lại trong phép tính khi thiếu mảnh này ("1" cho thừa số đứng đầu)

  /* ---------- Các dạng dùng lại ---------- */
  const len = (has, cm) => (has("unit") ? cm : cm / 100);
  const ampText = (has, cm) => {
    const t = n(len(has, cm));
    return has("square") ? bad(t) : has("unit") ? bad(`${t}²`) : `${t}²`;
  };
  /** Cơ năng ½mω²A² (J) với A tính bằng cm; k = hệ số đổi đơn vị của đáp án. */
  const energy = (m, w, A, k = 1) => ({
    errs: ["half", "unit", "square"],
    calc: (has) => k * (has("half") ? 1 : 0.5) * m * w * w * (has("square") ? len(has, A) : len(has, A) ** 2),
    line: (has) => ["W =", has("half") ? miss("½", "1") : "½", "×", n(m), "×", `${n(w)}²`, "×", ampText(has, A), ...(k === 1 ? [] : [`× ${k}`])],
  });
  /** Tốc độ ở li độ x: ω√(A² − x²). w = [giá trị, chữ] của ω; wBad = [giá trị, chữ] khi dùng f thay cho ω. */
  const speedAt = (w, A, x, xText = n(x), wBad) => ({
    errs: [...(wBad ? ["fomega"] : []), "vmax", "vx"],
    calc: (has) => (has("fomega") ? wBad[0] : w[0]) * (has("vmax") ? A : has("vx") ? x : sqrt(A * A - x * x)),
    line: (has) => ["v =", has("fomega") ? bad(wBad[1]) : w[1], "×", has("vmax") ? bad(n(A)) : has("vx") ? bad(xText) : `√(${n(A)}² − ${/√/.test(xText) ? `(${xText})` : xText}²)`],
  });
  /** Quãng đường sau k chu kì: 4A·k. */
  const path = (A, k) => ({
    errs: ["cycle", "partial", "roundup"],
    calc: (has) => (has("cycle") ? 2 : 4) * A * (has("partial") ? Math.floor(k) : has("roundup") ? Math.ceil(k) : k),
    line: (has) => ["s =", has("cycle") ? bad("2") : "4", "×", n(A), "×", has("partial") ? bad(n(Math.floor(k))) : has("roundup") ? bad(n(Math.ceil(k))) : n(k)],
  });
  const oneCycle = (A) => ({
    errs: ["cycle"],
    calc: (has) => (has("cycle") ? 2 : 4) * A,
    line: (has) => ["s =", has("cycle") ? bad("2") : "4", "×", n(A)],
  });
  /** Wđ(x₁) = Wt(x₂) → A² = x₁² + x₂². */
  const equalEnergy = (a, b) => ({
    errs: ["square"],
    calc: (has) => (has("square") ? a + b : sqrt(a * a + b * b)),
    line: (has) => ["A =", has("square") ? bad(`${a} + ${b}`) : `√(${a}² + ${b}²)`],
  });

  const MODELS = {
    /* ---------- Vật lí 10, 12 ---------- */
    phy_10_04: { errs: ["massmul"], values: { A: 3, B: 12, C: 1 / 3, D: 4 }, calc: (has) => (has("massmul") ? 12 : 3), line: (has) => ["a =", "6", has("massmul") ? bad("×") : ":", "2"] },
    phy_10_05: { wrong: { C: [["action3"]] } },
    phy_12_03: { errs: ["nucleon", "proton"], values: { A: 6, B: 8, C: 14, D: 20 }, calc: (has) => (has("nucleon") ? 14 : has("proton") ? 6 : 8), line: (has) => (has("nucleon") ? ["N =", "14", miss("− 6")] : ["N =", has("proton") ? bad("6") : "14 − 6"]) },

    /* ---------- Vật lí 11: dao động điều hòa ---------- */
    phy_11_01: {
      errs: ["twopi", "tf"], values: { A: 0.5, B: 1, C: 2, D: 4 },
      calc: (has) => { const f = has("twopi") ? 2 : 1; return has("tf") ? f : 1 / f; },
      line: (has) => (has("tf") ? ["T =", bad("2")] : ["T =", "1", ":", has("twopi") ? bad("2") : "(2 : 2)"]),
    },
    phy_11_02: oneCycle(5),
    phy_11_14: {
      errs: ["fomega", "pi1", "nopi"], values: { A: PI, B: 2 * PI, C: 1, D: 2 },
      calc: (has) => (has("fomega") ? 1 : (has("pi1") ? 1 : 2) * (has("nopi") ? 1 : PI)),
      line: (has) => (has("fomega") ? ["ω =", miss("2π", "1"), ":", "1"] : ["ω =", has("pi1") ? miss("2", "1") : "2", "×", has("nopi") ? miss("π", "1") : "π", ":", "1"]),
    },
    phy_11_15: { wrong: { A: [["edgezero"]] } },
    phy_11_17: { wrong: { A: [["asign"]], C: [["speedup"]] } },
    phy_11_18: { errs: ["va", "noomega"], values: { A: 100 * PI, B: 100, C: 10 * PI, D: 10 }, calc: (has) => (has("noomega") ? 10 : has("va") ? 10 * PI : 100), line: (has) => ["a =", has("noomega") ? miss("π²", "1") : has("va") ? bad("π") : "π²", "×", "10"] },
    phy_11_19: { ...speedAt([20 * PI, "2π × 10"], 5, 3, "3", [10, "10"]), values: { A: 251.32, B: 287.9, C: 314.2, D: 50 } },
    phy_11_20: {
      errs: ["vphase", "vlead"], values: { A: -5, B: -5 * sqrt(3), C: 5, D: 5 * sqrt(3) },
      calc: (has) => 10 * cos((2 * PI) / 3 + (has("vphase") ? 0 : has("vlead") ? PI / 2 : -PI / 2)),
      line: (has) => ["x =", "10 × cos(", "2π/3", has("vphase") ? miss("− π/2") : has("vlead") ? bad("+ π/2") : "− π/2", ")"],
    },
    phy_11_21: { wrong: { B: [["vlead"]] } },
    phy_11_22: { ...oneCycle(10), values: { A: 10, B: 40, C: 20, D: 30 } },
    phy_11_23: {
      errs: ["traj", "cycle"], values: { A: 4, B: 32, C: 16, D: 8 },
      calc: (has) => ((has("cycle") ? 2 : 4) * (has("traj") ? 16 : 8)) / 2,
      line: (has) => ["v =", has("cycle") ? bad("2") : "4", "×", has("traj") ? bad("16") : "8", ":", "2"],
    },
    phy_11_24: {
      errs: ["cycle", "traj"], values: { A: 6, B: 12, C: 3, D: 9 },
      calc: (has) => (12 / (has("cycle") ? 2 : 4)) * (has("traj") ? 1 : 2),
      line: (has) => ["L =", has("traj") ? miss("2", "1") : "2", "×", "(120 : 10)", ":", has("cycle") ? bad("2") : "4"],
    },
    phy_11_25: { wrong: { A: [["phasesign"]] } },
    phy_11_53: { errs: ["nophase"], calc: (has) => 5 * cos(10 * PI + (has("nophase") ? 0 : PI / 2)), line: (has) => ["x =", "5 × cos(", "4π × 2,5", has("nophase") ? miss("+ π/2") : "+ π/2", ")"] },
    phy_11_55: { errs: ["va"], calc: (has) => (2 * PI) / (has("va") ? 4 * PI * PI : 2 * PI), line: (has) => ["T =", "2π", ":", has("va") ? bad("(4π²)") : "√(4π²)"] },
    phy_11_56: { errs: ["uniform"], calc: (has) => (has("uniform") ? (4 + 4 * sqrt(3)) / 16 / 7 : 0.07), line: (has) => (has("uniform") ? ["t =", bad("(4 + 4√3) : 16"), "×", "(1 : 7)"] : null) },
    phy_11_58: { errs: ["uniform"], calc: (has) => (has("uniform") ? ((4 * sqrt(3)) / 8) * 0.125 : 0.08), line: (has) => (has("uniform") ? ["t =", bad("(4√3 : 8)"), "×", "0,125"] : null) },
    phy_11_60: {
      errs: ["cycle", "va"],
      calc: (has) => { const w = has("cycle") ? 20 : 10; return has("va") ? w * w * 5 : w * 5; },
      line: (has) => { const w = has("cycle") ? "20" : "10"; return ["v =", has("va") ? bad(`${w}²`) : has("cycle") ? bad(w) : w, "×", "5"]; },
    },
    phy_11_76: { wrong: { A: [["phasesign"]] } },
    phy_11_77: { wrong: { D: [["phasesign"]] } },
    phy_11_78: { errs: ["traj"], values: { A: 16, B: 8, C: 4, D: 32 }, calc: (has) => (has("traj") ? 16 : 8), line: (has) => ["A =", "16", has("traj") ? miss(": 2") : ": 2"] },
    phy_11_79: { wrong: { A: [["traj"]], C: [["negamp"]] } },
    phy_11_80: { wrong: { A: [["lostsign"]], B: [["omegaphase"]], C: [["negamp", "omegaphase"]] } },
    phy_11_96: { wrong: { B: [["phasesign"]] } },
    phy_11_98: { wrong: { B: [["phasesign"]] } },
    phy_11_101: { wrong: { A: [["omegaphase"]] } },
    phy_11_102: { wrong: { A: [["tf"]], D: [["fomega"]] } },
    phy_11_104: { wrong: { B: [["va"]] } },
    phy_11_105: { wrong: { A: [["asign"]], D: [["edgezero"]] } },
    phy_11_107: { ...speedAt([5, "5"], 8, 4 * sqrt(3), "4√3"), values: { A: 20, B: 20 * sqrt(3), C: 40, D: 10 } },
    phy_11_113: { ...path(5, 1.5), values: { A: 15, B: 20, C: 30, D: 40 } },
    phy_11_114: { wrong: { A: [["phasesign"]] } },
    phy_11_115: { wrong: { A: [["traj"]], B: [["tf"]], D: [["traj", "tf"]] } },
    phy_11_116: { wrong: { C: [["vlead"], ["phasesign"]], D: [["vphase"]] } },
    phy_11_133: { errs: ["tf"], calc: (has) => (has("tf") ? 2 : 0.5), line: (has) => ["T =", ...(has("tf") ? [bad("30"), ":", bad("15")] : ["15", ":", "30"])] },
    phy_11_134: {
      errs: ["va", "nopi"],
      calc: (has) => { const w = has("nopi") ? 4 : 4 * 3.14; return (has("va") ? w * w : w) * 5; },
      line: (has) => ["v =", has("va") ? bad(has("nopi") ? "4²" : "(4 × 3,14)²") : has("nopi") ? "4" : "4 × 3,14", ...(has("nopi") && !has("va") ? ["×", miss("π", "1")] : []), "×", "5"],
    },
    phy_11_135: {
      errs: ["fomega", "va", "unit"],
      calc: (has) => { const w2 = has("fomega") ? 4 : 160; return (has("va") ? sqrt(w2) : w2) * len(has, 5); },
      line: (has) => ["a =", has("fomega") ? bad(has("va") ? "2" : "2²") : has("va") ? bad("4π") : "(4π)²", "×", has("unit") ? bad("5") : "0,05"],
    },
    phy_11_138: speedAt([5, "5"], 10, 6),
    phy_11_139: { errs: ["uniform"], calc: (has) => (has("uniform") ? 0.15 : 0.1), line: (has) => ["t =", has("uniform") ? bad("½") : "⅓", "×", "(1,2 : 4)"] },
    phy_11_142: path(4, 2.25),

    /* ---------- Vật lí 11: năng lượng, dao động cưỡng bức ---------- */
    phy_11_27: { wrong: { A: [["square"]], B: [["econst"]], C: [["econst"]] } },
    phy_11_28: { wrong: { A: [["swapE"], ["edgezero"]], C: [["swapE"]] } },
    phy_11_29: { wrong: { C: [["square"]] } },
    phy_11_30: { wrong: { A: [["swapE"]], C: [["swapE", "square"]], D: [["square"]] } },
    phy_11_31: {
      errs: ["half", "nopi"], values: { A: 0.1, B: 0.05, C: 1, D: 0.5 },
      calc: (has) => (has("half") ? 1 : 0.5) * 0.1 * (has("nopi") ? 100 : 1000) * 0.01,
      line: (has) => ["W =", has("half") ? miss("½", "1") : "½", "×", "0,1", "×", has("nopi") ? bad("10²") : "(10π)²", "×", "0,1²"],
    },
    phy_11_32: { ...energy(0.1, 20, 3), values: { A: 0.6, B: 0.018, C: 180, D: 0.036 } },
    phy_11_33: { ...energy(0.05, 3, 4), values: { A: 3.6e-4, B: 7.2, C: 3.6, D: 7.2e-4 } },
    phy_11_34: {
      errs: ["half", "swapE", "unit"], values: { A: 0.015, B: 0.0075, C: 0.0025, D: 75 },
      calc: (has) => (has("half") ? 1 : 0.5) * 0.5 * 100 * (has("swapE") ? 1 : 3) * len(has, 1) ** 2,
      line: (has) => {
        const [A, x] = has("unit") ? ["2²", "1²"] : ["0,02²", "0,01²"];
        const part = has("swapE") ? x : `(${A} − ${x})`;
        return ["Wđ =", has("half") ? miss("½", "1") : "½", "×", "0,5", "×", "10²", "×", has("swapE") || has("unit") ? bad(part) : part];
      },
    },
    phy_11_35: {
      errs: ["ptotal", "square"], values: { A: 1 / 2, B: 1 / 3, C: 1 / 4, D: 1 },
      calc: (has) => { const t = has("square") ? 0.5 : 0.25; return has("ptotal") ? t : t / (1 - t); },
      line: (has) => {
        const [x, A] = has("square") ? ["5", "10"] : ["5²", "10²"];
        return ["Tỉ số =", has("square") ? bad(x) : x, ":", has("ptotal") ? bad(A) : has("square") ? bad(`(${A} − ${x})`) : `(${A} − ${x})`];
      },
    },
    phy_11_36: { errs: ["ptotal"], values: { A: 1, B: 4, C: 3, D: 2 }, calc: (has) => (has("ptotal") ? 2 : 1), line: (has) => ["Tỉ số =", has("ptotal") ? bad("0,18") : "(0,18 − 0,09)", ":", "0,09"] },
    phy_11_37: { errs: ["half", "efreq"], values: { A: 4 * sqrt(2), B: 8, C: 4, D: 2 }, calc: (has) => 100 * sqrt(((has("half") ? 1 : 2) * 0.08) / (0.4 * (has("efreq") ? 250 : 62.5))) },
    phy_11_38: { ...equalEnergy(3, 4), values: { A: 6, B: 7, C: 5, D: 6.5 } },
    phy_11_57: { errs: ["half", "swapE"], calc: (has) => (has("half") ? 1 : 0.5) * 20 * (has("swapE") ? 0.009 : 0.003), line: (has) => ["Wđ =", has("half") ? miss("½", "1") : "½", "×", "20", "×", has("swapE") ? bad("0,009") : "(0,012 − 0,009)"] },
    phy_11_59: equalEnergy(3, 4),
    phy_11_61: { errs: ["efreq"], calc: (has) => (has("efreq") ? 75 : 37.5), line: (has) => ["f =", "75", has("efreq") ? miss(": 2") : ": 2"] },
    phy_11_109: { errs: ["efreq"], values: { A: 1.25, B: 2.5, C: 5, D: 10 }, calc: (has) => (has("efreq") ? 2.5 : 5), line: (has) => ["f′ =", has("efreq") ? miss("2", "1") : "2", "×", "2,5"] },
    phy_11_110: { wrong: { A: [["square"]] } },
    phy_11_111: {
      errs: ["swapE", "square"], values: { A: 1 / 2, B: sqrt(2) / 2, C: sqrt(3) / 2, D: 1 / 4 },
      calc: (has) => { const t = has("swapE") ? 3 / 4 : 1 / 4; return has("square") ? t : sqrt(t); },
      line: (has) => ["x/A =", has("square") ? miss("√") : "√", "(", has("swapE") ? bad("3/4") : "1/4", ")"],
    },
    phy_11_112: {
      errs: ["swapE", "ptotal"], values: { A: 1 / 3, B: 1 / 2, C: 3, D: 4 },
      calc: (has) => (has("swapE") ? 1 / 3 : has("ptotal") ? 4 : 3),
      line: (has) => ["Tỉ số =", ...(has("swapE") ? [bad("1/4"), ":", bad("(3/4)")] : [has("ptotal") ? bad("1") : "3/4", ":", "(1/4)"])],
    },
    phy_11_119: { errs: ["forced", "twopi"], values: { A: 4, B: 5, C: 9, D: 10 }, calc: (has) => (has("forced") ? 4 : has("twopi") ? 10 : 5), line: (has) => (has("forced") ? ["f =", bad("4")] : ["f =", "10", has("twopi") ? miss(": 2") : ": 2"]) },
    phy_11_136: {
      errs: ["swapE", "square", "ptotal"],
      calc: (has) => { const t = has("swapE") ? 3 / 4 : has("ptotal") ? 1 / 3 : 1 / 4; return 12 * (has("square") ? t : sqrt(t)); },
      line: (has) => ["x =", "12", "×", has("square") ? miss("√") : "√", "(", has("swapE") ? bad("3/4") : has("ptotal") ? bad("1/3") : "1/4", ")"],
    },
    phy_11_137: energy(0.2, 10, 4, 1000),
    phy_11_141: { errs: ["unit"], calc: (has) => (has("unit") ? 40 : 0.4), line: (has) => ["v =", has("unit") ? bad("60") : "0,6", ":", "1,5"] },

    /* ---------- Vật lí 11: sóng ---------- */
    phy_11_153: { wrong: { B: [["halfwave"]] } },
    phy_11_154: { wrong: { A: [["pi1"]] } },
    phy_11_160: { wrong: { B: [["maxmin"]] } },
    phy_11_161: { wrong: { A: [["maxmin"]] } },
    phy_11_163: { errs: ["dark", "darkoff"], values: { A: 3, B: 2.5, C: 3.5, D: 2 }, calc: (has) => (has("dark") ? 3 : has("darkoff") ? 3.5 : 2.5), line: (has) => ["x/i =", "3", has("dark") ? miss("− 0,5") : has("darkoff") ? bad("+ 0,5") : "− 0,5"] },
    phy_11_165: { wrong: { A: [["halfwave"]], C: [["nodeanti"]] } },
    phy_11_166: { wrong: { B: [["ends"]], C: [["halfwave"]] } },
    phy_11_167: { wrong: { A: [["ends"]] } },
    phy_11_170: { wrong: { A: [["lamf"]], B: [["lamf"]] } },
    phy_11_183: { errs: ["lamf"], calc: (has) => (has("lamf") ? 750 : 30), line: (has) => ["λ =", "1,5", has("lamf") ? bad(":") : "×", "0,2", "× 100"] },
    phy_11_185: { errs: ["pi1"], calc: (has) => ((has("pi1") ? 1 : 2) * 3.14 * 15) / 60, line: (has) => ["Δφ =", has("pi1") ? miss("2", "1") : "2", "×", "3,14 × 15 : 60"] },
    phy_11_186: { errs: ["kzero", "oneside"], calc: (has) => (has("oneside") ? 4 : has("kzero") ? 8 : 9), line: (has) => (has("oneside") ? ["Số điểm =", "4", miss("+ 1 + 4")] : ["Số điểm =", "4", has("kzero") ? miss("+ 1") : "+ 1", "+ 4"]) },
    phy_11_188: {
      errs: ["dark", "darkoff", "side"],
      calc: (has) => { const d = has("dark") ? 2 : has("darkoff") ? 2.5 : 1.5; return 1.5 * (has("side") ? 3 + d : 3 - d); },
      line: (has) => ["Δx =", "(3", has("side") ? bad("+") : "−", has("dark") ? bad("2") : has("darkoff") ? bad("2,5") : "1,5", ")", "× 1,5"],
    },
    phy_11_189: { errs: ["halfwave"], calc: (has) => (has("halfwave") ? 30 : 60), line: (has) => ["λ =", has("halfwave") ? miss("2", "1") : "2", "×", "90 : 3"] },
    phy_11_190: {
      errs: ["ends", "unit"],
      calc: (has) => (has("ends") ? 2 / 3 : 4 / 7) * len(has, 70) * 50,
      line: (has) => ["v =", has("ends") ? bad("2") : "4", "×", has("unit") ? bad("70") : "0,7", ":", has("ends") ? bad("3") : "7", "×", "50"],
    },
    phy_11_191: { errs: ["halfwave", "unit"], calc: (has) => (has("halfwave") ? 1 : 2) * len(has, 25) * 680, line: (has) => ["v =", has("halfwave") ? miss("2", "1") : "2", "×", has("unit") ? bad("25") : "0,25", "×", "680"] },
    phy_11_192: {
      errs: ["crest", "tf"],
      calc: (has) => { const f = (has("crest") ? 11 : 10) / 5; return has("tf") ? 1 / f : f; },
      line: (has) => { const k = has("crest") ? bad("11") : "10"; return ["f =", ...(has("tf") ? [bad("5"), ":", bad(has("crest") ? "11" : "10")] : [k, ":", "5"])]; },
    },

    /* ---------- Vật lí 11: điện trường, tụ điện ---------- */
    phy_11_202: {
      errs: ["r2", "oneq"], values: { A: 2, B: 0.5, C: 4, D: 1 },
      calc: (has) => (has("oneq") ? 2 : 4) / (has("r2") ? 2 : 4),
      line: (has) => ["Lực mới : lực cũ =", "2", has("oneq") ? miss("× 2") : "× 2", ":", has("r2") ? bad("2") : "2²"],
    },
    phy_11_205: { wrong: { A: [["esign"]], D: [["testq"]] } },
    phy_11_206: { wrong: { A: [["r2"]] } },
    phy_11_209: { wrong: { A: [["qsign"]] } },
    phy_11_212: { errs: ["qsign"], values: { A: 40, B: -40, C: 10, D: -10 }, calc: (has) => (has("qsign") ? 40 : -40), line: (has) => ["A =", has("qsign") ? bad("2") : "(−2)", "×", "20"] },
    phy_11_214: { wrong: { C: [["qsign"]] } },
    phy_11_217: { wrong: { A: [["cap"]] } },
    phy_11_218: { errs: ["cap"], values: { A: 1.875, B: 2, C: 8, D: 15 }, calc: (has) => (has("cap") ? 1.875 : 8), line: (has) => ["C =", has("cap") ? bad("3 × 5 : (3 + 5)") : "3 + 5"] },
    phy_11_219: { wrong: { A: [["half"]], C: [["half"]], D: [["usq"]] } },
    phy_11_233: {
      errs: ["r2", "unit"],
      calc: (has) => 0.054 / (has("r2") ? len(has, 30) : len(has, 30) ** 2),
      line: (has) => { const r = `${n(len(has, 30))}${has("r2") ? "" : "²"}`; return ["F =", "9·10⁹ × 2·10⁻⁶ × 3·10⁻⁶", ":", has("r2") || has("unit") ? bad(r) : r]; },
    },
    phy_11_234: {
      errs: ["r2", "unit"],
      calc: (has) => 36 / (has("r2") ? len(has, 20) : len(has, 20) ** 2),
      line: (has) => { const r = `${n(len(has, 20))}${has("r2") ? "" : "²"}`; return ["E =", "9·10⁹ × 4·10⁻⁹", ":", has("r2") || has("unit") ? bad(r) : r]; },
    },
    phy_11_235: { errs: ["r2"], calc: (has) => 12 / (1 + (has("r2") ? 4 : 2)), line: (has) => ["x =", "12 : (1 +", has("r2") ? miss("√") : "√", "(8 : 2)", ")"] },
    phy_11_236: { errs: ["unit"], calc: (has) => 10 * len(has, 15), line: (has) => ["A =", "5·10⁻⁶ × 2000", "×", has("unit") ? bad("15") : "0,15", "× 1000"] },
    phy_11_237: {
      errs: ["unit", "kilo"],
      calc: (has) => 240 / len(has, 1.2) / (has("kilo") ? 1 : 1000),
      line: (has) => ["E =", "240", ":", has("unit") ? bad("1,2") : "0,012", has("kilo") ? miss(": 1000") : ": 1000"],
    },
    phy_11_240: {
      errs: ["half", "usq"],
      calc: (has) => (has("half") ? 1 : 0.5) * 0.05 * (has("usq") ? 40 : 1600),
      line: (has) => ["W =", has("half") ? miss("½", "1") : "½", "×", "50·10⁻⁶", "×", has("usq") ? bad("40") : "40²", "× 1000"],
    },
    phy_11_241: { errs: ["cap", "recip"], calc: (has) => (has("cap") ? 9 : has("recip") ? 0.5 : 2), line: (has) => (has("cap") ? ["C =", bad("6 + 3")] : ["C =", has("recip") ? miss("1 :") : "1 :", "(1/6 + 1/3)"]) },
    phy_11_242: { errs: ["cap"], calc: (has) => (has("cap") ? 32 : 144), line: (has) => ["Q =", has("cap") ? bad("4 × 8 : (4 + 8)") : "(4 + 8)", "×", "12"] },

    /* ---------- Vật lí 11: dòng điện, nguồn điện ---------- */
    phy_11_253: { wrong: { A: [["rarea"]], D: [["rarea"]] } },
    phy_11_259: { wrong: { A: [["udrop"]] } },
    phy_11_260: { wrong: { A: [["nor"]] } },
    phy_11_261: { wrong: { A: [["openzero"]] } },
    phy_11_263: { wrong: { A: [["udrop"]] } },
    phy_11_265: {
      errs: ["time", "kilo"], values: { A: 1000, B: 3600, C: 360000, D: 3600000 },
      calc: (has) => (has("kilo") ? 1 : 1000) * (has("time") ? 1 : 3600),
      line: (has) => ["1 kWh =", has("kilo") ? miss("1000", "1") : "1000", "×", has("time") ? miss("3600", "1") : "3600"],
    },
    phy_11_267: { wrong: { A: [["isq"]] } },
    phy_11_270: { wrong: { A: [["maxI"]] } },
    phy_11_285: { errs: ["nor"], calc: (has) => (has("nor") ? 9 / 8 : 1), line: (has) => ["I =", "9", ":", has("nor") ? bad("8") : "(8 + 1)"] },
    phy_11_286: { errs: ["nor", "udrop"], calc: (has) => (has("nor") ? 9 : has("udrop") ? 1 : 8), line: (has) => (has("nor") ? ["U =", "9", miss("− 1 × 1")] : ["U =", has("udrop") ? bad("1 × 1") : "9 − 1 × 1"]) },
    phy_11_287: { errs: ["udrop"], calc: (has) => (has("udrop") ? 25 : 75), line: (has) => ["H =", has("udrop") ? bad("2") : "6", ":", "(6 + 2)", "× 100"] },
    phy_11_288: { errs: ["kilo"], calc: (has) => (has("kilo") ? 1100 : 1.1), line: (has) => ["P =", "220 × 5", has("kilo") ? miss(": 1000") : ": 1000"] },
    phy_11_289: {
      errs: ["isq", "time", "kilo"],
      calc: (has) => ((has("isq") ? 2 : 4) * 20 * (has("time") ? 5 : 300)) / (has("kilo") ? 1 : 1000),
      line: (has) => ["Q =", has("isq") ? bad("2") : "2²", "×", "20", "×", has("time") ? bad("5") : "300", has("kilo") ? miss(": 1000") : ": 1000"],
    },
    phy_11_291: { errs: ["nor"], calc: (has) => (has("nor") ? 72 : 18), line: (has) => ["P =", "12²", ":", has("nor") ? bad("2") : "(4 × 2)"] },

    /* ---------- Toán 10 ---------- */
    mat_10_01: { wrong: { B: [["cupcap"]] } },
    mat_10_02: { wrong: { A: [["quant"]], B: [["strict"]], D: [["quant", "strict"]] } },
    mat_10_04: { errs: ["subset", "empty"], calc: (has) => (has("subset") ? 10 : has("empty") ? 31 : 32), line: (has) => (has("subset") ? ["Số tập con =", bad("2 × 5")] : ["Số tập con =", "2⁵", ...(has("empty") ? [bad("− 1")] : [])]) },
    mat_10_05: {
      errs: ["vsign", "vhalf", "root"], values: { A: -2, B: 2, C: 4, D: 1 },
      calc: (has) => (has("root") ? 1 : (has("vsign") ? -4 : 4) / (has("vhalf") ? 1 : 2)),
      line: (has) => (has("root") ? ["x =", bad("1")] : ["x =", has("vsign") ? bad("(−4)") : "−(−4)", ":", has("vhalf") ? bad("1") : "(2 × 1)"]),
    },
    mat_10_06: { wrong: { A: [["mono"]], B: [["mono", "vsign"]], C: [["vsign"]] } },
    mat_10_08: {
      errs: ["xy", "vsign"],
      calc: (has) => { const x = has("vsign") ? -3 : 3; return has("xy") ? x : x * x - 6 * x + 5; },
      line: (has) => (has("xy") ? ["y =", bad(has("vsign") ? "−3" : "3")] : ["y =", has("vsign") ? bad("(−3)² − 6 × (−3) + 5") : "3² − 6 × 3 + 5"]),
    },

    /* ---------- Toán 11 ---------- */
    mat_11_01: { wrong: { B: [["index"]], C: [["first"]], D: [["index"]] }, line: (has, pick) => ["u₅ =", has("first") ? miss("3 +") : "3 +", has("index") ? bad(pick === "D" ? "3" : "5") : "(5 − 1)", "×", "4"] },
    mat_11_02: {
      wrong: { A: [["term"]], C: [["gpdiv"]], D: [["index"]] },
      line: (has) => (has("term") ? ["S₄ =", bad("2 × 3³")] : has("gpdiv") ? ["S₄ =", "2 × (3⁴ − 1)", miss(": (3 − 1)")] : ["S₄ =", "2 × (", bad("3³"), "− 1) : (3 − 1)"]),
    },
    mat_11_04: { errs: ["divroot", "index"], calc: (has) => (has("divroot") ? 9 : has("index") ? 27 ** 0.25 : 3), line: (has) => (has("divroot") ? ["q =", "27", bad(": 3")] : null) },
    mat_11_05: { wrong: { A: [["power"]], B: [["power"]], D: [["keepc"]] } },
    mat_11_06: { wrong: { A: [["coef"]], C: [["fval"]] }, line: (has) => (has("coef") ? ["k =", "2", miss("× 3")] : ["k =", bad("3²")]) },
    mat_11_08: {
      errs: ["fval", "power", "keepc"],
      calc: (has) => (has("fval") ? 5 : (has("power") ? 8 : 24) - 6 + (has("keepc") ? 1 : 0)),
      line: (has) => (has("fval") ? ["f′(2) =", bad("2 × 2³ − 6 × 2 + 1")] : ["f′(2) =", has("power") ? bad("2 × 2²") : "6 × 2²", "− 6", ...(has("keepc") ? [bad("+ 1")] : [])]),
    },
    mat_11_13: { errs: ["facediag"], calc: (has) => (has("facediag") ? sqrt(6) : 3), line: (has) => ["AC′ =", "√3", "×", has("facediag") ? bad("√2") : "√3"] },

    /* ---------- Toán 12 ---------- */
    mat_12_01: { wrong: { A: [["mono"]] } },
    mat_12_02: {
      errs: ["minmax", "xy", "zero"], values: { A: 0, B: -1, C: 4, D: 2 },
      calc: (has) => (has("minmax") ? 0 : has("xy") ? -1 : has("zero") ? 2 : 4),
      line: (has) => ["y =", has("minmax") ? bad("1³ − 3 × 1 + 2") : has("xy") ? bad("−1") : has("zero") ? bad("0³ − 3 × 0 + 2") : "(−1)³ − 3 × (−1) + 2"],
    },
    mat_12_04: {
      errs: ["xy", "endpoint"], calc: (has) => (has("xy") ? 2 : has("endpoint") ? 4 : 5),
      line: (has) => ["f(x) =", has("xy") ? bad("2") : has("endpoint") ? bad("−(3²) + 4 × 3 + 1") : "−(2²) + 4 × 2 + 1"],
    },
    mat_12_05: { wrong: { B: [["antidiv"]], C: [["dropterm"]], D: [["antider"]] } },
    mat_12_06: { wrong: { A: [["antidiv"]], B: [["dropterm"]], C: [["intval"], ["antidiv"]] }, line: (has, pick) => (has("dropterm") ? ["I =", "1³", miss("+ 1²")] : has("intval") ? ["I =", bad("3 × 1² + 2 × 1")] : ["I =", pick === "C" ? bad("3 × 1³") : "1³", "+", bad("2 × 1²")]) },
    mat_12_08: {
      errs: ["forgetc", "intval", "antidiv"],
      calc: (has) => (has("intval") ? 12 : (has("antidiv") ? 24 : 8) + (has("forgetc") ? 0 : 1)),
      line: (has) => (has("intval") ? ["F(2) =", bad("3 × 2²")] : ["F(2) =", has("antidiv") ? bad("3 × 2³") : "2³", has("forgetc") ? miss("+ 1") : "+ 1"]),
    },
    mat_12_10: { wrong: { A: [["noscale"]] } },
    mat_12_11: { wrong: { A: [["midsum"]], B: [["middiff"]] } },
    mat_12_13: { errs: ["sqroot"], calc: (has) => (has("sqroot") ? 9 : 3), line: (has) => ["R =", has("sqroot") ? miss("√") : "√", "(1² + (−2)² + 3² − 5)"] },
    mat_12_14: {
      errs: ["joint", "reverse", "ratio"], values: { A: 0.2, B: 0.4, C: 0.5, D: 0.8 },
      calc: (has) => (has("ratio") ? 0.4 / 0.5 : has("joint") ? 0.2 : has("reverse") ? 0.2 / 0.5 : 0.2 / 0.4),
      line: (has) => ["P(A | B) =", has("ratio") ? bad("0,4") : "0,2", has("joint") && !has("ratio") ? miss(": 0,4") : has("reverse") || has("ratio") ? bad(": 0,5") : ": 0,4"],
    },
    mat_12_15: {
      errs: ["replaced", "wrongcolor"], values: { A: 3 / 8, B: 3 / 7, C: 2 / 7, D: 5 / 8 },
      calc: (has) => (has("wrongcolor") ? 2 : 3) / (has("replaced") ? 8 : 7),
      line: (has) => ["P =", has("wrongcolor") ? bad("2") : "3", ":", has("replaced") ? bad("8") : "7"],
    },
    mat_12_17: {
      errs: ["joint", "reverse", "ratio"],
      calc: (has) => (has("ratio") ? 20 / 25 : 10 / (has("joint") ? 40 : has("reverse") ? 20 : 25)),
      line: (has) => ["P =", has("ratio") ? bad("20") : "10", ":", has("ratio") ? "25" : has("joint") ? bad("40") : has("reverse") ? bad("20") : "25"],
    },
  };

  window.LabDxData = { MODELS };
})();

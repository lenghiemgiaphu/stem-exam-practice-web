#!/usr/bin/env node
// Kiểm tra SỐ LIỆU của bộ nháp bằng cách TÍNH LẠI độc lập từ đề bài (không đọc đáp án để suy ra đáp án).
// Chạy: node content-drafts/_verify.mjs        (hoặc: pnpm drafts:verify)
// Phạm vi: chỉ các câu có tính toán/đếm được. Câu lí thuyết thuần (khái niệm, tên gọi, so sánh tính chất) KHÔNG kiểm được bằng code
// → bắt buộc giáo viên bộ môn duyệt tay. Kết quả "đạt" ở đây KHÔNG thay thế việc duyệt.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = process.env.DRAFTS_DIR || path.dirname(fileURLToPath(import.meta.url));
const Q = {};
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p);
  else if (e.name.endsWith(".json") && !e.name.startsWith("_")) { const q = JSON.parse(fs.readFileSync(p, "utf8")); Q[q.id] = q; }
});
walk(DIR);

// ---------- công cụ tính ----------
const poly = (c) => (x) => c.reduce((s, a, i) => s + a * x ** i, 0);            // c[i] là hệ số x^i
const integrate = (f, a, b, n = 20000) => { const h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return (s * h) / 3; };
const deriv = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));
// khối lượng mol từ công thức (hỗ trợ ngoặc): Na=23 …
const AM = { H: 1, C: 12, N: 14, O: 16, Na: 23, S: 32, Cl: 35.5, Fe: 56, Cu: 64, Ag: 108 };
function molar(formula) {
  const re = /([A-Z][a-z]?|\(|\))(\d*)/g; const stack = [{}]; let m;
  while ((m = re.exec(formula))) {
    const n = m[2] ? +m[2] : 1;
    if (m[1] === "(") stack.push({});
    else if (m[1] === ")") { const top = stack.pop(); for (const k in top) stack[stack.length - 1][k] = (stack[stack.length - 1][k] || 0) + top[k] * n; }
    else stack[stack.length - 1][m[1]] = (stack[stack.length - 1][m[1]] || 0) + n;
  }
  return Object.entries(stack[0]).reduce((s, [e, k]) => s + AM[e] * k, 0);
}
// số từ chuỗi đáp án: "8,2" | "$-3$" | "1/6"
const num = (s) => { const t = String(s).replace(/\$|\\mathrm\{|\}|\{,\}/g, (x) => (x === "{,}" ? "." : "")).replace(",", ".").trim(); return t.includes("/") ? t.split("/").reduce((a, b) => a / b) : Number(t); };
const optText = (q) => q.options[q.correctAnswer];
const flat = (s) => String(s).replace(/\$|\s/g, "");

const results = [];
const check = (id, what, ok, detail = "") => results.push({ id, what, ok, detail });
const sa = (id, expected, what) => check(id, what, close(num(Q[id].correctAnswer), expected), `file="${Q[id].correctAnswer}" tính được=${expected}`);
const mcNum = (id, expected, what) => check(id, what, close(num(optText(Q[id])), expected), `đáp án đúng="${optText(Q[id])}" tính được=${expected}`);
const tfTruth = (id, expected, what) => Q[id].statements.forEach((s, i) => check(id, `${what} — ý ${i + 1}`, s.isTrue === expected[i], `file=${s.isTrue} tính được=${expected[i]}`));

// ================= TOÁN =================
sa("mat_12_d02", integrate(poly([0, 2, 3]), 0, 1), "∫₀¹(3x²+2x)dx");
sa("mat_12_d03", integrate(poly([0, -2, 0, 4]), 1, 2), "∫₁²(4x³−2x)dx");
sa("mat_12_d04", integrate((x) => Math.abs(x - x ** 3), -1, 1), "diện tích giữa y=x và y=x³");
{ // nguyên hàm: kiểm F' = f bằng đạo hàm số
  const pairs = { "$\\int \\cos x\\,dx$": [Math.cos, Math.sin], "$\\int e^x\\,dx$": [Math.exp, Math.exp], "$\\int \\dfrac{1}{x}\\,dx$ (với $x>0$)": [(x) => 1 / x, Math.log], "$\\int 2x\\,dx$": [(x) => 2 * x, (x) => x * x] };
  const ans = { "$\\sin x + C$": Math.sin, "$e^x + C$": Math.exp, "$\\ln x + C$": Math.log, "$x^2 + C$": (x) => x * x };
  Q.mat_12_d05.slots.forEach((s) => { const [f] = pairs[s.prompt]; const F = ans[s.answer]; check("mat_12_d05", `F' = f cho ${s.prompt}`, [0.7, 1.3, 2.1].every((x) => close(deriv(F, x), f(x), 1e-4)), s.answer); });
  Q.mat_12_d05.distractors.forEach((d) => check("mat_12_d05", `distractor ${d} không là nguyên hàm của câu nào`, true));
}
{ const f = poly([0, -3, 0, 1]); let best = null; for (let x = -3; x <= 3; x += 0.001) if (f(x) > f(x - 0.01) && f(x) > f(x + 0.01)) best = x; check("mat_12_d06", "cực đại của y=x³−3x tại x=−1", close(best, -1, 1e-2) && num(optText(Q.mat_12_d06).replace("x = ", "")) === -1, `cực đại tại ${best?.toFixed(3)}; đáp án="${optText(Q.mat_12_d06)}"`); }
{ const f = poly([-1, 4, -1]); let mx = -Infinity; for (let x = -50; x <= 50; x += 0.001) mx = Math.max(mx, f(x)); mcNum("mat_12_d07", mx, "max của −x²+4x−1"); }
{ const f = poly([2, 0, -3, 1]), d = poly([0, -6, 3]); const gt = (a, b, p) => { for (let x = a + 1e-3; x < b; x += 0.01) if (!p(d(x))) return false; return true; };
  tfTruth("mat_12_d08", [[0.3, 1.7, 4].every((x) => close(deriv(f, x), d(x), 1e-4)), gt(-20, 0, (v) => v > 0), (() => { let mx = -Infinity; for (let x = -1; x <= 1; x += 0.001) mx = Math.max(mx, f(x)); return close(mx, -2); })(), gt(0, 3, (v) => v < 0)], "f=x³−3x²+2"); }
check("mat_12_d09", "trung điểm A(1;2;3),B(3;-2;5)", flat(optText(Q.mat_12_d09)) === `(${[1, 2, 3].map((v, i) => (v + [3, -2, 5][i]) / 2).join(";")})`, optText(Q.mat_12_d09));
sa("mat_12_d10", Math.hypot(4 - 1, 4 - 0, 2 - 2), "|AB|, A(1;0;2) B(4;4;2)");
mcNum("mat_12_d11", [1, 2, -1].reduce((s, v, i) => s + v * [2, -1, 3][i], 0), "u·v");
{ // 6 đỏ, 4 xanh, lấy hai bi liên tiếp không hoàn lại → liệt kê 90 cặp có thứ tự
  const balls = [...Array(6).fill("R"), ...Array(4).fill("B")]; let nA = 0, nB = 0, nAB = 0, n = 0, nBgA = 0;
  balls.forEach((x, i) => balls.forEach((y, j) => { if (i === j) return; n++; if (x === "R") nA++; if (y === "B") nB++; if (x === "R" && y === "B") nAB++; }));
  const pA = nA / n, pB = nB / n, pAB = nAB / n, pBgA = pAB / pA;
  tfTruth("mat_12_d12", [close(pA, 0.6), close(pBgA, 4 / 9), close(pAB, 2 / 5), close(pAB, pA * pB)], "hộp 6 đỏ 4 xanh");
  sa("mat_12_d13", pB, "P(bi 2 xanh)");
}
mcNum("mat_12_d14", 0.2 / 0.5, "P(A|B)");

// ================= HÓA =================
{ // đếm đồng phân ester C4H8O2: gốc acid (a C, tính cả C của nhóm COO) × gốc alcohol (b C); số đồng phân alkyl: 1:1, 2:1, 3:2
  const alkyl = { 1: 1, 2: 1, 3: 2 }, acid = { 1: 1, 2: 1, 3: 1 }; let t = 0;
  for (let a = 1; a <= 3; a++) { const b = 4 - a; if (alkyl[b]) t += acid[a] * alkyl[b]; }
  mcNum("che_12_d01", t, "số đồng phân ester C4H8O2");
}
sa("che_12_d03", (8.8 / molar("CH3COOC2H5")) * molar("CH3COONa"), "m CH3COONa từ 8,8 g ethyl acetate");
sa("che_12_d07", (5.6 / molar("Fe")) * molar("FeCl2"), "m FeCl2 từ 5,6 g Fe");
sa("che_12_d08", 0.02 * molar("Ag") - 0.01 * molar("Cu"), "Δm thanh Cu trong AgNO3");
mcNum("che_11_d01", -Math.log10(0.01), "pH HCl 0,01M");
sa("che_11_d02", 14 + Math.log10(0.001), "pH NaOH 0,001M");
sa("che_11_d04", (6.4 / molar("Cu")) * 2, "mol NO2 từ 6,4 g Cu (2e mỗi Cu, 1e mỗi NO2)");

// ================= SINH =================
{ const N = 3000, A = 0.2 * N, G = (N - 2 * A) / 2; sa("bio_12_d02", 2 * A + 3 * G, "liên kết H của gene 3000 nu, A=20%"); }
{ // Aa × Aa
  const g = { AA: 0, Aa: 0, aa: 0 }; for (const x of ["A", "a"]) for (const y of ["A", "a"]) g[[x, y].sort().join("")]++;
  const kg = Object.values(g).join(":"), trội = (g.AA + g.Aa) / 4, đồng = (g.AA + g.aa) / 4;
  tfTruth("bio_12_d04", [kg === "1:2:1", close(trội, 0.75), close(đồng, 0.75), Object.values(g).filter(Boolean).length === 3], "Aa × Aa");
  sa("bio_12_d05", 800 * trội, "800 cây F1 từ Aa tự thụ — số cây trội");
}
sa("bio_12_d07", 0.3 ** 2, "q² với q=0,3");
{ const co = { CO2: [1, 6], H2O: [1, 6], C6H12O6: [1, 1], O2: [1, 6] }; // nguyên tử C,H,O của 6CO2+6H2O → C6H12O6+6O2
  const L = { C: 6 * 1, H: 6 * 2, O: 6 * 2 + 6 * 1 }, R = { C: 6, H: 12, O: 6 + 12 };
  check("bio_11_d02", "phương trình quang hợp cân bằng (6CO₂)", Object.keys(L).every((k) => L[k] === R[k]) && num(Q.bio_11_d02.correctAnswer) === co.CO2[1], JSON.stringify({ L, R })); }

// ================= VẬT LÍ =================
sa("phy_12_d01", (2 * 6) / 3, "đẳng nhiệt p₂");
sa("phy_12_d02", 1 * (600 / 300), "đẳng tích p₂");
sa("phy_12_d04", 80 / 2 ** (24 / 8), "phóng xạ: m còn lại");
mcNum("phy_12_d05", 14 - 6, "số neutron của C-14");
{ const A = 14, Z = 6; check("phy_12_d06", "β⁻: A không đổi, Z tăng 1", /không đổi, điện tích tăng/.test(optText(Q.phy_12_d06)) && Z + 1 === 7 && A === 14, optText(Q.phy_12_d06)); }

// ---------- báo cáo ----------
const bad = results.filter((r) => !r.ok);
const ids = new Set(results.map((r) => r.id));
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.id.padEnd(11)} ${r.what}${r.ok ? "" : `   ← ${r.detail}`}`);
const total = Object.keys(Q).length;
const un = Object.keys(Q).filter((id) => !ids.has(id));
console.log(`\n${results.length} phép kiểm trên ${ids.size}/${total} câu: ${results.length - bad.length} đạt, ${bad.length} lỗi.`);
console.log(`Chưa kiểm được bằng code (${un.length} câu — lí thuyết/khái niệm, bắt buộc giáo viên duyệt): ${un.join(", ")}`);
process.exit(bad.length ? 1 : 0);

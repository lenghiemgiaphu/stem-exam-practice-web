import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadP7 } from "./helpers/load-p7.mjs";

const { P } = loadP7(["p7.js", "tools.js"]);
const { evaluate, formatNumber } = P.Calc;
const val = (s, o) => { const r = evaluate(s, o); assert.ok(r.ok, `${s}: ${r.error}`); return r.value; };
const near = (s, exp, o) => assert.ok(Math.abs(val(s, o) - exp) < 1e-9 * Math.max(1, Math.abs(exp)), `${s} = ${val(s, o)} ≠ ${exp}`);
const bad = (s, o) => assert.equal(evaluate(s, o).ok, false, `${s} phải lỗi`);

test("số học và độ ưu tiên", () => {
  near("1+2*3", 7); near("(1+2)*3", 9); near("10-4-3", 3); near("100/10/5", 2); near("2+3*4^2", 50);
  near("8/2*4", 16); near("2*(3+4)*5", 70); near("1-(2-3)", 2);
});
test("lũy thừa: -2^2 = -4, 2^3^2 = 512, 2^-1", () => {
  near("-2^2", -4); near("2^3^2", 512); near("2^-1", 0.5); near("(-2)^2", 4); near("(-8)^3", -512); near("2^0,5", Math.SQRT2);
});
test("dấu phẩy thập phân kiểu Việt Nam và ký hiệu × ÷ −", () => {
  near("2,5+1,5", 4); near("3,14×2", 6.28); near("9÷3", 3); near("5−7", -2); near("0,1+0,2", 0.3); near(".5+.5", 1); near("1e3+1", 1001);
});
test("căn, ln, log, hằng số, nhân ngầm", () => {
  near("√16", 4); near("sqrt(2)^2", 2); near("ln(e)", 1); near("log(1000)", 3); near("log(0,01)", -2); near("π", Math.PI); near("2π", 2 * Math.PI);
  near("2(3+4)", 14); near("(1+1)(2+2)", 8); near("3sin(30)", 1.5); near("ln(e^3)", 3);
});
test("lượng giác: chế độ DEG và RAD, sin 180° = 0", () => {
  near("sin(30)", 0.5); near("cos(60)", 0.5); near("tan(45)", 1); near("sin(180)", 0); assert.equal(val("sin(180)"), 0);
  near("sin(π/6)", 0.5, { deg: false }); near("cos(π)", -1, { deg: false }); near("asin(0,5)", 30); near("acos(0)", 90); near("atan(1)", 45);
  near("atan(1)", Math.PI / 4, { deg: false }); near("sin(90)^2+cos(90)^2", 1);
});
test("Ans và ghi nhớ", () => { near("Ans*2", 10, { ans: 5 }); near("ans+1", 4, { ans: 3 }); near("Ans", 0); });
test("lỗi không làm hỏng: chia 0, cú pháp, ngoặc, hàm sai, miền xác định", () => {
  ["1/0", "5/(3-3)", "0^-1", "", "   ", "1+", "*3", "(1+2", "1+2)", "sin()", "foo(2)", "2$3", "sqrt(-1)", "ln(0)", "log(-5)", "asin(2)", "acos(-2)", "tan(90)", "(-8)^0,5", "10^1000", "2^(", "1++", "((((", "3!", "50%"].forEach((s) => bad(s));
  bad("tan(π/2)", { deg: false }) ;
});
test("giới hạn: biểu thức quá dài / lồng quá sâu không treo, không ném lỗi", () => {
  bad("1+".repeat(200) + "1");
  bad("(".repeat(100) + "1" + ")".repeat(100));
  const r = evaluate("-".repeat(150) + "1"); assert.equal(r.ok, false);
  assert.equal(evaluate("1".repeat(120)).ok, true);
});
test("an toàn: không eval, chuỗi mã độc chỉ là lỗi cú pháp", () => {
  ["alert(1)", "constructor", "__proto__", "this", "process.exit()", "1;2", "`1`", "'a'"].forEach((s) => bad(s));
  const src = fs.readFileSync(new URL("../public/tools.js", import.meta.url), "utf8");
  assert.ok(!/\beval\s*\(|new\s+Function\s*\(/.test(src), "tools.js không dùng eval/Function");
});
test("định dạng kết quả", () => {
  assert.equal(formatNumber(0.1 + 0.2), "0,3"); assert.equal(formatNumber(1 / 3), "0,333333333333"); assert.equal(formatNumber(6.626e-34), "6,626×10^-34");
  assert.equal(formatNumber(2.5), "2,5"); assert.equal(formatNumber(123456789012345), "1,23456789×10^14"); assert.equal(formatNumber(0), "0");
});

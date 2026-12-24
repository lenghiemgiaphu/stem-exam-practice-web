// Đồ thị kéo được (public/graph.js): đọc đa thức từ đề, điểm cực trị, khung nhìn và lời mô tả.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const G = createRequire(import.meta.url)("../public/graph.js");

test("parse: đọc đúng hệ số, từ chối thứ không phải đa thức một biến bậc 1–4", () => {
  assert.deepEqual(G.parse("Hàm số $y = x^3 - 3x^2 + 2$ đồng biến…"), [2, 0, -3, 1]);
  assert.deepEqual(G.parse("$f(x) = -x^2 + 4x + 1$ trên đoạn $[0; 3]$"), [1, 4, -1]);
  assert.deepEqual(G.parse("$y = x^{4} - 2x^{2}$"), [0, 0, -2, 0, 1]);
  assert.deepEqual(G.parse("$y = 2,5x - 1$"), [-1, 2.5]);
  for (const t of ["$y = \\dfrac{2x - 1}{x + 1}$", "$y = \\sin x$", "$y = x^5$", "$y = 1$", "$y = xx$", "$y = 2^x$", "không có công thức", "", null]) assert.equal(G.parse(t), null, String(t));
});

test("điểm cực trị khớp cách giải bằng đạo hàm", () => {
  assert.deepEqual(G.criticals([2, 0, -3, 1]), [0, 2]);
  assert.deepEqual(G.criticals([2, -3, 0, 1]), [-1, 1]);
  assert.deepEqual(G.criticals([1, 4, -1]), [2]);
  assert.deepEqual(G.criticals([1, 2]), []);
});

test("khung nhìn chứa mọi điểm cực trị; M không ra khỏi khung", () => {
  for (const c of [[2, 0, -3, 1], [2, -3, 0, 1], [0, 0, 1], [3, -4, 1], [1, 4, -1], [5, 0, -2, 1], [0, 0, -2, 0, 1], [1, 2]]) {
    const m = G.model(c);
    assert.ok(m.lo < m.hi, G.name(c));
    for (const x of [...m.cr, m.lo, m.hi]) {
      assert.ok(x >= m.lo - 1e-9 && x <= m.hi + 1e-9, `${G.name(c)} x=${x}`);
      const y = G.evalAt(c, x);
      assert.ok(y >= m.y0 && y <= m.y1, `${G.name(c)} y(${x})=${y}`);
    }
  }
});

test("html: có nhãn trợ năng tiếng Việt, tô chàm đoạn đi lên và cam đoạn đi xuống", () => {
  const h = G.html([2, 0, -3, 1], { id: "t", start: -1 });
  assert.match(h, /aria-label="Hoành độ điểm M trên đồ thị y = x³ − 3x² \+ 2"/);
  assert.match(h, /aria-valuetext="Tại x = −1: y′ = 9, đồ thị đang đi lên\."/);
  assert.deepEqual([...h.matchAll(/gp-run is-(up|down)/g)].map((m) => m[1]), ["up", "down", "up"]);
  assert.doesNotMatch(h, /NaN|undefined/);
});

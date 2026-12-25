// "Bắt lỗi AI": đối chiếu lời giải mẫu với ngân hàng, tính lại từng đẳng thức có số, kiểm cách chọn lượt và cách tính kết quả.
// Các test này chứng minh lời giải nhất quán về con số, KHÔNG thay cho việc giáo viên duyệt lập luận.
import test from "node:test";
import assert from "node:assert/strict";
import { runFile, loadData } from "./helpers/load-app.mjs";
import { loadTutor, mulberry } from "./helpers/load-tutor.mjs";

const { ctx } = loadData();
runFile(ctx, "check-core.js");
runFile(ctx, "check-data.js");
const C = ctx.LabCheckCore;
const { ITEMS } = ctx.LabCheckData;
const { bank, ERRORS } = loadTutor();
const plain = (x) => JSON.parse(JSON.stringify(x));
const versions = ITEMS.flatMap((it) => [null, ...it.flaws.map((f) => f.id)].map((flaw) => ({ it, flaw, name: `${it.id}/${flaw ?? "đúng"}`, steps: C.stepsOf(it, flaw) })));

/** Biểu thức có số, chữ thường hoặc KaTeX → giá trị; có chữ cái thì trả NaN. */
function value(text) {
  let s = text.replace(/\{,\}/g, ",").replace(/\\dfrac\{([^{}]+)\}\{([^{}]+)\}/g, "(($1)/($2))").replace(/\\sqrt\[(\d)\]\{([^{}]+)\}/g, "(($2)**(1/$1))").replace(/\\sqrt\{([^{}]+)\}/g, "Math.sqrt($1)")
    .replace(/\\cdot/g, "*").replace(/\^\{?(\d+)\}?/g, "**$1").replace(/√\(/g, "Math.sqrt(").replace(/½/g, "0.5").replace(/¾/g, "0.75")
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (t) => `**(${[...t].map((c) => (c === "⁻" ? "-" : "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c))).join("")})`)
    .replace(/·/g, "*").replace(/−/g, "-").replace(/:/g, "/").replace(/(\d)\s*π/g, "$1*Math.PI").replace(/π/g, "Math.PI").replace(/(\d),(\d)/g, "$1.$2")
    .replace(/\s+/g, "").replace(/-(\d+)\*\*(\d)/g, "-($1**$2)");
  if (!/^(?:Math\.(?:sqrt|PI)|[\d.+\-*/()])+$/.test(s)) return NaN;
  try { return Function(`"use strict"; return (${s})`)(); } catch { return NaN; }
}
/** Mọi chuỗi "a = b = c" trong một bước → các cặp giá trị số cạnh nhau. Bỏ đơn vị ở cuối. */
function equalities(step) {
  const out = [];
  const segs = step.includes("$") ? [...step.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]) : step.split(/[;]|, (?!\d)|\. |: (?=[A-Za-zω])| ứng với | nên | tức /);
  for (const seg of segs) {
    const parts = seg.split(/=|≈|\\approx/).map((t) => t.replace(/[.,]$/, "").trim());
    const nums = parts.map((t) => value(t) || value(t.replace(/\s*(?:rad\/s|cm\/s²?|m\/s|kg|mJ|kJ|cm|mm|ms|Hz|μF|C²|kg|m|g|s|J|N|A|V|chu kì.*|điểm|phút)$/, "")));
    for (let i = 1; i < nums.length; i++) if (Number.isFinite(nums[i - 1]) && Number.isFinite(nums[i])) out.push([nums[i - 1], nums[i], `${parts[i - 1]} = ${parts[i]}`]);
  }
  return out;
}
const UNIT_CHANGE = /^(?:\d+ g|\d+ cm|\d+ phút|[\d,]+ J|\d+ J) = /; // đổi đơn vị: hai vế khác đơn vị nên không so số
/** Kết quả cuối: chữ cái đã chọn, hoặc con số cuối cùng. */
function final(q, steps) {
  const last = steps.at(-1);
  if (q.options) return /Chọn ([A-D])\./.exec(last)[1];
  const nums = last.replace(/\{,\}/g, ",").match(/[−-]?\d+(?:,\d+)?(?![\d}]*\})/g);
  return Number(nums.at(-1).replace("−", "-").replace(",", "."));
}

test("mỗi câu có trong ngân hàng, thuộc Toán hoặc Vật lí, và không trùng mã", () => {
  assert.equal(new Set(ITEMS.map((x) => x.id)).size, ITEMS.length);
  for (const it of ITEMS) {
    const q = bank.get(it.id);
    assert.ok(q && ["Math", "Physics"].includes(q.subject), it.id);
    assert.ok(it.flaws.length, it.id);
    for (const f of it.flaws) {
      assert.ok(f.id.startsWith("x-") || ERRORS[f.id], `${it.id}: mã lỗi ${f.id} không có trong diagnose-errors.js`);
      assert.ok(f.why && f.tip, `${it.id}/${f.id}`);
    }
  }
  for (const s of ["Math", "Physics"]) assert.ok(ITEMS.filter((it) => bank.get(it.id).subject === s).length >= C.ROUND, s);
});

test("bản đúng ra đáp án của ngân hàng; bản sai ra kết quả khác và vẫn là một phương án có thật", () => {
  for (const { it, flaw, name, steps } of versions) {
    const q = bank.get(it.id);
    const got = final(q, steps);
    const key = q.options ? q.correctAnswer : Number(String(q.correctAnswer).replace(",", "."));
    if (flaw === null) assert.equal(got, key, name);
    else assert.notEqual(got, key, name);
    if (q.options) assert.ok(got in q.options, name);
  }
});

test("chỉ một bước sai: trước đó y hệt bản đúng, sau đó chỉ khác con số", () => {
  const shape = (t) => t.replace(/Chọn [A-D]\./, "Chọn").replace(/≈|\\approx|=/g, "=").replace(/\\sqrt\{(\d+)\}|√/g, "$1").replace(/[\d.,;:·−\-+*/(){}\s]|\\cdot/g, "");
  for (const { it, flaw, name, steps } of versions) {
    if (flaw === null) continue;
    const ok = C.stepsOf(it);
    const { at } = C.flawOf(it, flaw);
    assert.equal(steps.length, ok.length, name);
    steps.forEach((t, i) => {
      if (i < at) assert.equal(t, ok[i], `${name} bước ${i + 1}`);
      else if (i === at) assert.notEqual(t, ok[i], `${name} bước ${i + 1}`);
      else assert.equal(shape(t), shape(ok[i]), `${name} bước ${i + 1}`);
    });
  }
});

test("tính lại mọi đẳng thức có số: chỉ các lỗi tính toán đã khai mới được sai", () => {
  const ARITHMETIC = new Set(["phy_11_241/x-frac", "mat_10_08/x-sum", "mat_11_08/x-pow", "mat_12_08/x-cube"]);
  const caught = new Set();
  let checked = 0;
  for (const { it, flaw, name, steps } of versions) {
    steps.forEach((t, i) => {
      for (const [a, b, text] of equalities(t)) {
        if (UNIT_CHANGE.test(text)) continue;
        checked++;
        const same = Math.abs(a - b) <= 0.012 * Math.max(Math.abs(a), Math.abs(b));
        const allowed = ARITHMETIC.has(name) && i === C.flawOf(it, flaw).at;
        if (!same) caught.add(name);
        assert.ok(same || allowed, `${name} bước ${i + 1}: ${text} (${a} và ${b})`);
      }
    });
  }
  assert.deepEqual([...caught].sort(), [...ARITHMETIC].sort()); // bộ kiểm phải bắt được đúng các lỗi tính toán đã cài
  assert.ok(checked >= 110, `chỉ đọc được ${checked} đẳng thức`); // phần còn lại là biến đổi chữ, phải đọc bằng mắt
});

test("giọng văn không để lộ bản nào sai", () => {
  for (const { name, steps } of versions) assert.doesNotMatch(steps.join(" "), /chắc chắn|hình như|có lẽ|có thể là|kiểm tra lại/i, name);
});

test("một lượt: 6 câu khác nhau, 2 đến 4 lời giải sai, ưu tiên câu ít gặp rồi tới câu hợp lớp", () => {
  const counts = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const list = C.round(ITEMS, { rand: mulberry(seed) });
    assert.equal(new Set(list.map((x) => x.id)).size, C.ROUND);
    const bad = list.filter((x) => x.flaw).length;
    counts.add(bad);
    for (const x of list) assert.equal(x.at, x.flaw ? C.flawOf(ITEMS.find((it) => it.id === x.id), x.flaw).at : -1);
  }
  assert.deepEqual([...counts].sort(), [2, 3, 4]);
  const seen = Object.fromEntries(ITEMS.slice(8).map((it) => [it.id, 1]));
  const fresh = new Set(ITEMS.slice(0, 8).map((it) => it.id));
  assert.ok(C.round(ITEMS, { seen, rand: mulberry(3) }).every((x) => fresh.has(x.id)));
  const fits = (it) => /_10_|_11_/.test(it.id);
  assert.ok(C.round(ITEMS, { fits, rand: mulberry(4) }).every((x) => fits({ id: x.id })));
});

test("mỗi câu ra bản đúng khoảng một nửa số lần, nên không đoán được theo đề", () => {
  const n = {};
  for (let seed = 1; seed <= 4000; seed++) for (const x of C.round(ITEMS, { rand: mulberry(seed) })) { const k = (n[x.id] ||= [0, 0]); k[0]++; if (!x.flaw) k[1]++; }
  for (const [id, [all, ok]] of Object.entries(n)) assert.ok(Math.abs(ok / all - 0.5) < 0.07, `${id}: ${ok}/${all}`);
});

test("chấm: tách năm trường hợp; tin tất cả hoặc nghi tất cả đều không được điểm trọn", () => {
  const row = (at, pick, conf = 1) => ({ id: "x", flaw: at < 0 ? null : "f", at, pick, conf });
  assert.deepEqual([row(2, 2), row(2, 0), row(2, -1), row(-1, -1), row(-1, 1)].map(C.outcome), ["hit", "near", "missed", "trusted", "doubted"]);
  const deck = [1, 2, 0, -1, -1, -1];
  const trustAll = C.summary(deck.map((at) => row(at, -1, 2)));
  assert.deepEqual([trustAll.caught, trustAll.wrong, trustAll.trusted, trustAll.right], [0, 3, 3, 3]);
  const doubtAll = C.summary(deck.map((at) => row(at, 0, 2)));
  assert.deepEqual([doubtAll.caught, doubtAll.hit, doubtAll.trusted], [3, 1, 0]);
  assert.deepEqual(plain(doubtAll.conf), [{ n: 0, ok: 0 }, { n: 0, ok: 0 }, { n: 6, ok: 3 }]);
  assert.equal(C.advice(trustAll), "sure");
  assert.equal(C.advice(C.summary([row(1, -1)])), "missed");
  assert.equal(C.advice(C.summary([row(-1, 1)])), "doubted");
  assert.equal(C.advice(C.summary([row(1, 0)])), "near");
  assert.equal(C.advice(C.summary([row(1, 1), row(-1, -1)])), "clean");
});

test("bản ghi: chỉ giữ lần gặp đầu, dữ liệu hỏng bị bỏ mà không ném lỗi", () => {
  const id = ITEMS[0].id;
  const f = ITEMS[0].flaws[0];
  const a = { id, flaw: f.id, at: f.at, pick: -1, conf: 2 };
  let log = C.record(C.clean(null, ITEMS), a);
  log = C.record(log, { ...a, pick: f.at });
  assert.equal(log.seen[id], 2);
  assert.equal(log.first[id].pick, -1);
  assert.deepEqual(plain(C.clean(plain(log), ITEMS)), plain(log));
  for (const raw of [undefined, 5, [], "x", { seen: 3, first: [] }, { seen: { la: 1 }, first: { la: a } }, { first: { [id]: { ...a, flaw: "khong-co" } } }, { first: { [id]: { ...a, pick: 99 } } }, { first: { [id]: { ...a, conf: 7 } } }])
    assert.deepEqual(plain(C.clean(raw, ITEMS)), { v: 1, seen: {}, first: {} });
});

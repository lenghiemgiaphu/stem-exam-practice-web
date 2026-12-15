import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";
import { importTs } from "./helpers/load-ts.mjs";

const ts = await importTs(["lib/analytics/constants.ts", "lib/analytics/sm2.ts"]);
const { P } = loadP7(["p7.js", "cards.js"]);
const js = P.Sm2;

// 20 chuỗi đánh giá xác định (PRNG đơn giản) gồm cả chuỗi dài, toàn Lại, toàn Dễ.
const seqs = [[4, 4, 4, 4, 4, 4], [5, 5, 5, 5, 5, 5, 5, 5], [1, 1, 1], [3, 3, 3, 3, 3, 3, 3], [4, 1, 4, 4, 1, 5], [5, 3, 1, 4, 5, 5, 3, 3, 4]];
let seed = 12345;
const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
while (seqs.length < 20) seqs.push(Array.from({ length: 4 + Math.floor(rnd() * 12) }, () => [1, 3, 4, 5][Math.floor(rnd() * 4)]));

test("SM-2 của thẻ khớp lib/analytics/sm2.ts trên 20 chuỗi đánh giá", () => {
  assert.equal(seqs.length, 20);
  for (const seq of seqs) {
    let a = { ...ts.SM2_INITIAL }, b = { ...ts.SM2_INITIAL };
    for (const q of seq) {
      a = ts.sm2Next(a, q);
      b = js.sm2Next(b, q);
      assert.equal(JSON.stringify(a), JSON.stringify(b), `chuỗi ${seq.join("")}`);
    }
  }
});

test("review(): ngày ôn kế tiếp, lapses, ef thấp nhất 1,3", () => {
  const c0 = { front: "f", back: "b", src: "own", ef: 2.5, interval: 0, reps: 0, due: "2025-03-03", lapses: 0 };
  const c1 = js.review(c0, 4, "2025-03-03");
  assert.equal(c1.due, "2025-03-04"); assert.equal(c1.reps, 1);
  const c2 = js.review(c1, 4, "2025-03-04");
  assert.equal(c2.due, "2025-03-10"); // 6 ngày
  const lapse = js.review(c2, 1, "2025-03-10");
  assert.equal(lapse.lapses, 1); assert.equal(lapse.reps, 0); assert.equal(lapse.due, "2025-03-11");
  let c = c0;
  for (let i = 0; i < 30; i++) c = js.review(c, 3, "2025-03-03");
  assert.ok(c.ef >= 1.3);
});

test("hàng đợi tôn trọng giới hạn mới/ngày và ôn/ngày", () => {
  const cards = {};
  for (let i = 0; i < 15; i++) cards[`n${i}`] = { reps: 0, interval: 0, due: "2025-03-03" };
  for (let i = 0; i < 8; i++) cards[`r${i}`] = { reps: 2, interval: 6, due: "2025-03-01" };
  cards.later = { reps: 2, interval: 6, due: "2025-03-20" };
  const q = js.buildQueue(cards, { day: "2025-03-03", new: 3, review: 5 }, { new: 10, review: 6 }, "2025-03-03");
  assert.equal(q.fresh.length, 7); assert.equal(q.due.length, 1); assert.equal(q.dueTotal, 8); assert.ok(!q.due.includes("later"));
  const q2 = js.buildQueue(cards, { day: "2025-03-02", new: 99, review: 99 }, { new: 10, review: 50 }, "2025-03-03");
  assert.equal(q2.fresh.length, 10); assert.equal(q2.due.length, 8, "sang ngày mới thì đặt lại bộ đếm");
});

test("kho thẻ: chặn trùng, giới hạn, dữ liệu lạ bị làm sạch, tạo thẻ từ câu hỏi", () => {
  const { P, get } = loadP7(["p7.js", "cards.js"]);
  const id = get("questionBank")[0].id;
  assert.equal(P.createCardFromQuestion(id), true);
  assert.equal(P.createCardFromQuestion(id), "dup");
  assert.equal(P.createCardFromQuestion("khong-co"), false);
  P.write(P.KEYS.cards(), { v: 1, cards: { a: { front: "x".repeat(5000), back: "y", ef: 99, interval: -5, reps: "abc", due: "rác", lapses: 1e9 }, "__proto__": { front: "bad" } } });
  const st = P.Cards.load();
  assert.deepEqual(Object.keys(st.cards), ["a"]);
  const a = st.cards.a;
  assert.ok(a.front.length === 2000 && a.ef === 3 && a.interval === 0 && a.reps === 0 && /^\d{4}-\d{2}-\d{2}$/.test(a.due) && a.lapses === 999);
});

import test from "node:test";
import assert from "node:assert/strict";
import { importTs } from "./helpers/load-ts.mjs";

const sm2 = await importTs(["lib/analytics/constants.ts", "lib/analytics/sm2.ts"]);
const { sm2Next, SM2_INITIAL } = sm2;

test("SM-2: chuỗi đúng liên tiếp cho khoảng cách 1 → 6 → round(6×EF)", () => {
  let s = SM2_INITIAL;
  s = sm2Next(s, 4); assert.equal(s.intervalDays, 1); assert.equal(s.repetitions, 1);
  s = sm2Next(s, 4); assert.equal(s.intervalDays, 6); assert.equal(s.repetitions, 2);
  s = sm2Next(s, 4); assert.equal(s.intervalDays, Math.round(6 * 2.5)); assert.equal(s.repetitions, 3);
});

test("SM-2: sai (quality<3) học lại từ đầu, giữ nguyên EF", () => {
  const s = sm2Next({ intervalDays: 15, easeFactor: 2.1, repetitions: 4 }, 1);
  assert.deepEqual(s, { intervalDays: 1, easeFactor: 2.1, repetitions: 0 });
});

test("SM-2: EF không thấp hơn 1,3 và khoảng cách không vượt 365", () => {
  let s = { intervalDays: 1, easeFactor: 1.3, repetitions: 5 };
  for (let i = 0; i < 5; i++) s = sm2Next(s, 3);
  assert.ok(s.easeFactor >= 1.3);
  const big = sm2Next({ intervalDays: 300, easeFactor: 2.5, repetitions: 6 }, 5);
  assert.equal(big.intervalDays, 365);
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadApp } from "./helpers/load-app.mjs";
import { scenariosFor, slim } from "./golden/scenarios.mjs";

const golden = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "golden/grading.json"), "utf8"));
const { App, get } = loadApp();
const bank = get("questionBank");

test("golden: mọi câu và mọi kịch bản chấm giống baseline M0", () => {
  assert.equal(bank.length, golden.questions, "Số câu trong ngân hàng đổi: tạo lại golden có chủ ý (tests/golden/generate.mjs)");
  const diffs = [];
  for (const q of bank) {
    const g = golden.data[q.id];
    if (!g) { diffs.push(`${q.id}: thiếu trong golden`); continue; }
    for (const s of scenariosFor(q)) {
      const got = slim(App.gradeQuestion(q, s.answer));
      if (JSON.stringify(got) !== JSON.stringify(g[s.name])) diffs.push(`${q.id}/${s.name}: ${JSON.stringify(got)} ≠ ${JSON.stringify(g[s.name])}`);
    }
  }
  assert.deepEqual(diffs.slice(0, 20), []);
});

test("điểm Đúng/Sai 4 ý: 0, 0,1, 0,25, 0,5, 1", () => {
  const q = { type: "true_false", statements: [1, 2, 3, 4].map(() => ({ text: "x", isTrue: true })) };
  const f = (k) => App.gradeQuestion(q, Object.fromEntries([0, 1, 2, 3].map((i) => [i, i < k]))).fraction;
  assert.deepEqual([0, 1, 2, 3, 4].map(f), [0, 0.1, 0.25, 0.5, 1]);
});

test("trả lời ngắn: 2,5 = 2.5 = −2,5 khác dấu", () => {
  const q = { type: "short_answer", correctAnswer: "2.5" };
  assert.equal(App.gradeQuestion(q, "2,5").fraction, 1);
  assert.equal(App.gradeQuestion(q, "2.50").fraction, 1);
  assert.equal(App.gradeQuestion(q, "-2,5").fraction, 0);
  const n = { type: "short_answer", correctAnswer: "-3" };
  assert.equal(App.gradeQuestion(n, "\u22123").fraction, 1);
});

test("mỗi câu có đủ kịch bản đúng/sai và trả về fraction trong [0,1]", () => {
  for (const q of bank) {
    for (const s of scenariosFor(q)) {
      const g = App.gradeQuestion(q, s.answer);
      assert.ok(g.fraction >= 0 && g.fraction <= 1, `${q.id}/${s.name}`);
    }
  }
});

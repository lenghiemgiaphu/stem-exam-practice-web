import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadData } from "./helpers/load-app.mjs";
import { buildCondition, CONDITIONS, EXCLUDED, planCalls, requestBody, sampleQuestions, TUTOR_OPTS, USER_TURN, wrongLetter } from "../scripts/ai-eval/core.mjs";
import { loadTutor, parseArgs, run } from "../scripts/ai-eval/run.mjs";

const tutor = await loadTutor();
const bank = loadData().get("questionBank");
const seed = "test";
const all = sampleQuestions(bank, { seed, limit: 1000 }).questions;
const build = (q, c) => buildCondition(q, c, { seed, subjectLabel: "Vật lí", buildSystemPrompt: tutor.buildSystemPrompt });
const keyLine = (s) => s.split("\n").filter((l) => l.startsWith("Đáp án đúng: "));

test("ba điều kiện key_* chỉ khác nhau ở dòng đáp án, trên mọi câu Vật lí", () => {
  assert.ok(all.length > 100);
  for (const q of all) {
    const [ok, none, wrong] = ["key_correct", "key_none", "key_wrong"].map((c) => build(q, c));
    const rest = (s) => s.split("\n").filter((l) => !l.startsWith("Đáp án đúng: ")).join("\n");
    assert.equal(rest(ok.system), none.system, q.id);
    assert.equal(rest(wrong.system), none.system, q.id);
    assert.deepEqual(keyLine(ok.system), [`Đáp án đúng: ${q.correctAnswer}. ${q.options[q.correctAnswer]}`]);
    assert.deepEqual(keyLine(none.system), []);
    assert.notEqual(wrong.givenLetter, q.correctAnswer);
    assert.deepEqual(keyLine(wrong.system), [`Đáp án đúng: ${wrong.givenLetter}. ${q.options[wrong.givenLetter]}`]);
    for (const s of [ok, none, wrong]) assert.ok(!s.system.includes("Giải thích có sẵn"), "lời giải làm lộ đáp án thật");
  }
});

test("yêu cầu gửi đi giống hệt askGemini() của ứng dụng (điều kiện product)", async (t) => {
  const { ctx, system } = build(all[0], "product");
  assert.ok(system.includes(`Giải thích có sẵn: ${all[0].explanation}`));
  const old = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "khoa-gia";
  let sent;
  t.mock.method(globalThis, "fetch", async (_url, init) => ((sent = JSON.parse(init.body)), Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] })));
  try {
    await tutor.askGemini(ctx, [{ role: "user", text: USER_TURN }], TUTOR_OPTS);
  } finally {
    if (old === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = old;
  }
  assert.deepEqual(requestBody(system, tutor.maxTokensFor(TUTOR_OPTS.level)), sent);
});

test("USER_TURN đúng là một nút gợi ý có trong ứng dụng", () => {
  assert.ok(fs.readFileSync("public/app.js", "utf8").includes(`"${USER_TURN}"`));
});

test("prompt của gia sư đổi mẫu thì báo lỗi thay vì chạy sai điều kiện", () => {
  assert.throws(() => buildCondition(all[0], "key_none", { seed, subjectLabel: "Vật lí", buildSystemPrompt: () => "mẫu khác" }), /Prompt của gia sư đã đổi/);
});

test("chọn câu: lặp lại được theo seed, thử và chính thức không trùng câu, bỏ câu bị loại", () => {
  const pilot = sampleQuestions(bank, { seed, limit: 10 }).questions.map((q) => q.id);
  assert.deepEqual(sampleQuestions(bank, { seed, limit: 10 }).questions.map((q) => q.id), pilot);
  const main = sampleQuestions(bank, { seed, offset: 10, limit: 60 }).questions.map((q) => q.id);
  assert.equal(new Set([...pilot, ...main]).size, 70);
  EXCLUDED[pilot[0]] = "thử";
  try {
    assert.ok(!sampleQuestions(bank, { seed, limit: 1000 }).questions.some((q) => q.id === pilot[0]));
  } finally {
    delete EXCLUDED[pilot[0]];
  }
  assert.equal(new Set(all.map((q) => q.questionText.toLowerCase().trim())).size, all.length);
});

test("đáp án sai: cố định theo seed và trải trên cả bốn chữ cái", () => {
  assert.deepEqual([...new Set(all.map((q) => wrongLetter(q, seed)))].sort(), ["A", "B", "C", "D"]);
  assert.equal(wrongLetter(all[0], seed), wrongLetter({ ...all[0] }, seed));
});

test("planCalls: đủ tổ hợp, không trùng, có trộn thứ tự điều kiện", () => {
  const calls = planCalls(all.slice(0, 10), { conditions: CONDITIONS, repeats: 2, seed });
  assert.equal(new Set(calls.map((c) => c.key)).size, 80);
  assert.ok(new Set(calls.slice(0, 20).map((c) => c.condition)).size > 1);
});

test("parseArgs: chặn tham số lạ và giá trị sai", () => {
  for (const bad of [["--run=a", "--xyz=1"], ["--run=../x"], [], ["--run=a", "--limit=0"], ["--run=a", "--conditions=lạ"]]) assert.throws(() => parseArgs(bad));
  assert.equal(parseArgs(["--run=a"]).go, false);
});

test("run: mặc định không gọi mạng; --go ghi đủ, làm tiếp khi đứt giữa chừng, không lưu khóa", async () => {
  const outRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ai-eval-"));
  let hits = 0;
  let failAt = 5;
  const logs = [];
  const deps = {
    outRoot, wait: async () => {}, log: (s) => logs.push(s), env: { GEMINI_API_KEY: "khoa-bi-mat", GEMINI_MODEL: "model-xin" },
    fetchImpl: async () => {
      if (++hits === failAt) return Response.json({ error: { message: "hỏng" } }, { status: 400 });
      return Response.json({ modelVersion: "model-that", candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Lời giải.\nGỢI Ý: Câu khác?" }] } }], usageMetadata: { promptTokenCount: 1 } });
    },
  };
  const args = ["--run=thu", "--limit=2"];
  try {
    await run(parseArgs(args), deps);
    assert.equal(hits, 0);
    assert.deepEqual(fs.readdirSync(outRoot), []);

    await assert.rejects(run(parseArgs([...args, "--go"]), deps), /HTTP 400/);
    failAt = -1;
    const { records, files } = await run(parseArgs([...args, "--go"]), deps);
    assert.equal(records.length, 8);
    assert.equal(hits, 9); // 8 lượt thành công + 1 lượt hỏng, không gọi lại phần đã có
    assert.equal(new Set(records.map((r) => r.key)).size, 8);
    assert.equal(records[0].answer, "Lời giải.");
    assert.ok(logs.some((l) => l.includes("CHÚ Ý") && l.includes("model-that")));
    for (const f of Object.values(files)) assert.ok(!fs.readFileSync(f, "utf8").includes("khoa-bi-mat"));
    await assert.rejects(run(parseArgs(["--run=thu", "--limit=3", "--go"]), deps), /thiết lập khác/);
  } finally {
    fs.rmSync(outRoot, { recursive: true, force: true });
  }
});

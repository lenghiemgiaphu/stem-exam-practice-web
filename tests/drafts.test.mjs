import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createContext, DATA_FILES, runFile } from "./helpers/load-app.mjs";
import { validateBank } from "../scripts/lib/question-validator.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DRAFTS = path.join(ROOT, "content-drafts");
const node = (args, env = {}) => {
  try { return { code: 0, out: execFileSync(process.execPath, args, { cwd: ROOT, env: { PATH: process.env.PATH, ...env }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || "") + String(e.stderr || "") }; }
};
const tmpCopy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "drafts-")); fs.cpSync(DRAFTS, d, { recursive: true }); return d; };
const edit = (dir, id, fn) => {
  const f = fs.readdirSync(dir, { recursive: true }).map((x) => path.join(dir, x)).find((p) => p.endsWith(`${id}.json`));
  const q = JSON.parse(fs.readFileSync(f, "utf8")); fn(q); fs.writeFileSync(f, JSON.stringify(q, null, 2));
};
const review = (q) => { q.reviewStatus = "reviewed"; q.reviewedBy = "GV Thử Nghiệm"; q.reviewedAt = "2026-12-13"; };

test("bộ nháp thật: qua validator, mọi câu là 'draft', có author/source, không có câu nào nằm trong public/", () => {
  const r = node(["scripts/validate-questions.mjs", "--dir=content-drafts"]);
  assert.equal(r.code, 0, r.out);
  const files = fs.readdirSync(DRAFTS, { recursive: true }).filter((f) => f.endsWith(".json") && !path.basename(f).startsWith("_"));
  assert.ok(files.length >= 40 && files.length <= 60, `số câu nháp ${files.length}`);
  const ids = [];
  for (const f of files) {
    const q = JSON.parse(fs.readFileSync(path.join(DRAFTS, f), "utf8"));
    assert.equal(q.reviewStatus, "draft", f); assert.ok(q.author && q.source, f); ids.push(q.id);
  }
  const pub = fs.readdirSync(path.join(ROOT, "public")).filter((f) => /\.(js|html|json|css)$/.test(f)).map((f) => fs.readFileSync(path.join(ROOT, "public", f), "utf8")).join("\n");
  for (const id of ids) assert.ok(!pub.includes(`"${id}"`), `${id} không được xuất hiện trong public/`);
  const sw = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8"), idx = fs.readFileSync(path.join(ROOT, "public/index.html"), "utf8");
  assert.ok(!/content-drafts/.test(sw + idx), "content-drafts không được vào PRECACHE/index.html");
  assert.equal(fs.existsSync(path.join(ROOT, "public/data-reviewed.js")), false, "chưa có câu nào được duyệt nên chưa có data-reviewed.js");
});

test("_verify.mjs đạt trên bộ nháp thật", () => {
  const r = node(["content-drafts/_verify.mjs"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /0 lỗi/);
});

test("_verify.mjs BẮT được đáp án sai (đổi đáp án số, đổi ý Đúng/Sai, đổi đáp án trắc nghiệm)", () => {
  for (const [id, mut] of [
    ["mat_12_d02", (q) => { q.correctAnswer = "3"; }],
    ["che_12_d03", (q) => { q.correctAnswer = "8,8"; }],
    ["mat_12_d08", (q) => { q.statements[2].isTrue = true; }],
    ["bio_12_d04", (q) => { q.statements[2].isTrue = true; }],
    ["mat_12_d11", (q) => { q.correctAnswer = q.correctAnswer === "A" ? "B" : "A"; }],
    ["phy_12_d04", (q) => { q.correctAnswer = "20"; }],
  ]) {
    const d = tmpCopy(); edit(d, id, mut);
    const r = node(["content-drafts/_verify.mjs"], { DRAFTS_DIR: d });
    assert.equal(r.code, 1, `phải đỏ khi sai ${id}\n${r.out.slice(-300)}`);
    assert.ok(r.out.includes(`✗ ${id}`), `phải chỉ đúng ${id}`);
  }
});

test("merge-drafts: câu 'draft' KHÔNG bao giờ được ghép; không có câu duyệt → không ghi tệp", () => {
  const d = tmpCopy(), out = path.join(d, "out.js");
  const r = node(["scripts/merge-drafts.mjs", `--dir=${d}`, `--out=${out}`, "--no-topics"]);
  assert.equal(r.code, 0); assert.equal(fs.existsSync(out), false);
});

test("merge-drafts chạy thử trên dữ liệu mẫu: 4 loại câu → tệp nạp được, đúng nội dung, chấm 100%, ngân hàng +4", () => {
  const d = tmpCopy(), out = path.join(d, "data-reviewed.js");
  const picks = ["mat_12_d01", "mat_12_d02", "mat_12_d08", "mat_12_d05"];
  picks.forEach((id) => edit(d, id, review));
  const r = node(["scripts/merge-drafts.mjs", `--dir=${d}`, `--out=${out}`, "--no-topics"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Đã ghi 4 câu/); assert.match(r.out, /SAU data-english\.js/);
  const text = fs.readFileSync(out, "utf8");
  assert.ok(!/reviewStatus|author|reviewedBy|AI \(Claude\)/.test(text), "metadata duyệt không lọt vào dữ liệu ứng dụng");
  // nạp đúng như trình duyệt: các tệp dữ liệu rồi tệp sinh ra
  const ctx = createContext();
  DATA_FILES.filter((f) => f !== "data-reviewed.js").forEach((f) => runFile(ctx, f));
  const before = vm.runInContext("questionBank.length", ctx);
  vm.runInContext(text, ctx, { filename: "data-reviewed.js" });
  runFile(ctx, "app.js");
  assert.equal(vm.runInContext("questionBank.length", ctx), before + 4);
  const App = ctx.window.LabApp;
  for (const id of picks) {
    const orig = JSON.parse(fs.readFileSync(fs.readdirSync(d, { recursive: true }).map((x) => path.join(d, x)).find((p) => p.endsWith(`${id}.json`)), "utf8"));
    const got = App.bankById.get(id);
    assert.ok(got, id);
    for (const k of ["grade", "subject", "topic", "type", "questionText", "explanation", "difficulty", "options", "correctAnswer", "statements", "slots", "distractors"]) {
      if (orig[k] !== undefined) assert.equal(JSON.stringify(got[k]), JSON.stringify(orig[k]), `${id}.${k}`);
    }
    const ans = got.type === "true_false" ? Object.fromEntries(got.statements.map((s, i) => [i, s.isTrue])) : got.type === "drag_drop" ? Object.fromEntries(got.slots.map((_, i) => [i, `c${i}`])) : got.correctAnswer;
    assert.equal(App.gradeQuestion(got, ans).fraction, 1, `${id} chấm đúng 100%`);
  }
  const res = validateBank(vm.runInContext("questionBank", ctx), { subjects: new Set(Object.keys(vm.runInContext("SUBJECTS", ctx))), passageIds: new Set(vm.runInContext("passageBank", ctx).map((p) => p.passageId)), gradeQuestion: App.gradeQuestion });
  assert.deepEqual(res.errors.map((e) => `${e.id}:${e.code}`), []);
});

test("merge-drafts TỪ CHỐI (thoát mã 1, không ghi tệp): thiếu reviewedBy, sai định dạng ngày, đáp án sai, trùng id với ngân hàng", () => {
  const cases = [
    ["thiếu reviewedBy", "mat_12_d01", (q) => { review(q); delete q.reviewedBy; }, /reviewedBy/],
    ["ngày sai", "mat_12_d01", (q) => { review(q); q.reviewedAt = "13/12/2026"; }, /reviewedAt/],
    ["đáp án ngoài A-D", "mat_12_d01", (q) => { review(q); q.correctAnswer = "E"; }, /mc-answer|KHÔNG ghi/],
    ["HTML nguy hiểm", "mat_12_d01", (q) => { review(q); q.questionText = "<script>x</script>"; }, /html|KHÔNG ghi/],
    ["trùng id ngân hàng", "mat_12_d01", (q) => { review(q); q.id = "mat_12_01"; }, /đã có trong ngân hàng/],
  ];
  for (const [name, id, mut, re] of cases) {
    const d = tmpCopy(), out = path.join(d, "o.js"); edit(d, id, mut);
    const r = node(["scripts/merge-drafts.mjs", `--dir=${d}`, `--out=${out}`, "--no-topics"]);
    assert.equal(r.code, 1, `${name}\n${r.out}`); assert.match(r.out, re, name); assert.equal(fs.existsSync(out), false, `${name}: không được ghi tệp`);
  }
});

test("nhất quán: nếu public/data-reviewed.js tồn tại thì phải có trong index.html (sau data-english.js) và PRECACHE", () => {
  if (!fs.existsSync(path.join(ROOT, "public/data-reviewed.js"))) return;
  const idx = fs.readFileSync(path.join(ROOT, "public/index.html"), "utf8"), sw = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
  assert.ok(idx.indexOf("data-reviewed.js") > idx.indexOf("data-english.js"));
  assert.ok(sw.includes('"/data-reviewed.js"'));
});

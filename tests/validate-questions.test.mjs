import test from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./helpers/load-app.mjs";
import { validateQuestion, validateBank, findNearDuplicates, unescapedDollars, exactKey } from "../scripts/lib/question-validator.mjs";

const app = loadApp();
const App = app.ctx.window.LabApp;
const ctx = { subjects: new Set(Object.keys(app.get("SUBJECTS"))), passageIds: new Set(app.get("passageBank").map((p) => p.passageId)), gradeQuestion: App.gradeQuestion };
const codes = (q) => validateQuestion(q, ctx).filter((r) => r.level === "error").map((r) => r.code);

const mc = (o = {}) => ({ id: "t_mc_01", grade: 11, subject: "Physics", topic: "Thử", type: "multiple_choice", questionText: "Đơn vị của lực trong SI là gì?", options: { A: "N", B: "J", C: "W", D: "Pa" }, correctAnswer: "A", explanation: "Lực đo bằng niutơn (N).", difficulty: "easy", ...o });
const tf = (o = {}) => ({ id: "t_tf_01", grade: 11, subject: "Physics", topic: "Thử", type: "true_false", questionText: "Xét các phát biểu sau:", statements: [{ text: "Ý một.", isTrue: true }, { text: "Ý hai.", isTrue: false }, { text: "Ý ba.", isTrue: true }, { text: "Ý bốn.", isTrue: false }], explanation: "Giải thích đầy đủ ở đây.", difficulty: "medium", ...o });
const sa = (o = {}) => ({ id: "t_sa_01", grade: 11, subject: "Math", topic: "Thử", type: "short_answer", questionText: "Tính 3 + 4 bằng bao nhiêu?", correctAnswer: "7", acceptedAnswers: [], explanation: "3 + 4 = 7.", difficulty: "easy", ...o });
const dd = (o = {}) => ({ id: "t_dd_01", grade: 11, subject: "Physics", topic: "Thử", type: "drag_drop", questionText: "Kéo đáp án vào ô.", slots: [{ prompt: "Một", answer: "alpha" }, { prompt: "Hai", answer: "beta" }], distractors: ["gamma"], explanation: "Giải thích đầy đủ ở đây.", difficulty: "hard", ...o });

test("câu hợp lệ mỗi loại: không có lỗi", () => {
  for (const q of [mc(), tf(), sa(), dd()]) assert.deepEqual(codes(q), [], q.type);
});

test("mỗi phép kiểm LỖI đều phát hiện được câu hỏng cố ý (không phải 'kiểm cho có')", () => {
  const cases = [
    ["id", mc({ id: "có dấu cách" })], ["subject", mc({ subject: "Art" })], ["grade", mc({ grade: 9 })], ["topic", mc({ topic: "" })],
    ["difficulty", mc({ difficulty: "easiest" })], ["type", mc({ type: "essay" })], ["stem", mc({ questionText: "   " })],
    ["mc-keys", mc({ options: { A: "1", B: "2", C: "3" } })], ["mc-empty", mc({ options: { A: "N", B: "", C: "W", D: "Pa" } })],
    ["mc-dup", mc({ options: { A: "N", B: "n.", C: "W", D: "Pa" } })], ["mc-answer", mc({ correctAnswer: "E" })],
    ["tf-empty", tf({ statements: [] })], ["tf-bool", tf({ statements: [{ text: "x", isTrue: "true" }] })], ["tf-text", tf({ statements: [{ text: "", isTrue: true }] })],
    ["tf-dup", tf({ statements: [{ text: "Giống nhau", isTrue: true }, { text: "giống nhau.", isTrue: false }] })],
    ["sa-answer", sa({ correctAnswer: "" })], ["sa-accepted", sa({ acceptedAnswers: [3] })],
    ["dd-slots", dd({ slots: [{ prompt: "a", answer: "b" }] })], ["dd-slot", dd({ slots: [{ prompt: "a", answer: "" }, { prompt: "b", answer: "c" }] })],
    ["dd-dup", dd({ slots: [{ prompt: "a", answer: "X" }, { prompt: "b", answer: "x" }] })], ["dd-distractor-eq", dd({ distractors: ["Alpha"] })],
    ["dd-distractor", dd({ distractors: [1] })],
    ["passage", mc({ passageId: "khong_co" })], ["explanation", mc({ explanation: "" })],
    ["html", mc({ questionText: "Chọn <script>alert(1)</script> đáp án" })], ["html", mc({ options: { A: "<img src=x onerror=1>", B: "J", C: "W", D: "Pa" } })],
    ["html-explanation", mc({ explanation: "Xem <a href='x'>đây</a> để biết thêm." })],
    ["dollar", mc({ questionText: "Cho hàm số $f(x) = x^2 tại x = 1" })],
  ];
  for (const [code, q] of cases) assert.ok(codes(q).includes(code), `phải báo "${code}" cho ${JSON.stringify(q).slice(0, 90)}`);
});

test("self-grade: đáp án chính và acceptedAnswers đều được app chấm đúng; câu không tự chấm được bị bắt", () => {
  assert.deepEqual(codes(sa({ correctAnswer: "1,5", acceptedAnswers: ["1.5", "một phẩy năm"] })), []);
  // giả lập bộ chấm lệch với dữ liệu → phải báo self-grade
  const broken = { ...ctx, gradeQuestion: () => ({ fraction: 0.5 }) };
  assert.ok(validateQuestion(mc(), broken).some((r) => r.code === "self-grade"));
  const throwing = { ...ctx, gradeQuestion: () => { throw new Error("boom"); } };
  assert.ok(validateQuestion(mc(), throwing).some((r) => r.code === "self-grade" && /boom/.test(r.msg)));
});

test("KHÔNG báo nhầm: ký hiệu khác nhau (V/m vs V·m, x² < 0 vs x² ≤ 0, \\forall vs \\exists), thẻ <u>, \\$ thoát", () => {
  assert.deepEqual(codes(mc({ options: { A: "V/m", B: "V·m", C: "C/V", D: "N·C" }, correctAnswer: "A" })), []);
  assert.deepEqual(codes(mc({ options: { A: "$\\forall x,\\ x^2 < 0$", B: "$\\exists x,\\ x^2 \\le 0$", C: "$\\exists x,\\ x^2 < 0$", D: "$\\forall x,\\ x^2 \\le 0$" }, correctAnswer: "C" })), []);
  assert.deepEqual(codes(mc({ questionText: "Chọn từ có phần gạch chân phát âm khác:", options: { A: "b<u>oo</u>k", B: "f<u>oo</u>d", C: "g<u>oo</u>d", D: "l<u>oo</u>k" }, correctAnswer: "B" })), []);
  assert.deepEqual(codes(dd({ slots: [{ prompt: "a", answer: "m/s²" }, { prompt: "b", answer: "N" }], distractors: ["m/s"] })), []);
  assert.deepEqual(codes(mc({ questionText: "Giá vé là \\$5 và $x$ là số vé." })), []);
  assert.equal(unescapedDollars("a $b$ \\$ c"), 2);
  assert.notEqual(exactKey("V/m"), exactKey("V·m"));
});

test("trùng id và gần trùng được phát hiện ở mức ngân hàng", () => {
  const a = mc({ id: "x1" }), b = mc({ id: "x1", questionText: "Khác hẳn nội dung hoàn toàn, nói về chủ đề khác." });
  assert.ok(validateBank([a, b], ctx).errors.some((e) => e.code === "id-dup"));
  const c = mc({ id: "d1" }), d = mc({ id: "d2" }); // y hệt nhau
  const res = validateBank([c, d], ctx);
  assert.ok(res.warnings.some((w) => w.code === "dup-exact"));
  const e = mc({ id: "n1", questionText: "Đơn vị của lực trong SI là gì nhỉ?" });
  assert.ok(findNearDuplicates([c, e], 0.5).length >= 1, "gần trùng ở ngưỡng thấp");
  assert.equal(findNearDuplicates([mc({ id: "k1" }), mc({ id: "k2", subject: "Math" })]).length, 0, "khác môn thì không so");
});

test("NGÂN HÀNG THẬT: 0 lỗi (đây là cổng CI — thêm câu hỏng sẽ làm đỏ)", () => {
  const res = validateBank(app.get("questionBank"), ctx);
  assert.deepEqual(res.errors.map((e) => `${e.id}:${e.code}`), []);
  assert.equal(app.get("questionBank").length >= 433, true);
});

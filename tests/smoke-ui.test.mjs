// Kiểm tra khói: dựng HTML của các trang P7 với DOM giả để bắt lỗi ReferenceError/TypeError trong template.
// KHÔNG thay thế việc thử trên trình duyệt thật (xem docs/KIEM-TRA-TAY.md).
import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";

const mods = ["p7.js", "today.js", "mistakes.js", "study.js", "backup.js", "builder.js", "tools.js", "data-elements.js", "cards.js"];
// Phần tử giả ghi lại innerHTML; mọi thuộc tính/hàm khác là no-op nên mã giao diện chạy hết template.
const noop = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.iterator ? function* () {} : k === "dataset" ? {} : k === "classList" ? { add() {}, remove() {}, toggle() {}, contains: () => false } : noop()), apply: () => noop(), set: () => true });
function fakeEl(reg, key) {
  if (reg[key]) return reg[key];
  const target = { innerHTML: "", textContent: "", hidden: false, value: "", dataset: {}, style: {} };
  return (reg[key] = new Proxy(target, { get: (t, k) => (k in t ? t[k] : noop()), set: (t, k, v) => { t[k] = v; return true; } }));
}
function env() {
  const e = loadP7(mods);
  const reg = {};
  const doc = new Proxy({}, { get: (_t, k) => (k === "getElementById" ? (id) => fakeEl(reg, id) : k === "querySelector" ? (sel) => (sel.startsWith("[data-p7") ? fakeEl(reg, sel) : null) : k === "body" ? { dataset: {}, appendChild() {}, classList: { toggle() {} } } : k === "addEventListener" ? () => {} : noop()) });
  const view = fakeEl(reg, "#view");
  e.ctx.document = doc;
  Object.defineProperty(e.App, "view", { value: view, configurable: true });
  const html = { get v() { return Object.values(reg).map((el) => el.innerHTML || "").join("\n"); } };
  return { ...e, html };
}
const seedAttempt = (e) => {
  const bank = e.get("questionBank").filter((q) => q.type === "multiple_choice").slice(0, 4);
  e.App.Store.add({ id: "att_1", type: "practice", title: "t", createdAt: Date.now() - 1000, answers: Object.fromEntries(bank.map((q) => [q.id, Object.keys(q.options).find((k) => k !== q.correctAnswer)])), questionIds: bank.map((q) => q.id), total: 4, correct: 0, score: 0, accuracy: 0 });
  return bank;
};

test("Sổ tay lỗi sai dựng được và có 4 thẻ câu hỏi", () => {
  const e = env(); seedAttempt(e);
  e.ctx.window.LabFeatures.mistakes();
  assert.equal((e.html.v.match(/class="p7-qcard/g) || []).length, 4);
  assert.ok(e.html.v.includes("Sổ tay lỗi sai") && e.html.v.includes('data-action="ask-ai"'));
});
test("Sổ tay trống hiện trạng thái trống + CTA", () => {
  const e = env();
  e.ctx.window.LabFeatures.mistakes();
  assert.ok(e.html.v.includes("Sổ tay của bạn đang trống") && e.html.v.includes("Làm một bài luyện tập"));
});
test("Thẻ ghi nhớ: trang chủ + nhập từ sổ tay + phiên ôn dựng được", () => {
  const e = env(); seedAttempt(e);
  e.ctx.window.LabFeatures.flashcards();
  assert.ok(e.html.v.includes("Thẻ ghi nhớ"));
  assert.equal(e.P.createCardFromQuestion(e.get("questionBank")[0].id), true);
  e.ctx.window.LabFeatures.flashcards();
  assert.ok(e.html.v.includes("Bắt đầu ôn 1 thẻ"));
});
test("Trình tạo đề: 3 bước + trang xem trước liên kết dựng được", () => {
  const e = env();
  const F = e.ctx.window.LabFeatures;
  F.builder(null, new URLSearchParams(""));
  assert.ok(e.html.v.includes("Bước 1"));
  const ids = [...e.App.bankById.keys()].slice(0, 3);
  const tok = e.P.Builder.encodeShare({ title: "Đề thử", minutes: 30, ids });
  F["exam-share"]([tok]);
  assert.ok(e.html.v.includes("Đề thử") && e.html.v.includes("Làm đề này"));
  F["exam-share"](["%%%"]);
  assert.ok(e.html.v.includes("Không mở được đề"));
});
test("XSS: tiêu đề đề chia sẻ chứa HTML bị thoát", () => {
  const e = env();
  const ids = [...e.App.bankById.keys()].slice(0, 2);
  const tok = e.P.Builder.encodeShare({ title: "<img src=x onerror=alert(1)>", minutes: 30, ids });
  e.ctx.window.LabFeatures["exam-share"]([tok]);
  assert.ok(!e.html.v.includes("<img src=x") && e.html.v.includes("&lt;img"));
});
test("Quest/tuần của game dựng HTML được", () => {
  const e = env();
  assert.ok(e.Game.questsHtml().includes("Nhiệm vụ hôm nay"));
  assert.ok(e.Game.weeklyHtml().includes("Tuần này so với tuần trước"));
});

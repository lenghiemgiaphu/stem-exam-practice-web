import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";

const env = () => loadP7(["p7.js", "builder.js"]);
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m); // so sánh qua JSON vì mảng từ vm khác realm

test("tạo đề 22 câu → 4 mã đề → chấm bằng đáp án chuẩn đều 10 điểm; không mất/lặp câu; đáp án đúng giữ nguyên nội dung", () => {
  const { App, P, get } = env();
  const B = P.Builder;
  const math = get("questionBank").filter((q) => q.subject === "Math");
  const res = B.pickBalanced(math, { multiple_choice: 12, true_false: 4, short_answer: 6 }, B.seeded(7));
  const ids = res.picked.length >= 22 ? res.picked : math.map((q) => q.id).slice(0, 22);
  const qs = ids.slice(0, 22).map((id) => App.bankById.get(id));
  assert.equal(new Set(ids).size, ids.length, "không lặp câu");
  for (const code of B.CODES) {
    const v = B.makeVersion(qs, code, { examId: "custom_t1", shuffleOn: true });
    assert.equal(v.questions.length, qs.length);
    same(v.questions.map((q) => q.id).sort(), qs.map((q) => q.id).sort());
    const total = v.questions.reduce((s, q) => s + App.gradeQuestion(q, B.perfectAnswer(q)).fraction, 0);
    assert.equal((total / v.questions.length) * 10, 10, `mã ${code}`);
    v.questions.forEach((q) => {
      const o = App.bankById.get(q.id);
      if (q.type === "multiple_choice") assert.equal(q.options[q.correctAnswer], o.options[o.correctAnswer]);
      if (q.type === "true_false") same(q.statements.map((s) => `${s.text}|${s.isTrue}`).sort(), o.statements.map((s) => `${s.text}|${s.isTrue}`).sort());
    });
  }
  const a = B.makeVersion(qs, "B", { examId: "custom_t1" }), b = B.makeVersion(qs, "B", { examId: "custom_t1" });
  same(a.questions.map((q) => q.id), b.questions.map((q) => q.id), "cùng hạt giống → cùng mã đề");
  const orig = B.makeVersion(qs, "A", { examId: "custom_t1" });
  same(orig.questions.map((q) => q.id), qs.map((q) => q.id), "mã A giữ nguyên thứ tự");
});

test("mọi câu trong ngân hàng: xáo rồi chấm bằng đáp án chuẩn vẫn đúng 100%", () => {
  const { App, P, get } = env();
  const rand = P.Builder.seeded(99);
  for (const q of get("questionBank")) {
    const v = P.Builder.variantOf(q, rand);
    assert.equal(App.gradeQuestion(v, P.Builder.perfectAnswer(v)).fraction, 1, q.id);
  }
});

test("pickBalanced: cân theo chuyên đề, báo thiếu, nhóm đoạn văn đi cùng nhau", () => {
  const { P, get } = env();
  const bank = get("questionBank");
  const eng = bank.filter((q) => q.subject === "English");
  const r = P.Builder.pickBalanced(eng, { multiple_choice: 500 }, P.Builder.seeded(1));
  assert.ok(r.shortage.multiple_choice > 0, "báo thiếu khi đòi quá số có");
  assert.equal(new Set(r.picked).size, r.picked.length);
  const phys = bank.filter((q) => q.subject === "Physics" && q.type === "multiple_choice");
  const r2 = P.Builder.pickBalanced(phys, { multiple_choice: 8 }, P.Builder.seeded(3));
  const topics = new Set(r2.picked.map((id) => phys.find((q) => q.id === id).topic));
  assert.ok(topics.size >= Math.min(3, new Set(phys.map((q) => q.topic)).size), "trải đều chuyên đề");
  // nhóm đoạn văn: nếu chọn một câu thuộc đoạn văn thì chọn đủ nhóm cùng dạng
  const picked = P.Builder.pickBalanced(eng, { multiple_choice: 12 }, P.Builder.seeded(5)).picked.map((id) => eng.find((q) => q.id === id));
  picked.filter((q) => q.passageId).forEach((q) => {
    const group = eng.filter((x) => x.passageId === q.passageId && x.type === q.type);
    assert.ok(group.every((x) => picked.includes(x)));
  });
});

test("liên kết chia sẻ: mã hóa/giải mã, bỏ ID lạ, từ chối dữ liệu xấu", () => {
  const { App, P } = loadP7(["p7.js", "builder.js"], {});
  const B = P.Builder;
  const ok = (id) => App.bankById.has(id);
  const ids = [...App.bankById.keys()].slice(0, 5);
  const tok = B.encodeShare({ title: "Đề Toán – kiểm tra 15’", minutes: 45, ids: [...ids, "id_la_khong_co", "__proto__"] });
  const r = B.decodeShare(tok, ok);
  assert.ok(r.ok);
  same(r.ids, ids);
  assert.equal(r.dropped, 2);
  assert.equal(r.title, "Đề Toán – kiểm tra 15’");
  assert.equal(B.decodeShare("***", ok).ok, false);
  assert.equal(B.decodeShare("a".repeat(7000), ok).ok, false);
  assert.equal(B.decodeShare("e30", ok).ok, false, "{} không có q");
  const notJson = Buffer.from("không phải json").toString("base64url");
  assert.equal(B.decodeShare(notJson, ok).ok, false);
  const allBad = B.encodeShare({ title: "x", minutes: 10, ids: ["zzz", "yyy"] });
  assert.equal(B.decodeShare(allBad, ok).ok, false);
  const clamp = Buffer.from(JSON.stringify({ t: "x".repeat(500) + "\u0007", m: 99999, q: ids })).toString("base64url");
  const c = B.decodeShare(clamp, ok);
  assert.ok(c.ok && c.minutes === 300 && c.title.length <= 80);
});

test("CustomExams: lưu, đọc, dữ liệu lạ bị loại, đăng ký vào examById", () => {
  const { App, P, storage } = env();
  const ids = [...App.bankById.keys()].slice(0, 3);
  const e = P.CustomExams.upsert({ examId: "custom_abc", title: "  Đề  ", subject: "Nope", minutes: 9999, questions: [...ids, ids[0], "__proto__"], versions: { count: 9, shuffle: true } });
  assert.equal(e.minutes, 300); assert.equal(e.subject, "Math"); same(e.questions, ids); assert.equal(e.versions.count, 4);
  assert.equal(P.CustomExams.upsert({ examId: "bad id", questions: ids }), null);
  assert.ok(App.examById.has("custom_abc"), "đăng ký vào examById");
  storage.setItem(P.KEYS.customExams(), JSON.stringify({ v: 1, items: [{ examId: "custom_x", questions: [] }, "rác", e] }));
  assert.equal(P.CustomExams.list().length, 1);
  P.CustomExams.remove("custom_abc");
  assert.equal(App.examById.has("custom_abc"), false);
});

test("reorderIds: đổi chỗ thuần — lên, xuống, biên, id lạ, không đổi mảng gốc", async () => {
  const { loadP7 } = await import("./helpers/load-p7.mjs");
  const { P } = loadP7(["p7.js", "builder.js"]);
  const src = ["a", "b", "c", "d"];
  assert.deepEqual(P.reorderIds(src, "a", 2), ["b", "c", "a", "d"]);
  assert.deepEqual(P.reorderIds(src, "d", 0), ["d", "a", "b", "c"]);
  assert.deepEqual(P.reorderIds(src, "b", 1), src, "cùng vị trí → không đổi");
  assert.deepEqual(P.reorderIds(src, "zz", 1), src, "id lạ");
  assert.deepEqual(P.reorderIds(src, "a", 9), src, "chỉ số ngoài biên");
  assert.deepEqual(P.reorderIds(src, "a", -1), src);
  assert.deepEqual(P.reorderIds(src, "a", 1.5), src);
  assert.deepEqual(src, ["a", "b", "c", "d"], "không sửa mảng gốc");
  assert.equal(P.reorderIds(src, "a", 2).length, 4, "không mất/nhân đôi phần tử");
});

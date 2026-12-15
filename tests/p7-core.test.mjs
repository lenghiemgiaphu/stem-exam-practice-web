import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";

const mkAttempt = (App, get, { wrongIds = [], rightIds = [], at }) => {
  const bank = get("questionBank");
  const ids = [...wrongIds, ...rightIds];
  const answers = {};
  ids.forEach((id) => {
    const q = bank.find((x) => x.id === id);
    if (q.type === "multiple_choice") answers[id] = wrongIds.includes(id) ? Object.keys(q.options).find((k) => k !== q.correctAnswer) : q.correctAnswer;
    else if (q.type === "short_answer") answers[id] = wrongIds.includes(id) ? "zzz" : q.correctAnswer;
  });
  return { id: `att_${at}`, type: "practice", title: "t", createdAt: at, answers, questionIds: ids, total: ids.length, correct: rightIds.length, score: 0, accuracy: 0 };
};

test("Sổ tay lỗi sai: 3 câu sai → đúng 3 mục; đúng 2 lần liên tiếp → đã thuộc; đồng bộ lặp không cộng dồn", () => {
  const { App, P, get, storage } = loadP7(["p7.js"]);
  const mc = get("questionBank").filter((q) => q.type === "multiple_choice").slice(0, 5).map((q) => q.id);
  const bad = mc.slice(0, 3);
  App.Store.add(mkAttempt(App, get, { wrongIds: bad, rightIds: mc.slice(3), at: 1000 }));
  let e = P.Mistakes.entries();
  assert.deepEqual(e.map((x) => x.id).sort(), [...bad].sort());
  assert.ok(e.every((x) => x.wrongCount === 1 && !x.mastered));
  P.Mistakes.sync(); P.Mistakes.sync();
  assert.ok(P.Mistakes.entries().every((x) => x.wrongCount === 1), "đồng bộ lặp không cộng dồn");

  App.Store.add(mkAttempt(App, get, { rightIds: bad, at: 2000 }));
  assert.ok(P.Mistakes.entries().every((x) => !x.mastered && x.streak === 1));
  App.Store.add(mkAttempt(App, get, { rightIds: bad, at: 3000 }));
  e = P.Mistakes.entries();
  assert.ok(e.every((x) => x.mastered), "đúng 2 lần liên tiếp → đã thuộc");

  // sai lại → mở lại
  App.Store.add(mkAttempt(App, get, { wrongIds: [bad[0]], at: 4000 }));
  const again = P.Mistakes.entries().find((x) => x.id === bad[0]);
  assert.equal(again.mastered, false);
  assert.equal(again.wrongCount, 2);
  // game ghi nhận 'mastered'
  assert.ok(JSON.parse(storage.getItem("labluyen_game_guest")).stats.mastered >= 3);
});

test("Marks: ghi chú tối đa 500 ký tự, chặn khóa nguy hiểm, mirror sang sổ tay", () => {
  const { P } = loadP7(["p7.js"]);
  P.Marks.set("q1", { note: "x".repeat(900), star: true });
  assert.equal(P.Marks.get("q1").note.length, 500);
  assert.equal(P.Marks.set("__proto__", { star: true }), false);
  assert.equal(Object.keys(P.Marks.load().items).length, 1);
});

test("Hồ sơ: sanitize dữ liệu lạ", () => {
  const { P } = loadP7(["p7.js"]);
  P.write(P.KEYS.profile(), { grade: 99, focusSubjects: ["Math", "Hack"], examDate: "không-phải-ngày", dailyGoal: 7 });
  const p = P.Profile.get();
  assert.equal(p.grade, null); assert.deepEqual(p.focusSubjects, ["Math"]); assert.equal(p.examDate, null); assert.equal(p.dailyGoal, 20);
  P.Profile.save({ grade: 12, dailyGoal: 30, examDate: "2025-06-26" });
  assert.deepEqual([P.Profile.get().grade, P.Profile.get().dailyGoal, P.Profile.get().examDate], [12, 30, "2025-06-26"]);
});

test("Ngày: daysBetween/shiftDay", () => {
  const { P } = loadP7(["p7.js"]);
  assert.equal(P.daysBetween("2025-02-28", "2025-03-01"), 1);
  assert.equal(P.shiftDay("2024-03-01", -1), "2024-02-29");
});

test("Sổ tay v2: lưu lastAnswer (đáp án sai gần nhất, cắt ngắn) khi đồng bộ", () => {
  const { App, P, get } = loadP7(["p7.js"]);
  const mc = get("questionBank").filter((q) => q.type === "multiple_choice").slice(0, 2).map((q) => q.id);
  App.Store.add(mkAttempt(App, get, { wrongIds: [mc[0]], rightIds: [mc[1]], at: 1000 }));
  const st = P.Mistakes.sync();
  assert.equal(st.v, 2);
  const q0 = get("questionBank").find((q) => q.id === mc[0]);
  assert.ok(st.items[mc[0]].lastAnswer && st.items[mc[0]].lastAnswer !== q0.correctAnswer, "lưu đáp án sai");
  assert.equal(P.Mistakes.aiAnswerFor(mc[0]), st.items[mc[0]].lastAnswer);
  assert.equal(P.Mistakes.aiAnswerFor("khong-ton-tai"), undefined);
  // sai lần nữa bằng đáp án khác → cập nhật
  const other = Object.keys(q0.options).filter((k) => k !== q0.correctAnswer && k !== st.items[mc[0]].lastAnswer)[0];
  App.Store.add({ id: "att_2", type: "practice", title: "t", createdAt: 2000, answers: { [mc[0]]: other }, questionIds: [mc[0]], total: 1, correct: 0, score: 0, accuracy: 0 });
  assert.equal(P.Mistakes.sync().items[mc[0]].lastAnswer, other);
});

test("Sổ tay v1 → v2: di trú thêm lastAnswer, lấp từ lịch sử, ghi lại v2 và idempotent", () => {
  const { App, P, get, storage } = loadP7(["p7.js"]);
  const q = get("questionBank").find((x) => x.type === "multiple_choice");
  const wrong = Object.keys(q.options).find((k) => k !== q.correctAnswer);
  App.Store.add({ id: "att_1", type: "practice", title: "t", createdAt: 500, answers: { [q.id]: wrong }, questionIds: [q.id], total: 1, correct: 0, score: 0, accuracy: 0 });
  // dữ liệu v1 do bản P7 ghi: không có trường lastAnswer và v:1; syncedAt đã qua lần làm bài này
  storage.setItem("labluyen_mistakes_guest", JSON.stringify({ v: 1, syncedAt: 500, items: { [q.id]: { mastered: false, streak: 0, note: "n", lastWrongAt: 500, wrongCount: 1 } } }));
  const st = P.Mistakes.load();
  assert.equal(st.v, 2);
  assert.equal(st.items[q.id].lastAnswer, wrong, "lấp từ lịch sử");
  assert.equal(st.items[q.id].note, "n", "giữ nguyên trường cũ");
  assert.equal(JSON.parse(storage.getItem("labluyen_mistakes_guest")).v, 2, "đã ghi lại v2");
  assert.deepEqual(P.Mistakes.load(), st, "idempotent");
});

test("Sổ tay v1 → v2: không có lịch sử thì lastAnswer = null (không bịa); câu hỏi không còn trong ngân hàng bị bỏ qua", () => {
  const { P, get, storage } = loadP7(["p7.js"]);
  const q = get("questionBank")[0];
  storage.setItem("labluyen_mistakes_guest", JSON.stringify({ v: 1, syncedAt: 1, items: { [q.id]: { wrongCount: 2, lastWrongAt: 9 }, "id-la": { wrongCount: 1 } } }));
  const st = P.Mistakes.load();
  assert.equal(st.items[q.id].lastAnswer, null);
  assert.equal(st.items["id-la"].lastAnswer, null);
  assert.equal(P.Mistakes.aiAnswerFor(q.id), undefined);
});

test("cleanAnswer: cắt ngắn, chặn khóa nguy hiểm và kiểu lạ", () => {
  const { P } = loadP7(["p7.js"]);
  assert.equal(P.cleanAnswer("x".repeat(500)).length, 120);
  assert.equal(P.cleanAnswer("   "), null);
  assert.equal(P.cleanAnswer(undefined), null);
  assert.equal(P.cleanAnswer(() => 1), null);
  const o = P.cleanAnswer(JSON.parse('{"0":true,"1":false,"__proto__":true,"constructor":"x","2":{"a":1},"3":"' + "y".repeat(80) + '"}'));
  assert.deepEqual(Object.keys(o).sort(), ["0", "1", "3"]);
  assert.equal(o["3"].length, 24);
  assert.ok(!Object.prototype.hasOwnProperty.call(o, "__proto__") && !Object.prototype.hasOwnProperty.call(o, "constructor"));
});

test("aiHint: dùng một lần, đúng câu hỏi, hết hạn", () => {
  const { P } = loadP7(["p7.js"]);
  P.aiHint.set("q1", "B");
  assert.equal(P.aiHint.take("q2"), undefined);
  P.aiHint.set("q1", "B");
  assert.equal(P.aiHint.take("q1"), "B");
  assert.equal(P.aiHint.take("q1"), undefined, "chỉ dùng một lần");
});

test("wipeLocalData: chỉ xóa khóa labluyen_* (local + session), không đụng khóa của site khác", () => {
  const { P, storage, get } = loadP7(["p7.js"]);
  const ls = get("localStorage"), ss = get("sessionStorage");
  ["labluyen_history_guest", "labluyen_theme", "labluyen_live_name", "labluyen_anon_id"].forEach((k) => ls.setItem(k, "x"));
  ["firebase:authUser:abc", "other_app_key", "labluyen", "LABLUYEN_upper", "xlabluyen_y"].forEach((k) => ls.setItem(k, "keep"));
  ss.setItem("labluyen_session", "s"); ss.setItem("some_other", "keep");
  const before = P.localKeys();
  assert.ok(before.some((r) => r.key === "labluyen_history_guest" && r.area === "local"));
  assert.ok(before.some((r) => r.key === "labluyen_session" && r.area === "session"));
  assert.ok(before.every((r) => r.key.startsWith("labluyen_")), "danh sách chỉ gồm khóa của ứng dụng");
  const removed = P.wipeLocalData();
  assert.ok(removed.includes("labluyen_history_guest") && removed.includes("labluyen_session"));
  for (const k of ["firebase:authUser:abc", "other_app_key", "labluyen", "LABLUYEN_upper", "xlabluyen_y"]) assert.equal(ls.getItem(k), "keep", `${k} phải còn`);
  assert.equal(ss.getItem("some_other"), "keep");
  assert.equal(P.localKeys().length, 0);
  assert.equal(P.wipeLocalData().length, 0, "gọi lần hai không còn gì để xóa");
  void storage;
});

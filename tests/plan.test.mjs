import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";

// now mặc định của loadP7: 2025-03-03T09:00:00 (giờ địa phương)
const env = () => loadP7(["p7.js", "plan.js", "cards.js"]);
const TODAY = "2025-03-03";

function baseInput(P, over = {}) {
  const topics = P.allTopics();
  const stats = {};
  // Hai chuyên đề yếu, một chuyên đề vững (dữ liệu cố định theo thứ tự ổn định của allTopics)
  stats[topics[0].key] = { n: 10, accuracy: 40 };
  stats[topics[1].key] = { n: 6, accuracy: 55 };
  stats[topics[2].key] = { n: 12, accuracy: 95 };
  return {
    today: TODAY, now: 1741000000000, horizon: 14, minutesPerDay: 45,
    profile: { grade: null, focusSubjects: [], examDate: null, dailyGoal: 20 },
    topics, stats, dueReview: 12, dueKind: "mistakes", cardsDue: 6,
    exams: [{ examId: "e1", title: "Đề Toán 1", subject: "Math", questions: 22 }],
    ...over,
  };
}
const topicSet = (topics) => new Set(topics.map((t) => `${t.subject}|${t.grade}|${t.topic}`));

test("buildPlan: hàm thuần — cùng đầu vào cho cùng đầu ra", () => {
  const { P } = env(); const L = global; const { LabPlan } = (() => { const e = env(); return { LabPlan: e.ctx.window.LabPlan }; })();
  const inp = baseInput(P);
  const a = LabPlan.buildPlan(inp), b = LabPlan.buildPlan(JSON.parse(JSON.stringify(inp)));
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test("buildPlan: không bao giờ tạo nhiệm vụ cho chuyên đề không tồn tại; số câu không vượt số câu của chuyên đề", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  for (const horizon of [7, 14, 30, 60]) {
    const inp = baseInput(P, { horizon });
    const set = topicSet(inp.topics);
    const byKey = new Map(inp.topics.map((t) => [`${t.subject}|${t.grade}|${t.topic}`, t]));
    const plan = LabPlan.buildPlan(inp);
    assert.equal(plan.days.length, horizon);
    let practice = 0;
    for (const d of plan.days) for (const t of d.tasks) {
      assert.ok(["practice", "review", "exam", "flashcards", "mistakes"].includes(t.kind));
      if (t.kind === "practice") {
        practice += 1;
        const k = `${t.subject}|${t.grade}|${t.topic}`;
        assert.ok(set.has(k), `chuyên đề lạ: ${k}`);
        assert.ok(t.count <= Math.max(3, byKey.get(k).count));
      }
      assert.match(t.id, /^d\d+t\d+$/);
      assert.equal(t.done, false);
    }
    assert.ok(practice > 0);
  }
});

test("buildPlan: chuyên đề yếu được ưu tiên trước; xen kẽ môn; ngân sách phút/ngày được tôn trọng (trừ ngày đề thi)", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  const inp = baseInput(P, { profile: { grade: null, focusSubjects: ["Physics", "Math"], examDate: null, dailyGoal: 20 }, minutesPerDay: 45 });
  const weakKey = Object.keys(inp.stats).find((k) => inp.stats[k].accuracy < 60 && k.startsWith("Physics"));
  const plan = LabPlan.buildPlan(inp);
  const firstPractice = plan.days[0].tasks.find((t) => t.kind === "practice");
  const subjects = new Set(plan.days.flatMap((d) => d.tasks.filter((t) => t.kind === "practice").map((t) => t.subject)));
  assert.deepEqual([...subjects].sort(), ["Math", "Physics"]);
  if (weakKey) assert.ok(plan.days.slice(0, 4).some((d) => d.tasks.some((t) => `${t.subject}|${t.grade}|${t.topic}` === weakKey)), "chuyên đề yếu xuất hiện sớm");
  assert.ok(firstPractice);
  for (const d of plan.days) {
    const mins = d.tasks.reduce((n, t) => n + t.minutes, 0);
    if (!d.tasks.some((t) => t.kind === "exam")) assert.ok(mins <= 45 + 10, `ngày ${d.date}: ${mins} phút`);
  }
});

test("buildPlan: mỗi ~6 ngày có 1 đề thi thử; ngày cuối nhẹ (không có nhiệm vụ nặng)", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  const plan = LabPlan.buildPlan(baseInput(P, { horizon: 14 }));
  const examDays = plan.days.map((d, i) => (d.tasks.some((t) => t.kind === "exam") ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(Array.from(examDays), [5, 11]);
  const last = plan.days[plan.days.length - 1];
  assert.ok(last.tasks.reduce((n, t) => n + t.minutes, 0) <= 40);
  assert.ok(!last.tasks.some((t) => t.kind === "exam"));
});

test("buildPlan: đến ngày thi / kỳ thi nằm trong khoảng → dừng trước ngày thi; giới hạn ≤ 60 ngày", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  const exam10 = LabPlan.buildPlan(baseInput(P, { horizon: "exam", profile: { grade: null, focusSubjects: [], examDate: "2025-03-13", dailyGoal: 20 } }));
  assert.equal(exam10.days.length, 10); assert.equal(exam10.mode, "exam");
  const trunc = LabPlan.buildPlan(baseInput(P, { horizon: 30, profile: { grade: null, focusSubjects: [], examDate: "2025-03-10", dailyGoal: 20 } }));
  assert.equal(trunc.days.length, 7);
  const far = LabPlan.buildPlan(baseInput(P, { horizon: "exam", profile: { grade: null, focusSubjects: [], examDate: "2026-03-03", dailyGoal: 20 } }));
  assert.equal(far.days.length, 60);
  const noDate = LabPlan.buildPlan(baseInput(P, { horizon: "exam" }));
  assert.equal(noDate.days.length, 14, "không có ngày thi → 14 ngày");
  assert.ok(exam10.tips.some((t) => /Còn 10 ngày/.test(t)));
});

test("buildPlan: không có dữ liệu / không có câu hỏi vẫn không vỡ", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  const empty = LabPlan.buildPlan(baseInput(P, { topics: [], stats: {}, dueReview: 0, cardsDue: 0 }));
  assert.equal(empty.days.length, 14);
  assert.ok(empty.days.every((d) => d.tasks.every((t) => t.kind !== "practice")));
  const noHistory = LabPlan.buildPlan(baseInput(P, { stats: {}, dueReview: 0, cardsDue: 0 }));
  assert.ok(noHistory.days[0].tasks.some((t) => t.kind === "practice" && /chưa luyện/.test(t.why)));
});

test("mergeAiPlan: nhiệm vụ AI được kiểm tra lại — chuyên đề lạ bị bỏ, ngày thiếu dùng kế hoạch luật, AI hỏng → luật", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  const inp = baseInput(P);
  const rules = LabPlan.buildPlan(inp);
  const t0 = inp.topics[0];
  const ai = {
    source: "ai", tips: ["Lời khuyên A", "<img src=x onerror=1>B"],
    days: [
      { day: 0, tasks: [
        { kind: "practice", subject: t0.subject, topic: t0.topic, count: 500, minutes: 30, why: "AI nói vậy" },
        { kind: "practice", subject: t0.subject, topic: "Chuyên đề bịa", count: 5, minutes: 10, why: "?" },
        { kind: "download", subject: t0.subject, count: 5, minutes: 10 },
      ] },
      { day: 99, tasks: [{ kind: "mistakes", subject: "", count: 3, minutes: 10 }] },
    ],
  };
  const merged = LabPlan.mergeAiPlan(rules, ai, inp.topics, inp.profile);
  assert.equal(merged.source, "ai");
  assert.equal(merged.days.length, rules.days.length);
  assert.equal(merged.days[0].tasks.length, 1);
  const task = merged.days[0].tasks[0];
  assert.equal(task.topic, t0.topic); assert.ok([10, 11, 12].includes(task.grade));
  assert.ok(task.count <= Math.max(3, t0.count) && task.count <= 60);
  assert.equal(JSON.stringify(merged.days[1]), JSON.stringify(rules.days[1]), "ngày không có trong AI giữ kế hoạch luật");
  assert.ok(merged.tips.every((x) => !/[<>]/.test(x)));
  // AI hỏng
  assert.equal(LabPlan.mergeAiPlan(rules, { source: "rules" }, inp.topics, inp.profile), rules);
  assert.equal(LabPlan.mergeAiPlan(rules, { source: "ai", days: [{ day: 0, tasks: [{ kind: "practice", subject: "Math", topic: "Lạ", count: 5, minutes: 10 }] }] }, inp.topics, inp.profile), rules);
});

test("cleanPlan: dữ liệu hỏng/độc bị loại; kế hoạch hợp lệ đi qua; liên kết nhiệm vụ không bao giờ hỏng", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  assert.equal(LabPlan.cleanPlan(null), null);
  assert.equal(LabPlan.cleanPlan({ days: "x" }), null);
  assert.equal(LabPlan.cleanPlan({ startDate: "xx", days: [{ date: "2025-03-03", tasks: [] }] }), null);
  const raw = { startDate: TODAY, mode: "evil", minutes: 9999, days: [{ date: TODAY, tasks: [
    { id: "a<b>", kind: "practice", subject: "Math", grade: 11, topic: "Hàm số", count: 5, minutes: 10, why: "ok" },
    { id: "b", kind: "practice", subject: "Math", grade: 99, topic: "x", count: 5, minutes: 10 },
    { id: "c", kind: "__proto__", subject: "Math" },
  ] }] };
  const c = LabPlan.cleanPlan(raw);
  assert.equal(c.days[0].tasks.length, 1); assert.equal(c.minutes, 240); assert.equal(c.mode, "14");
  assert.equal(c.days[0].tasks[0].id, "ab");
  const idx = new Map();
  assert.equal(LabPlan.taskHref({ kind: "practice", subject: "Math", grade: 11, topic: "Không tồn tại" }, idx), "#/bank/Math");
  const t = P.allTopics()[0];
  assert.equal(LabPlan.taskHref({ kind: "practice", ...t }), P.practiceHref(t.subject, t.grade, t.topic));
  assert.equal(LabPlan.taskHref({ kind: "review" }), "#/review");
  assert.equal(LabPlan.taskHref({ kind: "exam" }), "#/exams");
});

test("buildSummary: không có thông tin cá nhân, chỉ tên chuyên đề trong ngân hàng + số liệu tổng hợp", () => {
  const e = env(); const { P } = e; const { LabPlan } = e.ctx.window;
  const inp = baseInput(P, { profile: { grade: 11, focusSubjects: ["Physics"], examDate: "2025-04-01", dailyGoal: 20 } });
  const plan = LabPlan.buildPlan(inp);
  const s = LabPlan.buildSummary(inp, plan);
  assert.deepEqual(Object.keys(s).sort(), ["dueReview", "examInDays", "horizonDays", "minutesPerDay", "subjects"]);
  assert.equal(s.examInDays, 29);
  const names = new Set(inp.topics.map((t) => t.topic));
  for (const sub of s.subjects) {
    assert.deepEqual(Object.keys(sub).sort(), ["accuracy", "key", "strongTopics", "weakTopics"]);
    [...sub.weakTopics, ...sub.strongTopics].forEach((n) => assert.ok(names.has(n)));
  }
});

test("detectDone: phát hiện hoàn thành từ lịch sử (luyện chuyên đề, sổ tay, đề thi); thẻ chỉ tính cho hôm nay", () => {
  const e = env(); const { P, App, get } = e; const { LabPlan } = e.ctx.window;
  const bank = get("questionBank");
  const topic = P.allTopics().find((t) => t.count >= 5);
  const qs = bank.filter((q) => q.subject === topic.subject && q.grade === topic.grade && q.topic === topic.topic).slice(0, 5);
  const at = new Date(2025, 2, 3, 8, 0, 0).getTime();
  const answers = {}; qs.forEach((q) => (answers[q.id] = "A"));
  App.Store.add({ id: "att_1", type: "practice", title: "t", createdAt: at, answers, questionIds: qs.map((q) => q.id), total: 5, correct: 0, score: 0, accuracy: 0 });
  App.Store.add({ id: "att_2", type: "practice", practice: { mistakes: true }, title: "t", createdAt: at + 1, answers: { x: "A" }, questionIds: ["x"], total: 1, correct: 0, score: 0, accuracy: 0 });
  App.Store.add({ id: "att_3", type: "exam", title: "t", createdAt: at + 2, answers: { y: "A" }, questionIds: ["y"], total: 1, correct: 0, score: 0, accuracy: 0 });
  const attempts = App.Store.list();
  const pr = { kind: "practice", subject: topic.subject, grade: topic.grade, topic: topic.topic, count: 5 };
  assert.equal(LabPlan.detectDone(pr, TODAY, TODAY, attempts), true);
  assert.equal(LabPlan.detectDone({ ...pr, count: 50 }, TODAY, TODAY, attempts), false, "50 câu mà chỉ làm 5 → chưa xong");
  assert.equal(LabPlan.detectDone({ kind: "mistakes", count: 5 }, TODAY, TODAY, attempts), true);
  assert.equal(LabPlan.detectDone({ kind: "review", count: 5 }, TODAY, TODAY, attempts), false);
  assert.equal(LabPlan.detectDone({ kind: "exam", count: 5 }, TODAY, TODAY, attempts), true);
  assert.equal(LabPlan.detectDone({ kind: "flashcards", count: 5 }, "2025-03-02", TODAY, []), false);
});

test("lưu/đọc kế hoạch qua localStorage: có v, bộ nhớ đầy không làm hỏng", () => {
  const e = env(); const { P, storage } = e; const { LabPlan } = e.ctx.window;
  const plan = LabPlan.buildPlan(baseInput(P));
  assert.equal(LabPlan.save(plan), true);
  assert.equal(JSON.parse(storage.getItem("labluyen_plan_guest")).v, 1);
  assert.equal(LabPlan.load().days.length, 14);
  storage.setItem = () => { throw new Error("QuotaExceeded"); };
  assert.equal(LabPlan.save(plan), false);
});

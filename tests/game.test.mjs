import test from "node:test";
import assert from "node:assert/strict";
import { loadGame } from "./helpers/load-game.mjs";

const KEY = "labluyen_game_guest";
const attempt = (over = {}) => ({
  id: `att_${Math.random().toString(36).slice(2, 8)}`, type: "practice", title: "t", createdAt: Date.now(),
  answers: { a: "A", b: "A", c: "A", d: "A", e: "A" }, total: 5, correct: 5, accuracy: 100, questionIds: [], practice: {}, ...over,
});
const state = (storage) => JSON.parse(storage.getItem(KEY));

test("trạng thái game CŨ (không có trường P7) vẫn nạp và nhận thưởng được", () => {
  const { Game, storage } = loadGame("2025-01-10T09:00:00");
  storage.setItem(KEY, JSON.stringify({ xp: 100, streak: { current: 2, best: 4, lastDay: "2025-01-09" }, days: ["2025-01-09"], badges: { "first-step": 1 },
    stats: { attempts: 3, exams: 0, questions: 20, correct: 10, perfect: 0, ai: 0, liveGames: 0, liveWins: 0, livePodium: 0, bestLiveStreak: 0, subjects: [], night: 0, early: 0 }, log: [], liveAwarded: [] }));
  const snap = Game.snapshot();
  assert.equal(snap.xp, 100);
  assert.equal(snap.freezes, 0);
  assert.equal(snap.quests.length, 3);
  const r = Game.award(attempt());
  assert.ok(r.xp > 0);
  const s = state(storage);
  assert.equal(s.streak.current, 3);
  assert.equal(s.stats.attempts, 4);
  assert.equal(s.weekly.questions, 5);
});

test("băng giữ chuỗi: lỡ đúng 1 ngày + có băng → giữ chuỗi, tiêu 1 băng, không +1", () => {
  const { Game, storage } = loadGame("2025-01-12T09:00:00");
  storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 5, best: 5, lastDay: "2025-01-10" }, freezes: 1 }));
  assert.equal(Game.snapshot().streak, 5, "chuỗi vẫn được bảo vệ trước khi học");
  Game.award(attempt());
  const s = state(storage);
  assert.equal(s.streak.current, 5);
  assert.equal(s.streak.lastDay, "2025-01-12");
  assert.equal(s.freezes, 0);
});

test("lỡ 1 ngày KHÔNG có băng → mất chuỗi (về 1)", () => {
  const { Game, storage } = loadGame("2025-01-12T09:00:00");
  storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 5, best: 5, lastDay: "2025-01-10" }, freezes: 0 }));
  assert.equal(Game.snapshot().streak, 0);
  Game.award(attempt());
  assert.equal(state(storage).streak.current, 1);
});

test("lỡ 2 ngày (có băng) → vẫn mất chuỗi, băng không bị tiêu", () => {
  const { Game, storage } = loadGame("2025-01-13T09:00:00");
  storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 5, best: 5, lastDay: "2025-01-10" }, freezes: 2 }));
  assert.equal(Game.snapshot().streak, 0);
  Game.award(attempt());
  const s = state(storage);
  assert.equal(s.streak.current, 1);
  assert.equal(s.freezes, 2);
});

test("ranh giới ngày: cuối tháng, năm nhuận/không nhuận, DST", () => {
  const cases = [
    ["2025-01-31", "2025-02-01T08:00:00", 4],       // liên tiếp qua tháng → +1
    ["2025-02-28", "2025-03-02T08:00:00", "freeze"], // 2025 không nhuận: 28/2 → 2/3 là cách 2 ngày
    ["2024-02-28", "2024-03-01T08:00:00", "freeze"], // 2024 nhuận: 28/2 → 1/3 cách 2 ngày (có 29/2)
    ["2024-12-31", "2025-01-01T00:30:00", 4],        // qua năm, sát nửa đêm
  ];
  for (const [last, now, expect] of cases) {
    const { Game, storage } = loadGame(now);
    storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 3, best: 3, lastDay: last }, freezes: 1 }));
    Game.award(attempt());
    const s = state(storage);
    if (expect === "freeze") { assert.equal(s.streak.current, 3, `${last}→${now}`); assert.equal(s.freezes, 0); }
    else assert.equal(s.streak.current, expect, `${last}→${now}`);
  }
});

test("ranh giới ngày với DST (múi giờ có chuyển giờ)", () => {
  const old = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    // 2025-03-09 mất 1 giờ (DST bắt đầu): 08→09 là liên tiếp, 08→10 là cách 2 ngày
    let { Game, storage } = loadGame("2025-03-09T12:00:00");
    storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 3, best: 3, lastDay: "2025-03-08" }, freezes: 1 }));
    Game.award(attempt());
    assert.equal(state(storage).streak.current, 4);
    ({ Game, storage } = loadGame("2025-03-10T12:00:00"));
    storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 3, best: 3, lastDay: "2025-03-08" }, freezes: 1 }));
    Game.award(attempt());
    assert.equal(state(storage).streak.current, 3);
    assert.equal(state(storage).freezes, 0);
  } finally {
    if (old === undefined) delete process.env.TZ; else process.env.TZ = old;
  }
});

test("nhận băng khi chuỗi đạt 7 và tối đa giữ 2", () => {
  let { Game, storage } = loadGame("2025-01-10T09:00:00");
  storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 6, best: 6, lastDay: "2025-01-09" }, freezes: 0 }));
  Game.award(attempt());
  assert.equal(state(storage).streak.current, 7);
  assert.equal(state(storage).freezes, 1);
  ({ Game, storage } = loadGame("2025-01-10T09:00:00"));
  storage.setItem(KEY, JSON.stringify({ xp: 0, streak: { current: 13, best: 13, lastDay: "2025-01-09" }, freezes: 2 }));
  Game.award(attempt());
  assert.equal(state(storage).freezes, 2, "không vượt quá 2");
});

test("nhiệm vụ: sinh xác định theo ngày + uid, nhận thưởng một lần, không double-award", () => {
  const a = loadGame("2025-02-03T09:00:00");
  const b = loadGame("2025-02-03T21:00:00");
  const ids = (g) => g.Game.snapshot().quests.map((q) => q.id).join(",");
  assert.equal(ids(a), ids(b), "cùng ngày → cùng nhiệm vụ");
  const c = loadGame("2025-02-04T09:00:00");
  // có thể trùng tình cờ; chỉ yêu cầu luôn đủ 3 nhiệm vụ khác loại
  const q = c.Game.snapshot().quests;
  assert.equal(new Set(q.map((x) => x.id)).size, 3);

  const { Game, storage } = a;
  const at = attempt({ id: "att_fixed" });
  Game.award(at);
  const progressAfterOnce = JSON.stringify(Game.snapshot().quests.map((x) => x.progress));
  Game.award(at); // cùng một lần làm bài gọi lại → tiến độ nhiệm vụ không tăng thêm
  assert.equal(JSON.stringify(Game.snapshot().quests.map((x) => x.progress)), progressAfterOnce);

  // Làm cho nhiệm vụ đầu hoàn thành rồi nhận hai lần
  const s = state(storage);
  s.quests.items[0].progress = s.quests.items[0].target;
  storage.setItem(KEY, JSON.stringify(s));
  const xp0 = state(storage).xp;
  const r1 = Game.claimQuest(s.quests.items[0].id);
  assert.ok(r1 && r1.xp === s.quests.items[0].xp);
  assert.equal(Game.claimQuest(s.quests.items[0].id), null, "không nhận hai lần");
  assert.equal(state(storage).xp, xp0 + s.quests.items[0].xp);

  // Nhận đủ 3 → thưởng thêm 30 đúng một lần
  const s2 = state(storage);
  s2.quests.items.forEach((x) => { x.progress = x.target; });
  storage.setItem(KEY, JSON.stringify(s2));
  const before = state(storage).xp;
  const ids3 = s2.quests.items.map((x) => x.id);
  ids3.forEach((id) => Game.claimQuest(id));
  const gained = state(storage).xp - before;
  const expected = s2.quests.items.filter((x) => !x.claimed).reduce((n, x) => n + x.xp, 0) + 30;
  assert.equal(gained, expected);
  assert.equal(state(storage).stats.questDays, 1);
});

test("noteEvent: 'mastered' và 'built' không đếm hai lần cho cùng mã", () => {
  const { Game, storage } = loadGame("2025-02-03T09:00:00");
  Game.noteEvent({ type: "mastered", id: "q1" });
  Game.noteEvent({ type: "mastered", id: "q1" });
  Game.noteEvent({ type: "built", id: "custom_1" });
  Game.noteEvent({ type: "built", id: "custom_1" });
  const s = state(storage);
  assert.equal(s.stats.mastered, 1);
  assert.equal(s.stats.examsBuilt, 1);
  assert.ok(s.badges.builder, "huy hiệu Người xây đề");
});

test("tuần này / tuần trước", () => {
  const { Game, storage } = loadGame("2025-01-15T09:00:00"); // thứ 4
  Game.award(attempt());
  let snap = Game.snapshot();
  assert.equal(snap.weekly.cur.questions, 5);
  assert.equal(snap.weekly.prev.questions, 0);
  const clockLater = loadGame("2025-01-22T09:00:00"); // tuần sau
  clockLater.storage.setItem(KEY, storage.getItem(KEY));
  snap = clockLater.Game.snapshot();
  assert.equal(snap.weekly.cur.questions, 0);
  assert.equal(snap.weekly.prev.questions, 5);
});

test("golden M0 không bị ảnh hưởng: game.js không đụng chấm điểm", async () => {
  const { App, get } = loadGame();
  const q = get("questionBank").find((x) => x.type === "multiple_choice");
  assert.equal(App.gradeQuestion(q, q.correctAnswer).fraction, 1);
});

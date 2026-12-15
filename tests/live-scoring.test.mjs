import test from "node:test";
import assert from "node:assert/strict";
import { importTs } from "./helpers/load-ts.mjs";

const S = await importTs(["lib/live/scoring.ts"]);

// Công thức GỐC của engine.ts (trước M5) — bản sao nguyên văn để đối chiếu "trước–sau".
const legacy = ({ correct, ms, timeSec, carried }) => {
  const speedPoints = Math.round(1000 * (1 - 0.5 * (ms / (timeSec * 1000))));
  const streakBonus = Math.min(carried, 5) * 50;
  const pts = correct ? speedPoints + streakBonus : 0;
  return { pts, streak: correct ? carried + 1 : 0 };
};

test("chế độ mặc định: scoreAnswer == công thức gốc trên lưới đầu vào (ms × timeSec × chuỗi × đúng/sai)", () => {
  let n = 0;
  for (const timeSec of [8, 10, 15, 20, 30, 45, 60, 90])
    for (const frac of [0, 0.01, 0.1, 0.25, 0.333, 0.5, 0.75, 0.999, 1])
      for (const carried of [0, 1, 2, 4, 5, 6, 9, 40])
        for (const correct of [true, false]) {
          const ms = Math.round(frac * timeSec * 1000);
          const a = S.scoreAnswer({ correct, ms, timeSec, carried });
          const b = legacy({ correct, ms, timeSec, carried });
          assert.equal(a.pts, b.pts); assert.equal(a.streak, b.streak); assert.equal(a.shielded, false);
          n++;
        }
  assert.equal(n, 8 * 9 * 8 * 2);
});

test("speedPoints / streakBonus: mốc chuẩn", () => {
  assert.equal(S.speedPoints(0, 20), 1000);
  assert.equal(S.speedPoints(20000, 20), 500);
  assert.equal(S.speedPoints(10000, 20), 750);
  assert.equal(S.streakBonus(0), 0); assert.equal(S.streakBonus(3), 150); assert.equal(S.streakBonus(5), 250); assert.equal(S.streakBonus(99), 250);
});

test("carriedStreak: chỉ mang chuỗi khi câu liền trước đúng; Khiên cũng giữ", () => {
  assert.equal(S.carriedStreak({ streak: 3, lastQ: 1, lastCorrect: true }, 2), 3);
  assert.equal(S.carriedStreak({ streak: 3, lastQ: 0, lastCorrect: true }, 2), 0, "bỏ lỡ một câu → mất chuỗi");
  assert.equal(S.carriedStreak({ streak: 3, lastQ: 1, lastCorrect: false }, 2), 0);
  assert.equal(S.carriedStreak({ streak: 3, lastQ: 1, lastCorrect: false, lastShielded: true }, 2), 3);
});

test("Nhân đôi: chỉ nhân khi trả lời đúng; sai thì 0 và không đổi chuỗi", () => {
  const ok = S.scoreAnswer({ correct: true, ms: 0, timeSec: 20, carried: 2, double: true });
  assert.equal(ok.pts, (1000 + 100) * 2); assert.equal(ok.streak, 3);
  const bad = S.scoreAnswer({ correct: false, ms: 0, timeSec: 20, carried: 2, double: true });
  assert.equal(bad.pts, 0); assert.equal(bad.streak, 0);
});

test("Khiên: sai + có Khiên + đang có chuỗi → giữ chuỗi (không +1); đúng thì Khiên không tác dụng; không chuỗi thì không có gì để giữ", () => {
  assert.deepEqual({ ...S.scoreAnswer({ correct: false, ms: 5000, timeSec: 20, carried: 3, shield: true }) }, { pts: 0, streak: 3, shielded: true });
  const ok = S.scoreAnswer({ correct: true, ms: 0, timeSec: 20, carried: 3, shield: true });
  assert.equal(ok.streak, 4); assert.equal(ok.shielded, false);
  assert.equal(S.scoreAnswer({ correct: false, ms: 0, timeSec: 20, carried: 0, shield: true }).shielded, false);
});

test("pickHidden: luôn ẩn đúng 2 đáp án SAI, không bao giờ ẩn đáp án đúng; câu 2 đáp án (judge) → null", () => {
  for (const correct of ["A", "B", "C", "D"]) for (let i = 0; i < 50; i++) {
    const h = S.pickHidden(correct, ["A", "B", "C", "D"], Math.random);
    assert.equal(h.length, 2); assert.ok(!h.includes(correct)); assert.notEqual(h[0], h[1]);
  }
  assert.deepEqual(Array.from(S.pickHidden("A", ["A", "B", "C", "D"], () => 0)), ["B", "C"]);
  assert.equal(S.pickHidden("A", ["A", "B"]), null);
});

test("Đội: điểm là TRUNG BÌNH; đội lệch số người vẫn công bằng; đội trống = 0 và xếp cuối", () => {
  const rows = S.teamBoard([
    { team: 0, score: 1000 }, { team: 0, score: 0 }, { team: 0, score: 500 }, // TB 500, 3 người
    { team: 1, score: 600 },                                                 // TB 600, 1 người
    { score: 9999 },                                                         // không đội: bỏ qua
  ], 3);
  assert.deepEqual(Array.from(rows, (r) => [r.team, r.score, r.members, r.rank]), [[1, 600, 1, 1], [0, 500, 3, 2], [2, 0, 0, 3]]);
  assert.equal(rows.find((r) => r.team === 0).total, 1500);
});

test("Đội: tự cân bằng vào đội ít người nhất; normalizeTeams chỉ nhận 0 hoặc 2..4", () => {
  assert.equal(S.leastPopulatedTeam(3, [0, 0, 1]), 2);
  assert.equal(S.leastPopulatedTeam(2, [0, 1, 0, 1]), 0, "hòa → đội nhỏ nhất");
  assert.equal(S.leastPopulatedTeam(4, []), 0);
  assert.equal(S.leastPopulatedTeam(2, [7, -1, undefined]), 0);
  assert.deepEqual([0, 1, 2, 4, 5, "3", "x", null].map(S.normalizeTeams), [0, 0, 2, 4, 0, 3, 0, 0]);
});

test("Reactions: tối thiểu 1,5 giây giữa hai lần; tối đa 10 lần mỗi câu; bị từ chối thì không đổi trạng thái; sang câu mới đếm lại", () => {
  let st = null; const t0 = 1_000_000;
  let d = S.nextReaction(st, t0, 0); assert.equal(d.ok, true); st = d.state;
  d = S.nextReaction(st, t0 + 1499, 0); assert.equal(d.ok, false); assert.equal(d.reason, "too-fast"); assert.equal(d.state, st);
  d = S.nextReaction(st, t0 + 1500, 0); assert.equal(d.ok, true); st = d.state;
  let t = t0 + 1500, accepted = 2;
  for (let i = 0; i < 20; i++) { t += 1600; d = S.nextReaction(st, t, 0); if (d.ok) { accepted++; st = d.state; } }
  assert.equal(accepted, 10); assert.equal(d.reason, "too-many");
  d = S.nextReaction(st, t + 1600, 1); assert.equal(d.ok, true); assert.equal(d.state.n, 1, "câu mới → đếm lại");
  assert.equal(S.nextReaction({ at: t, q: 0, n: 1 }, t - 5000, 0).ok, true, "đồng hồ lùi không khóa vĩnh viễn");
});

test("tallyReactions: chỉ emoji hợp lệ, chỉ sau mốc since, thứ tự cố định", () => {
  const ev = [{ e: "🔥", t: 5 }, { e: "👏", t: 6 }, { e: "🔥", t: 7 }, { e: "💣", t: 8 }, { e: "😂", t: 2 }, { e: "<script>", t: 9 }];
  assert.deepEqual(Array.from(S.tallyReactions(ev, 3), (x) => [x.emoji, x.count]), [["👏", 1], ["🔥", 2]]);
  assert.deepEqual(Array.from(S.tallyReactions([], 0)), []);
});

test("versionToken: đổi khi qua deadline dù không có lệnh ghi; không đổi nếu không có gì mới", () => {
  assert.equal(S.versionToken(7, "question", 100, 200), "7q");
  assert.equal(S.versionToken(7, "question", 200, 200), "7r");
  assert.equal(S.versionToken(7, "lobby", 100, 0), "7");
  assert.equal(S.versionToken(7, "reveal", 999, 200), "7");
  assert.equal(S.versionToken(-3, "lobby", 1, 1), "0");
});

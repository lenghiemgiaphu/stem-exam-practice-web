import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { loadEngine, resetRedis } from "./helpers/load-engine.mjs";

const E = await loadEngine();
const realNow = Date.now;
let clock = 1_800_000_000_000;
beforeEach(() => { resetRedis(); clock = 1_800_000_000_000; Date.now = () => clock; });
afterEach(() => { Date.now = realNow; });

const mcq = (text, correct = "A") => ({ text, options: { A: "a", B: "b", C: "c", D: "d" }, correct, explanation: "gt" });
const judge = (text, correct = "A") => ({ text, kind: "judge", options: { A: "Đúng", B: "Sai" }, correct, explanation: "" });
const wrongOf = (c) => (c === "A" ? "B" : "A");

async function room(options, questions = [mcq("Q1"), mcq("Q2"), judge("Q3")], timeSec = 20) {
  const { code, hostToken } = await E.createRoom({ title: "T", subject: "Toán", timeSec, questions, ...(options ? { options } : {}) });
  return { code, host: hostToken };
}
const join = (code, name, team) => E.joinRoom(code, name, undefined, team);
const state = (code, o = {}) => E.getState(code, o);
const rejects = (p, status) => assert.rejects(p, (e) => e.status === status);

// Công thức gốc (trước M5) để đối chiếu trong luồng thật.
const legacyPts = (ms, timeSec, carried) => Math.round(1000 * (1 - 0.5 * (ms / (timeSec * 1000)))) + Math.min(carried, 5) * 50;

test("CLIENT CŨ: tạo phòng không có tùy chọn, chơi trọn trận; điểm đúng công thức gốc; trạng thái giữ nguyên các trường cũ", async () => {
  const { code, host } = await room(undefined, [mcq("Q1"), mcq("Q2"), mcq("Q3")]);
  const a = await join(code, "An"), b = await join(code, "Bình");
  assert.deepEqual(Object.keys(a).sort(), ["name", "pid"], "không có team khi tắt đội");
  await E.hostAction(code, host, "start");
  // Câu 1: An đúng sau 4 giây; Bình sai
  clock += 4000;
  await E.submitAnswer(code, a.pid, "A"); await E.submitAnswer(code, b.pid, "B");
  let s = await state(code, { pid: a.pid });
  assert.equal(s.phase, "reveal");
  assert.equal(s.me.gained, legacyPts(4000, 20, 0)); assert.equal(s.me.score, legacyPts(4000, 20, 0));
  assert.equal(s.me.used, undefined, "tắt quyền trợ giúp thì không có me.used/hidden");
  assert.equal(s.teamBoard, undefined); assert.equal(s.reactions, undefined);
  assert.deepEqual(s.question.counts, { A: 1, B: 1, C: 0, D: 0 });
  for (const f of ["code", "title", "phase", "total", "timeSec", "qIndex", "serverNow", "deadline", "playerCount", "answeredCount", "leaderboard", "me", "isHost", "names"]) assert.ok(f in s, f);
  // Câu 2: An đúng liên tiếp → +50 chuỗi
  await E.hostAction(code, host, "next"); clock += 2000;
  await E.submitAnswer(code, a.pid, "A");
  assert.equal((await state(code, { pid: a.pid })).me.gained, 0, "P17: Bình chưa trả lời nên An chưa được biết đúng hay sai");
  await E.hostAction(code, host, "next"); // đóng câu
  s = await state(code, { pid: a.pid });
  assert.equal(s.me.gained, legacyPts(2000, 20, 1)); assert.equal(s.me.streak, 2);
  await rejects(E.submitAnswer(code, a.pid, "A"), 409);
  await rejects(E.submitAnswer(code, a.pid, "Z"), 400);
  await E.hostAction(code, host, "end");
  s = await state(code, { pid: b.pid });
  assert.equal(s.phase, "finished"); assert.equal(s.leaderboard[0].name, "An");
});

test("Judge: đáp án C/D bị từ chối ở máy chủ; counts chỉ có A,B; kind được trả về", async () => {
  const { code, host } = await room({ teams: 0, powerups: false, reactions: false }, [judge("Đúng hay sai?", "B")]);
  const a = await join(code, "An");
  await E.hostAction(code, host, "start");
  await rejects(E.submitAnswer(code, a.pid, "C"), 400);
  let s = await state(code, { pid: a.pid });
  assert.equal(s.question.kind, "judge"); assert.deepEqual(Object.keys(s.question.options), ["A", "B"]);
  assert.equal(s.me.answered, false, "lựa chọn không hợp lệ không được ghi nhận");
  await E.submitAnswer(code, a.pid, "B");
  s = await state(code, { pid: a.pid });
  assert.deepEqual(s.question.counts, { A: 0, B: 1 });
  assert.equal(s.me.wasCorrect, true);
});

test("Quyền trợ giúp: Nhân đôi chỉ nhân khi đúng; dùng một lần/trận; gọi lại cùng câu là idempotent", async () => {
  const { code, host } = await room({ teams: 0, powerups: true, reactions: false });
  const a = await join(code, "An"), b = await join(code, "Bình");
  await E.hostAction(code, host, "start");
  const r1 = await E.usePowerup(code, a.pid, "double"); assert.equal(r1.ok, true); assert.equal(r1.already, undefined);
  const r2 = await E.usePowerup(code, a.pid, "double"); assert.equal(r2.already, true);
  let s = await state(code, { pid: a.pid });
  assert.equal(s.me.armed.double, true); assert.equal(s.me.used.double, true);
  clock += 4000;
  await E.submitAnswer(code, a.pid, "A"); await E.submitAnswer(code, b.pid, "A");
  s = await state(code, { pid: a.pid });
  assert.equal(s.me.gained, legacyPts(4000, 20, 0) * 2, "đúng → nhân đôi");
  const sb = await state(code, { pid: b.pid });
  assert.equal(sb.me.gained, legacyPts(4000, 20, 0), "người không dùng thì không đổi");
  // Câu 2: đã dùng hết trong trận
  await E.hostAction(code, host, "next");
  await rejects(E.usePowerup(code, a.pid, "double"), 409);
  s = await state(code, { pid: a.pid });
  assert.equal(s.me.used.double, true); assert.equal(s.me.armed.double, false);
});

test("Nhân đôi nhưng trả lời sai → 0 điểm (không bị trừ), chuỗi về 0", async () => {
  const { code, host } = await room({ teams: 0, powerups: true, reactions: false });
  const a = await join(code, "An"); await join(code, "Bình");
  await E.hostAction(code, host, "start");
  await E.usePowerup(code, a.pid, "double");
  await E.submitAnswer(code, a.pid, "B");
  const s = await state(code, { pid: a.pid });
  assert.equal(s.me.gained, 0); assert.equal(s.me.score, 0); assert.equal(s.me.streak, 0);
});

test("50:50: ẩn đúng 2 đáp án SAI, chỉ người dùng thấy (không lộ cho người khác/host/trạng thái chung); chọn đáp án bị ẩn → 400; câu judge không dùng được và không tốn quyền", async () => {
  const { code, host } = await room({ teams: 0, powerups: true, reactions: false }, [mcq("Q1", "C"), judge("Q2"), mcq("Q3")]);
  const a = await join(code, "An"), b = await join(code, "Bình");
  await E.hostAction(code, host, "start");
  const r = await E.usePowerup(code, a.pid, "fifty");
  assert.equal(r.hidden.length, 2); assert.ok(!r.hidden.includes("C"));
  const again = await E.usePowerup(code, a.pid, "fifty");
  assert.deepEqual(again.hidden, r.hidden); assert.equal(again.already, true);
  const sa = await state(code, { pid: a.pid }), sb = await state(code, { pid: b.pid }), sh = await state(code, { hostToken: host });
  assert.deepEqual(sa.me.hidden, r.hidden);
  assert.deepEqual(sb.me.hidden, []);
  assert.equal(sh.me, null);
  assert.ok(!JSON.stringify(sb).includes(`"hidden":["${r.hidden[0]}"`), "không lộ cho người khác");
  assert.ok(!("hidden" in sh) && !("hidden" in sh.question), "không có trong trạng thái chung");
  await rejects(E.submitAnswer(code, a.pid, r.hidden[0]), 400);
  await E.submitAnswer(code, a.pid, "C"); // vẫn trả lời được đáp án còn lại
  // Câu 2 là judge: 50:50 bị từ chối nhưng QUYỀN ĐÃ DÙNG Ở CÂU 1 → 409 'đã dùng'. Kiểm tra với người chưa dùng:
  await E.submitAnswer(code, b.pid, "A");
  await E.hostAction(code, host, "next"); // → Q2 (judge)
  await rejects(E.usePowerup(code, b.pid, "fifty"), 409);
  const sb2 = await state(code, { pid: b.pid });
  assert.equal(sb2.me.used.fifty, false, "judge: từ chối nhưng chưa tiêu quyền");
  await E.hostAction(code, host, "next"); // Q2 chưa ai trả lời → sang pha reveal
  await E.hostAction(code, host, "next"); // → Q3 (mcq)
  const ok = await E.usePowerup(code, b.pid, "fifty");
  assert.equal(ok.hidden.length, 2, "còn dùng được ở câu trắc nghiệm sau đó");
});

test("Khiên: trả lời sai vẫn giữ chuỗi; chuỗi tiếp tục ở câu sau; không có Khiên thì chuỗi về 0", async () => {
  const { code, host } = await room({ teams: 0, powerups: true, reactions: false }, [mcq("Q1"), mcq("Q2"), mcq("Q3")]);
  const a = await join(code, "An"), b = await join(code, "Bình");
  await E.hostAction(code, host, "start");
  await E.submitAnswer(code, a.pid, "A"); await E.submitAnswer(code, b.pid, "A"); // cả hai đúng, chuỗi 1
  await E.hostAction(code, host, "next");
  await E.usePowerup(code, a.pid, "shield");
  await E.submitAnswer(code, a.pid, "B"); await E.submitAnswer(code, b.pid, "B"); // cả hai sai
  let sa = await state(code, { pid: a.pid }), sb = await state(code, { pid: b.pid });
  assert.equal(sa.me.streak, 1); assert.equal(sa.me.shielded, true); assert.equal(sa.me.wasCorrect, false);
  assert.equal(sb.me.streak, 0);
  await E.hostAction(code, host, "next"); clock += 1000;
  await E.submitAnswer(code, a.pid, "A"); await E.submitAnswer(code, b.pid, "A");
  sa = await state(code, { pid: a.pid }); sb = await state(code, { pid: b.pid });
  assert.equal(sa.me.gained, legacyPts(1000, 20, 1), "chuỗi cũ còn nguyên → được +50");
  assert.equal(sb.me.gained, legacyPts(1000, 20, 0));
});

test("Quyền trợ giúp: không dùng được khi đã trả lời / hết giờ / phòng không bật / sai loại / ngoài câu hỏi", async () => {
  const off = await room({ teams: 0, powerups: false, reactions: false });
  const p0 = await join(off.code, "An"); await E.hostAction(off.code, off.host, "start");
  await rejects(E.usePowerup(off.code, p0.pid, "double"), 409);

  const { code, host } = await room({ teams: 0, powerups: true, reactions: false });
  const a = await join(code, "An"); await join(code, "Bình");
  await rejects(E.usePowerup(code, a.pid, "double"), 409); // sảnh chờ
  await E.hostAction(code, host, "start");
  await rejects(E.usePowerup(code, a.pid, "teleport"), 400);
  await rejects(E.usePowerup(code, "khong-co", "double"), 404);
  await E.submitAnswer(code, a.pid, "A");
  await rejects(E.usePowerup(code, a.pid, "double"), 409); // đã trả lời
  clock += 25_000;
  const b2 = await join(code, "Chi").catch(() => null);
  await rejects(E.usePowerup(code, (b2 ?? a).pid, "shield"), 409); // quá giờ
});

test("Chế độ đội: tự cân bằng, tự chọn đội, đổi đội chỉ ở sảnh; teamBoard là điểm TRUNG BÌNH", async () => {
  const { code, host } = await room({ teams: 2, powerups: false, reactions: false });
  const p1 = await join(code, "An"), p2 = await join(code, "Bình"), p3 = await join(code, "Chi", 0), p4 = await join(code, "Dũng");
  assert.deepEqual([p1.team, p2.team, p3.team, p4.team], [0, 1, 0, 1], "tự cân bằng khi không chọn");
  const lobby = await state(code, { pid: p1.pid });
  assert.equal(lobby.roster.length, 4); assert.equal(lobby.me.team, 0);
  assert.deepEqual(await E.setTeam(code, p4.pid, 0), { ok: true, team: 0 });
  await rejects(E.setTeam(code, p4.pid, 5), 400);
  await rejects(E.setTeam(code, "khong-co", 0), 404);
  const dup = await E.joinRoom(code, "xxx", p1.pid); assert.equal(dup.pid, p1.pid); assert.equal(dup.team, 0);
  await E.hostAction(code, host, "start");
  await rejects(E.setTeam(code, p4.pid, 1), 409);
  // Đội 0 có An, Chi, Dũng (3 người) · Đội 1 có Bình (1 người)
  await E.submitAnswer(code, p1.pid, "A"); await E.submitAnswer(code, p2.pid, "A");
  await E.submitAnswer(code, p3.pid, "B"); await E.submitAnswer(code, p4.pid, "B");
  const s = await state(code, { hostToken: host });
  const t0 = s.teamBoard.find((t) => t.team === 0), t1 = s.teamBoard.find((t) => t.team === 1);
  assert.equal(t0.members, 3); assert.equal(t1.members, 1);
  assert.equal(t0.score, Math.round(t0.total / 3)); assert.equal(t1.score, t1.total);
  assert.equal(s.teamBoard[0].rank, 1);
  assert.ok(s.teamBoard[0].score >= s.teamBoard[1].score);
  assert.ok(s.leaderboard.every((r) => typeof r.team === "number"));
});

test("Tắt chế độ đội: không có team/teamBoard/roster; setTeam bị từ chối", async () => {
  const { code } = await room({ teams: 0, powerups: false, reactions: false });
  const p = await join(code, "An");
  const s = await state(code, { pid: p.pid });
  assert.equal(s.teamBoard, undefined); assert.equal(s.roster, undefined); assert.equal(s.me.team, undefined);
  await rejects(E.setTeam(code, p.pid, 0), 409);
});

test("Reactions: chỉ emoji cố định; 1 lần/1,5 giây; tối đa 10 lần/câu; chỉ host nhận; since lọc đúng", async () => {
  const { code, host } = await room({ teams: 0, powerups: false, reactions: true });
  const a = await join(code, "An"), b = await join(code, "Bình");
  await rejects(E.sendReaction(code, a.pid, "👏"), 409); // sảnh chờ
  await E.hostAction(code, host, "start");
  await rejects(E.sendReaction(code, a.pid, "💣"), 400);
  await rejects(E.sendReaction(code, a.pid, "<script>"), 400);
  await rejects(E.sendReaction(code, "khong-co", "👏"), 404);
  await E.sendReaction(code, a.pid, "👏");
  await rejects(E.sendReaction(code, a.pid, "🔥"), 429); // quá nhanh
  clock += 1500; await E.sendReaction(code, a.pid, "🔥");
  clock += 1500; await E.sendReaction(code, b.pid, "🔥");
  const hs = await state(code, { hostToken: host });
  assert.deepEqual(hs.reactions.map((r) => [r.emoji, r.count]), [["👏", 1], ["🔥", 2]]);
  const ps = await state(code, { pid: a.pid });
  assert.equal(ps.reactions, undefined, "người chơi không nhận reactions");
  const since = hs.reactionsAt; clock += 1500; await E.sendReaction(code, b.pid, "😮");
  const hs2 = await state(code, { hostToken: host, since });
  assert.deepEqual(hs2.reactions.map((r) => [r.emoji, r.count]), [["😮", 1]]);
  // tối đa 10 lần/câu
  let ok = 0, last;
  for (let i = 0; i < 15; i++) { clock += 1600; try { await E.sendReaction(code, a.pid, "👏"); ok++; } catch (e) { last = e; } }
  assert.equal(ok, 10 - 2, "đã gửi 2 lần trước đó"); assert.equal(last.status, 429);
  // Phòng không bật reactions
  const off = await room({ teams: 0, powerups: false, reactions: false });
  const p = await join(off.code, "An"); await E.hostAction(off.code, off.host, "start");
  await rejects(E.sendReaction(off.code, p.pid, "👏"), 409);
});

test("Phiên bản: ?v= trùng → {unchanged:true} rất nhỏ; đổi khi có ghi; đổi một lần khi qua hạn giờ; client không gửi v luôn nhận đầy đủ", async () => {
  const { code, host } = await room(undefined, [mcq("Q1"), mcq("Q2")]);
  const a = await join(code, "An"), b = await join(code, "Bình");
  let full = await state(code, { hostToken: host });
  assert.ok(full.version != null && !full.unchanged);
  let r = await state(code, { hostToken: host, v: full.version });
  assert.equal(r.unchanged, true); assert.equal(r.serverNow, clock); assert.deepEqual(Object.keys(r).sort(), ["serverNow", "unchanged", "version"]);
  await E.hostAction(code, host, "start");
  r = await state(code, { hostToken: host, v: full.version }); assert.equal(r.unchanged, undefined, "start làm đổi phiên bản");
  full = r;
  assert.equal((await state(code, { hostToken: host, v: full.version })).unchanged, true);
  await E.submitAnswer(code, a.pid, "A");
  r = await state(code, { hostToken: host, v: full.version }); assert.equal(r.unchanged, undefined); assert.equal(r.answeredCount, 1);
  full = r;
  clock += 21_201; // qua hạn giờ và 1,2 giây nhận bài gửi sát giờ (P17): câu tự chuyển sang reveal mà không có lệnh ghi
  r = await state(code, { hostToken: host, v: full.version });
  assert.equal(r.unchanged, undefined); assert.equal(r.phase, "reveal");
  full = r;
  assert.equal((await state(code, { hostToken: host, v: full.version })).unchanged, true, "sau đó lại ổn định");
  assert.equal((await state(code, { pid: b.pid })).unchanged, undefined, "không gửi v → luôn đầy đủ");
  await rejects(state("999999", { v: "1" }), 404);
});

test("Phiên bản + reactions: host vẫn nhận reactions trong phản hồi unchanged", async () => {
  const { code, host } = await room({ teams: 0, powerups: false, reactions: true });
  const a = await join(code, "An");
  await E.hostAction(code, host, "start");
  const full = await state(code, { hostToken: host });
  await E.sendReaction(code, a.pid, "🔥"); // không làm đổi phiên bản
  const r = await state(code, { hostToken: host, v: full.version, since: 0 });
  assert.equal(r.unchanged, true); assert.deepEqual(r.reactions.map((x) => x.emoji), ["🔥"]);
  const pl = await state(code, { pid: a.pid, v: full.version });
  assert.equal(pl.unchanged, true); assert.equal(pl.reactions, undefined);
});

test("Phòng cũ trong Redis (meta không có options, người chơi không có trường mới) vẫn chạy bình thường", async () => {
  const { code, host } = await room();
  const store = (await import("./helpers/load-engine.mjs")).peekRedis();
  const meta = store.get(`live:${code}:meta`); delete meta.options; store.set(`live:${code}:meta`, meta);
  const a = await join(code, "An");
  await E.hostAction(code, host, "start");
  await E.submitAnswer(code, a.pid, "A");
  const s = await state(code, { pid: a.pid });
  assert.equal(s.options.teams, 0); assert.equal(s.options.powerups, false); assert.ok(s.me.score > 0);
});

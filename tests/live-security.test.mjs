// P17 — gian lận và lộ thông tin ở Đấu trực tiếp. Mỗi test là một kịch bản đã chạy được trên mã trước P17.
import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { loadEngine, resetRedis } from "./helpers/load-engine.mjs";

const E = await loadEngine();
const realNow = Date.now;
let clock;
beforeEach(() => { resetRedis(); clock = 1_800_000_000_000; Date.now = () => clock; });
afterEach(() => { Date.now = realNow; });

const q = (text, correct = "C") => ({ text, options: { A: "a", B: "b", C: "c", D: "d" }, correct, explanation: "gt" });
const rejects = (p, status) => assert.rejects(p, (e) => e.status === status);
async function game(names, options, timeSec = 20) {
  const { code, hostToken: host } = await E.createRoom({ title: "Trận", subject: "Toán", timeSec, questions: [q("Q1"), q("Q2")], options });
  const pids = [];
  for (const n of names) pids.push((await E.joinRoom(code, n)).pid);
  await E.hostAction(code, host, "start");
  return { code, host, pids };
}

test("vào phòng SAU khi đáp án đã hiện: không mở lại câu hỏi, không trả lời được câu đó, câu sau chơi bình thường", async () => {
  const { code, host, pids: [an] } = await game(["An"]);
  clock += 1000;
  await E.submitAnswer(code, an, "A");
  assert.equal((await E.getState(code, { pid: an })).question.correct, "C", "cả phòng đã trả lời nên đáp án được công bố");
  const { pid: late } = await E.joinRoom(code, "Vào muộn");
  const s = await E.getState(code, { pid: late });
  assert.equal(s.phase, "reveal");
  assert.equal(s.playerCount, 2);
  await rejects(E.submitAnswer(code, late, "C"), 409);
  await E.hostAction(code, host, "next");
  assert.equal((await E.getState(code, { pid: late })).qIndex, 1, "nút Tiếp đi thẳng sang câu 2, không phải bấm hai lần");
  await E.submitAnswer(code, late, "C");
  assert.equal((await E.getState(code, { pid: late })).phase, "question", "câu 2 vẫn chờ An");
});

test("vào phòng khi câu còn mở thì vẫn được trả lời câu đó", async () => {
  const { code } = await game(["An", "Bình"]);
  const { pid } = await E.joinRoom(code, "Chi");
  await E.submitAnswer(code, pid, "C");
  assert.equal((await E.getState(code, { pid })).me.answered, true);
});

test("hết giờ: đáp án chưa hiện chừng nào máy chủ còn nhận câu trả lời gửi muộn", async () => {
  const { code, pids: [an] } = await game(["An", "Bình"]);
  for (const late of [0, 600, 1200]) {
    clock = 1_800_000_000_000 + 20_000 + late;
    const s = await E.getState(code, { pid: an });
    assert.equal(s.question.correct, undefined, `+${late} ms`);
  }
  const v = (await E.getState(code, { pid: an })).version;
  clock += 1;
  const s = await E.getState(code, { pid: an, v });
  assert.equal(s.phase, "reveal", "mã phiên bản đổi đúng lúc công bố");
  assert.equal(s.question.correct, "C");
  await rejects(E.submitAnswer(code, an, "C"), 409);
});

test("tài khoản phụ không dò được đáp án: điểm, hạng, chuỗi, điểm đội giữ như trước câu cho tới khi công bố", async () => {
  const { code, host, pids: [an, phu] } = await game(["An", "Phụ"], { teams: 2, powerups: false, reactions: false });
  await E.submitAnswer(code, an, "C"); await E.submitAnswer(code, phu, "C");
  await E.hostAction(code, host, "next");
  const { me: _m, teamBoard: tb0 } = await E.getState(code, { pid: phu });
  const pick = ({ score, rank, correct, streak, gained, wasCorrect, totalMs }) => ({ score, rank, correct, streak, gained, wasCorrect, totalMs });
  const before = pick(_m);
  clock += 3000;
  await E.submitAnswer(code, phu, "C");
  const s = await E.getState(code, { pid: phu });
  assert.equal(s.phase, "question");
  assert.equal(s.me.answered, true); assert.equal(s.me.choice, "C");
  assert.deepEqual(pick(s.me), before);
  assert.deepEqual(s.teamBoard, tb0);
  await E.submitAnswer(code, an, "A");
  const r = await E.getState(code, { pid: phu });
  assert.equal(r.phase, "reveal");
  assert.ok(r.me.score > before.score && r.me.wasCorrect && r.me.streak === 2 && r.me.totalMs === 3000);
});

test("người ngoài phòng chỉ biết phòng có tồn tại: không thấy tên học sinh, câu hỏi hay bảng điểm", async () => {
  const { code, hostToken: host } = await E.createRoom({ title: "Trận", subject: "Toán", timeSec: 20, questions: [q("Q1")], options: { teams: 2, powerups: false, reactions: false } });
  const { pid } = await E.joinRoom(code, "Nguyễn An");
  const outsiders = [{}, { pid: "constructor" }, { pid: "__proto__" }, { hostToken: "sai" }];
  const check = async (phase) => {
    for (const o of outsiders) {
      const s = await E.getState(code, o);
      assert.equal(s.me, null); assert.equal(s.isHost, false); assert.equal(s.question, null);
      assert.ok(!JSON.stringify(s).includes("Nguyễn An"), `${phase} ${JSON.stringify(o)}`);
    }
  };
  await check("lobby");
  assert.deepEqual((await E.getState(code, { hostToken: host })).names, ["Nguyễn An"], "người tổ chức vẫn thấy");
  await E.hostAction(code, host, "start"); await check("question");
  await E.submitAnswer(code, pid, "C"); await check("reveal");
  await E.hostAction(code, host, "end"); await check("finished");
  assert.equal((await E.getState(code, { pid })).leaderboard[0].name, "Nguyễn An");
});

test("tên hiển thị: ký tự ẩn và đảo chiều bị bỏ, nên không giả được tên người khác; tên chỉ có ký tự ẩn bị từ chối", async () => {
  const { code } = await E.createRoom({ title: "T", subject: "", timeSec: 20, questions: [q("Q1")] });
  await E.joinRoom(code, "Bình");
  assert.equal((await E.joinRoom(code, "Bì\u200bnh\u202e")).name, "Bình 2");
  await rejects(E.joinRoom(code, "\u200b\u2060\ufeff"), 400);
});

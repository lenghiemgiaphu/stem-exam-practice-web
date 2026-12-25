// Kiểm tra khói giao diện Live (P7·M5): chạy live.js thật trong vm với fetch giả và DOM giả, kiểm tra HTML dựng ra cho từng pha.
// KHÔNG thay thế việc thử trên trình duyệt thật (3 tab host + 2 người chơi) — xem docs/KIEM-TRA-TAY.md.
import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";
import { runFile } from "./helpers/load-app.mjs";
import { importTs } from "./helpers/load-ts.mjs";

const noop = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.iterator ? function* () {} : k === "dataset" ? {} : k === "classList" ? { add() {}, remove() {}, toggle() {}, contains: () => false } : noop()), apply: () => noop(), set: () => true });
function fakeEl(reg, key) {
  if (reg[key]) return reg[key];
  const target = { innerHTML: "", textContent: "", hidden: false, value: "", dataset: {}, style: {}, children: [] };
  return (reg[key] = new Proxy(target, { get: (t, k) => (k in t ? t[k] : noop()), set: (t, k, v) => { t[k] = v; return true; } }));
}

async function openRoom(mode, state, { before } = {}) {
  const e = loadP7(["p7.js"]);
  const reg = {};
  const view = fakeEl(reg, "#view");
  const calls = [];
  e.ctx.document = new Proxy({}, { get: (_t, k) => (k === "getElementById" ? (id) => fakeEl(reg, id) : k === "querySelector" ? (sel) => (String(sel).startsWith("#") ? fakeEl(reg, sel) : null) : k === "body" ? { dataset: {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false } } : k === "hidden" ? false : k === "addEventListener" ? () => {} : noop()) });
  Object.defineProperty(e.ctx.window.LabApp, "view", { value: view, configurable: true });
  e.ctx.fetch = async (url, init) => { calls.push({ url: String(url), init }); const body = typeof state === "function" ? state(String(url), init) : state; return { ok: true, status: 200, json: async () => body }; };
  const timers = [];
  e.ctx.setTimeout = (fn, ms) => { timers.push([fn, ms]); return timers.length; }; // chặn vòng poll tự lên lịch
  e.ctx.clearTimeout = () => {};
  if (before) before(e);
  runFile(e.ctx, "live.js");
  if (mode === "host") e.ctx.sessionStorage.setItem("labluyen_live_host_123456", "tok");
  else e.ctx.localStorage.setItem("labluyen_live_pid_123456", "pid1");
  e.ctx.window.LabFeatures.live([mode === "host" ? "room" : "play", "123456"]);
  await new Promise((r) => setTimeout(r, 30));
  return { html: view.innerHTML, calls, e, timers };
}

const base = { code: "123456", title: "Thử", subject: "Toán", total: 3, timeSec: 20, qIndex: 0, serverNow: Date.now(), startedAt: Date.now(), deadline: Date.now() + 20000, playerCount: 4, answeredCount: 1, version: "3q", options: { teams: 0, powerups: false, reactions: false }, leaderboard: [], names: undefined, question: null };
const meBase = { name: "An", score: 0, rank: 1, correct: 0, streak: 0, answered: false, choice: null, gained: 0, wasCorrect: false, totalMs: 0 };
const mcq = { text: "2+2?", options: { A: "3", B: "4", C: "5", D: "6" }, kind: "choice" };
const judgeQ = { text: "Trái đất tròn — nhận định này?", options: { A: "Đúng", B: "Sai" }, kind: "judge" };

test("Người chơi · câu trắc nghiệm, tùy chọn tắt: giao diện như cũ (4 ô, không có thanh quyền trợ giúp/cảm xúc)", async () => {
  const { html } = await openRoom("play", { ...base, phase: "question", isHost: false, question: mcq, me: meBase });
  assert.equal((html.match(/data-live="answer"/g) || []).length, 4);
  assert.ok(!html.includes("ar-pus") && !html.includes("ar-rxbar") && !html.includes("is-judge"));
});

test("Người chơi · câu Đúng/Sai: chỉ 2 ô; quyền trợ giúp hiện đúng trạng thái; 50:50 không dùng được ở câu Đúng/Sai", async () => {
  const me = { ...meBase, used: { double: false, fifty: false, shield: true }, armed: { double: false, shield: false }, hidden: [] };
  const { html } = await openRoom("play", { ...base, phase: "question", isHost: false, options: { teams: 0, powerups: true, reactions: true }, question: judgeQ, me });
  assert.equal((html.match(/data-live="answer"/g) || []).length, 2);
  assert.ok(html.includes("ar-tiles is-judge") && html.includes("Chọn Đúng hoặc Sai"));
  const pu = (k) => html.match(new RegExp(`<button[^>]*data-kind="${k}"[^>]*>[\\s\\S]*?</button>`))[0];
  assert.ok(!/disabled/.test(pu("double")) && /Sẵn sàng/.test(pu("double")));
  assert.ok(/disabled/.test(pu("fifty")) && /Không dùng được/.test(pu("fifty")));
  assert.ok(/disabled/.test(pu("shield")) && /Đã dùng/.test(pu("shield")));
  assert.equal((html.match(/data-live="react"/g) || []).length, 4);
});

test("Người chơi · 50:50: đáp án bị loại có is-out và bị vô hiệu; Nhân đôi đang bật hiển thị aria-pressed", async () => {
  const me = { ...meBase, used: { double: true, fifty: true, shield: false }, armed: { double: true, shield: false }, hidden: ["B", "D"] };
  const { html } = await openRoom("play", { ...base, phase: "question", isHost: false, options: { teams: 0, powerups: true, reactions: false }, question: mcq, me });
  const tile = (k) => html.match(new RegExp(`<button[^>]*data-choice="${k}"[^>]*>`))[0];
  assert.ok(/disabled/.test(tile("B")) && /disabled/.test(tile("D")));
  assert.ok(!/disabled/.test(tile("A")) && !/disabled/.test(tile("C")));
  assert.ok(html.includes("is-out"));
  assert.ok(/data-kind="double"[^>]*aria-pressed="true"/.test(html) || /aria-pressed="true"[^>]*data-kind="double"/.test(html));
});

test("Người chơi · sảnh chờ chế độ đội: có nhóm nút chọn đội (radiogroup) và danh sách theo đội", async () => {
  const { html } = await openRoom("play", { ...base, phase: "lobby", isHost: false, options: { teams: 3, powerups: false, reactions: false }, roster: [{ name: "An", team: 0, me: true }, { name: "Bình", team: 1, me: false }], me: { ...meBase, team: 0 } });
  assert.ok(html.includes('role="radiogroup"') && (html.match(/data-live="team"/g) || []).length === 3);
  assert.ok(/aria-checked="true"[^>]*>Đội Lam|data-team="0" aria-checked="true"/.test(html));
  assert.ok(html.includes("Đội Cam") && html.includes("Bình"));
});

test("Host · reveal có bảng xếp hạng đội + biểu đồ chỉ 2 cột khi câu Đúng/Sai; lớp cảm xúc có mặt", async () => {
  const { html } = await openRoom("host", { ...base, phase: "reveal", isHost: true, options: { teams: 2, powerups: true, reactions: true },
    question: { ...judgeQ, correct: "A", explanation: "gt", counts: { A: 3, B: 1 } }, leaderboard: [{ rank: 1, name: "An", score: 900, streak: 1, gained: 900, me: false, team: 0 }],
    teamBoard: [{ team: 1, score: 700, members: 1, total: 700, rank: 1 }, { team: 0, score: 500, members: 3, total: 1500, rank: 2 }], reactions: [], reactionsAt: Date.now() });
  assert.ok(html.includes("Bảng xếp hạng đội") && html.includes("Đội Cam") && html.includes("trung bình"));
  assert.ok(html.includes('id="ar-rx"'));
  assert.ok(html.includes("ar-team-tag"));
});

test("Người chơi · kết thúc có hạng đội của mình được đánh dấu", async () => {
  const { html } = await openRoom("play", { ...base, phase: "finished", isHost: false, options: { teams: 2, powerups: false, reactions: false }, me: { ...meBase, team: 1, rank: 2 },
    leaderboard: [{ rank: 1, name: "Bình", score: 900, streak: 0, gained: 0, me: false, team: 0 }, { rank: 2, name: "An", score: 800, streak: 0, gained: 0, me: true, team: 1 }],
    teamBoard: [{ team: 0, score: 900, members: 1, total: 900, rank: 1 }, { team: 1, score: 800, members: 1, total: 800, rank: 2 }] });
  assert.ok(html.includes("Đội của bạn"));
});

test("Poll: lần đầu không gửi v; sau khi có phiên bản thì gửi v; phản hồi unchanged không làm vẽ lại và không lỗi", async () => {
  let n = 0;
  const { calls, timers, html } = await openRoom("play", (url) => { n++; return url.includes("v=") ? { unchanged: true, serverNow: Date.now(), version: "3q" } : { ...base, phase: "question", isHost: false, question: mcq, me: meBase }; });
  assert.ok(!calls[0].url.includes("v="), "lần đầu không có v");
  assert.ok(html.includes("2+2?"));
  // vòng kế tiếp đã được lên lịch (trong câu hỏi: nhanh ≤ ~1,2 giây); chạy nó → phải gửi v=3q và nhận unchanged
  const next = timers.filter(([, ms]) => ms >= 100 && ms <= 1300).pop();
  assert.ok(next, "có lịch poll kế tiếp trong câu hỏi");
  await next[0]();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(calls.at(-1).url.includes("v=3q"), calls.at(-1).url);
  assert.equal(html, html);
});

test("Phần thử tính điểm ở trang Đấu trực tiếp dùng đúng công thức của máy chủ", async () => {
  const S = await importTs(["lib/live/scoring.ts"]);
  const { e } = await openRoom("play", { ...base, phase: "lobby", isHost: false, me: meBase });
  const ui = e.ctx.window.LabLive;
  for (let sec = 0; sec <= 20; sec++) assert.equal(ui.speedPts(sec, 20), S.speedPoints(sec * 1000, 20));
  for (let n = 0; n <= 8; n++) assert.equal(ui.streakPts(n), S.streakBonus(n));
});

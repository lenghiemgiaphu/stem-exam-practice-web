import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { PUB } from "./helpers/load-app.mjs";

// Nạp public/ai.js trong vm với fetch giả để kiểm tra: client cũ, streaming, ngắt giữa chừng, rơi về không-stream.
function load(fetchImpl) {
  const events = [];
  const win = { Analytics: { getUserId: () => "anon_test", isOptedIn: () => false }, dispatchEvent: (e) => events.push(e), addEventListener() {} };
  const ctx = vm.createContext({
    window: win, document: { addEventListener() {} }, fetch: fetchImpl, TextDecoder, ReadableStream, AbortController, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    setTimeout, clearTimeout, console,
  });
  win.ReadableStream = ReadableStream; win.TextDecoder = TextDecoder; win.AbortController = AbortController;
  vm.runInContext(fs.readFileSync(path.join(PUB, "ai.js"), "utf8") + "\nthis.AITutor = AITutor;", ctx);
  // P8: askStream nằm ở ai-stream.js (nạp lười cùng tutor.js) và tự gắn vào AITutor._i.hooks
  vm.runInContext(fs.readFileSync(path.join(PUB, "ai-stream.js"), "utf8"), ctx, { filename: "ai-stream.js" });
  return { T: ctx.AITutor, events, win };
}
const sse = (...evs) => new Response(new ReadableStream({ start(c) { const e = new TextEncoder(); evs.forEach((x) => c.enqueue(e.encode(typeof x === "string" ? x : `data: ${JSON.stringify(x)}\n\n`))); c.close(); } }), { headers: { "content-type": "text/event-stream" } });
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const ctxQ = { subjectLabel: "Toán", subjectKey: "Math", grade: 12, topic: "t", questionText: "q", passageText: "", optionsText: "", correctAnswerText: "A", userAnswerText: "B", explanation: "e" };
const H = [{ role: "user", text: "Giải thích" }];

test("client cũ (mặc định): không gửi stream/level/suggest, nhận { answer } như trước", async () => {
  let body;
  const { T } = load(async (url, init) => { body = JSON.parse(init.body); return json({ answer: "Đáp án", interactionId: "i1" }); });
  const r = await T.ask(ctxQ, H, { questionId: "q1" });
  assert.equal(r.text, "Đáp án"); assert.equal(r.interactionId, "i1"); assert.deepEqual(Array.from(r.suggestions), []);
  assert.equal(body.stream, undefined); assert.equal(body.level, undefined); assert.equal(body.suggest, undefined);
});

test("bật tùy chọn: gửi level (≠ normal) + suggest + stream, hiển thị dần và nhận gợi ý", async () => {
  let body; const seen = [];
  const { T, events } = load(async (url, init) => {
    body = JSON.parse(init.body);
    return sse({ t: "delta", text: "Xin " }, { t: "delta", text: "chào" }, { t: "done", answer: "Xin chào", interactionId: "i2", suggestions: ["Cho ví dụ", "x".repeat(80), "Vì sao?"] });
  });
  T.options.stream = true; T.options.suggest = true; T.options.level = "basic";
  T.onDelta = (t) => seen.push(t);
  const r = await T.ask(ctxQ, H, {});
  assert.equal(body.stream, true); assert.equal(body.level, "basic"); assert.equal(body.suggest, true);
  assert.deepEqual(seen, ["Xin ", "Xin chào"]);
  assert.equal(r.text, "Xin chào"); assert.equal(r.interactionId, "i2");
  assert.deepEqual(Array.from(r.suggestions), ["Cho ví dụ", "Vì sao?"], "chuỗi >60 ký tự bị loại");
  assert.equal(events.at(-1).type, "labtutor:done");
});

test("luồng ngắt giữa chừng (không có 'done') → xóa phần dở và rơi về không-stream, không treo", async () => {
  const calls = []; const seen = [];
  const { T } = load(async (url, init) => {
    const b = JSON.parse(init.body); calls.push(b.stream === true);
    return b.stream ? sse({ t: "delta", text: "Đang trả lời…" }) : json({ answer: "Câu trả lời đầy đủ", interactionId: null });
  });
  T.options.stream = true; T.onDelta = (t) => seen.push(t);
  const r = await T.ask(ctxQ, H, {});
  assert.deepEqual(calls, [true, false]);
  assert.equal(r.text, "Câu trả lời đầy đủ");
  assert.equal(seen.at(-1), null, "báo cho UI gỡ phần hiển thị dở");
});

test("sự kiện error trong luồng → rơi về không-stream; riêng hết hạn mức (429) thì báo lỗi luôn", async () => {
  let n = 0;
  const a = load(async (url, init) => (JSON.parse(init.body).stream ? sse({ t: "error", code: "ai/network", error: "x" }) : (n++, json({ answer: "ok" }))));
  a.T.options.stream = true;
  assert.equal((await a.T.ask(ctxQ, H, {})).text, "ok"); assert.equal(n, 1);
  let calls = 0;
  const b = load(async () => { calls++; return sse({ t: "error", code: "ai/http-429", error: "quá tải" }); });
  b.T.options.stream = true;
  await assert.rejects(() => b.T.ask(ctxQ, H, {}), (e) => e.code === "ai/http-429");
  assert.equal(calls, 1, "không thử lại khi đã hết hạn mức");
});

test("máy chủ cũ bỏ qua stream và trả JSON → vẫn dùng được; thiếu khóa → ai/missing-key", async () => {
  const a = load(async () => json({ answer: "JSON thường", interactionId: "z" }));
  a.T.options.stream = true;
  assert.equal((await a.T.ask(ctxQ, H, {})).text, "JSON thường");
  const b = load(async () => json({ error: "no key", code: "ai/missing-key" }, 503));
  b.T.options.stream = true;
  await assert.rejects(() => b.T.ask(ctxQ, H, {}), (e) => e.code === "ai/missing-key");
  assert.match(b.T.errorMessage({ code: "ai/stream" }), /Không thể kết nối/);
});

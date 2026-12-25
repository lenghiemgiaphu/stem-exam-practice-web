import test from "node:test";
import assert from "node:assert/strict";
import { importTs } from "./helpers/load-ts.mjs";

const R = await importTs(["lib/analytics/rate-limit-core.ts"]);
const input = (over = {}) => ({ bucket: "b", ip: "1.1.1.1", userId: undefined, limits: { ip: 3 }, ...over });

test("bộ nhớ: cho phép tới hạn mức rồi chặn; IP khác không bị ảnh hưởng; cửa sổ trượt giải phóng", async () => {
  const memory = R.createMemoryLimit();
  const deps = { redis: null, memory };
  const t0 = Date.now(); let now = t0;
  const real = Date.now; Date.now = () => now;
  try {
    for (let i = 0; i < 3; i++) assert.equal(await R.checkLimits(deps, input()), true);
    assert.equal(await R.checkLimits(deps, input()), false);
    assert.equal(await R.checkLimits(deps, input({ ip: "2.2.2.2" })), true);
    now = t0 + 61_000;
    assert.equal(await R.checkLimits(deps, input()), true, "hết cửa sổ 60s thì được dùng lại");
  } finally { Date.now = real; }
});

test("bộ nhớ: hạn mức theo user chặt hơn IP; windowMs tùy chỉnh", async () => {
  const deps = { redis: null, memory: R.createMemoryLimit() };
  const inp = input({ userId: "u1", limits: { ip: 100, user: 2 } });
  assert.equal(await R.checkLimits(deps, inp), true);
  assert.equal(await R.checkLimits(deps, inp), true);
  assert.equal(await R.checkLimits(deps, inp), false, "user vượt 2 lần");
  assert.equal(await R.checkLimits(deps, input({ userId: "u2", limits: { ip: 100, user: 2 } })), true, "user khác vẫn được");
  const long = { redis: null, memory: R.createMemoryLimit() };
  const L = input({ limits: { ip: 1, windowMs: 600_000 } });
  assert.equal(await R.checkLimits(long, L), true);
  assert.equal(await R.checkLimits(long, L), false);
});

test("Redis: nhánh Redis được dùng khi có (khóa chứa bucket + ip/user, truyền đúng limit/window); bộ nhớ không bị đụng tới", async () => {
  const calls = [];
  const redis = async (key, limit, windowMs) => { calls.push([key, limit, windowMs]); return !key.includes("blocked"); };
  const memory = async () => { throw new Error("không được dùng bộ nhớ"); };
  const deps = { redis, memory };
  assert.equal(await R.checkLimits(deps, input({ userId: "u1", limits: { ip: 90, user: 12, windowMs: 120_000 } })), true);
  assert.deepEqual(calls.map((c) => c[0]).sort(), ["b:ip:1.1.1.1", "b:user:u1"]);
  assert.ok(calls.every((c) => c[2] === 120_000));
  assert.equal(await R.checkLimits(deps, input({ userId: "blocked" , limits: { ip: 5, user: 5 } })), false, "Redis báo vượt hạn mức → chặn");
});

test("Redis lỗi hoặc quá chậm → rơi về bộ nhớ (không chặn người dùng vì lỗi hạ tầng) và báo lỗi", async () => {
  const errors = [];
  const memory = R.createMemoryLimit();
  const broken = async () => { throw new Error("ECONNRESET"); };
  const deps = { redis: broken, memory, onError: (e) => errors.push(e.message) };
  assert.equal(await R.checkLimits(deps, input({ limits: { ip: 1 } })), true);
  assert.equal(await R.checkLimits(deps, input({ limits: { ip: 1 } })), false, "bộ nhớ vẫn áp hạn mức");
  assert.ok(errors.length >= 1 && errors[0] === "ECONNRESET");

  const slow = R.withTimeout(() => new Promise((r) => setTimeout(() => r(true), 200)), 20);
  await assert.rejects(() => slow("k", 1, 1000), /timeout/);
  const deps2 = { redis: slow, memory: R.createMemoryLimit(), onError: (e) => errors.push(e.message) };
  assert.equal(await R.checkLimits(deps2, input()), true);
  assert.ok(errors.some((m) => /timeout/.test(m)));
  const fast = R.withTimeout(async () => true, 50);
  assert.equal(await fast("k", 1, 1000), true);
});

test("bộ nhớ (P17): cửa sổ dài không bị xóa khi một endpoint khác có cửa sổ ngắn dọn dẹp", async () => {
  const memory = R.createMemoryLimit();
  const real = Date.now; let now = 1_800_000_000_000; Date.now = () => now;
  try {
    for (let i = 0; i < 10; i++) assert.equal(await memory("quiz", 10, 600_000), true);
    now += 90_000;
    await memory("khac", 5, 60_000); // lượt này kích hoạt dọn dẹp
    assert.equal(await memory("quiz", 10, 600_000), false, "vẫn trong 10 phút nên phải bị chặn");
    now += 600_000;
    assert.equal(await memory("quiz", 10, 600_000), true);
  } finally { Date.now = real; }
});

test("bộ nhớ (P17): bị chặn thì lượt gọi thêm không làm phình danh sách, cũng không kéo dài thời gian khóa", async () => {
  const memory = R.createMemoryLimit();
  const real = Date.now; let now = 1_800_000_000_000; Date.now = () => now;
  try {
    for (let i = 0; i < 3; i++) await memory("k", 3, 60_000);
    for (let i = 0; i < 59; i++) { now += 1000; assert.equal(await memory("k", 3, 60_000), false); }
    now += 1001;
    assert.equal(await memory("k", 3, 60_000), true);
  } finally { Date.now = real; }
});

test("bộ nhớ (P17): đổi khóa liên tục không làm bộ nhớ tăng mãi", async () => {
  const memory = R.createMemoryLimit(100);
  await memory("nan-nhan", 1, 60_000);
  for (let i = 0; i < 5000; i++) await memory(`u${i}`, 1, 60_000);
  assert.ok(memory.size() <= 100, String(memory.size()));
});

// Hàm gộp (mergeItem) và các tình huống khó của đồng bộ. Test ngẫu nhiên dùng hạt giống cố định nên chạy lại ra y hệt.
import test from "node:test";
import assert from "node:assert/strict";
import { keyOf, makeCloud, makeTime, openDevice } from "./helpers/load-sync.mjs";

const plain = (x) => JSON.parse(JSON.stringify(x));
function random(seed) {
  let s = seed >>> 0;
  const next = () => { // mulberry32
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(next() * n);
  return { int, pick: (xs) => xs[int(xs.length)], many: (max, fn) => Array.from({ length: int(max + 1) }, fn) };
}

/* ---------- 1. Bốn luật của hàm gộp ---------- */
const WEEKS = ["2026-12-07", "2026-12-14", "2026-12-21"];
const shift = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const generators = {
  history: (r) => r.many(6, () => ({ id: `h${r.int(8)}`, createdAt: r.int(5), score: r.int(3) })),
  aiquiz: (r) => r.many(4, () => ({ id: `z${r.int(6)}`, createdAt: r.int(5), title: r.pick(["a", "b"]) })),
  custom_exams: (r) => ({ v: 1, items: r.many(4, () => ({ examId: `custom_${r.int(6)}`, createdAt: r.int(5), title: r.pick(["a", "b"]) })) }),
  marks: (r) => ({ v: 1, items: Object.fromEntries(r.many(4, () => [`q${r.int(4)}`, { star: !!r.int(2), note: r.pick(["", "x", "y", "xy"]) }])) }),
  mistakes: (r) => ({ v: 2, syncedAt: r.int(9), done: r.many(3, () => `h${r.int(8)}`), items: Object.fromEntries(r.many(4, () => [`q${r.int(4)}`, { mastered: !!r.int(2), streak: r.int(3), note: r.pick(["", "x", "y"]), lastWrongAt: r.int(3), wrongCount: r.int(4), lastAnswer: r.pick([null, "A", "B"]) }])) }),
  cards: (r) => ({ v: 1, cards: Object.fromEntries(r.many(4, () => [`c${r.int(4)}`, { reps: r.int(3), due: r.pick(WEEKS), front: r.pick(["a", "b"]) }])), daily: { day: r.pick(WEEKS), new: r.int(4), review: r.int(4) } }),
  profile: (r) => ({ v: 1, dailyGoal: r.pick([10, 20, 30]), grade: r.pick([10, 11, 12]) }),
  game: (r) => {
    // Có cả bản cũ (không có `by`) lẫn bản mới. Ô của một thiết bị chỉ tăng nên "nhiều hơn" luôn là "mới hơn".
    const by = r.int(3) ? Object.fromEntries(r.many(3, () => [r.pick(["dA", "dB", "dC", "_"]), { xp: r.int(5) * 5, attempts: r.int(4) }])) : null;
    const sum = (rows, f) => Object.values(rows || {}).reduce((n, row) => n + (row[f] || 0), 0);
    const week = r.pick(WEEKS);
    const weekOf = (w) => { const wb = Object.fromEntries(r.many(2, () => [r.pick(["dA", "dB"]), { xp: r.int(4) * 5 }])); return { week: w, xp: sum(wb, "xp"), questions: 0, correct: 0, by: wb }; };
    return {
      xp: sum(by, "xp") + (r.int(3) ? 0 : r.int(9) * 5), ...(by ? { by } : {}),
      streak: { current: r.int(4), best: 3 + r.int(4), lastDay: r.pick([null, ...WEEKS]) }, days: r.many(3, () => r.pick(WEEKS)),
      badges: Object.fromEntries(r.many(2, () => [r.pick(["a", "b"]), 1 + r.int(5)])),
      stats: { attempts: sum(by, "attempts"), subjects: r.many(2, () => r.pick(["Math", "Physics"])), masteredIds: r.many(2, () => `q${r.int(3)}`), mastered: r.int(3), bestLiveStreak: r.int(5) },
      log: r.many(3, () => ({ at: r.int(5), label: "x", xp: r.int(3) })), liveAwarded: r.many(2, () => `L${r.int(4)}`), seenEvents: r.many(2, () => `e${r.int(4)}`),
      quests: { day: r.pick(WEEKS), bonusClaimed: !r.int(3), items: [...new Set(r.many(3, () => r.pick(["answer", "cards", "live", "weak"])))].map((id) => ({ id, target: 1 + r.int(3), title: "t", progress: r.int(4), claimed: !!r.int(2) })) },
      freezes: r.int(3), weekly: weekOf(week), lastWeekly: weekOf(shift(week, -7)),
    };
  },
};

test("hàm gộp: giao hoán, kết hợp, lặp lại không đổi (400 bộ ba ngẫu nhiên mỗi nhóm)", async (t) => {
  const { Sync } = await openDevice(makeCloud(), makeTime());
  for (const [name, make] of Object.entries(generators)) {
    await t.test(name, () => {
      const r = random(2026);
      const m = (a, b) => plain(Sync.mergeItem(name, a, b));
      for (let i = 0; i < 400; i++) {
        const [a, b, c] = [make(r), make(r), make(r)];
        const ab = m(a, b);
        assert.deepEqual(m(b, a), ab, `giao hoán, lần ${i}`);
        assert.deepEqual(m(ab, c), m(a, m(b, c)), `kết hợp, lần ${i}`);
        assert.deepEqual(m(ab, ab), ab, `lặp lại, lần ${i}`);
        assert.deepEqual(m(ab, b), ab, `gộp lại bản đã có, lần ${i}`);
      }
    });
  }
});

/* ---------- 2. Nhiều thiết bị, thao tác ngẫu nhiên ---------- */
test("ba thiết bị, thao tác và mất mạng ngẫu nhiên: luôn hội tụ, không mất bài, không mất hay nhân đôi XP", async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const r = random(seed);
    const cloud = makeCloud();
    const time = makeTime();
    // Máy thứ ba sai giờ 1 tiếng, tới hoặc lui.
    const devices = [await openDevice(cloud, time), await openDevice(cloud, time), await openDevice(cloud, time.skewed(r.pick([-1, 1]) * 3600000))];
    // Mất phản hồi: máy chủ đã ghi nhưng máy khách tưởng là lỗi nên sẽ gửi lại.
    cloud.afterCommit = () => { if (!r.int(8)) throw Object.assign(new Error("unavailable"), { code: "unavailable" }); };
    const submitted = [];
    const deletedCards = new Set();
    let n = 0;
    for (let step = 0; step < 25; step++) {
      const d = r.pick(devices);
      const action = r.int(10);
      if (action < 4) {
        const id = `att_${seed}_${n++}`;
        submitted.push(id);
        d.submit(id, r.int(5));
      } else if (action === 4) d.write("profile", { dailyGoal: r.pick([10, 20, 30]), n: n++ });
      else if (action === 5) {
        const st = d.read("cards") || { v: 1, cards: {} };
        const mine = Object.keys(st.cards);
        if (mine.length && r.int(2)) { const id = r.pick(mine); delete st.cards[id]; deletedCards.add(id); } else st.cards[`u:${n++}`] = { front: "f", reps: 0, due: "2026-12-20" };
        d.write("cards", st);
      } else if (action === 6) d.goOffline();
      else if (action === 7) await d.goOnline();
      else if (action === 8) await d.runTimers();
      else await d.sync();
    }
    cloud.afterCommit = null;
    for (let round = 0; round < 3; round++) for (const d of devices) await d.goOnline();

    const view = (d) => ({ history: [...d.historyIds()], xp: d.xp(), game: d.read("game")?.by, profile: d.read("profile"), cards: Object.keys(d.read("cards")?.cards ?? {}).sort() });
    const [a, b, c] = devices.map(view);
    assert.deepEqual(b, a, `hạt giống ${seed}: máy 2 khác máy 1`);
    assert.deepEqual(c, a, `hạt giống ${seed}: máy 3 khác máy 1`);
    assert.deepEqual(a.history, [...submitted].sort(), `hạt giống ${seed}: mất hoặc thừa bài`);
    // Không giao dịch XP nào khác ngoài nộp bài, nên số bài được đếm phải đúng bằng số bài đã nộp.
    assert.equal(devices[0].Game.snapshot().stats.attempts, submitted.length, `hạt giống ${seed}: số lần làm bài sai`);
    assert.equal(a.xp, devices.reduce((sum, d) => sum + d.earned, 0), `hạt giống ${seed}: XP sai`);
    for (const id of deletedCards) assert.ok(!a.cards.includes(id), `hạt giống ${seed}: thẻ đã xóa ${id} sống lại`);
  }
});

/* ---------- 3. Tình huống cụ thể ---------- */
const pair = async (opts = {}) => {
  const cloud = makeCloud();
  const time = makeTime();
  return { cloud, time, phone: await openDevice(cloud, time, opts), laptop: await openDevice(cloud, time, opts) };
};

test("bỏ ⭐ trên một máy: máy kia cũng bỏ, và ⭐ không quay lại", async () => {
  const { phone, laptop } = await pair();
  phone.write("marks", { v: 1, items: { q1: { star: true, note: "" }, q2: { star: true, note: "" } } });
  await phone.sync();
  await laptop.sync();
  laptop.goOffline();
  laptop.write("marks", { v: 1, items: { q1: { star: true, note: "" }, q2: { star: true, note: "" }, q3: { star: true, note: "" } } });
  phone.write("marks", { v: 1, items: { q2: { star: true, note: "" } } });
  await phone.sync();
  await laptop.goOnline();
  await phone.sync();
  assert.deepEqual(Object.keys(phone.read("marks").items).sort(), ["q2", "q3"]);
  assert.deepEqual(phone.read("marks"), laptop.read("marks"));
});

test("một máy sửa thẻ trong lúc máy kia xóa chính thẻ đó: bản sửa được giữ, dù máy nào đồng bộ trước", async () => {
  for (const order of [["phone", "laptop"], ["laptop", "phone"]]) {
    const devices = await pair();
    devices.phone.write("cards", { v: 1, cards: { c1: { front: "cũ", reps: 0 } } });
    await devices.phone.sync();
    await devices.laptop.sync();
    devices.phone.goOffline();
    devices.laptop.goOffline();
    devices.phone.write("cards", { v: 1, cards: {} });
    devices.laptop.write("cards", { v: 1, cards: { c1: { front: "mới", reps: 1 } } });
    for (const name of [...order, ...order]) await devices[name].goOnline();
    assert.equal(devices.phone.read("cards").cards.c1?.front, "mới", order.join());
    assert.deepEqual(devices.phone.read("cards"), devices.laptop.read("cards"));
  }
});

test("hồ sơ: bản sửa sau thắng, dù máy nào có mạng lại trước", async () => {
  for (const order of [["phone", "laptop"], ["laptop", "phone"]]) {
    const devices = await pair();
    devices.phone.goOffline();
    devices.laptop.goOffline();
    devices.phone.write("profile", { dailyGoal: 10 });
    devices.laptop.write("profile", { dailyGoal: 30 });
    for (const name of [...order, ...order]) await devices[name].goOnline();
    for (const d of [devices.phone, devices.laptop]) assert.equal(d.read("profile").dailyGoal, 30, order.join());
  }
});

test("xóa lịch sử: bài đã xóa không sống lại từ máy kia, bài mới của máy kia vẫn còn", async () => {
  const { cloud, phone, laptop } = await pair();
  phone.submit("cu");
  await phone.sync();
  await laptop.sync();
  laptop.goOffline();
  laptop.submit("moi");
  phone.App.Store.clear();
  await phone.runTimers();
  assert.equal(cloud.value("history"), null);
  await laptop.goOnline();
  await phone.sync();
  assert.deepEqual([...laptop.historyIds()], ["moi"]);
  assert.deepEqual([...phone.historyIds()], ["moi"]);
});

test("offline: xóa lịch sử rồi làm bài mới thì bài cũ không quay lại", async () => {
  const { cloud, phone } = await pair();
  phone.submit("cu");
  await phone.sync();
  phone.goOffline();
  phone.App.Store.clear();
  phone.submit("moi");
  await phone.goOnline();
  assert.deepEqual([...phone.historyIds()], ["moi"]);
  assert.deepEqual(cloud.value("history").map((a) => a.id), ["moi"]);
});

test("dữ liệu từ bản cũ (chưa có bộ đếm theo máy): XP chung không bị tính hai lần, bài bị kẹt được đưa lên lại", async () => {
  const cloud = makeCloud();
  const time = makeTime();
  const old = { xp: 40, stats: { attempts: 1 } };
  const att = (id) => ({ id, createdAt: 1, questionIds: [], answers: {} });
  // Mây chỉ có bài của điện thoại; laptop giữ bài riêng và mốc đồng bộ MỚI hơn mây (đúng trạng thái lỗi cũ để lại).
  const put = (group, value) => cloud.docs.set(`users/hocsinh01/data/${keyOf(group)}`, { data: { v: 1, key: keyOf(group), json: JSON.stringify(value), updatedAt: 1000, deleted: false }, rev: 1 });
  put("history", [att("phone-1")]);
  put("game", old);
  const meta = { v: 1, pending: [], tombstones: [], synced: { [keyOf("history")]: 5000, [keyOf("game")]: 5000 } };
  const laptop = await openDevice(cloud, time, { storage: { [keyOf("history")]: [att("laptop-1")], [keyOf("game")]: old, labluyen_sync_meta_hocsinh01: meta } });
  const phone = await openDevice(cloud, time, { storage: { [keyOf("history")]: [att("phone-1")], [keyOf("game")]: old } });
  assert.deepEqual([...phone.historyIds()], ["laptop-1", "phone-1"]);
  assert.equal(phone.xp(), 40);
  const earned = laptop.submit("l2") + phone.submit("p2");
  for (const d of [laptop, phone, laptop]) await d.sync();
  assert.deepEqual([laptop.xp(), phone.xp()], [40 + earned, 40 + earned]);
});

test("câu sai trên máy kia vẫn vào sổ tay, dù máy này đã xử lý một bài mới hơn", async () => {
  const { phone, laptop } = await pair({ scripts: ["p7.js"] });
  const [q1, q2] = [...phone.App.bankById.values()].filter((q) => q.type === "multiple_choice").map((q) => q.id);
  const wrong = (qid) => ({ questionIds: [qid], answers: { [qid]: "đáp án sai" } });
  laptop.goOffline();
  laptop.submit("laptop-1", 0, wrong(q1)); // chưa mở sổ tay nên chưa được xử lý
  phone.submit("phone-1", 0, wrong(q2));
  phone.P7.Mistakes.sync();
  await phone.sync();
  await laptop.goOnline();
  await phone.sync();
  for (const d of [laptop, phone, laptop, phone]) { d.P7.Mistakes.sync(); await d.sync(); }
  for (const d of [phone, laptop]) {
    const { items } = d.read("mistakes");
    assert.deepEqual([items[q1]?.wrongCount, items[q2]?.wrongCount], [1, 1]);
  }
});

test("bộ nhớ máy đầy khi nhận dữ liệu về: không hiểu nhầm thành lệnh xóa", async () => {
  const { cloud, phone, laptop } = await pair();
  phone.submit("phone-1");
  await phone.sync();
  const proto = Object.getPrototypeOf(laptop.storage);
  const realSet = proto.setItem;
  proto.setItem = function (k, v) { if (k === keyOf("history")) throw new Error("QuotaExceededError"); return realSet.call(this, k, v); };
  await laptop.sync();
  assert.deepEqual([...laptop.historyIds()], []);
  proto.setItem = realSet;
  laptop.submit("laptop-1");
  await laptop.sync();
  assert.deepEqual(cloud.value("history").map((a) => a.id).sort(), ["laptop-1", "phone-1"]);
});

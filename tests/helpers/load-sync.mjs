// Mô phỏng nhiều thiết bị cùng một tài khoản, dùng chung một Firestore giả trong bộ nhớ.
// Mỗi thiết bị chạy NGUYÊN VĂN app.js + sync.js + game.js trong một node:vm riêng (cùng thứ tự như index.html).
// Không gọi mạng. Firestore giả KHÔNG kiểm firestore.rules và không có cache offline của SDK thật.
import { createContext, runFile, DATA_FILES } from "./load-app.mjs";

export const UID = "hocsinh01";
export const keyOf = (group) => `labluyen_${group}_${UID}`;
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const tick = () => new Promise((r) => setImmediate(r));

/** Firestore giả: đường dẫn users/<uid>/data/<khóa> → { data, rev }. */
export function makeCloud() {
  const docs = new Map();
  let rev = 0;
  const cloud = {
    docs,
    writes: [],
    /** Chạy trước khi một lệnh ghi được máy chủ nhận: async (id) => {} — dùng để chen sự kiện vào giữa. */
    beforeWrite: null,
    /** Chạy sau khi máy chủ đã nhận: ném lỗi ở đây = đã ghi xong nhưng máy khách không nhận được phản hồi. */
    afterCommit: null,
    /** Giá trị đã giải mã đang nằm trên đám mây (null nếu chưa có / đã xóa). */
    value(group) {
      const row = docs.get(`users/${UID}/data/${keyOf(group)}`);
      return row && !row.data.deleted ? JSON.parse(row.data.json) : null;
    },
    connect(isOnline) {
      const net = async () => {
        await tick();
        if (!isOnline()) throw Object.assign(new Error("unavailable"), { code: "unavailable" });
      };
      const commit = (path, data) => {
        docs.set(path, { data: clone(data), rev: ++rev });
        cloud.writes.push({ path, updatedAt: data.updatedAt });
      };
      const snapOf = (path) => {
        const row = docs.get(path);
        const data = row && clone(row.data);
        return { id: path.split("/").pop(), exists: !!row, data: () => data };
      };
      const docRef = (path) => ({
        path,
        id: path.split("/").pop(),
        collection: (name) => colRef(`${path}/${name}`),
        async get() { await net(); return snapOf(path); },
        async set(data) {
          const sent = clone(data); // nội dung chốt tại lúc gọi set(), như SDK thật
          await net();
          if (cloud.beforeWrite) await cloud.beforeWrite(path.split("/").pop());
          commit(path, sent);
        },
      });
      const colRef = (path) => ({
        doc: (id) => docRef(`${path}/${id}`),
        async get() {
          await net();
          const rows = [...docs.keys()].filter((p) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes("/")).map(snapOf);
          return { docs: rows, size: rows.length, empty: !rows.length, forEach: (fn) => rows.forEach(fn) };
        },
      });
      return {
        collection: colRef,
        // Khóa lạc quan: tài liệu đã đọc mà bị máy khác sửa trước khi commit thì chạy lại từ đầu (tối đa 5 lần).
        async runTransaction(fn) {
          for (let attempt = 0; attempt < 5; attempt++) {
            const seen = new Map();
            const puts = [];
            const tx = {
              async get(ref) {
                if (puts.length) throw new Error("Transaction: phải đọc xong rồi mới ghi");
                await net();
                seen.set(ref.path, docs.get(ref.path)?.rev ?? 0);
                return snapOf(ref.path);
              },
              set(ref, data) { puts.push([ref.path, clone(data)]); return tx; },
            };
            const result = await fn(tx);
            await net();
            if (cloud.beforeWrite) for (const [path] of puts) await cloud.beforeWrite(path.split("/").pop());
            if ([...seen].every(([path, r]) => (docs.get(path)?.rev ?? 0) === r)) {
              puts.forEach(([path, data]) => commit(path, data));
              if (cloud.afterCommit) await cloud.afterCommit();
              return result;
            }
          }
          throw Object.assign(new Error("aborted"), { code: "aborted" });
        },
      };
    },
  };
  return cloud;
}

/** Đồng hồ dùng chung cho các thiết bị; dùng skewed() khi test cần một máy sai giờ. */
export function makeTime(startIso = "2026-12-20T09:00:00") {
  const time = { now: new Date(startIso).getTime(), advance(ms) { time.now += ms; } };
  /** Đồng hồ của một máy chạy lệch so với giờ chung (ms). */
  time.skewed = (ms) => ({ advance: time.advance, get now() { return time.now + ms; }, Date: class extends Date {
    constructor(...args) { if (args.length) super(...args); else super(time.now + ms); }
    static now() { return time.now + ms; }
  } });
  time.Date = class extends Date {
    constructor(...args) { if (args.length) super(...args); else super(time.now); }
    static now() { return time.now; }
  };
  return time;
}

// sync.js vá Storage.prototype, nên cần một lớp Storage thật thay vì object thường. Mỗi thiết bị một lớp riêng.
const makeStorageClass = () => class Storage {
  #m = new Map();
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { return this.#m.has(String(k)) ? this.#m.get(String(k)) : null; }
  setItem(k, v) { this.#m.set(String(k), String(v)); }
  removeItem(k) { this.#m.delete(String(k)); }
  clear() { this.#m.clear(); }
};

/** Mở ứng dụng trên một thiết bị đã đăng nhập. Hẹn giờ (debounce) chỉ chạy khi test gọi sync()/runTimers(). */
export async function openDevice(cloud, time, { online = true, storage = {}, scripts = [] } = {}) {
  const Storage = makeStorageClass();
  const navigator = { userAgent: "node", onLine: online };
  const timers = new Map();
  let timerId = 0;
  const local = new Storage();
  Object.entries(storage).forEach(([k, v]) => local.setItem(k, typeof v === "string" ? v : JSON.stringify(v)));
  const ctx = createContext({
    Date: time.Date,
    TextEncoder,
    Storage,
    localStorage: local,
    MutationObserver: class { observe() {} disconnect() {} },
    sessionStorage: new Storage(),
    navigator,
    setTimeout: (fn) => { timers.set(++timerId, fn); return timerId; },
    clearTimeout: (id) => void timers.delete(id),
    Auth: { enabled: true, user: { uid: UID, name: "Tester" }, onChange() {}, init() {}, signOut() {} },
    firebase: { firestore: () => db },
  });
  const db = cloud.connect(() => navigator.onLine);
  DATA_FILES.forEach((f) => runFile(ctx, f));
  ["app.js", "sync.js", "game.js", ...scripts].forEach((f) => runFile(ctx, f));

  const { LabApp: App, LabSync: Sync, LabGame: Game } = ctx.window;
  const settle = async () => { for (let i = 0; i < 60; i++) await tick(); };
  const runTimers = async () => {
    for (let round = 0; round < 10 && timers.size; round++) {
      const due = [...timers.values()];
      timers.clear();
      time.advance(1200);
      due.forEach((fn) => fn());
      await settle();
    }
  };
  const device = {
    App, Sync, Game,
    P7: ctx.window.LabP7,
    /** Tổng XP máy này đã tự kiếm. */
    earned: 0,
    storage: ctx.localStorage,
    settle,
    runTimers,
    /** Đồng bộ trọn một lượt (kéo → đẩy → các lượt hẹn lại), như khi vừa có mạng trở lại. */
    async sync() { time.advance(1000); await Sync.now(); await settle(); await runTimers(); },
    goOffline() { navigator.onLine = false; },
    async goOnline() { navigator.onLine = true; await device.sync(); },
    read: (group) => JSON.parse(ctx.localStorage.getItem(keyOf(group)) ?? "null"),
    write(group, value) { time.advance(1000); ctx.localStorage.setItem(keyOf(group), JSON.stringify(value)); },
    /** Nộp một bài luyện tập 5 câu qua đúng đường của ứng dụng; trả về số XP được cộng. */
    submit(id, correct = 3, extra = {}) {
      time.advance(1000);
      const attempt = { id, type: "practice", title: `Bài ${id}`, createdAt: time.now, total: 5, correct, accuracy: correct * 20, answers: { q1: "A" }, questionIds: ["q1"], ...extra };
      App.Store.add(attempt);
      const { xp } = Game.award(attempt);
      device.earned += xp;
      return xp;
    },
    historyIds: () => App.Store.list().map((a) => a.id).sort(),
    xp: () => Game.snapshot().xp,
  };
  await settle();
  await runTimers();
  return device;
}

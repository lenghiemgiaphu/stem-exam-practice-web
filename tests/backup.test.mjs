import test from "node:test";
import assert from "node:assert/strict";
import { loadP7 } from "./helpers/load-p7.mjs";

const seed = (storage) => {
  storage.setItem("labluyen_history_guest", JSON.stringify([{ id: "a1", createdAt: 5, answers: {}, questionIds: [] }, { id: "a2", createdAt: 9, answers: {}, questionIds: [] }]));
  storage.setItem("labluyen_game_guest", JSON.stringify({ xp: 500, streak: { current: 3, best: 9, lastDay: "2025-03-02" }, days: ["2025-03-02"], badges: { "first-step": 100 }, stats: { attempts: 2, subjects: ["Math"] } }));
  storage.setItem("labluyen_mistakes_guest", JSON.stringify({ v: 1, items: { q1: { mastered: false, streak: 0, note: "", lastWrongAt: 5, wrongCount: 2 } }, syncedAt: 9 }));
  storage.setItem("labluyen_theme", "dark");
  storage.setItem("labluyen_live_pid_123456", "SECRET"); // không được xuất
  storage.setItem("labluyen_anon_id", "anon_x");
};

test("xuất → xóa → nhập (Thay thế) khôi phục đủ; không xuất khóa Live/anon", async () => {
  const a = loadP7(["p7.js", "backup.js"]);
  seed(a.storage);
  const text = await a.P.Backup.build();
  const j = JSON.parse(text);
  assert.equal(j.app, "labluyen");
  assert.ok(!Object.keys(j.data).some((k) => /live|anon/.test(k)));
  assert.ok(!text.includes("SECRET"));

  const b = loadP7(["p7.js", "backup.js"], { uid: "guest" });
  const r = await b.P.Backup.validate(text);
  assert.ok(r.ok, r.error);
  assert.equal(r.summary.attempts, 2);
  assert.equal(r.summary.xp, 500);
  assert.equal(r.summary.mistakes, 1);
  assert.equal(b.P.Backup.apply(r, "replace").ok, true);
  assert.equal(JSON.parse(b.storage.getItem("labluyen_game_guest")).xp, 500);
  assert.equal(JSON.parse(b.storage.getItem("labluyen_history_guest")).length, 2);
  assert.equal(b.storage.getItem("labluyen_theme"), "dark");
  // hoàn tác về trạng thái trống
  assert.equal(b.P.Backup.undo(), true);
  assert.equal(b.storage.getItem("labluyen_game_guest"), null);
});

test("Gộp: hợp attempt theo id, XP lớn hơn, chuỗi tốt nhất, hợp sổ tay", async () => {
  const src = loadP7(["p7.js", "backup.js"]);
  seed(src.storage);
  const text = await src.P.Backup.build();
  const dst = loadP7(["p7.js", "backup.js"]);
  dst.storage.setItem("labluyen_history_guest", JSON.stringify([{ id: "a2", createdAt: 9 }, { id: "a3", createdAt: 20 }]));
  dst.storage.setItem("labluyen_game_guest", JSON.stringify({ xp: 800, streak: { current: 1, best: 2, lastDay: "2025-03-03" }, days: [], badges: { streak: 1 }, stats: { attempts: 1, subjects: ["Physics"] } }));
  dst.storage.setItem("labluyen_mistakes_guest", JSON.stringify({ v: 1, items: { q2: { mastered: true, streak: 2, note: "", lastWrongAt: 3, wrongCount: 1 } }, syncedAt: 3 }));
  const r = await dst.P.Backup.validate(text);
  dst.P.Backup.apply(r, "merge");
  const h = JSON.parse(dst.storage.getItem("labluyen_history_guest"));
  assert.deepEqual(h.map((x) => x.id), ["a3", "a2", "a1"]);
  const g = JSON.parse(dst.storage.getItem("labluyen_game_guest"));
  assert.equal(g.xp, 800); assert.equal(g.streak.best, 9); assert.equal(g.streak.current, 1);
  assert.deepEqual(g.stats.subjects.sort(), ["Math", "Physics"]);
  assert.ok(g.badges["first-step"] && g.badges.streak);
  const m = JSON.parse(dst.storage.getItem("labluyen_mistakes_guest"));
  assert.deepEqual(Object.keys(m.items).sort(), ["q1", "q2"]);
});

test("tệp hỏng/độc bị từ chối, không làm hỏng dữ liệu", async () => {
  const { P, storage } = loadP7(["p7.js", "backup.js"]);
  seed(storage);
  const before = JSON.stringify([...storage._map]);
  const good = JSON.parse(await P.Backup.build());
  const tamper = { ...good, data: { ...good.data, labluyen_game_guest: JSON.stringify({ xp: 999999 }) } };
  assert.equal((await P.Backup.validate(JSON.stringify(tamper))).ok, false, "checksum sai");
  assert.equal((await P.Backup.validate("{không phải json")).ok, false);
  assert.equal((await P.Backup.validate(JSON.stringify({ app: "khac", v: 1, data: {} }))).ok, false);
  assert.equal((await P.Backup.validate("x".repeat(5 * 1024 * 1024 + 1))).ok, false);
  // prototype pollution (checksum hợp lệ do kẻ tấn công tự tính)
  const evilData = { labluyen_marks_guest: '{"v":1,"items":{"__proto__":{"star":true}}}' };
  const evil = { app: "labluyen", v: 1, exportedAt: "x", sourceUid: "guest", data: evilData, checksum: await P.Backup.checksum(JSON.stringify(evilData)) };
  const r = await P.Backup.validate(JSON.stringify(evil));
  assert.equal(r.ok, false);
  assert.equal({}.star, undefined);
  // khóa lạ bị bỏ qua
  const d2 = { labluyen_game_guest: '{"xp":5}', labluyen_secret_guest: '"x"', "labluyen_live_pid_1": '"y"' };
  const ok = { app: "labluyen", v: 1, exportedAt: "x", sourceUid: "guest", data: d2, checksum: await P.Backup.checksum(JSON.stringify(d2)) };
  const r2 = await P.Backup.validate(JSON.stringify(ok));
  assert.ok(r2.ok); assert.deepEqual(Object.keys(r2.items), ["game"]);
  assert.equal(JSON.stringify([...storage._map]), before, "dữ liệu cũ nguyên vẹn");
});

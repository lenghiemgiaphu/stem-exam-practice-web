// P9.2 — xóa dữ liệu thống kê: đủ 5 bảng, đúng người, đứt giữa chừng thì gọi lại xóa nốt được.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { importTs } from "./helpers/load-ts.mjs";
import { ROOT } from "./helpers/load-app.mjs";

const { eraseLearner, LEARNER_TABLES } = await importTs(["lib/analytics/erase.ts"]);

function fakeDb(failOn = {}) {
  const rows = Object.fromEntries(LEARNER_TABLES.map((t) => [t, [{ user_id: "a" }, { user_id: "a" }, { user_id: "b" }]]));
  return {
    rows,
    from: (table) => ({
      delete: () => ({
        eq: async (column, value) => {
          if (failOn[table]) return { count: null, error: { message: "mất kết nối" } };
          const before = rows[table].length;
          rows[table] = rows[table].filter((r) => r[column] !== value);
          return { count: before - rows[table].length, error: null };
        },
      }),
    }),
  };
}

test("xóa sạch người yêu cầu ở mọi bảng, không đụng người khác, trả số hàng", async () => {
  const db = fakeDb();
  const res = await eraseLearner(db, "a");
  assert.deepEqual(res, { ok: true, deleted: Object.fromEntries(LEARNER_TABLES.map((t) => [t, 2])) });
  for (const t of LEARNER_TABLES) assert.deepEqual(db.rows[t], [{ user_id: "b" }], t);
});

test("lỗi giữa chừng được báo (không báo thành công giả); gọi lại xóa nốt", async () => {
  const fail = { study_sessions: true };
  const db = fakeDb(fail);
  const first = await eraseLearner(db, "a");
  assert.equal(first.ok, false);
  assert.equal(first.failedTable, "study_sessions");
  delete fail.study_sessions;
  assert.equal((await eraseLearner(db, "a")).ok, true);
  for (const t of LEARNER_TABLES) assert.deepEqual(db.rows[t], [{ user_id: "b" }], t);
  await assert.rejects(eraseLearner(db, ""));
});

test("danh sách bảng khớp mọi bảng có user_id trong migration", () => {
  const sql = fs.readFileSync(path.join(ROOT, "supabase/migrations/001_analytics_schema.sql"), "utf8");
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+) \(([\s\S]*?)\n\);/g)].filter((m) => /\buser_id\b/.test(m[2])).map((m) => m[1]);
  assert.deepEqual([...LEARNER_TABLES].sort(), tables.sort());
});

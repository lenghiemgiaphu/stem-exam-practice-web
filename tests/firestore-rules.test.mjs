// Kiểm tra tĩnh: danh sách khóa được ghi trong firestore.rules phải khớp các nhóm mà public/sync.js đồng bộ.
// (Hành vi của rules đã chạy thật trên Firestore Emulator, xem docs/CHANGELOG-P17.md; bộ test này không cần Java.)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./helpers/load-app.mjs";

const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
test("firestore.rules cho ghi đúng các nhóm mà sync.js đồng bộ, mỗi nhóm một tài liệu", () => {
  const groups = /SYNC_RE = \/\^labluyen_\(([a-z_|]+)\)_/.exec(read("public/sync.js"))[1].split("|").sort();
  const rules = read("firestore.rules");
  assert.deepEqual([...rules.matchAll(/'labluyen_([a-z_]+)_' \+ uid/g)].map((m) => m[1]).sort(), groups);
  assert.match(rules, /allow create, update: if signedInAs\(uid\) && ownKey\(uid, key\) && validPayload\(key\);/);
});

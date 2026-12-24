// audit:security chỉ bỏ qua đúng khóa Firebase web trong public/config.js; mọi khóa Google khác vẫn là lỗi.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "./helpers/load-app.mjs";

const FAKE = "AI" + "za" + "x".repeat(35); // khóa giả, ghép chuỗi để không bị chính công cụ quét nhận nhầm
const firebase = `firebase: { apiKey: "${FAKE}", authDomain: "demo.firebaseapp.com", projectId: "demo" }`;

function audit(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-"));
  try {
    fs.mkdirSync(path.join(dir, "public"));
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, "public", name), text);
    return spawnSync(process.execPath, [path.join(ROOT, "scripts/audit-security.mjs")], { cwd: dir, encoding: "utf8" }).status;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("cho phép khóa Firebase web trong khối firebase của config.js", () => {
  assert.equal(audit({ "config.js": `const config = { ${firebase} };` }), 0);
});

test("vẫn chặn khóa Google ở nơi khác", () => {
  assert.equal(audit({ "config.js": `const config = { ${firebase}, gemini: { apiKey: "${FAKE}" } };` }), 1, "khóa thứ hai trong config.js");
  assert.equal(audit({ "config.js": `const config = { firebase: { apiKey: "${FAKE}" } };` }), 1, "khối firebase không có authDomain");
  assert.equal(audit({ "app.js": `const c = { ${firebase} };` }), 1, "tệp khác config.js");
});

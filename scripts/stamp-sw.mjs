// Đóng dấu phiên bản cho public/sw.js theo NỘI DUNG các tệp trong PRECACHE (không dùng thời gian, nên build lặp lại cho cùng kết quả).
// Có tệp nào đổi → VERSION đổi → trình duyệt thấy sw.js khác byte → cài bản mới → hiện toast "Có bản mới – Làm mới".
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const pub = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");
const swPath = path.join(pub, "sw.js");
const sw = fs.readFileSync(swPath, "utf8");
const m = sw.match(/const PRECACHE = (\[[^\]]*\]);/);
if (!m) throw new Error("Không đọc được PRECACHE trong public/sw.js");
const list = JSON.parse(m[1]);
const hash = crypto.createHash("sha1");
const missing = [];
for (const u of list) {
  const f = path.join(pub, u);
  if (!fs.existsSync(f)) { missing.push(u); continue; }
  hash.update(u).update(fs.readFileSync(f));
}
const version = hash.digest("hex").slice(0, 10);
fs.writeFileSync(swPath, sw.replace(/const VERSION = "[^"]*";/, `const VERSION = "${version}";`));
console.log(`sw.js VERSION = ${version} (${list.length - missing.length}/${list.length} tệp)${missing.length ? ` — thiếu: ${missing.join(", ")}` : ""}`);

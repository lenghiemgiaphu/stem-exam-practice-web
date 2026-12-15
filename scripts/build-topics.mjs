// Sinh lib/ai/topics.generated.ts: danh sách chuyên đề theo môn từ ngân hàng câu hỏi (public/data*.js).
// Server (/api/ai-plan) chỉ chấp nhận tên chuyên đề nằm trong danh sách này → chống prompt-injection bằng chuỗi tự do.
// Chạy: node scripts/build-topics.mjs         (ghi tệp)
//       node scripts/build-topics.mjs --check (thoát mã 1 nếu tệp đã lỗi thời — dùng trong CI/test)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadData } from "../tests/helpers/load-app.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "lib/ai/topics.generated.ts");
const { get } = loadData();
const bank = get("questionBank");
const bySubject = {};
for (const q of bank) {
  if (!q.subject || !q.topic || q.aiQuiz) continue;
  (bySubject[q.subject] = bySubject[q.subject] || new Set()).add(String(q.topic));
}
const sorted = Object.fromEntries(
  Object.keys(bySubject).sort().map((s) => [s, [...bySubject[s]].sort((a, b) => a.localeCompare(b, "vi"))]),
);
const src = `// TỆP SINH TỰ ĐỘNG bởi scripts/build-topics.mjs — đừng sửa tay. Chạy: node scripts/build-topics.mjs
export const TOPICS_BY_SUBJECT: Record<string, string[]> = ${JSON.stringify(sorted, null, 2)}
`;
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (cur !== src) {
    console.error("lib/ai/topics.generated.ts đã lỗi thời. Chạy: node scripts/build-topics.mjs");
    process.exit(1);
  }
  console.log("topics.generated.ts khớp ngân hàng câu hỏi.");
} else {
  fs.writeFileSync(out, src);
  console.log(`Đã ghi ${path.relative(root, out)} (${Object.values(sorted).reduce((n, a) => n + a.length, 0)} chuyên đề, ${Object.keys(sorted).length} môn).`);
}

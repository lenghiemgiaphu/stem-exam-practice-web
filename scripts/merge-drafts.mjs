#!/usr/bin/env node
// Chuyển các câu hỏi ĐÃ DUYỆT (reviewStatus: "reviewed") từ content-drafts/ thành tệp dữ liệu của ứng dụng (public/data-reviewed.js).
//   node scripts/merge-drafts.mjs [--dir=content-drafts] [--out=public/data-reviewed.js] [--dry-run] [--stdout] [--no-topics]
// QUY TẮC CỨNG: câu "draft" KHÔNG BAO GIỜ được đưa vào (không có cờ nào để bỏ qua). Câu "reviewed" phải có reviewedBy + reviewedAt.
// Tệp sinh ra là JS ĐỒNG BỘ nạp lúc khởi động → phải cân nhắc với ngân sách `pnpm perf:js` (xem docs/CONTENT-GUIDE.md).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadApp } from "../tests/helpers/load-app.mjs";
import { validateBank } from "./lib/question-validator.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : def; };
const DIR = path.resolve(ROOT, opt("dir", "content-drafts"));
const OUT = path.resolve(ROOT, opt("out", "public/data-reviewed.js"));
const META = ["reviewStatus", "author", "source", "reviewedBy", "reviewedAt", "createdAt", "note"];

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".json") && !e.name.startsWith("_") ? [path.join(d, e.name)] : []));
const all = walk(DIR).map((f) => ({ f, q: JSON.parse(fs.readFileSync(f, "utf8")) }));
const reviewed = all.filter((x) => x.q.reviewStatus === "reviewed");
const skipped = all.length - reviewed.length;
const fail = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };

console.log(`Đọc ${all.length} câu từ ${path.relative(ROOT, DIR)}: ${reviewed.length} "reviewed", ${skipped} chưa duyệt (bị bỏ qua).`);
if (!reviewed.length) { console.log("Không có câu nào đã duyệt → không ghi gì."); process.exit(0); }

for (const { f, q } of reviewed) {
  if (!String(q.reviewedBy || "").trim()) fail(`${path.relative(ROOT, f)}: câu "reviewed" phải có reviewedBy (tên giáo viên duyệt).`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(q.reviewedAt || ""))) fail(`${path.relative(ROOT, f)}: câu "reviewed" phải có reviewedAt dạng YYYY-MM-DD.`);
}

// ---- kiểm định cùng bộ luật với ngân hàng chính: ngân hàng hiện có + câu mới ----
const { get, ctx } = loadApp();
const bank = get("questionBank");
const have = new Set(bank.map((q) => q.id));
const dupInBank = reviewed.filter((x) => have.has(x.q.id));
if (dupInBank.length) fail(`id đã có trong ngân hàng: ${dupInBank.map((x) => x.q.id).join(", ")}`);
const vctx = { subjects: new Set(Object.keys(get("SUBJECTS"))), passageIds: new Set(get("passageBank").map((p) => p.passageId)), gradeQuestion: ctx.window.LabApp.gradeQuestion };
const clean = reviewed.map(({ q }) => Object.fromEntries(Object.entries(q).filter(([k]) => !META.includes(k))));
const res = validateBank([...bank, ...clean], vctx);
const newIds = new Set(clean.map((q) => q.id));
const mine = (x) => String(x.id).split(" ~ ").some((i) => newIds.has(i));
const errors = res.errors.filter((x) => newIds.has(x.id) || x.code === "id-dup" || mine(x));
const warns = res.warnings.filter(mine);
if (errors.length) { errors.forEach((e) => console.error(`  [${e.code}] ${e.id}: ${e.msg}`)); fail(`${errors.length} lỗi kiểm định → KHÔNG ghi tệp.`); }
warns.forEach((w) => console.warn(`  ⚠ [${w.code}] ${w.id}: ${w.msg}`));

// ---- sinh mã theo đúng phong cách data-extra.js / data-math.js (helper mc/tf/sa/dd) ----
const J = (v) => JSON.stringify(v);
function emit(q) {
  const head = `${J(q.id)}, ${q.grade}, ${J(q.subject)}, ${J(q.topic)}, ${J(q.questionText)}`;
  let call;
  if (q.type === "multiple_choice") call = `mc(${head}, ${J(["A", "B", "C", "D"].map((k) => q.options[k]))}, ${J(q.correctAnswer)}, ${J(q.explanation)})`;
  else if (q.type === "true_false") call = `tf(${head}, ${J(q.statements.map((s) => [s.text, s.isTrue]))}, ${J(q.explanation)})`;
  else if (q.type === "short_answer") call = `sa(${head}, ${J(q.correctAnswer)}, ${J(q.explanation)}, ${J(q.acceptedAnswers || [])})`;
  else if (q.type === "drag_drop") call = `dd(${head}, ${J(q.slots.map((s) => [s.prompt, s.answer]))}, ${J(q.distractors || [])}, ${J(q.explanation)})`;
  else throw new Error(`loại không hỗ trợ: ${q.type}`);
  const extra = { difficulty: q.difficulty, ...(q.passageId ? { passageId: q.passageId } : {}), ...(q.blank ? { blank: q.blank } : {}) };
  return `  Object.assign(${call}, ${J(extra)})`;
}
const src = `/* TỆP SINH TỰ ĐỘNG bởi scripts/merge-drafts.mjs — KHÔNG sửa tay (sửa ở content-drafts/ rồi chạy lại).
 * Chỉ gồm câu hỏi đã được giáo viên duyệt. Nạp sau data-english.js; dùng lại mc/tf/sa/dd và questionBank. */
questionBank.push(
${clean.map(emit).join(",\n")},
);
`;

if (args.includes("--stdout")) { console.log(src); process.exit(0); }
if (args.includes("--dry-run")) { console.log(`(dry-run) sẽ ghi ${clean.length} câu vào ${path.relative(ROOT, OUT)} (${src.length} ký tự).`); process.exit(0); }
fs.writeFileSync(OUT, src);
console.log(`✓ Đã ghi ${clean.length} câu vào ${path.relative(ROOT, OUT)}.`);
if (!args.includes("--no-topics")) { execFileSync(process.execPath, [path.join(ROOT, "scripts/build-topics.mjs")], { stdio: "inherit" }); }
const rel = path.relative(ROOT, OUT);
console.log(`\nBẮT BUỘC làm tiếp (tệp này là JS ĐỒNG BỘ — tăng JS ban đầu):
  1. public/index.html: thêm  <script src="${path.basename(rel)}"></script>  ngay SAU data-english.js
  2. public/sw.js: thêm "/${path.basename(rel)}" vào PRECACHE, rồi  pnpm stamp:sw
  3. pnpm topics:build (đã chạy trừ khi --no-topics) · pnpm coverage · pnpm validate:questions · pnpm test
  4. pnpm perf:js — kiểm ngân sách (≤ 200 KB; mục tiêu ≤ 160 KB). Nếu vượt: cân nhắc nạp dữ liệu muộn (xem docs/CONTENT-GUIDE.md).`);

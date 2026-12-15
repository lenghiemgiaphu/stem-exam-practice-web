#!/usr/bin/env node
// Kiểm định toàn bộ ngân hàng câu hỏi (public/data*.js). Lỗi → thoát mã 1 (CI đỏ); cảnh báo → chỉ in ra.
// Chạy: node scripts/validate-questions.mjs [--json] [--quiet] [--file=đường-dẫn.json]   (hoặc: pnpm validate:questions)
// --file: kiểm định một tệp JSON (mảng câu hỏi hoặc một câu) mà KHÔNG nạp vào ứng dụng.
// --dir:  kiểm định mọi *.json trong một thư mục (vd. content-drafts): thêm kiểm tra reviewStatus/author/source và va chạm id với ngân hàng chính.
import fs from "node:fs";
import path from "node:path";
import { loadApp } from "../tests/helpers/load-app.mjs";
import { validateBank } from "./lib/question-validator.mjs";

const args = process.argv.slice(2);
const { get, ctx } = loadApp();
const App = ctx.window.LabApp;
const bank = get("questionBank");
const subjects = new Set(Object.keys(get("SUBJECTS")));
const passageIds = new Set(get("passageBank").map((p) => p.passageId));
const ctxV = { subjects, passageIds, gradeQuestion: App.gradeQuestion };

let questions = bank;
const fileArg = args.find((a) => a.startsWith("--file="));
const dirArg = args.find((a) => a.startsWith("--dir="));
const extraErrors = [];
if (fileArg) {
  const raw = JSON.parse(fs.readFileSync(fileArg.slice(7), "utf8"));
  questions = Array.isArray(raw) ? raw : [raw];
}
if (dirArg) {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".json") && !e.name.startsWith("_") ? [path.join(d, e.name)] : []));
  const bankIds = new Set(bank.map((q) => q.id));
  questions = walk(dirArg.slice(6)).map((f) => {
    const q = JSON.parse(fs.readFileSync(f, "utf8"));
    const rel = path.relative(process.cwd(), f);
    if (!["draft", "reviewed"].includes(q.reviewStatus)) extraErrors.push({ id: q.id, code: "draft-status", msg: `${rel}: reviewStatus phải là "draft" hoặc "reviewed"` });
    if (!q.author || !String(q.author).trim()) extraErrors.push({ id: q.id, code: "draft-author", msg: `${rel}: thiếu author` });
    if (!q.source || !String(q.source).trim()) extraErrors.push({ id: q.id, code: "draft-source", msg: `${rel}: thiếu source` });
    if (bankIds.has(q.id)) extraErrors.push({ id: q.id, code: "id-in-bank", msg: `${rel}: id đã tồn tại trong ngân hàng chính` });
    if (path.basename(f, ".json") !== q.id) extraErrors.push({ id: q.id, code: "draft-filename", msg: `${rel}: tên tệp phải trùng id` });
    return q;
  });
}
const res = validateBank(questions, ctxV);
res.errors.push(...extraErrors);

// Đề thi tham chiếu câu có thật không (chỉ khi kiểm định ngân hàng chính)
if (!fileArg && !dirArg) {
  const ids = new Set(bank.map((q) => q.id));
  for (const e of get("mockExams")) {
    for (const item of e.questions || []) {
      const id = typeof item === "string" ? item : item && item.id;
      if (id && !ids.has(id)) res.errors.push({ id: e.examId, code: "exam-ref", msg: `đề tham chiếu câu không tồn tại: ${id}` });
    }
  }
}

if (args.includes("--json")) {
  console.log(JSON.stringify({ total: questions.length, errors: res.errors, warnings: res.warnings }, null, 2));
} else {
  const group = (list) => list.reduce((m, x) => ((m[x.code] = (m[x.code] || [])).push(x), m), {});
  console.log(`Kiểm định ${questions.length} câu hỏi${fileArg || dirArg ? ` (${(fileArg || dirArg).split("=")[1]})` : ""}.`);
  const show = (title, list, max) => {
    if (!list.length) return;
    console.log(`\n${title} (${list.length}):`);
    for (const [code, items] of Object.entries(group(list))) {
      console.log(`  [${code}] ×${items.length}`);
      items.slice(0, max).forEach((x) => console.log(`     ${x.id}: ${x.msg}`));
      if (items.length > max) console.log(`     … và ${items.length - max} mục nữa (dùng --json để xem đủ)`);
    }
  };
  show("LỖI", res.errors, 50);
  if (!args.includes("--quiet")) show("CẢNH BÁO", res.warnings, 8);
  console.log(`\nKết quả: ${res.errors.length} lỗi, ${res.warnings.length} cảnh báo.`);
}
process.exit(res.errors.length ? 1 : 0);

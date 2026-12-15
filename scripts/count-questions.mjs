// Đếm số liệu thật từ mã nguồn: câu hỏi theo môn/loại/lớp, đề thi, route, khóa localStorage.
// Chạy: node scripts/count-questions.mjs [--json]
import fs from "node:fs";
import path from "node:path";
import { loadData, PUB } from "../tests/helpers/load-app.mjs";

const { get } = loadData();
const bank = get("questionBank");
const exams = get("mockExams");
const tally = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});

const out = {
  totalQuestions: bank.length,
  bySubject: tally(bank, (q) => q.subject),
  byType: tally(bank, (q) => q.type),
  byGrade: tally(bank, (q) => q.grade),
  bySubjectType: tally(bank, (q) => `${q.subject}/${q.type}`),
  topics: new Set(bank.map((q) => `${q.subject}|${q.grade}|${q.topic}`)).size,
  exams: exams.map((e) => ({ examId: e.examId, title: e.title, subject: e.subject, kind: e.kind, questions: (e.questions || []).length })),
};

// Route: đọc từ router trong app.js
const app = fs.readFileSync(path.join(PUB, "app.js"), "utf8");
const routeSrc = app.slice(app.indexOf("function route()"), app.indexOf("Events", app.indexOf("function route()")));
out.routes = [...new Set([...routeSrc.matchAll(/case "([a-z-]*)":/g)].map((m) => m[1]))].sort();
// Khóa localStorage: quét labluyen_* trong public/*.js
const keys = new Set();
for (const f of fs.readdirSync(PUB).filter((x) => x.endsWith(".js"))) {
  const s = fs.readFileSync(path.join(PUB, f), "utf8");
  for (const m of s.matchAll(/labluyen_[a-z0-9_]+/g)) keys.add(m[0].replace(/_$/, "_<…>"));
}
out.localStorageKeys = [...keys].sort();

if (process.argv.includes("--json")) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`Tổng số câu hỏi: ${out.totalQuestions} (${out.topics} chuyên đề)`);
  console.log("Theo môn:", out.bySubject);
  console.log("Theo loại:", out.byType);
  console.log("Theo lớp:", out.byGrade);
  console.log(`Đề thi: ${out.exams.length}`);
  out.exams.forEach((e) => console.log(`  - ${e.examId} · ${e.title} · ${e.subject} · ${e.kind} · ${e.questions} câu`));
  console.log("Route (case trong app.js):", out.routes.join(", "));
  console.log("Khóa localStorage:", out.localStorageKeys.join(", "));
}

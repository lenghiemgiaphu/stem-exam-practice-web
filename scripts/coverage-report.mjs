#!/usr/bin/env node
// Sinh docs/COVERAGE.md: ma trận môn × lớp × loại × chuyên đề và mức khả thi của từng mẫu "Cấu trúc THPT" của Trình tạo đề.
// Số liệu đọc từ public/data*.js; số câu của mẫu đọc từ P.Builder.TEMPLATES (builder.js) — KHÔNG chép tay.
// Chạy: node scripts/coverage-report.mjs [--check] [--stdout]    (--check: lỗi nếu docs/COVERAGE.md lỗi thời, dùng cho CI)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadP7 } from "../tests/helpers/load-p7.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "COVERAGE.md");
const { P, get } = loadP7(["p7.js", "builder.js"]);
const bank = get("questionBank");
const SUBJECTS = get("SUBJECTS");
const LEVEL = { easy: "Nhận biết", medium: "Thông hiểu", hard: "Vận dụng" };
const TYPES = [["multiple_choice", "Trắc nghiệm"], ["true_false", "Đúng/Sai"], ["short_answer", "Trả lời ngắn"], ["drag_drop", "Kéo-thả"]];
const GRADES = [10, 11, 12];
const T = P.Builder.TEMPLATES.thpt;
const count = (f) => bank.filter(f).length;
const subjIds = Object.keys(SUBJECTS);
const label = (s) => SUBJECTS[s].label;

const L = [];
const push = (...x) => L.push(...x);
const row = (...c) => `| ${c.join(" | ")} |`;

push("# Báo cáo phủ nội dung ngân hàng câu hỏi", "",
  "> Tệp **sinh tự động** bởi `node scripts/coverage-report.mjs` từ `public/data*.js` — đừng sửa tay (chạy lại sau khi đổi ngân hàng). Chỉ phản ánh **số lượng**, không đánh giá **chất lượng** nội dung (việc của giáo viên bộ môn).", "",
  `Tổng: **${bank.length}** câu · **${new Set(bank.map((q) => `${q.subject}|${q.grade}|${q.topic}`)).size}** chuyên đề · ${get("mockExams").length} đề thi.`, "");

// 1. Môn × loại
push("## 1. Môn × loại câu", "", row("Môn", ...TYPES.map((t) => t[1]), "Tổng", "Tỉ lệ"), row("---", ...TYPES.map(() => "---:"), "---:", "---:"));
for (const s of subjIds) {
  const n = count((q) => q.subject === s);
  push(row(label(s), ...TYPES.map(([t]) => count((q) => q.subject === s && q.type === t)), `**${n}**`, `${((100 * n) / bank.length).toFixed(0)}%`));
}
push(row("**Tổng**", ...TYPES.map(([t]) => `**${count((q) => q.type === t)}**`), `**${bank.length}**`, "100%"), "");

// 2. Môn × lớp
push("## 2. Môn × lớp", "", row("Môn", ...GRADES.map((g) => `Lớp ${g}`), "Tổng"), row("---", ...GRADES.map(() => "---:"), "---:"));
for (const s of subjIds) push(row(label(s), ...GRADES.map((g) => count((q) => q.subject === s && q.grade === g)), `**${count((q) => q.subject === s)}**`));
push(row("**Tổng**", ...GRADES.map((g) => `**${count((q) => q.grade === g)}**`), `**${bank.length}**`), "");

// 3. Mức độ
push("## 3. Môn × mức độ nhận thức", "", row("Môn", ...Object.values(LEVEL), "Thiếu mức"), row("---", "---:", "---:", "---:", "---:"));
for (const s of subjIds) push(row(label(s), ...Object.keys(LEVEL).map((d) => count((q) => q.subject === s && q.difficulty === d)), count((q) => q.subject === s && !LEVEL[q.difficulty])));
push("");

// 4. Mẫu THPT
push("## 4. Mẫu “Cấu trúc THPT” của Trình tạo đề — có đủ câu để dựng không?", "",
  "Cấu trúc tham khảo (Toán 22 = 12+4+6; Lý/Hóa/Sinh 28 = 18+4+6; Anh 40 trắc nghiệm) — **cần đối chiếu nguồn chính thức của Bộ GD&ĐT mỗi năm**. Cột “Có” là số câu của môn trong toàn ngân hàng (mọi lớp).", "",
  row("Môn", "Loại", "Cần", "Có", "Thiếu", "Kết luận"), row("---", "---", "---:", "---:", "---:", "---"));
const feas = [];
for (const s of Object.keys(T)) {
  let short = 0;
  for (const [type, need] of Object.entries(T[s].counts)) {
    const have = count((q) => q.subject === s && q.type === type);
    const miss = Math.max(0, need - have);
    short += miss;
    push(row(label(s), TYPES.find((t) => t[0] === type)[1], need, have, miss ? `**${miss}**` : "0", miss ? "❌ thiếu" : have < need * 2 ? "⚠ đủ nhưng ít để xoay đề" : "✅ đủ"));
  }
  feas.push([s, short]);
}
push("", "Khả thi theo môn: " + feas.map(([s, m]) => `**${label(s)}** ${m ? `❌ thiếu ${m} câu` : "✅"}`).join(" · "), "");
push("Mẫu theo từng lớp (nếu giáo viên muốn đề chỉ gồm câu của một lớp):", "", row("Môn", ...GRADES.map((g) => `Lớp ${g}`)), row("---", ...GRADES.map(() => "---")));
for (const s of Object.keys(T)) push(row(label(s), ...GRADES.map((g) => { const miss = Object.entries(T[s].counts).reduce((a, [t, n]) => a + Math.max(0, n - count((q) => q.subject === s && q.grade === g && q.type === t)), 0); return miss ? `❌ thiếu ${miss}` : "✅"; })));
push("");

// 5. Ma trận chuyên đề
push("## 5. Chi tiết theo chuyên đề", "", "Số câu theo loại: TN = trắc nghiệm, ĐS = Đúng/Sai, TLN = trả lời ngắn, KT = kéo-thả. Chuyên đề **≤ 2 câu** được đánh dấu ⚠.", "");
for (const s of subjIds) {
  push(`### ${label(s)}`, "", row("Lớp", "Chuyên đề", "TN", "ĐS", "TLN", "KT", "Tổng"), row("---:", "---", "---:", "---:", "---:", "---:", "---:"));
  const topics = [...new Set(bank.filter((q) => q.subject === s).map((q) => `${q.grade}|${q.topic}`))].sort((a, b) => a.localeCompare(b, "vi"));
  for (const k of topics) {
    const [g, topic] = [Number(k.split("|")[0]), k.slice(k.indexOf("|") + 1)];
    const f = (t) => count((q) => q.subject === s && q.grade === g && q.topic === topic && q.type === t);
    const tot = count((q) => q.subject === s && q.grade === g && q.topic === topic);
    push(row(g, `${topic}${tot <= 2 ? " ⚠" : ""}`, f("multiple_choice"), f("true_false"), f("short_answer"), f("drag_drop"), `**${tot}**`));
  }
  push("");
}

// 6. Khoảng trống ưu tiên
const gaps = [];
for (const s of subjIds) for (const g of GRADES) {
  const n = count((q) => q.subject === s && q.grade === g);
  if (n < 10) gaps.push([label(s), g, n]);
}
push("## 6. Khoảng trống nên ưu tiên biên soạn", "", "Tổ hợp môn × lớp có **dưới 10 câu**:", "", row("Môn", "Lớp", "Số câu"), row("---", "---:", "---:"));
gaps.sort((a, b) => a[2] - b[2]).forEach((g) => push(row(g[0], g[1], g[2])));
if (!gaps.length) push(row("(không có)", "", ""));
const cnt = {}; bank.filter((q) => q.type === "multiple_choice").forEach((q) => (cnt[q.correctAnswer] = (cnt[q.correctAnswer] || 0) + 1));
const mcN = Object.values(cnt).reduce((a, b) => a + b, 0);
push("", "### Thiên lệch vị trí đáp án đúng (trắc nghiệm)", "", row("Đáp án", "A", "B", "C", "D"), row("---", "---:", "---:", "---:", "---:"),
  row("Số câu", ...["A", "B", "C", "D"].map((k) => cnt[k] || 0)), row("Tỉ lệ", ...["A", "B", "C", "D"].map((k) => `${(100 * (cnt[k] || 0) / mcN).toFixed(0)}%`)), "",
  "Ứng dụng **không xáo thứ tự phương án** khi hiển thị, nên nếu một đáp án chiếm quá nhiều, học sinh có thể đoán mò theo vị trí. Kỳ vọng ≈ 25% mỗi đáp án khi biên soạn thêm.", "");

const text = L.join("\n");
if (process.argv.includes("--stdout")) { console.log(text); process.exit(0); }
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (cur !== text + "\n") { console.error("docs/COVERAGE.md đã lỗi thời. Chạy: node scripts/coverage-report.mjs"); process.exit(1); }
  console.log("docs/COVERAGE.md khớp ngân hàng câu hỏi."); process.exit(0);
}
fs.writeFileSync(OUT, text + "\n");
console.log(`Đã ghi ${path.relative(ROOT, OUT)} (${L.length} dòng).`);

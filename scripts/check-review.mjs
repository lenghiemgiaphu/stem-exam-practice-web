// Tạo phiếu duyệt lời giải mẫu của "Bắt lỗi AI" cho giáo viên: node scripts/check-review.mjs → docs/BAT-LOI-AI-DUYET.md
import fs from "node:fs";
import path from "node:path";
import { loadData, runFile, ROOT } from "../tests/helpers/load-app.mjs";

const { ctx, get } = loadData();
for (const f of ["check-core.js", "check-data.js"]) runFile(ctx, f);
const { LabCheckCore: C, LabCheckData: { ITEMS } } = ctx;
const bank = new Map(get("questionBank").map((q) => [q.id, q]));
const list = (steps, at = -1) => steps.map((t, i) => `${i + 1}. ${i === at ? "**[SAI]** " : ""}${t}`).join("\n");

const body = ITEMS.map((it, k) => {
  const q = bank.get(it.id);
  const options = q.options ? `\n\n${Object.entries(q.options).map(([key, v]) => `${key}. ${v}`).join(" · ")}` : "";
  const flaws = it.flaws.map((f, i) => `**Bản sai ${i + 1}**\n\n${list(C.stepsOf(it, f.id), f.at)}\n\n- Giải thích: ${f.why}\n- Cách phát hiện nhanh: ${f.tip}\n- [ ] Đạt  [ ] Cần sửa: `).join("\n\n");
  return `## Câu ${k + 1}. ${q.subject === "Math" ? "Toán" : "Vật lí"} ${q.grade} (\`${it.id}\`)\n\n${q.questionText}${options}\n\nĐáp án trong ngân hàng: **${q.correctAnswer}**\n\n**Bản đúng**\n\n${list(C.stepsOf(it))}\n\n- [ ] Đạt  [ ] Cần sửa: \n\n${flaws}`;
}).join("\n\n---\n\n");

const n = ITEMS.reduce((s, it) => s + it.flaws.length, 0);
fs.writeFileSync(path.join(ROOT, "docs/BAT-LOI-AI-DUYET.md"), `# Phiếu duyệt lời giải mẫu "Bắt lỗi AI"

${ITEMS.length} câu, ${n} bản sai. Do Claude soạn, **chưa có giáo viên duyệt**. Tệp này được tạo tự động từ \`public/check-data.js\`.

Với mỗi bản, xin thầy cô xem: bản đúng có đúng từng bước không; bản sai có sai **đúng một chỗ** và sai rõ ràng không; lời giải thích có chính xác và dễ hiểu với học sinh không.

${body}
`);
console.log(`${ITEMS.length} câu, ${n} bản sai → docs/BAT-LOI-AI-DUYET.md`);

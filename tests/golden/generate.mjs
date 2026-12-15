// Tạo lại tests/golden/grading.json từ hành vi HIỆN TẠI của gradeQuestion.
// CHỈ chạy khi chủ ý thay đổi luật chấm: node tests/golden/generate.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadApp } from "../helpers/load-app.mjs";
import { scenariosFor, slim } from "./scenarios.mjs";

const { App, get } = loadApp();
const bank = get("questionBank");
const result = {};
for (const q of bank) {
  result[q.id] = {};
  for (const s of scenariosFor(q)) result[q.id][s.name] = slim(App.gradeQuestion(q, s.answer));
}
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "grading.json");
fs.writeFileSync(file, JSON.stringify({ generatedFrom: "public/app.js gradeQuestion (baseline M0)", questions: bank.length, data: result }, null, 1));
console.log(`Đã ghi ${file}: ${bank.length} câu, ${Object.values(result).reduce((a, r) => a + Object.keys(r).length, 0)} kịch bản.`);

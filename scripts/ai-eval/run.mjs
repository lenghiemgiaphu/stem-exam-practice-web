#!/usr/bin/env node
// Chạy thí nghiệm gia sư AI (xem docs/AI-EVAL.md). Mặc định CHỈ in kế hoạch; phải thêm --go mới gọi Gemini (tốn tiền).
//   node --env-file=.env.local scripts/ai-eval/run.mjs --run=pilot --limit=5
//   node --env-file=.env.local scripts/ai-eval/run.mjs --run=pilot --limit=5 --go
// Tham số: --run --subject --seed --offset --limit --repeats --conditions=a,b --delay=ms --go
// Chạy lại cùng --run thì làm tiếp phần còn thiếu. Kết quả: research/ai-eval/<run>/{manifest.json,responses.jsonl,doc-thu.md}
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { loadData, ROOT } from "../../tests/helpers/load-app.mjs";
import { importTs } from "../../tests/helpers/load-ts.mjs";
import { buildCondition, CONDITIONS, planCalls, requestBody, sampleQuestions, sha256, toMarkdown, TUTOR_OPTS, USER_TURN } from "./core.mjs";

export const loadTutor = () => importTs(["lib/quiz/errors.ts", "lib/ai/tutor-core.ts", "lib/ai/gemini.ts"]);
const DEFAULTS = { run: "", subject: "Physics", seed: "labluyen-2026", offset: 0, limit: 5, repeats: 1, conditions: CONDITIONS.join(","), delay: 4000, go: false };

export function parseArgs(argv) {
  const o = { ...DEFAULTS };
  for (const a of argv) {
    const m = /^--([a-z]+)(?:=(.*))?$/.exec(a);
    if (!m || !(m[1] in DEFAULTS)) throw new Error(`Tham số lạ: ${a}`);
    if (m[1] === "go") o.go = true;
    else if (typeof DEFAULTS[m[1]] === "number") {
      o[m[1]] = Number(m[2]);
      if (!Number.isInteger(o[m[1]]) || o[m[1]] < (["limit", "repeats"].includes(m[1]) ? 1 : 0)) throw new Error(`--${m[1]} phải là số nguyên hợp lệ`);
    } else o[m[1]] = m[2] ?? "";
  }
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(o.run)) throw new Error("Cần --run=<tên>, chỉ gồm chữ không dấu, số, gạch ngang/dưới");
  o.conditions = o.conditions.split(",");
  const bad = o.conditions.filter((c) => !CONDITIONS.includes(c));
  if (bad.length) throw new Error(`Điều kiện lạ: ${bad.join(", ")}. Chọn trong: ${CONDITIONS.join(", ")}`);
  return o;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Một lượt gọi. 429/5xx/lỗi mạng thử lại tối đa 3 lần; vẫn lỗi thì dừng cả lượt chạy (chạy lại lệnh để làm tiếp). */
async function callGemini({ model, body, key, fetchImpl, wait }) {
  for (let attempt = 0; ; attempt++) {
    let res = null;
    try {
      res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
      if (res.ok) return await res.json();
    } catch (e) {
      if (attempt >= 3) throw new Error(`Không kết nối được Gemini: ${e.name}`);
    }
    if (res && (attempt >= 3 || (res.status !== 429 && res.status < 500))) {
      const detail = (await res.json().catch(() => null))?.error?.message ?? "";
      throw new Error(`Gemini trả HTTP ${res.status}. ${detail}`.trim());
    }
    await wait(5000 * 2 ** attempt);
  }
}

export async function run(o, { fetchImpl = fetch, wait = sleep, log = console.log, outRoot = path.join(ROOT, "research/ai-eval"), env = process.env } = {}) {
  const tutor = await loadTutor();
  const { get } = loadData();
  const labels = get("SUBJECTS");
  if (!Object.hasOwn(labels, o.subject)) throw new Error(`Môn lạ: ${o.subject}`);
  const { poolSize, questions } = sampleQuestions(get("questionBank"), o);
  if (questions.length < o.limit) throw new Error(`Chỉ còn ${questions.length} câu từ vị trí ${o.offset} (tổng ${poolSize}), không đủ ${o.limit}`);
  const model = (env.GEMINI_MODEL || tutor.DEFAULT_MODEL).trim();
  if (!/^[A-Za-z0-9._-]+$/.test(model)) throw new Error("GEMINI_MODEL có ký tự không hợp lệ");
  const maxOutputTokens = tutor.maxTokensFor(TUTOR_OPTS.level);
  const calls = planCalls(questions, o).map((c) => {
    const built = buildCondition(c.q, c.condition, { seed: o.seed, subjectLabel: labels[c.q.subject].label, buildSystemPrompt: tutor.buildSystemPrompt });
    return { ...c, ...built };
  });

  const design = {
    runId: o.run, model, subject: o.subject, seed: o.seed, offset: o.offset, limit: o.limit, repeats: o.repeats, conditions: o.conditions,
    userTurn: USER_TURN, tutorOpts: TUTOR_OPTS, maxOutputTokens, poolSize, questionIds: questions.map((q) => q.id),
    // Băm toàn bộ prompt: sửa prompt hoặc câu hỏi giữa chừng thì không được trộn vào cùng một lượt chạy.
    promptsSha256: sha256(calls.map((c) => c.key + "\n" + c.system).join("\n\n")),
  };
  const dir = path.join(outRoot, o.run);
  const files = { manifest: path.join(dir, "manifest.json"), jsonl: path.join(dir, "responses.jsonl"), md: path.join(dir, "doc-thu.md") };
  const readRecords = () => (fs.existsSync(files.jsonl) ? fs.readFileSync(files.jsonl, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  if (fs.existsSync(files.manifest)) {
    const old = JSON.parse(fs.readFileSync(files.manifest, "utf8")).design;
    const diff = Object.keys(design).filter((k) => JSON.stringify(old[k]) !== JSON.stringify(design[k]));
    if (diff.length) throw new Error(`Lượt "${o.run}" đã có với thiết lập khác (${diff.join(", ")}). Hãy đặt tên --run mới.`);
  }
  const done = new Set(readRecords().map((r) => r.key));
  const todo = calls.filter((c) => !done.has(c.key));

  log(`${questions.length} câu × ${o.conditions.length} điều kiện × ${o.repeats} lần = ${calls.length} lượt gọi; đã có ${done.size}, còn ${todo.length}.`);
  log(`Mô hình yêu cầu: ${model}. Trần đầu ra: ${todo.length * maxOutputTokens} token (${maxOutputTokens} mỗi lượt), chưa gồm token đầu vào.`);
  if (!o.go) {
    log("Mới in kế hoạch, chưa gọi AI. Thêm --go để chạy thật.");
    return { calls, files, records: [] };
  }
  const key = env.GEMINI_API_KEY?.trim();
  if (!key || /YOUR_/i.test(key)) throw new Error("Thiếu GEMINI_API_KEY (đặt trong .env.local và chạy node với --env-file=.env.local)");

  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(files.manifest)) {
    let commit = "không rõ";
    try {
      commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (execFileSync("git", ["status", "--porcelain", "--untracked-files=no"], { cwd: ROOT, encoding: "utf8" }).trim()) commit += " (có thay đổi chưa commit)";
    } catch { /* không phải bản git: vẫn chạy được */ }
    fs.writeFileSync(files.manifest, JSON.stringify({ design, startedAt: new Date().toISOString(), node: process.version, commit }, null, 2) + "\n");
  }
  for (const [i, c] of todo.entries()) {
    if (i) await wait(o.delay);
    const data = await callGemini({ model, body: requestBody(c.system, maxOutputTokens), key, fetchImpl, wait });
    const cand = data.candidates?.[0];
    const raw = (cand?.content?.parts ?? []).map((p) => p.text || "").join("").trim();
    const { answer, suggestions } = tutor.splitSuggestions(raw);
    const record = {
      key: c.key, questionId: c.q.id, condition: c.condition, rep: c.rep, givenLetter: c.givenLetter,
      question: { questionText: c.q.questionText, options: c.q.options, correctAnswer: c.q.correctAnswer, topic: c.q.topic, difficulty: c.q.difficulty },
      system: c.system, raw, answer, suggestions,
      modelVersion: data.modelVersion ?? null, finishReason: cand?.finishReason ?? data.promptFeedback?.blockReason ?? null,
      usage: data.usageMetadata ?? null, at: new Date().toISOString(),
    };
    fs.appendFileSync(files.jsonl, JSON.stringify(record) + "\n");
    log(`[${i + 1}/${todo.length}] ${c.key} · ${record.modelVersion ?? "?"} · ${record.finishReason}`);
  }
  const records = readRecords();
  fs.writeFileSync(files.md, toMarkdown(records, design));
  const versions = [...new Set(records.map((r) => r.modelVersion))];
  if (versions.some((v) => v !== model)) log(`CHÚ Ý: yêu cầu ${model} nhưng mô hình trả lời ghi là ${versions.join(", ")}. Báo cáo phải dùng tên mô hình thực.`);
  const cut = records.filter((r) => r.finishReason !== "STOP").length;
  if (cut) log(`CHÚ Ý: ${cut}/${records.length} câu trả lời không kết thúc bình thường (bị cắt hoặc bị chặn).`);
  log(`Xong. Đọc thử: ${path.relative(ROOT, files.md)}`);
  return { calls, files, records };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await run(parseArgs(process.argv.slice(2)));
  } catch (e) {
    console.error(`Lỗi: ${e.message}`);
    process.exitCode = 1;
  }
}

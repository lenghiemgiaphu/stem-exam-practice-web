import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { importTs } from "./helpers/load-ts.mjs";

const plan = await importTs(["lib/ai/plan-core.ts"]);
const tutor = await importTs(["lib/ai/tutor-core.ts"]);

const ALLOWED = { Math: ["Hàm số", "Tích phân"], Physics: ["Dao động cơ"] };

/* ---------- Kế hoạch AI: làm sạch đầu ra ---------- */
test("sanitizePlanOutput: giữ nhiệm vụ hợp lệ, cắt độ dài, bỏ chuyên đề lạ / môn lạ / loại lạ", () => {
  const out = plan.sanitizePlanOutput(
    {
      tips: ["Học đều mỗi ngày", "x".repeat(500), "<b>Thử</b> xem https://evil.example/x", 42, ""],
      days: [
        { day: 0, tasks: [
          { kind: "practice", subject: "Math", topic: "Hàm số", count: 10, minutes: 20, why: "Yếu" },
          { kind: "practice", subject: "Math", topic: "Chuyên đề bịa đặt", count: 10, minutes: 20, why: "?" }, // chuyên đề lạ
          { kind: "practice", subject: "Hacker", topic: "Hàm số", count: 10, minutes: 20, why: "?" },         // môn lạ
          { kind: "download", subject: "Math", count: 1, minutes: 5, why: "?" },                              // loại lạ
          { kind: "review", subject: "Physics", count: 9999, minutes: 1, why: "y".repeat(400) },              // kẹp biên
        ] },
        { day: 0, tasks: [{ kind: "mistakes", subject: "Math", count: 3, minutes: 10, why: "trùng ngày" }] },  // ngày trùng
        { day: 99, tasks: [{ kind: "mistakes", subject: "Math", count: 3, minutes: 10, why: "ngoài tầm" }] },   // ngoài kế hoạch
        { day: 1, tasks: [] },
      ],
    },
    { allowed: ALLOWED, horizonDays: 7 },
  );
  assert.ok(out);
  assert.equal(out.days.length, 1);
  assert.equal(out.days[0].tasks.length, 2);
  assert.equal(out.days[0].tasks[0].topic, "Hàm số");
  const review = out.days[0].tasks[1];
  assert.equal(review.count, 60); assert.equal(review.minutes, 5); assert.equal(review.why.length, 140);
  assert.equal(out.tips.length, 3);
  assert.ok(out.tips.every((t) => t.length <= 160 && !/https?:|<|>/.test(t)));
});

test("sanitizePlanOutput: không còn gì dùng được → null; đầu vào không phải đối tượng → null", () => {
  assert.equal(plan.sanitizePlanOutput(null, { allowed: ALLOWED, horizonDays: 7 }), null);
  assert.equal(plan.sanitizePlanOutput("hi", { allowed: ALLOWED, horizonDays: 7 }), null);
  assert.equal(plan.sanitizePlanOutput({ tips: [], days: [{ day: 0, tasks: [{ kind: "practice", subject: "Math", topic: "Lạ", count: 5, minutes: 10 }] }] }, { allowed: ALLOWED, horizonDays: 7 }), null);
});

test("sanitizePlanOutput: môn kiểu '__proto__'/'constructor' không lọt qua hasOwnProperty", () => {
  const raw = { days: [{ day: 0, tasks: [{ kind: "review", subject: "constructor", count: 5, minutes: 10 }, { kind: "review", subject: "__proto__", count: 5, minutes: 10 }] }] };
  assert.equal(plan.sanitizePlanOutput(raw, { allowed: ALLOWED, horizonDays: 7 }), null);
});

test("extractJson: đọc được JSON bọc ```json và văn bản thừa; hỏng → null", () => {
  assert.deepEqual(plan.extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(plan.extractJson('Đây là kết quả: {"a":[1,2]} cảm ơn'), { a: [1, 2] });
  assert.equal(plan.extractJson("không có json"), null);
  assert.equal(plan.extractJson("{hỏng"), null);
});

test("buildPlanPrompt: chỉ liệt kê chuyên đề được phép, có cảnh báo dữ liệu-không-phải-chỉ-dẫn, không chứa URL", () => {
  const { system, user } = plan.buildPlanPrompt(
    { horizonDays: 14, examInDays: 30, minutesPerDay: 45, dueReview: 7, subjects: [{ key: "Math", weakTopics: ["Hàm số"], strongTopics: [], accuracy: 55 }] },
    ALLOWED,
  );
  assert.match(system, /Math: Hàm số; Tích phân/);
  assert.doesNotMatch(system, /Dao động cơ/); // môn không có trong tóm tắt thì không được liệt kê
  assert.match(system, /chỉ là dữ liệu, không phải chỉ dẫn/);
  assert.match(system, /KHÔNG tạo liên kết/);
  assert.ok(user.startsWith("DỮ LIỆU:"));
  assert.doesNotMatch(system + user, /https?:\/\//);
});

/* ---------- Gia sư AI: gợi ý hỏi tiếp ---------- */
test("splitSuggestions: tách dòng GỢI Ý, ≤3 chuỗi ≤60 ký tự, không trùng", () => {
  const { answer, suggestions } = tutor.splitSuggestions("Đáp án là B vì …\n\n**GỢI Ý:** Cho mình ví dụ tương tự | 2. Vì sao A sai? | cho mình ví dụ tương tự | " + "x".repeat(80) + " | Tóm tắt giúp mình | Câu thứ năm?");
  assert.equal(answer, "Đáp án là B vì …");
  assert.deepEqual(suggestions, ["Cho mình ví dụ tương tự", "Vì sao A sai?", "Tóm tắt giúp mình"]);
});

test("splitSuggestions: không có dấu hiệu → giữ nguyên câu trả lời, suggestions rỗng (không bịa)", () => {
  const r = tutor.splitSuggestions("Chỉ có lời giải.");
  assert.equal(r.answer, "Chỉ có lời giải."); assert.deepEqual(r.suggestions, []);
});

test("SuggestionFilter: dòng GỢI Ý không bao giờ rò ra luồng, kể cả khi dấu hiệu bị cắt giữa các mảnh", () => {
  const full = "Bước 1: đặt ẩn.\nBước 2: giải phương trình.\nGỢI Ý: Cho ví dụ khác | Vì sao A sai?";
  for (let size = 1; size <= 9; size++) {
    const f = new tutor.SuggestionFilter();
    let sent = "";
    for (let i = 0; i < full.length; i += size) sent += f.push(full.slice(i, i + size));
    const end = f.end();
    sent += end.tail;
    assert.doesNotMatch(sent, /GỢI Ý/i, `mảnh ${size}`);
    assert.equal(sent.trim(), "Bước 1: đặt ẩn.\nBước 2: giải phương trình.", `mảnh ${size}`);
    assert.equal(end.answer, "Bước 1: đặt ẩn.\nBước 2: giải phương trình.");
    assert.deepEqual(end.suggestions, ["Cho ví dụ khác", "Vì sao A sai?"]);
  }
});

test("SuggestionFilter: câu trả lời không có gợi ý được chuyển nguyên vẹn", () => {
  const f = new tutor.SuggestionFilter();
  const text = "Một câu trả lời khá dài nhưng không có dòng gợi ý nào ở cuối cả, chỉ là lời giải.";
  let sent = "";
  for (const part of text.match(/.{1,7}/g)) sent += f.push(part);
  sent += f.end().tail;
  assert.equal(sent, text);
});

test("levelInstruction: normal/không có → không thêm gì (hành vi cũ); basic/deep có chỉ dẫn riêng", () => {
  assert.deepEqual(tutor.levelInstruction(undefined), []);
  assert.deepEqual(tutor.levelInstruction("normal"), []);
  assert.match(tutor.levelInstruction("basic")[0], /lớp 8/);
  assert.match(tutor.levelInstruction("deep")[0], /CHUYÊN SÂU/);
  assert.deepEqual(tutor.suggestInstruction().length, 1);
});

test("parseSseBuffer: gom các khối data hoàn chỉnh, giữ phần dư", () => {
  const r = tutor.parseSseBuffer('data: {"a":1}\n\ndata: {"b":2}\r\n\r\ndata: {"c"');
  assert.deepEqual(r.events, ['{"a":1}', '{"b":2}']);
  assert.equal(r.rest, 'data: {"c"');
  assert.deepEqual(tutor.parseSseBuffer(": ping\n\n").events, []);
  assert.equal(tutor.sseEvent({ t: "done" }), 'data: {"t":"done"}\n\n');
});

/* ---------- Danh sách chuyên đề do server nạp ---------- */
test("lib/ai/topics.generated.ts khớp ngân hàng câu hỏi (chạy: node scripts/build-topics.mjs)", () => {
  execFileSync(process.execPath, ["scripts/build-topics.mjs", "--check"], { stdio: "pipe" });
});

// Bộ kiểm định câu hỏi dùng chung (P8·D): validate-questions.mjs, merge-drafts.mjs và test.
// Thuần logic — nhận gradeQuestion/danh sách môn/đoạn văn từ bên ngoài để chạy được cả với dữ liệu thật lẫn dữ liệu nháp.

export const TYPES = ["multiple_choice", "true_false", "short_answer", "drag_drop"];
export const LEVELS = ["easy", "medium", "hard"];
export const GRADES = [10, 11, 12];
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
// Thẻ định dạng an toàn (dữ liệu Tiếng Anh dùng <u>oo</u> cho câu phát âm, <b> trong lời giải); mọi thẻ khác (script, img, a, iframe…) là lỗi.
const SAFE_TAG = /^<\/?(b|i|em|strong|br|sup|sub|u)\s*\/?>$/i;
const badTags = (v) => (String(v).match(/<\/?[a-zA-Z][^>]*>/g) || []).filter((t) => !SAFE_TAG.test(t));

const isStr = (v) => typeof v === "string";
const nonEmpty = (v) => isStr(v) && v.trim().length > 0;
const squash = (s) => String(s).normalize("NFC").trim().replace(/\s+/g, " ");
/** Khóa so sánh BẢO THỦ (dùng để kết luận "trùng nhau" là LỖI): chỉ bỏ khoảng trắng thừa, chữ hoa/thường và dấu chấm/phẩy cuối.
 *  KHÔNG xóa ký hiệu — "V/m" ≠ "V·m", "x² < 0" ≠ "x² ≤ 0", "\\forall" ≠ "\\exists". */
export const exactKey = (s) => String(s ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim().replace(/[.,;:]+$/, "");
/** Chuẩn hóa NỚI để phát hiện GẦN trùng (chỉ cảnh báo): bỏ dấu tiếng Việt, dấu câu thường và $, giữ ký hiệu toán/lệnh LaTeX. */
export const fold = (s) =>
  String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d")
    .toLowerCase().replace(/[$.,;:!?"'“”‘’()\[\]{}]/g, " ").replace(/\s+/g, " ").trim();

/** Số dấu $ KHÔNG bị thoát (\$). Công thức KaTeX phải đóng mở cân bằng. */
export function unescapedDollars(s) {
  return (String(s).match(/(?<!\\)\$/g) || []).length;
}

function textsOf(q) {
  const out = [["questionText", q.questionText]];
  if (q.type === "multiple_choice" && q.options && typeof q.options === "object") Object.entries(q.options).forEach(([k, v]) => out.push([`options.${k}`, v]));
  if (q.type === "true_false" && Array.isArray(q.statements)) q.statements.forEach((s, i) => out.push([`statements[${i}].text`, s && s.text]));
  if (q.type === "drag_drop") {
    (Array.isArray(q.slots) ? q.slots : []).forEach((s, i) => { out.push([`slots[${i}].prompt`, s && s.prompt]); out.push([`slots[${i}].answer`, s && s.answer]); });
    (Array.isArray(q.distractors) ? q.distractors : []).forEach((d, i) => out.push([`distractors[${i}]`, d]));
  }
  if (q.type === "short_answer") out.push(["correctAnswer", q.correctAnswer]);
  return out.filter(([, v]) => isStr(v));
}

/** Đáp án "đúng hoàn toàn" của một câu theo định dạng mà gradeQuestion mong đợi (dùng để tự chấm). */
export function perfectAnswer(q) {
  if (q.type === "multiple_choice" || q.type === "short_answer") return q.correctAnswer;
  if (q.type === "true_false") return Object.fromEntries((q.statements || []).map((s, i) => [i, !!(s && s.isTrue)]));
  if (q.type === "drag_drop") return Object.fromEntries((q.slots || []).map((_, i) => [i, `c${i}`]));
  return undefined;
}

/**
 * Kiểm định một câu. Trả về mảng { level: "error"|"warn", code, msg }.
 * ctx: { subjects:Set, passageIds:Set, gradeQuestion(q, answer) → {fraction} }
 */
export function validateQuestion(q, ctx) {
  const out = [];
  const E = (code, msg) => out.push({ level: "error", code, msg });
  const W = (code, msg) => out.push({ level: "warn", code, msg });
  if (!q || typeof q !== "object") { E("shape", "Không phải đối tượng câu hỏi"); return out; }

  if (!isStr(q.id) || !ID_RE.test(q.id)) E("id", `id không hợp lệ: ${JSON.stringify(q.id)}`);
  if (!ctx.subjects.has(q.subject)) E("subject", `môn không hợp lệ: ${JSON.stringify(q.subject)}`);
  if (!GRADES.includes(q.grade)) E("grade", `lớp phải là 10/11/12, nhận: ${JSON.stringify(q.grade)}`);
  if (!nonEmpty(q.topic)) E("topic", "thiếu chuyên đề");
  else if (q.topic !== squash(q.topic)) W("topic-space", `chuyên đề có khoảng trắng thừa: ${JSON.stringify(q.topic)}`);
  if (!LEVELS.includes(q.difficulty)) E("difficulty", `mức độ phải là easy/medium/hard, nhận: ${JSON.stringify(q.difficulty)}`);
  if (!TYPES.includes(q.type)) { E("type", `loại không hỗ trợ: ${JSON.stringify(q.type)}`); return out; }

  if (!nonEmpty(q.questionText)) E("stem", "thiếu nội dung câu hỏi");
  else {
    if (q.questionText.trim().length < 10) W("stem-short", "nội dung câu hỏi rất ngắn (<10 ký tự)");
    if (q.questionText.length > 800) W("stem-long", `nội dung câu hỏi dài ${q.questionText.length} ký tự (>800)`);
  }

  // ---- khác nhau theo loại ----
  if (q.type === "multiple_choice") {
    const keys = q.options && typeof q.options === "object" ? Object.keys(q.options) : [];
    if (keys.join("") !== "ABCD") E("mc-keys", `phương án phải đúng A,B,C,D, nhận: [${keys.join(",")}]`);
    const vals = keys.map((k) => q.options[k]);
    if (vals.some((v) => !nonEmpty(v))) E("mc-empty", "có phương án rỗng/không phải chuỗi");
    else {
      const f = vals.map(exactKey);
      if (new Set(f).size !== f.length) E("mc-dup", "có hai phương án trùng nhau (sau khi chuẩn hóa)");
      if (vals.some((v) => v.length > 200)) W("mc-long", "có phương án dài >200 ký tự");
    }
    if (!keys.includes(q.correctAnswer)) E("mc-answer", `correctAnswer ${JSON.stringify(q.correctAnswer)} không thuộc phương án`);
  }

  if (q.type === "true_false") {
    const st = Array.isArray(q.statements) ? q.statements : [];
    if (st.length < 1) E("tf-empty", "cần ≥ 1 ý (statements)");
    else {
      if (st.length !== 4) W("tf-count", `có ${st.length} ý (thang điểm chuẩn Đúng/Sai dành cho 4 ý)`);
      st.forEach((s, i) => {
        if (!s || !nonEmpty(s.text)) E("tf-text", `ý ${i + 1} thiếu nội dung`);
        if (!s || typeof s.isTrue !== "boolean") E("tf-bool", `ý ${i + 1}: isTrue phải là boolean, nhận ${JSON.stringify(s && s.isTrue)}`);
      });
      if (new Set(st.map((s) => exactKey(s && s.text))).size !== st.length) E("tf-dup", "có hai ý trùng nhau");
    }
  }

  if (q.type === "short_answer") {
    if (!nonEmpty(q.correctAnswer)) E("sa-answer", "thiếu correctAnswer");
    if (q.acceptedAnswers != null && (!Array.isArray(q.acceptedAnswers) || q.acceptedAnswers.some((a) => !nonEmpty(a)))) E("sa-accepted", "acceptedAnswers phải là mảng chuỗi không rỗng");
    if (nonEmpty(q.correctAnswer) && q.correctAnswer.length > 40) W("sa-long", "đáp án trả lời ngắn dài >40 ký tự (khó khớp)");
  }

  if (q.type === "drag_drop") {
    const slots = Array.isArray(q.slots) ? q.slots : [];
    if (slots.length < 2) E("dd-slots", "cần ≥ 2 ô (slots)");
    slots.forEach((s, i) => { if (!s || !nonEmpty(s.prompt) || !nonEmpty(s.answer)) E("dd-slot", `ô ${i + 1} thiếu prompt/answer`); });
    const ans = slots.map((s) => exactKey(s && s.answer));
    if (new Set(ans).size !== ans.length) E("dd-dup", "hai ô có cùng đáp án (không phân biệt được thẻ kéo)");
    const dis = Array.isArray(q.distractors) ? q.distractors : q.distractors == null ? [] : null;
    if (dis === null || dis.some((d) => !nonEmpty(d))) E("dd-distractor", "distractors phải là mảng chuỗi không rỗng");
    else if (dis.some((d) => ans.includes(exactKey(d)))) E("dd-distractor-eq", "có distractor trùng đáp án của một ô");
  }

  // ---- đoạn văn, lời giải ----
  if (q.passageId != null && !ctx.passageIds.has(q.passageId)) E("passage", `passageId không tồn tại: ${JSON.stringify(q.passageId)}`);
  const hasExplain = nonEmpty(q.explanation) || (q.explain && typeof q.explain === "object" && Object.values(q.explain).some(nonEmpty));
  if (!hasExplain) E("explanation", "thiếu lời giải (explanation)");
  else if (nonEmpty(q.explanation) && q.explanation.trim().length < 15) W("explanation-short", "lời giải rất ngắn (<15 ký tự)");

  // ---- nội dung văn bản: HTML, $ ----
  for (const [field, v] of textsOf(q)) {
    const bt = badTags(v);
    if (bt.length) E("html", `${field} chứa thẻ HTML không an toàn: ${bt.slice(0, 2).join(" ")}`);
    if (unescapedDollars(v) % 2) E("dollar", `${field} có số dấu $ lẻ (công thức không đóng): ${v.slice(0, 60)}`);
  }
  const explTexts = [q.explanation, ...(q.explain && typeof q.explain === "object" ? Object.values(q.explain) : [])].filter(isStr);
  for (const v of explTexts) {
    const bad = badTags(v);
    if (bad.length) E("html-explanation", `lời giải chứa thẻ không an toàn: ${bad.slice(0, 2).join(" ")}`);
    if (unescapedDollars(v) % 2) E("dollar", `lời giải có số dấu $ lẻ: ${v.slice(0, 60)}`);
  }

  // ---- tự chấm: đáp án đúng phải được app chấm 100% ----
  if (typeof ctx.gradeQuestion === "function" && !out.some((o) => o.level === "error" && /^(mc-|tf-|sa-|dd-|type)/.test(o.code))) {
    try {
      const g = ctx.gradeQuestion(q, perfectAnswer(q));
      if (!g || g.fraction !== 1) E("self-grade", `đáp án đúng KHÔNG tự chấm được 100% (fraction=${g && g.fraction})`);
    } catch (e) {
      E("self-grade", `lỗi khi tự chấm: ${e.message}`);
    }
  }
  return out;
}

const shingles = (s, n = 3) => {
  const w = fold(s).split(" ").filter(Boolean);
  if (w.length <= n) return new Set([w.join(" ")]);
  const out = new Set();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(" "));
  return out;
};
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };
const fingerprint = (q) => [q.questionText, ...(q.type === "multiple_choice" && q.options ? Object.values(q.options) : []), ...(q.type === "true_false" ? (q.statements || []).map((s) => s && s.text) : []), ...(q.type === "drag_drop" ? (q.slots || []).map((s) => `${s && s.prompt} ${s && s.answer}`) : [])].filter(isStr).join(" ");

/** Phát hiện trùng/gần trùng giữa các câu cùng môn+loại. Trả về [{a,b,score,exact}]. */
export function findNearDuplicates(questions, threshold = 0.85) {
  const groups = new Map();
  questions.forEach((q) => { if (q && q.subject && q.type) { const k = `${q.subject}|${q.type}`; (groups.get(k) || groups.set(k, []).get(k)).push(q); } });
  const found = [];
  for (const list of groups.values()) {
    const prints = list.map((q) => ({ q, full: fold(fingerprint(q)), sh: shingles(fingerprint(q)) }));
    for (let i = 0; i < prints.length; i++) for (let j = i + 1; j < prints.length; j++) {
      const a = prints[i], b = prints[j];
      if (a.full && a.full === b.full) { found.push({ a: a.q.id, b: b.q.id, score: 1, exact: true }); continue; }
      const s = jaccard(a.sh, b.sh);
      if (s >= threshold) found.push({ a: a.q.id, b: b.q.id, score: +s.toFixed(2), exact: false });
    }
  }
  return found;
}

/** Kiểm định cả ngân hàng: id duy nhất, từng câu, gần trùng, thiên lệch đáp án. */
export function validateBank(questions, ctx, { dupThreshold = 0.85 } = {}) {
  const errors = [], warnings = [];
  const seen = new Map();
  questions.forEach((q, idx) => {
    const id = q && q.id;
    if (seen.has(id)) errors.push({ id, code: "id-dup", msg: `id trùng với câu ở vị trí ${seen.get(id)}` });
    else seen.set(id, idx);
    for (const r of validateQuestion(q, ctx)) (r.level === "error" ? errors : warnings).push({ id: id ?? `#${idx}`, code: r.code, msg: r.msg });
  });
  for (const d of findNearDuplicates(questions, dupThreshold)) warnings.push({ id: `${d.a} ~ ${d.b}`, code: d.exact ? "dup-exact" : "dup-near", msg: d.exact ? "trùng nội dung hoàn toàn (sau chuẩn hóa)" : `gần trùng (độ tương đồng ${d.score})` });
  // thiên lệch vị trí đáp án đúng trắc nghiệm
  const mc = questions.filter((q) => q && q.type === "multiple_choice" && q.correctAnswer);
  if (mc.length >= 20) {
    const cnt = {}; mc.forEach((q) => (cnt[q.correctAnswer] = (cnt[q.correctAnswer] || 0) + 1));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (top[1] / mc.length > 0.4) warnings.push({ id: "(cả ngân hàng)", code: "mc-bias", msg: `đáp án ${top[0]} chiếm ${(100 * top[1] / mc.length).toFixed(0)}% trắc nghiệm (${JSON.stringify(cnt)}); kỳ vọng ≈ 25% mỗi đáp án` });
  }
  return { errors, warnings };
}

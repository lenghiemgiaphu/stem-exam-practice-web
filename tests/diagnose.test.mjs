// Gia sư tìm chỗ hiểu sai: đối chiếu từng mô hình với ngân hàng câu hỏi và kiểm phần Bayes.
// Các test này chứng minh mã tính đúng theo giả định, KHÔNG chứng minh gia sư đoán đúng học sinh thật.
import test from "node:test";
import assert from "node:assert/strict";
import { loadData, runFile } from "./helpers/load-app.mjs";

const { ctx, get } = loadData();
runFile(ctx, "diagnose-core.js");
runFile(ctx, "diagnose-data.js");
const C = ctx.LabDxCore;
const { ERRORS, MODELS, probeOf } = ctx.LabDxData;
const bank = new Map(get("questionBank").map((q) => [q.id, q]));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ""} ${a} ≠ ${b}`);

test("mỗi mô hình trỏ tới một câu thật, chỉ dùng lỗi đã khai báo", () => {
  for (const [id, m] of Object.entries(MODELS)) {
    const q = bank.get(id);
    assert.ok(q, id);
    assert.ok(["multiple_choice", "short_answer"].includes(q.type), id);
    for (const e of C.errorsOf(m)) assert.ok(ERRORS[e], `${id}: ${e}`);
    if (m.wrong) for (const k of Object.keys(m.wrong)) assert.ok(k in q.options && k !== q.correctAnswer, `${id}: phương án ${k}`);
  }
});

test("giải lại câu khi không mắc lỗi nào thì ra đúng đáp án của ngân hàng", () => {
  for (const [id, m] of Object.entries(MODELS)) {
    if (!m.calc) continue;
    const q = bank.get(id);
    const key = m.values ? m.values[q.correctAnswer] : Number(q.correctAnswer.replace(",", "."));
    assert.ok(C.close(m.calc(() => false), key), `${id}: ${m.calc(() => false)} ≠ ${key}`);
  }
});

test("số khai ở values khớp chữ của phương án (câu không có π, căn, lũy thừa)", () => {
  let checked = 0;
  for (const [id, m] of Object.entries(MODELS)) {
    if (!m.values) continue;
    for (const [k, v] of Object.entries(m.values)) {
      const t = bank.get(id).options[k];
      const hit = /^(\d+(?:,\d+)?) (cm|cm\/s|cm\/s²|J|mJ)\.?$/.exec(t);
      if (!hit) continue;
      checked++;
      assert.ok(C.close(v, Number(hit[1].replace(",", ".")) * (hit[2] === "mJ" ? 1e-3 : 1)), `${id} ${k}: ${t} ≠ ${v}`);
    }
  }
  assert.ok(checked >= 20, String(checked));
});

test("mỗi lỗi có câu kiểm tra hợp lệ và được dùng ở ít nhất một câu", () => {
  const used = new Set(Object.values(MODELS).flatMap((m) => [...C.errorsOf(m)]));
  for (const [id, e] of Object.entries(ERRORS)) {
    assert.ok(used.has(id), `${id} không câu nào dùng`);
    assert.ok(e.options[e.ok] && e.options[e.trap] && e.ok !== e.trap, id);
    assert.equal(new Set(e.options).size, e.options.length, id);
    assert.ok(e.name && e.ask && e.fix, id);
  }
});

test("phy_11_33: ba phương án sai tương ứng đúng ba tổ hợp lỗi", () => {
  const top = (o) => [...C.diagnose(MODELS.phy_11_33, o)].sort((a, b) => b.p - a.p)[0].key;
  assert.equal(top("D"), "half");
  assert.equal(top("C"), "unit");
  const pair = C.diagnose(MODELS.phy_11_33, "B").find((h) => h.key === "half+unit");
  assert.ok(pair.picks.includes("B"));
  assert.equal(top("B"), "other", "hai lỗi cùng lúc vẫn hiếm hơn nguyên nhân khác, nên phải hỏi thêm");
  const probes = ["half", "unit"].map(probeOf);
  const one = C.update(C.diagnose(MODELS.phy_11_33, "B"), probes[0], probes[0].trap);
  assert.equal(C.followUp(one, probes, [{ err: "half", right: false }]).probe.err, "unit");
  assert.deepEqual([...C.verdict(C.update(one, probes[1], probes[1].trap)).errs].sort(), ["half", "unit"]);
});

test("Bayes: tính tay cho mat_11_06 chọn C", () => {
  // fval: 0,1 × 0,9; coef (dẫn tới A): 0,1 × 0,1/2; nguyên nhân khác: 0,15 × 1/3
  const post = C.diagnose(MODELS.mat_11_06, "C");
  const z = 0.09 + 0.005 + 0.05;
  near(post.find((h) => h.key === "fval").p, 0.09 / z);
  near(post.find((h) => h.key === "coef").p, 0.005 / z);
  near(post.find((h) => h.key === "other").p, 0.05 / z);
});

const wrongAnswers = function* () {
  for (const [id, m] of Object.entries(MODELS)) {
    const q = bank.get(id);
    if (q.type === "multiple_choice") for (const k of Object.keys(q.options)) { if (k !== q.correctAnswer) yield [id, m, k]; }
    else for (const h of C.hypotheses(m)) yield [id, m, h.picks[0]];
  }
};

test("mọi đáp án sai: xác suất cộng lại bằng 1, lượng tin trong khoảng [0, entropy], hỏi tối đa hai câu", () => {
  for (const [id, m, o] of wrongAnswers()) {
    let post = C.diagnose(m, o);
    near(sum(post.map((h) => h.p)), 1, id);
    const probes = C.errorsOf(m).map(probeOf);
    for (const p of probes) {
      const g = C.gain(post, p);
      assert.ok(g >= 0 && g <= C.entropy(post) + 1e-9, `${id} ${p.err} ${g}`);
    }
    const asked = [];
    for (let next; (next = C.nextProbe(post, probes, asked)); ) {
      assert.ok(!asked.includes(next.probe.err));
      asked.push(next.probe.err);
      post = C.update(post, next.probe, next.probe.trap);
    }
    assert.ok(asked.length <= 2, id);
    if ((C.marginals(C.diagnose(m, o))[0]?.p ?? 0) >= C.P.clue) assert.ok(asked.length >= 1, `${id}: phải hỏi ít nhất một câu trước khi kết luận`);
  }
});

test("câu đầu tiên hỏi đúng lỗi đang bị nghi nhất, không hỏi lạc đề", () => {
  for (const [id, m, o] of wrongAnswers()) {
    const post = C.diagnose(m, o);
    const [top, second] = C.marginals(post);
    if (!top || top.p < C.P.clue) continue;
    const { err } = C.nextProbe(post, C.errorsOf(m).map(probeOf)).probe;
    if (!second || second.p < C.P.suspect) assert.equal(err, top.err, `${id} ${o}`);
    else assert.ok(C.marginals(post).find((x) => x.err === err).p >= C.P.suspect, `${id} ${o}`);
  }
});

test("mắc bẫy ở câu kiểm tra thì tin hơn, trả lời đúng thì bớt tin; kết luận theo đó", () => {
  const post = C.diagnose(MODELS.mat_12_14, "B");
  const p = probeOf("reverse");
  const at = (x) => C.marginals(x).find((m) => m.err === "reverse").p;
  const bad = C.update(post, p, p.trap);
  const good = C.update(post, p, p.ok);
  assert.ok(at(bad) > at(post) && at(good) < at(post));
  assert.equal(C.verdict(bad, [{ err: "reverse", right: false }]).kind, "found");
  assert.equal(C.verdict(good, [{ err: "reverse", right: true }]).kind, "slip");
});

test("lịch sử: từng mắc một lỗi thì lần sau nghi lỗi đó hơn; làm đúng nhiều thì nghi ít hơn", () => {
  const m = MODELS.phy_11_32;
  const at = (h) => C.marginals(C.diagnose(m, "D", h)).find((x) => x.err === "half").p;
  const slipped = C.historyFrom([{ model: MODELS.phy_11_33, observed: "D" }]);
  const solid = C.historyFrom(Array(5).fill({ model: MODELS.phy_11_33, observed: null }));
  assert.ok(slipped.half.hits > 0.5 && slipped.half.n === 1);
  assert.ok(at(slipped) > at({}) && at({}) > at(solid));
});

test("câu điền số: con số lạ không bị gán cho lỗi nào", () => {
  const post = C.diagnose(MODELS.phy_11_138, 123);
  assert.ok(post.find((h) => h.key === "other").p > 0.2);
  assert.ok(C.marginals(C.diagnose(MODELS.phy_11_138, 50)).find((m) => m.err === "vmax").p > 0.8);
});

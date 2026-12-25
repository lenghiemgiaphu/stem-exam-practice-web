// Gia sư tìm chỗ hiểu sai: đối chiếu từng mô hình với ngân hàng câu hỏi, tính lại từng đường tính, kiểm phần Bayes.
// Các test này chứng minh mã tính đúng theo giả định, KHÔNG chứng minh gia sư đoán đúng học sinh thật.
import test from "node:test";
import assert from "node:assert/strict";
import { loadTutor, mulberry } from "./helpers/load-tutor.mjs";

const { C, ERRORS, MODELS, probeOf, bank } = loadTutor();
const sum = (a) => a.reduce((x, y) => x + y, 0);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg ?? ""} ${a} ≠ ${b}`);
const probesOf = (m, seed = 1) => { const pick = C.picker(mulberry(seed)); return [...new Map([...C.errorsOf(m)].map((e) => probeOf(e, pick)).map((p) => [p.id, p])).values()]; };

/** "½ × 0,05 × 3²" → số. Chỉ dùng để kiểm đường tính hiển thị cho học sinh. */
function evaluate(parts) {
  const text = parts.slice(1).map((p) => (typeof p === "string" ? p : p.bad ?? p.as)).join(" ");
  const js = text.replace(/\s+/g, "")
    .replace(/,/g, ".").replace(/−/g, "-").replace(/×|·/g, "*").replace(/:/g, "/").replace(/½/g, "0.5").replace(/⅓/g, "(1/3)")
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (s) => `**(${[...s].map((c) => (c === "⁻" ? "-" : "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c))).join("")})`)
    .replace(/([\d)])(?=[√π(])/g, "$1*").replace(/√(\d+)/g, "Math.sqrt($1)").replace(/√\(/g, "Math.sqrt(").replace(/π/g, "Math.PI").replace(/cos\(/g, "Math.cos(")
    .replace(/Math\.PI(?=\d)/g, "Math.PI*");
  assert.match(js, /^[\d.+\-*/()]*(?:(?:Math\.(?:sqrt|cos|PI))[\d.+\-*/()]*)*$/, `không đọc được: ${text}`);
  return Function(`"use strict"; return (${js})`)();
}
const optionValue = (t) => { const m = /^\$?(-?\d+(?:\{,\}\d+|,\d+)?)\$?$/.exec(t.trim()); return m ? Number(m[1].replace("{,}", ".").replace(",", ".")) : NaN; };

test("mỗi mô hình trỏ tới một câu thật, chỉ dùng lỗi đã khai báo", () => {
  for (const [id, m] of Object.entries(MODELS)) {
    const q = bank.get(id);
    assert.ok(q, id);
    assert.ok(["multiple_choice", "short_answer"].includes(q.type), id);
    assert.ok(C.errorsOf(m).length, `${id}: không lỗi nào để lại dấu vết`);
    for (const e of C.errorsOf(m)) assert.ok(ERRORS[e], `${id}: ${e}`);
    if (m.wrong) for (const k of Object.keys(m.wrong)) assert.ok(k in q.options && k !== q.correctAnswer, `${id}: phương án ${k}`);
    if (m.values) assert.deepEqual(Object.keys(m.values).sort(), Object.keys(q.options).sort(), id);
    assert.equal(!!m.values || !!m.wrong, q.type === "multiple_choice", id);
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
      const hit = /^(−?\d+(?:[ ,]\d+)*) (cm|cm\/s|cm\/s²|m\/s²|J|mJ|Hz|μJ|μF|s)\.?$/.exec(bank.get(id).options[k]);
      if (!hit) continue;
      checked++;
      assert.ok(C.close(v, Number(hit[1].replace(/ /g, "").replace(",", ".").replace("−", "-")) * (hit[2] === "mJ" ? 1e-3 : 1)), `${id} ${k}: ${bank.get(id).options[k]} ≠ ${v}`);
    }
  }
  assert.ok(checked >= 60, String(checked));
});

test("đường tính hiển thị cho học sinh, khi tính lại, ra đúng con số của lỗi đó và có tô chỗ sai", () => {
  let shown = 0;
  for (const [id, m] of Object.entries(MODELS)) {
    if (!m.line) continue;
    const q = bank.get(id);
    const right = m.calc && m.line(() => false);
    if (right) {
      assert.ok(right.every((p) => typeof p === "string"), `${id}: cách đúng không được tô chỗ sai`);
      assert.ok(C.close(evaluate(right), m.calc(() => false)), `${id}: ${evaluate(right)} ≠ ${m.calc(() => false)}`);
    }
    for (const h of C.hypotheses(m)) {
      for (const pick of h.picks) {
        const parts = m.line((e) => h.errs.includes(e), pick);
        if (!parts) continue;
        shown++;
        const want = h.value ?? optionValue(q.options[pick]);
        assert.ok(C.close(evaluate(parts), want), `${id} ${h.key} ${pick}: ${JSON.stringify(parts)} = ${evaluate(parts)}, cần ${want}`);
        assert.ok(parts.filter((p) => typeof p !== "string").length >= 1, `${id} ${h.key}: không tô chỗ nào`);
      }
    }
  }
  assert.ok(shown >= 120, String(shown));
});

test("mỗi lỗi: câu kiểm tra hợp lệ với mọi bộ số, có câu dùng tới, và đổi số thật", () => {
  const used = new Set(Object.values(MODELS).flatMap((m) => [...C.errorsOf(m)]));
  let fresh = 0;
  for (const [id, e] of Object.entries(ERRORS)) {
    assert.ok(used.has(id), `${id} không câu nào dùng`);
    assert.ok(e.name && e.fix && e.probe, id);
    const seen = new Set();
    for (let seed = 0; seed < 120; seed++) {
      const p = probeOf(id, C.picker(mulberry(seed)));
      assert.ok(id in p.traps, `${id}: câu dùng chung ${p.id} không có bẫy cho lỗi này`);
      assert.ok(p.options.length >= 2 && p.options.length <= 3, id);
      assert.equal(new Set(p.options).size, p.options.length, `${id}: trùng phương án ${p.options}`);
      assert.doesNotMatch([p.ask, ...p.options].join(" "), /undefined|NaN|Infinity|\[object/, id);
      for (const [err, i] of Object.entries(p.traps)) assert.ok(ERRORS[err] && p.options[i] && i !== p.ok, `${id}: bẫy ${err}`);
      seen.add(p.ask + p.options);
    }
    if (seen.size > 1) fresh++;
  }
  assert.ok(fresh / Object.keys(ERRORS).length > 0.85, `${fresh} lỗi có câu hỏi đổi số`);
});

test("phy_11_33: ba phương án sai tương ứng đúng ba tổ hợp lỗi", () => {
  const m = MODELS.phy_11_33;
  const top = (o) => [...C.diagnose(m, o)].sort((a, b) => b.p - a.p)[0].key;
  assert.equal(top("D"), "half");
  assert.equal(top("C"), "unit");
  const pair = C.diagnose(m, "B").find((h) => h.key === "half+unit");
  assert.ok(pair.picks.includes("B"));
  assert.equal(top("B"), "other", "hai lỗi cùng lúc vẫn hiếm hơn nguyên nhân khác, nên phải hỏi thêm");
  const pick = C.picker(mulberry(3));
  const probes = [probeOf("half", pick), probeOf("unit", pick)];
  const one = C.update(C.diagnose(m, "B"), probes[0], probes[0].traps.half);
  assert.equal(C.followUp(one, probes, [{ id: "half", right: false }]).probe.id, "unit");
  const found = C.verdict(C.update(one, probes[1], probes[1].traps.unit)).errs;
  assert.deepEqual([...found].sort(), ["half", "unit"]);
  assert.equal(C.explain(m, found, "B").key, "half+unit");
  assert.equal(C.explain(m, ["half"], "B"), null, "một lỗi không giải thích được phương án B");
});

test("Bayes: tính tay cho mat_11_06 chọn C", () => {
  // fval: 0,1 × 0,9; coef (dẫn tới A): 0,1 × 0,1/2; nguyên nhân khác: 0,15 × 1/3
  const post = C.diagnose(MODELS.mat_11_06, "C");
  const z = 0.09 + 0.005 + 0.05;
  near(post.find((h) => h.key === "fval").p, 0.09 / z);
  near(post.find((h) => h.key === "coef").p, 0.005 / z);
  near(post.find((h) => h.key === "other").p, 0.05 / z);
});

test("một câu kiểm tra tách được hai lỗi: mỗi lỗi có bẫy riêng, xác suất các phương án cộng lại bằng 1", () => {
  const p = probeOf("vphase", C.picker(mulberry(5)));
  assert.deepEqual({ ...p.traps }, { vphase: 0, vlead: 2 });
  const start = C.diagnose(MODELS.phy_11_20, "A");
  const at = (post, e) => C.marginals(post).find((m) => m.err === e).p;
  assert.ok(at(C.update(start, p, 0), "vphase") > at(start, "vphase"));
  assert.ok(at(C.update(start, p, 2), "vlead") > at(start, "vlead"));
  for (const h of start) near(sum(p.options.map((_, i) => C.answerLikelihood(p, h, i))), 1, h.key);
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
    const probes = probesOf(m);
    for (const p of probes) {
      const g = C.gain(post, p);
      assert.ok(g >= 0 && g <= C.entropy(post) + 1e-9, `${id} ${p.id} ${g}`);
    }
    const asked = [];
    for (let next; (next = C.nextProbe(post, probes, asked)); ) {
      assert.ok(!asked.includes(next.probe.id));
      asked.push(next.probe.id);
      post = C.update(post, next.probe, 0);
    }
    assert.ok(asked.length <= 2, id);
    if ((C.marginals(C.diagnose(m, o))[0]?.p ?? 0) >= C.P.clue) assert.ok(asked.length >= 1, `${id}: phải hỏi ít nhất một câu trước khi kết luận`);
  }
});

test("câu đầu tiên hỏi đúng lỗi đang bị nghi, không hỏi lạc đề", () => {
  for (const [id, m, o] of wrongAnswers()) {
    const post = C.diagnose(m, o);
    const [top, second] = C.marginals(post);
    if (!top || top.p < C.P.clue) continue;
    const { probe } = C.nextProbe(post, probesOf(m));
    if (!second || second.p < C.P.suspect) assert.ok(top.err in probe.traps, `${id} ${o}`);
    else assert.ok(C.marginals(post).some((x) => x.err in probe.traps && x.p >= C.P.suspect), `${id} ${o}`);
  }
});

test("mắc bẫy ở câu kiểm tra thì tin hơn, trả lời đúng thì bớt tin; kết luận theo đó", () => {
  const post = C.diagnose(MODELS.mat_12_14, "B");
  const p = probeOf("reverse", C.picker(mulberry(1)));
  const at = (x) => C.marginals(x).find((m) => m.err === "reverse").p;
  const bad = C.update(post, p, p.traps.reverse);
  const good = C.update(post, p, p.ok);
  assert.ok(at(bad) > at(post) && at(good) < at(post));
  assert.equal(C.verdict(bad, [{ id: "reverse", right: false }]).kind, "found");
  assert.equal(C.verdict(good, [{ id: "reverse", right: true }]).kind, "slip");
});

test("lịch sử: từng mắc một lỗi thì lần sau nghi lỗi đó hơn; làm đúng nhiều thì nghi ít hơn", () => {
  const m = MODELS.phy_11_32;
  const at = (h) => C.marginals(C.diagnose(m, "D", h)).find((x) => x.err === "half").p;
  const slipped = C.historyFrom([{ model: MODELS.phy_11_33, observed: "D" }]);
  const solid = C.historyFrom(Array(5).fill({ model: MODELS.phy_11_33, observed: null }));
  assert.ok(slipped.half.hits > 0.5 && slipped.half.n === 1);
  assert.ok(at(slipped) > at({}) && at({}) > at(solid));
});

test("câu điền số: con số lạ không bị gán cho lỗi nào; số đã làm tròn vẫn khớp", () => {
  const post = C.diagnose(MODELS.phy_11_138, 123);
  assert.ok(post.find((h) => h.key === "other").p > 0.2);
  assert.ok(C.marginals(C.diagnose(MODELS.phy_11_138, 50)).find((m) => m.err === "vmax").p > 0.8);
  // phy_11_56 làm sai kiểu "đi đều" ra 0,0976 s. Đề yêu cầu làm tròn hai chữ số nên học sinh gõ 0,10; 0,15 thì không phải lỗi này.
  assert.ok(C.explain(MODELS.phy_11_56, ["uniform"], 0.1, 0.005));
  assert.equal(C.explain(MODELS.phy_11_56, ["uniform"], 0.15, 0.005), null);
});

/** Mọi cặp (câu, đáp án sai) mà gia sư lên tiếng, kèm câu "dòng nào giống cách bạn vừa tính?" nếu dựng được. */
const lineCases = [...wrongAnswers()].map(([id, m, o]) => ({ id, m, o, post: C.diagnose(m, o) }))
  .filter(({ post }) => (C.marginals(post)[0]?.p ?? 0) >= C.P.clue)
  .map((c) => ({ ...c, probe: C.lineProbe(c.m, c.post, c.o) }));

test("câu 'dòng nào': mỗi dòng tính lại ra đúng con số của nó, dòng đúng không trùng dòng sai, không lộ mảnh bị thiếu", () => {
  const withLines = lineCases.filter((c) => c.probe);
  assert.ok(withLines.length >= 150, `${withLines.length}/${lineCases.length}`);
  for (const { id, m, o, probe, post } of withLines) {
    assert.ok(probe.lines.length >= 2 && probe.lines.length <= C.P.maxLines, id);
    assert.equal(new Set(probe.lines).size, probe.lines.length, id);
    assert.equal(probe.options.length, probe.lines.length + 1, id);
    assert.ok(probe.keys[0].length, `${id}: dòng đầu là của giả thuyết đang nghi`);
    if (probe.setup >= 0) assert.equal(probe.keys[probe.setup].length, 0, `${id}: dòng đúng bị coi là dòng sai`);
    const want = typeof o === "number" ? o : m.values ? m.values[o] : optionValue(bank.get(id).options[o]);
    probe.lines.forEach((text, i) => {
      assert.doesNotMatch(text, /undefined|null|\[object|  |(^|= )[×]|[×:]$/, `${id}: ${text}`);
      const value = evaluate([text.split(" = ")[0], text.split(" = ").slice(1).join(" = ")]);
      if (probe.keys[i].length && Number.isFinite(want)) assert.ok(C.close(value, want), `${id} ${o}: ${text} → ${value}, cần ${want}`);
      if (i === probe.setup) assert.ok(C.close(value, m.calc(() => false)), `${id}: ${text}`);
    });
    for (const h of post) near(sum(probe.options.map((_, i) => C.answerLikelihood(probe, h, i))), 1, `${id} ${h.key}`);
  }
});

test("mắc bẫy một lần mà chưa thật chắc thì phải có bằng chứng thứ hai, nếu còn cách hỏi", () => {
  let second = 0;
  for (const { id, m, o, post } of lineCases) {
    const pick = C.picker(mulberry(4));
    const probes = probesOf(m, 4);
    const { probe } = C.nextProbe(post, probes);
    const top = C.marginals(post)[0].err;
    if (!(top in probe.traps)) continue;
    const after = C.update(post, probe, probe.traps[top]);
    const line = () => C.lineProbe(m, after, o);
    const again = (e) => C.renew(probe, () => probeOf(e, pick));
    const next = C.followUp(after, probes, [C.answered(probe, probe.traps[top])], { line, again });
    const [now] = C.marginals(after);
    if (now.p >= C.P.found && now.p < C.P.sure && (line() || again(now.err))) { assert.ok(next, `${id} ${o}`); second++; }
    assert.equal(C.followUp(after, probes, [{}, {}], { line, again }), null, "không bao giờ quá hai câu");
  }
  assert.ok(second > 50, String(second));
});

test("không nhận dòng nào, hoặc nhận dòng đúng: gia sư không được đổ lỗi, dù trước đó đang nghi", () => {
  for (const { id, probe, post } of lineCases.filter((c) => c.probe)) {
    const end = (i) => C.verdict(C.update(post, probe, i), [{ id: "x", right: false }, C.answered(probe, i)]).kind;
    probe.options.forEach((_, i) => {
      if (i === probe.setup) assert.equal(end(i), "setup", id);
      else if (!probe.keys[i]?.length) assert.equal(end(i), "unsure", id);
    });
    const [h] = post.filter((x) => probe.keys[0].includes(x.key));
    assert.ok(C.update(post, probe, 0).find((x) => x.key === h.key).p > h.p, `${id}: nhận dòng đó thì phải tin hơn`);
  }
});

test("hỏi lại thì đổi số thật; câu chỉ có một bộ số thì không hỏi lại", () => {
  const pick = C.picker(mulberry(9));
  const first = probeOf("cycle", pick);
  const next = C.renew(first, () => probeOf("cycle", pick));
  assert.equal(next.id, first.id);
  assert.notEqual(next.ask + next.options, first.ask + first.options);
  assert.equal(C.renew(first, () => first), null);
});

test("ai hay sai vì lí do lạ thì gia sư dè dặt dần với người đó", () => {
  const m = MODELS.phy_11_33;
  const other = (h) => C.diagnose(m, "D", h).find((x) => x.key === C.OTHER).p;
  const strange = C.historyFrom(Array(6).fill({ model: MODELS.phy_11_138, observed: 123 }));
  assert.ok(strange.other.n === 6 && strange.other.hits > 1);
  assert.ok(other(strange) > other({}));
});

test("bẫy hay mắc: sập lặp lại thì nổi lên, sau đó tránh được nhiều lần thì lùi xuống; câu sai vì chuyện khác không tính", () => {
  const fell = { id: "phy_11_33", model: MODELS.phy_11_33, observed: "D" };
  const right = { ...fell, observed: null };
  const half = (items) => C.traps(items).find((t) => t.err === "half");
  assert.equal(half([right, right]), undefined);
  assert.equal(half([fell]).state, "watch", "một lần chưa đủ để nói là hay mắc");
  assert.equal(half([fell, fell]).state, "often");
  assert.equal(half([fell, fell, right, right, right, right]).state, "past");
  assert.ok(half([right, fell, fell]).p > half([fell, fell, right]).p, "thứ tự có ý nghĩa: lần gần đây nặng hơn");
  const strange = C.traps([fell, { ...fell, observed: "C" }]).find((t) => t.err === "half");
  assert.deepEqual([strange.falls, strange.dodges], [1, 0]);
});

test("đọc câu trả lời đã lưu: dấu phẩy, dấu trừ dài, sai số làm tròn; chữ lạ thì bỏ qua", () => {
  assert.deepEqual({ ...C.readAnswer("short_answer", " −0,10 ") }, { value: -0.1, slack: 0.005 });
  assert.deepEqual({ ...C.readAnswer("multiple_choice", "B") }, { value: "B", slack: 0 });
  for (const t of ["", null, "5 cm", "1/2"]) assert.equal(C.readAnswer("short_answer", t), null);
  assert.equal(C.readAnswer("multiple_choice", undefined), null);
});

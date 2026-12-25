// Đo gia sư tìm chỗ hiểu sai bằng HỌC SINH GIẢ LẬP. Chạy: pnpm tutor:sim [số lượt mỗi cấu hình] [seed]
// Trả lời được: nếu học sinh cư xử gần như giả định thì gia sư đoán đúng, gán nhầm và bỏ ngỏ bao nhiêu; mỗi cách hỏi được gì, mất gì.
// KHÔNG trả lời được: gia sư đoán đúng học sinh thật bao nhiêu. Học sinh giả lập chỉ mắc những lỗi gia sư đã biết, hoặc sai vì "lí do khác".
import { loadTutor, mulberry } from "../tests/helpers/load-tutor.mjs";

const N = Number(process.argv[2]) || 20000;
const SEED = Number(process.argv[3]) || 2026;
const { C, MODELS, probeOf, bank } = loadTutor();
const IDS = Object.keys(MODELS);
const BASE = { ...C.P };

/** Các kiểu học sinh. other = tỉ lệ sai vì lí do gia sư không biết (slip: phần trong đó chỉ là bấm nhầm); pair = tỉ lệ mắc hai lỗi;
 *  fit, trap, know, own như trong Core.P; yes = không thấy dòng của mình nhưng vẫn nhận bừa một dòng; echo = đã trúng bẫy một lần thì trúng lại. */
const TYPICAL = { other: 0.3, slip: 1 / 3, pair: 0.08, fit: BASE.fit, trap: BASE.trap, know: BASE.know, own: BASE.own, yes: 0.3, echo: 0 };
const LEARNERS = {
  "giống giả định": TYPICAL,
  "trả lời thất thường": { ...TYPICAL, fit: 0.75, trap: 0.6, know: 0.7, own: 0.6 },
  "hay sai vì lí do lạ": { ...TYPICAL, other: 0.6 },
  "không ai mắc lỗi đã biết": { ...TYPICAL, other: 1 },
};

/** Cách hỏi. second = được dùng những gì cho câu hỏi thứ hai (null: quy tắc cũ); P = hằng số khác với bản đang dùng. */
const OLD = { second: null, P: { idle: 0 } };
const NOW = { second: ["line", "again"] };
const POLICIES = {
  "không hỏi": null,
  "bản trước: một lần mắc bẫy là kết luận": OLD,
  "thêm: hỏi lại với số khác": { second: ["again"] },
  "thêm: nhận dòng tính của mình": { second: ["line"] },
  "bản này: cả hai": NOW,
};

const wrongOf = (q) => (q.type === "multiple_choice" ? Object.keys(q.options).filter((k) => k !== q.correctAnswer) : null);
const any = (list, rand) => list[Math.floor(rand() * list.length)];

/** Đáp án sai không theo lỗi nào. Câu điền số: 10% trùng một con số của lỗi đã biết. */
function stray(id, rand) {
  const wrong = wrongOf(bank.get(id));
  return wrong ? any(wrong, rand) : rand() < 0.1 ? any(C.hypotheses(MODELS[id]).filter((h) => h.picks.length), rand).picks[0] : 1e6 * (1 + rand());
}
const slipAt = (id, L, h, rand) => ({ errs: h.errs, key: h.key, seen: rand() < L.fit ? any(h.picks, rand) : stray(id, rand) });
const unknownAt = (id, L, rand) => ({ errs: [], key: C.OTHER, slip: rand() < L.slip, seen: stray(id, rand) });

/** Một học sinh làm sai một câu: { errs, key: giả thuyết thật, seen: đáp án }. */
function student(id, L, rand) {
  if (rand() < L.other) return unknownAt(id, L, rand);
  const hyps = C.hypotheses(MODELS[id]).filter((h) => h.picks.length);
  const pairs = hyps.filter((h) => h.errs.length > 1);
  const singles = hyps.filter((h) => h.errs.length === 1);
  return slipAt(id, L, any(pairs.length && rand() < L.pair ? pairs : singles.length ? singles : hyps, rand), rand);
}

function reply(p, who, L, rand, before) {
  const k = p.options.length;
  const uniform = Math.floor(rand() * k);
  if (p.lines) {
    const mine = who.key === C.OTHER ? (who.slip ? p.setup : -1) : p.keys.findIndex((keys) => keys.includes(who.key));
    if (mine >= 0 && rand() < L.own) return mine;
    return rand() < L.yes ? Math.floor(rand() * p.lines.length) : p.lines.length;
  }
  if (who.key === C.OTHER) return before !== undefined && before !== p.ok && rand() < L.echo ? before : rand() < 0.5 ? p.ok : uniform; // nửa số lần vẫn biết phần này
  const caught = who.errs.filter((e) => e in p.traps).map((e) => p.traps[e]);
  if (caught.length) return rand() < L.trap ? any(caught, rand) : uniform;
  return rand() < L.know ? p.ok : uniform;
}

/** Quy tắc hỏi câu thứ hai của bản trước: chỉ hỏi khi chưa kết luận được, hoặc còn một lỗi nữa lưng chừng. */
function before(post, probes, results) {
  const half = C.marginals(post).some((x) => x.p >= C.P.clue && x.p < C.P.found);
  return C.verdict(post, results).kind === "found" && !half ? null : C.nextProbe(post, probes, results.map((x) => x.id));
}

/** Một lượt gia sư, như diagnose.js. Trả null khi gia sư im lặng, để lời giải bình thường. */
function tutor(id, who, L, policy, rand, history, found = BASE.found) {
  Object.assign(C.P, BASE, { found }, policy?.P);
  const m = MODELS[id];
  let post = C.diagnose(m, who.seen, history);
  if ((C.marginals(post)[0]?.p ?? 0) < C.P.clue) return { post, silent: true };
  const pick = C.picker(rand.numbers);
  const probes = [...new Map(C.errorsOf(m).map((e) => probeOf(e, pick)).map((p) => [p.id, p])).values()];
  const results = [];
  let last;
  const put = (p, r) => {
    last = reply(p, who, L, r, p.id === results[0]?.id ? last : undefined);
    post = C.update(post, p, last);
    results.push(C.answered(p, last));
  };
  if (policy) {
    const first = C.nextProbe(post, probes).probe;
    put(first, rand.first);
    const tools = {
      line: policy.second?.includes("line") ? () => C.lineProbe(m, post, who.seen) : undefined,
      again: policy.second?.includes("again") ? (e) => C.renew(first, () => probeOf(e, pick)) : undefined,
    };
    const next = (policy.second ? C.followUp(post, probes, results, tools) : before(post, probes, results))?.probe;
    if (next) put(next, rand.second);
  }
  const end = policy ? C.verdict(post, results) : { errs: C.marginals(post).filter((x) => x.p >= C.P.found).map((x) => x.err) };
  const kind = !end.errs.length ? "open" : end.errs.some((e) => !who.errs.includes(e)) ? "blamed" : "right";
  return { post, kind, asked: results.length };
}

/** Mỗi học sinh có dãy số ngẫu nhiên riêng cho từng bước, để mọi cách hỏi gặp đúng những học sinh giống nhau và so được từng cặp. */
const streams = (i, salt = 0) => {
  const at = (k) => mulberry((SEED + salt) * 1000003 + i * 8 + k);
  return { who: at(0), numbers: at(1), first: at(2), second: at(3) };
};

function simulate(L, policy, found) {
  const r = { all: 0, right: 0, blamed: 0, open: 0, probes: 0, known: 0, kinds: [], bins: Array.from({ length: 5 }, () => [0, 0, 0]) };
  for (let i = 0; i < N; i++) {
    const rand = streams(i);
    const id = any(IDS, rand.who);
    const who = student(id, L, rand.who);
    const t = tutor(id, who, L, policy, rand, undefined, found);
    r.kinds.push(t.silent ? null : t.kind);
    if (t.silent) continue;
    r.all++;
    r[t.kind]++;
    r.probes += t.asked;
    if (who.errs.length) r.known++;
    for (const { err, p } of C.marginals(t.post)) {
      const b = r.bins[Math.min(4, Math.floor(p * 5))];
      b[0]++; b[1] += p; b[2] += who.errs.includes(err) ? 1 : 0;
    }
  }
  return r;
}

/** Chuỗi bài: mỗi học sinh giữ nguyên các lỗi của mình qua 40 câu, gia sư nhớ dần. Trả kết quả của 10 lượt sai đầu và từ lượt sai thứ 11. */
function sequences(L, { held, stray: unknown }, remember) {
  const out = { early: { all: 0, right: 0, blamed: 0, known: 0 }, late: { all: 0, right: 0, blamed: 0, known: 0 } };
  const errs = [...new Set(IDS.flatMap((id) => C.errorsOf(MODELS[id])))];
  for (let s = 0; s < N / 40; s++) {
    const own = streams(s, 7).who;
    const mine = new Set(errs.filter(() => own() < held));
    const hist = {};
    let wrong = 0;
    for (let t = 0; t < 40; t++) {
      const rand = streams(s * 64 + t, 11);
      const id = any(IDS, rand.who);
      const h = C.hypotheses(MODELS[id]).filter((x) => x.picks.length && x.errs.every((e) => mine.has(e))).sort((a, b) => b.errs.length - a.errs.length)[0];
      const who = h && rand.who() < 0.8 ? slipAt(id, L, h, rand.who) : rand.who() < unknown ? unknownAt(id, L, rand.who) : null;
      if (!who) { C.addEvidence(hist, MODELS[id], null); continue; }
      const turn = tutor(id, who, L, NOW, rand, remember ? hist : undefined);
      C.addEvidence(hist, MODELS[id], turn.post);
      wrong++;
      if (turn.silent) continue;
      const b = wrong <= 10 ? out.early : out.late;
      b.all++;
      if (who.errs.length) b.known++;
      if (turn.kind !== "open") b[turn.kind]++;
    }
  }
  return out;
}

const vi = (x, d = 1) => x.toFixed(d).replace(".", ",");
const pc = (a, b) => (b ? `${vi((100 * a) / b)}%` : "–");
const row = (...c) => console.log(`| ${c.join(" | ")} |`);
const head = (...c) => { row(...c); row(...c.map(() => "---")); };
const summary = (r) => `${pc(r.right, r.known)} / ${pc(r.blamed, r.all)}`;

console.log(`Lượt mỗi cấu hình: ${N} · seed: ${SEED} · ${IDS.length} câu · Node ${process.version}\n`);
head("Học sinh giả lập", "Cách hỏi", "Lên tiếng", "Gán nhầm", "Bỏ ngỏ", "Nói đúng lỗi", "Tìm ra lỗi đã biết", "Số câu hỏi");
const kept = {};
for (const [who, L] of Object.entries(LEARNERS)) for (const [how, policy] of Object.entries(POLICIES)) {
  const r = simulate(L, policy);
  (kept[who] ||= {})[how] = r;
  row(who, how, pc(r.all, N), pc(r.blamed, r.all), pc(r.open, r.all), pc(r.right, r.all), pc(r.right, r.known), vi(r.probes / r.all, 2));
}
console.log(`\n"Tìm ra lỗi đã biết" tính trên những học sinh thật sự mắc lỗi gia sư biết; các cột còn lại tính trên số lượt gia sư lên tiếng. Sai số lấy mẫu (95%) khoảng ±${vi(196 * Math.sqrt(0.25 / kept["không ai mắc lỗi đã biết"]["bản này: cả hai"].all))} điểm phần trăm trở xuống.\n`);

console.log("Đổi từ bản trước sang bản này, trên đúng những học sinh giống nhau (phần trăm số lượt lên tiếng)\n");
head("Học sinh giả lập", "Hết gán nhầm", "Mới gán nhầm", "Đang đúng thành bỏ ngỏ", "Đang bỏ ngỏ thành đúng");
for (const who of Object.keys(LEARNERS)) {
  const a = kept[who]["bản trước: một lần mắc bẫy là kết luận"];
  const b = kept[who]["bản này: cả hai"];
  const moved = (from, to) => pc(a.kinds.filter((k, i) => from(k) && to(b.kinds[i])).length, a.all);
  row(who, moved((k) => k === "blamed", (k) => k !== "blamed"), moved((k) => k && k !== "blamed", (k) => k === "blamed"), moved((k) => k === "right", (k) => k === "open"), moved((k) => k === "open", (k) => k === "right"));
}

console.log("\nNếu học sinh không cư xử như giả định (bản này): tìm ra lỗi đã biết / gán nhầm\n");
const STRESS = {
  "như giả định": {},
  "không thấy dòng của mình thì 60% vẫn nhận bừa": { yes: 0.6 },
  "luôn nhận bừa một dòng": { yes: 1 },
  "chỉ 40% nhận ra dòng của chính mình, 80% nhận bừa": { own: 0.4, yes: 0.8 },
  "trúng bẫy một lần thì nửa số lần trúng lại": { echo: 0.5 },
  "trúng bẫy một lần thì luôn trúng lại": { echo: 1 },
  "luôn trúng lại, và luôn nhận bừa": { echo: 1, yes: 1 },
};
const PAIR = ["giống giả định", "không ai mắc lỗi đã biết"];
head("Khác giả định ở chỗ", ...PAIR);
for (const [name, change] of Object.entries(STRESS)) row(name, ...PAIR.map((who) => summary(simulate({ ...LEARNERS[who], ...change }, NOW))));

console.log("\nChuỗi 40 câu, mỗi học sinh giữ nguyên lỗi của mình (bản này): tìm ra lỗi đã biết / gán nhầm\n");
head("Học sinh giả lập", "Gia sư", "10 lượt sai đầu", "từ lượt sai thứ 11");
for (const [name, cfg] of Object.entries({ "mắc 10% số lỗi, 15% số câu sai vì lí do lạ": { held: 0.1, stray: 0.15 }, "mắc 30% số lỗi, 15% số câu sai vì lí do lạ": { held: 0.3, stray: 0.15 }, "không mắc lỗi nào đã biết, 50% số câu sai vì lí do lạ": { held: 0, stray: 0.5 } }))
  for (const remember of [false, true]) { const r = sequences(TYPICAL, cfg, remember); row(name, remember ? "có nhớ bài cũ" : "không nhớ", summary(r.early), summary(r.late)); }

/** Tab "Bẫy hay mắc": sau một chuỗi câu, những bẫy bị xếp vào "hay mắc" có thật là lỗi học sinh đó giữ không. */
function trapReport({ held, stray: unknown, length }) {
  const r = { shown: 0, real: 0, learners: 0, falsely: 0, met: 0, caught: 0 };
  const errs = [...new Set(IDS.flatMap((id) => C.errorsOf(MODELS[id])))];
  for (let s = 0; s < N / 10; s++) {
    const rand = mulberry((SEED + 23) * 1000003 + s);
    const mine = new Set(errs.filter(() => rand() < held));
    const items = Array.from({ length }, () => {
      const id = any(IDS, rand);
      const h = C.hypotheses(MODELS[id]).filter((x) => x.picks.length && x.errs.every((e) => mine.has(e))).sort((a, b) => b.errs.length - a.errs.length)[0];
      const who = h && rand() < 0.8 ? slipAt(id, TYPICAL, h, rand) : rand() < unknown ? unknownAt(id, TYPICAL, rand) : null;
      return { id, model: MODELS[id], observed: who && who.seen };
    });
    const often = C.traps(items).filter((t) => t.state === "often");
    r.learners++;
    r.shown += often.length;
    r.real += often.filter((t) => mine.has(t.err)).length;
    r.falsely += often.some((t) => !mine.has(t.err)) ? 1 : 0;
    for (const e of mine) if (items.filter((x) => C.errorsOf(x.model).includes(e)).length >= 3) { r.met++; r.caught += often.some((t) => t.err === e) ? 1 : 0; }
  }
  return r;
}
Object.assign(C.P, BASE);
console.log('\nTab "Bẫy hay mắc" (chỉ từ đáp án, không hỏi lại)\n');
head("Học sinh giả lập", "Số bẫy bị xếp \"hay mắc\" mỗi người", "Trong đó đúng là lỗi thật", "Người bị gán ít nhất một bẫy oan", "Lỗi thật đã gặp từ 3 lần được chỉ ra");
for (const [name, cfg] of Object.entries({
  "mắc 10% số lỗi, làm 40 câu": { held: 0.1, stray: 0.15, length: 40 }, "mắc 30% số lỗi, làm 40 câu": { held: 0.3, stray: 0.15, length: 40 }, "mắc 30% số lỗi, làm 100 câu": { held: 0.3, stray: 0.15, length: 100 },
  "không mắc lỗi nào đã biết, sai một nửa, làm 40 câu": { held: 0, stray: 0.5, length: 40 }, "không mắc lỗi nào đã biết, sai một nửa, làm 100 câu": { held: 0, stray: 0.5, length: 100 },
})) { const r = trapReport(cfg); row(name, vi(r.shown / r.learners, 2), pc(r.real, r.shown), pc(r.falsely, r.learners), pc(r.caught, r.met)); }

console.log("\nĐộ tin của con số phần trăm (bản này): gia sư nói p, thực tế đúng bao nhiêu\n");
head("Học sinh giả lập", "0–20%", "20–40%", "40–60%", "60–80%", "80–100%");
for (const who of Object.keys(LEARNERS)) row(who, ...kept[who]["bản này: cả hai"].bins.map(([n, p, y]) => (n ? `${pc(p, n)} → ${pc(y, n)}` : "–")));

console.log(`\nNgưỡng kết luận (bản này; đang dùng ${vi(BASE.found)}): tìm ra lỗi đã biết / gán nhầm\n`);
const TH = [0.5, 0.6, 0.7, 0.8];
head("Học sinh giả lập", ...TH.map((t) => vi(t)));
for (const [who, L] of Object.entries(LEARNERS)) row(who, ...TH.map((t) => summary(simulate(L, NOW, t))));

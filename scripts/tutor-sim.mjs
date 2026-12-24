// Đo gia sư tìm chỗ hiểu sai bằng HỌC SINH GIẢ LẬP. Chạy: node scripts/tutor-sim.mjs [số lượt mỗi cấu hình] [seed]
// Trả lời được: nếu học sinh cư xử gần như giả định thì gia sư đoán đúng, gán nhầm và bỏ ngỏ bao nhiêu; hỏi thêm có ích không.
// KHÔNG trả lời được: gia sư đoán đúng học sinh thật bao nhiêu. Học sinh giả lập mắc đúng những lỗi mà gia sư đã biết.
import { loadTutor, mulberry } from "../tests/helpers/load-tutor.mjs";

const N = Number(process.argv[2]) || 20000;
const SEED = Number(process.argv[3]) || 2026;
const { C, MODELS, probeOf, bank } = loadTutor();
const IDS = Object.keys(MODELS);

/** Các kiểu học sinh. other = tỉ lệ sai vì lý do gia sư không biết; pair = tỉ lệ mắc hai lỗi; fit, trap, know như trong Core.P. */
const LEARNERS = {
  "giống giả định": { other: 0.3, pair: 0.08, fit: C.P.fit, trap: C.P.trap, know: C.P.know },
  "trả lời thất thường": { other: 0.3, pair: 0.08, fit: 0.75, trap: 0.6, know: 0.7 },
  "hay sai vì lý do lạ": { other: 0.6, pair: 0.08, fit: 0.9, trap: 0.8, know: 0.85 },
  "không ai mắc lỗi đã biết": { other: 1, pair: 0, fit: 0.9, trap: 0.8, know: 0.85 },
};

/** Cách chọn câu kiểm tra để so sánh. */
const POLICIES = {
  "không hỏi": () => null,
  "hỏi ngẫu nhiên": (post, probes, asked, rand) => { const left = probes.filter((p) => !asked.includes(p.id)); return asked.length < C.P.maxProbes && left.length ? left[Math.floor(rand() * left.length)] : null; },
  "Lò Xo": (post, probes, asked, rand, results) => (results.length ? C.followUp(post, probes, results) : C.nextProbe(post, probes))?.probe ?? null,
};

/** Một học sinh làm sai một câu: { errs thật, đáp án }. */
function student(id, L, rand) {
  const m = MODELS[id];
  const q = bank.get(id);
  const hyps = C.hypotheses(m).filter((h) => h.picks.length);
  const wrong = q.type === "multiple_choice" ? Object.keys(q.options).filter((k) => k !== q.correctAnswer) : null;
  const any = (list) => list[Math.floor(rand() * list.length)];
  const stray = () => (wrong ? any(wrong) : rand() < 0.1 ? any(hyps).picks[0] : 1e6 * (1 + rand())); // câu điền số: 10% trùng một con số của lỗi đã biết
  if (rand() < L.other) return { errs: [], other: true, seen: stray() };
  const pairs = hyps.filter((h) => h.errs.length > 1);
  const h = any(pairs.length && rand() < L.pair ? pairs : hyps.filter((x) => x.errs.length === 1).length ? hyps.filter((x) => x.errs.length === 1) : hyps);
  return { errs: h.errs, seen: rand() < L.fit ? any(h.picks) : stray() };
}

function reply(p, who, L, rand) {
  const k = p.options.length;
  const uniform = Math.floor(rand() * k);
  if (who.other) return rand() < 0.5 ? p.ok : uniform; // sai vì lý do khác: nửa số lần vẫn biết phần này
  const caught = who.errs.filter((e) => e in p.traps).map((e) => p.traps[e]);
  if (caught.length) return rand() < L.trap ? caught[Math.floor(rand() * caught.length)] : uniform;
  return rand() < L.know ? p.ok : uniform;
}

function simulate(L, choose, seed, found = C.P.found) {
  const rand = mulberry(seed);
  const pick = C.picker(rand);
  const r = { seenTutor: 0, right: 0, partly: 0, blamed: 0, open: 0, probes: 0, other: 0, otherBlamed: 0, bins: Array.from({ length: 5 }, () => [0, 0, 0]) };
  for (let i = 0; i < N; i++) {
    const id = IDS[Math.floor(rand() * IDS.length)];
    const who = student(id, L, rand);
    let post = C.diagnose(MODELS[id], who.seen);
    if ((C.marginals(post)[0]?.p ?? 0) < C.P.clue) continue; // gia sư im lặng, để lời giải bình thường
    r.seenTutor++;
    const probes = [...new Map(C.errorsOf(MODELS[id]).map((e) => probeOf(e, pick)).map((p) => [p.id, p])).values()];
    const results = [];
    for (let p; (p = choose(post, probes, results.map((x) => x.id), rand, results)); ) {
      const a = reply(p, who, L, rand);
      post = C.update(post, p, a);
      results.push({ id: p.id, right: a === p.ok });
    }
    r.probes += results.length;
    for (const { err, p } of C.marginals(post)) {
      const b = r.bins[Math.min(4, Math.floor(p * 5))];
      b[0]++; b[1] += p; b[2] += who.errs.includes(err) ? 1 : 0;
    }
    const said = C.marginals(post).filter((x) => x.p >= found).map((x) => x.err);
    const wrongly = said.some((e) => !who.errs.includes(e));
    if (who.other) { r.other++; if (said.length) r.otherBlamed++; }
    if (!said.length) r.open++;
    else if (wrongly) r.blamed++;
    else if (said.length === who.errs.length) r.right++;
    else r.partly++;
  }
  return r;
}

const pc = (a, b) => (b ? `${((100 * a) / b).toFixed(1).replace(".", ",")}%` : "–");
const row = (...c) => console.log(`| ${c.join(" | ")} |`);
const ci = (p, n) => 1.96 * Math.sqrt((p * (1 - p)) / n) * 100;

console.log(`Lượt mỗi cấu hình: ${N} · seed: ${SEED} · ${IDS.length} câu · Node ${process.version}\n`);
row("Học sinh giả lập", "Cách hỏi", "Lên tiếng", "Đúng lỗi", "Đúng một phần", "Gán nhầm", "Bỏ ngỏ", "Số câu hỏi"); row(...Array(8).fill("---"));
let worst = 0;
for (const [who, L] of Object.entries(LEARNERS)) for (const [how, f] of Object.entries(POLICIES)) {
  const r = simulate(L, f, SEED);
  worst = Math.max(worst, ci(0.5, r.seenTutor));
  row(who, how, pc(r.seenTutor, N), pc(r.right, r.seenTutor), pc(r.partly, r.seenTutor), pc(r.blamed, r.seenTutor), pc(r.open, r.seenTutor), (r.probes / r.seenTutor).toFixed(2).replace(".", ","));
}
console.log(`\nBốn cột sau "Lên tiếng" tính trên số lượt gia sư lên tiếng. Sai số lấy mẫu (95%) tối đa ±${worst.toFixed(1).replace(".", ",")} điểm phần trăm.\n`);

console.log("Độ tin của con số phần trăm (Lò Xo): gia sư nói p, thực tế đúng bao nhiêu\n");
row("Học sinh giả lập", "0–20%", "20–40%", "40–60%", "60–80%", "80–100%"); row(...Array(6).fill("---"));
for (const [who, L] of Object.entries(LEARNERS)) row(who, ...simulate(L, POLICIES["Lò Xo"], SEED).bins.map(([n, p, y]) => (n ? `${pc(p, n)} → ${pc(y, n)}` : "–")));

console.log("\nNgưỡng kết luận (Lò Xo; đang dùng " + String(C.P.found).replace(".", ",") + "): đúng lỗi / gán nhầm / bỏ ngỏ\n");
const TH = [0.5, 0.6, 0.7, 0.8, 0.9];
row("Học sinh giả lập", ...TH.map((t) => String(t).replace(".", ","))); row(...Array(TH.length + 1).fill("---"));
for (const [who, L] of Object.entries(LEARNERS)) row(who, ...TH.map((t) => { const r = simulate(L, POLICIES["Lò Xo"], SEED, t); return [r.right, r.blamed, r.open].map((x) => pc(x, r.seenTutor)).join(" / "); }));

/* diagnose-core.js — lõi của gia sư tìm chỗ hiểu sai. Thuần tính toán: không DOM, không mạng, không lưu gì.
 *
 * Bài toán: học sinh trả lời sai. Em ấy đã sai ở bước nào?
 *  1. Mỗi câu có một "mô hình": giải lại câu đó khi cố ý mắc một hoặc hai lỗi (diagnose-data.js). Mỗi tổ hợp lỗi là một giả thuyết.
 *  2. Bayes: P(giả thuyết | đáp án đã chọn) ∝ P(giả thuyết) × P(đáp án đã chọn | giả thuyết). Luôn có thêm giả thuyết "nguyên nhân khác".
 *  3. Chọn câu hỏi kiểm tra có lượng tin kì vọng lớn nhất: entropy hiện tại trừ entropy trung bình sau khi biết câu trả lời.
 * Các hằng số trong P là ƯỚC LƯỢNG BAN ĐẦU, chưa hiệu chỉnh bằng dữ liệu học sinh. Không trình bày kết quả như xác suất đã kiểm chứng.
 * Đo bằng học sinh giả lập: scripts/tutor-sim.mjs, kết quả ở docs/TUTOR-SIM.md.
 */
(() => {
  "use strict";

  const P = {
    priorA: 1, priorB: 9, // Beta(1, 9): khi chưa có lịch sử, mỗi lỗi có xác suất 10%
    together: 4, // đã sai một chỗ thì dễ sai thêm chỗ nữa: cặp lỗi hay gặp hơn 4 lần so với khi hai lỗi độc lập
    other: 0.15, // nguyên nhân khác: đoán, tính nhầm, lỗi chưa có trong danh sách
    fit: 0.9, // mắc đúng lỗi đó thì chọn đúng phương án mà lỗi dẫn tới
    typedOther: 0.02, // câu điền số: nguyên nhân khác hiếm khi trùng đúng một con số cho trước
    trap: 0.8, // còn hiểu sai thì mắc bẫy ở câu kiểm tra
    know: 0.85, // không hiểu sai điểm này thì trả lời đúng câu kiểm tra
    tol: 0.015, // sai số tương đối khi so hai con số
    found: 0.6, clue: 0.3, suspect: 0.15, sure: 0.9, minGain: 0.05, maxProbes: 2,
  };
  const OTHER = "other";

  /** slack: nửa đơn vị của chữ số cuối mà học sinh gõ ("0,11" → 0,005), để số đã làm tròn vẫn khớp; không bao giờ quá 10%. */
  const close = (a, b, slack = 0) =>
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= Math.max(P.tol * Math.abs(b), Math.min(slack, 0.1 * Math.abs(b)), 1e-12);
  const keyOf = (errs) => errs.join("+") || "none";

  /** Mọi giả thuyết của một câu: [{ key, errs, picks, value? }]. picks = phương án (hoặc [số]) mà giả thuyết dẫn tới. */
  function hypotheses(model) {
    if (model.wrong) {
      const byKey = new Map();
      for (const [pick, sets] of Object.entries(model.wrong)) {
        for (const errs of sets) {
          const k = keyOf(errs);
          if (!byKey.has(k)) byKey.set(k, { key: k, errs, picks: [] });
          byKey.get(k).picks.push(pick);
        }
      }
      return [...byKey.values()];
    }
    const run = (errs) => model.calc((e) => errs.includes(e));
    const right = run([]);
    const singles = model.errs.map((e) => [e]);
    const pairs = model.errs.flatMap((a, i) => model.errs.slice(i + 1).map((b) => [a, b]));
    const out = [];
    for (const errs of [...singles, ...pairs]) {
      const value = run(errs);
      // Bỏ tổ hợp không làm sai kết quả, và cặp cho kết quả y như một lỗi đơn trong cặp (lỗi thứ hai không để lại dấu vết).
      if (close(value, right) || (errs.length > 1 && errs.some((e) => close(value, run([e]))))) continue;
      const picks = model.values ? Object.keys(model.values).filter((k) => close(value, model.values[k])) : [value];
      out.push({ key: keyOf(errs), errs, picks, value });
    }
    return out;
  }

  const errorsOf = (model) => [...new Set(hypotheses(model).flatMap((h) => h.errs))];

  function normalize(list) {
    const sum = list.reduce((s, h) => s + h.p, 0);
    return list.map((h) => ({ ...h, p: sum > 0 ? h.p / sum : 1 / list.length }));
  }

  /** Xác suất tiên nghiệm của một lỗi, cập nhật bằng lịch sử { [lỗi]: { hits, n } }. */
  const rateOf = (history, err) => {
    const h = (history && history[err]) || { hits: 0, n: 0 };
    return (P.priorA + h.hits) / (P.priorA + P.priorB + h.n);
  };

  const prior = (errs, history) => {
    const p = errs.map((e) => rateOf(history, e));
    return p.length < 2 ? p[0] : Math.min(p[0] * p[1] * P.together, ...p);
  };

  const leadsTo = (h, observed, slack) => (typeof observed === "number" ? h.picks.some((v) => close(observed, v, slack)) : h.picks.includes(observed));

  /** Phân phối hậu nghiệm sau khi thấy đáp án sai. observed: chữ cái (trắc nghiệm) hoặc số (điền đáp án). */
  function diagnose(model, observed, history, slack = 0) {
    const typed = typeof observed === "number";
    const wrongN = 3; // trắc nghiệm luôn có 4 phương án, trong đó 3 phương án sai
    const list = hypotheses(model).map((h) => {
      const hit = leadsTo(h, observed, slack);
      const like = typed
        ? (hit ? P.fit : (1 - P.fit) * P.typedOther)
        : !h.picks.length ? 0 // lỗi này dẫn tới một con số không có trong bốn phương án
          : hit ? (h.picks.length === wrongN ? 1 / wrongN : P.fit / h.picks.length)
            : (1 - P.fit) / (wrongN - h.picks.length);
      return { ...h, p: prior(h.errs, history) * like };
    });
    list.push({ key: OTHER, errs: [], picks: [], p: P.other * (typed ? P.typedOther : 1 / wrongN) });
    return normalize(list);
  }

  /** Giả thuyết gồm đúng các lỗi đã kết luận và dẫn tới đúng đáp án đã thấy; dùng để dựng lại cách tính của học sinh. */
  const explain = (model, errs, observed, slack = 0) =>
    hypotheses(model).find((h) => h.errs.length === errs.length && h.errs.every((e) => errs.includes(e)) && leadsTo(h, observed, slack)) || null;

  /** P(lỗi e có mặt) = tổng xác suất các giả thuyết chứa e, xếp giảm dần. */
  function marginals(post) {
    const m = {};
    for (const h of post) for (const e of h.errs) m[e] = (m[e] || 0) + h.p;
    return Object.entries(m).map(([err, p]) => ({ err, p })).sort((a, b) => b.p - a.p || a.err.localeCompare(b.err));
  }

  const entropy = (post) => post.reduce((s, h) => (h.p > 0 ? s - h.p * Math.log2(h.p) : s), 0);

  /** P(chọn phương án i ở câu kiểm tra | giả thuyết). probe = { id, options, ok, traps: { lỗi: phương án bẫy } }. */
  function answerLikelihood(probe, h, i) {
    const k = probe.options.length;
    if (h.key === OTHER) return 1 / k;
    const caught = [...new Set(h.errs.filter((e) => e in probe.traps).map((e) => probe.traps[e]))];
    if (caught.length) return caught.length === k ? 1 / k : caught.includes(i) ? P.trap / caught.length : (1 - P.trap) / (k - caught.length);
    return i === probe.ok ? P.know : (1 - P.know) / (k - 1);
  }

  const update = (post, probe, i) => normalize(post.map((h) => ({ ...h, p: h.p * answerLikelihood(probe, h, i) })));

  /** Lượng tin kì vọng (bit) nếu hỏi câu này. */
  function gain(post, probe) {
    let after = 0;
    probe.options.forEach((_, i) => {
      const pi = post.reduce((s, h) => s + h.p * answerLikelihood(probe, h, i), 0);
      if (pi > 0) after += pi * entropy(update(post, probe, i));
    });
    return Math.max(0, entropy(post) - after);
  }

  /** Câu kiểm tra nên hỏi tiếp, hoặc null khi đã đủ chắc, đã hỏi đủ hay hỏi thêm cũng không biết gì hơn. asked = id các câu đã hỏi. */
  function nextProbe(post, probes, asked = []) {
    if (asked.length >= P.maxProbes) return null;
    const [top, ...rest] = marginals(post);
    if (!top || (asked.length && top.p >= P.sure && !rest.some((m) => m.p >= P.clue && m.p < P.found))) return null;
    // Chỉ hỏi về lỗi đang bị nghi. Nếu không, một câu hỏi lạc đề vẫn "có tin" vì nó tách được người đoán mò.
    const suspects = [top, ...rest].filter((m) => m.p >= P.suspect).map((m) => m.err);
    const best = probes
      .filter((q) => !asked.includes(q.id) && suspects.some((e) => e in q.traps))
      .map((probe) => ({ probe, gain: gain(post, probe) }))
      .sort((a, b) => b.gain - a.gain || a.probe.id.localeCompare(b.probe.id))[0];
    return best && (!asked.length || best.gain >= P.minGain) ? best : null; // câu đầu luôn hỏi: gia sư kiểm tra trước khi nói
  }

  /** results = [{ id, right }]. found: khá chắc; slip: đúng hết câu kiểm tra; unsure: chưa biết. */
  function verdict(post, results = []) {
    const errs = marginals(post).filter((m) => m.p >= P.found).map((m) => m.err);
    if (errs.length) return { kind: "found", errs };
    return { kind: results.length && results.every((r) => r.right) ? "slip" : "unsure", errs: [] };
  }

  /** Câu tiếp theo sau khi đã có câu trả lời: hỏi thêm khi chưa kết luận được, hoặc còn một lỗi thứ hai lưng chừng (0,3 đến 0,6). */
  function followUp(post, probes, results) {
    const half = marginals(post).some((m) => m.p >= P.clue && m.p < P.found);
    if (verdict(post, results).kind === "found" && !half) return null;
    return nextProbe(post, probes, results.map((r) => r.id));
  }

  /** Cộng một lần gặp vào lịch sử: mỗi lỗi có thể mắc ở câu đó thêm 1 vào n, phần xác suất đã gán cho lỗi thêm vào hits. post = null khi làm đúng. */
  function addEvidence(hist, model, post) {
    for (const e of errorsOf(model)) (hist[e] = hist[e] || { hits: 0, n: 0 }).n += 1;
    if (post) for (const { err, p } of marginals(post)) hist[err].hits += p;
    return hist;
  }

  /** Học từ bài đã làm. items = [{ model, observed, slack? }], observed = null khi làm đúng. */
  function historyFrom(items) {
    const hist = {};
    for (const { model, observed, slack } of items) addEvidence(hist, model, observed === null || observed === undefined ? null : diagnose(model, observed, undefined, slack));
    return hist;
  }

  /** Bộ chọn ngẫu nhiên cho câu kiểm tra: pick(a, b, c) trả một trong các giá trị. rand thay được để kiểm thử lặp lại. */
  const picker = (rand = Math.random) => (...items) => items[Math.min(items.length - 1, Math.floor(rand() * items.length))];

  window.LabDxCore = { P, OTHER, close, hypotheses, errorsOf, diagnose, explain, marginals, entropy, answerLikelihood, gain, update, nextProbe, followUp, verdict, addEvidence, historyFrom, picker };
})();

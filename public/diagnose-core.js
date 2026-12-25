/* diagnose-core.js — lõi của gia sư tìm chỗ hiểu sai. Thuần tính toán: không DOM, không mạng, không lưu gì.
 *
 * Bài toán: học sinh trả lời sai. Em ấy đã sai ở bước nào?
 *  1. Mỗi câu có một "mô hình": giải lại câu đó khi cố ý mắc một hoặc hai lỗi (diagnose-data.js). Mỗi tổ hợp lỗi là một giả thuyết.
 *  2. Bayes: P(giả thuyết | đáp án đã chọn) ∝ P(giả thuyết) × P(đáp án đã chọn | giả thuyết). Luôn có thêm giả thuyết "nguyên nhân khác".
 *  3. Chọn câu hỏi kiểm tra có lượng tin kì vọng lớn nhất: entropy hiện tại trừ entropy trung bình sau khi biết câu trả lời.
 *  4. Mắc bẫy một lần chưa đủ để kết luận: người sai vì lí do gia sư không biết cũng có lúc chọn trúng bẫy. Khi chưa thật chắc thì cần
 *     bằng chứng thứ hai: cho học sinh nhận ra dòng tính của mình (lineProbe), hoặc hỏi lại chỗ đó với số khác.
 * Các hằng số trong P là ƯỚC LƯỢNG BAN ĐẦU, chưa hiệu chỉnh bằng dữ liệu học sinh. Không trình bày kết quả như xác suất đã kiểm chứng.
 * Đo bằng học sinh giả lập: scripts/tutor-sim.mjs, kết quả ở docs/TUTOR-SIM.md.
 */
(() => {
  "use strict";

  const P = {
    priorA: 1, priorB: 9, // Beta(1, 9): khi chưa có lịch sử, mỗi lỗi có xác suất 10%
    together: 4, // đã sai một chỗ thì dễ sai thêm chỗ nữa: cặp lỗi hay gặp hơn 4 lần so với khi hai lỗi độc lập
    other: 0.15, // nguyên nhân khác: đoán, tính nhầm, lỗi chưa có trong danh sách
    oddA: 2, oddB: 3, // Beta(2, 3): khoảng 40% số câu sai là do nguyên nhân khác; ai lệch khỏi mức này thì `other` tăng hoặc giảm theo
    fit: 0.9, // mắc đúng lỗi đó thì chọn đúng phương án mà lỗi dẫn tới
    typedOther: 0.02, // câu điền số: nguyên nhân khác hiếm khi trùng đúng một con số cho trước
    trap: 0.8, // còn hiểu sai thì mắc bẫy ở câu kiểm tra
    know: 0.85, // không hiểu sai điểm này thì trả lời đúng câu kiểm tra
    idle: 0.5, // sai vì nguyên nhân khác: nửa số lần vẫn biết phần được hỏi, còn lại là đoán
    own: 0.8, // nhìn lại thì nhận ra dòng tính của chính mình
    none: 0.5, setup: 0.25, // sai vì nguyên nhân khác: nói "cách khác", hoặc nhận dòng tính đúng (chỉ bấm nhầm)
    tol: 0.015, // sai số tương đối khi so hai con số
    found: 0.6, clue: 0.3, suspect: 0.15, sure: 0.95, minGain: 0.05, maxProbes: 2, maxLines: 3,
    // theo dõi bẫy qua nhiều bài (traps): còn mắc thì sập 70% số lần gặp; không mắc mà đáp án sai vẫn trùng bẫy: 8% lúc đầu (nặng bằng 20 lượt), rồi tăng theo số câu sai không rõ lí do của từng người; mỗi lần gặp có 10% tự sửa được
    fall: 0.7, stray: 0.08, strayN: 20, strayK: 0.8, strayMax: 0.35, mend: 0.1, often: 0.5, past: 0.15,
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

  /** Mức "nguyên nhân khác" của riêng người học này. n chỉ đếm câu sai: làm đúng nhiều không nói gì về lí do của câu sai hiếm hoi. */
  const rateOther = (history) => {
    const h = (history && history[OTHER]) || { hits: 0, n: 0 };
    return P.other * ((P.oddA + h.hits) / (P.oddA + P.oddB + h.n)) / (P.oddA / (P.oddA + P.oddB));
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
    list.push({ key: OTHER, errs: [], picks: [], p: rateOther(history) * (typed ? P.typedOther : 1 / wrongN) });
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

  /** Chữ của một đường tính như học sinh đã viết: mảnh bị bỏ sót thì không có mặt ("½ × m" thiếu ½ → "m"). */
  function lineText(parts) {
    const out = [];
    let drop = false; // mảnh đứng đầu bị bỏ sót thì dấu nhân ngay sau nó cũng không còn
    parts.forEach((p, i) => {
      if (p.miss !== undefined) {
        const next = parts[i + 1];
        drop = !!p.as && typeof next === "string" && next.startsWith("×");
        if (!p.as || drop) return;
        if (out[out.length - 1] === "×") out.pop(); // "2 × π" thiếu π → "2"
        else out.push(p.as);
        return;
      }
      const t = typeof p === "string" ? p : p.bad;
      out.push(drop ? t.slice(1).trim() : t);
      drop = false;
    });
    return out.filter(Boolean).join(" ").replace(/([(√]) /g, "$1").replace(/ \)/g, ")");
  }

  /** "Dòng nào giống cách bạn vừa làm?": dòng tính của các lỗi đang bị nghi, dòng tính đúng, và "cách khác".
   *  keys[i] = các giả thuyết viết ra dòng i; setup = chỗ của dòng tính đúng. Không dựng được ít nhất hai dòng thì trả null. */
  function lineProbe(model, post, observed, slack = 0) {
    if (!model.line) return null;
    const textOf = (h, pick) => { const parts = model.line((e) => h.errs.includes(e), pick); return parts ? lineText(parts) : null; };
    const known = post.filter((h) => h.key !== OTHER && h.picks.length).sort((a, b) => b.p - a.p);
    const mine = known.filter((h) => leadsTo(h, observed, slack)).map((h) => ({ h, text: textOf(h, observed) })).filter((x) => x.text);
    if (!mine.length) return null;
    const lines = [...new Set(mine.map((x) => x.text))].slice(0, P.maxLines - 1);
    const setup = model.calc ? model.line(() => false) : null;
    const right = setup ? lineText(setup) : null;
    const more = [right, ...known.flatMap((h) => h.picks.map((k) => textOf(h, k)))].filter((t) => t && !lines.includes(t));
    lines.push(...[...new Set(more)].slice(0, P.maxLines - lines.length));
    if (lines.length < 2) return null;
    return { id: "line", lines, keys: lines.map((t) => mine.filter((x) => x.text === t).map((x) => x.h.key)), setup: lines.indexOf(right), options: [...lines, null] };
  }

  function lineLikelihood({ lines, keys, setup }, h, i) {
    const n = lines.length;
    const own = keys.findIndex((list) => list.includes(h.key));
    if (own >= 0) return i === own ? P.own : (1 - P.own) / n;
    const right = h.key === OTHER && setup >= 0 ? P.setup : 0;
    return i === n ? P.none : (1 - P.none - right) / n + (i === setup ? right : 0);
  }

  /** P(chọn phương án i ở câu kiểm tra | giả thuyết). probe = { id, options, ok, traps: { lỗi: phương án bẫy } }, hoặc câu của lineProbe. */
  function answerLikelihood(probe, h, i) {
    if (probe.lines) return lineLikelihood(probe, h, i);
    const k = probe.options.length;
    if (h.key === OTHER) return (i === probe.ok ? P.idle : 0) + (1 - P.idle) / k;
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

  /** Một câu trả lời, ghi lại để kết luận: { id, right, setup, denied }. denied = được cho xem dòng tính mà không nhận dòng nào dẫn tới đáp án của mình. */
  const answered = (probe, i) => ({ id: probe.id, right: i === probe.ok, setup: !!probe.lines && i === probe.setup, denied: !!probe.lines && i !== probe.setup && !probe.keys[i]?.length });

  /** found: khá chắc; setup: học sinh nhận dòng tính đúng; slip: đúng hết câu kiểm tra; unsure: chưa biết, và phải nói là chưa biết. */
  function verdict(post, results = []) {
    if (results.some((r) => r.setup)) return { kind: "setup", errs: [] };
    if (results.some((r) => r.denied)) return { kind: "unsure", errs: [] };
    const errs = marginals(post).filter((m) => m.p >= P.found).map((m) => m.err);
    if (errs.length) return { kind: "found", errs };
    return { kind: results.length && results.every((r) => r.right) ? "slip" : "unsure", errs: [] };
  }

  /** Câu hỏi thứ hai, sau khi đã có câu trả lời đầu; null khi đã thật chắc, hoặc không còn nghi lỗi nào.
   *  Theo thứ tự: nhận ra dòng tính của mình; kiểm tra tiếp lỗi sắp kết luận mà chưa thật chắc; hỏi về một lỗi còn lưng chừng.
   *  line() dựng câu "dòng nào"; again(lỗi) trả câu của lỗi đó với số mới, hoặc null khi câu đó không đổi số được. */
  function followUp(post, probes, results, { line, again } = {}) {
    if (results.length >= P.maxProbes) return null;
    const asked = results.map((r) => r.id);
    const shaky = marginals(post).filter((m) => m.p >= P.clue && m.p < P.sure);
    if (shaky.length) {
      const claims = shaky.filter((m) => m.p >= P.found).map((m) => m.err); // sắp nói ra mà chưa thật chắc
      const probe = line?.() || (claims.length ? probes.find((q) => !asked.includes(q.id) && claims.some((e) => e in q.traps)) || again?.(claims[0]) : null);
      if (probe) return { probe, gain: gain(post, probe) };
    }
    if (verdict(post, results).kind === "found" && !shaky.some((m) => m.p < P.found)) return null;
    return nextProbe(post, probes, asked);
  }

  /** Cộng một lần gặp vào lịch sử: mỗi lỗi có thể mắc ở câu đó thêm 1 vào n, phần xác suất đã gán cho lỗi thêm vào hits. post = null khi làm đúng.
   *  Câu sai còn cộng vào "nguyên nhân khác", nên ai hay sai vì lí do lạ thì gia sư dè dặt dần với người đó. */
  function addEvidence(hist, model, post) {
    const at = (e) => (hist[e] = hist[e] || { hits: 0, n: 0 });
    for (const e of errorsOf(model)) at(e).n += 1;
    if (!post) return hist;
    for (const { err, p } of marginals(post)) at(err).hits += p;
    at(OTHER).n += 1;
    at(OTHER).hits += post.find((h) => h.key === OTHER).p;
    return hist;
  }

  /** Học từ bài đã làm. items = [{ model, observed, slack? }], observed = null khi làm đúng. */
  function historyFrom(items) {
    const hist = {};
    for (const { model, observed, slack } of items) addEvidence(hist, model, observed === null || observed === undefined ? null : diagnose(model, observed, undefined, slack));
    return hist;
  }

  /** Theo dõi từng bẫy qua các bài đã làm. items = [{ id, model, observed, slack?, at? }] xếp từ cũ tới mới, observed = null khi làm đúng.
   *  Mỗi bẫy là một mô hình Markov ẩn hai trạng thái, còn mắc và đã hết (cách của Bayesian Knowledge Tracing, dùng cho lỗi thay vì kĩ năng):
   *  gặp một câu có bẫy thì cập nhật theo "sập" hay "tránh", rồi cho một phần xác suất là đã tự sửa được. Câu sai vì lỗi khác thì bỏ qua.
   *  Trả [{ err, p, falls, dodges, seen: [{ id, fell, at }], state }]; state: "often" hay mắc, "watch" mới thấy, "past" gần đây đã tránh được. */
  function traps(items) {
    const map = new Map();
    const read = items.map(({ id, model, observed, slack, at }) => {
      const right = observed === null || observed === undefined;
      const blamed = right ? [] : marginals(diagnose(model, observed, undefined, slack)).filter((m) => m.p >= P.found).map((m) => m.err);
      return { id, model, right, blamed, at };
    });
    // Người có nhiều câu sai không khớp lỗi nào thì cũng hay trùng bẫy một cách tình cờ hơn: đòi nhiều bằng chứng hơn với người đó.
    const odd = read.filter((x) => !x.right && !x.blamed.length).length;
    const stray = Math.min(P.strayMax, (P.stray * P.strayN + odd * P.strayK) / (P.strayN + read.length));
    for (const { id, model, right, blamed, at } of read) {
      for (const err of errorsOf(model)) {
        const fell = blamed.includes(err);
        if (!fell && !right) continue;
        const t = map.get(err) || { err, p: P.priorA / (P.priorA + P.priorB), falls: 0, dodges: 0, seen: [] };
        const held = t.p * (fell ? P.fall : 1 - P.fall);
        const free = (1 - t.p) * (fell ? stray : 1 - stray);
        t.p = (held / (held + free)) * (1 - P.mend);
        t[fell ? "falls" : "dodges"]++;
        t.seen.push({ id, fell, at });
        map.set(err, t);
      }
    }
    return [...map.values()].filter((t) => t.falls)
      .map((t) => ({ ...t, state: t.falls > 1 && t.p >= P.often ? "often" : t.p >= P.past ? "watch" : "past" }))
      .sort((a, b) => b.p - a.p || b.falls - a.falls || a.err.localeCompare(b.err));
  }

  /** Cùng một câu kiểm tra nhưng khác số với câu vừa hỏi; null khi câu đó chỉ có một bộ số. make() sinh câu mới. */
  function renew(asked, make) {
    for (let i = 0; i < 8; i++) {
      const p = make();
      if (p.id !== asked.id || p.ask !== asked.ask || p.options.some((t, k) => t !== asked.options[k])) return p;
    }
    return null;
  }

  /** Đọc câu trả lời đã lưu: chữ cái phương án, hoặc số kèm sai số do làm tròn (nửa đơn vị của chữ số cuối). Không đọc được → null. */
  function readAnswer(type, raw) {
    if (type === "multiple_choice") return raw ? { value: raw, slack: 0 } : null;
    const s = String(raw ?? "").trim().replace("−", "-").replace(",", ".");
    if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
    const digits = (s.split(".")[1] || "").length;
    return { value: Number(s), slack: digits ? 0.5 * 10 ** -digits : 0 };
  }

  /** Bộ chọn ngẫu nhiên cho câu kiểm tra: pick(a, b, c) trả một trong các giá trị. rand thay được để kiểm thử lặp lại. */
  const picker = (rand = Math.random) => (...items) => items[Math.min(items.length - 1, Math.floor(rand() * items.length))];

  window.LabDxCore = { P, OTHER, close, hypotheses, errorsOf, diagnose, explain, marginals, entropy, lineText, lineProbe, answerLikelihood, gain, update, nextProbe, followUp, answered, verdict, renew, traps, readAnswer, addEvidence, historyFrom, picker };
})();

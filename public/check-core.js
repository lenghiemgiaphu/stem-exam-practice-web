/* check-core.js — lõi của "Bắt lỗi AI" (#/check-ai). Thuần tính toán: không DOM, không mạng, không lưu gì.
 *
 * Mỗi lượt: một lời giải có thể đúng hết hoặc sai ở đúng một bước. Người học chỉ ra bước sai đầu tiên, hoặc nói mọi bước đều đúng,
 * rồi chọn mức chắc chắn. Cùng một câu có cả bản đúng lẫn bản sai, nên không thể đoán theo đề bài.
 * Bản ghi một lượt: { id, flaw: mã lỗi | null, at: bước sai (−1 khi đúng hết), pick: bước đã chọn (−1 = mọi bước đều đúng), conf: 0..2 }.
 * Đo riêng hai chuyện, vì "nghi ngờ mọi thứ" cũng tệ như "tin mọi thứ":
 *   bắt được = số lời giải sai bị nghi / số lời giải sai;  tin đúng = số lời giải đúng được tin / số lời giải đúng.
 */
(() => {
  "use strict";
  const ROUND = 6;
  const FLAWED = [2, 3, 4]; // số lời giải sai trong một lượt 6 câu: thay đổi, để không đếm mà đoán được
  const CONF = ["Đoán thôi", "Khá chắc", "Rất chắc"];

  const pickOne = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  function shuffle(list, rand) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /** Lời giải của một câu khi mắc lỗi flaw (null = đúng hết) → [chữ của từng bước]. */
  const stepsOf = (item, flaw = null) => item.steps((e) => e === flaw);
  const flawOf = (item, flaw) => (item.flaws || []).find((f) => f.id === flaw) || null;

  /** Chọn một lượt. seen = { [mã câu]: số lần đã gặp }. fits(item): câu hợp lớp thì được ưu tiên. */
  function round(items, { seen = {}, fits = () => true, rand = Math.random, size = ROUND } = {}) {
    const chosen = shuffle(items, rand)
      .map((it) => ({ it, key: (seen[it.id] || 0) * 2 + (fits(it) ? 0 : 1) }))
      .sort((a, b) => a.key - b.key)
      .slice(0, size)
      .map((x) => x.it);
    const bad = Math.min(chosen.length, pickOne(FLAWED, rand));
    return shuffle(chosen.map((it, i) => {
      const f = i < bad ? pickOne(it.flaws, rand) : null;
      return { id: it.id, flaw: f && f.id, at: f ? f.at : -1 };
    }), rand);
  }

  /** hit: bắt đúng bước · near: biết là sai nhưng chỉ nhầm bước · missed: tin lời giải sai · trusted: tin lời giải đúng · doubted: nghi lời giải đúng. */
  const outcome = (r) => (r.at < 0 ? (r.pick < 0 ? "trusted" : "doubted") : r.pick < 0 ? "missed" : r.pick === r.at ? "hit" : "near");
  /** Đúng về chuyện "tin hay không tin"; mức chắc chắn được so với chính điều này. */
  const judged = (r) => ["trusted", "hit", "near"].includes(outcome(r));

  function summary(rows) {
    const n = { hit: 0, near: 0, missed: 0, trusted: 0, doubted: 0 };
    const conf = CONF.map(() => ({ n: 0, ok: 0 }));
    for (const r of rows) {
      n[outcome(r)]++;
      conf[r.conf].n++;
      if (judged(r)) conf[r.conf].ok++;
    }
    const wrong = n.hit + n.near + n.missed;
    return { ...n, total: rows.length, wrong, right: n.trusted + n.doubted, caught: n.hit + n.near, conf };
  }

  /** Điều đáng nói nhất sau một lượt. Chỉ mô tả lượt vừa rồi, không kết luận về năng lực. */
  function advice(s) {
    if (s.conf[2].n > s.conf[2].ok) return "sure"; // rất chắc mà vẫn nhầm
    if (s.missed && s.missed >= s.doubted) return "missed";
    if (s.doubted) return "doubted";
    if (s.near) return "near";
    return "clean";
  }

  /* ---------- Bản ghi lâu dài: số lần gặp từng câu, và CHỈ lần gặp đầu (lần sau có thể do nhớ) ---------- */
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  function clean(raw, items) {
    const byId = new Map(items.map((it) => [it.id, it]));
    const out = { v: 1, seen: {}, first: {} };
    if (!isObj(raw)) return out;
    for (const [id, k] of Object.entries(isObj(raw.seen) ? raw.seen : {})) if (byId.has(id) && Number.isInteger(k) && k > 0) out.seen[id] = Math.min(k, 999);
    for (const [id, r] of Object.entries(isObj(raw.first) ? raw.first : {})) {
      const it = byId.get(id);
      if (!it || !isObj(r) || !Number.isInteger(r.pick) || r.pick < -1 || r.pick >= stepsOf(it).length || ![0, 1, 2].includes(r.conf)) continue;
      const f = r.flaw === null ? null : flawOf(it, r.flaw);
      if (r.flaw !== null && !f) continue;
      out.first[id] = { id, flaw: r.flaw, at: f ? f.at : -1, pick: r.pick, conf: r.conf };
    }
    return out;
  }
  function record(log, row) {
    const first = log.first[row.id] || log.seen[row.id] ? log.first : { ...log.first, [row.id]: row };
    return { v: 1, seen: { ...log.seen, [row.id]: (log.seen[row.id] || 0) + 1 }, first };
  }

  window.LabCheckCore = { ROUND, FLAWED, CONF, stepsOf, flawOf, round, outcome, judged, summary, advice, clean, record };
})();

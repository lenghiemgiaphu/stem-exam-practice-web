// Sinh bộ đáp án xác định cho mọi câu trong questionBank (dùng cho test vàng của chấm điểm).
export function scenariosFor(q) {
  const out = [];
  const add = (name, answer) => out.push({ name, answer });
  if (q.type === "multiple_choice") {
    const keys = Object.keys(q.options);
    const wrong = keys.find((k) => k !== q.correctAnswer);
    add("correct", q.correctAnswer);
    add("wrong", wrong);
    add("empty", undefined);
    add("emptyString", "");
  } else if (q.type === "true_false") {
    const n = q.statements.length;
    const all = (flip) => Object.fromEntries(q.statements.map((s, i) => [i, flip ? !s.isTrue : s.isTrue]));
    add("allCorrect", all(false));
    add("allWrong", all(true));
    for (let k = 1; k < n; k++) {
      const a = all(true);
      for (let i = 0; i < k; i++) a[i] = q.statements[i].isTrue;
      add(`correct${k}of${n}`, a);
    }
    add("onlyFirstAnswered", { 0: q.statements[0].isTrue });
    add("emptyObject", {});
    add("empty", undefined);
  } else if (q.type === "drag_drop") {
    const n = q.slots.length;
    add("allCorrect", Object.fromEntries(q.slots.map((_, i) => [i, `c${i}`])));
    add("allWrong", Object.fromEntries(q.slots.map((_, i) => [i, `c${(i + 1) % n}x`])));
    add("onlyFirst", { 0: "c0" });
    if (n > 1) add("swapFirstTwo", { 0: "c1", 1: "c0" });
    add("emptyObject", {});
    add("empty", undefined);
  } else {
    const ca = String(q.correctAnswer);
    add("correct", ca);
    add("wrong", "zzz-không-đúng");
    add("empty", "");
    add("spaces", "   ");
    add("undefined", undefined);
    add("upper", ca.toUpperCase());
    add("padded", ` ${ca} `);
    if (/^[+-]?(\d+([.,]\d+)?|[.,]\d+)$/.test(ca.trim().replace(/[\u2212\u2012\u2013\u2014]/g, "-"))) {
      const t = ca.trim().replace(/[\u2212\u2012\u2013\u2014]/g, "-");
      add("comma", t.replace(".", ","));
      add("dot", t.replace(",", "."));
      add("unicodeMinus", t.replace("-", "\u2212"));
      add("plusSign", t.startsWith("-") ? t : `+${t}`);
      add("extraZero", /[.,]/.test(t) ? `${t}0` : `${t},0`);
      add("off", String(Number(t.replace(",", ".")) + 1));
    }
  }
  return out;
}
export const slim = (g) => ({ f: g.fraction, a: !!g.answered, ...(g.c !== undefined ? { c: g.c, n: g.n } : {}) });

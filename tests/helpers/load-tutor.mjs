// Nạp phần tính toán của gia sư (không có giao diện) cùng ngân hàng câu hỏi. Dùng cho test và scripts/tutor-sim.mjs.
import { loadData, runFile } from "./load-app.mjs";

export function loadTutor() {
  const { ctx, get } = loadData();
  for (const f of ["diagnose-core.js", "diagnose-errors.js", "diagnose-data.js"]) runFile(ctx, f);
  const { ERRORS, probeOf } = ctx.LabDxErrors;
  return { C: ctx.LabDxCore, ERRORS, probeOf, MODELS: ctx.LabDxData.MODELS, bank: new Map(get("questionBank").map((q) => [q.id, q])) };
}

/** Bộ sinh số ngẫu nhiên lặp lại được (mulberry32). */
export const mulberry = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

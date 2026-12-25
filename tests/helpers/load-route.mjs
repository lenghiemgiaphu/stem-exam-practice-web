// Nạp THẬT các route handler (app/api/**/route.ts) trong `node --test`: zod, next/server và mã của dự án chạy nguyên bản,
// chỉ thay ba thứ chạm mạng: Upstash Redis (bộ nhớ), Upstash Ratelimit (đếm trong bộ nhớ, có ghi lại khóa) và gói `ai`.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { ROOT } from "./load-app.mjs";
import { PRELUDE } from "./load-engine.mjs";

const FAKES = {
  "@upstash/redis": `${PRELUDE}\nexport { Redis };`,
  "@upstash/ratelimit": `
    const hits = (globalThis.__rlHits ??= new Map());
    export class Ratelimit {
      static slidingWindow(n, w) { return { n, w }; }
      constructor(o) { this.o = o; }
      async limit(key) {
        const id = this.o.prefix + "|" + key + "|" + this.o.limiter.w;
        const c = (hits.get(id) ?? 0) + 1; hits.set(id, c);
        return { success: c <= this.o.limiter.n };
      }
    }`,
  ai: `
    export const Output = { object: (o) => o };
    export async function generateText(o) { (globalThis.__aiCalls ??= []).push(o); return { output: globalThis.__aiOutput }; }`,
};

let hooked = false;
function hook() {
  if (hooked) return;
  hooked = true;
  const asFile = (p) => [p, `${p}.ts`, path.join(p, "index.ts")].find((f) => existsSync(f) && /\.\w+$/.test(f));
  registerHooks({
    resolve(spec, ctx, next) {
      if (Object.hasOwn(FAKES, spec)) return { url: `fake:${spec}`, format: "module", shortCircuit: true };
      if (spec === "next/server" || spec === "next/headers") return next(`${spec}.js`, ctx);
      const base = spec.startsWith("@/") ? path.join(ROOT, spec.slice(2)) : /^\.\.?\//.test(spec) && ctx.parentURL?.startsWith("file:") && ctx.parentURL.endsWith(".ts") ? path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec) : null;
      const file = base && asFile(base);
      return file ? { url: pathToFileURL(file).href, format: "module-typescript", shortCircuit: true } : next(spec, ctx);
    },
    load(url, ctx, next) {
      return url.startsWith("fake:") ? { format: "module", source: FAKES[url.slice(5)], shortCircuit: true } : next(url, ctx);
    },
  });
}

/** Nạp một tệp .ts của dự án (đường dẫn tính từ gốc). Có Redis giả trừ khi `redis: false`. */
export async function loadRoute(file, { redis = true } = {}) {
  if (redis) {
    process.env.UPSTASH_REDIS_REST_URL = "http://fake";
    process.env.UPSTASH_REDIS_REST_TOKEN = "fake";
  }
  hook();
  return import(pathToFileURL(path.join(ROOT, file)).href);
}
export const resetFakes = () => {
  (globalThis.__fakeRedisStore ??= new Map()).clear();
  (globalThis.__rlHits ??= new Map()).clear();
  globalThis.__aiCalls = [];
};
export const limiterKeys = () => [...(globalThis.__rlHits ?? new Map()).keys()];

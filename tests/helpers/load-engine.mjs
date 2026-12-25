// Nạp lib/live/engine.ts (+ scoring.ts) với Redis GIẢ trong bộ nhớ để test logic Live mà không cần Upstash/zod/node_modules.
// Redis giả mô phỏng đúng các lệnh engine dùng, kể cả cách Upstash tuần tự hóa JSON và hmget trả null khi không có field.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { ROOT } from "./load-app.mjs";

const require = createRequire(import.meta.url);
const { stripTypeScriptTypes } = require("node:module");
const strip = (f) => stripTypeScriptTypes(fs.readFileSync(path.join(ROOT, f), "utf8"));
const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

const PRELUDE = `
const __store = (globalThis.__fakeRedisStore ??= new Map());
const __c = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
class Redis {
  constructor() {}
  async get(k) { return __c(__store.has(k) ? __store.get(k) : null); }
  async set(k, v, o) { if (o && o.nx && __store.has(k)) return null; __store.set(k, __c(v)); return 'OK'; }
  _h(k) { if (!__store.has(k)) __store.set(k, { __hash: true, m: new Map() }); return __store.get(k).m; }
  async hget(k, f) { const h = __store.get(k); return h && h.m.has(f) ? __c(h.m.get(f)) : null; }
  async hset(k, o) { const m = this._h(k); for (const [f, v] of Object.entries(o)) m.set(f, __c(v)); return Object.keys(o).length; }
  async hsetnx(k, f, v) { const m = this._h(k); if (m.has(f)) return 0; m.set(f, __c(v)); return 1; }
  async hgetall(k) { const h = __store.get(k); if (!h || !h.m.size) return null; return Object.fromEntries([...h.m].map(([f, v]) => [f, __c(v)])); }
  async hlen(k) { const h = __store.get(k); return h ? h.m.size : 0; }
  async hexists(k, f) { const h = __store.get(k); return h && h.m.has(f) ? 1 : 0; }
  async hmget(k, ...fs) { const h = __store.get(k); const out = {}; let any = false; for (const f of fs) { const has = h && h.m.has(f); if (has) any = true; out[f] = has ? __c(h.m.get(f)) : null; } return any ? out : null; }
  async expire() { return 1; }
  async incr(k) { const n = (Number(__store.get(k)) || 0) + 1; __store.set(k, n); return n; }
  async rpush(k, ...els) { const l = __store.get(k) || []; els.forEach((e) => l.push(__c(e))); __store.set(k, l); return l.length; }
  async ltrim(k, a, b) { const l = __store.get(k) || []; const n = l.length; const s = a < 0 ? Math.max(0, n + a) : a; const e = b < 0 ? n + b : b; __store.set(k, l.slice(s, e + 1)); return 'OK'; }
  async lrange(k, a, b) { const l = __store.get(k) || []; const n = l.length; const s = a < 0 ? Math.max(0, n + a) : a; const e = b < 0 ? n + b : b; return __c(l.slice(s, e + 1)); }
  pipeline() {
    const ops = []; const self = this;
    const p = new Proxy({}, { get(_, name) {
      if (name === 'exec') return async () => { const r = []; for (const [n, a] of ops) r.push(await self[n](...a)); return r; };
      return (...a) => { ops.push([name, a]); return p; };
    } });
    return p;
  }
}
class Ratelimit { static slidingWindow() { return {}; } async limit() { return { success: true }; } }
const __z = new Proxy(function () {}, { get: () => __z, apply: () => __z });
const z = __z;
`;

export const resetRedis = () => { (globalThis.__fakeRedisStore ??= new Map()).clear(); };
export const peekRedis = () => globalThis.__fakeRedisStore;

let cached = null;
export async function loadEngine() {
  process.env.UPSTASH_REDIS_REST_URL = "http://fake";
  process.env.UPSTASH_REDIS_REST_TOKEN = "fake";
  if (cached) return cached;
  const importRe = /^import[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm;
  const src = PRELUDE + strip("lib/live/scoring.ts").replace(importRe, "") + "\n" + strip("lib/live/engine.ts").replace(importRe, "");
  cached = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
  return cached;
}
export { clone, PRELUDE };

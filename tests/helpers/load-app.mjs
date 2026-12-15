// Nạp dữ liệu + public/app.js trong node:vm với DOM giả (Proxy) để lấy window.LabApp (gradeQuestion, bankById…).
// Không đổi app.js; chỉ dùng cho test.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const PUB = path.join(ROOT, "public");

const makeStub = () => {
  const fn = function () {};
  const handler = {
    get(_t, prop) {
      if (prop === Symbol.iterator) return function* () {};
      if (prop === Symbol.toPrimitive) return () => "";
      if (prop === "then") return undefined;
      if (prop === "length") return 0;
      if (prop === "dataset") return {};
      if (prop === "classList") return { add() {}, remove() {}, toggle() {}, contains: () => false };
      if (prop === "style") return {};
      return proxy;
    },
    set: () => true,
    apply: () => proxy,
    construct: () => proxy,
  };
  const proxy = new Proxy(fn, handler);
  return proxy;
};

export function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    _map: m,
  };
}

export function createContext(extra = {}) {
  const stub = makeStub();
  const listeners = [];
  const sandbox = {
    console,
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    Date, Math, JSON, Map, Set, Promise, URLSearchParams, URL, Intl, Number, String, Array, Object, RegExp, Error,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN, structuredClone,
    localStorage: makeStorage(),
    sessionStorage: makeStorage(),
    location: { hash: "#/", search: "", href: "http://localhost/index.html", origin: "http://localhost", pathname: "/index.html" },
    navigator: { userAgent: "node", clipboard: stub, serviceWorker: undefined },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    document: stub,
    Auth: { user: null, onChange() {}, init() {}, signOut() {} },
    Event: class { constructor(t) { this.type = t; } },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    addEventListener: (t, f) => listeners.push([t, f]),
    removeEventListener() {},
    dispatchEvent() { return true; },
    scrollTo() {},
    ...extra,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.__listeners = listeners;
  return vm.createContext(sandbox);
}

// P8: data-reviewed.js (do scripts/merge-drafts.mjs sinh ra từ câu ĐÃ DUYỆT) chỉ được nạp khi tệp tồn tại — cùng điều kiện với index.html (có test kiểm nhất quán).
export const DATA_FILES = ["data.js", "data-extra.js", "data-passages.js", "data-math.js", "data-english.js", ...(fs.existsSync(path.join(PUB, "data-reviewed.js")) ? ["data-reviewed.js"] : [])];

export function runFile(ctx, file) {
  const code = fs.readFileSync(path.join(PUB, file), "utf8");
  vm.runInContext(code, ctx, { filename: file });
}

/** Chỉ nạp dữ liệu (questionBank, mockExams, SUBJECTS…) — dùng cho script thống kê. */
export function loadData() {
  const ctx = createContext();
  DATA_FILES.forEach((f) => runFile(ctx, f));
  const get = (expr) => vm.runInContext(expr, ctx);
  return { ctx, get };
}

/** Nạp dữ liệu + app.js; trả về window.LabApp. */
export function loadApp(extraScripts = []) {
  const ctx = createContext();
  DATA_FILES.forEach((f) => runFile(ctx, f));
  runFile(ctx, "app.js");
  extraScripts.forEach((f) => runFile(ctx, f));
  return { ctx, App: ctx.window.LabApp, get: (expr) => vm.runInContext(expr, ctx) };
}

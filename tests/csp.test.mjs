import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// next.config.mjs đọc biến môi trường lúc nạp → mỗi chế độ chạy trong một tiến trình riêng.
function headersFor(env) {
  const out = execFileSync(process.execPath, ["-e", "import('./next.config.mjs').then(async (m) => process.stdout.write(JSON.stringify(await m.default.headers())))"], {
    cwd: root, env: { PATH: process.env.PATH, ...env }, encoding: "utf8",
  });
  const all = JSON.parse(out).find((r) => r.source === "/:path*").headers;
  return Object.fromEntries(all.map((h) => [h.key, h.value]));
}

test("CSP mặc định: Report-Only (không chặn) + frame-ancestors thực thi riêng", () => {
  const h = headersFor({});
  assert.ok(h["Content-Security-Policy-Report-Only"], "có Report-Only");
  assert.equal(h["Content-Security-Policy"], "frame-ancestors 'self'");
  assert.equal(h["X-Frame-Options"], "SAMEORIGIN");
});

test("CSP_ENFORCE=1: một header Content-Security-Policy đầy đủ, không còn Report-Only", () => {
  const h = headersFor({ CSP_ENFORCE: "1" });
  assert.equal(h["Content-Security-Policy-Report-Only"], undefined);
  const csp = h["Content-Security-Policy"];
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'", "frame-src https://*.firebaseapp.com https://accounts.google.com"]) assert.ok(csp.includes(d), d);
  assert.ok(csp.includes("https://apis.google.com"), "Firebase Auth cần apis.google.com");
});

test("CSP: các giá trị khác '1' (kể cả 'true') KHÔNG bật chế độ chặn; CSP_FRAME_ANCESTORS được áp dụng", () => {
  assert.ok(headersFor({ CSP_ENFORCE: "true" })["Content-Security-Policy-Report-Only"]);
  assert.ok(headersFor({ CSP_ENFORCE: "0" })["Content-Security-Policy-Report-Only"]);
  assert.match(headersFor({ CSP_ENFORCE: "1", CSP_FRAME_ANCESTORS: "https://truong.edu.vn" })["Content-Security-Policy"], /frame-ancestors https:\/\/truong\.edu\.vn/);
});

test("CSP: không còn nguồn thừa (Tag Manager, Supabase phía trình duyệt)", () => {
  const csp = headersFor({ CSP_ENFORCE: "1" })["Content-Security-Policy"];
  assert.ok(!csp.includes("googletagmanager"));
  assert.ok(!csp.includes("supabase.co"));
});

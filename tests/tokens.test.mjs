// Một nguồn token cho landing, ứng dụng học và admin (public/tokens.css).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = noComments(read("public/tokens.css"));
const SHEETS = [
  ...fs.readdirSync(path.join(root, "public")).filter((n) => n.endsWith(".css") && !["tw.css", "fa.css", "tokens.css"].includes(n)).map((n) => `public/${n}`), // mọi bảng kiểu viết tay
  "app/globals.css", "app/landing.css",
];
const block = (sel) => {
  const i = tokens.indexOf(`${sel} {`);
  assert.ok(i >= 0, `thiếu khối ${sel}`);
  return tokens.slice(i, tokens.indexOf("}", i));
};
const value = (css, name) => (css.match(new RegExp(`${name}:\\s*"?(#[0-9a-f]{6})`, "i")) || [])[1]?.toLowerCase();
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const ACCENTS = ["indigo", "teal", "purple", "amber", "rose"];
const accentBlock = (a) => block(a === "indigo" ? ":root" : `html[data-accent="${a}"]`);

test("cả ứng dụng học, landing và bản offline đều dùng tokens.css", () => {
  const html = read("public/index.html");
  assert.ok(html.indexOf('href="tokens.css"') > 0 && html.indexOf('href="tokens.css"') < html.indexOf('href="style.css"'), "tokens.css phải đứng trước style.css");
  assert.match(read("app/globals.css"), /@import '\.\.\/public\/tokens\.css'/);
  assert.match(read("public/sw.js"), /"\/tokens\.css"/);
});

test("không bảng kiểu nào ghi cứng màu nhấn, bo góc hay cỡ chữ", () => {
  // Màu nhấn mặc định viết dạng hex hoặc rgb: nếu ghi cứng thì không đổi theo lựa chọn của người học.
  const accent = /#(?:3e5eab|1e706a|7a4a96|8b5318|a13753|4f46e5|6366f1|818cf8|4338ca|a5b4fc|c7d2fe|e0e7ff|eef2ff)\b|rgba?\(\s*(?:62,\s*94,\s*171|79,\s*70,\s*229|99,\s*102,\s*241|129,\s*140,\s*248)\b/i;
  for (const f of SHEETS) {
    noComments(read(f)).split("\n").forEach((line, i) => {
      const at = `${f}:${i + 1}`;
      assert.doesNotMatch(line, accent, `${at}: dùng var(--brand) hoặc var(--color-indigo-*)`);
      for (const [, v] of line.matchAll(/border-radius:\s*([^;}]+)/g)) assert.doesNotMatch(v.replace(/999px/g, ""), /[1-9]\d*(?:\.\d+)?(?:px|rem)|\.\d+rem/, `${at}: dùng var(--r-*)`);
      for (const [, v] of line.matchAll(/font-size:\s*([\d.]+)rem\s*[;}]/g)) assert.ok(Number(v) > 1.6, `${at}: cỡ ${v}rem, dùng var(--fs-*)`);
    });
  }
});

test("mọi var(--r-*), var(--fs-*), var(--font-*), var(--brand-*) đang dùng đều có trong tokens.css", () => {
  for (const f of SHEETS) for (const [, n] of read(f).matchAll(/var\((--(?:r|fs|font|brand)-[\w-]+)/g)) assert.ok(tokens.includes(`${n}:`), `${f}: ${n} chưa khai báo`);
});

test("màu cho canvas và ô chọn trong prefs-boot.js khớp tokens.css", () => {
  const boot = read("public/prefs-boot.js");
  const table = (name) => boot.match(new RegExp(`var ${name} = \\{([^}]*)\\}`))[1];
  for (const a of ACCENTS) {
    assert.equal(value(table("BRAND"), a), value(accentBlock(a), "--color-indigo-600"), a);
  }
});

test("tương phản: chữ trắng trên nút chính và chữ phụ trên mọi nền ≥ 4,5:1", () => {
  for (const a of ACCENTS) for (const n of ["--color-indigo-600", "--color-indigo-700"]) { // nền nút thường và khi rê chuột
    const c = contrast("#ffffff", value(accentBlock(a), n));
    assert.ok(c >= 4.5, `${a} ${n}: ${c.toFixed(2)}`);
  }
  const light = tokens.slice(tokens.indexOf("--bg:"));
  const dark = block("html.dark");
  for (const [name, css] of [["sáng", light], ["tối", dark]]) for (const bg of ["--bg", "--surface", "--surface-2"]) for (const fg of ["--muted", "--ink"]) {
    const c = contrast(value(css, fg), value(css, bg));
    assert.ok(c >= 4.5, `${name}: ${fg} trên ${bg} = ${c.toFixed(2)}`);
  }
});

test("màu phẳng: không gradient trang trí, không phông ngoài", () => {
  for (const f of SHEETS) noComments(read(f)).split("\n").forEach((line, i) => {
    if (/skel/.test(line)) return; // vệt sáng của khung chờ tải là trạng thái, không phải trang trí
    assert.doesNotMatch(line, /gradient\(/, `${f}:${i + 1}: dùng màu phẳng`);
  });
  for (const f of ["public/index.html", "app/layout.tsx", "next.config.mjs"]) assert.doesNotMatch(read(f), /fonts\.(?:googleapis|gstatic)\.com|next\/font/, `${f}: phông phải tự lưu trong public/fonts`);
  for (const f of ["onest", "podkova"]) {
    assert.ok(fs.existsSync(path.join(root, `public/fonts/${f}.woff2`)));
    assert.ok(tokens.includes(`/fonts/${f}.woff2`) && read("public/sw.js").includes(`"/fonts/${f}.woff2"`), f);
  }
});

test("bảng màu biên dịch cho Tailwind không đè màu nhấn của tokens.css", () => {
  assert.doesNotMatch(noComments(read("public/tw.css")), /--color-indigo-\d+:/);
});

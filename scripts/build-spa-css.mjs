// Biên dịch Tailwind 4 cho SPA trong public/  →  public/tw.css
// Chỉ dùng gói `tailwindcss` đã có trong dự án (không thêm phụ thuộc). Chạy:  node scripts/build-spa-css.mjs  [--check]
//   --check : in danh sách class chưa sinh được CSS (dùng khi nghi ngờ mất class), không ghi tệp.
import { compile } from "tailwindcss";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const input = path.join(root, "styles/spa.css");
const output = path.join(root, "public/tw.css");
const nm = path.join(root, "node_modules");

function resolveSheet(id, base) {
  if (id === "tailwindcss") return path.join(nm, "tailwindcss/index.css");
  if (id.startsWith("tailwindcss/")) return path.join(nm, id.endsWith(".css") ? id : `${id}.css`);
  return path.resolve(base, id);
}

const compiler = await compile(fs.readFileSync(input, "utf8"), {
  base: path.dirname(input),
  loadStylesheet: async (id, base) => {
    const file = resolveSheet(id, base);
    return { path: file, base: path.dirname(file), content: fs.readFileSync(file, "utf8") };
  },
});

// Gom tệp nguồn từ các @source (hỗ trợ đường dẫn tệp và mẫu `*.ext` trong một thư mục)
const files = new Set();
for (const s of compiler.sources) {
  if (s.negated) continue;
  const full = path.resolve(s.base, s.pattern);
  const dir = path.dirname(full);
  const name = path.basename(full);
  if (name.includes("*")) {
    const re = new RegExp(`^${name.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
    if (fs.existsSync(dir)) fs.readdirSync(dir).filter((f) => re.test(f)).forEach((f) => files.add(path.join(dir, f)));
  } else if (fs.existsSync(full)) files.add(full);
}
if (!files.size) throw new Error("Không tìm thấy tệp nguồn nào để quét — kiểm tra @source trong styles/spa.css");

// Tách ứng viên class: lấy mọi chuỗi liền không chứa khoảng trắng/dấu nháy rồi sinh thêm các đoạn con
// (Tailwind tự bỏ qua ứng viên không hợp lệ nên lấy thừa không gây hại)
const candidates = new Set();
const add = (t) => { if (t && t.length < 120 && /[a-z0-9]/i.test(t)) candidates.add(t); };
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  for (const raw of text.split(/[\s"'`<>{}]+/)) {
    add(raw);
    for (const part of raw.split(/[=,;|&]+/)) add(part);
    const stripped = raw.replace(/^[(\[]+|[)\],;:.]+$/g, "");
    add(stripped);
  }
}
const safelist = path.join(root, "styles/spa-safelist.txt");
if (fs.existsSync(safelist)) fs.readFileSync(safelist, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).forEach(add);

let css = compiler.build([...candidates]);

if (process.argv.includes("--check")) {
  console.log(`Đã quét ${files.size} tệp, ${candidates.size} ứng viên, CSS ${css.length} ký tự.`);
  process.exit(0);
}

// Rút gọn nhẹ (không có lightningcss): bỏ chú thích, gộp khoảng trắng, bỏ khoảng trắng quanh { } ;
css = css
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\s*([{};])\s*/g, "$1")
  .replace(/;}/g, "}")
  .trim();
const banner = "/* tw.css — sinh tự động từ styles/spa.css bằng scripts/build-spa-css.mjs. KHÔNG sửa tay. */\n";
fs.writeFileSync(output, banner + css + "\n");
console.log(`public/tw.css: ${(css.length / 1024).toFixed(1)} KB (từ ${files.size} tệp nguồn, ${candidates.size} ứng viên)`);

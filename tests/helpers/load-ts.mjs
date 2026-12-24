// Nạp mô-đun TypeScript "thuần" (không phụ thuộc gói) trong test mà không cần biên dịch:
// bỏ kiểu bằng node:module.stripTypeScriptTypes, ghép các tệp phụ thuộc cục bộ thành một mô-đun ESM.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { ROOT } from "./load-app.mjs";

const require = createRequire(import.meta.url);
const { stripTypeScriptTypes } = require("node:module");

const strip = (file) => stripTypeScriptTypes(fs.readFileSync(path.join(ROOT, file), "utf8"));

/** files: danh sách tệp theo thứ tự phụ thuộc; mọi dòng `import … from './x'` hoặc '@/x' cục bộ bị loại bỏ. */
export async function importTs(files) {
  const src = files
    .map((f) => strip(f).replace(/import\s+(?:type\s+)?\{[^}]*\}\s+from\s+['"](?:\.{1,2}|@)\/[^'"]+['"];?/g, ""))
    .join("\n");
  const url = "data:text/javascript;base64," + Buffer.from(src).toString("base64");
  return import(url);
}

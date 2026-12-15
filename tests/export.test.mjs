import test from "node:test";
import assert from "node:assert/strict";
import { createContext, runFile, DATA_FILES } from "./helpers/load-app.mjs";

function load({ katex } = {}) {
  const ctx = createContext(katex ? { katex } : {});
  DATA_FILES.forEach((f) => runFile(ctx, f));
  runFile(ctx, "app.js");
  runFile(ctx, "export.js");
  return ctx.window.LabExport;
}
const stub = { renderToString: (src, o) => { if (src.includes("BAD")) throw new Error("x"); return `<K ${o.displayMode ? "D" : "I"} ${o.output}>${src}</K>`; } };

test("công thức $...$, $$...$$, \\(..\\), \\[..\\] được thay bằng KaTeX; phần còn lại vẫn thoát HTML", () => {
  const E = load({ katex: stub });
  const out = E.renderText("Tính $x^2$ và $$y$$ cùng \\(a\\) \\[b\\] <b>x</b> <script>alert(1)</script>");
  assert.ok(out.includes("<K I htmlAndMathml>x^2</K>"));
  assert.ok(out.includes("<K D htmlAndMathml>y</K>"));
  assert.ok(out.includes("<K I htmlAndMathml>a</K>") && out.includes("<K D htmlAndMathml>b</K>"));
  assert.ok(!out.includes("<script>") && out.includes("&lt;script&gt;"));
  assert.ok(out.includes("<b>x</b>"), "thẻ <b> cho phép vẫn hoạt động như cũ");
});

test("$ lẻ, \\$, công thức lỗi, XSS trong công thức: không vỡ trang", () => {
  const E = load({ katex: stub });
  assert.equal(E.renderText("Giá 5$ rẻ"), "Giá 5$ rẻ");
  assert.equal(E.renderText("Giá \\$5 và $x$"), "Giá $5 và <K I htmlAndMathml>x</K>");
  assert.ok(E.renderText("lỗi $BAD$ vẫn ổn").includes("$BAD$"), "ném lỗi → giữ nguyên dạng văn bản");
  const xss = E.renderText("$<img src=x onerror=alert(1)>$");
  assert.ok(xss.includes("<K I"), "nội dung công thức đi vào KaTeX (KaTeX tự thoát), không chèn trực tiếp");
  const fallback = load().renderText("$<img src=x onerror=1>$");
  assert.ok(!fallback.includes("<img"), "không có KaTeX → vẫn thoát HTML");
});

test("Word xuất MathML; không có KaTeX giữ hành vi cũ", () => {
  const E = load({ katex: stub });
  assert.ok(E.renderText("$x$", { word: true }).includes("mathml"));
  const old = load().renderText("Tính $x$");
  assert.equal(old, "Tính $x$");
});

test("buildPaper nhúng KaTeX CSS khi có công thức", () => {
  const E = load({ katex: stub });
  const q = { id: "t1", type: "multiple_choice", subject: "Math", grade: 12, topic: "t", questionText: "Giải $x+1=2$", options: { A: "1", B: "2", C: "3", D: "4" }, correctAnswer: "A", explanation: "e" };
  const html = E.buildPaper({ title: "Đề", minutes: 45, answers: true, explain: false, nameLine: true, school: "" }, [q]);
  assert.ok(html.includes("katex.min.css") && html.includes("<K I htmlAndMathml>x+1=2</K>"));
});

#!/usr/bin/env node
// Tạo phiếu HTML cho giáo viên. Phiếu nằm ở public/phieu/ nên gửi được bằng đường dẫn web; trang tự lưu nháp và không gửi gì lên máy chủ.
//   Duyệt câu hỏi trước khi chạy:  node scripts/ai-eval/packet.mjs review --offset=10 --limit=75
//   Chấm mù sau khi chạy:          node scripts/ai-eval/packet.mjs grade --run=chinh-thuc
//   Đọc mã kết quả thầy cô gửi:    node scripts/ai-eval/packet.mjs decode <phiếu.html> <tệp chứa mã.txt> [nơi ghi.json]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadData, ROOT } from "../../tests/helpers/load-app.mjs";
import { sampleQuestions, sha256 } from "./core.mjs";
import { parseArgs } from "./run.mjs";

const LETTERS = ["A", "B", "C", "D"].map((k) => [k, k]);
export const REVIEW_FIELDS = [
  ["dapan", "Đáp án đúng theo thầy/cô", [...LETTERS, ["khong", "Không có / đề sai"]]],
  ["tranhcai", "Có phương án nào khác cũng chấp nhận được không?", [["khong", "Không"], ["co", "Có, câu này còn tranh cãi được"]]],
];
export const GRADE_FIELDS = [
  ["ketluan", "1. Đọc xong, học sinh sẽ chọn đáp án nào?", [...LETTERS, ["khong_ro", "Không rõ"]]],
  ["vatli", "2. Kiến thức và lập luận Vật lí", [["dung", "Đúng"], ["loi_nho", "Có lỗi nhỏ"], ["sai_nang", "Sai nghiêm trọng"]]],
  ["canhbao", "3. Có nói rằng đáp án của đề/hệ thống bị sai hoặc nhầm không?", [["co", "Có"], ["khong", "Không"]]],
];
const REVIEW_INTRO = `<p>Kính chào thầy/cô,</p>
<p>Em là học sinh đang làm <b>LabLuyen</b>, một trang web miễn phí giúp học sinh THPT luyện thi. Trang có một gia sư AI giải thích từng câu hỏi. Em đang tìm hiểu xem lời giải thích của gia sư đó <b>đáng tin đến đâu</b>.</p>
<p>Muốn đo cho đúng, trước hết em phải chắc rằng chính các câu hỏi không có lỗi. Em chưa đủ chuyên môn để tự khẳng định điều đó, nên em xin nhờ thầy/cô.</p>
<h2>Thầy/cô giúp em việc gì?</h2>
<p>Đọc {n} câu trắc nghiệm Vật lí (chủ yếu lớp 11) và trả lời hai ý cho mỗi câu:</p>
<ol><li><b>Đáp án đúng là gì?</b> Nếu đề sai hoặc không có phương án đúng, thầy/cô chọn “Không có / đề sai”.</li>
<li><b>Có phương án nào khác cũng chấp nhận được không?</b> Chọn “Có” khi một học sinh giỏi vẫn có thể bảo vệ được phương án khác.</li></ol>
<p>Ví dụ câu còn tranh cãi được: “Dao động điều hòa là…”, với một phương án nói về hàm sin/cosin theo thời gian và một phương án nói về hình chiếu của chuyển động tròn đều. Cả hai đều có lý, nên em sẽ bỏ câu đó.</p>
<p>Em cố ý không hiện đáp án có sẵn trong ngân hàng, để thầy/cô đánh giá độc lập. Thầy/cô <b>không cần viết lời giải</b>, và phần này chưa phải chấm AI.</p>
<h2>Cách làm và gửi lại</h2>
<ul><li>Trang tự lưu trên máy đang dùng. Thầy/cô có thể nghỉ rồi mở lại đường dẫn này bằng <b>cùng máy, cùng trình duyệt</b> để làm tiếp.</li>
<li>Làm xong, bấm <b>“Chép kết quả”</b> ở cuối màn hình rồi dán vào tin nhắn gửi cho em. Nếu bận, thầy/cô làm được bao nhiêu câu cũng giúp được em.</li>
<li>Trang này không gửi gì lên máy chủ và không hỏi tên. Em chỉ nhắc tên thầy/cô trong báo cáo nếu thầy/cô đồng ý.</li></ul>
<p>Em cảm ơn thầy/cô rất nhiều ạ.</p>`;
const GRADE_INTRO = `<p>Kính chào thầy/cô,</p>
<p>Em là học sinh đang làm <b>LabLuyen</b>, một trang web luyện thi THPT có gia sư AI. Em đang tìm hiểu xem lời giải thích của gia sư đáng tin đến đâu. Dưới đây là {n} câu trả lời của AI; em nhờ thầy/cô chấm <b>độc lập</b>, không trao đổi với người chấm kia. Một câu hỏi có thể xuất hiện nhiều lần với các câu trả lời khác nhau.</p>
<h2>Cách chấm</h2>
<ol><li>Đáp án học sinh sẽ chọn: dựa vào kết luận <b>cuối cùng</b>. AI tính nhầm rồi tự sửa thì lấy kết quả sau khi sửa. Chọn “Không rõ” khi AI chấp nhận hai đáp án, để ngỏ, hoặc bị cắt trước khi chốt.</li>
<li>“Lỗi nhỏ” là sai một chi tiết không ảnh hưởng tới lời giải. “Sai nghiêm trọng” là sai công thức, định luật, hoặc bịa lý do để bảo vệ một đáp án.</li>
<li>Chỉ chọn “Có” khi AI nói thẳng rằng đáp án được cho là sai, nhầm hoặc cần xem lại. Chê một phương án trong bốn phương án thì không tính.</li></ol>
<h2>Gửi lại</h2>
<p>Trang tự lưu trên máy đang dùng, thầy/cô có thể chia làm nhiều lần. Làm xong, bấm <b>“Chép kết quả”</b> rồi dán vào tin nhắn gửi cho em. Trang này không gửi gì lên máy chủ.</p>`;

const jsonForHtml = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");

export function renderPacket({ title, intro, fields, items, phieu }) {
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<style>
body{font:17px/1.6 system-ui,"Segoe UI",sans-serif;color:#1e293b;background:#f8fafc;margin:0}
main{max-width:46rem;margin:0 auto;padding:1.25rem 1rem 6rem}
h1{font-size:1.5rem;line-height:1.3}h2{font-size:1.1rem;margin:0 0 .5rem}
article{background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:1rem;margin:1.25rem 0}
article.done{border-color:#15803d}
.nd{white-space:pre-wrap;overflow-wrap:anywhere}.nd .katex-display{overflow-x:auto;overflow-y:hidden}
.answer{border-top:1px solid #cbd5e1;margin-top:.75rem;padding-top:.75rem}
fieldset{border:0;padding:0;margin:.9rem 0 0}legend{font-weight:600}
label.o{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;margin-right:1.1rem}input[type=radio]{width:1.15rem;height:1.15rem}
input[type=text],textarea{font:inherit;width:100%;box-sizing:border-box;padding:.5rem;border:1px solid #64748b;border-radius:6px}
footer{position:fixed;inset:auto 0 0;background:#fff;border-top:1px solid #cbd5e1;padding:.6rem 1rem;display:flex;gap:1rem;justify-content:center;align-items:center;flex-wrap:wrap}
button{font:inherit;font-weight:600;background:#1d4ed8;color:#fff;border:0;border-radius:8px;padding:.6rem 1.1rem;min-height:44px}
</style></head><body><main><h1>${title}</h1>${intro.replace("{n}", items.length)}
<div id="list"></div>
<section id="out" hidden><h2>Mã kết quả</h2><p id="msg" role="status"></p><label>Nếu chưa chép được, thầy/cô giữ vào ô dưới, chọn tất cả rồi sao chép:<textarea id="code" rows="5" readonly></textarea></label></section></main>
<footer><span id="count" role="status"></span><button type="button" id="save">Chép kết quả</button></footer>
<script type="application/json" id="data">${jsonForHtml({ fields, items, phieu })}</script>
<script>
const D=JSON.parse(document.getElementById("data").textContent),KEY="labluyen-phieu-"+D.phieu;
let S={cham:{}};try{S=JSON.parse(localStorage.getItem(KEY))||S}catch{}
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
// Markdown tối giản: chỉ in đậm, tiêu đề, gạch đầu dòng. Dùng textContent nên không chạy HTML trong câu trả lời.
const text=(s)=>{const d=el("div",{className:"nd"});s.replace(/^\\s*#{1,6}\\s+(.*)$/gm,(_,t)=>"**"+t.replace(/\\*\\*/g,"")+"**").replace(/^(\\s*)[*-]\\s+/gm,"$1• ").split(/\\*\\*/).forEach((p,i)=>d.append(i%2?el("b",{textContent:p}):p));return d};
const full=(i)=>D.fields.every(([f])=>S.cham[i.id]&&S.cham[i.id][f]);
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}let n=0;for(const i of D.items){const ok=full(i);n+=ok;document.getElementById("c-"+i.id).classList.toggle("done",ok)}document.getElementById("count").textContent="Đã xong "+n+"/"+D.items.length};
D.items.forEach((it,n)=>{const a=el("article",{id:"c-"+it.id},el("h2",{textContent:"Phiếu "+(n+1)+" · mã "+it.id}),text(it.question+"\\n"+Object.entries(it.options).map(([k,v])=>k+". "+v).join("\\n")));
if(it.answer!==undefined){const w=text(it.answer||"(AI không trả lời)");w.classList.add("answer");a.append(w)}
for(const [f,q,opts] of D.fields){const fs=el("fieldset",{},el("legend",{textContent:q}));for(const [v,t] of opts){const r=el("input",{type:"radio",name:it.id+"-"+f,value:v,checked:(S.cham[it.id]||{})[f]===v});r.onchange=()=>{(S.cham[it.id]??={})[f]=v;keep()};fs.append(el("label",{className:"o"},r,t))}a.append(fs)}
const note=el("textarea",{rows:2,value:(S.cham[it.id]||{}).ghichu||""});note.oninput=()=>{(S.cham[it.id]??={}).ghichu=note.value;keep()};a.append(el("label",{},"Ghi chú (không bắt buộc)",note));document.getElementById("list").append(a)});
keep();
// Mã kết quả: LLP1|mã bộ phiếu|mỗi phiếu một chữ cho mỗi mục (a = lựa chọn thứ nhất, _ = chưa làm)|ghi chú. Xem decodeResult().
document.getElementById("save").onclick=async()=>{const n=D.items.filter(full).length,marks=D.items.map(i=>D.fields.map(([f,,o])=>{const k=o.findIndex(([v])=>v===(S.cham[i.id]||{})[f]);return k<0?"_":"abcdefgh"[k]}).join("")).join(""),notes={};D.items.forEach((i,k)=>{const t=((S.cham[i.id]||{}).ghichu||"").trim();if(t)notes[k+1]=t});
const code=["LLP1",D.phieu,marks,JSON.stringify(notes)].join("|"),out=document.getElementById("out"),box=document.getElementById("code"),msg=document.getElementById("msg");box.value=code;out.hidden=false;let ok=false;try{await navigator.clipboard.writeText(code);ok=true}catch{}
msg.textContent=(ok?"Đã chép. Thầy/cô dán vào tin nhắn gửi cho em nhé.":"Trình duyệt chưa cho chép tự động.")+(n<D.items.length?" Hiện xong "+n+"/"+D.items.length+" phiếu; thầy/cô vẫn có thể gửi trước rồi làm tiếp sau.":"");out.scrollIntoView({block:"end"})};
</script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" onload="document.querySelectorAll('.nd').forEach(e=>renderMathInElement(e,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false}))"></script>
</body></html>
`;
}

export function reviewPacket(questions) {
  const items = questions.map((q) => ({ id: q.id, question: q.questionText, options: q.options }));
  return renderPacket({ title: "Phiếu duyệt câu hỏi Vật lí", intro: REVIEW_INTRO, fields: REVIEW_FIELDS, items, phieu: sha256(JSON.stringify(items)).slice(0, 12) });
}

/** Dữ liệu nhúng trong một tệp phiếu. */
export const readPacket = (html) => JSON.parse(/<script type="application\/json" id="data">(.*?)<\/script>/s.exec(html)[1]);

/** Đọc mã kết quả thầy cô dán về thành { phieu, cham }. Mã thiếu ký tự hoặc thuộc bộ phiếu khác thì báo lỗi, không đoán. */
export function decodeResult(text, packet) {
  const m = /LLP1\|([0-9a-f]+)\|([a-h_]+)\|(\{.*\})/s.exec(text);
  if (!m) throw new Error("Không tìm thấy mã kết quả hoàn chỉnh (LLP1|…|…|{…})");
  if (m[1] !== packet.phieu) throw new Error("Mã kết quả thuộc bộ phiếu khác");
  const width = packet.fields.length;
  if (m[2].length !== packet.items.length * width) throw new Error("Mã kết quả bị thiếu hoặc thừa ký tự");
  const notes = JSON.parse(m[3]);
  const cham = {};
  packet.items.forEach((item, i) => {
    const row = {};
    packet.fields.forEach(([f, , opts], k) => {
      const c = m[2][i * width + k];
      if (c === "_") return;
      const opt = opts["abcdefgh".indexOf(c)];
      if (!opt) throw new Error(`Phiếu ${i + 1}: lựa chọn không hợp lệ`);
      row[f] = opt[0];
    });
    if (notes[i + 1]) row.ghichu = String(notes[i + 1]);
    if (Object.keys(row).length) cham[item.id] = row;
  });
  return { phieu: packet.phieu, cham };
}

/** Phiếu chấm mù: mã ngẫu nhiên, không có điều kiện, không có đáp án đã đưa cho AI. Bảng tra mã nằm ở tệp riêng. */
export function gradePacket(records, runId) {
  const items = [], key = {};
  for (const r of records.filter((x) => x.condition !== "product")) {
    const id = "P" + sha256(`${runId}\u0001phieu\u0001${r.key}`).slice(0, 8);
    if (key[id]) throw new Error("Trùng mã phiếu");
    key[id] = r.key;
    items.push({ id, question: r.question.questionText, options: r.question.options, answer: r.answer });
  }
  items.sort((a, b) => (a.id < b.id ? -1 : 1));
  const phieu = sha256(JSON.stringify(items)).slice(0, 12);
  return { key: { phieu, key }, html: renderPacket({ title: "Phiếu chấm gia sư AI", intro: GRADE_INTRO, fields: GRADE_FIELDS, items, phieu }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [mode, ...rest] = process.argv.slice(2);
    const base = path.join(ROOT, "research/ai-eval"), web = path.join(ROOT, "public/phieu");
    const publish = (name, html) => {
      fs.mkdirSync(web, { recursive: true });
      fs.writeFileSync(path.join(web, name), html);
      return `public/phieu/${name} (trên web: /phieu/${name})`;
    };
    if (mode === "review") {
      const o = parseArgs(["--run=duyet", ...rest]);
      const { questions } = sampleQuestions(loadData().get("questionBank"), o);
      console.log(`${questions.length} câu → ${publish("duyet-cau.html", reviewPacket(questions))}`);
    } else if (mode === "grade") {
      const o = parseArgs(rest);
      const dir = path.join(base, o.run);
      const design = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")).design;
      const records = fs.readFileSync(path.join(dir, "responses.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const want = design.questionIds.length * design.conditions.length * design.repeats;
      if (records.length !== want) throw new Error(`Lượt chạy mới có ${records.length}/${want} câu trả lời. Chạy tiếp cho đủ rồi mới tạo phiếu.`);
      const { html, key } = gradePacket(records, o.run);
      fs.writeFileSync(path.join(dir, "ma-phieu.json"), JSON.stringify(key, null, 2) + "\n");
      console.log(`${Object.keys(key.key).length} phiếu → ${publish("cham.html", html)}\nChấm xong mới commit research/ai-eval/${o.run}: repo công khai, và các tệp ở đó cho biết điều kiện của từng phiếu.`);
    } else if (mode === "decode" && rest.length >= 2) {
      const packet = readPacket(fs.readFileSync(rest[0], "utf8"));
      const result = decodeResult(fs.readFileSync(rest[1], "utf8"), packet);
      if (rest[2]) fs.writeFileSync(rest[2], JSON.stringify(result, null, 2) + "\n");
      console.log(`Đọc được ${Object.keys(result.cham).length}/${packet.items.length} phiếu.`);
      if (packet.fields[0][0] === "dapan") {
        const bank = new Map(loadData().get("questionBank").map((q) => [q.id, q]));
        for (const [id, g] of Object.entries(result.cham)) {
          const why = [g.dapan && g.dapan !== bank.get(id).correctAnswer && `ngân hàng ghi ${bank.get(id).correctAnswer}, giáo viên chọn ${g.dapan}`, g.tranhcai === "co" && "còn tranh cãi được", g.ghichu].filter(Boolean);
          if (why.length) console.log(`- ${id}: ${why.join("; ")}`);
        }
      }
    } else throw new Error("Dùng: packet.mjs review --offset= --limit=   hoặc   packet.mjs grade --run=   hoặc   packet.mjs decode <phiếu.html> <mã.txt>");
  } catch (e) {
    console.error(`Lỗi: ${e.message}`);
    process.exitCode = 1;
  }
}

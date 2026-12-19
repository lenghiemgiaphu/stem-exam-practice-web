/* builder.js — P7·M2.2: Trình tạo đề (#/builder) + liên kết chia sẻ (#/exam-share/<token>).
 * Phần thuần (chọn câu cân theo chuyên đề, xáo mã đề, mã hóa liên kết) nằm trong LabP7.Builder và có test.
 * Đề lưu ở máy: labluyen_custom_exams_<uid> (LabP7.CustomExams); làm đề dùng lại luồng đề thi sẵn có qua LabApp.examById. */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P) return;
  const { App, esc, ICON } = P;
  const SUBJ = typeof SUBJECTS !== "undefined" ? SUBJECTS : {};
  const QT = typeof QUESTION_TYPES !== "undefined" ? QUESTION_TYPES : {};
  const DIFF = typeof DIFFICULTY !== "undefined" ? DIFFICULTY : {};
  const TYPE_ORDER = ["multiple_choice", "true_false", "short_answer", "drag_drop"];
  const CODES = ["A", "B", "C", "D"];

  /* ====================== PHẦN THUẦN ====================== */
  const hash = (s) => {
    let h = 2166136261;
    for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shuffle = (arr, rand = Math.random) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // Cấu trúc THPT tham khảo (Phụ lục A) — chỉ là mẫu gợi ý, người dùng chỉnh được; cần rà lại mỗi năm học.
  const TEMPLATES = {
    thpt: {
      Math: { counts: { multiple_choice: 12, true_false: 4, short_answer: 6 }, minutes: 90 },
      Physics: { counts: { multiple_choice: 18, true_false: 4, short_answer: 6 }, minutes: 50 },
      Chemistry: { counts: { multiple_choice: 18, true_false: 4, short_answer: 6 }, minutes: 50 },
      Biology: { counts: { multiple_choice: 18, true_false: 4, short_answer: 6 }, minutes: 50 },
      English: { counts: { multiple_choice: 40 }, minutes: 50 },
    },
  };

  /** Chọn ngẫu nhiên có kiểm soát: cân theo chuyên đề (xoay vòng), câu cùng đoạn văn đi theo nhóm, không lặp câu.
   *  Trả về { picked:[id…], shortage:{type:số câu thiếu} }. */
  function pickBalanced(pool, counts, rand = Math.random, taken = new Set()) {
    const picked = [];
    const shortage = {};
    for (const type of TYPE_ORDER) {
      const want = Math.max(0, Math.floor(counts[type] || 0));
      if (!want) continue;
      const units = new Map();
      pool.filter((q) => q.type === type && !taken.has(q.id)).forEach((q) => {
        const k = q.passageId ? `p:${q.passageId}` : `q:${q.id}`;
        if (!units.has(k)) units.set(k, []);
        units.get(k).push(q);
      });
      const byTopic = new Map();
      for (const u of units.values()) {
        const t = u[0].topic || "";
        if (!byTopic.has(t)) byTopic.set(t, []);
        byTopic.get(t).push(u);
      }
      const topics = shuffle([...byTopic.keys()], rand);
      topics.forEach((t) => byTopic.set(t, shuffle(byTopic.get(t), rand)));
      const got = [];
      let progress = true;
      while (got.length < want && progress) {
        progress = false;
        for (const t of topics) {
          const list = byTopic.get(t);
          while (list.length) {
            const u = list.shift();
            if (got.length + u.length <= want) { got.push(...u); progress = true; break; }
          }
          if (got.length >= want) break;
        }
      }
      if (got.length < want) shortage[type] = want - got.length;
      got.forEach((q) => taken.add(q.id));
      picked.push(...got.map((q) => q.id));
    }
    return { picked, shortage };
  }

  // Không xáo đáp án nếu có phương án tham chiếu phương án khác ("A và B", "tất cả các ý trên"…).
  const UNSAFE_OPT = /(\b[A-D]\b\s*(,|và|and|&|hoặc|or)\s*\b[A-D]\b)|(all|none|both) of the above|tất cả (các )?(ý|đáp án|phương án)|cả [A-D]\b|không có (đáp án|phương án) nào/i;

  function variantOf(q, rand) {
    if (q.type === "multiple_choice" && q.options) {
      const keys = Object.keys(q.options);
      if (keys.some((k) => UNSAFE_OPT.test(String(q.options[k])))) return q;
      const perm = shuffle(keys, rand);
      const options = {};
      let correct = q.correctAnswer;
      keys.forEach((nk, i) => {
        options[nk] = q.options[perm[i]];
        if (perm[i] === q.correctAnswer) correct = nk;
      });
      return { ...q, options, correctAnswer: correct };
    }
    if (q.type === "true_false" && Array.isArray(q.statements)) return { ...q, statements: shuffle(q.statements, rand) }; // isTrue đi theo từng ý
    return q;
  }

  /** Mã đề: mã đầu tiên giữ nguyên thứ tự gốc; các mã sau xáo thứ tự câu (đoạn văn giữ liền nhau) và đáp án bằng PRNG có hạt giống. */
  function makeVersion(questions, code, { examId = "x", shuffleOn = true } = {}) {
    const idx = CODES.indexOf(code);
    if (!shuffleOn || idx <= 0) return { code, questions: [...questions] };
    const rand = seeded(hash(`${examId}|${code}`));
    const out = [];
    TYPE_ORDER.forEach((type) => {
      const list = questions.filter((q) => q.type === type);
      const units = [];
      const seen = new Map();
      list.forEach((q) => {
        if (!q.passageId) return units.push([q]);
        if (!seen.has(q.passageId)) { seen.set(q.passageId, []); units.push(seen.get(q.passageId)); }
        seen.get(q.passageId).push(q);
      });
      shuffle(units, rand).forEach((u) => u.forEach((q) => out.push(variantOf(q, rand))));
    });
    return { code, questions: out };
  }

  // Đáp án chuẩn (dùng để kiểm tra chấm điểm và làm bảng đáp án).
  function perfectAnswer(q) {
    if (q.type === "multiple_choice") return q.correctAnswer;
    if (q.type === "true_false") return Object.fromEntries(q.statements.map((s, i) => [i, s.isTrue]));
    if (q.type === "drag_drop") return Object.fromEntries(q.slots.map((_, i) => [i, `c${i}`]));
    return q.correctAnswer;
  }
  function keyText(q) {
    if (q.type === "multiple_choice") return q.correctAnswer;
    if (q.type === "true_false") return q.statements.map((s, i) => `${"abcd"[i]}${s.isTrue ? "Đ" : "S"}`).join(" ");
    if (q.type === "short_answer") return String(q.correctAnswer);
    return "ghép";
  }

  // --- Liên kết chia sẻ không cần backend: base64url({t,m,q}) ---
  const b64 = {
    enc(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    },
    dec(tok) {
      const pad = tok.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
      return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    },
  };
  const MAX_TOKEN = 6000;
  const MAX_SHARE_Q = 200;
  const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
  function encodeShare({ title, minutes, ids }) {
    return b64.enc(JSON.stringify({ t: String(title || "").slice(0, 80), m: Math.round(minutes) || 45, q: ids.slice(0, MAX_SHARE_Q) }));
  }
  /** Kiểm tra nghiêm ngặt; ID lạ bị bỏ qua (đếm vào dropped). isValidId(id) → boolean. */
  function decodeShare(token, isValidId) {
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]+$/.test(token) || token.length > MAX_TOKEN) return { ok: false, error: "Liên kết không hợp lệ." };
    let j;
    try { j = JSON.parse(b64.dec(token)); } catch { return { ok: false, error: "Liên kết bị hỏng hoặc không đọc được." }; }
    if (!P.isObj(j) || !Array.isArray(j.q) || j.q.length > MAX_SHARE_Q * 2) return { ok: false, error: "Liên kết không đúng định dạng." };
    const seen = new Set();
    const ids = [];
    let dropped = 0;
    for (const id of j.q) {
      if (typeof id !== "string" || !ID_RE.test(id) || !P.safeKey(id) || !isValidId(id) || seen.has(id)) { dropped++; continue; }
      seen.add(id);
      if (ids.length < MAX_SHARE_Q) ids.push(id);
    }
    if (!ids.length) return { ok: false, error: "Đề này không có câu hỏi nào còn trong ngân hàng." };
    const title = String(typeof j.t === "string" ? j.t : "Đề được chia sẻ").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 80) || "Đề được chia sẻ";
    const minutes = Math.min(300, Math.max(1, Math.round(Number(j.m)) || 45));
    return { ok: true, title, minutes, ids, dropped };
  }

  P.Builder = { TEMPLATES, TYPE_ORDER, CODES, hash, seeded, shuffle, pickBalanced, variantOf, makeVersion, perfectAnswer, keyText, encodeShare, decodeShare };

  /* ====================== GIAO DIỆN ====================== */
  const bankQ = () => (typeof questionBank !== "undefined" ? questionBank : []);
  let bankIdSet = null;
  const isBankId = (id) => (bankIdSet || (bankIdSet = new Set(bankQ().map((q) => q.id)))).has(id);
  const qOf = (id) => App.bankById.get(id);
  const stem = (q, n = 140) => {
    const t = String(App.displayText(q, 0) || "").replace(/\s+/g, " ").trim();
    return t.length > n ? `${t.slice(0, n)}…` : t;
  };
  const defaultMinutes = (n) => Math.max(10, Math.ceil((n * 1.5) / 5) * 5);

  const blankW = () => ({ step: 1, editId: null, subject: "Math", template: "free", topics: [], f: { grade: "", topic: "", level: "", type: "" }, counts: { multiple_choice: 0, true_false: 0, short_answer: 0, drag_drop: 0 }, picked: [], title: "", minutes: 45, shuffleOn: false, versions: 1, shortage: {}, poolPage: 1, savedId: null, minutesTouched: false });
  let W = blankW();

  const poolAll = () => bankQ().filter((q) => q.subject === W.subject);
  const poolFiltered = () =>
    poolAll().filter((q) => (!W.f.grade || String(q.grade) === W.f.grade) && (!W.f.topic || q.topic === W.f.topic) && (!W.f.level || q.difficulty === W.f.level) && (!W.f.type || q.type === W.f.type) && (W.template !== "topic" || !W.topics.length || W.topics.includes(q.topic)));
  const avail = (type) => poolFiltered().filter((q) => q.type === type).length;

  function applyTemplate() {
    const counts = { multiple_choice: 0, true_false: 0, short_answer: 0, drag_drop: 0 };
    if (W.template === "thpt") {
      const t = TEMPLATES.thpt[W.subject];
      Object.assign(counts, t.counts);
      if (!W.minutesTouched) W.minutes = t.minutes;
    }
    W.counts = counts;
  }

  const crumbs = (cur) => `<nav aria-label="Breadcrumb" class="p7-crumbs"><a href="#/">Trang chủ</a><span aria-hidden="true">/</span><a href="#/exams">Đề thi</a><span aria-hidden="true">/</span><span aria-current="page">${esc(cur)}</span></nav>`;
  const stepper = () => `<ol class="p7-stepper" aria-label="Các bước tạo đề">${["Cấu trúc", "Chọn câu", "Hoàn tất"].map((t, i) => `<li class="${i + 1 < W.step ? "is-done" : ""}" ${i + 1 === W.step ? 'aria-current="step"' : ""}><b>${i + 1 < W.step ? "✓" : i + 1}</b><span>${t}</span></li>`).join("")}</ol>`;

  /* ---------- Bước 1 ---------- */
  function step1() {
    const topics = [...new Set(poolAll().map((q) => q.topic))].sort((a, b) => a.localeCompare(b, "vi"));
    return `<h2 class="p7-h2" id="p7b-h" tabindex="-1">Bước 1 · Chọn môn và cấu trúc</h2>
      <fieldset class="p7-fieldset"><legend class="p7-label">Môn học</legend><div class="p7-choices">${Object.keys(SUBJ).map((k) => `<label class="p7-choice"><input type="radio" name="subject" value="${k}" ${W.subject === k ? "checked" : ""}/><span>${esc(SUBJ[k].label)}</span></label>`).join("")}</div></fieldset>
      <fieldset class="p7-fieldset"><legend class="p7-label">Mẫu cấu trúc</legend><div class="p7-choices p7-col">
        <label class="p7-choice"><input type="radio" name="template" value="free" ${W.template === "free" ? "checked" : ""}/><span><b>Tự do</b> — bạn tự chọn từng câu</span></label>
        <label class="p7-choice"><input type="radio" name="template" value="thpt" ${W.template === "thpt" ? "checked" : ""}/><span><b>Cấu trúc THPT (tham khảo)</b> — ${esc(Object.entries(TEMPLATES.thpt[W.subject].counts).map(([t, n]) => `${QT[t].label} ${n}`).join(" · "))}</span></label>
        <label class="p7-choice"><input type="radio" name="template" value="topic" ${W.template === "topic" ? "checked" : ""}/><span><b>Theo chuyên đề</b> — chỉ lấy câu từ các chuyên đề bạn chọn</span></label></div></fieldset>
      ${W.template === "thpt" ? '<p class="p7-note-info">Cấu trúc tham khảo, có thể thay đổi theo từng năm. Bạn vẫn chỉnh số câu ở bước sau. Nếu ngân hàng không đủ câu, ứng dụng sẽ báo thiếu và không lặp câu.</p>' : ""}
      ${W.template === "topic" ? `<fieldset class="p7-fieldset"><legend class="p7-label">Chuyên đề (chọn nhiều)</legend><div class="p7-choices">${topics.map((t) => `<label class="p7-choice"><input type="checkbox" name="topics" value="${esc(t)}" ${W.topics.includes(t) ? "checked" : ""}/><span>${esc(t)}</span></label>`).join("")}</div></fieldset>` : ""}`;
  }

  /* ---------- Bước 2 ---------- */
  function countsHtml() {
    return `<div class="p7-counts" role="group" aria-label="Số câu mỗi dạng">${TYPE_ORDER.map((t) => {
      const a = avail(t);
      const have = W.picked.filter((id) => (qOf(id) || {}).type === t).length;
      return `<label class="p7-count"><span>${esc(QT[t].label)}</span><input type="number" class="field" min="0" max="${a}" value="${W.counts[t] || 0}" data-b="count" data-type="${t}" ${a ? "" : "disabled"} aria-describedby="p7b-av-${t}"/><small id="p7b-av-${t}">có ${a} · đã chọn ${have}</small></label>`;
    }).join("")}</div>`;
  }
  function pickedHtml() {
    if (!W.picked.length) return `<p class="p7-muted p7-pad">Chưa có câu nào. Dùng “Chọn ngẫu nhiên” hoặc thêm từng câu từ ngân hàng.</p>`;
    return `<ol class="p7-picked" id="p7b-picked-list">${W.picked.map((id, i) => {
      const q = qOf(id);
      if (!q) return "";
      return `<li draggable="true" data-id="${esc(id)}" data-i="${i}"><span class="p7-grip" data-b="grip" aria-hidden="true" title="Kéo để đổi thứ tự (bàn phím: dùng nút ▲ ▼)">⠿</span><span class="p7-num">${i + 1}</span><div class="p7-pbody"><div class="p7-qmeta"><span class="p7-tag">${esc(QT[q.type].label)}</span><span class="p7-tag">Lớp ${q.grade}</span><span class="p7-tag">${esc(q.topic)}</span></div><p>${App.rich(stem(q, 110))}</p></div>
        <div class="p7-pbtn"><button type="button" class="p7-iconbtn" data-b="up" data-id="${esc(id)}" aria-label="Chuyển câu ${i + 1} lên" ${i === 0 ? "disabled" : ""}>${ICON.up}</button>
        <button type="button" class="p7-iconbtn" data-b="down" data-id="${esc(id)}" aria-label="Chuyển câu ${i + 1} xuống" ${i === W.picked.length - 1 ? "disabled" : ""}>${ICON.down}</button>
        <button type="button" class="p7-iconbtn" data-b="swap" data-id="${esc(id)}" aria-label="Thay câu ${i + 1} bằng câu khác cùng dạng">${ICON.shuffle}</button>
        <button type="button" class="p7-iconbtn" data-b="remove" data-id="${esc(id)}" aria-label="Bỏ câu ${i + 1}">${ICON.trash}</button></div></li>`;
    }).join("")}</ol>`;
  }
  const PAGE = 15;
  function poolHtml() {
    const list = poolFiltered().filter((q) => !W.picked.includes(q.id));
    const shown = list.slice(0, W.poolPage * PAGE);
    if (!list.length) return `<p class="p7-muted p7-pad">Không còn câu nào khớp bộ lọc.</p>`;
    return `<ul class="p7-pool">${shown.map((q) => `<li><div class="p7-pbody"><div class="p7-qmeta"><span class="p7-tag">${esc(QT[q.type].label)}</span><span class="p7-tag">Lớp ${q.grade}</span><span class="p7-tag">${esc(q.topic)}</span>${DIFF[q.difficulty] ? `<span class="p7-tag">${esc(DIFF[q.difficulty].label)}</span>` : ""}</div><p>${App.rich(stem(q, 110))}</p></div>
      <button type="button" class="btn btn-secondary btn-sm" data-b="add" data-id="${esc(q.id)}" aria-label="Thêm câu: ${esc(stem(q, 50))}">${ICON.plus}Thêm</button></li>`).join("")}</ul>${list.length > shown.length ? `<div class="p7-center"><button type="button" class="btn btn-secondary" data-b="more">Hiện thêm (${list.length - shown.length})</button></div>` : ""}`;
  }
  function step2() {
    const topics = [...new Set(poolAll().map((q) => q.topic))].sort((a, b) => a.localeCompare(b, "vi"));
    const grades = [...new Set(poolAll().map((q) => q.grade))].sort();
    const o = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`;
    return `<h2 class="p7-h2" id="p7b-h" tabindex="-1">Bước 2 · Chọn câu hỏi</h2>
      <div class="p7-filters" role="group" aria-label="Bộ lọc câu hỏi">
        <label>Lớp<select class="field" data-b="filter" data-k="grade"><option value="">Tất cả</option>${grades.map((g) => o(g, `Lớp ${g}`, W.f.grade)).join("")}</select></label>
        <label>Chuyên đề<select class="field" data-b="filter" data-k="topic"><option value="">Tất cả</option>${topics.map((t) => o(t, t, W.f.topic)).join("")}</select></label>
        <label>Mức độ<select class="field" data-b="filter" data-k="level"><option value="">Tất cả</option>${Object.keys(DIFF).map((k) => o(k, DIFF[k].label, W.f.level)).join("")}</select></label>
        <label>Dạng câu<select class="field" data-b="filter" data-k="type"><option value="">Tất cả</option>${TYPE_ORDER.map((t) => o(t, QT[t].label, W.f.type)).join("")}</select></label></div>
      <div id="p7b-counts">${countsHtml()}</div>
      <div class="p7-actions p7-left"><button type="button" class="btn btn-primary" data-b="random">${ICON.shuffle}Chọn ngẫu nhiên theo số câu</button><button type="button" class="btn btn-ghost" data-b="clear">Xóa danh sách</button></div>
      <p id="p7b-short" class="p7-note-info" role="status" ${Object.keys(W.shortage).length ? "" : "hidden"}>${shortageText()}</p>
      <div class="p7-cols"><section aria-labelledby="p7b-pt"><h3 class="p7-h3" id="p7b-pt">Đề của bạn (<span id="p7b-n">${W.picked.length}</span> câu)</h3><div id="p7b-picked">${pickedHtml()}</div></section>
      <section aria-labelledby="p7b-bt"><h3 class="p7-h3" id="p7b-bt">Ngân hàng câu hỏi</h3><div id="p7b-pool">${poolHtml()}</div></section></div>`;
  }
  const shortageText = () => `Ngân hàng không đủ câu: thiếu ${Object.entries(W.shortage).map(([t, n]) => `${n} câu ${QT[t].label}`).join(", ")}. Đề được thu nhỏ theo số câu hiện có (không lặp câu); bạn có thể bỏ bớt bộ lọc hoặc thêm tay.`;

  /* ---------- Bước 3 ---------- */
  function step3() {
    const n = W.picked.length;
    const byType = TYPE_ORDER.map((t) => [t, W.picked.filter((id) => (qOf(id) || {}).type === t).length]).filter(([, c]) => c);
    return `<h2 class="p7-h2" id="p7b-h" tabindex="-1">Bước 3 · Hoàn tất</h2>
      <p class="p7-muted">${n} câu · ${esc(byType.map(([t, c]) => `${QT[t].label} ${c}`).join(" · "))}</p>
      <label class="p7-label" for="p7b-title">Tên đề</label><input id="p7b-title" class="field p7-input p7-wide" maxlength="120" value="${esc(W.title)}" placeholder="Ví dụ: Kiểm tra giữa kì ${esc((SUBJ[W.subject] || {}).label || "")}" data-b="title" />
      <label class="p7-label" for="p7b-min">Thời gian làm bài (phút)</label><input id="p7b-min" type="number" min="1" max="300" class="field p7-input" value="${W.minutes}" data-b="minutes" />
      <fieldset class="p7-fieldset"><legend class="p7-label">Mã đề</legend>
        <label class="p7-check"><input type="checkbox" data-b="shuffleOn" ${W.shuffleOn ? "checked" : ""}/> Xáo thứ tự câu và đáp án (cho nhiều mã đề)</label>
        <label class="p7-label" for="p7b-ver">Số mã đề</label><select id="p7b-ver" class="field p7-input" data-b="versions" ${W.shuffleOn ? "" : "disabled"}>${[1, 2, 3, 4].map((v) => `<option value="${v}" ${W.versions === v ? "selected" : ""}>${v} mã đề${v > 1 ? ` (${CODES.slice(0, v).join(", ")})` : ""}</option>`).join("")}</select>
        <p class="p7-muted">Mã A giữ nguyên thứ tự gốc. Các mã còn lại xáo bằng hạt giống cố định nên cùng một đề luôn ra cùng mã đề.</p></fieldset>`;
  }

  /* ---------- Bước 4: kết quả ---------- */
  function keyTable(exam) {
    const qs = exam.questions.map(qOf).filter(Boolean);
    const vers = CODES.slice(0, exam.versions.shuffle ? exam.versions.count : 1).map((c) => makeVersion(qs, c, { examId: exam.examId, shuffleOn: exam.versions.shuffle }));
    const n = qs.length;
    const head = `<tr><th scope="col">Câu</th>${vers.map((v) => `<th scope="col">Mã ${v.code}</th>`).join("")}</tr>`;
    const rows = Array.from({ length: n }, (_, i) => `<tr><th scope="row">${i + 1}</th>${vers.map((v) => `<td>${esc(keyText(v.questions[i]))}</td>`).join("")}</tr>`).join("");
    return `<div class="p7-tablewrap"><table class="p7-key"><caption class="p7-sr">Bảng đáp án theo từng mã đề</caption><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
  }
  function shareUrl(exam) {
    return `${location.origin}${location.pathname}#/exam-share/${encodeShare({ title: exam.title, minutes: exam.minutes, ids: exam.questions })}`;
  }
  function stepDone() {
    const exam = P.CustomExams.get(W.savedId);
    if (!exam) return `<p class="p7-err">Không tìm thấy đề vừa lưu.</p>`;
    const mc = exam.questions.map(qOf).filter((q) => q && q.type === "multiple_choice" && !q.passageId).length;
    return `<h2 class="p7-h2" id="p7b-h" tabindex="-1">Đã lưu: ${esc(exam.title)}</h2>
      <p class="p7-muted">${exam.questions.length} câu · ${exam.minutes} phút · ${exam.versions.shuffle ? exam.versions.count : 1} mã đề. Đề nằm trong mục “Đề của tôi” ở trang Đề thi.</p>
      <div class="p7-actions p7-left">
        <button type="button" class="btn btn-primary" data-action="open-exam-settings" data-exam="${esc(exam.examId)}">${ICON.play}Làm thử ngay</button>
        <button type="button" class="btn btn-secondary" data-b="export">Xuất / In đề</button>
        <button type="button" class="btn btn-secondary" data-b="live" ${mc ? "" : "disabled"} title="${mc ? "" : "Cần ít nhất 1 câu trắc nghiệm"}">Đấu trực tiếp với đề này</button>
        <button type="button" class="btn btn-secondary" data-b="share">${ICON.share}Chia sẻ liên kết</button>
        <button type="button" class="btn btn-ghost" data-b="edit">Sửa đề</button></div>
      <p id="p7b-sharemsg" class="p7-muted" role="status"></p>
      <h3 class="p7-h3">Bảng đáp án</h3>${keyTable(exam)}`;
  }

  /* ---------- Khung chính ---------- */
  function render(focus = true) {
    const body = W.step === 1 ? step1() : W.step === 2 ? step2() : W.step === 3 ? step3() : stepDone();
    const nav = W.step === 4 ? "" : `<div class="p7-actions"><button type="button" class="btn btn-secondary" data-b="prev" ${W.step === 1 ? "disabled" : ""}>Quay lại</button><button type="button" class="btn btn-primary" data-b="next">${W.step === 3 ? "Lưu đề" : "Tiếp tục"}</button></div>`;
    App.view.innerHTML = `<section class="p7-page p7-builder" data-p7-builder>${crumbs("Trình tạo đề")}<h1 class="p7-h1">Trình tạo đề</h1><p class="p7-muted p7-lead">Tạo đề từ ngân hàng câu hỏi, xuất nhiều mã đề để in, hoặc chia sẻ bằng liên kết. Đề lưu trên thiết bị này; tự đồng bộ khi đăng nhập.</p>
      ${W.step === 4 ? "" : stepper()}<form class="p7-card p7-bform" onsubmit="return false" novalidate>${body}<p id="p7b-err" class="p7-err" role="alert" hidden></p>${nav}</form></section>`;
    if (focus) document.getElementById("p7b-h")?.focus({ preventScroll: true });
  }
  const err = (msg) => { const el = document.getElementById("p7b-err"); if (el) { el.textContent = msg || ""; el.hidden = !msg; } };

  function repaintLists() {
    const a = document.getElementById("p7b-picked");
    if (!a) return;
    a.innerHTML = pickedHtml();
    document.getElementById("p7b-pool").innerHTML = poolHtml();
    document.getElementById("p7b-counts").innerHTML = countsHtml();
    document.getElementById("p7b-n").textContent = W.picked.length;
    const s = document.getElementById("p7b-short");
    s.hidden = !Object.keys(W.shortage).length;
    s.textContent = shortageText();
  }

  function randomFill() {
    const rand = Math.random;
    const res = pickBalanced(poolFiltered(), W.counts, rand);
    W.picked = res.picked;
    W.shortage = res.shortage;
    W.poolPage = 1;
    repaintLists();
    P.live(`Đã chọn ${W.picked.length} câu`);
  }
  function addQuestion(id) {
    const q = qOf(id);
    if (!q || W.picked.includes(id)) return;
    const group = q.passageId ? bankQ().filter((x) => x.passageId === q.passageId && x.type === q.type && !W.picked.includes(x.id)) : [q];
    group.forEach((x) => W.picked.push(x.id));
    if (group.length > 1) App.toast(`Đã thêm cả nhóm đoạn văn (${group.length} câu).`, "info");
    repaintLists();
  }
  function swapQuestion(id) {
    const q = qOf(id);
    if (!q) return;
    const cands = poolFiltered().filter((x) => x.type === q.type && !x.passageId && !W.picked.includes(x.id));
    if (q.passageId || !cands.length) return App.toast(q.passageId ? "Câu thuộc đoạn văn không thể thay riêng lẻ." : "Không còn câu cùng dạng để thay.", "info");
    const i = W.picked.indexOf(id);
    W.picked[i] = cands[Math.floor(Math.random() * cands.length)].id;
    repaintLists();
    document.querySelector(`#p7b-picked [data-b="swap"][data-id="${CSS.escape(W.picked[i])}"]`)?.focus();
  }
  function move(id, delta, btn) {
    const i = W.picked.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= W.picked.length) return;
    [W.picked[i], W.picked[j]] = [W.picked[j], W.picked[i]];
    repaintLists();
    const sel = `#p7b-picked [data-b="${delta < 0 ? "up" : "down"}"][data-id="${CSS.escape(id)}"]`;
    (document.querySelector(sel) || document.querySelector(`#p7b-picked [data-b="${delta < 0 ? "down" : "up"}"][data-id="${CSS.escape(id)}"]`))?.focus();
    P.live(`Câu đã chuyển sang vị trí ${j + 1}`);
  }

  function save() {
    const title = W.title.trim() || `Đề ${(SUBJ[W.subject] || {}).label || ""} ${new Date().toLocaleDateString("vi-VN")}`;
    const exam = P.CustomExams.upsert({
      examId: W.editId || P.CustomExams.newId(), title, subject: W.subject, minutes: W.minutes, createdAt: Date.now(), questions: W.picked,
      versions: { count: W.shuffleOn ? W.versions : 1, shuffle: W.shuffleOn },
    });
    if (!exam) return err("Không lưu được đề (bộ nhớ trình duyệt đầy hoặc dữ liệu không hợp lệ).");
    if (window.LabGame) window.LabGame.noteEvent({ type: "built", id: exam.examId });
    W.savedId = exam.examId;
    W.step = 4;
    render();
  }

  /* ---------- Hộp thoại xuất ---------- */
  function openExport(exam) {
    const qs = exam.questions.map(qOf).filter(Boolean);
    const codes = CODES.slice(0, exam.versions.shuffle ? exam.versions.count : 1);
    App.openModal(`<div class="p7-modal">${P.modalHead("Xuất / In đề", `${qs.length} câu`)}
      <label class="p7-label" for="p7x-code">Mã đề</label><select id="p7x-code" class="field p7-input">${codes.map((c) => `<option value="${c}">Mã đề ${c}</option>`).join("")}</select>
      <label class="p7-label" for="p7x-title">Tên đề</label><input id="p7x-title" class="field p7-input p7-wide" value="${esc(exam.title)}" />
      <label class="p7-label" for="p7x-school">Trường / đơn vị (tùy chọn)</label><input id="p7x-school" class="field p7-input p7-wide" />
      <label class="p7-check"><input id="p7x-name" type="checkbox" checked /> Dòng Họ tên / Lớp / SBD</label>
      <label class="p7-check"><input id="p7x-ans" type="checkbox" checked /> Kèm đáp án (trang cuối)</label>
      <label class="p7-check"><input id="p7x-exp" type="checkbox" /> Kèm lời giải</label>
      <p class="p7-note-info">Khuyên dùng In → Lưu PDF để công thức chính xác. Tệp Word chứa công thức dạng MathML nên có thể lệch.</p>
      <div class="p7-actions"><button type="button" class="btn btn-secondary" data-p7x="word">Tải file Word</button><button type="button" class="btn btn-primary" data-p7x="pdf">Xuất PDF / In</button></div></div>`);
    const panel = document.querySelector("#modal-root .modal-panel");
    panel.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-p7x]");
      if (!b) return;
      try { await window.LabExport.ensure(); } catch { App.toast("Không tải được công cụ xuất đề. Hãy kiểm tra kết nối mạng rồi thử lại.", "error"); return; }
      const code = panel.querySelector("#p7x-code").value;
      const title = panel.querySelector("#p7x-title").value.trim() || exam.title;
      const v = makeVersion(qs, code, { examId: exam.examId, shuffleOn: exam.versions.shuffle });
      const word = b.dataset.p7x === "word";
      const o = { title: `${title}${codes.length > 1 ? ` – Mã đề ${code}` : ""}`, school: panel.querySelector("#p7x-school").value.trim(), minutes: exam.minutes, nameLine: panel.querySelector("#p7x-name").checked, answers: panel.querySelector("#p7x-ans").checked, explain: panel.querySelector("#p7x-exp").checked && panel.querySelector("#p7x-ans").checked, meta: `Môn: ${(SUBJ[exam.subject] || {}).label || ""}${codes.length > 1 ? ` – Mã đề ${code}` : ""}` };
      const html = window.LabExport.buildPaper(o, v.questions, { word });
      const st = window.LabExport.stats();
      if (st.mathMissing) App.toast("Không tải được KaTeX: công thức sẽ hiện dạng mã LaTeX. Hãy kết nối mạng rồi xuất lại.", "error");
      if (word) { window.LabExport.downloadWord(html, `${window.LabExport.slug(o.title)}`); App.toast("Đã tải file Word.", "success"); }
      else window.LabExport.printHtml(html);
    });
  }

  /* ---------- Sự kiện ---------- */
  function onChange(e) {
    const t = e.target;
    if (!document.querySelector("[data-p7-builder]")) return;
    if (W.step === 1) {
      if (t.name === "subject") { W.subject = t.value; W.topics = []; W.f = { grade: "", topic: "", level: "", type: "" }; W.picked = []; applyTemplate(); render(false); document.querySelector(`input[name=subject][value=${t.value}]`)?.focus(); }
      else if (t.name === "template") { W.template = t.value; applyTemplate(); render(false); document.querySelector(`input[name=template][value=${t.value}]`)?.focus(); }
      else if (t.name === "topics") W.topics = [...document.querySelectorAll("input[name=topics]:checked")].map((x) => x.value);
    } else if (W.step === 2) {
      if (t.dataset.b === "filter") { W.f[t.dataset.k] = t.value; W.poolPage = 1; repaintLists(); }
      else if (t.dataset.b === "count") W.counts[t.dataset.type] = Math.max(0, Math.min(Number(t.max) || 0, Math.floor(Number(t.value)) || 0));
    } else if (W.step === 3) {
      if (t.dataset.b === "title") W.title = t.value;
      else if (t.dataset.b === "minutes") { W.minutes = Math.min(300, Math.max(1, Math.round(Number(t.value)) || 45)); W.minutesTouched = true; }
      else if (t.dataset.b === "shuffleOn") { W.shuffleOn = t.checked; if (!t.checked) W.versions = 1; render(false); document.querySelector('[data-b="shuffleOn"]')?.focus(); }
      else if (t.dataset.b === "versions") W.versions = Number(t.value) || 1;
    }
  }
  function onClick(e) {
    const b = e.target.closest("[data-b]");
    if (!b || !document.querySelector("[data-p7-builder]") || b.tagName === "SELECT" || b.tagName === "INPUT") return;
    const id = b.dataset.id;
    switch (b.dataset.b) {
      case "prev": W.step = Math.max(1, W.step - 1); render(); break;
      case "next":
        if (W.step === 1) {
          if (W.template === "topic" && !W.topics.length) return err("Hãy chọn ít nhất một chuyên đề.");
          if (!W.picked.length && W.template === "thpt") { applyTemplate(); const r = pickBalanced(poolFiltered(), W.counts); W.picked = r.picked; W.shortage = r.shortage; }
          W.step = 2; render();
        } else if (W.step === 2) {
          if (!W.picked.length) return err("Hãy chọn ít nhất một câu hỏi.");
          if (!W.title) W.title = "";
          if (!W.minutesTouched) W.minutes = W.template === "thpt" ? TEMPLATES.thpt[W.subject].minutes : defaultMinutes(W.picked.length);
          W.step = 3; render();
        } else save();
        break;
      case "random": randomFill(); break;
      case "clear": W.picked = []; W.shortage = {}; repaintLists(); break;
      case "add": addQuestion(id); break;
      case "more": W.poolPage += 1; document.getElementById("p7b-pool").innerHTML = poolHtml(); break;
      case "remove": W.picked = W.picked.filter((x) => x !== id); repaintLists(); P.live("Đã bỏ câu"); break;
      case "up": move(id, -1); break;
      case "down": move(id, 1); break;
      case "swap": swapQuestion(id); break;
      case "export": { const ex = P.CustomExams.get(W.savedId); if (ex) openExport(ex); break; }
      case "edit": { const ex = P.CustomExams.get(W.savedId); if (ex) loadForEdit(ex); render(); break; }
      case "live": {
        const ex = P.CustomExams.get(W.savedId);
        if (!ex) break;
        const ids = ex.questions.filter((x) => { const q = qOf(x); return q && q.type === "multiple_choice" && !q.passageId; });
        try { sessionStorage.setItem("labluyen_live_custom", JSON.stringify({ title: ex.title, ids })); } catch { /* bỏ qua */ }
        location.hash = "#/live/host?custom=1";
        break;
      }
      case "share": {
        const ex = P.CustomExams.get(W.savedId);
        if (!ex) break;
        const url = shareUrl(ex);
        const msg = document.getElementById("p7b-sharemsg");
        const done = () => { if (msg) msg.textContent = "Đã sao chép liên kết. Người nhận mở liên kết là xem được đề (chỉ gồm mã câu hỏi, không có dữ liệu cá nhân)."; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { if (msg) msg.innerHTML = `Sao chép thủ công: <input class="field" readonly value="${esc(url)}" onfocus="this.select()" aria-label="Liên kết chia sẻ">`; });
        else if (msg) msg.innerHTML = `Sao chép thủ công: <input class="field" readonly value="${esc(url)}" onfocus="this.select()" aria-label="Liên kết chia sẻ">`;
        break;
      }
      default:
    }
  }
  /** Logic đổi chỗ thuần (có test): đưa phần tử `id` tới chỉ số `toIndex` (theo mảng gốc), trả về mảng MỚI; id/chỉ số sai → mảng không đổi. */
  function reorderIds(list, id, toIndex) {
    const from = list.indexOf(id);
    if (from < 0 || !Number.isInteger(toIndex) || toIndex < 0 || toIndex >= list.length || from === toIndex) return list.slice();
    const out = list.slice();
    const [m] = out.splice(from, 1);
    out.splice(toIndex, 0, m);
    return out;
  }
  P.reorderIds = reorderIds;

  // Kéo-thả bằng Pointer Events (chuột + cảm ứng + bút): kéo "tay nắm" ⠿; bàn phím dùng nút ▲▼. Không chặn cuộn vì chỉ tay nắm có touch-action:none.
  let ptr = null;
  const listEl = () => document.getElementById("p7b-picked-list");
  function rowAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest("#p7b-picked-list li") : null;
  }
  function clearOver() { document.querySelectorAll("#p7b-picked-list li.drag-over, #p7b-picked-list li.is-dragging").forEach((n) => n.classList.remove("drag-over", "is-dragging")); }
  function onPtrDown(e) {
    const grip = e.target.closest && e.target.closest('#p7b-picked-list [data-b="grip"]');
    if (!grip || (e.pointerType === "mouse" && e.button !== 0)) return;
    const li = grip.closest("li");
    ptr = { id: li.dataset.id, li, target: null, pid: e.pointerId, grip };
    try { grip.setPointerCapture(e.pointerId); } catch (_) { /* thiết bị không hỗ trợ capture */ }
    li.classList.add("is-dragging");
    li.setAttribute("draggable", "false"); // chặn kéo-thả HTML5 gốc (nó sẽ hủy chuỗi pointer); khôi phục khi thả
    e.preventDefault();
  }
  function onPtrMove(e) {
    if (!ptr || e.pointerId !== ptr.pid) return;
    const list = listEl();
    if (list) { // tự cuộn khi kéo sát mép danh sách
      const r = list.getBoundingClientRect();
      if (e.clientY < r.top + 36) list.scrollTop -= 14; else if (e.clientY > r.bottom - 36) list.scrollTop += 14;
    }
    const row = rowAt(e.clientX, e.clientY);
    document.querySelectorAll("#p7b-picked-list li.drag-over").forEach((n) => n.classList.remove("drag-over"));
    ptr.target = row && row !== ptr.li ? row : null;
    if (ptr.target) ptr.target.classList.add("drag-over");
  }
  function onPtrUp(e) {
    if (!ptr || e.pointerId !== ptr.pid) return;
    const { id, target, li } = ptr;
    ptr = null;
    li.setAttribute("draggable", "true");
    clearOver();
    if (e.type === "pointercancel" || !target) return;
    const to = W.picked.indexOf(target.dataset.id);
    const next = reorderIds(W.picked, id, to);
    if (next.some((v, i) => v !== W.picked[i])) {
      W.picked = next;
      repaintLists();
      P.live(`Câu đã chuyển sang vị trí ${to + 1}`);
    }
  }

  // Kéo-thả HTML5 cũ (giữ cho chuột; bị bỏ qua khi đang kéo bằng tay nắm).
  let dragId = null;
  function onDrag(e) {
    if (e.type === "dragstart" && ptr) { e.preventDefault(); return; }
    const li = e.target.closest && e.target.closest("#p7b-picked-list li");
    if (e.type === "dragstart" && li) { dragId = li.dataset.id; e.dataTransfer && (e.dataTransfer.effectAllowed = "move"); }
    else if (e.type === "dragover" && li && dragId) e.preventDefault();
    else if (e.type === "drop" && li && dragId) {
      e.preventDefault();
      const from = W.picked.indexOf(dragId);
      const to = W.picked.indexOf(li.dataset.id);
      if (from >= 0 && to >= 0 && from !== to) { const [m] = W.picked.splice(from, 1); W.picked.splice(to, 0, m); repaintLists(); }
      dragId = null;
    } else if (e.type === "dragend") dragId = null;
  }
  if (!window.__p7bldBound) {
    window.__p7bldBound = true;
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    ["dragstart", "dragover", "drop", "dragend"].forEach((t) => document.addEventListener(t, onDrag));
    document.addEventListener("pointerdown", onPtrDown);
    document.addEventListener("pointermove", onPtrMove);
    document.addEventListener("pointerup", onPtrUp);
    document.addEventListener("pointercancel", onPtrUp);
  }

  function loadForEdit(ex) {
    W = { ...blankW(), step: 2, editId: ex.examId, subject: ex.subject, picked: ex.questions.filter((id) => qOf(id)), title: ex.title, minutes: ex.minutes, minutesTouched: true, shuffleOn: ex.versions.shuffle, versions: ex.versions.count };
    W.counts = Object.fromEntries(TYPE_ORDER.map((t) => [t, W.picked.filter((id) => qOf(id).type === t).length]));
  }

  /* ---------- Trang xem trước liên kết chia sẻ ---------- */
  function renderShare(token) {
    const r = decodeShare(token, isBankId);
    if (!r.ok) {
      App.view.innerHTML = `<section class="p7-page">${crumbs("Đề được chia sẻ")}<div class="p7-empty"><h2>Không mở được đề</h2><p class="p7-muted">${esc(r.error)}</p><a class="btn btn-primary" href="#/exams">Xem đề thi</a></div></section>`;
      return;
    }
    const qs = r.ids.map(qOf).filter(Boolean);
    const subjects = [...new Set(qs.map((q) => q.subject))];
    const byType = TYPE_ORDER.map((t) => [t, qs.filter((q) => q.type === t).length]).filter(([, c]) => c);
    const examId = `custom_s${hash(token).toString(36)}`;
    App.view.innerHTML = `<section class="p7-page" data-p7-share>${crumbs("Đề được chia sẻ")}<h1 class="p7-h1">${esc(r.title)}</h1>
      <p class="p7-muted">${qs.length} câu · ${r.minutes} phút · ${esc(subjects.map((s) => (SUBJ[s] || {}).label || s).join(", "))} · ${esc(byType.map(([t, c]) => `${QT[t].label} ${c}`).join(" · "))}</p>
      ${r.dropped ? `<p class="p7-note-info">${r.dropped} mã câu không có trong ngân hàng của bạn nên đã được bỏ qua.</p>` : ""}
      <div class="p7-actions p7-left"><button type="button" class="btn btn-primary" data-b="share-start">${ICON.play}Làm đề này</button><button type="button" class="btn btn-secondary" data-b="share-save">Lưu vào đề của tôi</button></div>
      <p class="p7-muted">Đề được lưu vào mục “Đề của tôi” trên thiết bị này; tự đồng bộ khi đăng nhập. Bạn chỉ thấy câu hỏi từ ngân hàng LabLuyen; liên kết không chứa dữ liệu cá nhân.</p>
      <h2 class="p7-h3">Xem trước</h2><ol class="p7-preview-list">${qs.slice(0, 8).map((q) => `<li>${App.rich(stem(q, 120))}</li>`).join("")}</ol>${qs.length > 8 ? `<p class="p7-muted">…và ${qs.length - 8} câu nữa.</p>` : ""}</section>`;
    const panel = App.view.querySelector("[data-p7-share]");
    panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-b]");
      if (!b) return;
      const subject = subjects.length === 1 ? subjects[0] : qs[0].subject;
      const exam = P.CustomExams.upsert({ examId, title: r.title, subject, minutes: r.minutes, createdAt: Date.now(), questions: r.ids, versions: { count: 1, shuffle: false } });
      if (!exam) return App.toast("Không lưu được đề (bộ nhớ đầy).", "error");
      if (b.dataset.b === "share-start") {
        const tmp = document.createElement("button");
        tmp.dataset.action = "open-exam-settings";
        tmp.dataset.exam = examId;
        tmp.hidden = true;
        panel.appendChild(tmp);
        tmp.click();
        tmp.remove();
      } else { App.toast("Đã lưu vào “Đề của tôi”.", "success"); location.hash = "#/exams"; }
    });
  }

  window.LabFeatures = Object.assign(window.LabFeatures || {}, {
    builder(_rest, params) {
      W = blankW();
      const editId = params && params.get("edit");
      const ex = editId ? P.CustomExams.get(editId) : null;
      if (ex) loadForEdit(ex);
      else applyTemplate();
      render();
    },
    "exam-share"(rest) {
      renderShare(rest[0] || "");
    },
  });
})();

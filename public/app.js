(() => {
  "use strict";

  /* =====================================================================
   * Helpers
   * ===================================================================== */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const view = $("#view");

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Per-character fold keeps string length identical so match indexes map back to the original text.
  const fold = (s) =>
    String(s ?? "")
      .split("")
      .map((ch) => {
        if (ch === "đ" || ch === "Đ") return "d";
        const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return (base.length === 1 ? base : ch).toLowerCase();
      })
      .join("");

  const highlight = (text, query) => {
    const q = fold(query.trim());
    if (!q) return esc(text);
    const idx = fold(text).indexOf(q);
    if (idx === -1) return esc(text);
    return `${esc(text.slice(0, idx))}<mark>${esc(text.slice(idx, idx + q.length))}</mark>${esc(text.slice(idx + q.length))}`;
  };

  const fmtScore = (n) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  const fmtPercent = (n) => `${Math.round(n)}%`;
  const fmtDate = (ts) => new Date(ts).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
  const fmtDuration = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m ? `${m} phút ${s} giây` : `${s} giây`;
  };
  const fmtClock = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  };
  const scoreTone = (score) => (score >= 8 ? "text-emerald-600" : score >= 5 ? "text-amber-600" : "text-rose-600");

  const bankById = new Map(questionBank.map((q) => [q.id, q]));
  const examById = new Map(mockExams.map((e) => [e.examId, e]));

  // Đoạn văn dùng chung (data-passages.js): các câu có cùng passageId hiển thị chung một khối đoạn văn.
  const passageById = new Map((typeof passageBank !== "undefined" ? passageBank : []).map((p) => [p.passageId, p]));
  const passageOf = (q) => (q && q.passageId ? passageById.get(q.passageId) || null : null);

  // Văn bản có định dạng nhẹ: chỉ cho phép <u>, <b>, <i>, <em>, <strong>, <sup>, <sub> (phải có thẻ đóng),
  // mọi thứ khác vẫn bị escape. Dùng cho đề bài, phương án, đoạn văn và lời giải (ví dụ gạch chân âm: b<u>oo</u>k).
  const RICH_TAG = /&lt;(u|b|i|em|strong|sup|sub)&gt;([\s\S]*?)&lt;\/\1&gt;/g;
  const rich = (s) => esc(s).replace(RICH_TAG, "<$1>$2</$1>");

  // AI-generated quizzes can cover any subject, so they fall back to a neutral style.
  const GENERAL_SUBJECT = {
    label: "Tổng hợp", icon: "fa-book-open", badge: "bg-violet-100 text-violet-700", soft: "bg-violet-50 text-violet-700 ring-violet-200",
    solid: "bg-violet-600 text-white", text: "text-violet-600", bar: "bg-violet-500",
  };
  const subjOf = (key) => SUBJECTS[key] || GENERAL_SUBJECT;
  // Câu hỏi của đề chuẩn hóa có thể không gắn lớp: khi đó dẫn về ngân hàng câu hỏi của môn.
  const topicHref = (r) =>
    r.aiQuiz
      ? `#/ai-quiz/${r.aiQuiz}?topic=${encodeURIComponent(r.topic)}`
      : r.grade && SUBJECTS[r.subject]
        ? practiceHref(r.subject, r.grade, r.topic, { n: SHORT_SET })
        : SUBJECTS[r.subject] ? `#/bank/${r.subject}` : "#/bank";

  const topicIndex = (() => {
    const idx = {};
    for (const q of questionBank) {
      idx[q.subject] ??= {};
      idx[q.subject][q.grade] ??= {};
      (idx[q.subject][q.grade][q.topic] ??= []).push(q);
    }
    return idx;
  })();

  const SHORT_SET = 10; // số câu của một lượt luyện khi chuyên đề dài hơn thế
  /** cfg.n = số câu tối đa của lượt này (ưu tiên câu chưa làm); cfg.start = câu đứng đầu. */
  const practiceHref = (subject, grade, topic, cfg) => {
    const base = `#/practice/${subject}/${grade}/${encodeURIComponent(topic)}`;
    const params = new URLSearchParams();
    if (cfg?.types?.length) params.set("types", cfg.types.join(","));
    if (cfg?.levels?.length) params.set("levels", cfg.levels.join(","));
    if (cfg?.n) params.set("n", cfg.n);
    if (cfg?.start) params.set("start", cfg.start);
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };

  const diffBadge = (q) => {
    const d = DIFFICULTY[q.difficulty];
    return d
      ? `<span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-bold ${d.badge}"><span class="h-1.5 w-1.5 rounded-full ${d.dot}" aria-hidden="true"></span>${d.label}</span>`
      : "";
  };

  // Sắp xếp theo dạng câu (trắc nghiệm → đúng/sai → trả lời ngắn → kéo thả), giữ thứ tự soạn đề trong từng dạng,
  // và luôn xếp các câu cùng đoạn văn liền nhau (tại vị trí của câu đầu tiên trong nhóm).
  const orderQuestions = (ids) => {
    const sorted = ids
      .map((id) => bankById.get(id))
      .filter(Boolean)
      .map((q, i) => ({ q, i }))
      .sort((a, b) => QUESTION_TYPES[a.q.type].order - QUESTION_TYPES[b.q.type].order || a.i - b.i)
      .map((x) => x.q);
    const out = [];
    const placed = new Set();
    sorted.forEach((q) => {
      if (placed.has(q.id)) return;
      const group = q.passageId ? sorted.filter((x) => x.passageId === q.passageId && x.type === q.type) : [q];
      group.forEach((x) => {
        out.push(x);
        placed.add(x.id);
      });
    });
    return out;
  };

  // “{{n}}” trong đề bài được thay bằng số câu đang hiển thị (bài điền từ: “Choose the best answer for blank {{n}}”).
  const displayText = (q, num) => String(q.questionText ?? "").replace(/\{\{n\}\}/g, String(blankNumber(q, num)));

  // Số hiển thị của một câu ở chỗ trống / đề bài: trong đề thi và xem lại là số câu trong đề (như đề thật);
  // trong Luyện tập (danh sách có thể bị xáo trộn) là thứ tự chỗ trống trong đoạn văn.
  function blankNumber(q, num) {
    if (ctx && ctx.mode === "practice" && q.passageId) {
      return q.blank ?? questionBank.filter((x) => x.passageId === q.passageId).indexOf(q) + 1;
    }
    return num ?? (ctx && ctx.list ? ctx.list.indexOf(q) + 1 : "");
  }

  /* =====================================================================
   * History storage (per account, kept in this browser)
   * ===================================================================== */
  const Store = {
    key: () => `labluyen_history_${Auth.user ? Auth.user.uid : "guest"}`,
    list() {
      try {
        return JSON.parse(localStorage.getItem(this.key()) || "[]");
      } catch {
        return [];
      }
    },
    add(attempt) {
      localStorage.setItem(this.key(), JSON.stringify([attempt, ...this.list()].slice(0, 200)));
    },
    get(id) {
      return this.list().find((a) => a.id === id);
    },
    clear() {
      localStorage.removeItem(this.key());
    },
  };

  /* =====================================================================
   * Grading
   * ===================================================================== */
  const normalizeShort = (s) =>
    fold(String(s ?? ""))
      .replace(/\s+/g, "")
      .replace(/[\u2212\u2012\u2013\u2014]/g, "-") // dấu trừ kiểu “−”, “–”, “—” về “-”
      .replace(/,/g, ".")
      .replace(/[()₀-₉]/g, (c) => (/[₀-₉]/.test(c) ? String(c.charCodeAt(0) - 0x2080) : ""));

  // Đọc một số do học sinh nhập: số nguyên, số âm, số thập phân dùng dấu phẩy hoặc dấu chấm
  // (-12, +7, 2,5, 2.5, .5, -0,25). Trả về null nếu không phải một số hợp lệ.
  const NUMBER_RE = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
  function parseNumber(raw) {
    const t = String(raw ?? "")
      .replace(/\s+/g, "")
      .replace(/[\u2212\u2012\u2013\u2014]/g, "-");
    return NUMBER_RE.test(t) ? Number(t.replace(",", ".")) : null;
  }

  // Câu trả lời ngắn có đáp án là số (Toán, Lý, Hóa...) thì hiện quy ước nhập số và so sánh theo giá trị.
  const isNumericAnswer = (q) => q.type === "short_answer" && parseNumber(q.correctAnswer) !== null;

  // Đáp án số hiển thị theo thói quen Việt Nam (dấu phẩy thập phân); đáp án chữ giữ nguyên.
  const displayAnswer = (q) =>
    isNumericAnswer(q) ? String(q.correctAnswer).trim().replace(/[\u2212\u2012\u2013\u2014]/g, "-").replace(".", ",") : q.correctAnswer;

  function matchShortAnswer(q, answer) {
    const given = normalizeShort(answer);
    if (!given) return false;
    const candidates = [q.correctAnswer, ...(q.acceptedAnswers || [])];
    const givenNumber = parseNumber(answer);
    if (givenNumber !== null) {
      // Đáp án số: 2,5 và 2.5 và 2,50 đều bằng nhau; -12 và −12 đều bằng nhau.
      return candidates.some((candidate) => {
        const n = parseNumber(candidate);
        return n !== null && Math.abs(n - givenNumber) < 1e-9;
      });
    }
    return candidates.some((candidate) => normalizeShort(candidate) === given);
  }

  function gradeQuestion(q, answer) {
    if (q.type === "multiple_choice") {
      const ok = answer === q.correctAnswer;
      return { fraction: ok ? 1 : 0, answered: !!answer };
    }
    if (q.type === "true_false") {
      const given = answer || {};
      const n = q.statements.length;
      let c = 0;
      let answered = 0;
      q.statements.forEach((s, i) => {
        if (typeof given[i] === "boolean") {
          answered++;
          if (given[i] === s.isTrue) c++;
        }
      });
      // Official-style partial credit when a question has four statements.
      const fraction = n === 4 ? [0, 0.1, 0.25, 0.5, 1][c] : n === 1 ? (c === 1 ? 1 : 0) : c / n;
      return { fraction, answered: answered > 0, c, n };
    }
    if (q.type === "drag_drop") {
      const given = answer || {};
      const n = q.slots.length;
      let c = 0;
      let answered = 0;
      q.slots.forEach((_, i) => {
        if (given[i]) {
          answered++;
          if (given[i] === `c${i}`) c++;
        }
      });
      return { fraction: c / n, answered: answered > 0, c, n };
    }
    const answered = String(answer ?? "").trim().length > 0;
    return { fraction: answered && matchShortAnswer(q, answer) ? 1 : 0, answered };
  }

  function isAnswered(q, answer) {
    if (q.type === "multiple_choice") return !!answer;
    if (q.type === "true_false" || q.type === "drag_drop") return !!answer && Object.keys(answer).length > 0;
    return String(answer ?? "").trim().length > 0;
  }

  function isFullyAnswered(q, answer) {
    if (q.type === "true_false") return !!answer && q.statements.every((_, i) => typeof answer[i] === "boolean");
    if (q.type === "drag_drop") return !!answer && q.slots.every((_, i) => !!answer[i]);
    return isAnswered(q, answer);
  }

  function answerText(q, a) {
    if (q.type === "drag_drop")
      return q.slots
        .map((s, i) => `${i + 1}) ${s.prompt} → ${(a || {})[i] ? ddItemById(q, a[i]).text : "chưa chọn"}`)
        .join("; ");
    if (q.type === "multiple_choice") return a ? `${a}. ${q.options[a]}` : "Chưa trả lời";
    if (q.type === "true_false")
      return q.statements
        .map((s, i) => `${"abcdefgh"[i]}) ${s.text} → ${typeof (a || {})[i] === "boolean" ? (a[i] ? "Đúng" : "Sai") : "chưa chọn"}`)
        .join("; ");
    return String(a ?? "").trim() || "Chưa trả lời";
  }

  function correctText(q) {
    if (q.type === "drag_drop") return q.slots.map((s, i) => `${i + 1}) ${s.prompt} → ${s.answer}`).join("; ");
    if (q.type === "multiple_choice") return `${q.correctAnswer}. ${q.options[q.correctAnswer]}`;
    if (q.type === "true_false")
      return q.statements.map((s, i) => `${"abcdefgh"[i]}) ${s.isTrue ? "Đúng" : "Sai"}`).join("; ");
    return q.correctAnswer;
  }

  function buildAttempt({ type, title, examId, practice, list, answers, durationSec, spentSec, times }) {
    let sum = 0;
    let correct = 0;
    list.forEach((q) => {
      const g = gradeQuestion(q, answers[q.id]);
      sum += g.fraction;
      if (g.fraction === 1) correct++;
    });
    const total = list.length;
    return {
      id: `att_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      type, title, examId, practice,
      createdAt: Date.now(),
      durationSec, spentSec,
      times: times || {},
      questionIds: list.map((q) => q.id),
      answers: JSON.parse(JSON.stringify(answers)),
      total, correct,
      score: total ? (sum / total) * 10 : 0,
      accuracy: total ? (sum / total) * 100 : 0,
    };
  }

  /* =====================================================================
   * Shared state
   * ===================================================================== */
  let ctx = { mode: "none", answers: {}, checked: {}, list: [] };
  const myUid = () => (Auth.user ? Auth.user.uid : "guest");
  const plainObj = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const readJson = (area, key) => {
    try {
      return JSON.parse(window[area].getItem(key) || "null");
    } catch {
      return null;
    }
  };

  /* Bài thi đang làm có hai bản: sessionStorage cho tab này, và localStorage theo tài khoản để đóng tab vẫn làm tiếp được.
   * Bản thứ hai chỉ nằm trên thiết bị (sync.js không đồng bộ khóa này). Hai tab cùng mở một bài thì chỉ tab mở sau được làm tiếp. */
  const EXAM_TTL_MS = 7 * 86400000;
  const TAB_ID = Math.random().toString(36).slice(2);
  const examKey = (s) => `labluyen_exam_${(s && s.owner) || myUid()}`;
  let session = (() => {
    const own = readJson("sessionStorage", "labluyen_session");
    const saved = own && readJson("localStorage", examKey(own));
    if (saved && saved.startedAt === own.startedAt) return saved.at > own.at ? saved : own;
    return own && own.saved && !saved ? null : own; // đã lưu mà nay không còn: bài đã nộp hoặc hủy ở tab khác
  })();
  let timerId = null;
  let ddSel = null; // { qid, chip } currently selected drag & drop chip (tap-to-place)
  let ddDrag = null; // { qid, chip } chip being dragged
  let examFilter = { kind: "all", subject: "all" };

  function saveSession() {
    if (!session) return;
    Object.assign(session, { at: Date.now(), tab: TAB_ID, owner: session.owner || myUid() });
    try {
      const saved = readJson("localStorage", examKey(session));
      session.saved = !saved || !(saved.startedAt > session.startedAt); // bài bắt đầu sau (ở tab khác) giữ ô nhớ
      if (session.saved) localStorage.setItem(examKey(session), JSON.stringify(session));
    } catch (_) {
      session.saved = false; // bộ nhớ đầy hoặc bị chặn: bài chỉ giữ được trong tab này
    }
    try {
      sessionStorage.setItem("labluyen_session", JSON.stringify(session));
    } catch (_) {
      /* bộ nhớ bị chặn: vẫn làm bài bình thường, chỉ là tải lại thì mất */
    }
  }
  /** Tab này thôi giữ bài; bản lưu theo tài khoản còn nguyên. */
  function releaseSession() {
    session = null;
    try {
      sessionStorage.removeItem("labluyen_session");
    } catch (_) {
      /* bộ nhớ bị chặn */
    }
  }
  /** Bài đã nộp hoặc bị hủy: xóa cả hai bản. */
  function clearSession(s = session) {
    try {
      if (s && readJson("localStorage", examKey(s))?.startedAt === s.startedAt) localStorage.removeItem(examKey(s));
    } catch (_) {
      /* bộ nhớ bị chặn */
    }
    releaseSession();
  }
  const examAnswered = (s) => Object.entries(plainObj(s.answers)).filter(([id, a]) => bankById.has(id) && isAnswered(bankById.get(id), a)).length;

  /** Bài thi chưa nộp: của tab này, hoặc bản lưu của tài khoản. Bỏ bản quá 7 ngày và bản hết giờ mà chưa trả lời câu nào. */
  function currentExam() {
    const s = session || readJson("localStorage", examKey());
    if (!s || !s.examId || !(s.endsAt > 0)) return null;
    if (Date.now() - s.startedAt < EXAM_TTL_MS && (s.endsAt > Date.now() || examAnswered(s))) return s;
    clearSession(s);
    return null;
  }

  /** Thông tin bài thi chưa nộp cho trang Hôm nay và trang Đề thi; null nếu không có. */
  function examInProgress() {
    const s = currentExam();
    const exam = s && examById.get(s.examId);
    if (!exam) return null;
    return { title: exam.title, done: examAnswered(s), total: exam.questions.length, minutes: Math.max(0, Math.ceil((s.endsAt - Date.now()) / 60000)) };
  }

  /* Phiên luyện tập đang làm dở (P9.1): một ô nhớ mỗi tài khoản, chỉ nằm trên thiết bị (sync.js không đồng bộ khóa này), tự hết hạn. */
  const PRACTICE_TTL_MS = 7 * 86400000;
  const practiceKey = () => `labluyen_practice_${myUid()}`;
  const practiceSig = (list) => list.map((q) => q.id).join(",");

  function readPractice() {
    try {
      const s = JSON.parse(localStorage.getItem(practiceKey()) || "null");
      if (!s || s.v !== 1 || !Array.isArray(s.ids) || !s.ids.length || !s.meta) return null;
      if (Date.now() - s.at < PRACTICE_TTL_MS) return s;
      localStorage.removeItem(practiceKey());
    } catch (_) {
      /* bộ nhớ bị chặn hoặc dữ liệu hỏng: coi như không có phiên dở */
    }
    return null;
  }

  function savePractice() {
    if (ctx.mode !== "practice" || ctx.closed) return;
    try {
      const saved = readPractice();
      if (![ctx.answers, ctx.checked, ctx.flagged].some((o) => Object.keys(o).length)) {
        // Chưa làm gì (hoặc vừa "Làm lại tất cả"): bỏ bản lưu của chính bài này, không đụng tới bài dở khác.
        if (saved && saved.ids.join(",") === practiceSig(ctx.list)) localStorage.removeItem(practiceKey());
        return;
      }
      localStorage.setItem(practiceKey(), JSON.stringify({
        v: 1, at: Date.now(), ids: ctx.list.map((q) => q.id), meta: ctx.meta, heading: ctx.heading, startedAt: ctx.startedAt,
        answers: ctx.answers, checked: ctx.checked, flagged: ctx.flagged, qTime: ctx.qTime, current: ctx.current, analyticsId: ctx.analyticsId || null,
      }));
      // Sổ tay lỗi sai, ôn ngắt quãng, bài có câu chèn thêm: không có URL cho danh sách câu cụ thể → chuyển sang URL tiếp tục để tải lại không mất bài.
      if ((ctx.meta.mistakes || ctx.meta.spacedReview || ctx.meta.added) && location.hash !== RESUME_HASH) history.replaceState(null, "", RESUME_HASH);
    } catch (_) {
      /* bộ nhớ đầy/bị chặn: vẫn làm bài bình thường, chỉ là không khôi phục được */
    }
  }

  /** Thông tin bài luyện tập đang dở cho thẻ "Tiếp tục" ở trang Hôm nay; null nếu không có hoặc câu hỏi không còn. */
  function practiceInProgress() {
    const s = readPractice();
    if (!s || !s.ids.every((id) => bankById.has(id))) return null;
    return { title: String(s.heading || "Luyện tập"), done: Object.keys(plainObj(s.checked)).length, total: s.ids.length, href: RESUME_HASH };
  }

  /* =====================================================================
   * Ghi nhận thống kê học tập (Analytics) — không bao giờ chặn hay làm hỏng việc học.
   * Mọi hàm bên dưới nuốt lỗi; không gọi được API thì việc học vẫn diễn ra bình thường.
   * ===================================================================== */
  const examHolder = { track: null }; // trạng thái theo dõi của bài thi đang làm (ctx bị dựng lại mỗi lần render)

  const Track = (() => {
    const api = () => window.Analytics;
    const topicIdOf = (q) => [q.subject, q.grade, q.topic].filter((v) => v != null && v !== "").join("-");
    const attemptOf = (q, answers) => ({
      questionId: q.id,
      isCorrect: gradeQuestion(q, answers[q.id]).fraction === 1,
      subject: q.subject,
      topicId: topicIdOf(q),
      questionType: q.type,
    });

    /** Tiến độ hiện tại, dùng cho "bỏ dở" (kể cả khi đóng tab) và "hoàn thành". */
    function progress(holder) {
      const t = holder && holder.track;
      if (!t) return {};
      const { list = [], answers = {}, current } = t.getState() || {};
      const done = list.filter((q) => isAnswered(q, answers[q.id]));
      let drop = typeof current === "number" ? current : list.findIndex((q) => !isAnswered(q, answers[q.id]));
      if (drop < 0) drop = Math.max(list.length - 1, 0);
      return {
        totalQuestions: list.length,
        answeredQuestions: done.length,
        correctCount: done.filter((q) => gradeQuestion(q, answers[q.id]).fraction === 1).length,
        dropOffQuestionIndex: drop,
      };
    }

    const sendRows = (t, rows) => {
      const a = api();
      if (a) Promise.resolve(a.recordAttempts(t.id, rows)).catch(() => {});
    };
    const closeNow = (t, status, stats) => {
      const a = api();
      if (!a || !t.id) return;
      const call = status === "complete" ? a.completeSession(t.id, stats) : a.abandonSession(t.id, stats);
      Promise.resolve(call).catch(() => {});
    };

    /** Bắt đầu theo dõi một phiên học. existingId: tiếp tục phiên cũ (bài thi được mở lại sau khi tải lại trang). */
    function start(holder, info, getState, existingId, onId) {
      try {
        const t = (holder.track = { id: null, ready: false, ended: false, pendingEnd: null, queue: [], recorded: {}, info, getState });
        const a = api();
        if (!a) {
          t.ready = true;
          return;
        }
        if (existingId) {
          t.id = existingId;
          t.ready = true;
          a.watchSession(existingId, () => progress(holder));
          return;
        }
        Promise.resolve(a.startSession(info))
          .then((id) => {
            t.ready = true;
            t.id = id || null;
            if (t.id) {
              if (onId) onId(t.id);
              if (!t.ended) a.watchSession(t.id, () => progress(holder));
            }
            // Gửi bù các lượt trả lời phát sinh trong lúc phiên chưa kịp có id, rồi đến lệnh kết thúc (nếu có).
            if (t.queue.length) sendRows(t, t.queue.splice(0));
            if (t.pendingEnd) closeNow(t, t.pendingEnd.status, t.pendingEnd.stats);
          })
          .catch(() => {});
      } catch (_) {
        /* bỏ qua */
      }
    }

    /** Ghi các lượt trả lời chưa ghi (mỗi câu một lần cho tới khi bị "làm lại"). */
    function record(holder, questions) {
      try {
        const t = holder && holder.track;
        if (!t || t.ended) return;
        const { answers = {} } = t.getState() || {};
        const rows = questions
          .filter((q) => q && !t.recorded[q.id])
          .map((q) => {
            t.recorded[q.id] = true;
            return attemptOf(q, answers);
          });
        if (!rows.length) return;
        if (t.ready) sendRows(t, rows);
        else t.queue.push(...rows);
      } catch (_) {
        /* bỏ qua */
      }
    }

    const unrecord = (holder, qid) => {
      try {
        if (holder && holder.track) delete holder.track.recorded[qid];
      } catch (_) {
        /* bỏ qua */
      }
    };

    /** Kết thúc phiên: status = "complete" | "abandon". Gọi nhiều lần vẫn an toàn (chỉ lần đầu có hiệu lực). */
    function end(holder, status, extra) {
      try {
        const t = holder && holder.track;
        if (!t || t.ended) return;
        t.ended = true;
        const stats = { ...progress(holder), ...(extra || {}) };
        if (!t.ready) t.pendingEnd = { status, stats };
        else closeNow(t, status, stats);
      } catch (_) {
        /* bỏ qua */
      }
    }

    return { start, record, unrecord, end, progress, topicIdOf };
  })();

  /** Luyện tập / ôn ngắt quãng: bắt đầu theo dõi cho `ctx` hiện tại. */
  function trackPractice(c, existingId) {
    try {
      const { meta, list } = c;
      const spaced = !!meta.spacedReview;
      Track.start(
        c,
        {
          sessionType: spaced ? "spaced_review" : "topic_practice",
          subject: spaced ? null : meta.subject,
          topicId: spaced ? null : [meta.subject, meta.grade, meta.topic].filter((v) => v != null && v !== "").join("-"),
          totalQuestions: list.length,
        },
        () => ({ list: c.list, answers: c.answers, current: c.current }),
        existingId,
        (id) => {
          c.analyticsId = id;
          if (c === ctx) savePractice();
        }
      );
      // Bài được khôi phục: các câu đã kiểm tra đã ghi từ trước, không ghi lần hai.
      if (c.track) Object.keys(c.checked).forEach((qid) => (c.track.recorded[qid] = true));
    } catch (_) {
      /* bỏ qua */
    }
  }

  /** Thi thử: theo dõi bài thi đang làm; phiên thống kê được lưu cùng `session` để tiếp tục được sau khi tải lại trang. */
  function trackExam(exam, list) {
    try {
      const key = session && session.startedAt;
      if (examHolder.track && examHolder.track.key === key) {
        examHolder.track.getState = () => ({ list, answers: (session && session.answers) || {} });
        return;
      }
      Track.start(
        examHolder,
        { sessionType: "exam", subject: exam.subject || null, examId: exam.examId, totalQuestions: list.length },
        () => ({ list, answers: (session && session.answers) || {} }),
        session && session.analyticsId,
        (id) => {
          if (session && session.startedAt === key) {
            session.analyticsId = id;
            saveSession();
          }
        }
      );
      if (examHolder.track) examHolder.track.key = key;
    } catch (_) {
      /* bỏ qua */
    }
  }

  /* =====================================================================
   * Modal + toast
   * ===================================================================== */
  const modalRoot = $("#modal-root");
  let lastFocus = null;

  function openModal(html, { size = "md" } = {}) {
    closeModal();
    lastFocus = document.activeElement;
    modalRoot.innerHTML = `<div class="modal-backdrop" data-modal-backdrop><div class="modal-panel ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">${html}</div></div>`;
    document.body.classList.add("overflow-hidden");
    const panel = $(".modal-panel", modalRoot);
    (panel.querySelector("[autofocus]") || panel).focus();
  }

  function closeModal() {
    if (!modalRoot.firstChild) return;
    modalRoot.innerHTML = "";
    document.body.classList.remove("overflow-hidden");
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  function toast(message, type = "info") {
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `<i class="fa-solid ${type === "error" ? "fa-circle-exclamation" : type === "success" ? "fa-circle-check" : "fa-circle-info"}" aria-hidden="true"></i><span>${esc(message)}</span>`;
    $("#toast-root").appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  const modalHeader = (title, subtitle = "") => `
    <div class="flex items-start justify-between gap-4">
      <div>
        <h2 id="modal-title" class="text-xl font-extrabold tracking-tight text-slate-900">${title}</h2>
        ${subtitle ? `<p class="mt-1 text-sm text-slate-500">${subtitle}</p>` : ""}
      </div>
      <button type="button" data-action="close-modal" class="-mr-2 -mt-2 flex h-9 w-9 flex-none items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Đóng">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </div>`;

  /* =====================================================================
   * Question rendering
   * ===================================================================== */
  // Mô tả từng phần theo dạng câu hỏi. Số La Mã của phần được đánh theo thứ tự các phần CÓ trong đề
  // (xem examSections), nên đề thiếu dạng nào thì phần đó không hiện và các phần còn lại vẫn liền mạch.
  const SECTION_INFO = {
    multiple_choice: "Câu trắc nghiệm nhiều phương án lựa chọn. Mỗi câu chỉ chọn một phương án.",
    true_false: "Câu trắc nghiệm đúng sai. Trong mỗi ý a), b), c), d) của mỗi câu, chọn Đúng hoặc Sai.",
    short_answer: "Câu trắc nghiệm trả lời ngắn. Chỉ nhập đáp án cuối cùng.",
    drag_drop: "Câu hỏi kéo thả. Kéo (hoặc chạm) mỗi đáp án vào ô tương ứng. Kho đáp án có cả đáp án nhiễu.",
  };
  const SA_NUMERIC_INFO = "Câu trắc nghiệm trả lời ngắn. Chỉ nhập số (số nguyên, số âm hoặc số thập phân), dùng dấu phẩy hoặc dấu chấm cho số thập phân.";
  const EN_MC_INFO = "Mark the letter A, B, C, or D on your answer sheet to indicate the correct answer to each of the following questions.";
  const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

  // Gom danh sách câu hỏi (đã sắp theo dạng) thành các phần; dạng nào không có câu hỏi thì không tạo phần.
  function examSections(list) {
    const groups = [];
    list.forEach((q) => {
      let group = groups.find((g) => g.type === q.type);
      if (!group) groups.push((group = { type: q.type, questions: [] }));
      group.questions.push(q);
    });
    return groups.map((g, i) => ({
      ...g,
      title: `PHẦN ${ROMAN[i] || i + 1}`,
      desc:
        g.type === "short_answer" && g.questions.every(isNumericAnswer)
          ? SA_NUMERIC_INFO
          : g.type === "multiple_choice" && g.questions.every((q) => q.subject === "English")
            ? EN_MC_INFO
            : SECTION_INFO[g.type] || "",
    }));
  }

  function mcBody(q, a, locked) {
    const options = ["A", "B", "C", "D"]
      .map((k) => {
        let cls = locked ? "is-locked" : "";
        let mark = "";
        if (locked && k === q.correctAnswer) {
          cls += " is-correct";
          mark = '<i class="fa-solid fa-circle-check ml-auto pt-1 text-emerald-600" role="img" aria-label="Đáp án đúng"></i>';
        } else if (locked && k === a) {
          cls += " is-wrong";
          mark = '<i class="fa-solid fa-circle-xmark ml-auto pt-1 text-rose-500" role="img" aria-label="Bạn đã chọn"></i>';
        }
        return `<label class="opt ${cls}">
          <input class="sr-only" type="radio" name="q_${q.id}" value="${k}" data-q="${q.id}" ${a === k ? "checked" : ""} ${locked ? "disabled" : ""}>
          <span class="opt-key">${k}</span><span class="min-w-0 flex-1">${rich(q.options[k])}</span>${mark}
        </label>`;
      })
      .join("");
    return `<div class="mt-4 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Các phương án trả lời">${options}</div>`;
  }

  function tfBody(q, a, locked) {
    const given = a || {};
    const rows = q.statements
      .map((s, i) => {
        const v = given[i];
        const letter = "abcdefgh"[i];
        const rowCls = locked && typeof v === "boolean" ? (v === s.isTrue ? "is-correct" : "is-wrong") : "";
        const keyT = locked && s.isTrue ? "is-key" : "";
        const keyF = locked && !s.isTrue ? "is-key" : "";
        return `<div class="tf-row ${rowCls}">
          <span class="w-5 font-bold text-slate-500">${letter})</span>
          <p class="min-w-0 flex-1 text-[.95rem] leading-relaxed">${rich(s.text)}</p>
          <div class="seg ${locked ? "is-locked" : ""}" role="radiogroup" aria-label="Đánh giá ý ${letter}">
            <label><input class="sr-only" type="radio" name="q_${q.id}_${i}" value="true" data-q="${q.id}" data-i="${i}" ${v === true ? "checked" : ""} ${locked ? "disabled" : ""}><span class="t ${keyT}">Đúng</span></label>
            <label><input class="sr-only" type="radio" name="q_${q.id}_${i}" value="false" data-q="${q.id}" data-i="${i}" ${v === false ? "checked" : ""} ${locked ? "disabled" : ""}><span class="f ${keyF}">Sai</span></label>
          </div>
        </div>`;
      })
      .join("");
    return `<div class="tf-table mt-4">${rows}</div>`;
  }

  const SA_HINT_NUMBER = "Chỉ nhập số, dùng dấu phẩy hoặc dấu chấm cho số thập phân (ví dụ: -12; 2,5 hoặc 2.5).";
  const SA_HINT_TEXT = "Chỉ nhập đáp án cuối cùng, không phân biệt chữ hoa, chữ thường.";

  function saBody(q, a, locked, g) {
    // Xem lại bài / sau khi kiểm tra: đặt bài làm của học sinh cạnh đáp án chuẩn.
    if (locked) {
      const state = g.answered ? (g.fraction === 1 ? "is-correct" : "is-wrong") : "is-blank";
      const icon = !g.answered ? "fa-circle-minus text-slate-400" : g.fraction === 1 ? "fa-circle-check text-emerald-600" : "fa-circle-xmark text-rose-500";
      return `<div class="sa-review mt-4" role="group" aria-label="So sánh bài làm với đáp án chuẩn">
        <div class="sa-box ${state}"><p class="sa-box-label"><i class="fa-solid ${icon}" aria-hidden="true"></i> Bài làm của bạn</p><p class="sa-box-value no-math">${g.answered ? esc(String(a).trim()) : "Chưa trả lời"}</p></div>
        <div class="sa-box is-key"><p class="sa-box-label"><i class="fa-solid fa-key text-emerald-600" aria-hidden="true"></i> Đáp án chuẩn</p><p class="sa-box-value">${esc(displayAnswer(q))}</p></div>
      </div>`;
    }
    const numeric = isNumericAnswer(q);
    return `<div class="sa-wrap mt-4">
      <label class="mb-1.5 block text-sm font-semibold text-slate-600" for="sa_${q.id}">Đáp án của bạn</label>
      <input id="sa_${q.id}" type="text" autocomplete="off" spellcheck="false" class="field sa-input" data-q="${q.id}" data-numeric="${numeric}" value="${esc(a ?? "")}" placeholder="${numeric ? "Nhập số, ví dụ: -12 hoặc 2,5" : "Chỉ nhập đáp án cuối cùng"}" aria-describedby="sahint_${q.id}">
      <p id="sahint_${q.id}" class="sa-hint mt-1.5 flex gap-1.5 text-xs leading-relaxed text-slate-500"><i class="fa-solid fa-circle-info mt-0.5" aria-hidden="true"></i><span>${numeric ? SA_HINT_NUMBER : SA_HINT_TEXT}</span></p>
      <p id="sawarn_${q.id}" class="sa-warn mt-1 hidden text-xs font-semibold text-rose-600" role="alert"><i class="fa-solid fa-triangle-exclamation mr-1" aria-hidden="true"></i>Đáp án này chưa phải là một số hợp lệ. Hãy nhập số như -12 hoặc 2,5.</p>
    </div>`;
  }

  // Cảnh báo nhẹ ngay khi gõ nếu câu cần đáp án số mà nội dung nhập chưa phải là số.
  function validateShortInput(input) {
    const warn = $(`#sawarn_${input.dataset.q}`);
    if (!warn || input.dataset.numeric !== "true") return;
    const bad = input.value.trim() !== "" && parseNumber(input.value) === null;
    warn.classList.toggle("hidden", !bad);
    input.setAttribute("aria-invalid", String(bad));
  }

  const ddCache = new Map();

  // Chips are shuffled with a seed derived from the question id so re-renders keep the same order.
  function ddItems(q) {
    if (ddCache.has(q.id)) return ddCache.get(q.id);
    const items = [
      ...q.slots.map((s, i) => ({ id: `c${i}`, text: s.answer })),
      ...q.distractors.map((text, i) => ({ id: `d${i}`, text })),
    ];
    let seed = [...q.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    ddCache.set(q.id, items);
    return items;
  }

  const ddItemById = (q, id) => ddItems(q).find((it) => it.id === id);

  function ddBody(q, a, locked) {
    const given = a || {};
    const items = ddItems(q);
    const placed = new Set(Object.values(given));
    const sel = !locked && ddSel && ddSel.qid === q.id ? ddSel.chip : null;

    const chip = (it) =>
      locked
        ? `<span class="dd-chip is-static">${esc(it.text)}</span>`
        : `<div class="dd-chip ${sel === it.id ? "is-selected" : ""}" role="button" tabindex="0" draggable="true" aria-pressed="${sel === it.id}" data-action="dd-chip" data-q="${q.id}" data-chip="${it.id}"><i class="fa-solid fa-grip-vertical dd-grip" aria-hidden="true"></i><span>${esc(it.text)}</span></div>`;

    const rows = q.slots
      .map((slot, i) => {
        const it = given[i] ? ddItemById(q, given[i]) : null;
        const ok = locked && it ? given[i] === `c${i}` : null;
        const state = locked ? (!it ? "is-blank" : ok ? "is-correct" : "is-wrong") : "";
        const zone = locked ? "" : `data-action="dd-slot" data-q="${q.id}" data-slot="${i}" tabindex="0"`;
        const inner = it
          ? `${chip(it)}${locked ? "" : `<button type="button" class="dd-x" data-action="dd-remove" data-q="${q.id}" data-chip="${it.id}" aria-label="Gỡ đáp án khỏi ô ${i + 1}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`}`
          : `<span class="dd-placeholder">${locked ? "Chưa trả lời" : sel ? "Chạm để đặt vào đây" : "Kéo đáp án vào đây"}</span>`;
        const reveal = locked && !ok
          ? `<p class="mt-1.5 text-sm text-slate-600">Đáp án đúng: <strong class="text-emerald-700">${esc(slot.answer)}</strong></p>`
          : "";
        return `<div class="dd-row ${state}">
          <span class="dd-index">${i + 1}</span>
          <div class="min-w-0 flex-1 sm:grid sm:grid-cols-2 sm:items-start sm:gap-4">
            <p class="dd-prompt">${esc(slot.prompt)}</p>
            <div><div class="dd-slot ${it ? "is-filled" : ""} ${sel && !it ? "is-target" : ""}" role="group" aria-label="Ô trả lời ${i + 1}" ${zone}>${inner}</div>${reveal}</div>
          </div>
        </div>`;
      })
      .join("");

    const rest = items.filter((it) => !placed.has(it.id));
    const bank = `<div class="dd-bank" ${locked ? "" : `data-action="dd-bank" data-q="${q.id}"`}>
      <p class="dd-bank-title">${locked ? "Đáp án còn lại (không dùng)" : `Kho đáp án · còn ${rest.length}/${items.length}`}</p>
      <div class="flex flex-wrap gap-2">${rest.map(chip).join("") || '<span class="text-sm text-slate-500">Đã dùng hết</span>'}</div>
    </div>`;

    const hint = locked
      ? ""
      : '<p class="flex gap-2 text-xs leading-relaxed text-slate-500"><i class="fa-solid fa-circle-info mt-0.5" aria-hidden="true"></i><span>Kéo thả đáp án vào ô tương ứng, hoặc chạm vào đáp án rồi chạm vào ô để đặt. Kho đáp án có cả đáp án nhiễu.</span></p>';
    return `<div class="mt-4 grid gap-3">${hint}<div class="dd-rows">${rows}</div>${bank}</div>`;
  }

  // Đáp án đúng ở dạng hiển thị (có định dạng nhẹ), dùng cho khối giải thích có cấu trúc.
  function correctDisplay(q) {
    if (q.type === "multiple_choice") return `${q.correctAnswer}. ${q.options[q.correctAnswer]}`;
    if (q.type === "short_answer") return displayAnswer(q);
    return correctText(q);
  }

  // Lời giải: câu có q.explain (dữ liệu Tiếng Anh) hiện 3 khối rõ ràng
  // “Đáp án đúng → Dịch nghĩa → Giải thích ngữ pháp / từ vựng”; câu khác giữ đoạn “Giải thích” như cũ.
  function explainBlocks(q) {
    const ex = q.explain;
    if (!ex) return `<p class="mt-3 text-sm leading-relaxed text-slate-700"><strong class="text-slate-900">Giải thích:</strong> ${rich(q.explanation)}</p>`;
    const body = (v) =>
      Array.isArray(v)
        ? `<ul class="mt-1 list-disc space-y-1 pl-5">${v.map((x) => `<li>${rich(x)}</li>`).join("")}</ul>`
        : `<p>${rich(v)}</p>`;
    const row = (icon, label, html) =>
      `<div class="explain-row"><p class="explain-label"><i class="fa-solid ${icon}" aria-hidden="true"></i>${label}</p><div class="explain-text">${html}</div></div>`;
    const rows = [];
    if (q.type !== "drag_drop") rows.push(row("fa-circle-check text-emerald-600", "Đáp án đúng", `<p><strong class="text-slate-900">${rich(correctDisplay(q))}</strong></p>`));
    if (ex.translation) rows.push(row("fa-language text-sky-600", "Dịch nghĩa", body(ex.translation)));
    if (ex.grammar || (ex.vocab && ex.vocab.length))
      rows.push(
        row(
          "fa-lightbulb text-amber-600",
          "Giải thích ngữ pháp / từ vựng",
          `${ex.grammar ? body(ex.grammar) : ""}${ex.vocab && ex.vocab.length ? `<p class="explain-sub">Từ vựng mở rộng</p>${body(ex.vocab)}` : ""}`
        )
      );
    return `<div class="explain-grid mt-3">${rows.join("")}</div>`;
  }

  function reviewPanel(q, a, g) {
    const state = gradeState(g);
    const meta = {
      ok: ["fa-circle-check text-emerald-600", "Chính xác"],
      partial: ["fa-circle-half-stroke text-amber-600", "Đúng một phần"],
      bad: ["fa-circle-xmark text-rose-600", "Chưa chính xác"],
      blank: ["fa-circle-minus text-slate-500", "Chưa trả lời"],
    }[state];

    let detail = "";
    if (q.type === "true_false" || q.type === "drag_drop") {
      detail = `<p class="text-sm text-slate-600">Đúng <strong>${g.c}/${g.n}</strong> ${q.type === "drag_drop" ? "ô" : "ý"} · <strong>${fmtScore(g.fraction)}</strong> điểm cho câu này</p>`;
    } else if (state !== "ok" && q.type !== "short_answer" && !q.explain) {
      detail = `<p class="text-sm text-slate-600">Đáp án đúng: <strong class="text-slate-900">${esc(correctText(q))}</strong></p>`;
    }

    const retry =
      ctx.mode === "practice"
        ? `<button type="button" class="btn btn-secondary btn-sm" data-action="retry-question" data-q="${q.id}"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Làm lại câu này</button>`
        : "";

    return `<div class="explain-box ${state} mt-4" role="status">
      <p class="flex items-center gap-2 font-bold text-slate-900"><i class="fa-solid ${meta[0]}" aria-hidden="true"></i>${meta[1]}</p>
      ${detail ? `<div class="mt-1">${detail}</div>` : ""}
      ${explainBlocks(q)}
      <div class="mt-3 flex flex-wrap gap-2">
        <button type="button" class="btn btn-secondary btn-sm" data-action="ask-ai" data-q="${q.id}">
          <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Hỏi AI lý do
        </button>
        ${retry}
      </div>
    </div>`;
  }

  function cardHtml(q, num) {
    const a = ctx.answers[q.id];
    const practicing = ctx.mode === "practice";
    const reviewing = ctx.mode === "review" || (practicing && ctx.checked[q.id]);
    const g = reviewing ? gradeQuestion(q, a) : null;
    const paper = ctx.mode === "exam";
    const subj = subjOf(q.subject);
    const tag = "rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600";
    const spent = ctx.mode === "review" && ctx.times?.[q.id] != null
      ? `<span class="${tag}"><i class="fa-solid fa-stopwatch mr-1" aria-hidden="true"></i>${fmtClock(ctx.times[q.id])}</span>`
      : "";

    const meta = paper
      ? `<span class="${tag}">${QUESTION_TYPES[q.type].label}</span>`
      : `<span class="rounded-md px-2 py-0.5 text-xs font-bold ${subj.badge}"><i class="fa-solid ${subj.icon} mr-1" aria-hidden="true"></i>${subj.label}</span>
         <span class="${tag}">${esc(q.topic)}</span>
         ${diffBadge(q)}${spent}`;

    const body =
      q.type === "multiple_choice" ? mcBody(q, a, !!g)
        : q.type === "true_false" ? tfBody(q, a, !!g)
        : q.type === "drag_drop" ? ddBody(q, a, !!g)
        : saBody(q, a, !!g, g);

    const footer = reviewing ? reviewPanel(q, a, g) : "";
    const flag = paper
      ? `<button type="button" class="q-flag" data-action="flag-q" data-q="${q.id}" aria-pressed="${!!ctx.flagged[q.id]}" aria-label="Đánh dấu câu ${num} để xem lại"><i class="fa-solid fa-flag" aria-hidden="true"></i>Đánh dấu</button>`
      : "";
    const head = practicing ? "" : `<div class="flex flex-wrap items-center gap-2"><span class="q-num">Câu ${num}</span>${meta}${flag}</div>`;

    return `<article id="card-${q.id}" class="question-card ${paper || practicing ? "" : "card"}" data-qid="${q.id}">
      ${head}
      <p class="q-text ${practicing ? "" : "mt-3"}">${rich(displayText(q, num))}</p>
      ${body}${footer}
    </article>`;
  }

  function refreshCard(qid) {
    const q = bankById.get(qid);
    const el = $(`#card-${qid}`);
    if (!q || !el) return;
    el.outerHTML = cardHtml(q, ctx.list.indexOf(q) + 1);
  }

  /* ---------- Đoạn văn dùng chung (Reading / Cloze) ---------- */
  let passageSeq = 0;
  const passageKind = (p) => (typeof PASSAGE_KINDS !== "undefined" && (PASSAGE_KINDS[p.kind] || PASSAGE_KINDS.reading)) || { label: "Reading passage", instruction: "" };

  // Nội dung đoạn văn: tách đoạn, thay {{k}} bằng số câu thật; có thể bấm số để nhảy tới câu đó.
  function passageBodyHtml(p, { questions, numberOf, link = true } = {}) {
    const qs = questions || ctx.list.filter((x) => x.passageId === p.passageId);
    const numOf = numberOf || ((q) => blankNumber(q));
    const byBlank = new Map(qs.map((q, i) => [q.blank ?? i + 1, q]));
    return String(p.passageContent ?? "")
      .split(/\n\s*\n/)
      .map((para) =>
        rich(para.trim())
          .replace(/\n/g, "<br>")
          .replace(/\{\{(\d+)\}\}/g, (_, k) => {
            const q = byBlank.get(Number(k));
            const n = q ? numOf(q) : k;
            const label = link && q
              ? `<button type="button" class="pblank" data-action="goto-q" data-q="${q.id}" title="Đến câu ${n}">(${n})</button>`
              : `<span class="pblank">(${n})</span>`;
            return `<span class="pblank-wrap">${label}<span class="pblank-line" aria-hidden="true">______</span></span>`;
          })
      )
      .map((html) => `<p>${html}</p>`)
      .join("");
  }

  /* Vạch chia đoạn văn | câu hỏi (màn hình từ 1200px): kéo, phím mũi tên, bấm đúp để về mặc định. Tỉ lệ nhớ trên thiết bị. */
  const SPLIT = { min: 30, max: 70, def: 52 };
  const clampSplit = (v) => (Number.isFinite(v) ? Math.round(Math.min(SPLIT.max, Math.max(SPLIT.min, v))) : SPLIT.def);
  let splitNow = SPLIT.def;
  try {
    splitNow = clampSplit(Number(localStorage.getItem("labluyen_split") || SPLIT.def));
  } catch (_) {
    /* bộ nhớ bị chặn: dùng tỉ lệ mặc định */
  }
  const splitStyle = () => `--split-a:${splitNow}fr;--split-b:${100 - splitNow}fr`;
  function setSplit(v, save) {
    splitNow = clampSplit(v);
    $$(".passage-layout").forEach((el) => el.setAttribute("style", splitStyle()));
    $$(".split-bar").forEach((el) => {
      el.setAttribute("aria-valuenow", splitNow);
      el.setAttribute("aria-valuetext", `Đoạn văn chiếm ${splitNow}%`);
    });
    if (!save) return;
    try {
      localStorage.setItem("labluyen_split", splitNow);
    } catch (_) {
      /* bộ nhớ bị chặn: tỉ lệ chỉ giữ trong lần mở này */
    }
  }
  view.addEventListener("pointerdown", (e) => {
    const bar = e.target.closest(".split-bar");
    if (!bar || e.button) return;
    e.preventDefault();
    bar.focus({ preventScroll: true });
    bar.setPointerCapture(e.pointerId);
    const r = bar.parentElement.getBoundingClientRect();
    const move = (ev) => setSplit(((ev.clientX - r.left) / r.width) * 100);
    const done = () => {
      bar.removeEventListener("pointermove", move);
      setSplit(splitNow, true);
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("lostpointercapture", done, { once: true });
  });
  view.addEventListener("dblclick", (e) => e.target.closest(".split-bar") && setSplit(SPLIT.def, true));
  view.addEventListener("keydown", (e) => {
    const to = e.target.matches(".split-bar") && { ArrowLeft: splitNow - 2, ArrowRight: splitNow + 2, Home: SPLIT.min, End: SPLIT.max, Enter: SPLIT.def }[e.key];
    if (!to) return;
    e.preventDefault();
    setSplit(to, true);
  });

  // Một khối đoạn văn + các câu hỏi dùng chung nó. layout: "exam" (2 cột, ghim đoạn văn ở màn hình rộng),
  // "review" / "practice" (đoạn văn ở trên, có thể thu gọn).
  function passageGroupHtml(p, qs, layout) {
    const kind = passageKind(p);
    const id = `pp${++passageSeq}`;
    const nums = qs.map((q) => ctx.list.indexOf(q) + 1);
    const range = nums.length > 1 ? `Câu ${Math.min(...nums)} – ${Math.max(...nums)}` : `Câu ${nums[0]}`;
    const cards = qs.map((q) => cardHtml(q, ctx.list.indexOf(q) + 1)).join("");
    return `<div class="passage-group is-${layout}" data-passage="${esc(p.passageId)}" data-gid="${id}" data-range="${range}">
      <div class="passage-head">
        <p class="passage-instruction">${rich(p.instruction || kind.instruction)}</p>
        <span class="passage-range">${range}</span>
      </div>
      <div class="passage-layout" style="${splitStyle()}">
        <section class="passage-pane" aria-label="${esc(kind.label)}">
          <header class="passage-bar">
            <span class="passage-kind"><i class="fa-solid fa-book-open" aria-hidden="true"></i>${esc(kind.label)}</span>
            <button type="button" class="passage-toggle" data-action="toggle-passage" aria-expanded="true" aria-controls="${id}"><span>Thu gọn</span><i class="fa-solid fa-chevron-up" aria-hidden="true"></i></button>
          </header>
          <div class="passage-body" id="${id}" tabindex="0" role="region" aria-label="Nội dung đoạn văn">${p.title ? `<h3 class="passage-title">${rich(p.title)}</h3>` : ""}${passageBodyHtml(p)}</div>
        </section>
        ${layout === "review" ? "" : `<div class="split-bar" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Độ rộng đoạn văn" aria-controls="${id}" aria-valuemin="${SPLIT.min}" aria-valuemax="${SPLIT.max}" aria-valuenow="${splitNow}" aria-valuetext="Đoạn văn chiếm ${splitNow}%" title="Kéo để đổi độ rộng, bấm đúp để trả về mặc định"></div>`}
        <div class="passage-questions">${cards}</div>
      </div>
    </div>`;
  }

  // Duyệt danh sách câu hỏi: câu lẻ thành thẻ riêng, các câu liên tiếp cùng đoạn văn gom thành một khối.
  function blocksHtml(questions, layout) {
    let html = "";
    let i = 0;
    while (i < questions.length) {
      const q = questions[i];
      const p = passageOf(q);
      if (!p) {
        html += cardHtml(q, ctx.list.indexOf(q) + 1);
        i++;
        continue;
      }
      let j = i;
      while (j < questions.length && questions[j].passageId === q.passageId) j++;
      html += passageGroupHtml(p, questions.slice(i, j), layout);
      i = j;
    }
    return html;
  }

  function cardsHtml(list, { sections = true } = {}) {
    if (!sections) return blocksHtml(list, "exam");
    return examSections(list)
      .map(
        (sec) => `<section class="paper-section" aria-label="${sec.title}">
          <h2 class="text-sm font-extrabold text-slate-900">${sec.title}. <span class="font-semibold normal-case text-slate-600">${sec.desc}</span> <span class="ml-1 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold normal-case text-slate-600">${sec.questions.length} câu</span></h2>
          ${blocksHtml(sec.questions, "exam")}
        </section>`
      )
      .join("");
  }

  /* =====================================================================
   * Auth UI
   * ===================================================================== */
  const GOOGLE_LOGO = `<svg viewBox="0 0 48 48" class="h-5 w-5" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

  const initials = (name) =>
    String(name || "?")
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();

  function renderAuthArea() {
    const area = $("#auth-area");
    const user = Auth.user;
    if (!user) {
      area.innerHTML = `<button type="button" data-action="open-auth" data-mode="login" class="btn btn-primary btn-sm"><i class="fa-regular fa-user" aria-hidden="true"></i> Đăng nhập</button>`;
      return;
    }
    const avatar = user.photoURL
      ? `<img src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer" class="h-8 w-8 rounded-full object-cover">`
      : `<span class="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">${esc(initials(user.name))}</span>`;
    area.innerHTML = `<div class="relative" data-user-menu>
      <button type="button" data-action="toggle-user-menu" class="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 hover:border-indigo-300" aria-haspopup="menu" aria-expanded="false">
        ${avatar}<span class="hidden max-w-[8rem] truncate text-sm font-semibold sm:block">${esc(user.name)}</span><i class="fa-solid fa-chevron-down text-[10px] text-slate-400" aria-hidden="true"></i>
      </button>
      <div id="user-menu" role="menu" class="card absolute right-0 mt-2 hidden w-60 p-1.5 shadow-xl">
        <div class="border-b border-slate-100 px-3 py-2"><p class="truncate text-sm font-bold">${esc(user.name)}</p><p class="truncate text-xs text-slate-500">${esc(user.email || "")}</p><p class="mt-1 truncate text-xs text-slate-500" data-sync-status role="status" aria-live="polite"></p></div>
        <a href="#/history" role="menuitem" class="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-50"><i class="fa-solid fa-clock-rotate-left w-4 text-slate-400" aria-hidden="true"></i>Lịch sử làm bài</a>
        <button type="button" role="menuitem" data-action="logout" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"><i class="fa-solid fa-arrow-right-from-bracket w-4" aria-hidden="true"></i>Đăng xuất</button>
      </div>
    </div>`;
    if (window.LabSync && window.LabSync.refresh) window.LabSync.refresh();
  }

  let authMode = "login";

  function openAuth(mode = "login") {
    authMode = mode;
    const isLogin = mode === "login";
    openModal(
      `<div class="p-6 sm:p-8">
        ${modalHeader(
          isLogin ? "Chào mừng trở lại" : "Tạo tài khoản mới",
          isLogin
            ? "Đăng nhập để đồng bộ lịch sử làm bài, chuỗi ngày/XP, sổ tay lỗi sai và thẻ ghi nhớ giữa các thiết bị."
            : "Tạo tài khoản để đồng bộ lịch sử làm bài, chuỗi ngày/XP, sổ tay lỗi sai và thẻ ghi nhớ."
        )}
        <p class="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">Khi đăng nhập, lịch sử làm bài, chuỗi ngày/XP, sổ tay lỗi sai và thẻ ghi nhớ được đồng bộ lên tài khoản để dùng trên thiết bị khác. Ở chế độ khách, dữ liệu chỉ lưu trên trình duyệt này.</p>
        ${
          Auth.enabled
            ? ""
            : `<div class="mt-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><i class="fa-solid fa-triangle-exclamation mt-0.5" aria-hidden="true"></i><span>Firebase chưa được cấu hình. Điền <code class="font-bold">firebaseConfig</code> trong <code class="font-bold">config.js</code> để bật đăng nhập thật.</span></div>`
        }
        <button type="button" data-action="google-login" class="mt-5 flex h-12 w-full items-center justify-center gap-3 rounded-xl border-[1.5px] border-slate-200 bg-white text-[.95rem] font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
          ${GOOGLE_LOGO}<span>Tiếp tục với Google</span>
        </button>
        <div class="my-5 flex items-center gap-3 text-xs font-semibold text-slate-500"><span class="h-px flex-1 bg-slate-200"></span>hoặc dùng email<span class="h-px flex-1 bg-slate-200"></span></div>

        <div class="seg mb-4 grid w-full grid-cols-2" role="tablist" aria-label="Chế độ">
          <label><input class="sr-only" type="radio" name="auth-tab" value="login" ${isLogin ? "checked" : ""} data-auth-tab><span class="t w-full text-center">Đăng nhập</span></label>
          <label><input class="sr-only" type="radio" name="auth-tab" value="register" ${!isLogin ? "checked" : ""} data-auth-tab><span class="t w-full text-center">Đăng ký</span></label>
        </div>

        <form id="auth-form" novalidate class="grid gap-3.5">
          ${!isLogin ? `<div><label for="auth-name" class="mb-1.5 block text-sm font-semibold text-slate-700">Họ và tên</label><input id="auth-name" name="name" type="text" autocomplete="name" class="field" placeholder="Nguyễn Văn A"></div>` : ""}
          <div><label for="auth-email" class="mb-1.5 block text-sm font-semibold text-slate-700">Email</label><input id="auth-email" name="email" type="email" autocomplete="email" class="field" placeholder="ban@example.com" ${isLogin ? "autofocus" : ""}></div>
          <div>
            <div class="mb-1.5 flex items-center justify-between"><label for="auth-password" class="text-sm font-semibold text-slate-700">Mật khẩu</label>${isLogin ? `<button type="button" data-action="forgot-password" class="text-xs font-semibold text-indigo-600 hover:underline">Quên mật khẩu?</button>` : ""}</div>
            <div class="relative"><input id="auth-password" name="password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" class="field pr-11" placeholder="${isLogin ? "Nhập mật khẩu" : "Ít nhất 6 ký tự"}">
              <button type="button" data-action="toggle-password" class="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700" aria-label="Hiện/ẩn mật khẩu"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div>
          </div>
          <p id="auth-message" role="alert" class="hidden rounded-lg px-3 py-2 text-sm"></p>
          <button type="submit" id="auth-submit" class="btn btn-primary btn-lg w-full">${isLogin ? "Đăng nhập" : "Tạo tài khoản"}</button>
        </form>
      </div>`
    );
  }

  function setAuthMessage(text, tone = "error") {
    const el = $("#auth-message");
    if (!el) return;
    el.textContent = text;
    el.className = `rounded-lg px-3 py-2 text-sm ${tone === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`;
  }

  async function handleAuthSubmit(form) {
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const name = String(data.get("name") || "").trim();
    if (!email || !password) return setAuthMessage("Vui lòng nhập email và mật khẩu.");
    if (authMode === "register" && !name) return setAuthMessage("Vui lòng nhập họ và tên.");

    const btn = $("#auth-submit");
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang xử lý...';
    try {
      if (authMode === "login") await Auth.signInWithEmail(email, password);
      else await Auth.registerWithEmail(name, email, password);
      closeModal();
      toast(authMode === "login" ? "Đăng nhập thành công" : "Tạo tài khoản thành công", "success");
    } catch (error) {
      setAuthMessage(Auth.errorMessage(error));
      btn.disabled = false;
      btn.textContent = authMode === "login" ? "Đăng nhập" : "Tạo tài khoản";
    }
  }

  async function handleGoogleLogin() {
    const btn = $('[data-action="google-login"]');
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Đang mở Google...</span>';
    try {
      await Auth.signInWithGoogle();
      closeModal();
      toast("Đăng nhập Google thành công", "success");
    } catch (error) {
      setAuthMessage(Auth.errorMessage(error));
      btn.disabled = false;
      btn.innerHTML = original;
    }
  }

  async function handleForgotPassword() {
    const email = String($("#auth-email")?.value || "").trim();
    if (!email) return setAuthMessage("Nhập email của bạn trước, sau đó bấm “Quên mật khẩu?”.");
    try {
      await Auth.resetPassword(email);
      setAuthMessage("Đã gửi email đặt lại mật khẩu. Hãy kiểm tra hộp thư.", "success");
    } catch (error) {
      setAuthMessage(Auth.errorMessage(error));
    }
  }

  /* =====================================================================
   * Home
   * ===================================================================== */
  function renderHome() {
    const gradeLabel = `Lớp ${GRADES.join(", ")}`;
    const subjectCards = Object.entries(SUBJECTS)
      .map(([key, s]) => {
        const n = questionBank.filter((q) => q.subject === key).length;
        return `<a href="#/bank/${key}" class="card card-hover group flex items-center gap-3 px-3.5 py-3">
          <span class="flex h-10 w-10 flex-none items-center justify-center rounded-xl text-lg ${s.solid}"><i class="fa-solid ${s.icon}" aria-hidden="true"></i></span>
          <span class="min-w-0 flex-1"><span class="block font-bold leading-tight text-slate-900">${s.label}</span><span class="mt-0.5 block text-xs text-slate-500">${n} câu · ${gradeLabel}</span></span>
          <i class="fa-solid fa-arrow-right flex-none text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600" aria-hidden="true"></i>
        </a>`;
      })
      .join("");

    // Người đã có dấu vết học: chừa sẵn chỗ cho bảng việc cần làm (today.js, nạp lười) để trang không nhảy khi bảng hiện ra.
    // Người mới: một câu làm được ngay (start.js, nạp lười). Không tải được thì vẫn còn danh sách môn bên dưới.
    const known = hasStudyTrace();
    view.innerHTML = `
    ${known ? "" : '<section id="start" class="start" aria-busy="true"><p class="text-slate-500" role="status">Đang mở câu đầu tiên…</p></section>'}
    ${known ? '<section id="p7-today" class="mx-auto max-w-6xl px-4 pt-8" style="min-height:30rem" aria-busy="true"><p class="text-slate-500" role="status">Đang tải việc hôm nay…</p></section>' : ""}
    <section id="home-start" class="mx-auto max-w-6xl px-4 pb-12 pt-8" aria-labelledby="start-title">
      <h2 id="start-title" class="text-xl font-extrabold tracking-tight text-slate-900">${known ? "Chọn môn khác để luyện" : "Hoặc tự chọn môn và chuyên đề"}</h2>
      <div class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${subjectCards}</div>
      ${known ? "" : `<div class="mt-6 flex flex-wrap gap-3">
        <a href="#/exams" class="btn btn-secondary"><i class="fa-regular fa-clock" aria-hidden="true"></i>Làm thử một đề</a>
        <a href="#/about" class="btn btn-ghost">LabLuyen là gì?</a>
      </div>`}
    </section>`;
    if (known) callHook("todayPanel", ["p7.js", "game-ui.js", "today.js"], () => $("#p7-today[aria-busy]")?.remove());
    else callHook("firstQuestion", ["start.css", "start.js"], () => { const el = $("#start[aria-busy]"); if (el) el.outerHTML = `<div class="page">${pageHead("Hôm nay bạn muốn học môn nào?")}</div>`; });
  }

  /* Đầu trang dùng chung: mọi trang trong thanh mục phụ có cùng cỡ chữ, lề và vị trí tiêu đề. title/lead/actions là HTML đã thoát. */
  const pageHead = (title, lead = "", actions = "", attrs = "") => `<header class="page-head"><div class="page-head-t"><h1 class="page-title"${attrs}>${title}</h1>${lead ? `<p class="page-lead">${lead}</p>` : ""}</div>${actions ? `<div class="page-actions">${actions}</div>` : ""}</header>`;

  /* =====================================================================
   * Question bank + search
   * ===================================================================== */
  const bankFilter = { grade: "all", levels: [] };

  /** Lần trả lời gần nhất của từng câu: "ok" | "partial" | "bad". Câu bỏ trống hoặc chưa gặp thì không có trong Map. */
  function lastStates(attempts = Store.list()) {
    const seen = new Map();
    [...attempts].sort((a, b) => b.createdAt - a.createdAt).forEach((a) => a.questionIds.forEach((id) => {
      const q = !seen.has(id) && bankById.get(id);
      const g = q && gradeQuestion(q, a.answers[id]);
      if (g && g.answered) seen.set(id, gradeState(g));
    }));
    return seen;
  }
  /** Dải ô vuông, mỗi ô là một câu. Chỉ để nhìn nhanh: chữ bên cạnh luôn nói đủ ý cho trình đọc màn hình. */
  const cells = (qs, state) => `<span class="ls-cells${qs.length > 24 ? " is-dense" : ""}" aria-hidden="true">${qs.map((q) => `<i data-s="${state.get(q.id) || "new"}"></i>`).join("")}</span>`;
  const cellsKey = `<p class="ls-key" aria-hidden="true">${[["ok", "Đúng"], ["partial", "Đúng một phần"], ["bad", "Sai"], ["new", "Chưa làm"]].map(([k, l]) => `<span class="ls-cells"><i data-s="${k}"></i>${l}</span>`).join("")}</p>`;

  function renderBank(subjectKey) {
    const subject = SUBJECTS[subjectKey] ? subjectKey : DEFAULT_SUBJECT;
    const s = SUBJECTS[subject];
    let query = "";
    let shownQuestions = [];
    const state = lastStates();
    const started = questionBank.some((x) => x.subject === subject && state.has(x.id));

    const subjectChips = Object.entries(SUBJECTS)
      .map(([key, sub]) => {
        const active = key === subject;
        return `<a href="#/bank/${key}" aria-current="${active ? "page" : "false"}" class="chip"><i class="fa-solid ${sub.icon}" aria-hidden="true"></i>${sub.label}</a>`;
      })
      .join("");

    const row = (label, id, content) => `<div class="filter-row"><span id="${id}-l" class="filter-label">${label}</span><div id="${id}" class="chip-row" role="group" aria-labelledby="${id}-l">${content}</div></div>`;

    const gradeChipsHtml = () =>
      [["all", "Tất cả lớp"], ...GRADES.map((g) => [String(g), `Lớp ${g}`])]
        .map(([v, l]) => `<button type="button" data-bank-grade="${v}" aria-pressed="${bankFilter.grade === v}" class="chip">${l}</button>`)
        .join("");

    const levelChipsHtml = () =>
      Object.entries(DIFFICULTY)
        .sort((a, b) => a[1].order - b[1].order)
        .map(([k, d]) => {
          const on = bankFilter.levels.includes(k);
          return `<button type="button" data-bank-level="${k}" aria-pressed="${on}" class="chip"><span class="h-2 w-2 rounded-full ${d.dot}" aria-hidden="true"></span>${d.sub}</button>`;
        })
        .join("");

    view.innerHTML = `
    <section id="bank-body" class="page">
      ${pageHead("Ngân hàng câu hỏi", "Mỗi ô vuông là một câu. Luyện tới đâu, ô đổi màu tới đó.")}
      <div class="filters">
        ${row("Môn học", "bank-subjects", subjectChips)}
        ${row("Lớp", "bank-grades", gradeChipsHtml())}
      </div>

      <div class="ls-tools">
        <div class="relative w-full sm:max-w-sm">
          <label for="topic-search" class="sr-only">Tìm chuyên đề</label>
          <i class="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"></i>
          <input id="topic-search" type="search" autocomplete="off" class="field !pl-10" placeholder="Tìm chuyên đề ${s.label}">
        </div>
        <details class="ls-more"${bankFilter.levels.length ? " open" : ""}><summary>Mức độ và xuất đề</summary>
          <div class="ls-more-body">${row("Mức độ", "bank-levels", levelChipsHtml())}
          <button type="button" id="bank-export-all" data-bank-export="all" class="btn btn-secondary btn-sm flex-none"><i class="fa-solid fa-file-export" aria-hidden="true"></i><span id="bank-export-label">Xuất đề</span></button></div>
        </details>
      </div>
      <p id="bank-status" class="sr-only" aria-live="polite"></p>
      ${started ? cellsKey : ""}
      <div id="bank-results" class="ls"></div>
    </section>`;

    const pickLevels = (all) => (bankFilter.levels.length ? all.filter((x) => bankFilter.levels.includes(x.difficulty)) : all);

    const paint = () => {
      const q = fold(query.trim());
      const grades = bankFilter.grade === "all" ? GRADES : [Number(bankFilter.grade)];
      let topicsShown = 0;
      shownQuestions = [];

      const sections = grades
        .map((grade) => {
          const topics = Object.entries(topicIndex[subject]?.[grade] || {})
            .map(([topic, all]) => {
              const questions = pickLevels(all);
              const byName = !q || fold(topic).includes(q);
              const byContent = !!q && !byName && questions.some((x) => fold(x.questionText).includes(q));
              return { topic, questions, byContent, visible: questions.length > 0 && (byName || byContent) };
            })
            .filter((t) => t.visible);
          topicsShown += topics.length;
          const gradeCount = topics.reduce((n, t) => n + t.questions.length, 0);
          topics.forEach((t) => shownQuestions.push(...t.questions));

          const ok = (qs) => qs.filter((x) => state.get(x.id) === "ok").length;
          const rows = topics
            .map(({ topic, questions, byContent }) => {
              const attrs = `data-subject="${esc(subject)}" data-grade="${grade}" data-topic="${esc(topic)}"`;
              const done = questions.filter((x) => state.has(x.id)).length;
              const right = ok(questions);
              const sorted = [...questions].sort((a, b) => DIFFICULTY[a.difficulty].order - DIFFICULTY[b.difficulty].order);
              return `<article class="ls-row">
                <div class="ls-name"><h3>${highlight(topic, query)}</h3>
                  <p>${done ? `Đúng ${right}/${questions.length} câu` : `${questions.length} câu`}${byContent ? ", khớp trong nội dung câu hỏi" : ""}</p></div>
                ${cells(sorted, state)}
                <div class="ls-act">
                  <button type="button" data-bank-export="topic" ${attrs} class="btn btn-ghost btn-sm ls-icon" aria-label="Xuất đề ${esc(topic)}" title="Xuất đề ra PDF/Word"><i class="fa-solid fa-file-export" aria-hidden="true"></i></button>
                  <button type="button" data-action="open-practice-setup" ${attrs} class="btn btn-soft btn-sm ls-go" aria-label="Luyện tập ${esc(topic)}">${!done ? "Luyện tập" : right === questions.length ? "Làm lại" : "Luyện tiếp"}</button>
                </div>
              </article>`;
            })
            .join("");

          return `<section class="ls-group" aria-labelledby="grade-${grade}">
            <div class="ls-head"><h2 id="grade-${grade}">Lớp ${grade}</h2><p>${topics.length} chuyên đề, ${gradeCount} câu</p></div>
            ${rows ? `<div class="card ls-list">${rows}</div>` : `<p class="ls-none">Không có chuyên đề phù hợp bộ lọc</p>`}
          </section>`;
        })
        .join("");

      $("#bank-results").innerHTML = sections;
      const scope = bankFilter.grade === "all" ? s.label : `${s.label} lớp ${bankFilter.grade}`;
      $("#bank-status").textContent = q
        ? topicsShown
          ? `Tìm thấy ${topicsShown} chuyên đề phù hợp với “${query.trim()}”.`
          : `Không tìm thấy chuyên đề nào phù hợp với “${query.trim()}”.`
        : `${topicsShown} chuyên đề, ${shownQuestions.length} câu hỏi trong ${scope}.`;
      $("#bank-status").classList.toggle("sr-only", !q);
      $("#bank-export-all").disabled = !shownQuestions.length;
      $("#bank-export-label").textContent = shownQuestions.length ? `Xuất ${shownQuestions.length} câu` : "Xuất đề";
    };

    paint();
    $("#topic-search").addEventListener("input", (e) => {
      query = e.target.value;
      paint();
    });

    $("#bank-body").addEventListener("click", (e) => {
      const gradeBtn = e.target.closest("[data-bank-grade]");
      const levelBtn = e.target.closest("[data-bank-level]");
      const exportBtn = e.target.closest("[data-bank-export]");
      if (gradeBtn) {
        bankFilter.grade = gradeBtn.dataset.bankGrade;
        $("#bank-grades").innerHTML = gradeChipsHtml();
        paint();
      } else if (levelBtn) {
        const k = levelBtn.dataset.bankLevel;
        bankFilter.levels = bankFilter.levels.includes(k) ? bankFilter.levels.filter((x) => x !== k) : [...bankFilter.levels, k];
        $("#bank-levels").innerHTML = levelChipsHtml();
        paint();
      } else if (exportBtn) {
        if (exportBtn.dataset.bankExport === "topic") {
          const { grade, topic } = exportBtn.dataset;
          window.LabExport.open({ title: `${topic} – ${s.label} lớp ${grade}`, questions: pickLevels(topicIndex[subject][grade][topic]) });
        } else {
          const scope = bankFilter.grade === "all" ? "" : ` lớp ${bankFilter.grade}`;
          window.LabExport.open({ title: `Đề ${s.label}${scope} tổng hợp`, questions: shownQuestions });
        }
      }
    });
  }

  /* =====================================================================
   * Practice setup popup (choose question types / difficulty)
   * ===================================================================== */
  function openPracticeSetup(subject, grade, topic) {
    const questions = topicIndex[subject]?.[grade]?.[topic];
    if (!questions) return;
    const s = SUBJECTS[subject];

    const typeRows = Object.entries(QUESTION_TYPES)
      .sort((a, b) => a[1].order - b[1].order)
      .map(([key, t]) => {
        const n = questions.filter((q) => q.type === key).length;
        return `<label class="check-card ${n ? "" : "is-disabled"}">
          <input class="sr-only" type="checkbox" name="setup-type" value="${key}" data-setup ${n ? "checked" : "disabled"}>
          <span class="check-icon ${s.solid}"><i class="fa-solid ${t.icon}" aria-hidden="true"></i></span>
          <span class="min-w-0 flex-1"><span class="block font-bold text-slate-900">${t.label}</span><span class="block text-xs leading-snug text-slate-500">${n ? t.hint : "Chuyên đề này chưa có dạng câu hỏi này"}</span></span>
          <span class="flex-none rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">${n} câu</span>
          <span class="check-box" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
        </label>`;
      })
      .join("");

    const levelRows = Object.entries(DIFFICULTY)
      .sort((a, b) => a[1].order - b[1].order)
      .map(([key, d]) => {
        const n = questions.filter((q) => q.difficulty === key).length;
        return `<label class="check-chip ${n ? "" : "is-disabled"}">
          <input class="sr-only" type="checkbox" name="setup-level" value="${key}" data-setup ${n ? "checked" : "disabled"}>
          <span class="inline-block h-2 w-2 rounded-full ${d.dot}" aria-hidden="true"></span>
          <span>${d.label}</span><span class="text-xs font-semibold text-slate-500">${n}</span>
        </label>`;
      })
      .join("");

    const sizes = [5, SHORT_SET, 20].filter((n) => n < questions.length);
    const preset = questions.length > SHORT_SET ? SHORT_SET : 0;
    openModal(
      `<div class="p-6 sm:p-7">
        ${modalHeader(esc(topic), `${s.label} lớp ${grade}, ${questions.length} câu`)}
        ${sizes.length ? `<fieldset class="mt-5">
          <legend class="text-sm font-bold text-slate-900">Lượt này làm mấy câu?</legend>
          <div class="mt-2.5 flex flex-wrap gap-2">${[...sizes, 0].map((n) => `<label class="check-chip"><input class="sr-only" type="radio" name="setup-n" value="${n}" data-setup ${n === preset ? "checked" : ""}><span>${n ? `${n} câu` : "Tất cả"}</span></label>`).join("")}</div>
        </fieldset>` : ""}
        <details class="ls-more mt-5"><summary>Chọn dạng bài và độ khó</summary>
        <fieldset class="mt-4">
          <div class="flex items-center justify-between gap-3">
            <legend class="text-sm font-bold text-slate-900">Dạng bài <span class="font-medium text-slate-500">(chọn một hoặc nhiều)</span></legend>
            <button type="button" class="text-xs font-bold text-indigo-600 hover:underline" data-action="setup-toggle-types">Chọn tất cả / Bỏ chọn</button>
          </div>
          <div class="mt-2.5 grid gap-2">${typeRows}</div>
        </fieldset>
        <fieldset class="mt-5">
          <legend class="text-sm font-bold text-slate-900">Độ khó <span class="font-medium text-slate-500">(tùy chọn)</span></legend>
          <div class="mt-2.5 flex flex-wrap gap-2">${levelRows}</div>
        </fieldset>
        </details>
        <p id="setup-summary" class="mt-5 rounded-xl bg-slate-50 p-3 text-sm text-slate-600" aria-live="polite"></p>
        <div class="mt-5 flex justify-end gap-2.5">
          <button type="button" class="btn btn-ghost" data-action="close-modal">Hủy</button>
          <button type="button" id="setup-start" class="btn btn-primary" data-action="start-practice" data-subject="${esc(subject)}" data-grade="${grade}" data-topic="${esc(topic)}"><i class="fa-solid fa-play" aria-hidden="true"></i><span id="setup-start-label">Bắt đầu</span></button>
        </div>
      </div>`,
      { size: "lg" }
    );
    updateSetupSummary();
  }

  function setupSelection() {
    const btn = $("#setup-start");
    const questions = btn ? topicIndex[btn.dataset.subject]?.[btn.dataset.grade]?.[btn.dataset.topic] || [] : [];
    const types = $$('input[name="setup-type"]:checked').map((i) => i.value);
    const levels = $$('input[name="setup-level"]:checked').map((i) => i.value);
    const match = questions.filter((q) => types.includes(q.type) && levels.includes(q.difficulty)).length;
    const n = Number($('input[name="setup-n"]:checked')?.value) || 0;
    return { btn, types, levels, n: n < match ? n : 0, count: n ? Math.min(n, match) : match };
  }

  function updateSetupSummary() {
    const { btn, types, levels, n, count } = setupSelection();
    if (!btn) return;
    btn.disabled = count === 0;
    $("#setup-start-label").textContent = count ? `Bắt đầu (${count} câu)` : "Bắt đầu";
    $("#setup-summary").innerHTML = !types.length
      ? '<i class="fa-solid fa-circle-info mr-1.5 text-slate-400" aria-hidden="true"></i>Hãy chọn ít nhất một dạng bài.'
      : !levels.length
        ? '<i class="fa-solid fa-circle-info mr-1.5 text-slate-400" aria-hidden="true"></i>Hãy chọn ít nhất một mức độ khó.'
        : count
          ? `Bạn sẽ làm <strong class="text-slate-900">${count} câu</strong>${n ? ", ưu tiên câu chưa làm" : ""}. Nghỉ giữa chừng cũng được, bài tự lưu trên máy này.`
          : "Không có câu hỏi nào khớp lựa chọn này. Hãy thử mở rộng độ khó.";
  }

  function toggleSetupTypes() {
    const boxes = $$('input[name="setup-type"]:not(:disabled)');
    const allOn = boxes.every((b) => b.checked);
    boxes.forEach((b) => (b.checked = !allOn));
    updateSetupSummary();
  }

  function startPractice(btn) {
    const { types, levels, n, count } = setupSelection();
    if (!count) return;
    const href = practiceHref(btn.dataset.subject, btn.dataset.grade, btn.dataset.topic, { types, levels, n });
    const same = location.hash === href;
    closeModal();
    location.hash = href;
    if (same) route();
  }

  /* =====================================================================
   * Practice (one question at a time, per-question stopwatch, flag for later)
   * ===================================================================== */
  const parseList = (raw, dict) => {
    const picked = raw ? raw.split(",").filter((k) => dict[k]) : [];
    return picked.length ? picked : Object.keys(dict);
  };

  const RESUME_HASH = "#/practice/resume";

  function resumePractice() {
    const s = readPractice();
    const list = s ? s.ids.map((id) => bankById.get(id)) : [];
    if (!list.length || !list.every(Boolean)) return renderNotFound("Trên máy này không còn bài nào đang làm dở. Bài làm dở được giữ trong 7 ngày.", { title: "Không còn bài làm dở", back: ["#/bank", "Chọn bài khác"] });
    const heading = String(s.heading || "Luyện tập");
    startPracticeSession({ list, meta: s.meta, heading });
  }

  const byPaperOrder = (a, b) => QUESTION_TYPES[a.type].order - QUESTION_TYPES[b.type].order || DIFFICULTY[a.difficulty].order - DIFFICULTY[b.difficulty].order;
  /** Bài ngắn: n câu của chuyên đề, câu chưa làm trước, rồi câu chưa đúng, rồi câu đã đúng; trong mỗi nhóm câu dễ trước. */
  function shortSet(all, n, startId) {
    const state = lastStates();
    const rank = (q) => (q.id === startId ? -1 : { ok: 2, partial: 1, bad: 1 }[state.get(q.id)] || 0);
    const picked = [...all].sort((a, b) => rank(a) - rank(b) || DIFFICULTY[a.difficulty].order - DIFFICULTY[b.difficulty].order).slice(0, n);
    return startId ? picked.sort((a, b) => rank(a) - rank(b) || DIFFICULTY[a.difficulty].order - DIFFICULTY[b.difficulty].order) : picked.sort(byPaperOrder); // bài đầu tiên: từ dễ đến khó
  }

  /** Người mới làm câu đầu ngay ở trang chủ (start.js): mở bài ngắn cùng chuyên đề, câu đó đã được chấm sẵn. */
  let carried = null;
  function continueFrom(qid, answer, ms) {
    const q = bankById.get(qid);
    carried = { qid, answer, ms };
    location.hash = practiceHref(q.subject, q.grade, q.topic, { n: 5, start: qid });
  }

  function renderPractice(subject, grade, topic, params = new URLSearchParams()) {
    if (subject === "resume") return resumePractice();
    const s = SUBJECTS[subject];
    const lost = "Đường dẫn có thể đã cũ hoặc bị cắt mất một đoạn.";
    if (!s) return renderNotFound(lost, { title: "Không có chuyên đề này", back: ["#/bank", "Xem các chuyên đề"] });
    const back = [`#/bank/${subject}`, `Xem các chuyên đề ${s.label}`];
    const types = parseList(params.get("types"), QUESTION_TYPES);
    const levels = parseList(params.get("levels"), DIFFICULTY);
    const all = questionBank.filter((q) => q.subject === subject && q.grade === Number(grade) && q.topic === topic);
    if (!all.length) return renderNotFound(lost, { title: "Không có chuyên đề này", back });

    const match = all.filter((q) => types.includes(q.type) && levels.includes(q.difficulty));
    if (!match.length) return renderNotFound("Chuyên đề này không có câu nào khớp dạng bài và độ khó đã chọn.", { title: "Chưa có câu phù hợp", back });
    const n = Math.max(0, Math.trunc(Number(params.get("n"))) || 0);
    const start = params.get("start");
    const meta = { subject, grade: Number(grade), topic, types, levels, ...(n ? { n } : {}) };
    // Bài ngắn chọn câu theo lịch sử làm bài. Lịch sử có thể đổi giữa chừng (đồng bộ), nên bài đang dở luôn mở lại đúng các câu cũ.
    const saved = n ? readPractice() : null;
    const resume = saved && JSON.stringify(saved.meta) === JSON.stringify(meta) && (!start || saved.ids[0] === start) && saved.ids.every((id) => bankById.has(id));
    const list = resume ? saved.ids.map((id) => bankById.get(id)) : n || start ? shortSet(match, n || match.length, start) : [...match].sort(byPaperOrder);

    startPracticeSession({
      list,
      meta,
      heading: topic,
    });
  }

  function startPracticeSession({ list, meta, heading }) {
    const s = subjOf(meta.subject);
    Track.end(ctx, "abandon"); // phiên luyện tập trước đó (nếu còn dở) được ghi nhận là bỏ dở
    ddSel = null;
    ctx = {
      mode: "practice", answers: {}, checked: {}, flagged: {}, qTime: {}, current: 0, tickAt: Date.now(), list,
      startedAt: Date.now(), meta, heading,
    };
    const saved = readPractice();
    const restored = !!saved && saved.ids.join(",") === practiceSig(list);
    if (restored) {
      Object.assign(ctx, {
        answers: plainObj(saved.answers), checked: plainObj(saved.checked), flagged: plainObj(saved.flagged), qTime: plainObj(saved.qTime),
        current: Math.min(Math.max(Math.trunc(Number(saved.current)) || 0, 0), list.length - 1),
        startedAt: Number(saved.startedAt) || Date.now(), analyticsId: saved.analyticsId || null,
      });
    }
    trackPractice(ctx, ctx.analyticsId);
    if (carried && !restored && list[0].id === carried.qid) {
      ctx.answers[carried.qid] = carried.answer;
      ctx.checked[carried.qid] = true;
      ctx.qTime[carried.qid] = carried.ms;
      ctx.current = Math.min(1, list.length - 1);
      Track.record(ctx, [list[0]]);
    }
    carried = null;
    document.body.dataset.view = "practice"; // phiên mở từ sổ tay lỗi sai / ôn tập / quiz AI cũng dùng bố cục luyện tập

    // Một thanh duy nhất (P10): thoát · câu n/N (mở danh sách câu) · thời gian · tùy chọn. Trên điện thoại #pr-tools là menu "⋯", trên máy tính nằm ngang.
    view.innerHTML = `
    <section class="pr mx-auto max-w-6xl px-4">
      <div class="pr-bar">
        <button type="button" class="pr-ico" data-action="exit-practice" aria-label="Thoát bài luyện tập"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <button type="button" class="pr-count" data-action="open-palette" aria-haspopup="dialog"><span id="practice-count"></span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i><span class="sr-only">, mở danh sách câu hỏi</span></button>
        <span id="practice-progress-text" class="pr-done"></span>
        <div class="timer-pill" role="timer" aria-label="Tổng thời gian luyện tập"><i class="fa-regular fa-clock" aria-hidden="true"></i><span id="total-timer-text" class="timer">00:00</span></div>
        <button type="button" class="pr-ico pr-more" data-action="practice-menu" aria-expanded="false" aria-controls="pr-tools" aria-label="Tùy chọn khác"><span aria-hidden="true">⋯</span></button>
        <div id="pr-tools" class="pr-tools">
          <button type="button" class="btn btn-secondary btn-sm" data-action="reset-practice"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i>Làm lại tất cả</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="finish-practice"><i class="fa-solid fa-flag-checkered" aria-hidden="true"></i>Kết thúc</button>
        </div>
        <div class="pr-track" aria-hidden="true"><div id="practice-progress-bar" class="${s.bar}" style="width:0%"></div></div>
      </div>
      <div class="pr-head">
        <p>${meta.aiQuiz ? "Quiz AI" : s.label} · Lớp ${meta.grade}</p>
        <h1>${esc(heading)}</h1>
      </div>
      <div class="pr-grid">
        <div>
          <div id="practice-stage"></div>
          <div id="practice-actions"></div>
        </div>
        <aside id="practice-side" class="hidden lg:sticky lg:top-24 lg:block" aria-label="Điều hướng câu hỏi"></aside>
      </div>
    </section>`;

    paintPractice();
    window.scrollTo(0, 0); // bài mở từ giữa trang Sổ tay lỗi sai, Quiz AI… không đổi URL nên router không cuộn hộ
    startPracticeTimer();
    if (restored) toast(`Đã mở lại bài đang làm dở (${Object.keys(ctx.checked).length}/${list.length} câu đã kiểm tra)`, "info");
  }

  const qTimeSec = (qid) => Math.floor((ctx.qTime[qid] || 0) / 1000);
  const totalTimeSec = () => Math.floor(Object.values(ctx.qTime).reduce((a, b) => a + b, 0) / 1000);

  function startPracticeTimer() {
    stopTimer();
    ctx.tickAt = Date.now();
    timerId = setInterval(() => {
      if (ctx.mode !== "practice" || !$("#practice-stage")) return stopTimer();
      const now = Date.now();
      const delta = Math.min(now - ctx.tickAt, 2000);
      ctx.tickAt = now;
      const q = ctx.list[ctx.current];
      if (q && !ctx.checked[q.id]) ctx.qTime[q.id] = (ctx.qTime[q.id] || 0) + delta;
      paintTimers();
    }, 500);
  }

  function paintTimers() {
    const total = $("#total-timer-text");
    if (total) total.textContent = fmtClock(totalTimeSec());
  }

  function practiceStageHtml(q) {
    const num = ctx.current + 1;
    const d = DIFFICULTY[q.difficulty];
    return `<div class="card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-5">
        <div class="flex flex-wrap items-center gap-2">
          <span class="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">${QUESTION_TYPES[q.type].label}</span>
          <span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-bold ${d.badge}"><span class="h-1.5 w-1.5 rounded-full ${d.dot}" aria-hidden="true"></span>${d.label}</span>
          ${ctx.flagged[q.id] ? '<span class="inline-flex items-center gap-1 rounded-md bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700"><i class="fa-solid fa-flag" aria-hidden="true"></i>Xem lại sau</span>' : ""}
        </div>
      </div>
      <div class="p-4 sm:p-5">${passageOf(q) ? passageGroupHtml(passageOf(q), [q], "practice") : cardHtml(q, num)}</div>
    </div>`;
  }

  function practiceActionsHtml(q) {
    const checked = !!ctx.checked[q.id];
    const answered = isAnswered(q, ctx.answers[q.id]);
    const first = ctx.current === 0;
    const last = ctx.current === ctx.list.length - 1;
    const flagged = !!ctx.flagged[q.id];
    const nextLabel = checked ? "Câu tiếp theo" : answered ? "Để sau" : "Bỏ qua";
    return `<div class="pr-actions">
      <button type="button" class="btn btn-secondary" data-action="prev-q" ${first ? "disabled" : ""}><i class="fa-solid fa-arrow-left" aria-hidden="true"></i><span class="pr-lbl">Câu trước</span></button>
      <button type="button" class="btn ${flagged ? "btn-flag-on" : "btn-secondary"}" data-action="toggle-flag" aria-pressed="${flagged}"><i class="fa-${flagged ? "solid" : "regular"} fa-flag" aria-hidden="true"></i><span class="pr-lbl">${flagged ? "Bỏ đánh dấu" : "Đánh dấu xem lại"}</span></button>
      <div class="pr-main">
        ${checked ? "" : `<button type="button" class="btn btn-primary" data-action="check-question" data-q="${q.id}"><i class="fa-solid fa-check" aria-hidden="true"></i><span>Kiểm tra<span class="pr-wide"> đáp án</span></span></button>`}
        ${
          last
            ? `<button type="button" class="btn ${checked ? "btn-primary" : "btn-secondary"}" data-action="finish-practice"><span>Hoàn thành</span><i class="fa-solid fa-flag-checkered" aria-hidden="true"></i></button>`
            : `<button type="button" class="btn ${checked ? "btn-primary" : "btn-secondary"}" data-action="next-q"><span>${nextLabel}</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>`
        }
      </div>
    </div>`;
  }

  function dotState(q) {
    if (ctx.checked[q.id]) {
      const f = gradeQuestion(q, ctx.answers[q.id]).fraction;
      return f === 1 ? "is-ok" : f > 0 ? "is-part" : "is-bad";
    }
    return isAnswered(q, ctx.answers[q.id]) ? "is-answered" : "";
  }

  function paletteHtml() {
    return ctx.list
      .map((q, i) => {
        const status = ctx.checked[q.id] ? "đã kiểm tra" : isAnswered(q, ctx.answers[q.id]) ? "đã làm, chưa kiểm tra" : "chưa làm";
        return `<button type="button" class="nav-dot ${dotState(q)} ${i === ctx.current ? "is-current" : ""} ${ctx.flagged[q.id] ? "is-flagged" : ""}" data-action="goto-practice-q" data-i="${i}" aria-label="Câu ${i + 1}, ${status}${ctx.flagged[q.id] ? ", đã đánh dấu xem lại" : ""}" ${i === ctx.current ? 'aria-current="step"' : ""}>${i + 1}</button>`;
      })
      .join("");
  }

  /** Bảng câu hỏi: dùng chung cho cột bên (máy tính) và ngăn kéo mở từ "Câu n/N". */
  function practicePaletteHtml() {
    const checkedN = ctx.list.filter((q) => ctx.checked[q.id]).length;
    const correctN = ctx.list.filter((q) => ctx.checked[q.id] && gradeQuestion(q, ctx.answers[q.id]).fraction === 1).length;
    const flaggedN = ctx.list.filter((q) => ctx.flagged[q.id]).length;
    const legend = [
      ["bg-white ring-1 ring-slate-300", "Chưa làm"],
      ["bg-indigo-200", "Đã làm"],
      ["bg-emerald-500", "Đúng"],
      ["bg-rose-500", "Sai"],
      ["bg-orange-500", "Xem lại sau"],
      ["bg-white ring-2 ring-indigo-600 ring-offset-1", "Đang ở"],
    ]
      .map(([cls, label]) => `<span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded ${cls}"></span>${label}</span>`)
      .join("");
    return `<div class="mt-3 grid grid-cols-5 gap-2.5">${paletteHtml()}</div>
      <div class="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-500">${legend}</div>
      <dl class="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
        <div class="rounded-lg bg-slate-50 p-2"><dt class="text-[11px] font-semibold text-slate-500">Đã kiểm tra</dt><dd class="text-lg font-extrabold text-slate-900">${checkedN}</dd></div>
        <div class="rounded-lg bg-emerald-50 p-2"><dt class="text-[11px] font-semibold text-emerald-700">Đúng</dt><dd class="text-lg font-extrabold text-emerald-700">${correctN}</dd></div>
        <div class="rounded-lg bg-orange-50 p-2"><dt class="text-[11px] font-semibold text-orange-700">Đánh dấu</dt><dd class="text-lg font-extrabold text-orange-700">${flaggedN}</dd></div>
      </dl>
      <button type="button" class="btn btn-secondary btn-sm mt-3 w-full" data-action="next-flagged" ${flaggedN ? "" : "disabled"}><i class="fa-solid fa-flag" aria-hidden="true"></i>Tới câu đã đánh dấu</button>`;
  }

  const openPalette = () => openModal(`<div class="p-5">${modalHeader("Danh sách câu hỏi")}${practicePaletteHtml()}</div>`);

  function togglePracticeMenu(open) {
    const tools = $("#pr-tools");
    if (!tools || tools.classList.contains("is-open") === open) return;
    tools.classList.toggle("is-open", open);
    $(".pr-more").setAttribute("aria-expanded", String(open));
  }

  /** Rời bài mà không kết thúc: route() tự lưu bài dở; quay về nơi đã mở bài. */
  function exitPractice() {
    savePractice();
    const saved = readPractice();
    if (saved && saved.ids.join(",") === practiceSig(ctx.list)) toast("Đã lưu bài đang làm dở. Mở lại ở trang Hôm nay.", "info");
    const m = ctx.meta;
    const href = m.mistakes ? "#/mistakes" : m.spacedReview ? "#/review" : m.aiQuiz ? `#/ai-quiz/${m.aiQuiz}` : `#/bank/${m.subject}`;
    if (location.hash === href) route();
    else location.hash = href;
  }

  function paintPracticeChrome() {
    const q = ctx.list[ctx.current];
    const done = ctx.list.filter((x) => ctx.checked[x.id]).length;
    $("#practice-count").textContent = `Câu ${ctx.current + 1}/${ctx.list.length}`;
    $("#practice-progress-text").textContent = `${done}/${ctx.list.length} câu đã kiểm tra`;
    $("#practice-progress-bar").style.width = `${(done / ctx.list.length) * 100}%`;
    $("#practice-actions").innerHTML = practiceActionsHtml(q);
    $("#practice-side").innerHTML = `<div class="card p-4"><h2 class="text-sm font-extrabold text-slate-900">Danh sách câu hỏi</h2>${practicePaletteHtml()}</div>`;
    savePractice();
  }

  function paintPractice() {
    const q = ctx.list[ctx.current];
    $("#practice-stage").innerHTML = practiceStageHtml(q);
    paintPracticeChrome();
    paintTimers();
    if (TUTORED.has(q.subject)) callHook("diagnose", DIAGNOSE); // gia sư tìm chỗ hiểu sai: tự gắn khi câu vừa kiểm tra bị sai (diagnose.js)
  }

  function gotoQuestion(i) {
    if (i < 0 || i >= ctx.list.length) return;
    const before = passageOf(ctx.list[ctx.current]);
    ctx.current = i;
    ctx.tickAt = Date.now();
    ddSel = null;
    paintPractice();
    // Câu mới bắt đầu từ đầu thẻ; riêng các câu cùng một đoạn văn thì giữ nguyên chỗ đang đọc.
    const stage = $("#practice-stage");
    const samePassage = before && before === passageOf(ctx.list[i]);
    if (!samePassage && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: "start" });
  }

  // Cho gia sư (diagnose.js): các câu chưa kiểm tra trong phiên đang mở, và đi tới một câu (chưa có trong phiên thì chèn ngay sau câu hiện tại).
  const practiceTodo = () => (ctx.mode === "practice" ? ctx.list.filter((q) => !ctx.checked[q.id]).map((q) => q.id) : []);
  function practiceGo(qid) {
    const q = bankById.get(qid);
    if (ctx.mode !== "practice" || !q) return;
    if (!ctx.list.includes(q)) {
      ctx.list = [...ctx.list.slice(0, ctx.current + 1), q, ...ctx.list.slice(ctx.current + 1)]; // bản sao: danh sách gốc có thể dùng chung
      ctx.meta = { ...ctx.meta, added: true };
    }
    gotoQuestion(ctx.list.indexOf(q));
  }

  function toggleFlag() {
    const qid = ctx.list[ctx.current].id;
    if (ctx.flagged[qid]) delete ctx.flagged[qid];
    else {
      ctx.flagged[qid] = true;
      toast("Đã đánh dấu câu này để xem lại sau", "info");
    }
    paintPractice();
  }

  function gotoNextFlagged() {
    const n = ctx.list.length;
    for (let step = 1; step <= n; step++) {
      const i = (ctx.current + step) % n;
      if (ctx.flagged[ctx.list[i].id]) return gotoQuestion(i);
    }
    toast("Chưa có câu nào được đánh dấu", "info");
  }

  function checkQuestion(qid) {
    const q = bankById.get(qid);
    if (!isFullyAnswered(q, ctx.answers[qid])) {
      // Nhắc ngay cạnh nút, tự mất khi người học trả lời (thanh nút được vẽ lại); không phải lỗi nên không dùng thông báo đỏ.
      const given = Object.keys(ctx.answers[qid] || {}).length;
      const need = q.type === "true_false" ? `Còn ${q.statements.length - given} ý chưa chọn Đúng hoặc Sai.`
        : q.type === "short_answer" ? "Nhập đáp án rồi bấm Kiểm tra."
        : q.type === "drag_drop" ? "Còn ô trống. Kéo hoặc chạm để đặt đáp án vào."
        : "Chọn một đáp án rồi bấm Kiểm tra. Chưa chắc thì cứ đoán thử.";
      $("#pr-need")?.remove();
      $("#practice-actions .pr-actions").insertAdjacentHTML("afterbegin", '<p id="pr-need" class="pr-need" role="status"></p>');
      $("#pr-need").textContent = need;
      return;
    }
    ctx.checked[qid] = true;
    Track.record(ctx, [q]);
    ddSel = null;
    const fromButton = document.activeElement?.dataset.action === "check-question";
    paintPractice();
    // Nút vừa bấm đã bị thay: đưa focus sang nút đi tiếp để người dùng bàn phím không bị rơi về đầu trang.
    if (fromButton) $("#practice-actions .btn-primary")?.focus({ preventScroll: true });
    $("#practice-stage .explain-box")?.scrollIntoView({ block: "nearest" });
  }

  function retryQuestion(qid) {
    Track.unrecord(ctx, qid);
    delete ctx.checked[qid];
    delete ctx.answers[qid];
    delete ctx.qTime[qid];
    ctx.tickAt = Date.now();
    ddSel = null;
    paintPractice();
    const stage = $("#practice-stage"); // nút "Làm lại" nằm cuối thẻ: đưa đề bài trở lại tầm mắt
    if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: "start" });
  }

  function resetPractice() {
    Track.end(ctx, "abandon"); // "Làm lại tất cả" = bỏ phiên hiện tại, bắt đầu phiên mới
    ctx.answers = {};
    ctx.checked = {};
    ctx.flagged = {};
    ctx.qTime = {};
    ctx.current = 0;
    ctx.startedAt = Date.now();
    ctx.tickAt = Date.now();
    ctx.analyticsId = null;
    ddSel = null;
    trackPractice(ctx);
    paintPractice();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function requestFinishPractice() {
    const list = ctx.list;
    const blank = list.filter((q) => !isAnswered(q, ctx.answers[q.id])).length;
    const unchecked = list.filter((q) => isAnswered(q, ctx.answers[q.id]) && !ctx.checked[q.id]).length;
    const flagged = list.filter((q) => ctx.flagged[q.id]).length;
    if (!blank && !unchecked && !flagged) return finishPractice(); // đã kiểm tra hết: không còn gì để hỏi lại
    const row = (n, label, tone) => `<li class="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"><span class="text-slate-600">${label}</span><strong class="${n ? tone : "text-slate-500"}">${n}</strong></li>`;
    openModal(
      `<div class="p-6 sm:p-7">
        ${modalHeader("Kết thúc luyện tập?")}
        <ul class="mt-4 grid gap-2 text-sm">
          ${row(blank, "Câu chưa làm", "text-rose-600")}
          ${row(unchecked, "Câu đã làm nhưng chưa kiểm tra", "text-amber-600")}
          ${row(flagged, "Câu đã đánh dấu xem lại", "text-orange-600")}
        </ul>
        <p class="mt-3 text-sm text-slate-600">Tất cả câu đã làm sẽ được chấm điểm, câu bỏ trống tính 0 điểm. Kết quả được lưu vào lịch sử.</p>
        <div class="mt-6 flex flex-wrap justify-end gap-2.5">
          <button type="button" class="btn btn-ghost" data-action="close-modal" autofocus>Làm tiếp</button>
          ${flagged ? '<button type="button" class="btn btn-secondary" data-action="review-flagged"><i class="fa-solid fa-flag" aria-hidden="true"></i>Xem câu đánh dấu</button>' : ""}
          <button type="button" class="btn btn-primary" data-action="confirm-finish-practice"><i class="fa-solid fa-flag-checkered" aria-hidden="true"></i>Kết thúc</button>
        </div>
      </div>`
    );
  }

  const practiceLink = (p) => (p.spacedReview ? "#/review" : p.mistakes ? "#/mistakes" : p.aiQuiz ? `#/ai-quiz/${p.aiQuiz}` : practiceHref(p.subject, p.grade, p.topic, p));

  function finishPractice() {
    stopTimer();
    const times = {};
    let spent = 0;
    ctx.list.forEach((q) => {
      times[q.id] = qTimeSec(q.id);
      spent += times[q.id];
    });
    const attempt = buildAttempt({
      type: "practice",
      title: ctx.meta.spacedReview ? "Ôn tập ngắt quãng" : ctx.meta.aiQuiz ? `Quiz AI: ${ctx.meta.topic}` : `Luyện tập: ${ctx.meta.topic} (Lớp ${ctx.meta.grade})`,
      practice: ctx.meta,
      list: ctx.list,
      answers: ctx.answers,
      durationSec: 0,
      spentSec: spent,
      times,
    });
    attempt.reward = window.LabGame?.award(attempt) ?? null;
    Store.add(attempt);
    // Thống kê: ghi nốt các câu đã làm nhưng chưa bấm "Kiểm tra", rồi đóng phiên là hoàn thành.
    Track.record(ctx, ctx.list.filter((q) => isAnswered(q, ctx.answers[q.id])));
    Track.end(ctx, "complete", { score: attempt.score });
    ctx.closed = true;
    try { localStorage.removeItem(practiceKey()); } catch (_) { /* bỏ qua */ }
    closeModal();
    location.hash = `#/result/${attempt.id}`;
  }

  /* =====================================================================
   * Exams list + settings
   * ===================================================================== */
  function renderExams() {
    const history = Store.list();
    const kinds = [["all", "Tất cả"], ["mock", "Đề thi thử"], ["real", "Đề mẫu theo cấu trúc THPT"]];
    const subjects = [["all", "Mọi môn"], ...Object.entries(SUBJECTS).map(([k, sub]) => [k, sub.label])];

    // Chỉ hiển thị nhóm đề đang bật (hiện là "subject"); đề chuẩn hóa ĐGNL/TSA/HSA sẽ mở ở giai đoạn sau.
    const exams = mockExams.filter(
      (e) =>
        isExamVisible(e) &&
        (examFilter.kind === "all" || e.kind === examFilter.kind) &&
        (examFilter.subject === "all" || e.subject === examFilter.subject)
    );

    const open = examInProgress();
    const resume = open
      ? `<div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4" id="exam-resume">
          <p class="text-sm text-indigo-900"><i class="fa-solid fa-hourglass-half mr-1.5" aria-hidden="true"></i>${open.minutes ? "Bạn đang làm dở" : "Đã hết giờ:"} <strong>${esc(open.title)}</strong>. Đã làm ${open.done}/${open.total} câu${open.minutes ? `, còn khoảng ${open.minutes} phút. Đồng hồ vẫn chạy.` : ", chưa nộp."}</p>
          <div class="flex flex-wrap gap-2">${open.minutes ? "" : '<button type="button" class="btn btn-ghost btn-sm" data-action="exit-exam">Bỏ bài này</button>'}<a href="#/take" class="btn btn-primary btn-sm">${open.minutes ? "Tiếp tục làm bài" : "Nộp phần đã làm"}</a></div></div>`
      : "";

    const row = (e) => {
      const qs = e.questions.map((id) => bankById.get(id)).filter(Boolean);
      const last = history.find((h) => h.examId === e.examId);
      const state = last ? lastStates([last]) : new Map();
      const parts = Object.keys(QUESTION_TYPES)
        .sort((a, b) => QUESTION_TYPES[a].order - QUESTION_TYPES[b].order)
        .map((t) => [QUESTION_TYPES[t].label, qs.filter((q) => q.type === t)])
        .filter(([, list]) => list.length);
      return `<article class="ls-row ex-row">
        <p class="ex-min"><b>${e.defaultTimeMinutes}</b> phút</p>
        <div class="ls-name"><h2>${esc(e.title)}</h2>
          <p>${SUBJECTS[e.subject]?.label || "Tổng hợp"}, ${qs.length} câu${last ? `, lần gần nhất <strong>${fmtScore(last.score)} điểm</strong>` : ""}</p>
          <ul class="ex-parts">${parts.map(([label, list]) => `<li>${cells(list, state)}<span>${list.length} ${label.toLowerCase()}</span></li>`).join("")}</ul></div>
        <div class="ls-act">
          <button type="button" class="btn btn-ghost btn-sm ls-icon" data-action="export-exam" data-exam="${e.examId}" aria-label="Xuất đề ${esc(e.title)}" title="Xuất đề ra PDF/Word"><i class="fa-solid fa-file-export" aria-hidden="true"></i></button>
          <button type="button" class="btn btn-soft btn-sm ls-go" data-action="open-exam-settings" data-exam="${e.examId}" aria-label="${last ? "Làm lại" : "Bắt đầu"} ${esc(e.title)}">${last ? "Làm lại" : "Bắt đầu"}</button>
        </div>
      </article>`;
    };
    const cards = exams.length ? `<div class="card ls-list">${exams.map(row).join("")}</div>` : `<p class="ls-none">Không có đề thi phù hợp bộ lọc.</p>`;

    view.innerHTML = `
    <section class="page">
      ${pageHead("Đề thi", "Cuộn dọc như đề giấy, tự đặt thời gian làm bài.", '<a class="btn btn-secondary btn-sm" href="#/builder">Tạo đề mới</a>')}
      ${resume}
      <div class="filters filters-plain" role="group" aria-label="Bộ lọc đề thi">
        <div class="chip-row">${kinds.map(([k, l]) => `<button type="button" data-action="filter-exam" data-filter="kind" data-value="${k}" aria-pressed="${examFilter.kind === k}" class="chip">${l}</button>`).join("")}</div>
        <div class="chip-row">${subjects.map(([k, l]) => `<button type="button" data-action="filter-exam" data-filter="subject" data-value="${k}" aria-pressed="${examFilter.subject === k}" class="chip">${l}</button>`).join("")}</div>
      </div>
      <div class="ls">${cards}</div>
    </section>`;
  }

  function openExamSettings(examId) {
    const exam = examById.get(examId);
    if (!exam) return;
    const presets = [...new Set([45, 50, 90, exam.defaultTimeMinutes])].sort((a, b) => a - b);
    const open = examInProgress();
    openModal(
      `<div class="p-6 sm:p-7">
        ${modalHeader("Cài đặt bài thi", esc(exam.title))}
        <div class="mt-5 flex gap-4 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">
          <span><i class="fa-regular fa-clipboard mr-1.5 text-slate-400" aria-hidden="true"></i><strong class="text-slate-900">${exam.questions.length}</strong> câu hỏi</span>
          <span><i class="fa-regular fa-clock mr-1.5 text-slate-400" aria-hidden="true"></i>Mặc định <strong class="text-slate-900">${exam.defaultTimeMinutes}</strong> phút</span>
        </div>
        <fieldset class="mt-5">
          <legend class="text-sm font-bold text-slate-900">Thời gian làm bài</legend>
          <div class="mt-2.5 flex flex-wrap gap-2">${presets
            .map((m) => `<button type="button" class="chip" data-action="pick-time" data-min="${m}" aria-pressed="${m === exam.defaultTimeMinutes}">${m} phút</button>`)
            .join("")}</div>
          <label for="custom-min" class="mt-4 block text-sm font-semibold text-slate-700">Hoặc nhập số phút tùy chỉnh (1 – 300)</label>
          <div class="relative mt-1.5"><input id="custom-min" type="number" inputmode="numeric" min="1" max="300" value="${exam.defaultTimeMinutes}" class="field pr-16" autofocus><span class="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">phút</span></div>
        </fieldset>
        <p class="mt-4 text-xs leading-relaxed text-slate-500"><i class="fa-solid fa-circle-info mr-1" aria-hidden="true"></i>Khi hết giờ, bài làm sẽ được nộp tự động. Có thể nộp sớm bất cứ lúc nào. Lỡ đóng tab thì mở lại để làm tiếp, nhưng đồng hồ vẫn chạy.</p>
        ${open ? `<p class="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" id="exam-replace">Bạn còn bài <strong>${esc(open.title)}</strong> chưa nộp. Bắt đầu đề này thì bài đó bị bỏ.</p>` : ""}
        <div class="mt-6 flex justify-end gap-2.5">
          <button type="button" class="btn btn-ghost" data-action="close-modal">Hủy</button>
          <button type="button" class="btn btn-primary" data-action="start-exam" data-exam="${examId}"><i class="fa-solid fa-play" aria-hidden="true"></i>Bắt đầu làm bài</button>
        </div>
      </div>`
    );
  }

  function syncTimeChips() {
    const value = Number($("#custom-min")?.value);
    $$("[data-action='pick-time']").forEach((chip) => chip.setAttribute("aria-pressed", String(Number(chip.dataset.min) === value)));
  }

  function startExam(examId) {
    const minutes = Math.round(Number($("#custom-min")?.value));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 300) {
      toast("Thời gian phải từ 1 đến 300 phút", "error");
      $("#custom-min")?.focus();
      return;
    }
    const now = Date.now();
    Track.end(examHolder, "abandon"); // bài thi trước đó (nếu còn dở) bị thay thế
    examHolder.track = null;
    session = { examId, startedAt: now, endsAt: now + minutes * 60000, durationSec: minutes * 60, answers: {}, flagged: {} };
    saveSession();
    closeModal();
    if (location.hash === "#/take") route();
    else location.hash = "#/take";
  }

  /* =====================================================================
   * Exam engine (continuous vertical scroll)
   * ===================================================================== */
  const EXAM_LEGEND = `<p class="fx-legend">${[["", "Chưa làm"], ["done-solid", "Đã làm"], ["cur", "Đang ở"], ["flag", "Đánh dấu"]].map(([c, t]) => `<span><i class="${c}" aria-hidden="true"></i>${t}</span>`).join("")}</p>`;

  function renderTake() {
    const open = currentExam();
    const exam = open && examById.get(open.examId);
    if (!exam) {
      location.hash = "#/exams"; // không xóa bản lưu: đề tự tạo của tài khoản chỉ có sau khi Firebase xác định người dùng
      return;
    }
    session = open;
    session.answers = plainObj(session.answers);
    session.flagged = plainObj(session.flagged);
    saveSession(); // từ đây tab này giữ bài
    const list = orderQuestions(exam.questions);
    ctx = { mode: "exam", answers: session.answers, checked: {}, flagged: session.flagged, list };
    trackExam(exam, list);
    const user = Auth.user;

    const dot = (q) => {
      const n = list.indexOf(q) + 1;
      return `<button type="button" class="nav-dot" data-action="goto-q" data-q="${q.id}" data-nav-q="${q.id}" aria-label="Đến câu ${n}">${n}</button>`;
    };
    const dots = () => list.map(dot).join("");
    // Đề có đoạn văn dùng chung: mở rộng khung để đủ chỗ cho 2 cột (đoạn văn | câu hỏi).
    const wide = list.some((q) => passageOf(q)) ? "max-w-7xl" : "max-w-6xl";
    const hasPassages = wide === "max-w-7xl";
    // Bảng bên phải: mỗi phần có trong đề một nhóm số câu (phần không có câu hỏi thì không hiện).
    const groupedDots = examSections(list)
      .map((sec) => `<div class="mt-3 first:mt-3"><p class="text-xs font-bold text-slate-500">${sec.title} · ${sec.questions.length} câu</p><div class="mt-1.5 grid grid-cols-5 gap-2">${sec.questions.map(dot).join("")}</div></div>`)
      .join("");

    view.innerHTML = `
    <div class="exam-header sticky top-0 z-40">
      <div class="mx-auto flex ${wide} items-center gap-3 px-4 py-3">
        <button type="button" data-action="exit-exam" class="flex h-10 w-10 flex-none items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Thoát khỏi bài thi"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
        <div class="min-w-0">
          <p class="ex-w truncate text-sm font-extrabold text-slate-900 sm:text-base">${esc(exam.title)}</p>
          <p class="whitespace-nowrap text-xs text-slate-500"><span class="ex-w">Đã làm </span><strong id="progress-text" class="text-slate-700">0/${list.length}</strong><span class="ex-w"> câu</span></p>
        </div>
        <div class="ml-auto flex items-center gap-2 sm:gap-3">
          <div id="timer-pill" class="timer-pill" role="timer" aria-label="Thời gian còn lại"><i class="fa-regular fa-clock" aria-hidden="true"></i><span id="timer" class="timer text-lg">--:--</span></div>
          <button type="button" class="btn btn-primary" data-action="submit-exam">Nộp bài</button>
        </div>
      </div>
      <div class="h-1 bg-slate-200"><div id="progress-bar" class="h-full bg-indigo-500 transition-all" style="width:0%"></div></div>
      <div class="palette-strip flex gap-2 overflow-x-auto px-4 py-2 lg:hidden" role="group" aria-label="Danh sách câu hỏi">${dots()}</div>
    </div>

    <div class="mx-auto grid ${wide} items-start gap-6 px-4 py-6 lg:grid-cols-[1fr_17rem]">
      <article class="paper" aria-label="Đề thi">
        <header class="text-center">
          <h1 class="text-xl font-extrabold text-slate-900 sm:text-2xl">${esc(exam.title)}</h1>
          <p class="mt-2 text-sm text-slate-600">Thời gian làm bài: <strong>${Math.round(session.durationSec / 60)} phút</strong> · Số câu: <strong>${list.length}</strong></p>
          <p class="mt-4 text-left text-sm text-slate-700">Họ và tên thí sinh: ${user ? `<strong>${esc(user.name)}</strong>` : '<span class="inline-block w-56 border-b border-dotted border-slate-400">&nbsp;</span>'}</p>
        </header>
        <div id="exam-questions">${cardsHtml(list)}</div>
        <div class="mt-8 flex flex-col items-center gap-3 border-t-2 border-slate-900 pt-6 text-center">
          <p class="text-sm font-semibold text-slate-500">— Hết —</p>
          <button type="button" class="btn btn-primary btn-lg" data-action="submit-exam"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i>Nộp bài</button>
        </div>
      </article>

      <aside class="hidden lg:sticky lg:top-28 lg:block" aria-label="Điều hướng câu hỏi">
        <div class="card flex max-h-[calc(100vh-8.5rem)] flex-col p-4">
          <h2 class="text-sm font-extrabold text-slate-900">Danh sách câu hỏi</h2>
          <div class="palette-scroll -mr-1 mt-1 min-h-0 flex-1 overflow-y-auto pr-1">${groupedDots}</div>
          <div class="mt-4">${EXAM_LEGEND}</div>
        </div>
      </aside>
    </div>
    ${hasPassages ? '<button type="button" id="passage-fab" class="passage-fab" data-action="open-passage" hidden><i class="fa-solid fa-book-open" aria-hidden="true"></i><span>Đoạn văn</span></button>' : ""}`;

    updateExamProgress();
    startTimer();
    trackCurrentQuestion();
    updatePassageFab();
  }

  /* ---------- Theo dõi câu đang đọc: tô sáng trong bảng câu hỏi và tự cuộn bảng cho khớp ---------- */
  let currentObserver = null;

  // Cuộn riêng khung `scroller` (không cuộn cả trang) để `el` nằm trong vùng nhìn thấy.
  function keepInView(scroller, el, axis) {
    if (!scroller || !el) return;
    const s = scroller.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const pad = 6;
    if (axis === "y") {
      if (r.top < s.top + pad) scroller.scrollTop -= s.top + pad - r.top;
      else if (r.bottom > s.bottom - pad) scroller.scrollTop += r.bottom - s.bottom + pad;
    } else if (r.left < s.left + pad) scroller.scrollLeft -= s.left + pad - r.left;
    else if (r.right > s.right - pad) scroller.scrollLeft += r.right - s.right + pad;
  }

  function trackCurrentQuestion() {
    if (currentObserver) currentObserver.disconnect();
    currentObserver = null;
    const cards = $$("#exam-questions .question-card[data-qid]");
    if (!cards.length || !("IntersectionObserver" in window)) return;
    const visible = new Set();
    currentObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => (en.isIntersecting ? visible.add(en.target.dataset.qid) : visible.delete(en.target.dataset.qid)));
        const first = cards.find((c) => visible.has(c.dataset.qid));
        if (!first) return;
        const qid = first.dataset.qid;
        $$("[data-nav-q]").forEach((el) => el.classList.toggle("is-current", el.dataset.navQ === qid));
        keepInView($(".palette-scroll"), $(`.palette-scroll [data-nav-q="${qid}"]`), "y");
        keepInView($(".palette-strip"), $(`.palette-strip [data-nav-q="${qid}"]`), "x");
      },
      { rootMargin: "-130px 0px -55% 0px", threshold: 0 }
    );
    cards.forEach((c) => currentObserver.observe(c));
  }

  /* ---------- Nút nổi “Đoạn văn” (màn hình hẹp): hiện khi đang làm câu của một đoạn văn đã cuộn khỏi tầm nhìn ---------- */
  const WIDE_QUERY = "(min-width: 1200px)";

  function updatePassageFab() {
    const fab = $("#passage-fab");
    if (!fab) return;
    let target = null;
    if (!window.matchMedia(WIDE_QUERY).matches) {
      const vh = window.innerHeight;
      for (const g of $$(".passage-group")) {
        const r = g.getBoundingClientRect();
        if (r.top < vh * 0.55 && r.bottom > 140) {
          const pr = g.querySelector(".passage-pane").getBoundingClientRect();
          if (!(pr.bottom > 150 && pr.top < vh - 80)) target = g;
          break;
        }
      }
    }
    fab.hidden = !target;
    if (target) {
      fab.dataset.group = target.dataset.gid;
      fab.querySelector("span").textContent = `Đoạn văn · ${target.dataset.range}`;
    }
  }

  function openPassageSheet(gid) {
    const g = $(`.passage-group[data-gid="${gid}"]`);
    if (!g) return;
    openModal(
      `<div class="p-5 sm:p-6">
        ${modalHeader(`Đoạn văn · ${g.dataset.range}`)}
        <p class="mt-3 text-sm italic leading-relaxed text-slate-600">${g.querySelector(".passage-instruction").innerHTML}</p>
        <div class="passage-body is-sheet mt-3">${g.querySelector(".passage-body").innerHTML}</div>
      </div>`,
      { size: "lg" }
    );
  }

  function updateExamProgress() {
    const answered = ctx.list.filter((q) => isAnswered(q, ctx.answers[q.id])).length;
    $("#progress-text").textContent = `${answered}/${ctx.list.length}`;
    $("#progress-bar").style.width = `${(answered / ctx.list.length) * 100}%`;
    $$("[data-nav-q]").forEach((el) => {
      const qid = el.dataset.navQ;
      const done = isAnswered(bankById.get(qid), ctx.answers[qid]);
      const flagged = !!ctx.flagged[qid];
      el.classList.toggle("answered", done);
      el.classList.toggle("is-flagged", flagged);
      el.setAttribute("aria-label", `Đến câu ${el.textContent}, ${done ? "đã làm" : "chưa làm"}${flagged ? ", đã đánh dấu" : ""}`);
    });
  }

  function flagExamQuestion(qid) {
    if (ctx.flagged[qid]) delete ctx.flagged[qid];
    else ctx.flagged[qid] = true;
    saveSession();
    $(`#card-${qid} .q-flag`)?.setAttribute("aria-pressed", String(!!ctx.flagged[qid]));
    updateExamProgress();
  }

  /** Cuộn tới một câu trong đề và đặt focus ở đó để phím Tab đi tiếp từ câu ấy. */
  function gotoCard(qid) {
    closeModal(); // bấm số câu trong hộp nộp bài hoặc trong khung xem nhanh đoạn văn thì đóng khung trước
    const card = $(`#card-${qid}`);
    if (!card) return;
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ behavior: window.LabPrefs?.reducedMotion?.() ? "auto" : "smooth", block: "start" });
  }

  /* Bài được mở ở tab khác, hoặc đã nộp/hủy ở đó: tab này dừng lại để không ghi đè và không nộp hai lần. */
  function checkExamTab(e) {
    if (!session || (e.key && e.key !== examKey(session))) return;
    const saved = readJson("localStorage", examKey(session));
    if (saved && saved.startedAt !== session.startedAt) session.saved = false; // tab khác bắt đầu đề khác: tab này vẫn làm tiếp bài của mình
    if (saved ? saved.startedAt !== session.startedAt || saved.tab === TAB_ID : !session.saved) return;
    const inRoom = ctx.mode === "exam";
    examHolder.track = null;
    releaseSession();
    if (!inRoom) return void (document.body.dataset.view === "exams" && route());
    stopTimer();
    closeModal();
    if (!saved) {
      toast("Bài thi này đã được nộp hoặc hủy ở tab khác.", "info");
      location.hash = "#/exams";
      return;
    }
    ctx = { mode: "none", answers: {}, checked: {}, list: [] };
    document.body.dataset.view = "missing"; // phòng thi ẩn menu; trang báo này thì cần menu
    view.innerHTML = `<section class="mx-auto max-w-xl px-4 pt-24 text-center">
      <h1 class="text-2xl font-extrabold text-slate-900" style="outline:none" tabindex="-1">Bài thi đang mở ở tab khác</h1>
      <p class="mt-2 text-slate-600">Các câu bạn đã làm có đủ ở tab đó. Nếu làm tiếp ở đây, tab kia sẽ dừng lại.</p>
      <button type="button" class="btn btn-primary mt-6" data-action="take-here">Làm tiếp ở tab này</button></section>`;
    $("h1", view).focus();
  }
  window.addEventListener("storage", checkExamTab);
  window.addEventListener("pageshow", (e) => e.persisted && checkExamTab({})); // bấm Quay lại: trang ngủ đông không nhận được sự kiện storage

  /** Đăng nhập khi đang có bài của khách: bài chuyển sang tài khoản. Đăng xuất hoặc đổi tài khoản: bài ở lại với tài khoản cũ, trừ khi đang ngồi trong phòng thi. */
  function syncExamOwner() {
    if (!session || !session.owner || session.owner === myUid()) return;
    if (session.owner !== "guest") return void (ctx.mode !== "exam" && releaseSession());
    const moved = session;
    clearSession();
    session = Object.assign(moved, { owner: myUid() });
    saveSession();
  }

  function startTimer() {
    stopTimer();
    let warned5 = false;
    let warned1 = false;
    const tick = () => {
      if (!session) return stopTimer();
      const remaining = Math.max(0, Math.round((session.endsAt - Date.now()) / 1000));
      const timer = $("#timer");
      const pill = $("#timer-pill");
      if (!timer || !pill) return stopTimer();
      timer.textContent = fmtClock(remaining);
      pill.classList.toggle("warn", remaining <= 300 && remaining > 60);
      pill.classList.toggle("danger", remaining <= 60);
      if (remaining <= 300 && remaining > 60 && !warned5 && session.durationSec > 600) {
        warned5 = true;
        toast("Còn 5 phút", "info");
      }
      if (remaining <= 60 && !warned1 && session.durationSec > 120) {
        warned1 = true;
        toast("Còn 1 phút!", "error");
      }
      if (remaining === 0) finishExam(true);
    };
    tick();
    timerId = setInterval(tick, 1000);
  }

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
    if (currentObserver) currentObserver.disconnect();
    currentObserver = null;
  }

  function requestSubmit() {
    const left = ctx.list.filter((q) => !isAnswered(q, ctx.answers[q.id]));
    const marked = ctx.list.filter((q) => ctx.flagged[q.id]);
    const group = (title, qs) =>
      qs.length
        ? `<section class="mt-4"><h3 class="text-sm font-bold text-slate-900">${title}: ${qs.length}</h3>
          <div class="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto p-1">${qs
            .map((q) => {
              const n = ctx.list.indexOf(q) + 1;
              return `<button type="button" class="nav-dot ${left.includes(q) ? "" : "answered"}" data-action="goto-q" data-q="${q.id}" aria-label="Đến câu ${n}">${n}</button>`;
            })
            .join("")}</div></section>`
        : "";
    openModal(
      `<div class="p-6 sm:p-7">
        ${modalHeader("Nộp bài?")}
        <p class="mt-3 text-slate-600">${left.length ? "" : "Bạn đã trả lời tất cả các câu. "}Sau khi nộp, bạn không sửa được bài làm.${left.length || marked.length ? " Bấm số câu để quay lại câu đó." : ""}</p>
        ${group("Câu chưa trả lời", left)}${group("Câu đã đánh dấu", marked)}
        <div class="mt-6 flex justify-end gap-2.5"><button type="button" class="btn btn-ghost" data-action="close-modal" autofocus>Làm tiếp</button><button type="button" class="btn btn-primary" data-action="confirm-submit"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i>Nộp bài</button></div>
      </div>`
    );
  }

  function finishExam(auto = false) {
    if (!session) return;
    stopTimer();
    const exam = examById.get(session.examId);
    const spent = Math.min(session.durationSec, Math.round((Date.now() - session.startedAt) / 1000));
    const attempt = buildAttempt({
      type: "exam",
      title: exam.title,
      examId: exam.examId,
      list: ctx.list,
      answers: ctx.answers,
      durationSec: session.durationSec,
      spentSec: auto ? session.durationSec : spent,
    });
    attempt.reward = window.LabGame?.award(attempt) ?? null;
    Store.add(attempt);
    Track.record(examHolder, ctx.list.filter((q) => isAnswered(q, ctx.answers[q.id])));
    Track.end(examHolder, "complete", { score: attempt.score });
    examHolder.track = null;
    clearSession();
    closeModal();
    if (auto) toast("Hết giờ! Bài làm đã được nộp tự động.", "info");
    location.hash = `#/result/${attempt.id}`;
  }

  function confirmExit() {
    const inRoom = ctx.mode === "exam";
    openModal(
      `<div class="p-6 sm:p-7">
        ${modalHeader(inRoom ? "Rời phòng thi?" : "Bỏ bài thi này?")}
        <p class="mt-3 text-slate-600">${inRoom ? "Bài làm được giữ trên máy này và đồng hồ vẫn chạy. Bạn làm tiếp từ trang Đề thi." : "Các câu đã trả lời sẽ mất và không có kết quả trong lịch sử."}</p>
        <div class="mt-6 flex flex-wrap justify-end gap-2.5">${inRoom
          ? '<button type="button" class="btn btn-ghost mr-auto text-rose-700" data-action="discard-exam">Hủy bài làm</button><button type="button" class="btn btn-ghost" data-action="close-modal" autofocus>Ở lại</button><button type="button" class="btn btn-primary" data-action="leave-exam">Rời đi</button>'
          : '<button type="button" class="btn btn-ghost" data-action="close-modal" autofocus>Giữ lại</button><button type="button" class="btn btn-danger" data-action="discard-exam">Bỏ bài</button>'}</div>
      </div>`
    );
  }

  /* =====================================================================
   * Result + review
   * ===================================================================== */
  function topicBreakdown(list, answers) {
    const map = new Map();
    list.forEach((q) => {
      const key = `${q.aiQuiz || ""}|${q.subject}|${q.grade}|${q.topic}`;
      const row = map.get(key) || { subject: q.subject, grade: q.grade, topic: q.topic, aiQuiz: q.aiQuiz, sum: 0, qs: [] };
      row.sum += gradeQuestion(q, answers[q.id]).fraction;
      row.qs.push(q);
      map.set(key, row);
    });
    return [...map.values()].map((r) => ({ ...r, accuracy: (r.sum / r.qs.length) * 100 })).sort((a, b) => a.accuracy - b.accuracy);
  }

  const gradeState = (g) => (!g.answered ? "blank" : g.fraction === 1 ? "ok" : g.fraction > 0 ? "partial" : "bad");
  const TILE = { ok: ["fa-check", "Đúng"], partial: ["fa-circle-half-stroke", "Đúng một phần"], bad: ["fa-xmark", "Sai"], blank: ["fa-minus", "Bỏ trống"] };

  /** Lần làm ngay trước đó của cùng đề hoặc cùng chuyên đề, để so điểm. */
  function previousAttempt(attempt) {
    const same = attempt.examId
      ? (a) => a.examId === attempt.examId
      : (a) => a.practice && attempt.practice && !attempt.practice.mistakes && !attempt.practice.spacedReview && !a.practice.aiQuiz === !attempt.practice.aiQuiz && ["subject", "grade", "topic"].every((k) => a.practice[k] === attempt.practice[k]);
    return Store.list().filter((a) => a.createdAt < attempt.createdAt && same(a)).sort((a, b) => b.createdAt - a.createdAt)[0] || null;
  }

  /** Bài ngắn (practice.n): lượt sau còn bao nhiêu câu chưa làm trong cùng chuyên đề. */
  function shortSetLeft(p) {
    if (!p?.n) return 0;
    const state = lastStates();
    const left = (topicIndex[p.subject]?.[p.grade]?.[p.topic] || []).filter((q) => p.types.includes(q.type) && p.levels.includes(q.difficulty) && !state.has(q.id)).length;
    return Math.min(p.n, left);
  }

  function renderResult(id) {
    const attempt = Store.get(id);
    if (!attempt) return renderNotFound("Kết quả được lưu theo từng máy và từng tài khoản. Có thể bạn vừa đổi tài khoản, đổi máy hoặc đã xóa lịch sử.", { title: "Không tìm thấy kết quả này", back: ["#/history", "Mở lịch sử làm bài"] });

    const list = orderQuestions(attempt.questionIds);
    ctx = { mode: "review", answers: attempt.answers, checked: {}, list, filter: "all", times: attempt.times || {} };
    const breakdown = topicBreakdown(list, attempt.answers);
    const state = new Map(list.map((q) => [q.id, gradeState(gradeQuestion(q, attempt.answers[q.id]))]));
    const count = (k) => [...state.values()].filter((v) => v === k).length;
    const missed = list.length - count("ok");
    const prev = previousAttempt(attempt);
    const weakest = breakdown.length > 1 && breakdown[0].accuracy < 60 ? breakdown[0] : null;

    const tile = (q) => {
      const n = list.indexOf(q) + 1;
      const [icon, label] = TILE[state.get(q.id)];
      return `<li style="--i:${n - 1}"><button type="button" class="rs-tile" data-s="${state.get(q.id)}" data-action="goto-review" data-q="${q.id}" aria-label="Câu ${n}, ${label.toLowerCase()}. Xem lại"><b>${n}</b><i class="fa-solid ${icon}" aria-hidden="true"></i></button></li>`;
    };
    const topicRows = breakdown
      .map((r) => `<li class="rs-row">
          <div class="rs-topic"><h3>${esc(r.topic)}</h3><p>${r.aiQuiz ? "Quiz AI" : subjOf(r.subject).label}${r.grade ? ` ${r.grade}` : ""}, đúng ${r.qs.filter((q) => state.get(q.id) === "ok").length}/${r.qs.length} câu</p></div>
          <ul class="rs-tiles" aria-label="Các câu thuộc ${esc(r.topic)}">${r.qs.map(tile).join("")}</ul>
          ${r.accuracy < 100 ? `<a href="${topicHref(r)}" class="btn btn-ghost btn-sm">Luyện tiếp<span class="sr-only"> chuyên đề ${esc(r.topic)}</span></a>` : ""}
        </li>`)
      .join("");

    const nextN = shortSetLeft(attempt.practice);
    const again = attempt.type === "exam" && attempt.examId
      ? (cls) => `<button type="button" class="btn ${cls}" data-action="open-exam-settings" data-exam="${attempt.examId}">Làm lại cả đề</button>`
      : attempt.practice
        ? (cls) => `<a class="btn ${cls}" href="${practiceLink(attempt.practice)}">${attempt.practice.mistakes ? "Về sổ tay lỗi sai" : nextN ? `Làm ${nextN} câu tiếp` : "Làm lại cả bài"}</a>`
        : () => "";
    // Đúng hết và chuyên đề không còn câu mới: việc nên làm là sang chuyên đề khác, không phải làm lại.
    const topicDone = !missed && !nextN && attempt.practice?.topic && SUBJECTS[attempt.practice.subject] && !attempt.practice.aiQuiz;
    const extra = [count("partial") && `đúng một phần ${count("partial")} câu`, count("blank") && `bỏ trống ${count("blank")} câu`].filter(Boolean).join(", ");
    const legend = Object.entries(TILE).filter(([k]) => count(k)).map(([k, [icon, label]]) => `<span><i class="rs-key fa-solid ${icon}" data-s="${k}" aria-hidden="true"></i>${label}</span>`).join("");

    view.innerHTML = `
    <section class="mx-auto max-w-4xl px-4 pt-8">
      ${pageHead(esc(attempt.title), `${attempt.type === "exam" ? "Kết quả bài thi" : "Kết quả luyện tập"} · ${fmtDate(attempt.createdAt)}${attempt.spentSec ? ` · Thời gian làm: ${fmtDuration(attempt.spentSec)}` : ""}`)}
      <div class="card rs-hero" data-score="${attempt.score}" data-correct="${attempt.correct}/${attempt.total}" data-acc="${fmtPercent(attempt.accuracy)}" data-skipped="${count("blank")}" data-fresh="${Date.now() - attempt.createdAt < 60000}">
        <p class="rs-score"><strong>${fmtScore(attempt.score)}</strong><span>/10<span class="sr-only"> điểm</span></span></p>
        <div class="rs-say">
          <p class="rs-lead">Đúng ${attempt.correct} trong ${attempt.total} câu${extra ? `, ${extra}` : ""}.</p>
          <p>${missed ? (weakest ? `Chuyên đề cần ôn trước: <strong>${esc(weakest.topic)}</strong>.` : "Xem lại lời giải các câu chưa đúng rồi làm lại chính những câu đó.") : "Bạn làm đúng hết. Thử một chuyên đề khác hoặc một đề có bấm giờ."}${prev ? ` Lần trước bạn được ${fmtScore(prev.score)} điểm.` : ""}</p>
          <div class="rs-actions">
            ${missed ? `<button type="button" class="btn btn-primary" data-action="retry-missed">Làm lại ${missed} câu chưa đúng</button>${again("btn-secondary")}` : topicDone ? `<a class="btn btn-primary" href="#/bank/${attempt.practice.subject}">Chọn chuyên đề khác</a>${again("btn-secondary")}` : again("btn-primary")}
            <button type="button" class="btn btn-ghost" data-fx="share">Chia sẻ ảnh kết quả</button>
          </div>
        </div>
      </div>
      ${window.LabGame?.rewardHtml(attempt.reward, true) || ""}

      <div class="rs-map">
        <div class="rs-map-head"><h2>Từng câu theo chuyên đề</h2><p class="rs-legend">${legend}</p></div>
        <ul>${topicRows}</ul>
      </div>

      <div class="rs-review-head">
        <div><h2>Lời giải</h2>${missed ? '<p>Câu chưa đúng được lưu trong <a href="#/mistakes">sổ tay lỗi sai</a>.</p>' : ""}</div>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Lọc câu hỏi">
          ${[["wrong", "Chưa đúng", missed], ["right", "Đúng", count("ok")], ["all", "Tất cả", list.length]].filter(([, , n]) => n).map(([k, l, n]) => `<button type="button" data-action="filter-review" data-filter="${k}" class="chip">${l} (${n})</button>`).join("")}
        </div>
      </div>
      <div id="review-list" class="mt-5 grid gap-4"></div>
    </section>`;

    paintReview(missed ? "wrong" : "all");
  }

  /** Bấm ô số câu ở trang kết quả: câu đang bị bộ lọc ẩn thì hiện tất cả rồi mới cuộn tới. */
  function gotoReview(qid) {
    if (!$(`#card-${qid}`)) paintReview("all");
    gotoCard(qid);
  }

  /** Luyện lại đúng những câu chưa được trọn điểm của bài vừa xem. */
  function retryMissed() {
    const list = ctx.list.filter((q) => gradeQuestion(q, ctx.answers[q.id]).fraction < 1);
    if (ctx.mode !== "review" || !list.length) return;
    const { subject, grade } = list[0];
    startPracticeSession({ list, meta: { subject, grade, topic: "Câu chưa đúng", types: [], levels: [], mistakes: true }, heading: "Làm lại câu chưa đúng" });
  }

  function paintReview(filter) {
    ctx.filter = filter;
    const items = ctx.list.filter((q) => {
      const f = gradeQuestion(q, ctx.answers[q.id]).fraction;
      return filter === "all" ? true : filter === "right" ? f === 1 : f < 1;
    });
    $("#review-list").innerHTML = items.length
      ? blocksHtml(items, "review")
      : `<p class="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">Không có câu nào trong mục này.</p>`;
    $$("[data-action='filter-review']").forEach((btn) => {
      const active = btn.dataset.filter === filter;
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  /* =====================================================================
   * History dashboard
   * ===================================================================== */
  function renderHistory() {
    const list = Store.list();
    const user = Auth.user;
    const banner = user
      ? ""
      : `<div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600"><span><i class="fa-regular fa-circle-user mr-1.5 text-slate-400" aria-hidden="true"></i>Bạn đang dùng với tư cách khách. Đăng nhập để lưu lịch sử theo tài khoản.</span><button type="button" class="btn btn-primary btn-sm" data-action="open-auth" data-mode="login">Đăng nhập</button></div>`;

    if (!list.length) {
      view.innerHTML = `<section class="page">
        ${pageHead("Lịch sử làm bài")}
        <div class="card mb-6 flex flex-col items-center px-6 py-12 text-center">
          <h2 class="mt-4 text-xl font-bold text-slate-900">Chưa có lượt làm bài nào</h2>
          <p class="mt-1.5 max-w-sm text-slate-500">Làm xong bài nào, điểm và lời giải của bài đó nằm lại ở đây để bạn xem lại.</p>
          <div class="mt-6 flex flex-wrap justify-center gap-2"><a href="#/" class="btn btn-primary">${hasStudyTrace() ? "Về bài đang làm" : "Làm thử một câu"}</a><a href="#/exams" class="btn btn-secondary">Làm đề thi thử</a></div>
        </div>${banner}</section>`;
      return;
    }

    const avg = (key) => list.reduce((s, a) => s + a[key], 0) / list.length;
    const best = Math.max(...list.map((a) => a.score));
    const recent = list.slice(0, 10).reverse();

    const rows = list
      .map((a) => {
        const isExam = a.type === "exam";
        const again = isExam && a.examId && examById.get(a.examId)
          ? `<button type="button" class="btn btn-ghost btn-sm" data-action="open-exam-settings" data-exam="${a.examId}">Làm lại</button>`
          : a.practice ? `<a class="btn btn-ghost btn-sm" href="${practiceLink(a.practice)}">Làm lại</a>` : "";
        return `<li class="hs-row">
          <p class="hs-score">${fmtScore(a.score)}<small>/10</small></p>
          <div class="hs-main"><p class="hs-title">${esc(a.title)}</p><p class="hs-meta">${isExam ? "Đề thi" : "Luyện tập"}, đúng ${a.correct}/${a.total} câu, ${fmtDate(a.createdAt)}</p></div>
          <div class="hs-act"><a href="#/result/${a.id}" class="btn btn-secondary btn-sm" aria-label="Xem lại ${esc(a.title)}">Xem lại</a>${again}</div>
        </li>`;
      })
      .join("");

    view.innerHTML = `
    <section class="page">
      ${pageHead("Lịch sử làm bài", "Mở lại bài đã làm để xem lời giải hoặc làm lại.", `<button type="button" class="btn btn-ghost btn-sm text-rose-700 hover:bg-rose-50" data-action="clear-history"><i class="fa-regular fa-trash-can" aria-hidden="true"></i>Xóa lịch sử</button>`)}
      ${banner}
      <ul class="st-facts"><li><b>${list.length}</b><span>lượt làm bài</span></li><li><b>${fmtScore(avg("score"))}</b><span>điểm trung bình</span></li><li><b>${fmtScore(best)}</b><span>điểm cao nhất</span></li></ul>
      ${recent.length > 1 ? `<h2 class="hs-h">Điểm ${recent.length} lượt gần nhất</h2>
      <div class="hs-chart" role="img" aria-label="Điểm từ cũ đến mới: ${recent.map((a) => fmtScore(a.score)).join("; ")}">${recent.map((a) => `<span><b>${fmtScore(a.score)}</b><i style="height:${Math.max(2, a.score * 8)}%"></i></span>`).join("")}</div>` : ""}
      <h2 class="hs-h">Các lượt làm</h2>
      <ul class="hs-list">${rows}</ul>
    </section>`;
  }

  /** title, back = [href, nhãn] và retry (nút tải lại đúng trang này) đều tùy chọn. */
  function renderNotFound(message = "Đường dẫn này không dẫn tới trang nào của LabLuyen.", { title = "Không tìm thấy trang", back = ["#/", "Về trang Hôm nay"], retry = false } = {}) {
    if (document.body.dataset.view === "practice") document.body.dataset.view = "missing"; // màn luyện tập ẩn menu trên điện thoại; trang báo lỗi thì cần menu
    view.innerHTML = `<section class="mx-auto max-w-xl px-4 pt-24 text-center">
      <svg class="lost-art" viewBox="0 0 200 90" aria-hidden="true"><path class="ax" d="M10 78H190M24 6V86"/><path class="ln" d="M24 62C48 8 66 14 84 40S116 74 134 48"/><path class="gap" d="M134 48C146 30 158 22 176 18"/><circle cx="134" cy="48" r="5"/></svg>
      <h1 class="mt-5 text-2xl font-extrabold text-slate-900">${esc(title)}</h1><p class="mt-2 text-slate-600">${esc(message)}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-2">${retry ? '<button type="button" class="btn btn-primary" data-action="retry-route">Thử lại</button>' : ""}<a href="${esc(back[0])}" class="btn ${retry ? "btn-secondary" : "btn-primary"}">${esc(back[1])}</a></div></section>`;
  }

  /* =====================================================================
   * AI tutor chat
   * ===================================================================== */
  let chat = null;

  // Công thức ($...$, $$...$$, \(...\), \[...\]) được cất đi trước khi định dạng markdown rồi trả lại nguyên văn,
  // để các ký tự như * hoặc _ trong công thức không bị biến thành chữ đậm/nghiêng. math.js sẽ render sau.
  const MATH_SPAN = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$\\\n])+\$/g;

  function mdLite(text) {
    const stash = [];
    const safe = String(text).replace(MATH_SPAN, (m) => `\u0000${stash.push(m) - 1}\u0000`);
    const lines = esc(safe)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .split("\n");
    let out = "";
    let inList = false;
    for (const line of lines) {
      const m = line.match(/^\s*[-*]\s+(.*)/);
      if (m) {
        if (!inList) out += "<ul>";
        inList = true;
        out += `<li>${m[1]}</li>`;
      } else {
        if (inList) out += "</ul>";
        inList = false;
        if (line.trim()) out += `<p class="mb-1.5 last:mb-0">${line}</p>`;
      }
    }
    out = inList ? out + "</ul>" : out;
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => esc(stash[Number(i)]));
  }

  // Đoạn văn dạng chữ thuần (chỗ trống thành “(số câu) ______”) để gửi kèm cho Gia sư AI.
  function passagePlainText(p) {
    const qs = ctx.list.filter((x) => x.passageId === p.passageId);
    const byBlank = new Map(qs.map((q, i) => [q.blank ?? i + 1, q]));
    return String(p.passageContent ?? "")
      .replace(/\{\{(\d+)\}\}/g, (_, k) => `(${byBlank.has(Number(k)) ? blankNumber(byBlank.get(Number(k))) : k}) ______`)
      .replace(/<\/?(u|b|i|em|strong|sup|sub)>/g, "");
  }

  function openAiChat(qid) {
    const q = bankById.get(qid);
    if (!q) return;
    const a = ctx.answers[qid] ?? (window.LabP7 && window.LabP7.aiHint ? window.LabP7.aiHint.take(qid) : undefined); // P8: từ Sổ tay không có phiên làm bài
    chat = {
      history: [],
      busy: false,
      meta: { questionId: q.id, questionType: q.type, subject: q.subject, topicId: Track.topicIdOf(q) },
      messages: [{ role: "model", text: "Chào bạn! Mình là gia sư AI. Bạn muốn mình giải thích điều gì về câu hỏi này?" }],
      context: {
        subjectLabel: subjOf(q.subject).label,
        subjectKey: q.subject,
        grade: q.grade,
        topic: q.topic,
        questionText: displayText(q),
        passageText: passageOf(q) ? passagePlainText(passageOf(q)) : "",
        optionsText: q.type === "multiple_choice" ? Object.entries(q.options).map(([k, v]) => `${k}. ${v}`).join("\n") : q.type === "true_false" ? q.statements.map((s, i) => `${"abcdefgh"[i]}) ${s.text}`).join("\n") : q.type === "drag_drop" ? `Các ô: ${q.slots.map((s, i) => `${i + 1}) ${s.prompt}`).join("; ")}\nĐáp án cho trước: ${ddItems(q).map((it) => it.text).join("; ")}` : "",
        correctAnswerText: correctText(q),
        userAnswerText: answerText(q, a),
        explanation: q.explanation,
      },
    };
    const suggestions =
      q.subject === "English"
        ? ["Dịch nghĩa câu này", "Giải thích ngữ pháp / từ vựng", "Vì sao các đáp án khác sai?", "Cho mình ví dụ tương tự"]
        : ["Vì sao đáp án này đúng?", "Giải thích chi tiết từng bước", "Vì sao các đáp án khác sai?", "Cho mình ví dụ tương tự"];
    openModal(
      `<div class="flex h-[85vh] max-h-[40rem] flex-col sm:h-[36rem]">
        <div class="border-b border-slate-100 p-5 pb-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3"><span class="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></span>
              <div><h2 id="modal-title" class="font-extrabold text-slate-900">Gia sư AI</h2><p class="text-xs text-slate-500">${subjOf(q.subject).label}${q.grade ? ` · Lớp ${q.grade}` : ""} · ${esc(q.topic)}</p></div></div>
            <button type="button" data-action="close-modal" class="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label="Đóng"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
          </div>
          <p class="mt-3 line-clamp-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">${rich(displayText(q))}</p>
        </div>
        <div id="chat-log" class="chat-scroll flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite"></div>
        <div class="border-t border-slate-100 p-4">
          <div id="chat-suggestions" class="mb-3 flex gap-2 overflow-x-auto pb-1">${suggestions.map((s) => `<button type="button" data-action="chat-suggest" data-text="${esc(s)}" class="flex-none rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700">${esc(s)}</button>`).join("")}</div>
          <form id="chat-form" class="flex items-end gap-2">
            <label for="chat-input" class="sr-only">Câu hỏi cho gia sư AI</label>
            <textarea id="chat-input" rows="1" class="field max-h-32 resize-none" placeholder="Nhập câu hỏi của bạn..." autofocus></textarea>
            <button type="submit" id="chat-send" class="btn btn-primary h-[2.9rem] w-12 flex-none !px-0" aria-label="Gửi"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></button>
          </form>
        </div>
      </div>`,
      { size: "lg" }
    );
    paintChat();
  }

  // Nút đánh giá hữu ích 👍/👎 (chỉ hiện khi server đã ghi lượt hỏi và trả interactionId).
  function ratingHtml(m, i) {
    const btn = (rating, icon, label) =>
      `<button type="button" data-action="ai-rate" data-i="${i}" data-rating="${rating}" aria-pressed="${m.rating === rating}" aria-label="${label}" title="${label}" class="flex h-7 w-7 items-center justify-center rounded-md transition ${m.rating === rating ? "bg-indigo-100 text-indigo-700" : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"}"><i class="fa-${m.rating === rating ? "solid" : "regular"} ${icon}" aria-hidden="true"></i></button>`;
    return `<div class="-mt-1.5 flex items-center gap-1 pl-1 text-xs text-slate-500"><span class="mr-1">${m.rating ? "Cảm ơn phản hồi của bạn" : "Câu trả lời có hữu ích không?"}</span>${btn(1, "fa-thumbs-up", "Hữu ích")}${btn(-1, "fa-thumbs-down", "Chưa hữu ích")}</div>`;
  }

  function rateAiAnswer(index, rating) {
    const m = chat && chat.messages[index];
    if (!m || !m.interactionId || (rating !== 1 && rating !== -1)) return;
    m.rating = rating;
    paintChat();
    try {
      if (window.Analytics) Promise.resolve(window.Analytics.sendAiFeedback(m.interactionId, rating)).catch(() => {});
    } catch (_) {
      /* đánh giá là phụ, không được làm gián đoạn việc học */
    }
  }

  function paintChat() {
    const log = $("#chat-log");
    if (!log || !chat) return;
    log.innerHTML =
      chat.messages
        .map((m, i) =>
          m.role === "user"
            ? `<div class="flex"><div class="bubble user">${esc(m.text).replace(/\n/g, "<br>")}</div></div>`
            : m.error
              ? `<div class="flex"><div class="bubble error"><i class="fa-solid fa-circle-exclamation mr-1.5" aria-hidden="true"></i>${esc(m.text)}</div></div>`
              : `<div class="flex"><div class="bubble model">${mdLite(m.text)}</div></div>${m.interactionId ? ratingHtml(m, i) : ""}`
        )
        .join("") +
      (chat.busy ? `<div class="flex"><div class="bubble model typing" aria-label="AI đang trả lời"><span></span><span></span><span></span></div></div>` : "");
    log.scrollTop = log.scrollHeight;
    const send = $("#chat-send");
    if (send) send.disabled = chat.busy;
  }

  async function sendChat(text) {
    text = String(text || "").trim();
    if (!text || !chat || chat.busy) return;
    chat.messages.push({ role: "user", text });
    chat.history.push({ role: "user", text });
    chat.busy = true;
    const input = $("#chat-input");
    if (input) input.value = "";
    paintChat();
    try {
      const meta = {
        ...chat.meta,
        sessionId: (ctx.track && ctx.track.id) || (examHolder.track && examHolder.track.id) || null,
      };
      const { text: reply, interactionId } = await AITutor.ask(chat.context, chat.history, meta);
      chat.history.push({ role: "model", text: reply });
      chat.messages.push({ role: "model", text: reply, interactionId });
    } catch (error) {
      chat.history.pop();
      chat.messages.push({ role: "model", text: AITutor.errorMessage(error), error: true });
    } finally {
      chat.busy = false;
      paintChat();
    }
  }

  /* =====================================================================
   * Router
   * ===================================================================== */
  // P7·M2.2: đề tự tạo (labluyen_custom_exams_<uid>, do builder.js ghi) được đăng ký vào examById để luồng làm đề / xuất đề /
  // làm lại đề hiện có dùng lại nguyên vẹn. Chỉ nhận ID câu có trong ngân hàng; dữ liệu lạ bị bỏ qua.
  function registerCustomExams() {
    try {
      const uid = Auth.user ? Auth.user.uid : "guest";
      const raw = JSON.parse(localStorage.getItem(`labluyen_custom_exams_${uid}`) || "null");
      (raw && Array.isArray(raw.items) ? raw.items : []).forEach((e) => {
        if (!e || typeof e.examId !== "string" || !/^custom_[\w-]{1,60}$/.test(e.examId) || !Array.isArray(e.questions)) return;
        const questions = e.questions.filter((id) => typeof id === "string" && bankById.has(id)).slice(0, 200);
        if (!questions.length) return;
        examById.set(e.examId, {
          examId: e.examId, title: String(e.title || "Đề của tôi").slice(0, 120), defaultTimeMinutes: Math.min(300, Math.max(1, Number(e.minutes) || 45)),
          kind: "mock", examCategory: "subject", subject: SUBJECTS[e.subject] ? e.subject : "Math", questions, custom: true,
        });
      });
    } catch { /* dữ liệu hỏng: bỏ qua */ }
  }

  /* =====================================================================
   * P7: nạp lười mô-đun (mỗi route một tệp). Thêm route mới = thêm tên vào LAZY + navKey + titles.
   * ===================================================================== */
  const LAZY = { mistakes: ["p7.js", "mistakes.js"], flashcards: ["p7.js", "cards.js"], plan: ["p7.js", "plan.js"], builder: ["p7.js", "builder.js"], "exam-share": ["p7.js", "builder.js"],
    // P8·B: các tệp từng nạp đồng bộ, nay nạp theo route
    "ai-quiz": ["features.js"], review: ["features.js"], stats: ["features.js"], live: ["live.js"], about: ["about.js"], privacy: ["p7.js", "privacy.js"], profile: ["game-ui.js"],
    "check-ai": ["p7.js", "check.css", "check-core.js", "check-data.js", "check.js"] };
  const DIAGNOSE = ["diagnose.css", "diagnose-core.js", "diagnose-errors.js", "diagnose-data.js", "diagnose-scenes.js", "diagnose.js"];
  const TUTORED = new Set(["Math", "Physics"]); // các môn có mô hình lỗi: chỉ hai môn này mới tải gia sư
  const lazyCache = {};
  const loadAsset = (src) =>
    lazyCache[src] ||
    (lazyCache[src] = new Promise((resolve, reject) => {
      const css = src.endsWith(".css");
      const el = document.createElement(css ? "link" : "script");
      if (css) { el.rel = "stylesheet"; el.href = src; } else el.src = src;
      el.onload = () => resolve();
      el.onerror = () => { delete lazyCache[src]; el.remove(); reject(new Error(src)); };
      document.head.appendChild(el);
      if (css) setTimeout(resolve, 3000); // không chờ CSS quá 3 giây
    }));
  // route() chạy ngay trong app.js, trước game.js, theme.js… Tệp nạp lười lấy từ bộ nhớ đệm có thể chạy trước cả chúng, thấy thiếu
  // LabGame thì tự thoát và trang báo "không tìm thấy". Đợi trình duyệt đọc xong index.html; không phải đợi KaTeX vì đó là script defer.
  const parsed = document.readyState === "loading" ? new Promise((ok) => document.addEventListener("readystatechange", ok, { once: true })) : null;
  const loadModules = async (list) => {
    await parsed;
    if (list.includes("p7.js")) await loadAsset("p7.css");
    for (const f of list) await loadAsset(f); // tuần tự: p7.js phải chạy trước các mô-đun dùng nó
  };
  // Gọi LabFeatures[name]() (nạp mô-đun nếu chưa có); lỗi nạp không làm hỏng trang.
  const callHook = (name, mods, onFail = () => {}) => {
    const run = () => { const f = window.LabFeatures && window.LabFeatures[name]; if (typeof f === "function") f(); };
    loadModules(mods).then(run).catch(onFail); // đã nạp rồi thì loadModules trả về ngay
  };
  const hasStudyTrace = () => {
    try {
      return !!(Store.list().length || practiceInProgress() || examInProgress() || readJson("localStorage", `labluyen_game_${myUid()}`)?.xp > 0);
    } catch {
      return false;
    }
  };
  function lazyRoute(name, rest, params) {
    const f = window.LabFeatures && window.LabFeatures[name];
    if (f) return f(rest, params);
    view.innerHTML = '<section class="mx-auto max-w-3xl px-4 pt-16" aria-busy="true"><p class="text-center text-slate-500" role="status">Đang tải…</p></section>';
    loadModules(LAZY[name])
      .then(() => {
        const now = (location.hash || "#/").replace(/^#\/?/, "").split(/[/?]/)[0];
        if (now !== name) return; // người dùng đã chuyển trang trong lúc chờ
        if (window.LabFeatures && window.LabFeatures[name]) window.LabFeatures[name](rest, params);
        else renderNotFound();
      })
      .catch(() => renderNotFound("Có thể mạng đang chập chờn. Bài bạn đã làm vẫn còn trên máy này.", { title: "Chưa tải được trang này", retry: true }));
  }

  function route() {
    // Rời trang luyện tập mà chưa kết thúc → ghi nhận bỏ dở (bài thi có thể được mở lại nên không đóng ở đây).
    if (ctx.mode === "practice") {
      savePractice(); // lưu cả thời gian làm bài tính tới lúc rời trang
      Track.end(ctx, "abandon");
    }
    stopTimer();
    closeModal();
    const [pathPart, queryPart = ""] = (location.hash || "#/").replace(/^#\/?/, "").split("?");
    const parts = pathPart.split("/").map((p) => decodeURIComponent(p));
    const params = new URLSearchParams(queryPart);
    const [name, ...rest] = parts;
    ddSel = null;
    const navKey = {
      "": "today", plan: "today", bank: "learn", practice: "learn", review: "learn", mistakes: "learn", flashcards: "learn", "ai-quiz": "learn", "check-ai": "learn",
      exams: "exam", take: "exam", "exam-share": "exam", stats: "progress", history: "progress", result: "progress", profile: "progress", live: "class", builder: "class",
    }[name] || "";

    document.body.dataset.view = name || "home";
    $$("[data-nav]").forEach((a) => a.classList.toggle("is-active", a.dataset.nav === navKey));
    $("#mobile-menu").classList.add("hidden");
    $("#menu-toggle").setAttribute("aria-expanded", "false");

    const titles = { "": "Hôm nay – LabLuyen", bank: "Ngân hàng câu hỏi – LabLuyen", practice: "Luyện tập – LabLuyen", exams: "Đề thi – LabLuyen", take: "Đang làm bài – LabLuyen", result: "Kết quả – LabLuyen", history: "Lịch sử làm bài – LabLuyen", "ai-quiz": "Tạo quiz bằng AI – LabLuyen", review: "Ôn tập ngắt quãng – LabLuyen", stats: "Thống kê kiến thức – LabLuyen", live: "Đấu trắc nghiệm trực tiếp – LabLuyen", about: "Giới thiệu – LabLuyen", privacy: "Quyền riêng tư & dữ liệu – LabLuyen", profile: "Thành tích – LabLuyen", mistakes: "Sổ tay lỗi sai – LabLuyen", flashcards: "Thẻ ghi nhớ – LabLuyen", plan: "Kế hoạch học – LabLuyen", builder: "Trình tạo đề – LabLuyen", "exam-share": "Đề được chia sẻ – LabLuyen", "check-ai": "Bắt lỗi AI – LabLuyen" };
    document.title = titles[name] || "LabLuyen";
    if (name !== "take" && name !== "practice" && name !== "result") ctx = { mode: "none", answers: {}, checked: {}, list: [] };

    switch (name) {
      case "": renderHome(); break;
      case "bank": renderBank(rest[0]); break;
      case "practice": renderPractice(rest[0], rest[1], rest[2], params); break;
      case "exams": renderExams(); break;
      case "take": renderTake(); break;
      case "result": renderResult(rest[0]); break;
      case "history": renderHistory(); break;
      case "ai-quiz": case "review": case "stats": case "live": case "about": case "privacy": case "profile":
      case "mistakes": case "flashcards": case "plan": case "builder": case "exam-share": case "check-ai":
        if (window.LabFeatures?.[name]) window.LabFeatures[name](rest, params);
        else if (LAZY[name]) lazyRoute(name, rest, params);
        else renderNotFound();
        break;
      default: renderNotFound();
    }
    if (name !== "take") window.scrollTo(0, 0);
  }

  /* =====================================================================
   * Events
   * ===================================================================== */
  function setAnswer(target) {
    const qid = target.dataset.q;
    const q = bankById.get(qid);
    if (!q || (ctx.mode !== "exam" && ctx.mode !== "practice")) return;
    if (ctx.mode === "practice" && ctx.checked[qid]) return;

    if (q.type === "multiple_choice") ctx.answers[qid] = target.value;
    else if (q.type === "true_false") ctx.answers[qid] = { ...(ctx.answers[qid] || {}), [target.dataset.i]: target.value === "true" };
    else ctx.answers[qid] = target.value;

    afterAnswerChange();
  }

  function afterAnswerChange() {
    if (ctx.mode === "exam") {
      session.answers = ctx.answers;
      saveSession();
      updateExamProgress();
    } else if (ctx.mode === "practice") {
      paintPracticeChrome();
    }
  }

  const ddSlotOf = (qid, chip) => Object.entries(ctx.answers[qid] || {}).find(([, v]) => v === chip)?.[0];
  const ddEditable = (qid) => (ctx.mode === "exam" || ctx.mode === "practice") && !(ctx.mode === "practice" && ctx.checked[qid]);

  function ddCommit(qid, focusSelector) {
    refreshCard(qid);
    afterAnswerChange();
    if (focusSelector) $(`#card-${qid} ${focusSelector}`)?.focus();
  }

  function ddPlace(qid, chip, slot) {
    if (!bankById.get(qid) || !ddEditable(qid)) return;
    const ans = { ...(ctx.answers[qid] || {}) };
    const key = String(slot);
    const from = Object.keys(ans).find((k) => ans[k] === chip);
    if (from === key) {
      ddSel = null;
      return ddCommit(qid);
    }
    const displaced = ans[key];
    if (from !== undefined) {
      if (displaced) ans[from] = displaced;
      else delete ans[from];
    }
    ans[key] = chip;
    ctx.answers[qid] = ans;
    ddSel = null;
    ddCommit(qid, `[data-slot="${key}"]`);
  }

  function ddRemove(qid, chip) {
    if (!bankById.get(qid) || !ddEditable(qid)) return;
    const ans = { ...(ctx.answers[qid] || {}) };
    const from = Object.keys(ans).find((k) => ans[k] === chip);
    if (from === undefined) return;
    delete ans[from];
    if (Object.keys(ans).length) ctx.answers[qid] = ans;
    else delete ctx.answers[qid];
    ddSel = null;
    ddCommit(qid);
  }

  function ddSelect(qid, chip) {
    const prev = ddSel;
    ddSel = chip ? { qid, chip } : null;
    if (prev && prev.qid !== qid) refreshCard(prev.qid);
    refreshCard(qid);
    if (chip) $(`#card-${qid} [data-action="dd-chip"][data-chip="${chip}"]`)?.focus();
  }

  const ddSelectedFor = (qid) => (ddSel && ddSel.qid === qid ? ddSel.chip : null);

  function ddChipClick(el) {
    const { q: qid, chip } = el.dataset;
    const current = ddSelectedFor(qid);
    if (current === chip) return ddSelect(qid, null);
    const slot = ddSlotOf(qid, chip);
    if (current && slot !== undefined) return ddPlace(qid, current, slot);
    ddSelect(qid, chip);
  }

  function ddSlotClick(el) {
    const { q: qid, slot } = el.dataset;
    const current = ddSelectedFor(qid);
    if (current) ddPlace(qid, current, slot);
  }

  function ddBankClick(el) {
    const qid = el.dataset.q;
    const current = ddSelectedFor(qid);
    if (current && ddSlotOf(qid, current) !== undefined) ddRemove(qid, current);
  }

  const ddZoneFrom = (e) => e.target.closest?.(".dd-slot[data-slot], .dd-bank[data-q]");

  document.addEventListener("dragstart", (e) => {
    const chip = e.target.closest?.(".dd-chip[data-chip]");
    if (!chip) return;
    ddDrag = { qid: chip.dataset.q, chip: chip.dataset.chip };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", chip.dataset.chip);
    requestAnimationFrame(() => chip.classList.add("is-dragging"));
  });

  document.addEventListener("dragend", () => {
    ddDrag = null;
    $$(".dd-chip.is-dragging, .dd-slot.is-over, .dd-bank.is-over").forEach((n) => n.classList.remove("is-dragging", "is-over"));
  });

  document.addEventListener("dragover", (e) => {
    const zone = ddZoneFrom(e);
    if (!zone || !ddDrag || zone.dataset.q !== ddDrag.qid) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    zone.classList.add("is-over");
  });

  document.addEventListener("dragleave", (e) => {
    const zone = ddZoneFrom(e);
    if (zone && !zone.contains(e.relatedTarget)) zone.classList.remove("is-over");
  });

  document.addEventListener("drop", (e) => {
    const zone = ddZoneFrom(e);
    if (!zone || !ddDrag || zone.dataset.q !== ddDrag.qid) return;
    e.preventDefault();
    const { qid, chip } = ddDrag;
    ddDrag = null;
    if (zone.classList.contains("dd-slot")) ddPlace(qid, chip, zone.dataset.slot);
    else ddRemove(qid, chip);
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("input[data-setup]")) updateSetupSummary();
    else if (t.matches("input[data-q]") && t.type === "radio") setAnswer(t);
    else if (t.matches("[data-auth-tab]")) openAuth(t.value);
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("input.sa-input[data-q]")) {
      setAnswer(t);
      validateShortInput(t);
    } else if (t.id === "custom-min") syncTimeChips();
    else if (t.id === "chat-input") {
      t.style.height = "auto";
      t.style.height = `${Math.min(t.scrollHeight, 128)}px`;
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id === "auth-form") {
      e.preventDefault();
      handleAuthSubmit(e.target);
    } else if (e.target.id === "chat-form") {
      e.preventDefault();
      sendChat($("#chat-input").value);
      $("#chat-input").style.height = "auto";
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalRoot.firstChild) {
      closeModal();
      return;
    }
    if (e.key === "Escape" && $("#pr-tools.is-open")) {
      togglePracticeMenu(false);
      $(".pr-more").focus();
      return;
    }
    if (e.key === "Tab" && modalRoot.firstChild) {
      const focusable = $$('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', modalRoot);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".dd-chip[data-action], .dd-slot[data-action]")) {
      e.preventDefault();
      e.target.click();
      return;
    }
    if (e.target.id === "chat-input" && e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      $("#chat-form").requestSubmit();
    } else if (e.target.id === "custom-min" && e.key === "Enter") {
      e.preventDefault();
      $('[data-action="start-exam"]')?.click();
    } else if (e.target.classList?.contains("sa-input") && e.key === "Enter" && ctx.mode === "practice") {
      e.preventDefault();
      checkQuestion(e.target.dataset.q);
    }
  });

  let fabFrame = 0;
  const scheduleFab = () => {
    if (fabFrame) return;
    fabFrame = requestAnimationFrame(() => {
      fabFrame = 0;
      updatePassageFab();
    });
  };
  window.addEventListener("scroll", scheduleFab, { passive: true });
  window.addEventListener("resize", scheduleFab);

  document.addEventListener("click", (e) => {
    if (e.target.matches("[data-modal-backdrop]")) return closeModal();

    const menu = $("#user-menu");
    if (menu && !e.target.closest("[data-user-menu]")) menu.classList.add("hidden");

    const el = e.target.closest("[data-action]");
    if (!e.target.closest('[data-action="practice-menu"], [data-fx="pop"], .fx-pop')) togglePracticeMenu(false);
    if (!el) return;
    const { action } = el.dataset;

    switch (action) {
      case "close-modal": closeModal(); break;
      case "open-auth": openAuth(el.dataset.mode); break;
      case "google-login": handleGoogleLogin(); break;
      case "forgot-password": handleForgotPassword(); break;
      case "toggle-password": {
        const input = $("#auth-password");
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        el.innerHTML = `<i class="fa-regular ${show ? "fa-eye-slash" : "fa-eye"}" aria-hidden="true"></i>`;
        break;
      }
      case "toggle-user-menu": {
        const m = $("#user-menu");
        m.classList.toggle("hidden");
        el.setAttribute("aria-expanded", String(!m.classList.contains("hidden")));
        break;
      }
      case "logout":
        Auth.signOut().then(() => toast("Đã đăng xuất", "success")).catch((err) => toast(Auth.errorMessage(err), "error"));
        break;
      case "check-question": checkQuestion(el.dataset.q); break;
      case "retry-question": retryQuestion(el.dataset.q); break;
      case "reset-practice": resetPractice(); break;
      case "open-practice-setup": openPracticeSetup(el.dataset.subject, el.dataset.grade, el.dataset.topic); break;
      case "setup-toggle-types": toggleSetupTypes(); break;
      case "start-practice": startPractice(el); break;
      case "retry-route": route(); break;
      case "prev-q": gotoQuestion(ctx.current - 1); break;
      case "next-q": gotoQuestion(ctx.current + 1); break;
      case "exit-practice": exitPractice(); break;
      case "open-palette": openPalette(); break;
      case "practice-menu": togglePracticeMenu(el.getAttribute("aria-expanded") !== "true"); break;
      case "goto-practice-q": closeModal(); gotoQuestion(Number(el.dataset.i)); break;
      case "toggle-flag": toggleFlag(); break;
      case "flag-q": flagExamQuestion(el.dataset.q); break;
      case "next-flagged": closeModal(); gotoNextFlagged(); break;
      case "finish-practice": requestFinishPractice(); break;
      case "confirm-finish-practice": finishPractice(); break;
      case "review-flagged": closeModal(); gotoNextFlagged(); break;
      case "dd-chip": ddChipClick(el); break;
      case "dd-slot": ddSlotClick(el); break;
      case "dd-bank": ddBankClick(el); break;
      case "dd-remove": ddRemove(el.dataset.q, el.dataset.chip); break;
      case "ask-ai": openAiChat(el.dataset.q); break;
      case "chat-suggest": sendChat(el.dataset.text); break;
      case "ai-rate": rateAiAnswer(Number(el.dataset.i), Number(el.dataset.rating)); break;
      case "open-exam-settings": openExamSettings(el.dataset.exam); break;
      case "export-exam": {
        const ex = examById.get(el.dataset.exam);
        if (ex) window.LabExport.open({ title: ex.title, questions: orderQuestions(ex.questions), minutes: ex.defaultTimeMinutes });
        break;
      }
      case "pick-time":
        $("#custom-min").value = el.dataset.min;
        syncTimeChips();
        break;
      case "start-exam": startExam(el.dataset.exam); break;
      case "filter-exam":
        examFilter[el.dataset.filter] = el.dataset.value;
        renderExams();
        break;
      case "goto-review": gotoReview(el.dataset.q); break;
      case "retry-missed": retryMissed(); break;
      case "goto-q":
        gotoCard(el.dataset.q);
        break;
      case "toggle-passage": {
        const pane = el.closest(".passage-pane");
        const collapsed = pane.classList.toggle("is-collapsed");
        el.setAttribute("aria-expanded", String(!collapsed));
        el.querySelector("span").textContent = collapsed ? "Mở rộng" : "Thu gọn";
        el.querySelector("i").className = `fa-solid ${collapsed ? "fa-chevron-down" : "fa-chevron-up"}`;
        updatePassageFab();
        break;
      }
      case "open-passage": openPassageSheet(el.dataset.group); break;
      case "submit-exam": requestSubmit(); break;
      case "confirm-submit": finishExam(false); break;
      case "exit-exam": confirmExit(); break;
      case "discard-exam":
        Track.end(examHolder, "abandon");
        examHolder.track = null;
        clearSession(currentExam());
        closeModal();
        if (location.hash === "#/exams") route();
        else location.hash = "#/exams";
        break;
      case "leave-exam": closeModal(); location.hash = "#/exams"; break;
      case "take-here": route(); break;
      case "filter-review": paintReview(el.dataset.filter); break;
      case "clear-history":
        openModal(`<div class="p-6 sm:p-7">${modalHeader("Xóa toàn bộ lịch sử?")}<p class="mt-3 text-slate-600">Hành động này không thể hoàn tác. Thao tác sẽ xóa lịch sử làm bài trên thiết bị này; nếu bạn đang đăng nhập, bản đồng bộ trên đám mây (Firestore) của tài khoản cũng sẽ bị xóa.</p>
          <div class="mt-6 flex justify-end gap-2.5"><button type="button" class="btn btn-ghost" data-action="close-modal" autofocus>Hủy</button><button type="button" class="btn btn-danger" data-action="confirm-clear-history">Xóa lịch sử</button></div></div>`);
        break;
      case "confirm-clear-history":
        Store.clear();
        closeModal();
        renderHistory();
        toast("Đã xóa lịch sử", "success");
        break;
    }
  });

  $("#menu-toggle").addEventListener("click", () => {
    const menu = $("#mobile-menu");
    const open = menu.classList.toggle("hidden") === false;
    $("#menu-toggle").setAttribute("aria-expanded", String(open));
  });

  window.addEventListener("hashchange", route);
  window.addEventListener("pagehide", savePractice);
  // iOS có thể đóng hẳn trang đang ở nền mà không báo pagehide: lưu ngay khi người dùng chuyển sang ứng dụng khác.
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") savePractice(); });
  // Safari không đưa focus vào nút khi bấm chuột hoặc chạm (focus rơi về phần tử bao ngoài), nên đóng hộp thoại xong bàn phím và
  // trình đọc màn hình mất chỗ đang đứng. Trình duyệt khác đã focus sẵn nên đoạn này không làm gì; ô đang nhập cũng không bị giành focus.
  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.("button");
    const now = document.activeElement;
    if (btn && now !== btn && (!now || now.contains(btn))) btn.focus({ preventScroll: true });
  }, true);

  window.LabApp = {
    $, $$, view, esc, pageHead, fmtDate, fmtPercent, fmtScore, toast, openModal, closeModal, Store, bankById, gradeQuestion, examInProgress,
    subjOf, startPracticeSession, continueFrom, practiceHref, SHORT_SET, renderNotFound, route, rich, displayText, passageOf, passageBodyHtml, passageKind,
    practiceInProgress, practiceTodo, practiceGo, examById, loadModules, callHook, registerCustomExams, // P7: đề tùy chỉnh đăng ký vào examById; bộ nạp lười
  };
  window.dispatchEvent(new Event("labapp:ready"));

  /* =====================================================================
   * Boot
   * ===================================================================== */
  renderAuthArea();
  let seenUid = "guest";
  Auth.onChange(() => {
    syncExamOwner();
    const switched = seenUid !== myUid();
    seenUid = myUid();
    registerCustomExams();
    renderAuthArea();
    const name = (location.hash || "#/").replace(/^#\/?/, "").split("/")[0];
    // Vừa tải lại trang: Firebase xác định tài khoản SAU lần vẽ đầu → vẽ lại để lấy đúng bài đang dở của tài khoản (chỉ khi chưa làm câu nào).
    const untouched = name === "practice" && (ctx.mode !== "practice" || !Object.keys(ctx.answers).length);
    if (["history", "exams", "review", "privacy"].includes(name) || untouched || (!name && switched)) route();
  });
  Auth.init();
  registerCustomExams();
  route();
})();

/* p7.js — lõi dùng chung của đợt P7 (nạp lười, KHÔNG nằm trong index.html).
 * Cung cấp window.LabP7: lưu trữ an toàn (try/catch + v), hồ sơ người học, sổ tay lỗi sai, đánh dấu/ghi chú, thống kê chuyên đề,
 * biểu tượng SVG (bộ Font Awesome subset không có đủ biểu tượng mới). Không sửa app.js: chỉ dùng window.LabApp.
 * Mọi dữ liệu mới nằm ở máy (localStorage), khóa labluyen_<tên>_<uid>, có trường v. */
(() => {
  "use strict";
  if (window.LabP7) return;
  const App = window.LabApp;
  if (!App) return;
  const { esc, bankById, gradeQuestion, Store } = App;

  /* ---------- Lưu trữ an toàn ---------- */
  const uid = () => (typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest");
  const read = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false; // đầy bộ nhớ / bị chặn: không làm hỏng app
    }
  };
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  const safeKey = (k) => typeof k === "string" && k.length > 0 && k.length <= 200 && !BAD_KEYS.has(k);

  const KEYS = {
    profile: () => `labluyen_profile_${uid()}`,
    mistakes: () => `labluyen_mistakes_${uid()}`,
    marks: () => `labluyen_marks_${uid()}`,
    cards: () => `labluyen_cards_${uid()}`,
    customExams: () => `labluyen_custom_exams_${uid()}`,
    tools: () => `labluyen_tools_${uid()}`,
    game: () => `labluyen_game_${uid()}`,
  };

  /* ---------- Ngày (giờ địa phương, cùng cách tính với game.js) ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (key) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const shiftDay = (key, delta) => {
    const d = parseDay(key);
    return d ? dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta)) : key;
  };
  const daysBetween = (fromKey, toKey) => {
    const a = parseDay(fromKey);
    const b = parseDay(toKey);
    return a && b ? Math.round((b - a) / 86400000) : NaN;
  };

  /* ---------- Biểu tượng SVG ---------- */
  const svg = (d, cls = "p7-ico") =>
    `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    star: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/>'),
    starFill: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z" fill="currentColor"/>'),
    note: svg('<path d="M5 4h10l4 4v12H5z"/><path d="M14 4v5h5M8 13h8M8 17h5"/>'),
    book: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'),
    cards: svg('<rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/>'),
    download: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
    upload: svg('<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'),
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
    snow: svg('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9 4.5l3 2 3-2M9 19.5l3-2 3 2"/>'),
    target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    calendar: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    flame: svg('<path d="M12 3c1 3.5 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z"/>'),
    play: svg('<path d="M7 5l12 7-12 7z" fill="currentColor"/>'),
    trash: svg('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    tool: svg('<path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L3.5 17.5l3 3 5.8-5.8a4 4 0 0 0 5.2-5.2l-2.7 2.7-2.3-.5-.5-2.3z"/>'),
    up: svg('<path d="M6 15l6-6 6 6"/>'),
    down: svg('<path d="M6 9l6 6 6-6"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/>'),
    shuffle: svg('<path d="M4 6h3l10 12h3M4 18h3l3-4M13 10l4-4h3"/><path d="M18 3l3 3-3 3M18 15l3 3-3 3"/>'),
    gift: svg('<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-3 0-4.5-1-4.5-2.5S10 4 12 9zm0 0c3 0 4.5-1 4.5-2.5S14 4 12 9z"/>'),
  };

  /* ---------- Hồ sơ người học (labluyen_profile_<uid>) ---------- */
  const GOALS = [10, 20, 30];
  const sanitizeProfile = (raw) => {
    if (!isObj(raw)) return null;
    const subjects = Object.keys(typeof SUBJECTS !== "undefined" ? SUBJECTS : {});
    const date = typeof raw.examDate === "string" && parseDay(raw.examDate) ? raw.examDate : null;
    return {
      v: 1,
      grade: [10, 11, 12].includes(Number(raw.grade)) ? Number(raw.grade) : null,
      focusSubjects: (Array.isArray(raw.focusSubjects) ? raw.focusSubjects : []).filter((s) => subjects.includes(s)).slice(0, 5),
      examDate: date,
      dailyGoal: GOALS.includes(Number(raw.dailyGoal)) ? Number(raw.dailyGoal) : 20,
      createdAt: Number(raw.createdAt) > 0 ? Number(raw.createdAt) : Date.now(),
      skipped: !!raw.skipped,
    };
  };
  const Profile = {
    get() {
      return sanitizeProfile(read(KEYS.profile(), null));
    },
    save(partial) {
      const cur = Profile.get() || sanitizeProfile({ createdAt: Date.now() });
      const next = sanitizeProfile({ ...cur, ...partial, skipped: false });
      write(KEYS.profile(), next);
      return next;
    },
    skip() {
      write(KEYS.profile(), sanitizeProfile({ skipped: true, createdAt: Date.now() }));
    },
    goal() {
      return (Profile.get() || {}).dailyGoal || 20;
    },
  };

  /* ---------- Đánh dấu & ghi chú (labluyen_marks_<uid>) ---------- */
  const NOTE_MAX = 500;
  const Marks = {
    load() {
      const raw = read(KEYS.marks(), null);
      const items = {};
      if (isObj(raw) && isObj(raw.items)) {
        Object.keys(raw.items).forEach((k) => {
          const it = raw.items[k];
          if (!safeKey(k) || !isObj(it)) return;
          items[k] = { star: !!it.star, note: String(it.note || "").slice(0, NOTE_MAX) };
        });
      }
      return { v: 1, items };
    },
    get(qid) {
      return Marks.load().items[qid] || { star: false, note: "" };
    },
    set(qid, patch) {
      if (!safeKey(qid)) return false;
      const st = Marks.load();
      const cur = st.items[qid] || { star: false, note: "" };
      const next = { star: patch.star != null ? !!patch.star : cur.star, note: patch.note != null ? String(patch.note).slice(0, NOTE_MAX) : cur.note };
      if (!next.star && !next.note) delete st.items[qid];
      else st.items[qid] = next;
      const ok = write(KEYS.marks(), st);
      if (patch.note != null) {
        const m = Mistakes.load();
        if (m.items[qid]) {
          m.items[qid].note = next.note;
          write(KEYS.mistakes(), m);
        }
      }
      return ok;
    },
    starred() {
      const { items } = Marks.load();
      return Object.keys(items).filter((k) => items[k].star && bankById.has(k));
    },
  };

  /* ---------- Sổ tay lỗi sai (labluyen_mistakes_<uid>) ----------
   * items[qid] = { mastered, streak, note, lastWrongAt, wrongCount, lastAnswer }.  (v2 — P8: thêm lastAnswer = đáp án SAI gần nhất, đã cắt ngắn;
   * v1 → v2 được di trú trong load(), có lấp từ lịch sử khi còn.)
   * done = mã các lần làm đã xử lý (syncedAt: mốc của bản cũ, không tăng nữa) nên gọi lại nhiều lần không cộng dồn hai lần,
   * kể cả khi bài của máy khác về muộn hơn bài trên máy này,
   * và kết quả không mất khi lịch sử bị cắt ở 200 bản ghi. */
  const ANS_MAX = 120;
  /** Làm sạch/cắt ngắn một đáp án người dùng để lưu: chuỗi ≤120 ký tự; đối tượng (Đúng/Sai, kéo-thả) ≤12 khóa an toàn, giá trị boolean hoặc chuỗi ≤24. */
  function cleanAnswer(a) {
    if (typeof a === "string") return a.trim().slice(0, ANS_MAX) || null;
    if (typeof a === "number" && Number.isFinite(a)) return String(a);
    if (isObj(a)) {
      const out = {};
      Object.keys(a).slice(0, 12).forEach((k) => {
        const v = a[k];
        if (!safeKey(k)) return;
        if (typeof v === "boolean") out[k] = v;
        else if (typeof v === "string") out[k] = v.slice(0, 24);
      });
      return Object.keys(out).length ? out : null;
    }
    return null;
  }
  const blankItem = () => ({ mastered: false, streak: 0, note: "", lastWrongAt: 0, wrongCount: 0, lastAnswer: null });
  const cleanItem = (it) => ({
    mastered: !!it.mastered,
    streak: Math.max(0, Math.min(99, Number(it.streak) || 0)),
    note: String(it.note || "").slice(0, NOTE_MAX),
    lastWrongAt: Number(it.lastWrongAt) || 0,
    wrongCount: Math.max(0, Math.min(9999, Number(it.wrongCount) || 0)),
    lastAnswer: cleanAnswer(it.lastAnswer),
  });
  /** Di trú v1 → v2: thêm lastAnswer; lấp từ bản ghi lịch sử mới nhất mà câu đó bị làm sai (nếu lịch sử còn). Idempotent. */
  function migrateMistakes(raw, items) {
    const ver = isObj(raw) ? Number(raw.v) || 1 : 1;
    if (ver >= 2) return false;
    const hist = Store.list();
    Object.keys(items).forEach((qid) => {
      if (items[qid].lastAnswer != null) return;
      const q = bankById.get(qid);
      if (!q) return;
      for (const a of hist) {
        if (!a || !Array.isArray(a.questionIds) || !a.questionIds.includes(qid) || !isObj(a.answers) || !(qid in a.answers)) continue;
        if (gradeQuestion(q, a.answers[qid]).fraction < 1) { items[qid].lastAnswer = cleanAnswer(a.answers[qid]); break; }
      }
    });
    return true;
  }
  const Mistakes = {
    load() {
      const raw = read(KEYS.mistakes(), null);
      const items = {};
      if (isObj(raw) && isObj(raw.items)) {
        Object.keys(raw.items).forEach((k) => {
          if (safeKey(k) && isObj(raw.items[k])) items[k] = cleanItem(raw.items[k]);
        });
      }
      const st = { v: 2, items, syncedAt: isObj(raw) ? Number(raw.syncedAt) || 0 : 0, done: isObj(raw) && Array.isArray(raw.done) ? [...raw.done].filter((id) => typeof id === "string").slice(0, 400) : [] };
      if (isObj(raw) && migrateMistakes(raw, items)) write(KEYS.mistakes(), st); // lưu lại ngay để chỉ di trú một lần
      return st;
    },
    /** Duyệt các lần làm bài mới (chưa xử lý), cập nhật sổ tay. Trả về trạng thái hiện tại. */
    sync() {
      const st = Mistakes.load();
      const done = new Set(st.done);
      const fresh = Store.list()
        .filter((a) => a && Number(a.createdAt) > st.syncedAt && !done.has(a.id) && Array.isArray(a.questionIds))
        .sort((x, y) => x.createdAt - y.createdAt);
      if (!fresh.length) return st;
      const newlyMastered = [];
      for (const a of fresh) {
        const answers = isObj(a.answers) ? a.answers : {};
        for (const qid of a.questionIds) {
          const q = bankById.get(qid);
          if (!q || !safeKey(qid)) continue;
          const g = gradeQuestion(q, answers[qid]);
          if (g.fraction < 1) {
            const it = st.items[qid] || blankItem();
            it.wrongCount += 1;
            it.lastWrongAt = a.createdAt;
            it.lastAnswer = cleanAnswer(answers[qid]);
            it.streak = 0;
            it.mastered = false;
            st.items[qid] = it;
          } else if (st.items[qid]) {
            const it = st.items[qid];
            it.streak += 1;
            if (it.streak >= 2 && !it.mastered) {
              it.mastered = true;
              newlyMastered.push(qid);
            }
          }
        }
        st.done = [a.id, ...st.done].slice(0, 400);
      }
      write(KEYS.mistakes(), st);
      newlyMastered.forEach((id) => window.LabGame && window.LabGame.noteEvent({ type: "mastered", id }));
      return st;
    },
    /** Chỉ các mục mà câu hỏi còn tồn tại trong ngân hàng (hoặc quiz AI đã lưu). */
    entries() {
      const st = Mistakes.sync();
      return Object.keys(st.items)
        .filter((id) => bankById.has(id))
        .map((id) => ({ id, q: bankById.get(id), ...st.items[id] }));
    },
    unmastered() {
      return Mistakes.entries().filter((e) => !e.mastered);
    },
    setMastered(qid, value) {
      const st = Mistakes.load();
      if (!st.items[qid]) return false;
      st.items[qid].mastered = !!value;
      st.items[qid].streak = value ? Math.max(2, st.items[qid].streak) : 0;
      const ok = write(KEYS.mistakes(), st);
      if (value && window.LabGame) window.LabGame.noteEvent({ type: "mastered", id: qid });
      return ok;
    },
    /** Đáp án gần nhất của người dùng cho câu này (từ lịch sử). */
    lastAnswer(qid) {
      for (const a of Store.list()) {
        if (a && Array.isArray(a.questionIds) && a.questionIds.includes(qid) && isObj(a.answers)) return { answer: a.answers[qid], at: a.createdAt, attemptId: a.id };
      }
      // Lịch sử đã bị cắt ở 200 bản ghi → dùng đáp án sai gần nhất lưu trong sổ tay (v2).
      const it = Mistakes.load().items[qid];
      return it && it.lastAnswer != null ? { answer: it.lastAnswer, at: it.lastWrongAt, attemptId: null } : null;
    },
    /** Đáp án người dùng cho "Hỏi gia sư AI" từ Sổ tay: ưu tiên đáp án SAI gần nhất đã lưu (đúng thứ cần giải thích). */
    aiAnswerFor(qid) {
      const it = Mistakes.load().items[qid];
      if (it && it.lastAnswer != null) return it.lastAnswer;
      const l = Mistakes.lastAnswer(qid);
      return l ? l.answer : undefined;
    },
  };

  /* ---------- Thống kê chuyên đề từ lịch sử ---------- */
  const topicKey = (q) => `${q.subject}|${q.grade}|${q.topic}`;
  const practiceHref = (subject, grade, topic) => `#/practice/${subject}/${grade}/${encodeURIComponent(topic)}`;
  function topicStats() {
    const map = {};
    for (const a of Store.list()) {
      if (!a || !Array.isArray(a.questionIds)) continue;
      const answers = isObj(a.answers) ? a.answers : {};
      for (const qid of a.questionIds) {
        const q = bankById.get(qid);
        if (!q || q.aiQuiz || !q.grade || !(typeof SUBJECTS !== "undefined" && SUBJECTS[q.subject])) continue;
        const g = gradeQuestion(q, answers[qid]);
        if (!g.answered) continue;
        const k = topicKey(q);
        const t = (map[k] = map[k] || { key: k, subject: q.subject, grade: q.grade, topic: q.topic, n: 0, sum: 0 });
        t.n += 1;
        t.sum += g.fraction;
      }
    }
    Object.values(map).forEach((t) => (t.accuracy = (t.sum / t.n) * 100));
    return map;
  }
  /** Mọi chuyên đề có trong ngân hàng: { key, subject, grade, topic, count } sắp xếp ổn định. */
  function allTopics() {
    const map = {};
    for (const q of bankById.values()) {
      if (q.aiQuiz || !q.grade || !(typeof SUBJECTS !== "undefined" && SUBJECTS[q.subject])) continue;
      const k = topicKey(q);
      (map[k] = map[k] || { key: k, subject: q.subject, grade: q.grade, topic: q.topic, count: 0 }).count += 1;
    }
    return Object.values(map).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key, "vi"));
  }

  function answeredToday() {
    const today = dayKey();
    let n = 0;
    for (const a of Store.list()) {
      if (a && a.createdAt && dayKey(new Date(a.createdAt)) === today && isObj(a.answers)) n += Object.keys(a.answers).length;
    }
    return n;
  }

  /* ---------- Thẻ ghi nhớ: kho dữ liệu (labluyen_cards_<uid>); giao diện nằm ở cards.js ---------- */
  const CARD_CAP = 1000;
  const Cards = {
    clean(c) {
      const day = typeof c.due === "string" && parseDay(c.due) ? c.due : dayKey();
      return {
        front: String(c.front ?? "").slice(0, 2000),
        back: String(c.back ?? "").slice(0, 4000),
        src: String(c.src ?? "").slice(0, 60),
        ef: Math.min(3, Math.max(1.3, Number(c.ef) || 2.5)),
        interval: Math.min(365, Math.max(0, Math.floor(Number(c.interval) || 0))),
        reps: Math.min(999, Math.max(0, Math.floor(Number(c.reps) || 0))),
        due: day,
        lapses: Math.min(999, Math.max(0, Math.floor(Number(c.lapses) || 0))),
      };
    },
    load() {
      const raw = read(KEYS.cards(), null);
      const cards = {};
      if (isObj(raw) && isObj(raw.cards)) {
        Object.keys(raw.cards).slice(0, CARD_CAP).forEach((k) => {
          if (safeKey(k) && isObj(raw.cards[k])) cards[k] = Cards.clean(raw.cards[k]);
        });
      }
      const d = isObj(raw) && isObj(raw.daily) ? raw.daily : {};
      return { v: 1, cards, daily: { day: String(d.day || ""), new: Math.max(0, Number(d.new) || 0), review: Math.max(0, Number(d.review) || 0) } };
    },
    save(st) {
      return write(KEYS.cards(), st);
    },
    counts() {
      const { cards } = Cards.load();
      const today = dayKey();
      const all = Object.values(cards);
      return { total: all.length, due: all.filter((c) => c.due <= today).length };
    },
  };

  /* ---------- Đề tự tạo (labluyen_custom_exams_<uid>) ---------- */
  const EXAM_ID = /^custom_[\w-]{1,60}$/;
  const CustomExams = {
    clean(e) {
      if (!isObj(e) || typeof e.examId !== "string" || !EXAM_ID.test(e.examId)) return null;
      const q = (Array.isArray(e.questions) ? e.questions : []).filter((id) => typeof id === "string" && safeKey(id) && id.length <= 64);
      if (!q.length) return null;
      const v = isObj(e.versions) ? e.versions : {};
      return {
        examId: e.examId,
        title: String(e.title || "Đề của tôi").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 120) || "Đề của tôi",
        subject: typeof SUBJECTS !== "undefined" && SUBJECTS[e.subject] ? e.subject : "Math",
        minutes: Math.min(300, Math.max(1, Math.round(Number(e.minutes)) || 45)),
        createdAt: Number(e.createdAt) > 0 ? Number(e.createdAt) : Date.now(),
        questions: [...new Set(q)].slice(0, 200),
        versions: { count: Math.min(4, Math.max(1, Math.floor(Number(v.count)) || 1)), shuffle: !!v.shuffle },
      };
    },
    list() {
      const raw = read(KEYS.customExams(), null);
      return (isObj(raw) && Array.isArray(raw.items) ? raw.items : []).map(CustomExams.clean).filter(Boolean).slice(0, 60);
    },
    get(id) {
      return CustomExams.list().find((e) => e.examId === id) || null;
    },
    /** Ghi/ cập nhật một đề; trả về đề đã làm sạch hoặc null nếu bộ nhớ đầy / dữ liệu sai. */
    upsert(exam) {
      const c = CustomExams.clean(exam);
      if (!c) return null;
      const items = CustomExams.list().filter((e) => e.examId !== c.examId);
      items.unshift(c);
      if (!write(KEYS.customExams(), { v: 1, items: items.slice(0, 60) })) return null;
      App.registerCustomExams && App.registerCustomExams();
      return c;
    },
    remove(id) {
      const ok = write(KEYS.customExams(), { v: 1, items: CustomExams.list().filter((e) => e.examId !== id) });
      App.examById && App.examById.delete(id);
      return ok;
    },
    newId() {
      return `custom_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    },
  };

  /* ---------- Trình định dạng đáp án (không có sẵn trong LabApp) ---------- */
  function answerText(q, a) {
    if (!q) return "";
    if (q.type === "multiple_choice") return a ? `${a}. ${q.options[a] ?? ""}` : "Chưa trả lời";
    if (q.type === "true_false")
      return q.statements.map((s, i) => `${"abcdefgh"[i]}) ${typeof (a || {})[i] === "boolean" ? (a[i] ? "Đúng" : "Sai") : "chưa chọn"}`).join(" · ");
    if (q.type === "drag_drop") {
      const items = [...q.slots.map((s, i) => [`c${i}`, s.answer]), ...(q.distractors || []).map((t, i) => [`d${i}`, t])];
      const text = (id) => (items.find((x) => x[0] === id) || [])[1];
      return q.slots.map((s, i) => `${i + 1}) ${(a || {})[i] ? text(a[i]) ?? "?" : "chưa chọn"}`).join(" · ");
    }
    return String(a ?? "").trim() || "Chưa trả lời";
  }
  function correctText(q) {
    if (!q) return "";
    if (q.type === "multiple_choice") return `${q.correctAnswer}. ${q.options[q.correctAnswer] ?? ""}`;
    if (q.type === "true_false") return q.statements.map((s, i) => `${"abcdefgh"[i]}) ${s.isTrue ? "Đúng" : "Sai"}`).join(" · ");
    if (q.type === "drag_drop") return q.slots.map((s, i) => `${i + 1}) ${s.answer}`).join(" · ");
    return String(q.correctAnswer);
  }

  /** Tạo thẻ ghi nhớ từ một câu hỏi (mặt trước = đề rút gọn, mặt sau = đáp án + giải thích). Trả về "dup" nếu đã có, true nếu tạo được. */
  Cards.fromQuestion = (qid) => {
    const q = bankById.get(qid);
    if (!q) return false;
    const st = Cards.load();
    const id = `q:${qid}`;
    if (st.cards[id]) return "dup";
    if (Object.keys(st.cards).length >= CARD_CAP) return false;
    const stem = String(q.questionText || "").replace(/\{\{n\}\}/g, "…").trim();
    st.cards[id] = Cards.clean({
      front: stem.length > 300 ? `${stem.slice(0, 300)}…` : stem,
      back: `${correctText(q)}${q.explanation ? `\n\n${q.explanation}` : ""}`,
      src: "mistake",
      due: dayKey(),
    });
    return Cards.save(st) ? true : false;
  };

  /* ---------- Hộp thoại / tiện ích giao diện ---------- */
  const modalHead = (title, sub = "") => `<div class="p7-mhead"><div><h2 id="modal-title" class="p7-mtitle">${esc(title)}</h2>${sub ? `<p class="p7-msub">${esc(sub)}</p>` : ""}</div>
    <button type="button" class="p7-x" data-action="close-modal" aria-label="Đóng">${ICON.x}</button></div>`;
  const reduced = () => (window.LabPrefs && window.LabPrefs.reducedMotion ? window.LabPrefs.reducedMotion() : !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches));
  const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  const live = (msg) => {
    let r = document.getElementById("p7-live");
    if (!r) {
      r = document.createElement("div");
      r.id = "p7-live";
      r.className = "p7-sr";
      r.setAttribute("role", "status");
      r.setAttribute("aria-live", "polite");
      document.body.appendChild(r);
    }
    r.textContent = "";
    setTimeout(() => (r.textContent = msg), 30);
  };

  /* ---------- Phát/đăng ký mục cho Ctrl+K (shell.js đọc window.LabPalette) ---------- */
  const downloadBlob = (text, filename, type = "application/json") => {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000); // Safari trên iPhone hỏi trước khi tải: thu hồi sớm thì tệp hỏng
  };

  /* ---------- Dữ liệu cục bộ của LabLuyen (P8·E) ----------
   * Chỉ đụng tới khóa có tiền tố "labluyen_" của CHÍNH ứng dụng này; không bao giờ xóa khóa của site/ứng dụng khác. */
  const OWN_PREFIX = "labluyen_";
  function ownKeys(storage) {
    const out = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (typeof k === "string" && k.startsWith(OWN_PREFIX)) out.push(k);
      }
    } catch (_) { /* bộ nhớ bị chặn */ }
    return out;
  }
  /** Liệt kê khóa (kèm số ký tự giá trị) của LabLuyen ở localStorage và sessionStorage. */
  function localKeys() {
    const rows = [];
    [["local", typeof localStorage !== "undefined" ? localStorage : null], ["session", typeof sessionStorage !== "undefined" ? sessionStorage : null]].forEach(([area, st]) => {
      if (!st) return;
      ownKeys(st).forEach((key) => { let size = 0; try { size = (st.getItem(key) || "").length; } catch (_) { /* bỏ qua */ } rows.push({ area, key, size }); });
    });
    return rows;
  }
  /** Xóa toàn bộ khóa labluyen_* trên thiết bị này. Trả về danh sách khóa đã xóa. KHÔNG đụng đăng nhập Firebase (IndexedDB); khi đang đăng nhập, sync.js ghi tombstone để lệnh xóa lan lên bản đồng bộ Firestore của tài khoản (khi có mạng). */
  function wipeLocalData() {
    const removed = [];
    [typeof localStorage !== "undefined" ? localStorage : null, typeof sessionStorage !== "undefined" ? sessionStorage : null].forEach((st) => {
      if (!st) return;
      ownKeys(st).forEach((k) => { try { st.removeItem(k); removed.push(k); } catch (_) { /* bỏ qua */ } });
    });
    return removed;
  }

  // Gợi ý một lần cho openAiChat (app.js): Sổ tay đặt đáp án trước khi nút "Hỏi gia sư AI" được xử lý.
  let aiHint = null;
  const LabAiHint = {
    set(qid, answer) { aiHint = { qid, answer, at: Date.now() }; },
    take(qid) { const h = aiHint; aiHint = null; return h && h.qid === qid && Date.now() - h.at < 3000 ? h.answer : undefined; },
  };
  window.LabP7 = {
    aiHint: LabAiHint,
    createCardFromQuestion: (id) => Cards.fromQuestion(id),
    App, esc, uid, read, write, isObj, safeKey, KEYS, dayKey, parseDay, shiftDay, daysBetween, ICON, svg,
    localKeys, wipeLocalData, cleanAnswer, migrateMistakes, Profile, Marks, Mistakes, Cards, CustomExams, CARD_CAP, topicStats, allTopics, topicKey, practiceHref, answeredToday, answerText, correctText,
    modalHead, reduced, typing, live, downloadBlob, NOTE_MAX, GOALS,
  };
  window.dispatchEvent(new Event("labp7:ready"));
})();

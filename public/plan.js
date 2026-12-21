/* plan.js — P7·M4.1: Kế hoạch học #/plan.
 *  - Bộ lập kế hoạch THEO LUẬT chạy hoàn toàn ở máy (hàm thuần buildPlan: cùng đầu vào → cùng đầu ra; chỉ tạo nhiệm vụ cho
 *    chuyên đề CÓ trong ngân hàng). Không cần AI/mạng.
 *  - Lớp AI tùy chọn: gửi bản tóm tắt đã tổng hợp (không thông tin cá nhân) tới POST /api/ai-plan; kết quả được kiểm tra lại
 *    ở client (mergeAiPlan) — AI chỉ viết lời khuyên và sắp xếp lại, không tạo liên kết/ID mới. Lỗi/thiếu khóa → giữ kế hoạch luật.
 *  - Nhiệm vụ tự đánh dấu hoàn thành khi phát hiện hành động tương ứng (lịch sử làm bài / thẻ ghi nhớ), kèm tick tay.
 * Khóa: labluyen_plan_<uid> = { v:1, createdAt, horizonDays, startDate, days:[{date,tasks:[…]}], tips[], source, mode, minutes }.
 * Dữ liệu chỉ ở máy. Nạp lười bởi router (#/plan) và bởi thẻ "Hôm nay" khi đã có kế hoạch. */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P || window.LabPlan) return;
  const { App, esc, ICON } = P;
  const SUBJ = typeof SUBJECTS !== "undefined" ? SUBJECTS : {};
  const SUBJ_ORDER = ["Math", "Physics", "Chemistry", "Biology", "English"];

  const KINDS = ["practice", "review", "exam", "flashcards", "mistakes"];
  const KIND_LABEL = { practice: "Luyện chuyên đề", review: "Ôn tập ngắt quãng", exam: "Đề thi thử", flashcards: "Thẻ ghi nhớ", mistakes: "Sổ tay lỗi sai" };
  const MAX_DAYS = 60;
  const MPQ = 1.5; // phút / câu luyện tập (ước lượng)
  const planKey = () => `labluyen_plan_${P.uid()}`;

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const isObj = P.isObj;

  /* =====================================================================
   * 1. Bộ lập kế hoạch theo luật — HÀM THUẦN
   * input = {
   *   today:"YYYY-MM-DD", now:ms, horizon: 7|14|30|"exam", minutesPerDay,
   *   profile:{grade, focusSubjects[], examDate, dailyGoal},
   *   topics:[{key,subject,grade,topic,count}], stats:{[key]:{n,accuracy}},
   *   dueReview:number, dueKind:"due"|"mistakes", cardsDue:number, exams:[{examId,title,subject,questions}]
   * }
   * ===================================================================== */
  function classify(stat) {
    if (!stat || stat.n < 3) return "fresh";
    if (stat.accuracy < 60) return "weak";
    if (stat.accuracy < 80) return "mid";
    return "strong";
  }

  function planLength(inp, examInDays) {
    const h = inp.horizon;
    if (h === "exam") return examInDays != null && examInDays >= 1 ? clamp(examInDays, 1, MAX_DAYS) : 14;
    const n = clamp(Math.floor(Number(h)) || 14, 1, MAX_DAYS);
    // Kỳ thi nằm trong khoảng kế hoạch → dừng trước ngày thi.
    return examInDays != null && examInDays >= 1 && examInDays < n ? examInDays : n;
  }

  function buildPlan(inp) {
    const profile = inp.profile || {};
    const today = inp.today;
    const goal = [10, 20, 30].includes(Number(profile.dailyGoal)) ? Number(profile.dailyGoal) : 20;
    const minutesPerDay = clamp(Math.round(Number(inp.minutesPerDay)) || 30, 10, 240);
    const examInDays = profile.examDate ? P.daysBetween(today, profile.examDate) : null;
    const exam = Number.isFinite(examInDays) ? examInDays : null;
    const N = planLength(inp, exam);

    /* --- chuyên đề khả dụng, lọc theo lớp/môn trọng tâm (nếu lọc hết thì nới lỏng) --- */
    const all = (inp.topics || []).filter((t) => t && SUBJ[t.subject] !== undefined && t.count > 0);
    let focus = (profile.focusSubjects || []).filter((s) => all.some((t) => t.subject === s));
    if (!focus.length) focus = SUBJ_ORDER.filter((s) => all.some((t) => t.subject === s));
    const queues = {};
    for (const s of focus) {
      let pool = all.filter((t) => t.subject === s && (!profile.grade || t.grade === profile.grade));
      if (!pool.length) pool = all.filter((t) => t.subject === s);
      const by = { weak: [], fresh: [], mid: [], strong: [] };
      for (const t of pool) by[classify(inp.stats && inp.stats[t.key])].push(t);
      const acc = (t) => (inp.stats && inp.stats[t.key] ? inp.stats[t.key].accuracy : 100);
      by.weak.sort((a, b) => acc(a) - acc(b) || a.key.localeCompare(b.key, "vi"));
      by.fresh.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key, "vi"));
      by.mid.sort((a, b) => acc(a) - acc(b) || a.key.localeCompare(b.key, "vi"));
      by.strong.sort((a, b) => acc(a) - acc(b) || a.key.localeCompare(b.key, "vi"));
      queues[s] = { weak: by.weak, rest: [...by.fresh, ...by.mid, ...by.strong], c: 0, wi: 0, ri: 0 };
    }
    // Môn có nhiều chuyên đề yếu đứng trước (ổn định theo thứ tự môn).
    const subs = [...focus].sort((a, b) => queues[b].weak.length - queues[a].weak.length || SUBJ_ORDER.indexOf(a) - SUBJ_ORDER.indexOf(b));

    const pick = (s) => {
      const q = queues[s];
      const c = q.c++;
      const useWeak = q.weak.length && (c % 3 !== 2 || !q.rest.length);
      if (useWeak) return { t: q.weak[q.wi++ % q.weak.length], weak: true };
      return { t: q.rest[q.ri++ % q.rest.length], weak: false };
    };

    const why = (t, weak) => {
      const st = inp.stats && inp.stats[t.key];
      if (weak && st) return `Chuyên đề yếu: ${Math.round(st.accuracy)}% sau ${st.n} câu — luyện lại để củng cố.`;
      if (!st || st.n === 0) return "Chuyên đề bạn chưa luyện.";
      return st.accuracy >= 80 ? "Giữ phong độ ở chuyên đề đã vững." : "Củng cố thêm để lên trên 80%.";
    };
    const practiceTask = (s, budgetMin, goalShare) => {
      if (!queues[s] || !(queues[s].weak.length || queues[s].rest.length)) return null;
      const { t, weak } = pick(s);
      if (!t) return null;
      let count = clamp(Math.round(goal * goalShare), 5, 30);
      count = Math.min(count, Math.max(3, t.count)); // không đòi nhiều hơn số câu có trong chuyên đề
      count = Math.min(count, Math.max(3, Math.floor(budgetMin / MPQ)));
      return { kind: "practice", subject: t.subject, grade: t.grade, topic: t.topic, count, minutes: Math.max(5, Math.ceil(count * MPQ)), why: why(t, weak) };
    };

    let dueLeft = Math.max(0, Math.floor(Number(inp.dueReview) || 0));
    let cardsLeft = Math.max(0, Math.floor(Number(inp.cardsDue) || 0));
    const dueKind = inp.dueKind === "due" ? "due" : "mistakes";
    const exams = inp.exams || [];
    let examN = 0;

    const days = [];
    for (let i = 0; i < N; i++) {
      const date = P.shiftDay(today, i);
      const tasks = [];
      let used = 0;
      const add = (t) => {
        if (t) {
          tasks.push(t);
          used += t.minutes;
        }
        return t;
      };
      const isLast = i === N - 1 && N >= 3;
      const isExamDay = !isLast && N >= 6 && i % 6 === 5 && subs.length > 0;

      if (isLast) {
        // Ngày cuối nhẹ nhàng: ôn lại chứ không học thêm kiến thức mới.
        const light = dueKind === "due" ? "review" : "mistakes";
        const n = Math.min(Math.max(dueLeft, 0), 10);
        if (n > 0) add({ kind: light, subject: "", count: n, minutes: Math.max(5, Math.ceil(n * 1.2)), why: exam != null && exam <= N ? "Ôn lại nhẹ nhàng trước ngày thi." : "Ngày cuối nhẹ: ôn lại những gì đã học." });
        if (cardsLeft > 0) add({ kind: "flashcards", subject: "", count: Math.min(cardsLeft, 15), minutes: 8, why: "Lướt lại thẻ ghi nhớ trước khi nghỉ." });
        if (subs.length) add(practiceTask(subs[i % subs.length], Math.min(minutesPerDay, 20), 0.3));
        if (!tasks.length) add({ kind: "mistakes", subject: "", count: 5, minutes: 10, why: "Ngày cuối nhẹ: xem lại các câu từng sai." });
      } else if (isExamDay) {
        const s = subs[examN % subs.length];
        const sample = exams.find((e) => e.subject === s) || exams[0];
        examN += 1;
        add({
          kind: "exam", subject: s, count: sample ? sample.questions || 22 : 22, minutes: Math.max(45, Math.min(90, minutesPerDay)),
          why: `Ôn tổng hợp có bấm giờ${sample ? ` — gợi ý: ${sample.title}` : ""}. Làm xong hãy xem lại câu sai.`,
        });
        if (dueLeft > 0) {
          const n = Math.min(dueLeft, 8);
          dueLeft -= n;
          add({ kind: dueKind === "due" ? "review" : "mistakes", subject: "", count: n, minutes: Math.max(5, Math.ceil(n * 1.2)), why: "Dọn bớt câu cần ôn sau đề thi." });
        }
      } else {
        // 1) ôn câu đến hạn / câu sai: ngày chẵn, hoặc khi còn nhiều
        if (dueLeft > 0 && (i % 2 === 0 || dueLeft > goal)) {
          const n = Math.min(dueLeft, Math.max(5, Math.ceil(goal * 0.4)));
          dueLeft -= n;
          add({ kind: dueKind === "due" ? "review" : "mistakes", subject: "", count: n, minutes: Math.max(5, Math.ceil(n * 1.2)), why: dueKind === "due" ? "Ôn đúng lúc sắp quên giúp nhớ lâu hơn." : "Làm lại câu sai để chuyển sang “đã thuộc”." });
        }
        // 2) luyện chuyên đề chính
        if (subs.length) add(practiceTask(subs[i % subs.length], Math.max(10, minutesPerDay - used), 0.6));
        // 3) chuyên đề thứ hai (môn khác) nếu còn thời gian
        if (subs.length && minutesPerDay - used >= 15) add(practiceTask(subs[(i + 1) % subs.length], minutesPerDay - used, 0.4));
        // 4) thẻ ghi nhớ ngày lẻ
        if (cardsLeft > 0 && i % 2 === 1 && minutesPerDay - used >= 5) {
          const n = Math.min(cardsLeft, 20);
          cardsLeft -= n;
          add({ kind: "flashcards", subject: "", count: n, minutes: Math.max(5, Math.ceil(n * 0.5)), why: "Thẻ đến hạn — vài phút mỗi ngày là đủ." });
        }
      }
      days.push({ date, tasks: tasks.map((t, j) => ({ id: `d${i}t${j}`, ...t, done: false })) });
    }

    /* --- lời khuyên theo luật --- */
    const tips = [];
    const weakNames = subs.flatMap((s) => queues[s].weak.slice(0, 2).map((t) => t.topic)).slice(0, 3);
    if (weakNames.length) tips.push(`Ưu tiên củng cố: ${weakNames.join(", ")}.`);
    else tips.push("Chưa có chuyên đề nào dưới 60% (hoặc chưa đủ dữ liệu). Làm thêm vài bài để kế hoạch sát hơn.");
    if (exam != null && exam >= 0) tips.push(exam === 0 ? "Hôm nay là ngày thi — chúc bạn bình tĩnh và tự tin!" : `Còn ${exam} ngày đến kỳ thi; kế hoạch dừng trước ngày thi để bạn nghỉ ngơi.`);
    if (N >= 6) tips.push("Cứ khoảng 6 ngày có một đề thi thử để làm quen áp lực thời gian.");
    tips.push("Học đều mỗi ngày hiệu quả hơn học dồn một buổi.");

    return { v: 1, createdAt: Number(inp.now) || 0, horizonDays: N, startDate: today, days, tips: tips.slice(0, 5), source: "rules", mode: inp.horizon === "exam" ? "exam" : String(clamp(Math.floor(Number(inp.horizon)) || 14, 1, MAX_DAYS)), minutes: minutesPerDay };
  }

  /* =====================================================================
   * 2. Lớp AI: bản tóm tắt gửi đi + hợp nhất kết quả (kiểm tra lại ở client)
   * ===================================================================== */
  function buildSummary(inp, plan) {
    const profile = inp.profile || {};
    const exam = profile.examDate ? P.daysBetween(inp.today, profile.examDate) : null;
    const subjects = [];
    const keys = [...new Set(plan.days.flatMap((d) => d.tasks.map((t) => t.subject)).filter(Boolean))];
    const focus = keys.length ? keys : (profile.focusSubjects || []).length ? profile.focusSubjects : SUBJ_ORDER.filter((s) => (inp.topics || []).some((t) => t.subject === s));
    for (const key of focus.slice(0, 5)) {
      const ts = (inp.topics || []).filter((t) => t.subject === key);
      const weak = ts.filter((t) => classify(inp.stats && inp.stats[t.key]) === "weak").map((t) => t.topic);
      const strong = ts.filter((t) => classify(inp.stats && inp.stats[t.key]) === "strong").map((t) => t.topic);
      const seen = ts.map((t) => (inp.stats && inp.stats[t.key]) || null).filter(Boolean);
      const total = seen.reduce((s, x) => s + x.n, 0);
      const accuracy = total ? Math.round(seen.reduce((s, x) => s + x.accuracy * x.n, 0) / total) : null;
      subjects.push({ key, weakTopics: [...new Set(weak)].slice(0, 12), strongTopics: [...new Set(strong)].slice(0, 12), accuracy });
    }
    return {
      horizonDays: plan.horizonDays,
      examInDays: Number.isFinite(exam) && exam >= 0 ? Math.min(3650, exam) : null,
      minutesPerDay: plan.minutes,
      subjects,
      dueReview: Math.max(0, Math.min(100000, Math.floor(Number(inp.dueReview) || 0))),
    };
  }

  /** Hợp nhất kết quả AI vào kế hoạch luật. Mọi nhiệm vụ đều được kiểm tra lại với ngân hàng câu hỏi hiện có. */
  function mergeAiPlan(rules, ai, topics, profile) {
    if (!ai || ai.source !== "ai") return rules;
    const aiDays = new Map();
    for (const d of Array.isArray(ai.days) ? ai.days : []) {
      if (!isObj(d) || !Number.isInteger(d.day) || d.day < 0 || d.day >= rules.days.length || aiDays.has(d.day)) continue;
      const tasks = [];
      for (const t of Array.isArray(d.tasks) ? d.tasks.slice(0, 5) : []) {
        if (!isObj(t) || !KINDS.includes(t.kind)) continue;
        const subject = typeof t.subject === "string" && SUBJ[t.subject] !== undefined ? t.subject : "";
        const task = { kind: t.kind, subject, count: clamp(Math.round(Number(t.count)) || 0, 1, 60), minutes: clamp(Math.round(Number(t.minutes)) || 0, 5, 120), why: String(t.why || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 140), done: false };
        if (!task.count || !task.minutes) continue;
        if (t.kind === "practice" || t.kind === "exam") {
          if (!subject) continue;
        }
        if (t.kind === "practice") {
          const cands = topics.filter((x) => x.subject === subject && x.topic === t.topic);
          if (!cands.length) continue; // chuyên đề không có trong ngân hàng → bỏ
          const best = cands.find((x) => profile && profile.grade && x.grade === profile.grade) || cands.sort((a, b) => b.count - a.count)[0];
          task.grade = best.grade;
          task.topic = best.topic;
          task.count = Math.min(task.count, Math.max(3, best.count));
        }
        tasks.push(task);
      }
      if (tasks.length) aiDays.set(d.day, tasks);
    }
    if (!aiDays.size && !(Array.isArray(ai.tips) && ai.tips.length)) return rules;
    const days = rules.days.map((d, i) => ({ date: d.date, tasks: (aiDays.get(i) || d.tasks).map((t, j) => ({ ...t, id: `d${i}t${j}`, done: false })) }));
    const tips = (Array.isArray(ai.tips) ? ai.tips : []).map((x) => String(x).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 160)).filter(Boolean).slice(0, 5);
    return { ...rules, days, tips: tips.length ? tips : rules.tips, source: aiDays.size ? "ai" : rules.source };
  }

  /* =====================================================================
   * 3. Lưu trữ, làm sạch, liên kết
   * ===================================================================== */
  function topicIndex() {
    const m = new Map();
    P.allTopics().forEach((t) => m.set(`${t.subject}|${t.grade}|${t.topic}`, t));
    return m;
  }
  function cleanPlan(raw) {
    if (!isObj(raw) || !Array.isArray(raw.days) || !P.parseDay(raw.startDate)) return null;
    const days = [];
    for (const d of raw.days.slice(0, MAX_DAYS)) {
      if (!isObj(d) || !P.parseDay(d.date)) continue;
      const tasks = [];
      for (const t of (Array.isArray(d.tasks) ? d.tasks : []).slice(0, 8)) {
        if (!isObj(t) || !KINDS.includes(t.kind)) continue;
        const subject = SUBJ[t.subject] !== undefined ? t.subject : "";
        const task = {
          id: String(t.id || "").replace(/[^\w-]/g, "").slice(0, 24) || `t${tasks.length}`,
          kind: t.kind, subject,
          count: clamp(Math.round(Number(t.count)) || 1, 1, 60),
          minutes: clamp(Math.round(Number(t.minutes)) || 5, 1, 240),
          why: String(t.why || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 200),
          done: !!t.done,
        };
        if (t.kind === "practice") {
          if (!subject || ![10, 11, 12].includes(Number(t.grade)) || typeof t.topic !== "string") continue;
          task.grade = Number(t.grade);
          task.topic = t.topic.slice(0, 120);
        }
        tasks.push(task);
      }
      days.push({ date: d.date, tasks });
    }
    if (!days.length) return null;
    return {
      v: 1, createdAt: Number(raw.createdAt) || 0, horizonDays: days.length, startDate: raw.startDate, days,
      tips: (Array.isArray(raw.tips) ? raw.tips : []).map((x) => String(x).slice(0, 200)).slice(0, 5),
      source: raw.source === "ai" ? "ai" : "rules", mode: ["exam", "7", "14", "30"].includes(String(raw.mode)) ? String(raw.mode) : "14",
      minutes: clamp(Math.round(Number(raw.minutes)) || 30, 10, 240),
    };
  }
  const load = () => cleanPlan(P.read(planKey(), null));
  const save = (plan) => P.write(planKey(), plan);

  /** Liên kết của nhiệm vụ. Chuyên đề không còn trong ngân hàng → về trang ngân hàng của môn (không bao giờ sinh liên kết hỏng). */
  function taskHref(t, idx) {
    switch (t.kind) {
      case "practice": {
        const index = idx || topicIndex();
        return index.has(`${t.subject}|${t.grade}|${t.topic}`) ? P.practiceHref(t.subject, t.grade, t.topic) : SUBJ[t.subject] !== undefined ? `#/bank/${t.subject}` : "#/bank";
      }
      case "review": return "#/review";
      case "mistakes": return "#/mistakes";
      case "flashcards": return "#/flashcards";
      default: return "#/exams";
    }
  }
  const taskTitle = (t) => (t.kind === "practice" ? t.topic : KIND_LABEL[t.kind] + (t.kind === "exam" && t.subject && SUBJ[t.subject] ? ` · ${SUBJ[t.subject].label}` : ""));

  /* =====================================================================
   * 4. Tự phát hiện hoàn thành
   * ===================================================================== */
  function attemptsOn(date) {
    return App.Store.list().filter((a) => a && a.createdAt && P.dayKey(new Date(a.createdAt)) === date);
  }
  function detectDone(t, date, today, attempts) {
    const list = attempts || attemptsOn(date);
    if (t.kind === "practice") {
      let n = 0;
      for (const a of list) {
        const ans = isObj(a.answers) ? a.answers : {};
        for (const qid of Object.keys(ans)) {
          const q = App.bankById.get(qid);
          if (q && q.subject === t.subject && q.grade === t.grade && q.topic === t.topic) n += 1;
        }
      }
      return n >= Math.max(1, Math.ceil(t.count * 0.6));
    }
    if (t.kind === "review") return list.some((a) => a.practice && a.practice.spacedReview && isObj(a.answers) && Object.keys(a.answers).length > 0);
    if (t.kind === "mistakes") return list.some((a) => a.practice && a.practice.mistakes && isObj(a.answers) && Object.keys(a.answers).length > 0);
    if (t.kind === "exam") return list.some((a) => a.type === "exam");
    if (t.kind === "flashcards") {
      if (date !== today || !P.Cards) return false;
      const d = P.Cards.load().daily;
      return d.day === today && d.new + d.review > 0;
    }
    return false;
  }
  /** Cập nhật cờ done cho các ngày đã tới (không đụng ngày tương lai). Trả về true nếu có thay đổi. */
  function autoDetect(plan) {
    const today = P.dayKey();
    let changed = false;
    for (const d of plan.days) {
      if (d.date > today) continue;
      const attempts = attemptsOn(d.date);
      for (const t of d.tasks) {
        if (!t.done && detectDone(t, d.date, today, attempts)) {
          t.done = true;
          changed = true;
        }
      }
    }
    return changed;
  }

  /* =====================================================================
   * 5. Thu thập dữ liệu thật (ở máy) cho bộ lập kế hoạch
   * ===================================================================== */
  const withTimeout = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);
  async function gather(mode, minutes) {
    const profile = P.Profile.get() || {};
    const stats = {};
    const ts = P.topicStats();
    Object.keys(ts).forEach((k) => (stats[k] = { n: ts[k].n, accuracy: ts[k].accuracy }));
    let dueReview = 0;
    let dueKind = "mistakes";
    try {
      const A = window.Analytics;
      if (A && A.isEnabled && A.isEnabled()) {
        const ids = await withTimeout(A.getDueReview({ limit: 30 }), 4000);
        const n = (Array.isArray(ids) ? ids : []).filter((id) => App.bankById.has(id)).length;
        if (n) {
          dueReview = n;
          dueKind = "due";
        }
      }
    } catch {
      /* mất mạng: dùng số câu sai */
    }
    if (!dueReview) dueReview = P.Mistakes.unmastered().length;
    const exams = [];
    try {
      for (const e of (typeof mockExams !== "undefined" ? mockExams : [])) exams.push({ examId: e.examId, title: String(e.title || ""), subject: e.subject, questions: (e.questions || []).length });
    } catch {
      /* không có đề thi: bỏ qua */
    }
    return {
      today: P.dayKey(), now: Date.now(), horizon: mode === "exam" ? "exam" : Number(mode), minutesPerDay: minutes,
      profile: { grade: profile.grade || null, focusSubjects: profile.focusSubjects || [], examDate: profile.examDate || null, dailyGoal: profile.dailyGoal || 20 },
      topics: P.allTopics(), stats, dueReview, dueKind, cardsDue: P.Cards ? P.Cards.counts().due : 0, exams,
    };
  }

  /* =====================================================================
   * 6. Giao diện
   * ===================================================================== */
  const WD = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const dateLabel = (key) => {
    const d = P.parseDay(key);
    return d ? `${WD[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}` : key;
  };
  const crumbs = `<nav aria-label="Breadcrumb" class="p7-crumbs"><a href="#/">Trang chủ</a><span aria-hidden="true">/</span><span aria-current="page">Kế hoạch học</span></nav>`;
  const ui = { busy: false, mode: "14", minutes: 30, notice: "" };

  const subjChip = (key) => (SUBJ[key] ? `<span class="p7-chip-subj ${SUBJ[key].badge}">${esc(SUBJ[key].label)}</span>` : "");

  function ringSvg(done, total) {
    const C = 2 * Math.PI * 34;
    const pct = total ? Math.min(1, done / total) : 0;
    return `<svg class="p7-ring" viewBox="0 0 80 80" role="img" aria-label="Tuần này: hoàn thành ${done} trên ${total} nhiệm vụ"><circle cx="40" cy="40" r="34" class="p7-ring-bg"/><circle cx="40" cy="40" r="34" class="p7-ring-fg${pct >= 1 ? " is-done" : ""}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}" transform="rotate(-90 40 40)"/></svg>`;
  }

  /** Tuần hiện tại = 7 ngày bắt đầu từ thứ Hai gần nhất (giờ địa phương). */
  function weekRange(today) {
    const d = P.parseDay(today);
    const back = (d.getDay() + 6) % 7;
    const start = P.shiftDay(today, -back);
    return [start, P.shiftDay(start, 6)];
  }
  function weekProgress(plan) {
    const [a, b] = weekRange(P.dayKey());
    let done = 0;
    let total = 0;
    for (const d of plan.days) {
      if (d.date < a || d.date > b) continue;
      d.tasks.forEach((t) => {
        total += 1;
        if (t.done) done += 1;
      });
    }
    return { done, total };
  }

  function taskHtml(t, date, idx, today, isLastDay) {
    const href = taskHref(t, idx);
    const canMove = !t.done && !(date >= today && isLastDay);
    return `<li class="p7pl-task${t.done ? " is-done" : ""}" data-task="${esc(t.id)}" data-date="${esc(date)}">
      <label class="p7pl-check"><input type="checkbox" data-p7pl="toggle" ${t.done ? "checked" : ""} aria-label="Đã xong: ${esc(taskTitle(t))}"/><span aria-hidden="true">${ICON.check}</span></label>
      <div class="p7pl-body">
        <p class="p7pl-title">${t.subject ? subjChip(t.subject) + " " : ""}<a href="${esc(href)}">${esc(taskTitle(t))}</a>${t.kind === "practice" ? ` <span class="p7-muted">· Lớp ${t.grade}</span>` : ""}</p>
        <p class="p7pl-meta"><span class="p7-tag">${t.count} ${t.kind === "flashcards" ? "thẻ" : "câu"}</span> <span class="p7-tag">~${t.minutes} phút</span></p>
        ${t.why ? `<p class="p7-muted p7pl-why">${esc(t.why)}</p>` : ""}
      </div>
      <div class="p7pl-acts">
        ${canMove ? `<button type="button" class="btn btn-ghost btn-sm" data-p7pl="move" aria-label="Dời nhiệm vụ ${esc(taskTitle(t))} sang ngày kế tiếp">Dời</button>` : ""}
        <button type="button" class="btn btn-ghost btn-sm" data-p7pl="drop" aria-label="Bỏ nhiệm vụ ${esc(taskTitle(t))}">Bỏ</button>
      </div>
    </li>`;
  }

  function dayHtml(d, i, plan, idx, today) {
    const isToday = d.date === today;
    const past = d.date < today;
    const done = d.tasks.filter((t) => t.done).length;
    const last = i === plan.days.length - 1;
    return `<li class="p7pl-day${isToday ? " is-today" : ""}${past ? " is-past" : ""}" id="p7pl-day-${esc(d.date)}" ${isToday ? 'aria-current="date"' : ""}>
      <div class="p7pl-dayhead"><h3 class="p7pl-daytitle">${esc(dateLabel(d.date))}${isToday ? ' <span class="p7-tag p7-tag-ok">Hôm nay</span>' : ""}</h3>
        <span class="p7-muted">${d.tasks.length ? `${done}/${d.tasks.length} xong` : "Nghỉ ngơi"}</span></div>
      ${d.tasks.length ? `<ul class="p7pl-tasks">${d.tasks.map((t) => taskHtml(t, d.date, idx, today, last)).join("")}</ul>` : `<p class="p7-muted">Không có nhiệm vụ — nghỉ ngơi cũng là một phần của kế hoạch.</p>`}
    </li>`;
  }

  function todayBlock(plan, idx, today) {
    const d = plan.days.find((x) => x.date === today);
    if (!d) return "";
    const left = d.tasks.filter((t) => !t.done);
    return `<section class="p7-card p7pl-today" id="p7pl-today" aria-labelledby="p7pl-today-t" tabindex="-1">
      <h2 id="p7pl-today-t" class="p7-h2">Hôm nay làm gì?</h2>
      ${!d.tasks.length ? '<p class="p7-muted">Hôm nay không có nhiệm vụ — nghỉ ngơi nhé.</p>' : left.length ? `<ul class="p7pl-tasks">${left.map((t) => taskHtml(t, d.date, idx, today, plan.days[plan.days.length - 1] === d)).join("")}</ul>` : '<p class="p7-muted">Bạn đã hoàn thành mọi nhiệm vụ hôm nay. Tuyệt vời!</p>'}
    </section>`;
  }

  function setupForm(plan) {
    const profile = P.Profile.get() || {};
    const hasExam = !!profile.examDate && P.daysBetween(P.dayKey(), profile.examDate) >= 1;
    const modes = [["7", "7 ngày"], ["14", "14 ngày"], ["30", "30 ngày"], ["exam", "Đến ngày thi"]];
    if (ui.mode === "exam" && !hasExam) ui.mode = "14";
    return `<form class="p7-card p7pl-form" id="p7pl-form" aria-labelledby="p7pl-form-t">
      <h2 id="p7pl-form-t" class="p7-h2">${plan ? "Tạo lại kế hoạch" : "Tạo kế hoạch học"}</h2>
      <fieldset class="p7-fieldset"><legend class="p7-label">Kế hoạch dài bao lâu?</legend><div class="p7-choices">
        ${modes.map(([v, l]) => `<label class="p7-choice"><input type="radio" name="mode" value="${v}" ${ui.mode === v ? "checked" : ""} ${v === "exam" && !hasExam ? "disabled" : ""}/><span>${l}</span></label>`).join("")}
      </div>${hasExam ? "" : '<p class="p7-muted">“Đến ngày thi” cần ngày thi: đặt trong <a href="#/profile">Thành tích → Cá nhân hóa</a>.</p>'}</fieldset>
      <fieldset class="p7-fieldset"><legend class="p7-label">Bạn học được bao nhiêu phút mỗi ngày?</legend><div class="p7-choices">
        ${[15, 30, 45, 60, 90].map((m) => `<label class="p7-choice"><input type="radio" name="minutes" value="${m}" ${ui.minutes === m ? "checked" : ""}/><span>${m} phút</span></label>`).join("")}
      </div></fieldset>
      <p class="p7-muted">Kế hoạch dựa trên độ chính xác theo chuyên đề, số câu cần ôn và hồ sơ của bạn (môn trọng tâm, mục tiêu ngày, ngày thi). ${profile.focusSubjects && profile.focusSubjects.length ? "" : 'Chưa chọn môn trọng tâm nên mình lên kế hoạch cho mọi môn — <a href="#/profile">cá nhân hóa</a> để sát hơn.'}</p>
      <div class="p7-actions p7-left"><button type="submit" class="btn btn-primary" ${ui.busy ? "disabled" : ""}>${ICON.calendar}${plan ? "Tạo lại" : "Tạo kế hoạch"}</button>${plan ? '<button type="button" class="btn btn-ghost" data-p7pl="cancel-form">Hủy</button>' : ""}</div>
    </form>`;
  }

  function render(focusSel) {
    if (document.body.dataset.view !== "plan") return;
    const plan = load();
    const today = P.dayKey();
    let html = `<section class="p7-page p7pl-page">${crumbs}<h1 class="p7-h1" tabindex="-1">Kế hoạch học</h1>`;
    if (!plan) {
      html += `<p class="p7-muted p7-lead">Chia nhỏ việc ôn thi thành nhiệm vụ từng ngày — ưu tiên chuyên đề bạn còn yếu. Mọi thứ tính ngay trên máy của bạn; AI chỉ là tùy chọn.</p>${setupForm(null)}`;
    } else {
      if (autoDetect(plan)) save(plan);
      const idx = topicIndex();
      const wp = weekProgress(plan);
      const total = plan.days.reduce((n, d) => n + d.tasks.length, 0);
      const done = plan.days.reduce((n, d) => n + d.tasks.filter((t) => t.done).length, 0);
      const ended = plan.days[plan.days.length - 1].date < today;
      html += `<div class="p7pl-top">
        <div class="p7pl-ringbox">${ringSvg(wp.done, wp.total)}<div><p class="p7-h3">Tuần này</p><p class="p7-big"><b>${wp.done}</b> / ${wp.total} <span class="p7-muted">nhiệm vụ</span></p><p class="p7-muted">Cả kế hoạch: ${done}/${total}</p></div></div>
        <div class="p7pl-topacts">
          <button type="button" class="btn btn-primary" data-p7pl="goto-today">${ICON.target}Hôm nay làm gì</button>
          <button type="button" class="btn btn-secondary" data-p7pl="ai" ${ui.busy ? "disabled aria-busy=\"true\"" : ""}>${ui.busy ? "Đang nhờ AI…" : "Viết lại kế hoạch bằng AI"}</button>
          <button type="button" class="btn btn-ghost" data-p7pl="regen">Tạo lại kế hoạch</button>
        </div></div>
        <p class="p7-note-info">Gợi ý từ dữ liệu của bạn — AI có thể sai. Nguồn kế hoạch hiện tại: <b>${plan.source === "ai" ? "AI (đã kiểm tra lại)" : "luật theo dữ liệu của bạn"}</b>. Kế hoạch lưu trên thiết bị này; tự đồng bộ khi đăng nhập.</p>
        <div id="p7pl-form-slot"></div>
        ${ended ? `<p class="p7-err" role="status">Kế hoạch đã kết thúc. Hãy tạo kế hoạch mới.</p>` : ""}
        ${plan.tips.length ? `<section class="p7-card p7pl-tips" aria-labelledby="p7pl-tips-t"><h2 id="p7pl-tips-t" class="p7-h3">Lời khuyên</h2><ul>${plan.tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
        ${todayBlock(plan, idx, today)}
        <h2 class="p7-h2 p7pl-tl">Lộ trình ${plan.horizonDays} ngày</h2>
        <ol class="p7pl-days">${plan.days.map((d, i) => dayHtml(d, i, plan, idx, today)).join("")}</ol>`;
    }
    html += `<div class="p7-sr" id="p7pl-live" role="status" aria-live="polite">${esc(ui.notice)}</div></section>`;
    App.view.innerHTML = html;
    ui.notice = "";
    if (focusSel) {
      const el = App.view.querySelector(focusSel);
      if (el) el.focus();
    }
  }
  const say = (msg) => {
    ui.notice = msg;
    const live = document.getElementById("p7pl-live");
    if (live) live.textContent = msg;
  };

  async function createPlan() {
    const form = document.getElementById("p7pl-form");
    if (!form || ui.busy) return;
    ui.mode = (form.querySelector("input[name=mode]:checked") || {}).value || "14";
    ui.minutes = Number((form.querySelector("input[name=minutes]:checked") || {}).value) || 30;
    ui.busy = true;
    try {
      const inp = await gather(ui.mode, ui.minutes);
      if (!inp.topics.length) {
        App.toast("Chưa có chuyên đề nào trong ngân hàng để lên kế hoạch.", "error");
        return;
      }
      const plan = buildPlan(inp);
      if (!save(plan)) App.toast("Bộ nhớ thiết bị đã đầy nên chưa lưu được kế hoạch.", "error");
      ui.notice = "Đã tạo kế hoạch học.";
      App.toast("Đã tạo kế hoạch học", "success");
    } finally {
      ui.busy = false;
      render("#p7pl-today, .p7-h1");
    }
  }

  async function askAi() {
    const plan = load();
    if (!plan || ui.busy) return;
    ui.busy = true;
    render('[data-p7pl="ai"]');
    try {
      const inp = await gather(plan.mode === "exam" ? "exam" : plan.mode, plan.minutes);
      const rules = buildPlan(inp);
      const body = buildSummary(inp, rules);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      let res;
      try {
        res = await fetch("/api/ai-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
      } finally {
        clearTimeout(timer);
      }
      if (res.status === 404 || res.status === 405) throw Object.assign(new Error("na"), { friendly: "Máy chủ AI chưa sẵn sàng (cần chạy trên Next.js). Mình giữ kế hoạch theo luật." });
      if (res.status === 429) throw Object.assign(new Error("429"), { friendly: "Bạn thao tác hơi nhanh. Đợi một lát rồi thử lại nhé." });
      let data = null;
      try {
        data = await res.json();
      } catch {
        /* xử lý bên dưới */
      }
      if (!res.ok || !data) throw Object.assign(new Error("bad"), { friendly: "AI tạm thời chưa trả lời được. Mình giữ kế hoạch theo luật." });
      if (data.source !== "ai") {
        const why = data.reason === "missing-key" ? "Máy chủ chưa bật AI (thiếu khóa)." : "AI chưa trả về kế hoạch dùng được.";
        throw Object.assign(new Error("rules"), { friendly: `${why} Mình giữ kế hoạch theo luật.` });
      }
      const merged = mergeAiPlan({ ...rules, minutes: plan.minutes, mode: plan.mode }, data, inp.topics, inp.profile);
      if (merged.source !== "ai") throw Object.assign(new Error("empty"), { friendly: "AI chỉ gợi ý được lời khuyên, chưa có nhiệm vụ hợp lệ. Mình giữ kế hoạch theo luật." });
      save({ ...merged, createdAt: Date.now() });
      ui.notice = "Đã viết lại kế hoạch bằng AI. AI có thể sai, hãy kiểm tra lại.";
      App.toast("Đã viết lại kế hoạch bằng AI — nhớ kiểm tra lại nhé", "success");
    } catch (e) {
      const msg = e && e.friendly ? e.friendly : e && e.name === "AbortError" ? "AI trả lời quá lâu. Mình giữ kế hoạch theo luật." : "Không kết nối được AI. Mình giữ kế hoạch theo luật.";
      ui.notice = msg;
      App.toast(msg, "info");
    } finally {
      ui.busy = false;
      render('[data-p7pl="ai"]');
    }
  }

  function mutate(taskId, date, fn, focusSel) {
    const plan = load();
    if (!plan) return;
    const day = plan.days.find((d) => d.date === date);
    if (!day) return;
    const i = day.tasks.findIndex((t) => t.id === taskId);
    if (i < 0) return;
    fn(plan, day, i);
    save(plan);
    render(focusSel);
  }

  function onClick(e) {
    const b = e.target.closest && e.target.closest("[data-p7pl]");
    if (!b || document.body.dataset.view !== "plan") return;
    const act = b.dataset.p7pl;
    const li = b.closest("[data-task]");
    if (act === "goto-today") {
      const el = document.getElementById("p7pl-today") || document.querySelector(".p7pl-day.is-today");
      if (el) {
        el.scrollIntoView({ behavior: P.reduced() ? "auto" : "smooth", block: "start" });
        el.focus({ preventScroll: true });
      } else App.toast("Hôm nay không nằm trong kế hoạch này.", "info");
    } else if (act === "ai") askAi();
    else if (act === "regen") {
      const slot = document.getElementById("p7pl-form-slot");
      if (slot) {
        slot.innerHTML = `<div class="p7-card p7pl-confirm" role="alertdialog" aria-labelledby="p7pl-cf-t"><h2 id="p7pl-cf-t" class="p7-h2">Tạo lại kế hoạch?</h2><p class="p7-muted">Kế hoạch hiện tại và các nhiệm vụ đã tick sẽ bị thay bằng kế hoạch mới.</p>${setupForm(load())}</div>`;
        const f = slot.querySelector("input[name=mode]:checked");
        if (f) f.focus();
      }
    } else if (act === "cancel-form") {
      const slot = document.getElementById("p7pl-form-slot");
      if (slot) slot.innerHTML = "";
      const r = document.querySelector('[data-p7pl="regen"]');
      if (r) r.focus();
    } else if (act === "drop" && li) {
      mutate(li.dataset.task, li.dataset.date, (plan, day, i) => day.tasks.splice(i, 1), ".p7pl-page .p7-h1");
      say("Đã bỏ nhiệm vụ.");
    } else if (act === "move" && li) {
      const today = P.dayKey();
      mutate(
        li.dataset.task, li.dataset.date,
        (plan, day, i) => {
          const from = plan.days.indexOf(day);
          const target = plan.days.find((d, k) => k > from && d.date > today) || (day.date < today ? plan.days.find((d) => d.date >= today) : null);
          if (!target) return;
          const [t] = day.tasks.splice(i, 1);
          t.id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
          target.tasks.push(t);
        },
        ".p7pl-page .p7-h1"
      );
      say("Đã dời nhiệm vụ sang ngày kế tiếp.");
    }
  }
  function onChange(e) {
    const c = e.target;
    if (!c || !c.matches || !c.matches('input[data-p7pl="toggle"]') || document.body.dataset.view !== "plan") return;
    const li = c.closest("[data-task]");
    if (!li) return;
    const checked = c.checked;
    mutate(li.dataset.task, li.dataset.date, (plan, day, i) => (day.tasks[i].done = checked), `[data-task="${li.dataset.task}"] input`);
    say(checked ? "Đã đánh dấu hoàn thành." : "Đã bỏ đánh dấu.");
  }
  function onSubmit(e) {
    if (!e.target || e.target.id !== "p7pl-form") return;
    e.preventDefault();
    createPlan();
  }
  if (!window.__p7plBound) {
    window.__p7plBound = true;
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("submit", onSubmit);
  }

  /* ---------- Thẻ "Kế hoạch hôm nay" cho bảng Hôm nay (today.js gọi LabPlan.fillToday) ---------- */
  function fillToday(host) {
    if (!host) return;
    const plan = load();
    if (!plan) return;
    if (autoDetect(plan)) save(plan);
    const today = P.dayKey();
    const d = plan.days.find((x) => x.date === today);
    const idx = topicIndex();
    host.hidden = false;
    if (!d) {
      host.innerHTML = `<h3 class="p7-h3">Kế hoạch học</h3><p class="p7-muted">${plan.days[plan.days.length - 1].date < today ? "Kế hoạch đã kết thúc." : "Hôm nay không nằm trong kế hoạch."}</p><a class="btn btn-secondary btn-sm" href="#/plan">Mở kế hoạch</a>`;
      return;
    }
    const left = d.tasks.filter((t) => !t.done);
    host.innerHTML = `<h3 class="p7-h3">Kế hoạch hôm nay</h3>
      <p class="p7-big"><b>${d.tasks.length - left.length}</b> / ${d.tasks.length} <span class="p7-muted">nhiệm vụ</span></p>
      ${left.length ? `<ul class="p7pl-mini">${left.slice(0, 3).map((t) => `<li>${t.subject ? subjChip(t.subject) + " " : ""}<a href="${esc(taskHref(t, idx))}">${esc(taskTitle(t))}</a> <span class="p7-muted">· ${t.count} ${t.kind === "flashcards" ? "thẻ" : "câu"}</span></li>`).join("")}</ul>` : `<p class="p7-muted">${d.tasks.length ? "Đã xong mọi nhiệm vụ hôm nay!" : "Hôm nay nghỉ ngơi."}</p>`}
      <a class="btn btn-secondary btn-sm" href="#/plan">Xem kế hoạch</a>`;
  }

  window.LabPlan = { buildPlan, buildSummary, mergeAiPlan, cleanPlan, taskHref, detectDone, classify, load, save, fillToday, weekRange, KINDS, planKey };
  window.LabFeatures = Object.assign(window.LabFeatures || {}, {
    plan() {
      const plan = load();
      if (plan) {
        ui.mode = plan.mode;
        ui.minutes = plan.minutes;
      }
      render();
    },
  });
})();

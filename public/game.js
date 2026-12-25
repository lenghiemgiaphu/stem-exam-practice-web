/* Gamification: streak, XP, level and badges (#/profile). Loaded after app.js. */
(() => {
  const App = window.LabApp;
  if (!App) return;
  const { $, view, esc, toast, bankById } = App;

  const uid = () => (typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest");
  const KEY = () => `labluyen_game_${uid()}`;

  const LEVEL_BASE = 60;
  const FREEZE_MAX = 2; // số "băng giữ chuỗi" tối đa được giữ
  const FREEZE_EVERY = 7; // nhận 1 băng mỗi khi chuỗi đạt bội số của 7
  const levelFloor = (level) => LEVEL_BASE * (level - 1) ** 2;
  const levelOf = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / LEVEL_BASE)) + 1;
  const LEVEL_TITLES = [
    "Tân binh phòng thí nghiệm", "Thực tập sinh", "Trợ lý nghiên cứu", "Nhà thực nghiệm", "Nhà khoa học trẻ",
    "Chuyên gia", "Giáo sư", "Viện sĩ", "Nhà tiên phong", "Huyền thoại khoa học",
  ];
  const titleOf = (level) => LEVEL_TITLES[Math.min(Math.floor((level - 1) / 2), LEVEL_TITLES.length - 1)];

  const dayKey = (d = new Date()) => {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const shiftDay = (key, delta) => {
    const [y, m, d] = key.split("-").map(Number);
    return dayKey(new Date(y, m - 1, d + delta));
  };

  const blank = () => ({
    xp: 0,
    streak: { current: 0, best: 0, lastDay: null },
    days: [],
    badges: {},
    stats: { attempts: 0, exams: 0, questions: 0, correct: 0, perfect: 0, ai: 0, liveGames: 0, liveWins: 0, livePodium: 0, bestLiveStreak: 0, subjects: [], night: 0, early: 0, questDays: 0, mastered: 0, masteredIds: [], examsBuilt: 0, cardsReviewed: 0 },
    log: [],
    liveAwarded: [],
    // P7·M3.1 — trường mới (state cũ không có chúng vẫn nạp được vì load() trộn với blank()).
    quests: { day: "", items: [], bonusClaimed: false },
    freezes: 0,
    weekly: { week: "", xp: 0, questions: 0, correct: 0 },
    lastWeekly: { week: "", xp: 0, questions: 0, correct: 0 },
    seenEvents: [],
  });

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY()) || "null");
      if (!raw) return blank();
      const base = blank();
      const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
      const merged = { ...base, ...raw, streak: { ...base.streak, ...raw.streak }, stats: { ...base.stats, ...raw.stats } };
      merged.quests = { ...base.quests, ...(raw.quests && typeof raw.quests === "object" ? raw.quests : {}) };
      if (!Array.isArray(merged.quests.items)) merged.quests.items = [];
      merged.weekly = { ...base.weekly, ...(raw.weekly && typeof raw.weekly === "object" ? raw.weekly : {}) };
      merged.lastWeekly = { ...base.lastWeekly, ...(raw.lastWeekly && typeof raw.lastWeekly === "object" ? raw.lastWeekly : {}) };
      merged.freezes = Math.max(0, Math.min(FREEZE_MAX, num(raw.freezes)));
      if (!Array.isArray(merged.seenEvents)) merged.seenEvents = [];
      if (!Array.isArray(merged.stats.masteredIds)) merged.stats.masteredIds = [];
      return merged;
    } catch {
      return blank();
    }
  }
  /* Bộ đếm theo thiết bị: mỗi máy chỉ tăng ô của mình trong `by`, nên sync.js cộng được điểm của nhiều máy
   * mà không mất và không đếm hai lần. Ô "_" là điểm có từ trước khi tách theo thiết bị. */
  const COUNTERS = ["attempts", "exams", "questions", "correct", "perfect", "ai", "liveGames", "liveWins", "livePodium", "night", "early", "examsBuilt", "cardsReviewed"];
  function deviceId() {
    let id = localStorage.getItem("labluyen_device_id");
    if (!/^d[a-z0-9]{8,24}$/.test(id || "")) {
      id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem("labluyen_device_id", id);
    }
    return id;
  }
  function tally(now, prev, oldBy, fields) {
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const by = {};
    Object.keys(oldBy || {}).forEach((d) => (by[d] = { ...oldBy[d] }));
    const add = (d, f, x) => { if (x > 0) (by[d] = by[d] || {})[f] = n(by[d][f]) + x; };
    fields.forEach((f) => {
      add("_", f, n(prev[f]) - Object.values(by).reduce((s, row) => s + n(row[f]), 0));
      add(deviceId(), f, n(now[f]) - n(prev[f]));
    });
    return by;
  }
  function countByDevice(state) {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY()) || "null"); } catch { /* bản lưu hỏng: coi như chưa có */ }
    const prev = raw || {};
    state.by = tally({ ...state.stats, xp: state.xp }, { ...prev.stats, xp: prev.xp }, prev.by, ["xp", ...COUNTERS]);
    const pw = prev.weekly && prev.weekly.week === state.weekly.week ? prev.weekly : {};
    state.weekly = { ...state.weekly, by: tally(state.weekly, pw, pw.by, ["xp", "questions", "correct"]) };
  }
  const save = (state) => {
    try {
      countByDevice(state);
      localStorage.setItem(KEY(), JSON.stringify(state));
    } catch {
      /* storage full: progress simply is not persisted */
    }
  };

  const BADGES = [
    { id: "first-step", name: "Bước đầu tiên", icon: "fa-seedling", tone: "emerald", desc: "Hoàn thành bài luyện tập hoặc bài thi đầu tiên.", check: (s) => s.stats.attempts >= 1 },
    { id: "streak-3", name: "Khởi động", icon: "fa-fire", tone: "amber", desc: "Duy trì chuỗi học 3 ngày liên tiếp.", check: (s) => s.streak.best >= 3, progress: (s) => [s.streak.best, 3] },
    { id: "streak-7", name: "Một tuần bền bỉ", icon: "fa-fire-flame-curved", tone: "orange", desc: "Duy trì chuỗi học 7 ngày liên tiếp.", check: (s) => s.streak.best >= 7, progress: (s) => [s.streak.best, 7] },
    { id: "streak-30", name: "Thói quen thép", icon: "fa-medal", tone: "rose", desc: "Duy trì chuỗi học 30 ngày liên tiếp.", check: (s) => s.streak.best >= 30, progress: (s) => [s.streak.best, 30] },
    { id: "correct-50", name: "Chính xác 50", icon: "fa-bullseye", tone: "sky", desc: "Trả lời đúng 50 câu hỏi.", check: (s) => s.stats.correct >= 50, progress: (s) => [s.stats.correct, 50] },
    { id: "correct-300", name: "Cỗ máy kiến thức", icon: "fa-brain", tone: "indigo", desc: "Trả lời đúng 300 câu hỏi.", check: (s) => s.stats.correct >= 300, progress: (s) => [s.stats.correct, 300] },
    { id: "perfect", name: "Điểm tuyệt đối", icon: "fa-star", tone: "amber", desc: "Đạt 10/10 trong một bài có từ 5 câu trở lên.", check: (s) => s.stats.perfect >= 1 },
    { id: "exam-3", name: "Chiến binh phòng thi", icon: "fa-file-pen", tone: "violet", desc: "Hoàn thành 3 đề thi thử.", check: (s) => s.stats.exams >= 3, progress: (s) => [s.stats.exams, 3] },
    { id: "all-subjects", name: "Tam giác khoa học", icon: "fa-atom", tone: "teal", desc: "Luyện tập cả Vật lí, Hóa học và Sinh học.", check: (s) => ["Physics", "Chemistry", "Biology"].every((x) => s.stats.subjects.includes(x)), progress: (s) => [["Physics", "Chemistry", "Biology"].filter((x) => s.stats.subjects.includes(x)).length, 3] },
    { id: "ai-quiz", name: "Bạn của AI", icon: "fa-wand-magic-sparkles", tone: "violet", desc: "Hoàn thành một bộ quiz do AI tạo.", check: (s) => s.stats.ai >= 1 },
    { id: "level-5", name: "Nhà khoa học trẻ", icon: "fa-flask-vial", tone: "sky", desc: "Đạt cấp độ 5.", check: (s) => levelOf(s.xp) >= 5, progress: (s) => [levelOf(s.xp), 5] },
    { id: "level-10", name: "Bậc thầy", icon: "fa-crown", tone: "amber", desc: "Đạt cấp độ 10.", check: (s) => levelOf(s.xp) >= 10, progress: (s) => [levelOf(s.xp), 10] },
    { id: "live-player", name: "Lên sàn đấu", icon: "fa-gamepad", tone: "rose", desc: "Tham gia một trận đấu trắc nghiệm trực tiếp.", check: (s) => s.stats.liveGames >= 1 },
    { id: "live-podium", name: "Đứng trên bục", icon: "fa-trophy", tone: "orange", desc: "Vào top 3 của một trận đấu trực tiếp.", check: (s) => s.stats.livePodium >= 1 },
    { id: "live-champion", name: "Quán quân", icon: "fa-chess-king", tone: "amber", desc: "Giành hạng nhất trong một trận đấu trực tiếp.", check: (s) => s.stats.liveWins >= 1 },
    { id: "live-streak", name: "Chuỗi bất bại", icon: "fa-bolt", tone: "indigo", desc: "Trả lời đúng liên tiếp 5 câu trong trận đấu trực tiếp.", check: (s) => s.stats.bestLiveStreak >= 5, progress: (s) => [s.stats.bestLiveStreak, 5] },
    { id: "night-owl", name: "Cú đêm", icon: "fa-moon", tone: "indigo", desc: "Hoàn thành bài sau 22 giờ.", check: (s) => s.stats.night >= 1 },
    { id: "early-bird", name: "Chim sớm", icon: "fa-sun", tone: "amber", desc: "Hoàn thành bài trước 7 giờ sáng.", check: (s) => s.stats.early >= 1 },
    { id: "quest-7", name: "Nhiệm vụ đều đặn", icon: "fa-calendar-check", tone: "emerald", desc: "Hoàn thành cả 3 nhiệm vụ trong 7 ngày khác nhau.", check: (s) => s.stats.questDays >= 7, progress: (s) => [s.stats.questDays, 7] },
    { id: "mistakes-20", name: "Dọn sạch sổ tay", icon: "fa-list-check", tone: "teal", desc: "Chinh phục 20 câu trong sổ tay lỗi sai.", check: (s) => s.stats.mastered >= 20, progress: (s) => [s.stats.mastered, 20] },
    { id: "builder", name: "Người xây đề", icon: "fa-pen-to-square", tone: "violet", desc: "Tạo một đề thi của riêng bạn.", check: (s) => s.stats.examsBuilt >= 1 },
    { id: "cards-100", name: "Thợ ôn thẻ", icon: "fa-layer-group", tone: "sky", desc: "Ôn 100 thẻ ghi nhớ.", check: (s) => s.stats.cardsReviewed >= 100, progress: (s) => [s.stats.cardsReviewed, 100] },
  ];
  const TONES = {
    emerald: "bg-emerald-100 text-emerald-700", amber: "bg-amber-100 text-amber-700", orange: "bg-orange-100 text-orange-700",
    rose: "bg-rose-100 text-rose-700", sky: "bg-sky-100 text-sky-700", indigo: "bg-indigo-100 text-indigo-700",
    violet: "bg-violet-100 text-violet-700", teal: "bg-teal-100 text-teal-700",
  };

  const daysBetween = (fromKey, toKey) => {
    if (!fromKey) return NaN;
    const [y1, m1, d1] = fromKey.split("-").map(Number);
    const [y2, m2, d2] = toKey.split("-").map(Number);
    return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
  };

  // Trả về true nếu chuỗi được kéo dài (+1 ngày) — để cộng XP chuỗi. Bỏ lỡ đúng 1 ngày mà còn băng: tiêu 1 băng, chuỗi giữ nguyên
  // (không +1, không XP chuỗi, trả về false). Bỏ lỡ từ 2 ngày trở lên: mất chuỗi như cũ.
  function touchStreak(state) {
    const today = dayKey();
    const { streak } = state;
    if (streak.lastDay === today) return false;
    const gap = daysBetween(streak.lastDay, today);
    let extended = true;
    if (gap === 1) {
      streak.current += 1;
    } else if (gap === 2 && streak.current > 0 && state.freezes > 0) {
      state.freezes -= 1;
      state.__notice = { type: "froze", freezes: state.freezes, streak: streak.current };
      extended = false;
    } else {
      streak.current = 1;
    }
    streak.best = Math.max(streak.best, streak.current);
    streak.lastDay = today;
    state.days = [...new Set([...state.days, today])].slice(-60);
    if (extended && streak.current > 0 && streak.current % FREEZE_EVERY === 0 && state.freezes < FREEZE_MAX) {
      state.freezes += 1;
      state.__notice = { type: "freeze-earned", freezes: state.freezes, streak: streak.current };
    }
    return extended;
  }

  function currentStreak(state) {
    const today = dayKey();
    const { lastDay, current } = state.streak;
    if (lastDay === today || lastDay === shiftDay(today, -1)) return current;
    // Đã bỏ lỡ đúng 1 ngày nhưng còn băng: chuỗi vẫn được giữ nếu hôm nay bạn học.
    if (current > 0 && state.freezes > 0 && daysBetween(lastDay, today) === 2) return current;
    return 0;
  }

  /* ---------- P7·M3.1: tuần này / tuần trước ---------- */
  const weekKey = (key = dayKey()) => {
    const [y, m, d] = key.split("-").map(Number);
    return shiftDay(key, -((new Date(y, m - 1, d).getDay() + 6) % 7)); // Thứ 2 là đầu tuần
  };
  function rollWeek(state) {
    const cur = weekKey();
    if (state.weekly.week === cur) return;
    const prev = shiftDay(cur, -7);
    state.lastWeekly = state.weekly.week === prev ? { ...state.weekly } : { week: prev, xp: 0, questions: 0, correct: 0 };
    state.weekly = { week: cur, xp: 0, questions: 0, correct: 0 };
  }

  function finalize(state, items, label) {
    const before = levelOf(state.xp);
    const earned = items.reduce((sum, i) => sum + i.xp, 0);
    state.xp += earned;
    rollWeek(state);
    state.weekly.xp += earned;
    const after = levelOf(state.xp);

    const newBadges = [];
    BADGES.forEach((b) => {
      if (!state.badges[b.id] && b.check(state)) {
        state.badges[b.id] = Date.now();
        newBadges.push(b);
      }
    });
    if (earned > 0) state.log = [{ at: Date.now(), label, xp: earned }, ...state.log].slice(0, 20);
    const notice = state.__notice;
    delete state.__notice; // cờ tạm, không lưu
    save(state);
    renderChip();

    if (after > before) toast(`Lên cấp ${after}: ${titleOf(after)}`, "success");
    newBadges.forEach((b) => toast(`Huy hiệu mới: ${b.name}`, "success"));
    if (notice && notice.type === "froze") toast(`Bạn đã bỏ lỡ một ngày: dùng 1 băng để giữ chuỗi ${notice.streak} ngày (còn ${notice.freezes} băng).`, "info");
    if (notice && notice.type === "freeze-earned") toast(`Chuỗi ${notice.streak} ngày! Bạn nhận 1 băng giữ chuỗi (đang có ${notice.freezes}).`, "success");
    return {
      xp: earned,
      items,
      level: { from: before, to: after, title: titleOf(after) },
      badges: newBadges.map((b) => ({ id: b.id, name: b.name, icon: b.icon, tone: b.tone })),
      streak: currentStreak(state),
      totalXp: state.xp,
    };
  }

  /* ---------- P7·M3.1: nhiệm vụ hằng ngày ---------- */
  const hashStr = (str) => {
    let h = 2166136261;
    for (const ch of String(str)) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const mulberry = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const readKey = (k, fb) => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return v == null ? fb : v;
    } catch {
      return fb;
    }
  };
  function questCtx() {
    const prof = readKey(`labluyen_profile_${uid()}`, null) || {};
    const goal = [10, 20, 30].includes(Number(prof.dailyGoal)) ? Number(prof.dailyGoal) : 20;
    const focus = Array.isArray(prof.focusSubjects) ? prof.focusSubjects.filter((x) => typeof x === "string") : [];
    const mi = readKey(`labluyen_mistakes_${uid()}`, null);
    const open = mi && mi.items && typeof mi.items === "object" ? Object.values(mi.items).filter((it) => it && !it.mastered).length : 0;
    const ck = readKey(`labluyen_cards_${uid()}`, null);
    const today = dayKey();
    const dueCards = ck && ck.cards && typeof ck.cards === "object" ? Object.values(ck.cards).filter((c) => c && String(c.due || "") <= today).length : 0;
    return { goal, focus, open, dueCards };
  }
  const QUEST_TYPES = {
    answer: { xp: 20, make: (c) => ({ target: c.goal, title: `Trả lời ${c.goal} câu hỏi` }) },
    accuracy: { xp: 25, make: () => ({ target: 1, title: "Làm đúng từ 80% một bài có từ 5 câu" }) },
    mistakes: { xp: 20, ok: (c) => c.open >= 1, make: (c) => { const k = Math.min(5, c.open); return { target: k, title: `Ôn ${k} câu trong sổ tay lỗi sai` }; } },
    weak: { xp: 20, make: () => ({ target: 1, title: "Luyện một chuyên đề còn yếu (từ 5 câu)" }) },
    focus: { xp: 15, ok: (c) => c.focus.length > 0, make: () => ({ target: 1, title: "Hoàn thành một bài ở môn trọng tâm của bạn" }) },
    live: { xp: 25, make: () => ({ target: 1, title: "Tham gia một trận đấu trực tiếp" }) },
    cards: { xp: 15, ok: (c) => c.dueCards >= 1, make: (c) => { const k = Math.min(10, c.dueCards); return { target: k, title: `Ôn ${k} thẻ ghi nhớ đến hạn` }; } },
  };
  const QUEST_COUNT = 3;
  const QUEST_ALL_BONUS = 30;

  // Sinh xác định theo ngày + uid (cùng ngày, cùng dữ liệu → cùng 3 nhiệm vụ). Trả về true nếu vừa sinh mới.
  function ensureQuests(state) {
    const today = dayKey();
    if (state.quests.day === today && state.quests.items.length) return false;
    const c = questCtx();
    const pool = Object.keys(QUEST_TYPES).filter((id) => !QUEST_TYPES[id].ok || QUEST_TYPES[id].ok(c));
    const rnd = mulberry(hashStr(`${uid()}|${today}`));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.quests = {
      day: today,
      bonusClaimed: false,
      items: pool.slice(0, QUEST_COUNT).map((id) => ({ id, ...QUEST_TYPES[id].make(c), xp: QUEST_TYPES[id].xp, progress: 0, claimed: false })),
    };
    return true;
  }
  function questProgress(state, id, amount) {
    ensureQuests(state);
    const q = state.quests.items.find((x) => x.id === id);
    if (!q || q.claimed || !(amount > 0)) return;
    q.progress = Math.min(q.target, q.progress + Math.floor(amount));
  }
  // Mỗi sự kiện (theo mã) chỉ được tính một lần.
  function seenEvent(state, eid) {
    if (state.seenEvents.includes(eid)) return true;
    state.seenEvents = [...state.seenEvents, eid].slice(-40);
    return false;
  }
  // Chuyên đề chính của bài và độ chính xác TRƯỚC bài này (từ lịch sử) — để biết có phải "chuyên đề yếu".
  function weakTopicHit(attempt) {
    try {
      const count = {};
      (attempt.questionIds || []).forEach((id) => {
        const q = bankById.get(id);
        if (q && q.grade && !q.aiQuiz) count[`${q.subject}|${q.grade}|${q.topic}`] = (count[`${q.subject}|${q.grade}|${q.topic}`] || 0) + 1;
      });
      const main = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (!main) return false;
      let n = 0;
      let sum = 0;
      App.Store.list().forEach((a) => {
        if (!a || a.id === attempt.id) return;
        (a.questionIds || []).forEach((id) => {
          const q = bankById.get(id);
          if (!q || `${q.subject}|${q.grade}|${q.topic}` !== main) return;
          const g = App.gradeQuestion(q, (a.answers || {})[id]);
          if (g.answered) {
            n += 1;
            sum += g.fraction;
          }
        });
      });
      return n >= 3 && (sum / n) * 100 < 70;
    } catch {
      return false;
    }
  }
  function questsFromAttempt(state, attempt) {
    ensureQuests(state);
    if (seenEvent(state, `att:${attempt.id || attempt.createdAt}`)) return;
    const answered = Object.keys(attempt.answers || {}).length;
    questProgress(state, "answer", answered);
    if (attempt.total >= 5 && attempt.accuracy >= 80) questProgress(state, "accuracy", 1);
    if (attempt.practice && attempt.practice.mistakes) questProgress(state, "mistakes", answered);
    const focus = questCtx().focus;
    if (focus.length && (attempt.questionIds || []).some((id) => focus.includes((bankById.get(id) || {}).subject))) questProgress(state, "focus", 1);
    if (attempt.total >= 5 && weakTopicHit(attempt)) questProgress(state, "weak", 1);
  }
  function claimQuest(id) {
    const state = load();
    ensureQuests(state);
    const q = state.quests.items.find((x) => x.id === id);
    if (!q || q.claimed || q.progress < q.target) return null;
    q.claimed = true;
    const items = [{ label: `Nhiệm vụ: ${q.title}`, xp: q.xp }];
    if (!state.quests.bonusClaimed && state.quests.items.every((x) => x.claimed)) {
      state.quests.bonusClaimed = true;
      state.stats.questDays += 1;
      items.push({ label: "Hoàn thành cả 3 nhiệm vụ hôm nay", xp: QUEST_ALL_BONUS });
    }
    return finalize(state, items, `Nhiệm vụ: ${q.title}`);
  }
  // Sự kiện từ các tính năng khác (sổ tay, thẻ ghi nhớ, trình tạo đề). Không cộng XP trực tiếp; chỉ tiến độ nhiệm vụ/huy hiệu.
  function noteEvent(ev) {
    if (!ev || typeof ev !== "object") return null;
    const count = Math.max(0, Math.min(200, Math.floor(Number(ev.count) || 0)));
    const state = load();
    ensureQuests(state);
    if (ev.type === "mastered") {
      if (typeof ev.id !== "string" || !ev.id || state.stats.masteredIds.includes(ev.id)) return null;
      state.stats.masteredIds = [...state.stats.masteredIds, ev.id].slice(-300);
      state.stats.mastered += 1;
    } else {
      if (ev.id && seenEvent(state, `${ev.type}:${ev.id}`)) return null;
      if (ev.type === "mistakes") questProgress(state, "mistakes", count);
      else if (ev.type === "cards") {
        state.stats.cardsReviewed += count;
        questProgress(state, "cards", count);
      } else if (ev.type === "built") state.stats.examsBuilt += 1;
      else return null;
    }
    return finalize(state, [], "");
  }

  function award(attempt) {
    const answered = Object.keys(attempt.answers || {}).length;
    if (!answered || !attempt.total) return null;
    const state = load();
    const items = [{ label: attempt.type === "exam" ? "Hoàn thành đề thi" : "Hoàn thành bài luyện tập", xp: attempt.type === "exam" ? 40 : 10 }];

    if (attempt.correct) items.push({ label: `${attempt.correct} câu đúng hoàn toàn`, xp: Math.min(attempt.correct, 40) * 5 });
    const meaningful = attempt.total >= 5;
    if (meaningful && attempt.accuracy >= 80) items.push({ label: "Độ chính xác từ 80%", xp: 20 });
    if (meaningful && attempt.accuracy >= 99.9) items.push({ label: "Điểm tuyệt đối", xp: 40 });

    const extended = touchStreak(state);
    if (extended) items.push({ label: `Chuỗi ${state.streak.current} ngày`, xp: 10 + Math.min(state.streak.current, 7) * 5 });

    const s = state.stats;
    s.attempts += 1;
    if (attempt.type === "exam") s.exams += 1;
    s.questions += attempt.total;
    s.correct += attempt.correct;
    if (meaningful && attempt.accuracy >= 99.9) s.perfect += 1;
    if (attempt.practice?.aiQuiz) s.ai += 1;

    const subjects = new Set(s.subjects);
    (attempt.questionIds || []).forEach((id) => {
      const subject = bankById.get(id)?.subject;
      if (subject) subjects.add(subject);
    });
    s.subjects = [...subjects];
    const hour = new Date().getHours();
    if (hour >= 22) s.night += 1;
    if (hour < 7) s.early += 1;

    rollWeek(state);
    state.weekly.questions += attempt.total;
    state.weekly.correct += attempt.correct;
    questsFromAttempt(state, attempt);

    return finalize(state, items, attempt.title);
  }

  function awardLive({ code, rank, players, correct, total, bestStreak, title }) {
    const state = load();
    if (state.liveAwarded.includes(code)) return null;
    state.liveAwarded = [code, ...state.liveAwarded].slice(0, 30);

    const items = [{ label: "Tham gia trận đấu trực tiếp", xp: 30 }];
    if (correct) items.push({ label: `${correct}/${total} câu đúng`, xp: correct * 8 });
    if (rank === 1 && players > 1) items.push({ label: "Hạng nhất", xp: 80 });
    else if (rank <= 3 && players > 2) items.push({ label: `Hạng ${rank}`, xp: 40 });
    if (touchStreak(state)) items.push({ label: `Chuỗi ${state.streak.current} ngày`, xp: 10 + Math.min(state.streak.current, 7) * 5 });

    const s = state.stats;
    s.liveGames += 1;
    s.questions += total;
    s.correct += correct;
    if (rank === 1 && players > 1) s.liveWins += 1;
    if (rank <= 3 && players > 2) s.livePodium += 1;
    s.bestLiveStreak = Math.max(s.bestLiveStreak, bestStreak || 0);
    rollWeek(state);
    state.weekly.questions += total;
    state.weekly.correct += correct;
    ensureQuests(state);
    questProgress(state, "live", 1);
    questProgress(state, "answer", total);
    return finalize(state, items, `Đấu trực tiếp: ${title}`);
  }

  /* ---------- Navbar chip ---------- */
  function renderChip() {
    const host = $("#game-chip");
    if (!host) return;
    const state = load();
    const level = levelOf(state.xp);
    const streak = currentStreak(state);
    host.innerHTML = `<a href="#/profile" class="flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-1 text-sm font-bold text-slate-700 hover:border-indigo-300" aria-label="Chuỗi ${streak} ngày${state.freezes ? `, ${state.freezes} băng giữ chuỗi` : ""}, cấp ${level}. Mở trang thành tích">
      <span class="flex items-center gap-1 ${streak ? "text-orange-500" : "text-slate-400"}"><i class="fa-solid fa-fire" aria-hidden="true"></i>${streak}</span>${state.freezes ? `<span class="ml-1 rounded-full bg-sky-100 px-1.5 text-xs font-bold text-sky-700" title="Băng giữ chuỗi">❄ ${state.freezes}</span>` : ""}
      <span class="ml-1 rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">Lv ${level}</span>
    </a>`;
  }

  function weeklyView(state) {
    const copy = { ...state, weekly: { ...state.weekly }, lastWeekly: { ...state.lastWeekly } };
    rollWeek(copy);
    return { cur: copy.weekly, prev: copy.lastWeekly };
  }


  /* ---------- Reward panel shown on the result page ---------- */
  function rewardHtml(reward, compact) {
    if (!reward) return "";
    if (compact) {
      const news = [reward.level.to > reward.level.from && `Lên cấp ${reward.level.to}`, ...reward.badges.map((b) => `Huy hiệu mới: ${esc(b.name)}`)].filter(Boolean);
      return `<details class="rs-xp"><summary><b>+${reward.xp} XP</b>${reward.streak ? `<span>Chuỗi ${reward.streak} ngày</span>` : ""}${news.map((t) => `<span class="rs-new">${t}</span>`).join("")}</summary>
        <ul>${reward.items.map((i) => `<li><span>${esc(i.label)}</span><span>+${i.xp}</span></li>`).join("")}</ul><a href="#/profile">Xem thành tích</a></details>`;
    }
    return `<section class="card mt-5 overflow-hidden" aria-label="Phần thưởng">
      <div class="flex flex-wrap items-center justify-between gap-3 bg-indigo-600 px-5 py-3 text-white">
        <p class="flex items-center gap-2 font-extrabold"><i class="fa-solid fa-bolt" aria-hidden="true"></i>+${reward.xp} XP</p>
        <p class="text-sm font-semibold text-indigo-100">${reward.streak ? `<i class="fa-solid fa-fire mr-1 text-orange-300" aria-hidden="true"></i>Chuỗi ${reward.streak} ngày · ` : ""}Cấp ${reward.level.to} · ${esc(reward.level.title)}</p>
      </div>
      <div class="grid gap-4 p-5 sm:grid-cols-2">
        <ul class="divide-y divide-slate-100 text-sm">${reward.items.map((i) => `<li class="flex justify-between gap-3 py-2"><span class="text-slate-700">${esc(i.label)}</span><span class="font-bold text-indigo-600">+${i.xp}</span></li>`).join("")}</ul>
        <div>
          ${reward.level.to > reward.level.from ? `<p class="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700"><i class="fa-solid fa-arrow-up mr-1.5" aria-hidden="true"></i>Bạn đã lên cấp ${reward.level.to}!</p>` : ""}
          ${reward.badges.length ? `<p class="mt-3 text-sm font-bold text-slate-900">Huy hiệu mới</p><ul class="mt-2 flex flex-wrap gap-2">${reward.badges.map((b) => `<li class="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-bold ${TONES[b.tone]}"><i class="fa-solid ${b.icon}" aria-hidden="true"></i>${esc(b.name)}</li>`).join("")}</ul>` : `<p class="text-sm text-slate-500">Tiếp tục luyện tập để mở khóa thêm huy hiệu.</p>`}
          <a href="#/profile" class="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:underline">Xem thành tích<i class="fa-solid fa-arrow-right text-xs" aria-hidden="true"></i></a>
        </div>
      </div>
    </section>`;
  }

  // Giao diện công khai (chỉ thêm, không đổi chữ ký cũ).
  const snapshot = () => {
    const state = load();
    const created = ensureQuests(state);
    if (created) save(state);
    return { xp: state.xp, level: levelOf(state.xp), streak: currentStreak(state), best: state.streak.best, lastDay: state.streak.lastDay, doneToday: state.streak.lastDay === dayKey(), freezes: state.freezes, quests: state.quests.items.map((q) => ({ ...q })), weekly: weeklyView(state), stats: { ...state.stats, subjects: [...state.stats.subjects] }, badges: { ...state.badges } };
  };
  window.LabGame = { award, awardLive, rewardHtml, renderChip, levelOf, titleOf, noteEvent, claimQuest, snapshot, questsHtml: () => "", weeklyHtml: () => "", refreshQuests() {}, // P8: bản thật nằm ở game-ui.js (nạp lười) và sẽ ghi đè 3 hàm này
    _i: { BADGES, FREEZE_MAX, QUEST_ALL_BONUS, TONES, claimQuest, currentStreak, dayKey, ensureQuests, levelFloor, levelOf, load, rollWeek, save, shiftDay, titleOf } }; // cầu nối nội bộ cho game-ui.js

  renderChip();
  if (typeof Auth !== "undefined") Auth.onChange(renderChip);
  window.addEventListener("hashchange", renderChip);
})();

/* Live quiz Arena (#/live): host a room, join with a code, realtime leaderboard. Nạp lười (P8) qua LAZY của app.js.
 * P4: giao diện "Arena". Phần dữ liệu/polling/api giữ nguyên; kiểu dáng ở live.css, hiệu ứng ở fx.js, mã QR ở qr.js (nạp lười). */
(() => {
  const App = window.LabApp;
  if (!App) return;
  const { $, $$, view, esc, toast, openModal, closeModal } = App;

  const OPT = {
    A: { bg: "bg-rose-500", ring: "ring-rose-300", bar: "bg-rose-500", icon: "fa-play", rotate: "-rotate-90", shape: "▲" },
    B: { bg: "bg-sky-500", ring: "ring-sky-300", bar: "bg-sky-500", icon: "fa-diamond", rotate: "", shape: "◆" },
    C: { bg: "bg-amber-500", ring: "ring-amber-300", bar: "bg-amber-500", icon: "fa-circle", rotate: "", shape: "●" },
    D: { bg: "bg-emerald-600", ring: "ring-emerald-300", bar: "bg-emerald-600", icon: "fa-square", rotate: "", shape: "■" },
  };
  const LETTERS = ["A", "B", "C", "D"];
  const fmt = (n) => Number(n).toLocaleString("vi-VN");
  const MAX_PLAYERS = 200; // trùng MAX_PLAYERS ở lib/live/engine.ts

  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  };
  // Quyền điều khiển phòng (hostToken) chỉ lưu trong sessionStorage của đúng tab đã tạo phòng (không đồng bộ đám mây):
  // đóng tab là mất, không bị rò sang tab/phiên khác. pid của người chơi thì lưu localStorage để vào lại sau khi tải lại trang.
  const readHost = (code) => {
    try {
      return sessionStorage.getItem(`labluyen_live_host_${code}`);
    } catch {
      return null;
    }
  };
  const writeHost = (code, token) => {
    try {
      sessionStorage.setItem(`labluyen_live_host_${code}`, token);
    } catch {
      /* ignore */
    }
  };
  const uid = () => (typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest");

  const L = { run: 0, timer: null, tick: null, sig: "", offset: 0, mode: "", code: "", pid: "", host: "", state: null, localChoice: null, localQ: -1, rewarded: false, reward: null, bestStreak: 0, fails: 0, ver: "", since: 0, rxInit: false };

  // Trạng thái chỉ dành cho giao diện Arena (tách khỏi L để không đụng cấu trúc state của vòng poll).
  const A = { names: new Set(), board: null, ranks: {}, tickSec: -1, key: "", done: {}, timers: [], step: 1, picked: [], pickSig: "", allFlips: false, proj: false, busy: false, offline: false, wasBad: false, stopConfetti: null };

  async function api(method, body, query) {
    const res = await fetch(method === "GET" ? `/api/live?${new URLSearchParams(query)}` : "/api/live", {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Có lỗi xảy ra. Vui lòng thử lại."), { status: res.status });
    return data;
  }

  function stopPolling() {
    L.run++;
    clearTimeout(L.timer);
    clearInterval(L.tick);
    L.timer = L.tick = null;
    arenaOff();
  }

  /* =================================================================
   * Tiện ích giao diện Arena
   * ================================================================= */
  const fx = () => window.LabFx;
  const reduced = () => (fx() ? fx().reduced() : !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches));
  /** Ghi chữ vào text node sẵn có (không sinh childList → không làm MutationObserver của shell/theme chạy lại mỗi 200ms). */
  const setText = (el, v) => {
    if (!el) return;
    const s = String(v);
    const n = el.firstChild;
    if (n && n.nodeType === 3) {
      if (n.nodeValue !== s) n.nodeValue = s;
    } else el.textContent = s;
  };
  const trunc = (t, n) => {
    const s = String(t ?? "").replace(/\s+/g, " ").trim();
    return s.length > n ? `${s.slice(0, n - 1)}…` : s;
  };
  const fmtDur = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m ? `${m} phút${s ? ` ${s} giây` : ""}` : `${s} giây`;
  };

  const S = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const F = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">${d}</svg>`;
  const ICON = {
    check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    cross: S('<path d="M6 6l12 12M18 6L6 18"/>'),
    clock: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    copy: S('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
    volOn: S('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
    volOff: S('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
    expand: S('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    compress: S('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
    users: S('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
    lock: S('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    warn: S('<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18v.5"/>'),
    flag: S('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    enter: S('<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M10 8l-4 4 4 4M6 12h11"/>'),
    screen: S('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
    timer: S('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),
    bolt: F('<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>'),
    flame: F('<path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 13c0-2 1-3 2-4 .3 1.2 1 2 2 2 0-3-1-6 1-9z"/>'),
    crown: F('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/>'),
    up: F('<path d="M12 5l7 9H5z"/>'),
    down: F('<path d="M12 19l-7-9h14z"/>'),
    hourglass: S('<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>'),
  };
  const SHAPE = {
    A: '<path d="M12 3L22 20H2z"/>',
    B: '<path d="M12 2l10 10-10 10L2 12z"/>',
    C: '<circle cx="12" cy="12" r="10"/>',
    D: '<rect x="3" y="3" width="18" height="18" rx="2"/>',
  };
  // Mỗi đáp án luôn có cả HÌNH (▲◆●■) và CHỮ cái — không chỉ dựa vào màu.
  const mark = (k) => `<span class="ar-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor" focusable="false">${SHAPE[k]}</svg><b>${k}</b></span>`;

  let offIo = null;
  function watchOffscreen() {
    if (!("IntersectionObserver" in window)) return;
    if (offIo) offIo.disconnect();
    offIo = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("is-offscreen", !e.isIntersecting)));
    view.querySelectorAll(".ar-anim").forEach((el) => offIo.observe(el));
  }

  const errorPanel = (message) => {
    arenaOff();
    view.innerHTML = `<section class="ar-wrap ar-narrow ar-page"><div class="ar-card" style="text-align:center">
      <span class="ar-ico" style="background:rgba(244,63,94,.14);color:#E11D48">${ICON.warn}</span>
      <h1 class="ar-h2" style="margin-top:1rem">Không vào được phòng</h1>
      <p class="ar-lead" style="margin:.5rem auto 0">${esc(message)}</p>
      <a href="#/live" class="btn btn-primary" style="margin-top:1.5rem">Quay lại đấu trực tiếp</a></div></section>`;
  };

  /* =================================================================
   * Landing
   * ================================================================= */
  function renderLanding(prefillCode = "") {
    stopPolling();
    const name = read("labluyen_live_name") || "";
    const digits = prefillCode.split("");
    const boxes = Array.from({ length: 6 }, (_, i) => `<input class="ar-otp-i${digits[i] ? " is-filled" : ""}" data-otp="${i}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Chữ số ${i + 1} trong 6 chữ số của mã phòng" value="${esc(digits[i] || "")}">`).join("");
    const bubble = (i, bg, ch, left) => `<span class="ar-scene-pl" style="--i:${i};left:${left}%;background:${bg}" aria-hidden="true">${ch}</span>`;
    view.innerHTML = `
    <section class="hero-bg ar-hero">
      <div class="ar-wrap">
        <span class="ar-pill"><span class="ar-dot"></span>Trực tiếp</span>
        <h1 class="ar-h1">Đấu trắc nghiệm thời gian thực ngay tại lớp học</h1>
        <p class="ar-lead">Giáo viên mở phòng, học sinh nhập mã bằng điện thoại. Mỗi câu hỏi có đồng hồ đếm ngược, trả lời càng nhanh càng nhiều điểm và bảng xếp hạng cập nhật liên tục.</p>
        <div class="ar-cols">
          <form id="live-join-form" class="ar-card" novalidate>
            <span class="ar-ico">${ICON.enter}</span>
            <h2 class="ar-h2" style="margin-top:1rem">Tham gia bằng mã phòng</h2>
            <p class="ar-hint">Nhập mã 6 số do giáo viên hoặc bạn bè chia sẻ. Có thể dán cả mã vào ô đầu tiên.</p>
            <fieldset class="ar-otp-set"><legend>Mã phòng</legend><div class="ar-otp" role="group" aria-label="Mã phòng 6 chữ số">${boxes}</div></fieldset>
            <input type="hidden" id="join-code" name="code" value="${esc(prefillCode)}">
            <label for="join-name" class="ar-label">Tên hiển thị</label>
            <input id="join-name" name="name" maxlength="20" autocomplete="nickname" class="ar-input" placeholder="Ví dụ: Minh Anh 11A2" value="${esc(name)}">
            <p id="join-error" class="ar-err" role="alert" hidden></p>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;margin-top:1.25rem">Vào phòng</button>
          </form>

          <div class="ar-card ar-host-card">
            <span class="ar-ico" style="background:rgba(245,158,11,.16);color:#B45309">${ICON.screen}</span>
            <h2 class="ar-h2" style="margin-top:1rem">Tổ chức trận đấu</h2>
            <p class="ar-hint">Dành cho giáo viên hoặc nhóm học tập muốn kiểm tra nhanh tại lớp.</p>
            <div class="ar-scene ar-anim" role="img" aria-label="Minh họa: mã phòng hiện trên màn hình, người chơi lần lượt vào phòng">
              <span class="ar-scene-tag">Minh họa</span>
              <div class="ar-scene-screen">${[0, 1, 2, 3, 4, 5].map((i) => `<i style="--i:${i}"></i>`).join("")}</div>
              ${bubble(0, "#E11D48", "▲", 14)}${bubble(1, "#0284C7", "◆", 32)}${bubble(2, "#F59E0B", "●", 50)}${bubble(3, "#047857", "■", 68)}
            </div>
            <ol class="ar-ol">
              <li><b>1</b>Chọn môn, chuyên đề, số câu và thời gian mỗi câu.</li>
              <li><b>2</b>Chiếu mã phòng lên màn hình để học sinh tham gia.</li>
              <li><b>3</b>Điều khiển từng câu, xem tỉ lệ chọn đáp án và bảng xếp hạng.</li>
            </ol>
            <a href="#/live/host" class="btn btn-secondary btn-lg" style="width:100%">Tạo phòng mới</a>
          </div>
        </div>
      </div>
    </section>
    <section class="ar-wrap ar-score">
      <h2 class="ar-h2" style="font-size:1.6rem">Cách tính điểm</h2>
      <div class="ar-score-grid">
        <article class="ar-card"><div class="ar-sc-art ar-anim" aria-hidden="true"><div class="ar-clock"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="40"/><circle class="fg" cx="50" cy="50" r="40"/></svg></div><span class="ar-pts"></span></div>
          <h3 class="ar-h2" style="font-size:1.05rem">Nhanh được thưởng</h3><p class="ar-hint" style="font-size:.92rem;line-height:1.6">Trả lời đúng nhận từ 500 đến 1000 điểm, càng sớm càng cao.</p></article>
        <article class="ar-card"><div class="ar-sc-art ar-anim" aria-hidden="true"><div class="ar-flames">${[0, 1, 2, 3, 4].map((i) => ICON.flame.replace("<svg ", `<svg style="--i:${i};width:${1.1 + i * 0.3}rem;height:${1.1 + i * 0.3}rem" `)).join("")}</div></div>
          <h3 class="ar-h2" style="font-size:1.05rem">Chuỗi đúng liên tiếp</h3><p class="ar-hint" style="font-size:.92rem;line-height:1.6">Mỗi câu đúng liên tiếp cộng thêm 50 điểm, tối đa 250 điểm.</p></article>
        <article class="ar-card"><div class="ar-sc-art ar-anim" aria-hidden="true"><span class="ar-lv">Lv</span><div class="ar-xp-bar"><i></i></div></div>
          <h3 class="ar-h2" style="font-size:1.05rem">Nhận XP khi kết thúc</h3><p class="ar-hint" style="font-size:.92rem;line-height:1.6">Tham gia và xếp hạng cao giúp bạn lên cấp và mở khóa huy hiệu.</p></article>
      </div>
    </section>`;
    watchOffscreen();
    const target = prefillCode.length === 6 ? $("#join-name") : view.querySelector(".ar-otp-i");
    if (target) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  }

  /* --- Ô nhập mã kiểu OTP --- */
  const otpBoxes = (el) => [...el.closest(".ar-otp").querySelectorAll(".ar-otp-i")];
  function otpSync(form) {
    const boxes = [...form.querySelectorAll(".ar-otp-i")];
    form.elements.code.value = boxes.map((b) => b.value).join("");
    boxes.forEach((b) => b.classList.toggle("is-filled", !!b.value));
    form.querySelector(".ar-otp").classList.remove("is-bad");
  }
  function otpFill(box, digits) {
    const boxes = otpBoxes(box);
    let i = digits.length >= 6 ? 0 : boxes.indexOf(box);
    for (const d of digits) {
      if (i > 5) break;
      boxes[i++].value = d;
    }
    otpSync(box.closest("form"));
    if (boxes.every((b) => b.value)) {
      const nameEl = $("#join-name");
      (nameEl && !nameEl.value ? nameEl : boxes[5]).focus();
    } else boxes[Math.min(i, 5)].focus();
  }

  async function submitJoin(form) {
    const code = form.code.value.replace(/\D/g, "");
    const name = form.name.value.trim();
    const errorEl = $("#join-error");
    const fail = (msg) => {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    };
    if (code.length !== 6) {
      const otp = form.querySelector(".ar-otp");
      otp.classList.remove("is-bad");
      void otp.offsetWidth;
      otp.classList.add("is-bad");
      return fail("Mã phòng gồm 6 chữ số.");
    }
    if (!name) return fail("Hãy nhập tên hiển thị.");
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const res = await api("POST", { action: "join", code, name, pid: read(`labluyen_live_pid_${code}`) || undefined });
      write(`labluyen_live_pid_${code}`, res.pid);
      write("labluyen_live_name", name);
      location.hash = `#/live/play/${code}`;
    } catch (e) {
      fail(e.message);
      button.disabled = false;
    }
  }

  /* =================================================================
   * Host setup — 3 bước: Nguồn câu hỏi → Cấu hình → Xem lại
   * ================================================================= */
  const savedAiQuizzes = () => {
    try {
      return JSON.parse(localStorage.getItem(`labluyen_aiquiz_${uid()}`) || "[]");
    } catch {
      return [];
    }
  };
  // Câu hỏi dùng chung đoạn văn (Reading / Cloze) cần đoạn văn đi kèm nên không đưa vào đấu trực tiếp.
  // Giới hạn của POST /api/live (lib/live/engine.ts): câu hỏi 600, mỗi phương án 300, giải thích 900 ký tự.
  const LIVE_LIMIT = { text: 600, option: 300, explanation: 900 };
  const fitsLive = (q) => {
    const text = String(q.questionText ?? "").trim();
    if (!text || text.length > LIVE_LIMIT.text) return false;
    return LETTERS.every((k) => {
      const o = String(q.options[k] ?? "").trim();
      return o.length > 0 && o.length <= LIVE_LIMIT.option;
    });
  };
  const isMc = (q) => q.type === "multiple_choice" && q.options && LETTERS.includes(q.correctAnswer) && !q.passageId && fitsLive(q);
  // P7·M5: câu Đúng/Sai (judge), đội, quyền trợ giúp, cảm xúc. Mọi thứ đều opt-in khi tạo phòng.
  const TEAM_NAMES = ["Đội Lam", "Đội Cam", "Đội Lục", "Đội Tím"];
  const teamName = (i) => TEAM_NAMES[i] || `Đội ${Number(i) + 1}`;
  const REACTIONS = ["👏", "🔥", "😮", "😂"];
  const REACT_GAP_MS = 1500;
  const REACT_MAX = 10; // trùng REACT_MAX_PER_QUESTION ở lib/live/scoring.ts
  const POWER = {
    double: { label: "Nhân đôi", hint: "Nhân đôi điểm câu này nếu bạn trả lời đúng" },
    fifty: { label: "50:50", hint: "Loại 2 đáp án sai" },
    shield: { label: "Khiên", hint: "Giữ chuỗi nếu bạn trả lời sai" },
  };
  /** Mỗi ý của câu Đúng/Sai trong ngân hàng → một câu "Đúng hay Sai?" (A=Đúng, B=Sai). */
  function judgeFrom(q) {
    if (!q || q.type !== "true_false" || !Array.isArray(q.statements) || q.passageId) return [];
    const stem = String(q.questionText || "").trim();
    return q.statements
      .filter((st) => st && typeof st.text === "string" && st.text.trim())
      .map((st, i) => ({
        id: `${q.id}#${i}`,
        __judge: true,
        questionText: `${stem ? `${trunc(stem, 240)} — ` : ""}${st.text.trim()}`.slice(0, LIVE_LIMIT.text),
        options: { A: "Đúng", B: "Sai" },
        correctAnswer: st.isTrue ? "A" : "B",
        explanation: fitExplanation(q.explanation),
      }));
  }
  const fitExplanation = (text) => {
    const t = String(text || "").trim();
    return t.length > LIVE_LIMIT.explanation ? `${t.slice(0, LIVE_LIMIT.explanation - 1)}…` : t;
  };

  // P7·M2.2: đề từ Trình tạo đề (sessionStorage "labluyen_live_custom" = {title, ids:[qid…]}); chỉ dùng câu trắc nghiệm hợp lệ.
  const customLive = () => {
    try {
      const c = JSON.parse(sessionStorage.getItem("labluyen_live_custom") || "null");
      if (c && Array.isArray(c.ids)) return { title: String(c.title || "").slice(0, 80), qs: c.ids.map((id) => App.bankById.get(id)).filter((q) => q && isMc(q)) };
    } catch {
      /* ignore */
    }
    return null;
  };

  const SETUP_KEY = "labluyen_live_setup"; // cấu hình gần nhất (không gồm tên trận)
  const COUNTS = [5, 10, 15, 20, 30, 40];
  const TIMES = [8, 10, 15, 20, 30, 45, 60, 90];
  const BUFFER_SEC = 6; // thời gian đệm giữa các câu dùng để ước tính thời lượng
  const setup = { source: "bank", subject: "Physics", grade: "all", topic: "all", count: 10, time: 20, title: "", aiId: "", judge: false, teams: 0, powerups: false, reactions: false };
  (function loadSetup() {
    try {
      const s = JSON.parse(read(SETUP_KEY) || "null");
      if (!s || typeof s !== "object") return;
      if (SUBJECTS[s.subject]) setup.subject = s.subject;
      if (s.grade === "all" || GRADES.map(String).includes(String(s.grade))) setup.grade = String(s.grade);
      if (typeof s.topic === "string") setup.topic = s.topic;
      if (COUNTS.includes(s.count)) setup.count = s.count;
      if (TIMES.includes(s.time)) setup.time = s.time;
      if (s.source === "bank" || s.source === "ai") setup.source = s.source;
      if (typeof s.aiId === "string") setup.aiId = s.aiId;
      setup.judge = s.judge === true;
      setup.teams = [2, 3, 4].includes(s.teams) ? s.teams : 0;
      setup.powerups = s.powerups === true;
      setup.reactions = s.reactions === true;
    } catch {
      /* ignore */
    }
  })();
  const saveSetup = () => {
    const { source, subject, grade, topic, count, time, aiId, judge, teams, powerups, reactions } = setup;
    write(SETUP_KEY, JSON.stringify({ source, subject, grade, topic, count, time, aiId, judge, teams, powerups, reactions }));
  };

  function mcPool() {
    if (setup.source === "custom") return (customLive() || { qs: [] }).qs;
    if (setup.source === "ai") return (savedAiQuizzes().find((q) => q.id === setup.aiId)?.questions || []).filter(isMc);
    return questionBank.filter((q) => isMc(q) && q.subject === setup.subject && (setup.grade === "all" || String(q.grade) === setup.grade) && (setup.topic === "all" || q.topic === setup.topic));
  }

  /** Câu Đúng/Sai tạo từ các câu true_false của cùng nguồn (không áp dụng cho đề tự tạo, vốn đã lọc sẵn). */
  function judgePool() {
    if (!setup.judge || setup.source === "custom") return [];
    const src = setup.source === "ai"
      ? savedAiQuizzes().find((q) => q.id === setup.aiId)?.questions || []
      : questionBank.filter((q) => q.subject === setup.subject && (setup.grade === "all" || String(q.grade) === setup.grade) && (setup.topic === "all" || q.topic === setup.topic));
    return src.flatMap(judgeFrom);
  }
  const setupPool = () => mcPool().concat(judgePool());

  const topicList = () => [...new Set(questionBank.filter((q) => isMc(q) && q.subject === setup.subject && (setup.grade === "all" || String(q.grade) === setup.grade)).map((q) => q.topic))];
  function topicOptions() {
    return `<option value="all">Tất cả chuyên đề</option>${topicList().map((t) => `<option value="${esc(t)}" ${t === setup.topic ? "selected" : ""}>${esc(t)}</option>`).join("")}`;
  }

  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // Bộ câu hỏi xem trước = đúng bộ câu sẽ dùng khi tạo phòng (chỉ xáo lại khi đổi lựa chọn hoặc bấm "Xáo lại").
  const setupSig = () => [setup.source, setup.subject, setup.grade, setup.topic, setup.aiId, setup.count, setup.judge ? 1 : 0].join("|");
  function ensurePicked(force) {
    if (force || A.pickSig !== setupSig()) {
      const mc = shuffle(mcPool());
      const jd = shuffle(judgePool());
      if (!jd.length) A.picked = mc.slice(0, setup.count);
      else {
        // Câu Đúng/Sai chiếm tối đa ~40% số câu để trận không bị lệch.
        let nJ = Math.min(jd.length, Math.round(setup.count * 0.4));
        const nM = Math.min(mc.length, setup.count - nJ);
        if (nM + nJ < setup.count) nJ = Math.min(jd.length, setup.count - nM);
        A.picked = shuffle(mc.slice(0, nM).concat(jd.slice(0, nJ)));
      }
      A.pickSig = setupSig();
    }
    return A.picked;
  }
  const estimateSec = (n) => n * (setup.time + BUFFER_SEC);

  const STEP_NAMES = ["Nguồn câu hỏi", "Cấu hình", "Xem lại"];
  const flipCard = (q, i) => `<button type="button" class="ar-flip" data-live="flip" aria-pressed="false">
      <span class="ar-flip-in"><span class="ar-face"><b>Câu ${i + 1} · bấm để lật</b>${esc(trunc(q.questionText, 150))}</span>
      <span class="ar-face back"><b>Đáp án ${esc(q.correctAnswer)}</b>${esc(trunc(q.options[q.correctAnswer], 130))}</span></span></button>`;

  function reviewPanel() {
    const picked = ensurePicked();
    const n = picked.length;
    const shown = A.allFlips ? picked : picked.slice(0, 6);
    const srcLabel = setup.source === "bank" ? `${SUBJECTS[setup.subject].label}${setup.topic !== "all" ? ` · ${setup.topic}` : ""}` : setup.source === "custom" ? `Đề: ${(customLive() || {}).title || "của bạn"}` : "Quiz AI đã lưu";
    return `<p class="ar-hint">Kiểm tra lại trước khi mở phòng. Bấm vào thẻ để lật xem đáp án.</p>
      <div class="ar-sumline"><span class="ar-chip">${esc(srcLabel)}</span><span class="ar-chip">${n} câu</span><span class="ar-chip">${setup.time} giây/câu</span><span class="ar-chip">Khoảng ${fmtDur(estimateSec(n))}</span>${picked.some((q) => q.__judge) ? `<span class="ar-chip">${picked.filter((q) => q.__judge).length} câu Đúng/Sai</span>` : ""}${setup.teams ? `<span class="ar-chip">${setup.teams} đội</span>` : ""}${setup.powerups ? '<span class="ar-chip">Quyền trợ giúp</span>' : ""}${setup.reactions ? '<span class="ar-chip">Cảm xúc nổi</span>' : ""}</div>
      ${n === 0 ? `<div class="ar-note is-warn" role="alert">${ICON.warn}<span>Chưa có câu hỏi trắc nghiệm phù hợp với lựa chọn này. Hãy quay lại để đổi môn, lớp hoặc chuyên đề.</span></div>`
        : n < 5 ? `<div class="ar-note is-warn" role="alert">${ICON.warn}<span>Chỉ có ${n} câu nên trận đấu sẽ rất ngắn. Nên có từ 5 câu trở lên — hãy chọn thêm chuyên đề hoặc lớp.</span></div>` : ""}
      <div class="ar-flips">${shown.map(flipCard).join("")}</div>
      <div class="ar-sumline" style="margin-top:.9rem">${n > shown.length ? `<button type="button" class="btn btn-ghost btn-sm" data-live="flip-all">Xem tất cả ${n} câu</button>` : ""}${n > 0 ? `<button type="button" class="btn btn-ghost btn-sm" data-live="reshuffle">Xáo lại bộ câu hỏi</button>` : ""}</div>`;
  }

  function renderHostSetup() {
    stopPolling();
    const ai = savedAiQuizzes().filter((q) => q.questions.some(isMc));
    if (setup.source === "custom" && !(customLive() && customLive().qs.length)) setup.source = "bank";
    if (setup.source === "ai" && !ai.length) setup.source = "bank";
    if (setup.source === "ai" && !ai.some((q) => q.id === setup.aiId)) setup.aiId = ai[0]?.id || "";
    if (setup.topic !== "all" && !topicList().includes(setup.topic)) setup.topic = "all";
    const step = A.step;
    const sel = "ar-input";
    const radio = (value, icon, label, off) => `<label class="ar-choice ${off ? "is-off" : ""}"><input type="radio" name="source" value="${value}" class="ar-sr" ${setup.source === value ? "checked" : ""} ${off ? "disabled" : ""}>${icon}${label}</label>`;
    view.innerHTML = `<section class="ar-wrap ar-narrow ar-page">
      <a href="#/live" class="ar-back">← Đấu trực tiếp</a>
      <h1 class="ar-h1" style="font-size:clamp(1.7rem,5vw,2.4rem);margin-top:.5rem">Tạo phòng đấu trắc nghiệm</h1>
      <p class="ar-lead" style="margin-top:.5rem">Dùng câu trắc nghiệm 4 phương án (và tùy chọn câu Đúng/Sai) để học sinh trả lời nhanh trên điện thoại.</p>
      <ol class="ar-stepper" aria-label="Các bước tạo phòng">${STEP_NAMES.map((t, i) => `<li class="${i + 1 < step ? "is-done" : ""}" ${i + 1 === step ? 'aria-current="step"' : ""}><b>${i + 1 < step ? ICON.check.replace("<svg ", '<svg width="14" height="14" ') : i + 1}</b><span>${t}</span></li>`).join("")}</ol>
      <div class="ar-stepbar" role="progressbar" aria-label="Tiến độ tạo phòng" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${step}" aria-valuetext="Bước ${step}/3: ${STEP_NAMES[step - 1]}"><span style="width:${(step / 3) * 100}%"></span></div>
      <form id="live-setup" class="ar-card" novalidate>
        <div data-step="1" ${step !== 1 ? "hidden" : ""}>
          <h2 class="ar-h2" id="ar-step-h" tabindex="-1">Bước 1 · Nguồn câu hỏi</h2>
          <fieldset style="border:0;padding:0;margin:.9rem 0 0;min-width:0"><legend class="ar-label" style="margin-top:0">Lấy câu hỏi từ</legend>
            <div class="ar-choices">${radio("bank", ICON.flag, "Ngân hàng câu hỏi", false)}${radio("ai", ICON.bolt, `Quiz AI đã lưu${ai.length ? "" : " (chưa có)"}`, !ai.length)}${customLive() && customLive().qs.length ? radio("custom", ICON.flag, `Đề của bạn (${customLive().qs.length} câu)`, false) : ""}</div></fieldset>
          ${setup.source === "bank"
            ? `<div class="ar-grid3">
                <div><label class="ar-label" for="s-subject">Môn học</label><select id="s-subject" name="subject" class="${sel}">${Object.entries(SUBJECTS).map(([k, s]) => `<option value="${k}" ${k === setup.subject ? "selected" : ""}>${s.label}</option>`).join("")}</select></div>
                <div><label class="ar-label" for="s-grade">Lớp</label><select id="s-grade" name="grade" class="${sel}"><option value="all">Tất cả</option>${GRADES.map((g) => `<option value="${g}" ${String(g) === setup.grade ? "selected" : ""}>Lớp ${g}</option>`).join("")}</select></div>
                <div><label class="ar-label" for="s-topic">Chuyên đề</label><select id="s-topic" name="topic" class="${sel}">${topicOptions()}</select></div></div>`
            : setup.source === "custom"
              ? `<p class="ar-note">Dùng các câu trắc nghiệm của đề “${esc(customLive().title)}” (${customLive().qs.length} câu).</p>`
              : `<div><label class="ar-label" for="s-ai">Bộ quiz</label><select id="s-ai" name="aiId" class="${sel}">${ai.map((q) => `<option value="${esc(q.id)}" ${q.id === setup.aiId ? "selected" : ""}>${esc(q.title || "Quiz AI")}</option>`).join("")}</select></div>`}
          <p id="s-summary" class="ar-note" aria-live="polite"></p>
        </div>
        <div data-step="2" ${step !== 2 ? "hidden" : ""}>
          <h2 class="ar-h2" id="ar-step-h2" tabindex="-1">Bước 2 · Cấu hình</h2>
          <label class="ar-label" for="s-title">Tên trận đấu</label>
          <input id="s-title" class="ar-input" maxlength="80" placeholder="Ví dụ: Kiểm tra 15 phút Động lực học" value="${esc(setup.title)}">
          <div class="ar-grid2">
            <div><label class="ar-label" for="s-count">Số câu hỏi</label><select id="s-count" name="count" class="${sel}">${COUNTS.map((n) => `<option value="${n}" ${n === setup.count ? "selected" : ""}>${n} câu</option>`).join("")}</select></div>
            <div><label class="ar-label" for="s-time">Thời gian mỗi câu</label><select id="s-time" name="time" class="${sel}">${TIMES.map((n) => `<option value="${n}" ${n === setup.time ? "selected" : ""}>${n} giây</option>`).join("")}</select></div>
          </div>
          <fieldset class="ar-adv"><legend class="ar-label">Tùy chọn nâng cao <small>(không bắt buộc)</small></legend>
            <label class="ar-check"><input type="checkbox" name="judge" ${setup.judge ? "checked" : ""}><span><b>Thêm câu Đúng/Sai</b><small>Mỗi ý của câu Đúng/Sai trong ngân hàng thành một câu “Đúng hay Sai?”, chiếm tối đa khoảng 40% số câu.</small></span></label>
            <label class="ar-check"><input type="checkbox" name="powerups" ${setup.powerups ? "checked" : ""}><span><b>Quyền trợ giúp</b><small>Mỗi người dùng 1 lần mỗi loại: Nhân đôi điểm, 50:50 (loại 2 đáp án sai), Khiên (giữ chuỗi nếu trả lời sai). 50:50 không dùng được ở câu Đúng/Sai.</small></span></label>
            <label class="ar-check"><input type="checkbox" name="reactions" ${setup.reactions ? "checked" : ""}><span><b>Cảm xúc nổi</b><small>Người chơi gửi 4 biểu tượng (👏 🔥 😮 😂) bay lên màn hình của bạn. Không có văn bản tự do.</small></span></label>
            <label class="ar-label" for="s-teams">Chế độ đội</label>
            <select id="s-teams" name="teams" class="ar-input"><option value="0" ${!setup.teams ? "selected" : ""}>Tắt (mỗi người một mình)</option>${[2, 3, 4].map((n) => `<option value="${n}" ${setup.teams === n ? "selected" : ""}>${n} đội</option>`).join("")}</select>
            <p class="ar-hint">Điểm đội là điểm <b>trung bình</b> của các thành viên nên đội ít người vẫn công bằng. Người chơi tự chọn đội ở sảnh chờ, hoặc được xếp vào đội ít người nhất.</p>
          </fieldset>
          <p id="s-est" class="ar-note" aria-live="polite"></p>
        </div>
        <div data-step="3" ${step !== 3 ? "hidden" : ""}>
          <h2 class="ar-h2" id="ar-step-h3" tabindex="-1">Bước 3 · Xem lại</h2>
          ${step === 3 ? reviewPanel() : ""}
        </div>
        <p id="s-error" class="ar-err" role="alert" hidden></p>
        <div class="ar-actions">
          ${step > 1 ? `<button type="button" class="btn btn-secondary btn-lg" data-live="step-prev">Quay lại</button>` : `<span></span>`}
          ${step < 3 ? `<button type="button" class="btn btn-primary btn-lg" data-live="step-next">Tiếp tục</button>` : `<button type="submit" class="btn btn-primary btn-lg" ${ensurePicked().length ? "" : "disabled"}>Tạo phòng</button>`}
        </div>
      </form>
    </section>`;
    updateSetupSummary();
    const h = $(step === 1 ? "#ar-step-h" : step === 2 ? "#ar-step-h2" : "#ar-step-h3");
    if (h && A.focusStep) h.focus({ preventScroll: true });
    A.focusStep = false;
  }

  function updateSetupSummary() {
    const el = $("#s-summary");
    if (!el) return;
    const n = setupPool().length;
    el.textContent = n
      ? `Có ${n} câu trắc nghiệm phù hợp với lựa chọn này.`
      : "Chưa có câu hỏi trắc nghiệm phù hợp với lựa chọn này. Hãy đổi môn, lớp hoặc chuyên đề.";
    el.classList.toggle("is-warn", n < 5);
    const est = $("#s-est");
    if (est) {
      const use = Math.min(n, setup.count);
      est.textContent = use ? `Trận đấu dùng ${use} câu × (${setup.time} giây + ${BUFFER_SEC} giây chuyển câu) ≈ ${fmtDur(estimateSec(use))}.` : "Chưa có câu hỏi để ước tính thời lượng.";
    }
    const next = $("[data-live=step-next]");
    if (next && A.step === 1) next.disabled = n < 1;
  }

  /**
   * Đọc lại các lựa chọn từ form. Khi người dùng vừa đổi nguồn (Ngân hàng ↔ Quiz AI), form VẪN đang hiển thị
   * bố cục cũ nên chỉ được đọc những ô thực sự có mặt — nếu không sẽ lỗi TypeError trước khi kịp vẽ lại giao diện.
   */
  function readSetup(form) {
    const el = (name) => form.elements.namedItem(name);
    const val = (name) => (el(name) ? el(name).value : null);
    setup.title = $("#s-title").value;
    setup.source = val("source") || setup.source;
    if (el("subject")) {
      setup.subject = val("subject");
      setup.grade = val("grade");
      setup.topic = val("topic");
    }
    if (el("aiId")) setup.aiId = val("aiId");
    if (el("judge")) setup.judge = !!el("judge").checked;
    if (el("powerups")) setup.powerups = !!el("powerups").checked;
    if (el("reactions")) setup.reactions = !!el("reactions").checked;
    if (el("teams")) setup.teams = [2, 3, 4].includes(Number(val("teams"))) ? Number(val("teams")) : 0;
    if (el("count")) setup.count = Number(val("count"));
    if (el("time")) setup.time = Number(val("time"));
  }

  function goStep(n) {
    A.step = Math.max(1, Math.min(3, n));
    A.focusStep = true;
    renderHostSetup();
    window.scrollTo(0, 0);
  }

  async function createRoom(form) {
    readSetup(form);
    saveSetup();
    const errorEl = $("#s-error");
    const pool = setupPool();
    if (!pool.length) {
      errorEl.textContent = "Chưa có câu hỏi phù hợp để tạo phòng.";
      errorEl.hidden = false;
      return;
    }
    const title = setup.title.trim() || (setup.source === "bank" ? `${SUBJECTS[setup.subject].label}${setup.topic !== "all" ? `: ${setup.topic}` : ""}` : "Quiz AI");
    const questions = ensurePicked().map((q) => (q.__judge
      ? { text: q.questionText, kind: "judge", options: { A: "Đúng", B: "Sai" }, correct: q.correctAnswer, explanation: q.explanation }
      : {
        text: q.questionText,
        options: { A: q.options.A, B: q.options.B, C: q.options.C, D: q.options.D },
        correct: q.correctAnswer,
        explanation: fitExplanation(q.explanation),
      }));
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const res = await api("POST", { action: "create", title, subject: setup.source === "bank" ? SUBJECTS[setup.subject].label : "", timeSec: setup.time, questions, options: { teams: setup.teams, powerups: setup.powerups, reactions: setup.reactions } });
      writeHost(res.code, res.hostToken);
      A.step = 1;
      location.hash = `#/live/room/${res.code}`;
    } catch (e) {
      errorEl.textContent = e.message;
      errorEl.hidden = false;
      button.disabled = false;
    }
  }

  /* =================================================================
   * Sân khấu phòng chơi (host & player)
   * ================================================================= */
  const joinUrl = (s) => `${location.origin}/index.html#/live/join/${s.code}`;
  const soundOn = () => read("labluyen_live_sound") === "1";
  const play = (name) => {
    if (soundOn()) fx()?.sound.play(name);
  };
  const BGSHAPES = `<div class="ar-bg" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<span style="--x:${(i * 37) % 94}%;--y:${(i * 53) % 88}%;--s:${2 + (i % 4) * 1.2}rem;--t:${14 + (i % 5) * 4}s;--dx:${(i % 2 ? -1 : 1) * (30 + i * 4)}px;--dy:${(i % 3 - 1) * (40 + i * 3)}px;--r:${(i % 2 ? -1 : 1) * (40 + i * 9)}deg">${["▲", "◆", "●", "■"][i % 4]}</span>`).join("")}</div>`;

  const soundBtn = () => `<button type="button" class="ar-ibtn" data-live="sound" aria-pressed="${soundOn()}" aria-label="Âm thanh trò chơi">${soundOn() ? ICON.volOn : ICON.volOff}</button>`;

  function stage(s, role, phase, inner) {
    const host = role === "host";
    return `<div class="ar ar--${host ? "host" : "play"} ar--${phase}" data-ar>${BGSHAPES}
      <header class="ar-bar">
        <div class="grow"><p class="ar-room-id">Phòng ${esc(s.code)}${s.subject ? ` · ${esc(s.subject)}` : ""}</p><p class="ar-room-title">${esc(s.title)}</p></div>
        ${soundBtn()}
        ${host ? `<button type="button" class="ar-ibtn" data-live="proj" aria-pressed="${A.proj}" aria-keyshortcuts="F">${A.proj ? ICON.compress : ICON.expand}<span class="ar-aux-t">Chế độ máy chiếu</span></button>` : ""}
        ${host && phase !== "finished" ? `<button type="button" data-live="end-ask" class="ar-ibtn is-danger ar-aux">${ICON.flag}Kết thúc trận</button>` : ""}
        ${!host && phase !== "finished" ? `<a href="#/live" class="ar-ibtn ar-aux">Thoát</a>` : ""}
      </header>
      <div class="ar-body">${inner}</div></div>`;
  }

  const answeredHtml = () => `<span id="live-answered"><b id="ar-an">0</b>/<span id="ar-at">0</span></span>`;
  const RING_C = 276.46; // 2π × 44
  const ringHtml = (s) => `<div class="ar-ring" id="ar-ring" data-tone="ok" role="timer" aria-label="Thời gian còn lại"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="44"/><circle class="fg" id="ar-ring-fg" cx="50" cy="50" r="44" stroke-dasharray="${RING_C}" stroke-dashoffset="0"/></svg><span class="ar-ring-n" id="live-time">${s.timeSec}</span></div>`;
  const qHead = (s) => `<div class="ar-top">${ringHtml(s)}<div class="grow"><p class="ar-qn">Câu ${s.qIndex + 1}<small>/${s.total}</small></p>
      <div class="ar-prog" role="progressbar" aria-label="Tiến độ câu hỏi" aria-valuemin="1" aria-valuemax="${s.total}" aria-valuenow="${s.qIndex + 1}"><span style="width:${((s.qIndex + 1) / s.total) * 100}%"></span></div></div></div>`;

  const tileSize = (t) => (t.length > 90 ? "is-s" : t.length > 35 ? "is-m" : "");
  const optKeys = (s) => Object.keys(s.question.options).filter((k) => LETTERS.includes(k));
  function tile(s, k, { interactive = false, picked = null, reveal = false, hidden = [] } = {}) {
    const q = s.question;
    const text = String(q.options[k]);
    const right = reveal && q.correct === k;
    const dim = reveal ? !right : !!picked && picked !== k;
    const out = !reveal && hidden.includes(k); // bị 50:50 loại
    const cls = `ar-tile ${tileSize(text)} ${dim ? "is-dim" : ""} ${right ? "is-right" : ""} ${picked === k ? "is-picked" : ""} ${out ? "is-out" : ""}`;
    const tag = interactive ? "button" : "div";
    const attrs = interactive ? `type="button" data-live="answer" data-choice="${k}" aria-keyshortcuts="${LETTERS.indexOf(k) + 1} ${k}" ${picked || out ? "disabled" : ""}` : "";
    return `<${tag} class="${cls}" data-k="${k}" ${attrs}>${mark(k)}<span class="ar-tile-t"><span class="ar-sr">Đáp án ${k}${right ? " (đúng)" : ""}${out ? " (đã bị loại bởi 50:50)" : ""}: </span>${esc(text)}</span><span class="ar-tick" aria-hidden="true">${ICON.check}</span></${tag}>`;
  }
  const tiles = (s, opts) => {
    const keys = optKeys(s);
    return `<div class="ar-tiles${keys.length === 2 ? " is-judge" : ""}" role="group" aria-label="${keys.length === 2 ? "Chọn Đúng hoặc Sai" : "Các đáp án"}">${keys.map((k) => tile(s, k, opts)).join("")}</div>`;
  };

  /* ---------- Đội ---------- */
  const teamTag = (r) => (typeof r.team === "number" ? ` <small class="ar-team-tag" data-team="${r.team}">${esc(teamName(r.team))}</small>` : "");
  function teamBoardHtml(s, myTeam) {
    if (!s.teamBoard || !s.teamBoard.length) return "";
    return `<div class="ar-panel ar-teams-panel"><h2 class="ar-title-s">Bảng xếp hạng đội</h2>
      <ol class="ar-board ar-team-board" aria-label="Xếp hạng đội theo điểm trung bình">${s.teamBoard.map((t) => `<li class="ar-row ar-team-row${t.team === myTeam ? " is-me" : ""}" data-team="${t.team}"><span class="ar-rk ${t.rank <= 3 ? `r${t.rank}` : ""}">${t.rank}</span><span class="ar-nm">${esc(teamName(t.team))}${t.team === myTeam ? " <small>(Đội của bạn)</small>" : ""}<small class="ar-team-sub">${t.members} người</small></span><span class="ar-sc" data-score="${t.score}">${fmt(t.score)}</span></li>`).join("")}</ol>
      <p class="ar-hint">Điểm đội = điểm trung bình của các thành viên.</p></div>`;
  }
  function rosterHtml(s) {
    const n = s.options?.teams || 0;
    const cols = Array.from({ length: n }, (_, t) => ({ t, list: (s.roster || []).filter((r) => r.team === t) }));
    return `<div class="ar-roster-teams">${cols.map(({ t, list }) => `<section class="ar-team-col" data-team="${t}" aria-label="${esc(teamName(t))}, ${list.length} người"><h3>${esc(teamName(t))} <small>${list.length}</small></h3><ul class="ar-bubbles">${list.map((r) => `<li class="ar-bubble${r.me ? " is-me" : ""}">${esc(r.name)}</li>`).join("") || '<li class="ar-empty">Chưa có ai</li>'}</ul></section>`).join("")}</div>`;
  }

  /* ---------- Bảng xếp hạng ---------- */
  const rankCell = (r) => `<span class="ar-rk ${r.rank <= 3 ? `r${r.rank}` : ""}">${r.rank === 1 ? ICON.crown : r.rank}<span class="ar-sr">${r.rank === 1 ? "Hạng 1" : ""}</span></span>`;
  const boardRow = (r, gain) => `<li class="ar-row${r.me ? " is-me" : ""}" data-name="${esc(r.name)}" ${r.me ? 'aria-current="true"' : ""}>${rankCell(r)}
      <span class="ar-nm">${esc(r.name)}${r.me ? " <small>(Bạn)</small>" : ""}${teamTag(r)}</span>
      ${r.streak >= 2 ? `<span class="ar-fire" title="Chuỗi ${r.streak} câu">${ICON.flame}${r.streak}<span class="ar-sr"> câu đúng liên tiếp</span></span>` : ""}
      ${gain && r.gained ? `<span class="ar-gain-s">+${fmt(r.gained)}</span>` : ""}
      <span class="ar-sc" data-score="${r.score}">${fmt(r.score)}</span></li>`;
  function board(rows, { gain = false, me = null } = {}) {
    // Hàng của bản thân luôn thấy được: nằm trong danh sách thì dính mép (sticky), nằm ngoài thì ghim ở đáy.
    const inList = rows.some((r) => r.me);
    const pin = me && !inList ? `<div class="ar-pin"><ol class="ar-board">${boardRow({ rank: me.rank, name: me.name, score: me.score, streak: me.streak, gained: 0, me: true }, false)}</ol></div>` : "";
    return `<div class="ar-boardwrap"><ol class="ar-board" data-board ${rows.length > 6 ? "data-long" : ""}>${rows.map((r) => boardRow(r, gain)).join("")}</ol>${pin}</div>`;
  }
  /** Đổi chỗ mượt (FLIP) + điểm đếm số, so với bảng của lần hiển thị trước. */
  function animateBoard() {
    const ul = view.querySelector("[data-board]");
    const s = L.state;
    if (!ul || !s) return;
    const key = `${s.phase}|${s.qIndex}`;
    const rows = [...ul.children];
    const cur = new Map(rows.map((li, i) => [li.dataset.name, { i, score: Number(li.querySelector(".ar-sc").dataset.score) }]));
    const prev = A.board;
    A.board = { key, map: cur };
    if (prev && prev.key === key) return; // cùng một màn hình vẽ lại: hiện thẳng trạng thái cuối
    const pitch = rows.length > 1 ? rows[1].offsetTop - rows[0].offsetTop : 0;
    rows.forEach((li, i) => {
      const sc = li.querySelector(".ar-sc");
      const to = Number(sc.dataset.score);
      const before = prev ? prev.map.get(li.dataset.name) : null;
      if (before) {
        if (before.i !== i && pitch && !reduced()) {
          li.style.transition = "none";
          li.style.transform = `translateY(${(before.i - i) * pitch}px)`;
          li.style.zIndex = before.i > i ? 3 : 1;
        }
        fx()?.countUp(sc, to, { from: before.score, dur: 800 });
      } else {
        li.classList.add("is-enter");
        li.style.animationDelay = `${Math.min(i, 10) * 60}ms`;
        fx()?.countUp(sc, to, { from: 0, dur: 800 });
      }
    });
    void ul.offsetHeight;
    rows.forEach((li) => {
      if (li.style.transform) {
        li.style.transition = "transform 700ms var(--ease)";
        li.style.transform = "";
      }
    });
  }

  /* ---------- Podium ---------- */
  function podiumHtml(lb) {
    const col = (p, cls, n) => (p
      ? `<div class="ar-pod ${cls}"><div class="ar-pod-who">${n === 1 ? ICON.crown.replace("<svg ", '<svg class="ar-crown" ') : ""}<strong>${esc(p.name)}</strong><span>${fmt(p.score)}</span></div><div class="ar-pod-col">${n}</div></div>`
      : `<div class="ar-pod ${cls} ghost"></div>`);
    const [first, second, third] = lb;
    return `<div class="ar-podium" aria-hidden="true">${col(second, "p2", 2)}${col(first, "p1", 1)}${col(third, "p3", 3)}</div>
      <ol class="ar-sr">${lb.slice(0, 3).map((p) => `<li>Hạng ${p.rank}: ${esc(p.name)}, ${fmt(p.score)} điểm</li>`).join("")}</ol>`;
  }

  /* ---------- Host ---------- */
  function hostScreen(s) {
    if (s.phase === "lobby") {
      return stage(s, "host", "lobby", `<div class="ar-lobby">
        <div class="ar-panel ar-join"><p style="font-weight:700;color:var(--muted)">Truy cập <strong>${esc(location.host)}</strong>, chọn Đấu trực tiếp và nhập mã</p>
          <h1 class="ar-code" id="ar-focus" tabindex="-1" aria-label="Mã phòng ${s.code.split("").join(" ")}">${esc(s.code)}</h1>
          <div class="ar-join-btns ar-aux">
            <button type="button" data-live="copy" data-what="mã phòng" data-text="${esc(s.code)}" class="btn btn-secondary btn-sm">${ICON.copy.replace("<svg ", '<svg width="16" height="16" ')}Sao chép mã</button>
            <button type="button" data-live="copy" data-what="liên kết" data-text="${esc(joinUrl(s))}" class="btn btn-secondary btn-sm">${ICON.copy.replace("<svg ", '<svg width="16" height="16" ')}Sao chép liên kết tham gia</button>
          </div></div>
        <div class="ar-panel ar-qr"><div class="ar-qr-box" id="ar-qr">Đang tạo mã QR…</div><p style="margin:0;font-weight:800">Quét để vào phòng</p></div>
        <div class="ar-roster">
          <div class="ar-roster-head"><p class="ar-count">${ICON.users.replace("<svg ", '<svg width="22" height="22" style="vertical-align:-4px;margin-right:.4rem" ')}<b id="live-players">${s.playerCount}</b>/${MAX_PLAYERS} người chơi</p>
            <button type="button" id="live-start" data-live="start" class="btn btn-primary btn-lg" ${s.playerCount < 1 ? "disabled" : ""}>Bắt đầu (${s.total} câu) <kbd class="ar-kbd ar-aux">Space</kbd></button></div>
          ${s.options?.teams ? `<div id="live-roster" aria-live="polite">${rosterHtml(s)}</div>` : `<ul id="live-names" class="ar-bubbles" aria-live="polite" aria-label="Người chơi trong phòng"></ul>`}</div></div>`);
    }

    if (s.phase === "question") {
      return stage(s, "host", "question", `${qHead(s)}${s.options?.reactions ? '<div class="ar-rx" id="ar-rx" aria-hidden="true"></div><p class="ar-sr" id="ar-rx-live" role="status" aria-live="polite"></p>' : ""}
        <div class="ar-q ar-panel"><div class="ar-q-meta"><span>Câu ${s.qIndex + 1}/${s.total}</span><span class="ar-answered">${answeredHtml()} đã trả lời</span></div>
          <h1 class="ar-q-t" id="ar-focus" tabindex="-1">${esc(s.question.text)}</h1></div>
        ${tiles(s, {})}
        <div class="ar-host-foot"><span class="ar-aux" style="opacity:.85;font-size:.9rem">Nhấn <kbd class="ar-kbd">Space</kbd> để hiện đáp án sớm</span><button type="button" data-live="next" class="btn btn-secondary btn-lg">Hiện đáp án ngay</button></div>`);
    }

    if (s.phase === "reveal") {
      const q = s.question;
      const last = s.qIndex + 1 >= s.total;
      const total = Math.max(1, Object.values(q.counts).reduce((a, b) => a + b, 0));
      const chart = optKeys(s).map((k, i) => {
        const n = q.counts[k] || 0;
        const pct = Math.round((n / total) * 100);
        return `<div class="ar-col ${q.correct === k ? "is-right" : ""}" data-k="${k}" style="--i:${i};--p:${(n / total).toFixed(3)}"><span class="ar-col-v">${pct}%<span class="ar-sr"> — ${n} người chọn ${k}</span></span><div class="ar-col-bar"></div>${mark(k)}</div>`;
      }).join("");
      return stage(s, "host", "reveal", `${s.options?.reactions ? '<div class="ar-rx" id="ar-rx" aria-hidden="true"></div><p class="ar-sr" id="ar-rx-live" role="status" aria-live="polite"></p>' : ""}<div class="ar-reveal">
        <div>
          <div class="ar-panel"><div class="ar-q-meta"><span>Câu ${s.qIndex + 1}/${s.total}</span><span>${s.answeredCount}/${s.playerCount} đã trả lời</span></div><h1 class="ar-q-t" id="ar-focus" tabindex="-1" style="font-size:clamp(1.2rem,2.6vw,2rem)">${esc(q.text)}</h1></div>
          ${tiles(s, { reveal: true })}
          <div class="ar-panel"><h2 class="ar-title-s">Phân bố đáp án</h2><div class="ar-chart">${chart}</div></div>
          ${q.explanation ? `<div class="ar-expl"><b>Giải thích</b>${esc(q.explanation)}</div>` : ""}
        </div>
        <div>${teamBoardHtml(s, -1)}<div class="ar-panel"><h2 class="ar-title-s">Bảng xếp hạng</h2>${board(s.leaderboard, { gain: true })}</div>
          <button type="button" data-live="next" class="btn btn-primary btn-lg" style="width:100%">${last ? "Xem kết quả cuối" : "Câu tiếp theo"} <kbd class="ar-kbd ar-aux">Space</kbd></button></div></div>`);
    }

    return stage(s, "host", "finished", `<h1 class="ar-fin-title" id="ar-focus" tabindex="-1">Kết quả cuối cùng</h1>${podiumHtml(s.leaderboard)}
      ${teamBoardHtml(s, -1) ? `<div style="margin-top:1.25rem">${teamBoardHtml(s, -1)}</div>` : ""}
      <div class="ar-panel" style="margin-top:1.25rem"><h2 class="ar-title-s">Toàn bộ bảng xếp hạng cá nhân</h2>${board(s.leaderboard)}</div>
      <div class="ar-fin-actions"><a href="#/live/host" class="btn btn-primary btn-lg">Chơi lại (tạo trận mới)</a><a href="#/" class="btn btn-secondary btn-lg">Về trang Hôm nay</a><a href="#/live" class="btn btn-secondary btn-lg">Trang đấu trực tiếp</a></div>`);
  }

  /* ---------- Player ---------- */
  /** "Còn X điểm nữa vượt <tên>" — tính từ leaderboard có sẵn trong state. */
  function chaseLine(s) {
    const me = s.me;
    const lb = s.leaderboard;
    const i = lb.findIndex((r) => r.me);
    if (me.rank === 1) return lb[1] ? `Bạn đang dẫn đầu, hơn ${esc(lb[1].name)} ${fmt(me.score - lb[1].score)} điểm.` : "Bạn đang dẫn đầu!";
    if (i > 0) return `Còn ${fmt(lb[i - 1].score - me.score + 1)} điểm nữa vượt ${esc(lb[i - 1].name)}.`;
    if (i === -1 && lb.length) return `Còn ${fmt(Math.max(1, lb[lb.length - 1].score - me.score + 1))} điểm nữa để vào top ${lb.length}.`;
    return "";
  }

  /** Thanh quyền trợ giúp (chỉ khi phòng bật). Trạng thái do MÁY CHỦ quyết định; nút chỉ phản ánh me.used/me.armed. */
  function powerBar(s) {
    if (!s.options?.powerups || !s.me) return "";
    const me = s.me;
    const locked = !!(me.answered || L.localChoice);
    const judge = optKeys(s).length === 2;
    const btn = (k) => {
      const used = !!me.used?.[k];
      const armed = !!me.armed?.[k];
      const na = k === "fifty" && judge;
      const state = armed ? "Đang bật" : used ? "Đã dùng" : na ? "Không dùng được" : locked ? "Đã trả lời" : "Sẵn sàng";
      return `<button type="button" class="ar-pu${armed ? " is-armed" : ""}" data-live="powerup" data-kind="${k}" aria-pressed="${armed}" ${armed || used || na || locked ? "disabled" : ""}><b>${POWER[k].label}</b><small>${state}</small><span class="ar-sr">. ${POWER[k].hint}</span></button>`;
    };
    return `<div class="ar-pus" role="group" aria-label="Quyền trợ giúp, mỗi loại dùng một lần trong trận">${["double", "fifty", "shield"].map(btn).join("")}</div>`;
  }
  const reactBar = (s) => (s.options?.reactions && s.me
    ? `<div class="ar-rxbar" role="group" aria-label="Gửi cảm xúc cho cả phòng">${REACTIONS.map((e) => `<button type="button" data-live="react" data-emoji="${e}" aria-label="Gửi ${e}">${e}</button>`).join("")}</div>`
    : "");

  function playerScreen(s) {
    const me = s.me;
    if (s.phase === "lobby") {
      return stage(s, "play", "lobby", `<div class="ar-wait"><span class="ar-ico ar-breathe" style="width:4.5rem;height:4.5rem;background:rgba(255,255,255,.16);color:#fff">${ICON.hourglass}</span>
        <h1 id="ar-focus" tabindex="-1">Bạn đã vào phòng ${esc(s.code)}</h1>
        <p style="margin:0;opacity:.9">${esc(s.title)} · ${s.total} câu · ${s.timeSec} giây mỗi câu</p>
        <p class="ar-breathe" style="margin:0;font-weight:800">Đang chờ người tổ chức bắt đầu…</p>
        <p class="ar-count">${ICON.users.replace("<svg ", '<svg width="20" height="20" style="vertical-align:-3px;margin-right:.4rem" ')}<b id="live-players">${s.playerCount}</b>/${MAX_PLAYERS} người chơi</p>
        ${s.options?.teams
    ? `<div class="ar-teampick" role="radiogroup" aria-label="Chọn đội của bạn">${Array.from({ length: s.options.teams }, (_, t) => `<button type="button" role="radio" class="ar-teambtn" data-live="team" data-team="${t}" aria-checked="${me.team === t}">${esc(teamName(t))}</button>`).join("")}</div>
          <p class="ar-hint" style="color:#fff;opacity:.85">Bạn đang ở ${esc(teamName(me.team ?? 0))}. Có thể đổi đội trước khi trận bắt đầu. Điểm đội là trung bình của các thành viên.</p>
          <div id="live-roster" aria-live="polite">${rosterHtml(s)}</div>`
    : `<ul id="live-names" class="ar-bubbles" style="justify-content:center" aria-live="polite" aria-label="Người chơi trong phòng"></ul>`}</div>`);
    }

    if (s.phase === "question") {
      const picked = me.choice || L.localChoice;
      return stage(s, "play", "question", `${qHead(s)}
        <div class="ar-q ar-panel"><h1 class="ar-q-t" id="ar-focus" tabindex="-1">${esc(s.question.text)}</h1></div>
        ${picked ? `<p class="ar-lock" role="status">${ICON.lock}<span>Đã khóa — chờ mọi người<span class="ar-sr"> (bạn chọn ${esc(picked)})</span> · ${answeredHtml()} đã trả lời</span></p>` : ""}
        ${powerBar(s)}
        ${tiles(s, { interactive: true, picked, hidden: me.hidden || [] })}
        ${reactBar(s)}`);
    }

    if (s.phase === "reveal") {
      const q = s.question;
      const ok = me.answered && me.wasCorrect;
      const kind = ok ? "ok" : me.answered ? "bad" : "late";
      const prevRank = A.ranks[s.qIndex - 1];
      const delta = prevRank ? prevRank - me.rank : 0;
      const chase = chaseLine(s);
      return stage(s, "play", "reveal", `<div class="ar-result is-${kind}">
          <span class="ar-result-ico">${ok ? ICON.check : me.answered ? ICON.cross : ICON.clock}</span>
          <h1 id="ar-focus" tabindex="-1">${ok ? "Chính xác!" : me.answered ? "Chưa đúng" : "Hết giờ"}</h1>
          ${ok ? `<p class="ar-gain"><span id="ar-gain">+${fmt(me.gained)}</span> điểm</p>` : `<p class="ar-ans">Đáp án đúng: ${esc(q.correct)}. ${esc(q.options[q.correct])}</p>`}
          ${ok && me.streak >= 2 ? `<span class="ar-streak">🔥 Chuỗi ×${me.streak}</span>` : ""}
          ${me.shielded ? `<span class="ar-streak">🛡️ Khiên đã giữ chuỗi ×${me.streak} của bạn</span>` : ""}
          <div class="ar-rankbox">
            <div class="ar-stat"><small>Hạng hiện tại</small><strong>${me.rank}<span style="opacity:.7;font-size:.6em">/${s.playerCount}</span>${delta ? `<span class="ar-delta">${delta > 0 ? ICON.up : ICON.down}${Math.abs(delta)}<span class="ar-sr"> ${delta > 0 ? "hạng lên" : "hạng xuống"} so với câu trước</span></span>` : ""}</strong></div>
            <div class="ar-stat"><small>Tổng điểm</small><strong id="ar-total">${fmt(me.score)}</strong></div></div>
          ${chase ? `<p class="ar-chase">${chase}</p>` : ""}
          <p class="ar-lock">${s.qIndex + 1 >= s.total ? "Chờ kết quả cuối cùng…" : "Chờ câu tiếp theo…"}</p>
        </div>
        <div class="ar-more">
          ${reactBar(s)}
          ${q.explanation ? `<div class="ar-panel"><h2 class="ar-title-s">Giải thích</h2><p style="margin:0;line-height:1.55">${esc(q.explanation)}</p></div>` : ""}
          ${teamBoardHtml(s, me.team)}
          <div class="ar-panel"><h2 class="ar-title-s">Bảng xếp hạng</h2>${board(s.leaderboard, { gain: true, me })}</div></div>`);
    }

    const top3 = me.rank <= 3 && s.playerCount > 2;
    return stage(s, "play", "finished", `<h1 class="ar-fin-title" id="ar-focus" tabindex="-1">Kết quả cuối cùng</h1>${podiumHtml(s.leaderboard)}
      <section class="ar-panel ar-me-card" aria-label="Kết quả của bạn"><h2>${top3 ? "🏆 " : ""}Hạng ${me.rank}/${s.playerCount}</h2><p class="ar-hint" style="margin-top:.25rem">${esc(s.title)}</p>
        <dl class="ar-stats"><div><dt>Điểm</dt><dd>${fmt(me.score)}</dd></div><div><dt>Câu đúng</dt><dd>${me.correct}/${s.total}</dd></div><div><dt>Chuỗi dài nhất</dt><dd>${L.bestStreak}</dd></div></dl>
        <div class="ar-share"><label><input type="checkbox" id="ar-share-name"> Hiện tên của tôi trên thẻ</label><button type="button" class="btn btn-secondary" data-live="share">Chia sẻ thẻ kết quả</button></div></section>
      <div class="ar-reward" style="margin-top:1rem">${window.LabGame?.rewardHtml(L.reward) || ""}</div>
      ${teamBoardHtml(s, me.team) ? `<div style="margin-top:1rem">${teamBoardHtml(s, me.team)}</div>` : ""}
      <div class="ar-panel" style="margin-top:1rem"><h2 class="ar-title-s">Bảng xếp hạng</h2>${board(s.leaderboard, { me })}</div>
      <div class="ar-fin-actions"><a href="#/live" class="btn btn-primary btn-lg">Chơi lại</a><a href="#/" class="btn btn-secondary btn-lg">Về trang Hôm nay</a><a href="#/profile" class="btn btn-secondary btn-lg">Xem thành tích</a></div>`);
  }

  /* ---------- Thẻ kết quả (canvas → PNG) ---------- */
  async function shareResult() {
    const s = L.state;
    const me = s && s.me;
    if (!me) return;
    try {
      await document.fonts?.load?.('800 64px "Plus Jakarta Sans"');
    } catch {
      /* dùng font hệ thống */
    }
    const W = 1080, H = 1350;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const font = (w, px, mono) => `${w} ${px}px ${mono ? '"JetBrains Mono", ui-monospace, monospace' : '"Plus Jakarta Sans", system-ui, sans-serif'}`;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#312E81");
    bg.addColorStop(1, "#5B21B6");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.1;
    g.fillStyle = "#fff";
    g.font = font(800, 220);
    [["▲", 60, 240], ["◆", 820, 330], ["●", 130, 1230], ["■", 800, 1200]].forEach(([ch, x, y]) => g.fillText(ch, x, y));
    g.globalAlpha = 1;
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.font = font(800, 54);
    g.fillText("LabLuyen · Đấu trực tiếp", W / 2, 150);
    g.font = font(600, 40);
    g.globalAlpha = 0.85;
    g.fillText(trunc(s.title, 44), W / 2, 230);
    g.globalAlpha = 1;
    const card = (x, yy, w, h) => { g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.roundRect(x, yy, w, h, 36); g.fill(); };
    card(110, 380, 860, 330);
    g.fillStyle = "#FDE68A";
    g.font = font(800, 56);
    g.fillText("HẠNG", W / 2, 470);
    g.fillStyle = "#fff";
    g.font = font(800, 210, true);
    g.fillText(`${me.rank}`, W / 2, 640);
    g.font = font(700, 48);
    g.fillText(`trên ${s.playerCount} người chơi`, W / 2, 690);
    const stats = [["Điểm", fmt(me.score)], ["Câu đúng", `${me.correct}/${s.total}`], ["Chuỗi dài nhất", String(L.bestStreak)]];
    stats.forEach(([label, val], i) => {
      const x = 110 + i * 295;
      card(x, 760, 270, 220);
      g.fillStyle = "#fff";
      g.font = font(800, 64, true);
      g.fillText(val, x + 135, 880);
      g.font = font(600, 30);
      g.globalAlpha = 0.85;
      g.fillText(label, x + 135, 935);
      g.globalAlpha = 1;
    });
    if ($("#ar-share-name")?.checked) {
      g.font = font(800, 54);
      g.fillText(trunc(me.name, 22), W / 2, 1100);
    }
    g.font = font(600, 34);
    g.globalAlpha = 0.8;
    g.fillText(`${location.host} — Luyện thi THPT`, W / 2, 1270);
    const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    if (!blob) return toast("Không tạo được ảnh kết quả", "error");
    if (!fx()) return toast("Chưa tải xong tính năng chia sẻ. Hãy thử lại sau giây lát.", "error");
    const res = await fx().share(blob, `labluyen-arena-hang-${me.rank}.png`, { title: "LabLuyen – Đấu trực tiếp", text: `Mình xếp hạng ${me.rank}/${s.playerCount} trong trận đấu trên LabLuyen!` });
    if (res === "downloaded") toast("Đã tải ảnh kết quả về máy", "success");
  }

  /* =================================================================
   * Vòng đời giao diện Arena
   * ================================================================= */
  function arenaOn() {
    document.body.classList.add("ar-room");
    Object.assign(A, { names: new Set(), board: null, ranks: {}, tickSec: -1, key: "", done: {}, busy: false, wasBad: false });
    if (!$("#ar-live")) {
      const d = document.createElement("div");
      d.id = "ar-live";
      d.className = "ar-sr";
      d.setAttribute("role", "status");
      d.setAttribute("aria-live", "polite");
      document.body.appendChild(d);
    }
  }
  function arenaOff() {
    if (!document.body.classList.contains("ar-room") && !A.proj) return;
    document.body.classList.remove("ar-room");
    setProjector(false);
    A.timers.forEach(clearTimeout);
    A.timers = [];
    if (A.stopConfetti) A.stopConfetti();
    A.stopConfetti = null;
    $("#ar-live")?.remove();
    $("#ar-net")?.remove();
  }

  /** Chế độ máy chiếu: Fullscreen API + chữ lớn + ẩn điều khiển phụ. iPhone không có Fullscreen API nên vẫn có phần chữ lớn. */
  function setProjector(on) {
    A.proj = on;
    document.documentElement.classList.toggle("ar-proj", on);
    document.querySelectorAll('[data-live="proj"]').forEach((b) => {
      b.setAttribute("aria-pressed", String(on));
      b.innerHTML = `${on ? ICON.compress : ICON.expand}<span class="ar-aux-t">Chế độ máy chiếu</span>`;
    });
    try {
      if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
      else if (!on && document.fullscreenElement) document.exitFullscreen?.()?.catch(() => {});
    } catch {
      /* ignore */
    }
  }
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && A.proj) setProjector(false); // người dùng bấm Esc
  });

  function announce(text) {
    const el = $("#ar-live");
    if (!el) return;
    el.textContent = "";
    setTimeout(() => {
      if (el.isConnected) el.textContent = text;
    }, 60);
  }

  let qrLoading = null;
  function paintQr(s) {
    const box = $("#ar-qr");
    if (!box) return;
    qrLoading =
      window.LabQR ? Promise.resolve() : qrLoading ||
      new Promise((res, rej) => {
        const el = document.createElement("script");
        el.src = "qr.js";
        el.async = true;
        el.onload = res;
        el.onerror = () => { qrLoading = null; rej(new Error("qr")); };
        document.head.appendChild(el);
      });
    qrLoading
      .then(() => {
        const svg = window.LabQR.svg(joinUrl(s));
        const target = $("#ar-qr");
        if (!target) return;
        if (svg) target.innerHTML = svg;
        else target.textContent = "Không tạo được mã QR. Hãy dùng mã phòng.";
      })
      .catch(() => {
        const target = $("#ar-qr");
        if (target) target.textContent = "Không tải được mã QR. Hãy dùng mã phòng.";
      });
  }

  /** Banner mạng yếu dựa trên L.fails (do vòng poll cập nhật). Chạy mỗi 200ms theo L.tick. */
  function syncNet() {
    if (!document.body.classList.contains("ar-room")) return;
    const bad = L.fails >= 2 || A.offline;
    let el = $("#ar-net");
    if (bad) {
      A.wasBad = true;
      clearTimeout(A.netTimer);
      if (!el) {
        el = document.createElement("div");
        el.id = "ar-net";
        el.className = "ar-net";
        el.setAttribute("role", "status");
        el.innerHTML = '<i aria-hidden="true"></i><span>Mất kết nối, đang thử lại…</span>';
        document.body.appendChild(el);
      } else if (el.classList.contains("is-ok")) {
        el.classList.remove("is-ok");
        el.querySelector("span").textContent = "Mất kết nối, đang thử lại…";
      }
    } else if (A.wasBad) {
      A.wasBad = false;
      if (el) {
        el.classList.add("is-ok");
        el.querySelector("span").textContent = "Đã kết nối lại";
        A.netTimer = setTimeout(() => el.remove(), 1800);
      }
    }
  }
  window.addEventListener("offline", () => { A.offline = true; });
  window.addEventListener("online", () => { A.offline = false; });

  /* =================================================================
   * Polling + rendering
   * ================================================================= */
  function startRoom(mode, code) {
    stopPolling();
    Object.assign(L, { mode, code, sig: "", state: null, localChoice: null, localQ: -1, rewarded: false, reward: null, bestStreak: 0, fails: 0, ver: "", since: 0, rxInit: false });
    A.rxCount = {};
    A.rxUntil = 0;
    L.host = mode === "host" ? readHost(code) || "" : "";
    L.pid = mode === "play" ? read(`labluyen_live_pid_${code}`) || "" : "";
    if (mode === "host" && !L.host) return errorPanel("Tab này không giữ quyền điều khiển phòng (quyền chỉ được lưu trong tab đã tạo phòng). Hãy quay lại đúng tab đó hoặc tạo phòng mới.");
    if (mode === "play" && !L.pid) {
      location.hash = `#/live/join/${code}`;
      return;
    }
    arenaOn();
    view.innerHTML = `<div class="ar ar--wait ar--${mode === "host" ? "host" : "play"}">${BGSHAPES}<div class="ar-body"><p class="ar-wait ar-breathe" style="font-weight:800;margin-top:30vh">Đang vào phòng ${esc(code)}…</p></div></div>`;

    poll(L.run);
    L.tick = setInterval(updateTimer, 200);
  }

  /**
   * Chu kỳ poll thích ứng (P7·M5): sảnh chờ chậm hơn, trong câu hỏi nhanh hơn (và hỏi ngay khi hết giờ để sang "reveal" kịp thời).
   * Có jitter nhẹ để hàng trăm máy không đồng loạt gọi cùng một lúc. Tab ẩn thì thưa hơn.
   */
  function pollDelay() {
    const s = L.state;
    const away = document.hidden;
    let d = away ? 6000 : 1500;
    if (s && s.phase === "lobby") d = away ? 6000 : 3000;
    else if (s && s.phase === "question") {
      d = away ? 4000 : 1000;
      const remaining = s.deadline - (Date.now() + L.offset);
      if (remaining > 0 && remaining + 150 < d) d = remaining + 150;
    }
    return Math.round(d * (0.92 + Math.random() * 0.16));
  }

  /** Một vòng hỏi trạng thái phòng; tự đặt lịch cho vòng kế tiếp. `run` cũ hơn L.run nghĩa là vòng này đã bị thay thế. */
  async function poll(run) {
    if (run !== L.run) return;
    let delay = document.hidden ? 5000 : 1500;
    try {
      const query = { code: L.code, ...(L.mode === "host" ? { host: L.host } : { pid: L.pid }) };
      if (L.ver) query.v = L.ver; // không có gì mới → máy chủ trả {unchanged:true, serverNow} rất nhỏ
      if (L.mode === "host" && L.since) query.since = String(L.since);
      const state = await api("GET", null, query);
      if (run !== L.run) return;
      L.fails = 0;
      L.offset = state.serverNow - Date.now();
      handleReactions(state);
      if (!state.unchanged) {
        onState(state);
        if (state.phase === "finished") return;
      }
      delay = pollDelay();
    } catch (e) {
      if (run !== L.run) return;
      // 404: phòng không có/đã hết hạn. 503 ngay lần đầu: máy chủ chưa nối Redis — thử lại cũng vô ích.
      if (e.status === 404 || (e.status === 503 && !L.state)) return errorPanel(e.message);
      L.fails++;
      if (L.fails === 3) toast("Mất kết nối, đang thử lại…", "error");
    }
    L.timer = setTimeout(() => poll(run), delay);
  }

  /** Cảm xúc nổi (chỉ host nhận). Lô đầu tiên là lịch sử trước khi mở màn hình → bỏ qua. */
  function handleReactions(state) {
    if (L.mode !== "host" || !Array.isArray(state.reactions)) return;
    const first = !L.rxInit;
    L.rxInit = true;
    if (state.reactionsAt) L.since = state.reactionsAt;
    if (first || !state.reactions.length) return;
    spawnReactions(state.reactions);
  }
  function spawnReactions(list) {
    const box = $("#ar-rx");
    const live = $("#ar-rx-live");
    if (live) live.textContent = list.map((r) => `${r.emoji} ${r.count}`).join(", ");
    if (!box) return;
    if (reduced()) {
      box.innerHTML = `<span class="ar-rx-chip">${list.map((r) => `${r.emoji}×${r.count}`).join(" ")}</span>`;
      clearTimeout(A.rxTimer);
      A.rxTimer = setTimeout(() => (box.innerHTML = ""), 2200);
      return;
    }
    list.forEach((r) => {
      for (let i = 0; i < Math.min(r.count, 5); i++) {
        if (box.children.length > 40) box.firstChild.remove();
        const el = document.createElement("span");
        el.className = "ar-rx-i";
        el.textContent = r.emoji;
        el.style.setProperty("--x", `${6 + Math.random() * 88}%`);
        el.style.setProperty("--d", `${Math.round(Math.random() * 350)}ms`);
        box.appendChild(el);
        setTimeout(() => el.remove(), 3400);
      }
    });
  }

  /** Huỷ mọi vòng polling đang chạy/đang chờ rồi bắt đầu lại sau `delay` ms (không bao giờ tạo hai chuỗi song song). */
  function resumePolling(delay) {
    clearTimeout(L.timer);
    const run = ++L.run;
    L.timer = setTimeout(() => poll(run), delay);
  }

  function onState(state) {
    L.state = state;
    if (state.version) L.ver = state.version;
    if (L.mode === "play" && !state.me) return errorPanel("Bạn chưa có trong phòng này. Hãy nhập mã và tên để tham gia lại.");
    if (state.me) L.bestStreak = Math.max(L.bestStreak, state.me.streak || 0);
    if (L.mode === "play" && state.phase === "finished" && !L.rewarded && state.me) {
      L.rewarded = true;
      L.reward = window.LabGame?.awardLive({
        code: state.code, rank: state.me.rank, players: state.playerCount, correct: state.me.correct, total: state.total, bestStreak: L.bestStreak, title: state.title,
      }) || null;
    }
    // Đáp án vừa bấm chỉ có hiệu lực với đúng câu đã chọn (giữ qua pha reveal để hiện kết quả của câu đó).
    // Sang câu mới / về sảnh / kết thúc thì phải xóa, nếu không học sinh sẽ kẹt ở "Đã gửi đáp án" và không trả lời được nữa.
    if (L.localChoice && (state.qIndex !== L.localQ || state.phase === "lobby" || state.phase === "finished")) L.localChoice = null;
    // P7·M5: đội và quyền trợ giúp cũng làm đổi giao diện (đổi đội, bật quyền, đáp án bị 50:50 loại).
    const m = state.me;
    const extra = m ? `${m.team ?? ""}${m.used ? `${+!!m.used.double}${+!!m.used.fifty}${+!!m.used.shield}${+!!(m.armed && m.armed.double)}${+!!(m.armed && m.armed.shield)}${(m.hidden || []).join("")}` : ""}` : "";
    const sig = `${state.phase}|${state.qIndex}|${state.me?.answered ? 1 : 0}|${L.localChoice || ""}|${L.reward ? 1 : 0}|${extra}`;
    let fresh = false;
    if (sig !== L.sig) {
      L.sig = sig;
      view.innerHTML = L.mode === "host" ? hostScreen(state) : playerScreen(state);
      fresh = true;
      if (state.phase === "finished") window.scrollTo(0, 0);
    }
    patch(state);
    updateTimer();
    if (fresh) afterRender(state);
  }

  /** Việc cần làm sau mỗi lần vẽ lại màn hình: tiêu điểm, thông báo cho trình đọc màn hình, âm thanh, hiệu ứng. */
  function afterRender(s) {
    const key = `${s.phase}|${s.qIndex}`;
    const changed = key !== A.key;
    A.key = key;
    if (changed) {
      let t = "";
      if (s.phase === "lobby") t = L.mode === "host" ? `Sảnh phòng ${s.code}. Chia sẻ mã để mọi người vào.` : `Bạn đã vào phòng ${s.code}. Đang chờ bắt đầu.`;
      else if (s.phase === "question") t = `Câu ${s.qIndex + 1} trên ${s.total}. ${s.question.text}${L.mode === "play" ? (optKeys(s).length === 2 ? ". Câu Đúng hoặc Sai: chọn bằng nút, phím 1, 2 hoặc A, B." : ". Chọn đáp án bằng nút, phím 1 đến 4 hoặc A đến D.") : ""}`;
      else if (s.phase === "reveal") {
        t = `Đáp án đúng là ${s.question.correct}.`;
        if (s.me) t += `${s.me.answered && s.me.wasCorrect ? ` Bạn trả lời đúng, được cộng ${s.me.gained} điểm.` : s.me.answered ? " Bạn trả lời chưa đúng." : " Bạn chưa trả lời."} Hạng ${s.me.rank} trên ${s.playerCount}.`;
      } else t = `Trận đấu kết thúc.${s.me ? ` Bạn xếp hạng ${s.me.rank} trên ${s.playerCount}.` : ""}`;
      announce(t);
      view.querySelector("#ar-focus")?.focus({ preventScroll: true });
    }
    if (s.phase === "lobby" && L.mode === "host") paintQr(s);
    if (s.phase === "reveal" && L.mode === "play" && s.me) {
      const ok = s.me.answered && s.me.wasCorrect;
      if (!A.done[`r${s.qIndex}`]) {
        A.done[`r${s.qIndex}`] = 1;
        play(ok ? "ding" : "buzz");
        if (ok) fx()?.countUp($("#ar-gain"), s.me.gained, { from: 0, prefix: "+", dur: 900 });
        fx()?.countUp($("#ar-total"), s.me.score, { from: Math.max(0, s.me.score - (s.me.gained || 0)), dur: 900 });
      }
      A.ranks[s.qIndex] = s.me.rank;
    }
    animateBoard();
    if (s.phase === "finished" && !A.done.fin) {
      A.done.fin = 1;
      A.timers.push(setTimeout(() => {
        A.stopConfetti = fx()?.confetti() || null;
        play("fanfare");
      }, reduced() ? 0 : 3300));
    }
  }

  function patch(state) {
    const ul = $("#live-names");
    if (ul && state.names) {
      const have = new Set([...ul.querySelectorAll(".ar-bubble")].map((li) => li.textContent));
      const mine = state.me?.name;
      state.names.forEach((n) => {
        if (have.has(n)) return;
        ul.querySelector(".ar-empty")?.remove();
        const li = document.createElement("li");
        li.className = `ar-bubble${A.names.has(n) || reduced() ? "" : " is-new"}${n === mine ? " is-me" : ""}`;
        li.textContent = n;
        ul.appendChild(li);
      });
      state.names.forEach((n) => A.names.add(n));
      if (!ul.children.length) ul.innerHTML = `<li class="ar-empty">Chưa có ai tham gia. Chia sẻ mã phòng để bắt đầu.</li>`;
    }
    const roster = $("#live-roster");
    if (roster && state.roster) {
      const html = rosterHtml(state);
      if (roster.dataset.sig !== html) {
        roster.innerHTML = html;
        roster.dataset.sig = html;
      }
    }
    setText($("#live-players"), state.playerCount);
    const an = $("#ar-an");
    if (an) {
      if (Number(an.textContent) !== state.answeredCount) (fx() ? fx().countUp(an, state.answeredCount, { dur: 450 }) : setText(an, state.answeredCount));
      setText($("#ar-at"), state.playerCount);
    }
    const start = $("#live-start");
    if (start) start.disabled = state.playerCount < 1;
  }

  function updateTimer() {
    syncNet();
    const s = L.state;
    if (!s || s.phase !== "question") return;
    const total = s.timeSec * 1000;
    const remaining = Math.max(0, s.deadline - (Date.now() + L.offset));
    const sec = Math.ceil(remaining / 1000);
    const frac = remaining / total;
    setText($("#live-time"), sec);
    const fg = $("#ar-ring-fg");
    if (fg) fg.style.strokeDashoffset = (RING_C * (1 - frac)).toFixed(1);
    const ring = $("#ar-ring");
    if (ring) {
      const tone = sec <= 5 || frac < 0.2 ? "bad" : frac < 0.5 ? "warn" : "ok";
      if (ring.dataset.tone !== tone) ring.dataset.tone = tone;
      ring.classList.toggle("is-beat", sec <= 5 && sec > 0);
    }
    if (sec <= 5 && sec > 0 && A.tickSec !== sec) {
      A.tickSec = sec;
      play("tick");
    }
  }

  /* =================================================================
   * Actions
   * ================================================================= */
  async function hostCommand(action) {
    const room = L.code;
    try {
      await api("POST", { action, code: room, hostToken: L.host });
      clearTimeout(L.timer);
      const run = ++L.run; // vô hiệu hóa vòng polling đang chờ; từ đây vòng `run` này là duy nhất
      const state = await api("GET", null, { code: room, host: L.host, ...(L.since ? { since: String(L.since) } : {}) });
      if (run !== L.run) return; // đã rời phòng trong lúc chờ
      L.offset = state.serverNow - Date.now();
      handleReactions(state);
      onState(state);
      if (state.phase !== "finished") L.timer = setTimeout(() => poll(run), 1500);
    } catch (e) {
      toast(e.message, "error");
      // Dù lỗi ở bước nào, màn hình điều khiển vẫn phải tiếp tục cập nhật (trừ khi đã rời phòng).
      if (L.mode === "host" && L.code === room && L.timer !== null) resumePolling(1500);
    }
  }
  /** Chặn bấm đúp / giữ phím Space làm nhảy cóc qua một câu: mỗi lệnh phải xong rồi mới nhận lệnh kế tiếp. */
  function hostCmd(action) {
    if (A.busy) return;
    A.busy = true;
    hostCommand(action).finally(() => { A.busy = false; });
  }
  function hostPrimary() {
    const s = L.state;
    if (!s) return;
    if (s.phase === "lobby") {
      if (s.playerCount >= 1) hostCmd("start");
    } else if (s.phase === "question" || s.phase === "reveal") hostCmd("next");
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function sendAnswer(choice) {
    if (L.localChoice) return;
    L.localChoice = choice;
    L.localQ = L.state ? L.state.qIndex : -1;
    const asked = L.localQ;
    onState({ ...L.state });
    for (let attempt = 0; ; attempt++) {
      try {
        await api("POST", { action: "answer", code: L.code, pid: L.pid, choice });
        return;
      } catch (e) {
        // Lỗi mạng (không có mã HTTP): GIỮ lựa chọn đã khóa và gửi lại — máy chủ chặn trùng bằng 409 nên gửi lại là an toàn.
        const network = e.status === undefined;
        if (network && attempt < 4 && L.localChoice === choice && L.localQ === asked && L.state?.phase === "question") {
          await sleep(1000 * (attempt + 1));
          if (L.localChoice === choice && L.localQ === asked) continue;
          return;
        }
        if (e.status === 409 && attempt > 0) return; // lần gửi trước đã tới nơi, chỉ mất phản hồi
        toast(e.message, "error");
        if (e.status !== 409) {
          L.localChoice = null;
          L.sig = "";
          onState({ ...L.state });
        }
        return;
      }
    }
  }

  /** Lấy trạng thái ngay (không chờ vòng poll kế) sau một hành động của người chơi. */
  async function refreshNow() {
    const st = await api("GET", null, { code: L.code, ...(L.mode === "host" ? { host: L.host } : { pid: L.pid }) });
    L.offset = st.serverNow - Date.now();
    onState(st);
  }
  async function setMyTeam(t) {
    if (A.busyTeam || L.mode !== "play" || L.state?.me?.team === t) return;
    A.busyTeam = true;
    try {
      await api("POST", { action: "team", code: L.code, pid: L.pid, team: t });
      await refreshNow();
      announce(`Bạn đã vào ${teamName(t)}.`);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      A.busyTeam = false;
    }
  }
  async function usePower(kind) {
    if (A.busyPu || L.mode !== "play" || !POWER[kind]) return;
    A.busyPu = true;
    try {
      await api("POST", { action: "powerup", code: L.code, pid: L.pid, kind });
      await refreshNow();
      navigator.vibrate?.(20);
      announce(kind === "fifty" ? "Đã loại hai đáp án sai." : `Đã bật ${POWER[kind].label}. ${POWER[kind].hint}.`);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      A.busyPu = false;
    }
  }
  function sendReact(emoji) {
    const s = L.state;
    if (!s || L.mode !== "play" || !REACTIONS.includes(emoji)) return;
    const now = Date.now();
    if (now < (A.rxUntil || 0)) return; // giới hạn cục bộ 1,5 giây (máy chủ cũng kiểm tra)
    if ((A.rxCount[s.qIndex] || 0) >= REACT_MAX) {
      toast("Bạn đã gửi đủ cảm xúc cho câu này.", "info");
      return;
    }
    A.rxUntil = now + REACT_GAP_MS;
    A.rxCount[s.qIndex] = (A.rxCount[s.qIndex] || 0) + 1;
    $$(".ar-rxbar button").forEach((b) => {
      b.classList.add("is-cool");
      setTimeout(() => b.classList.remove("is-cool"), REACT_GAP_MS);
    });
    navigator.vibrate?.(15);
    api("POST", { action: "react", code: L.code, pid: L.pid, emoji }).catch((e) => {
      if (e.status !== 429) toast(e.message, "error");
    });
  }

  function toggleSound() {
    const on = !soundOn();
    write("labluyen_live_sound", on ? "1" : "0");
    if (on) {
      fx()?.sound.unlock(); // đang trong thao tác của người dùng nên được phép bật âm thanh
      fx()?.sound.play("pick");
    }
    document.querySelectorAll('[data-live="sound"]').forEach((b) => {
      b.setAttribute("aria-pressed", String(on));
      b.innerHTML = on ? ICON.volOn : ICON.volOff;
    });
    toast(on ? "Đã bật âm thanh" : "Đã tắt âm thanh", "info");
  }

  document.addEventListener("pointerdown", () => {
    if (document.body.classList.contains("ar-room") && soundOn()) fx()?.sound.unlock();
  }, { passive: true });

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-live]");
    if (!el) return;
    switch (el.dataset.live) {
      case "start": hostCmd("start"); break;
      case "next": hostCmd("next"); break;
      case "answer":
        navigator.vibrate?.(25);
        sendAnswer(el.dataset.choice);
        break;
      case "copy": {
        const what = el.dataset.what || "liên kết";
        navigator.clipboard?.writeText(el.dataset.text).then(() => toast(`Đã sao chép ${what}`, "success"), () => toast("Không sao chép được", "error"));
        break;
      }
      case "team": setMyTeam(Number(el.dataset.team)); break;
      case "powerup": usePower(el.dataset.kind); break;
      case "react": sendReact(el.dataset.emoji); break;
      case "sound": toggleSound(); break;
      case "proj": setProjector(!A.proj); break;
      case "share": shareResult(); break;
      case "flip": el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true")); break;
      case "flip-all": A.allFlips = true; renderHostSetup(); break;
      case "reshuffle": ensurePicked(true); renderHostSetup(); break;
      case "step-next": {
        const form = $("#live-setup");
        readSetup(form);
        saveSetup();
        goStep(A.step + 1);
        break;
      }
      case "step-prev": readSetup($("#live-setup")); goStep(A.step - 1); break;
      case "end-ask":
        openModal(`<div class="p-6 sm:p-7"><h2 id="modal-title" class="text-xl font-extrabold text-slate-900">Kết thúc trận đấu?</h2><p class="mt-3 text-slate-600">Trận sẽ dừng ngay và hiển thị bảng xếp hạng hiện tại cho mọi người.</p>
          <div class="mt-6 flex justify-end gap-2.5"><button type="button" class="btn btn-ghost" data-action="close-modal" autofocus>Tiếp tục</button><button type="button" class="btn btn-danger" data-live="end">Kết thúc</button></div></div>`);
        break;
      case "end": closeModal(); hostCmd("end"); break;
    }
  });

  /* Phím tắt: người chơi 1–4 / A–D; host Space (Bắt đầu / Tiếp) và F (toàn màn hình). Không kích hoạt khi đang gõ chữ. */
  document.addEventListener("keydown", (e) => {
    if (!document.body.classList.contains("ar-room") || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && t.closest("input, textarea, select, [contenteditable]")) return;
    if ($("#modal-root")?.firstChild) return;
    const s = L.state;
    if (!s) return;
    if (L.mode === "play") {
      if (s.phase !== "question" || L.localChoice || s.me?.answered) return;
      const k = /^[1-4]$/.test(e.key) ? LETTERS[Number(e.key) - 1] : /^[a-dA-D]$/.test(e.key) ? e.key.toUpperCase() : null;
      if (!k || !s.question || !optKeys(s).includes(k) || (s.me?.hidden || []).includes(k)) return;
      e.preventDefault();
      navigator.vibrate?.(25);
      sendAnswer(k);
    } else if (L.mode === "host") {
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setProjector(!A.proj);
      } else if (e.code === "Space" && !e.repeat && !(t && t.closest && t.closest("button, a"))) {
        e.preventDefault();
        hostPrimary();
      }
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id === "live-join-form") {
      e.preventDefault();
      submitJoin(e.target);
    } else if (e.target.id === "live-setup") {
      e.preventDefault();
      if (A.step < 3) {
        readSetup(e.target);
        saveSetup();
        if (setupPool().length) goStep(A.step + 1);
      } else createRoom(e.target);
    }
  });

  document.addEventListener("change", (e) => {
    const form = e.target.closest("#live-setup");
    if (!form) return;
    const sourceChanged = e.target.name === "source";
    const topicsChanged = e.target.name === "subject" || e.target.name === "grade";
    readSetup(form);
    if (topicsChanged) setup.topic = "all";
    saveSetup();
    if (sourceChanged) renderHostSetup();
    else {
      if (topicsChanged) $("#s-topic").innerHTML = topicOptions();
      updateSetupSummary();
    }
  });

  /* Ô mã OTP: tự nhảy ô, dán cả mã, Backspace/mũi tên */
  document.addEventListener("input", (e) => {
    const box = e.target.closest?.(".ar-otp-i");
    if (!box) return;
    const digits = box.value.replace(/\D/g, "");
    box.value = "";
    if (digits) otpFill(box, digits);
    else otpSync(box.closest("form"));
  });
  document.addEventListener("paste", (e) => {
    const box = e.target.closest?.(".ar-otp-i");
    if (!box) return;
    e.preventDefault();
    otpFill(box, (e.clipboardData?.getData("text") || "").replace(/\D/g, ""));
  });
  document.addEventListener("keydown", (e) => {
    const box = e.target.closest?.(".ar-otp-i");
    if (!box) return;
    const boxes = otpBoxes(box);
    const i = boxes.indexOf(box);
    if (e.key === "Backspace" && !box.value && i > 0) {
      e.preventDefault();
      boxes[i - 1].value = "";
      boxes[i - 1].focus();
      otpSync(box.closest("form"));
    } else if (e.key === "ArrowLeft" && i > 0) {
      e.preventDefault();
      boxes[i - 1].focus();
    } else if (e.key === "ArrowRight" && i < 5) {
      e.preventDefault();
      boxes[i + 1].focus();
    }
  });
  document.addEventListener("focusin", (e) => {
    if (e.target.matches?.(".ar-otp-i")) e.target.select();
  });

  window.addEventListener("hashchange", () => {
    if (!/^#\/live\/(room|play)\//.test(location.hash)) stopPolling();
  });

  /** Cho trang Quiz AI: chọn sẵn "Quiz AI đã lưu" làm nguồn câu hỏi rồi mở wizard tạo phòng. */
  window.LabLive = {
    prefillAi(id) {
      setup.source = "ai";
      setup.aiId = String(id || "");
      A.step = 1;
      saveSetup();
    },
  };

  window.LabFeatures = Object.assign(window.LabFeatures || {}, {
    live(rest, params) {
      const [sub, code = ""] = rest;
      if (sub === "host") {
        const c = params && params.get("custom") ? customLive() : null;
        if (c && c.qs.length) {
          setup.source = "custom";
          setup.count = COUNTS.find((n) => n >= c.qs.length) || COUNTS[COUNTS.length - 1];
          setup.title = setup.title || c.title;
          A.pickSig = "";
          A.step = 1;
        }
        return renderHostSetup();
      }
      if (sub === "join") return renderLanding(code.replace(/\D/g, "").slice(0, 6));
      if (sub === "room" && /^\d{6}$/.test(code)) return startRoom("host", code);
      if (sub === "play" && /^\d{6}$/.test(code)) return startRoom("play", code);
      return renderLanding();
    },
  });
  // Nạp lười (P8): router (LAZY trong app.js) tự gọi mô-đun sau khi nạp xong → không tự App.route() ở đây.
})();

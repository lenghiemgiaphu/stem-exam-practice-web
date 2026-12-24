/* today.js — P7·M1.1/M1.2: onboarding 3 bước, bảng "Hôm nay" ở #/ và mục "Cá nhân hóa" trong Hồ sơ.
 * Nạp lười bởi hook LabFeatures.todayPanel (renderHome) và LabFeatures.profileExtras (trang Hồ sơ). Mọi số liệu tính ở máy. */
(() => {
  "use strict";
  const P = window.LabP7;
  if (!P) return;
  const { App, esc, ICON, Profile, Mistakes } = P;
  const SUBJ = typeof SUBJECTS !== "undefined" ? SUBJECTS : {};
  const INTRO_KEY = "labluyen_home_intro"; // "0" = đã thu gọn phần giới thiệu

  /* ---------- Tiện ích ---------- */
  const greeting = () => {
    const h = new Date().getHours();
    return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  };
  const firstName = () => {
    const u = typeof Auth !== "undefined" ? Auth.user : null;
    const n = u && String(u.name || "").trim();
    return n ? n.split(/\s+/).pop() : "";
  };
  const hasTrace = () => {
    try {
      if (App.Store.list().length || (App.practiceInProgress && App.practiceInProgress())) return true;
      return Number((P.read(P.KEYS.game(), {}) || {}).xp) > 0;
    } catch {
      return false;
    }
  };
  const subjectChip = (key) => {
    const s = SUBJ[key];
    return s ? `<span class="p7-chip-subj ${s.badge}">${esc(s.label)}</span>` : "";
  };
  const withTimeout = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);

  /* ---------- Dữ liệu cho các thẻ ---------- */
  function resumeInfo() {
    try {
      const s = JSON.parse(sessionStorage.getItem("labluyen_session") || "null");
      if (!s || !s.examId || !(Number(s.endsAt) > Date.now())) return null;
      const exam = App.examById && App.examById.get(s.examId);
      if (!exam) return null;
      return { title: exam.title, minutes: Math.max(1, Math.ceil((s.endsAt - Date.now()) / 60000)) };
    } catch {
      return null;
    }
  }

  function nextTopic(profile) {
    const stats = Object.values(P.topicStats()).filter((t) => t.n >= 3);
    stats.sort((a, b) => a.accuracy - b.accuracy || b.n - a.n);
    const weak = stats[0];
    if (weak && weak.accuracy < 90) return { kind: "weak", ...weak };
    const done = P.topicStats();
    const focus = profile && profile.focusSubjects.length ? profile.focusSubjects : Object.keys(SUBJ);
    const topics = P.allTopics().filter((t) => focus.includes(t.subject) && (!profile || !profile.grade || t.grade === profile.grade) && !done[t.key]);
    const fresh = topics[0] || P.allTopics().find((t) => !done[t.key]);
    return fresh ? { kind: "new", ...fresh } : null;
  }

  async function dueInfo() {
    const A = window.Analytics;
    let ids = [];
    try {
      if (A && A.isEnabled && A.isEnabled()) ids = await withTimeout(A.getDueReview({ limit: 30 }), 4000);
    } catch {
      ids = [];
    }
    ids = (Array.isArray(ids) ? ids : []).filter((id) => App.bankById.has(id));
    if (ids.length) return { kind: "due", n: ids.length };
    return { kind: "mistakes", n: Mistakes.unmastered().length };
  }

  const examCountdown = (profile) => {
    if (!profile || !profile.examDate) return null;
    const days = P.daysBetween(P.dayKey(), profile.examDate);
    return Number.isFinite(days) ? days : null;
  };

  /* ---------- Giao diện bảng Hôm nay ---------- */
  function ringSvg(done, goal) {
    const C = 2 * Math.PI * 34;
    const pct = goal ? Math.min(1, done / goal) : 0;
    return `<svg class="p7-ring" viewBox="0 0 80 80" role="img" aria-label="Đã trả lời ${done} trên ${goal} câu hôm nay">
      <circle cx="40" cy="40" r="34" class="p7-ring-bg"/><circle cx="40" cy="40" r="34" class="p7-ring-fg${pct >= 1 ? " is-done" : ""}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}" transform="rotate(-90 40 40)"/>
    </svg>`;
  }

  const skeleton = (label) => `<div class="p7-skel-wrap" aria-busy="true"><div class="p7-skel p7-skel-h"></div><div class="p7-skel"></div><p class="p7-sr" role="status">${esc(label)}</p></div>`;

  function panelHtml(profile) {
    const snap = window.LabGame ? window.LabGame.snapshot() : null;
    const goal = Profile.goal();
    const done = P.answeredToday();
    const name = firstName();
    const streak = snap ? snap.streak : 0;
    const kept = snap ? snap.doneToday : false;
    const resume = resumeInfo();
    const practice = App.practiceInProgress ? App.practiceInProgress() : null;
    const days = examCountdown(profile);
    const intro = P.read(INTRO_KEY, "1") !== "0";

    const countdown =
      days == null
        ? ""
        : `<button type="button" class="p7-countdown" data-p7="edit-exam-date" aria-label="Đếm ngược kỳ thi: ${days > 0 ? `còn ${days} ngày` : days === 0 ? "hôm nay" : "đã qua"}. Bấm để sửa ngày thi">
            ${ICON.calendar}<span><b>${days > 0 ? `Còn ${days} ngày` : days === 0 ? "Hôm nay thi!" : "Kỳ thi đã qua"}</b><small>${days >= 0 ? "đến kỳ thi" : "bấm để đặt ngày mới"}</small></span></button>`;

    return `<div class="p7-wrap">
      <div class="p7-today-head">
        <div class="p7-today-hello">
          <p class="p7-eyebrow">Hôm nay</p>
          <h2 id="p7-today-title" class="p7-h2">${greeting()}${name ? `, ${esc(name)}` : ""}!</h2>
          <p class="p7-muted">${kept ? "Bạn đã giữ chuỗi hôm nay. Học thêm một chút nữa nhé." : streak ? `Chuỗi ${streak} ngày đang chờ bạn — làm một bài để giữ nó.` : "Bắt đầu một bài luyện tập để khởi động chuỗi ngày mới."}</p>
          ${resume ? `<a class="btn btn-primary p7-continue" href="#/take">${ICON.play}Tiếp tục làm bài: ${esc(resume.title)} <small>(còn ~${resume.minutes} phút)</small></a>` : ""}
          ${practice ? `<a class="btn ${resume ? "btn-secondary" : "btn-primary"} p7-continue" href="${practice.href}">${ICON.play}Tiếp tục luyện tập: ${esc(practice.title)} <small>(${practice.done}/${practice.total} câu)</small></a>` : ""}
        </div>
        ${countdown}
      </div>

      <div class="p7-grid">
        <section class="p7-card p7-goal" aria-labelledby="p7-goal-t">
          ${ringSvg(done, goal)}
          <div><h3 id="p7-goal-t" class="p7-h3">Mục tiêu hằng ngày</h3>
            <p class="p7-big"><b>${done}</b> / ${goal} <span class="p7-muted">câu</span></p>
            <p class="p7-muted">${done >= goal ? "Hoàn thành mục tiêu hôm nay!" : `Còn ${goal - done} câu nữa là đạt mục tiêu.`}</p></div>
        </section>

        <section class="p7-card p7-streak" aria-labelledby="p7-streak-t">
          <span class="p7-flame ${streak ? "on" : ""}">${ICON.flame}</span>
          <div><h3 id="p7-streak-t" class="p7-h3">Chuỗi ngày</h3>
            <p class="p7-big"><b>${streak}</b> <span class="p7-muted">ngày liên tiếp</span></p>
            <p class="p7-muted">${kept ? "Hôm nay đã giữ chuỗi ✓" : "Hôm nay chưa giữ chuỗi"}${snap && snap.freezes ? ` · ❄ ${snap.freezes} băng` : ""}</p></div>
        </section>

        <section class="p7-card" id="p7-due" aria-labelledby="p7-due-t"><h3 id="p7-due-t" class="p7-h3">Cần ôn hôm nay</h3>${skeleton("Đang tính số câu cần ôn…")}</section>

        <section class="p7-card" id="p7-topic" aria-labelledby="p7-topic-t"><h3 id="p7-topic-t" class="p7-h3">Chuyên đề nên luyện tiếp</h3><div id="p7-topic-body"></div></section>

        <section class="p7-card" id="p7-plan" aria-labelledby="p7-plan-t" hidden><div id="p7-plan-body"></div></section>

        <section class="p7-card" id="p7-cards" aria-labelledby="p7-cards-t" hidden><h3 id="p7-cards-t" class="p7-h3">Thẻ ghi nhớ</h3><div id="p7-cards-body"></div></section>
      </div>

      <div class="p7-grid p7-grid-2">
        <div id="p7-quests-slot">${window.LabGame ? window.LabGame.questsHtml() : ""}</div>
        <div id="p7-weekly-slot">${window.LabGame ? window.LabGame.weeklyHtml() : ""}</div>
      </div>

      <nav class="p7-shortcuts" aria-label="Lối tắt">
        <a class="btn btn-secondary btn-sm" href="#/live"><i class="fa-solid fa-bolt" aria-hidden="true"></i>Đấu trực tiếp</a>
        <a class="btn btn-secondary btn-sm" href="#/ai-quiz"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>Quiz AI</a>
        <a class="btn btn-secondary btn-sm" href="#/mistakes">${ICON.book}Sổ tay lỗi sai</a>
        <a class="btn btn-secondary btn-sm" href="#/flashcards">${ICON.cards}Thẻ ghi nhớ</a>
        <a class="btn btn-secondary btn-sm" href="#/builder">${ICON.plus}Tạo đề</a>
        <button type="button" class="btn btn-ghost btn-sm p7-intro-toggle" data-p7="toggle-intro" aria-pressed="${!intro}">${intro ? "Thu gọn phần giới thiệu" : "Hiện phần giới thiệu"}</button>
      </nav>
      ${profile && !profile.skipped ? "" : `<p class="p7-muted p7-hint">Muốn gợi ý sát hơn? <a href="#/profile">Cá nhân hóa trong Thành tích</a> (lớp, môn trọng tâm, ngày thi).</p>`}
    </div>`;
  }

  function fillTopic(profile) {
    const el = document.getElementById("p7-topic-body");
    if (!el) return;
    const t = nextTopic(profile);
    if (!t) {
      el.innerHTML = `<p class="p7-muted">Bạn đã luyện hết các chuyên đề có trong ngân hàng. Hãy thử một đề thi thử!</p><a class="btn btn-secondary btn-sm" href="#/exams">Xem đề thi</a>`;
      return;
    }
    el.innerHTML = `<p class="p7-topic-name">${subjectChip(t.subject)} <span>Lớp ${t.grade}</span></p><p class="p7-topic-title">${esc(t.topic)}</p>
      <p class="p7-muted">${t.kind === "weak" ? `Độ chính xác ${Math.round(t.accuracy)}% sau ${t.n} câu — đây là chuyên đề cần củng cố nhất.` : "Bạn chưa luyện chuyên đề này."}</p>
      <a class="btn btn-primary btn-sm" href="${P.practiceHref(t.subject, t.grade, t.topic)}">${ICON.play}Luyện ngay</a>`;
  }

  async function fillDue() {
    const el = document.getElementById("p7-due");
    if (!el) return;
    const info = await dueInfo();
    const host = document.getElementById("p7-due");
    if (!host) return; // đã rời trang
    const body =
      info.kind === "due"
        ? `<p class="p7-big"><b>${info.n}</b> <span class="p7-muted">câu đến hạn ôn</span></p><p class="p7-muted">Ôn đúng lúc sắp quên giúp nhớ lâu hơn.</p><a class="btn btn-primary btn-sm" href="#/review">${ICON.play}Bắt đầu ôn tập</a>`
        : info.n
          ? `<p class="p7-big"><b>${info.n}</b> <span class="p7-muted">câu sai chưa thuộc</span></p><p class="p7-muted">Làm lại để chuyển chúng sang “đã thuộc”.</p><a class="btn btn-primary btn-sm" href="#/mistakes">${ICON.book}Mở sổ tay lỗi sai</a>`
          : `<p class="p7-big"><b>0</b> <span class="p7-muted">câu cần ôn</span></p><p class="p7-muted">Bạn không còn câu nào cần ôn. Tuyệt vời!</p>`;
    host.innerHTML = `<h3 id="p7-due-t" class="p7-h3">Cần ôn hôm nay</h3>${body}`;
  }

  function fillCards() {
    const host = document.getElementById("p7-cards");
    if (!host || !P.Cards) return;
    const { due, total } = P.Cards.counts();
    if (!total) return;
    host.hidden = false;
    document.getElementById("p7-cards-body").innerHTML = `<p class="p7-big"><b>${due}</b> <span class="p7-muted">thẻ đến hạn / ${total} thẻ</span></p>
      <a class="btn ${due ? "btn-primary" : "btn-secondary"} btn-sm" href="#/flashcards">${ICON.cards}${due ? "Ôn thẻ ngay" : "Mở thẻ ghi nhớ"}</a>`;
  }

  // Kế hoạch học: chỉ nạp plan.js khi đã có kế hoạch (khóa labluyen_plan_<uid>) — người chưa tạo không tốn thêm yêu cầu mạng.
  function fillPlan() {
    const host = document.getElementById("p7-plan");
    if (!host || P.read(`labluyen_plan_${P.uid()}`, null) == null) return;
    App.loadModules(["p7.js", "plan.js"])
      .then(() => {
        const h = document.getElementById("p7-plan");
        if (!h || !window.LabPlan) return;
        window.LabPlan.fillToday(document.getElementById("p7-plan-body"));
        h.hidden = false;
      })
      .catch(() => {});
  }

  function applyIntro() {
    const collapsed = P.read(INTRO_KEY, "1") === "0";
    const panel = document.getElementById("p7-today");
    let n = panel && panel.nextElementSibling;
    while (n) {
      n.hidden = collapsed;
      n = n.nextElementSibling;
    }
  }

  /* ---------- Hộp thoại sửa ngày thi ---------- */
  function openExamDate() {
    const p = Profile.get();
    App.openModal(`<div class="p7-modal">${P.modalHead("Ngày thi của bạn", "Đếm ngược chỉ hiện khi bạn đặt ngày thi.")}
      <label class="p7-label" for="p7-exam-date">Ngày thi</label>
      <input id="p7-exam-date" type="date" class="field p7-input" value="${esc((p && p.examDate) || "")}" autofocus />
      <div class="p7-actions"><button type="button" class="btn btn-ghost" data-p7m="clear-date">Xóa ngày thi</button><button type="button" class="btn btn-primary" data-p7m="save-date">Lưu</button></div></div>`);
    const panel = document.querySelector("#modal-root .modal-panel");
    panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-p7m]");
      if (!b) return;
      const v = b.dataset.p7m === "clear-date" ? null : document.getElementById("p7-exam-date").value || null;
      if (b.dataset.p7m === "save-date" && v && !P.parseDay(v)) return;
      Profile.save({ examDate: v });
      App.closeModal();
      renderPanel();
      App.toast(v ? "Đã lưu ngày thi" : "Đã xóa ngày thi", "success");
    });
  }

  /* ---------- Onboarding 3 bước ---------- */
  function choiceGroup(type, name, options, selected, legend) {
    return `<fieldset class="p7-fieldset"><legend class="p7-label">${esc(legend)}</legend><div class="p7-choices">${options
      .map(
        ([val, label, extra]) => `<label class="p7-choice"><input type="${type}" name="${name}" value="${esc(val)}" ${selected.includes(String(val)) ? "checked" : ""}/><span>${extra || ""}${esc(label)}</span></label>`
      )
      .join("")}</div></fieldset>`;
  }

  function openOnboarding() {
    if (document.querySelector("#modal-root .modal-panel")) return;
    Profile.skip(); // đóng hộp thoại bằng bất kỳ cách nào = bỏ qua, không hỏi lại
    const draft = { grade: null, focusSubjects: [], dailyGoal: 20, examDate: null };
    let step = 0;
    const TOTAL = 3;
    const steps = [
      () => `${choiceGroup("radio", "grade", [[10, "Lớp 10"], [11, "Lớp 11"], [12, "Lớp 12"]], draft.grade ? [String(draft.grade)] : [], "Bạn đang học lớp mấy?")}`,
      () => `${choiceGroup("checkbox", "focus", Object.keys(SUBJ).map((k) => [k, SUBJ[k].label]), draft.focusSubjects, "Môn nào bạn muốn tập trung? (chọn nhiều được)")}`,
      () => `${choiceGroup("radio", "goal", P.GOALS.map((g) => [g, `${g} câu / ngày`]), [String(draft.dailyGoal)], "Mục tiêu mỗi ngày")}
        <label class="p7-label" for="p7-ob-date">Ngày thi (tùy chọn)</label><input id="p7-ob-date" type="date" class="field p7-input" value="${esc(draft.examDate || "")}" />`,
    ];
    const titles = ["Chào mừng đến LabLuyen!", "Môn trọng tâm", "Mục tiêu của bạn"];
    const subs = ["Vài câu hỏi nhanh để gợi ý đúng việc bạn cần làm. Bỏ qua cũng được — bạn vẫn dùng đầy đủ.", "Mình sẽ ưu tiên gợi ý các môn này.", "Bạn có thể đổi bất cứ lúc nào trong mục Thành tích → Cá nhân hóa."];

    const collect = () => {
      const panel = document.querySelector("#modal-root .modal-panel");
      if (!panel) return;
      const g = panel.querySelector("input[name=grade]:checked");
      if (g) draft.grade = Number(g.value);
      const f = [...panel.querySelectorAll("input[name=focus]")];
      if (f.length) draft.focusSubjects = f.filter((x) => x.checked).map((x) => x.value);
      const goal = panel.querySelector("input[name=goal]:checked");
      if (goal) draft.dailyGoal = Number(goal.value);
      const d = panel.querySelector("#p7-ob-date");
      if (d) draft.examDate = d.value || null;
    };
    const paint = () => {
      const panel = document.querySelector("#modal-root .modal-panel");
      if (!panel) return;
      panel.innerHTML = `<div class="p7-modal">${P.modalHead(titles[step], subs[step])}
        <p class="p7-stepdots" aria-label="Bước ${step + 1} trên ${TOTAL}">${Array.from({ length: TOTAL }, (_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</p>
        ${steps[step]()}
        <div class="p7-actions"><button type="button" class="btn btn-ghost" data-p7m="skip">Bỏ qua</button>
          ${step > 0 ? '<button type="button" class="btn btn-secondary" data-p7m="back">Quay lại</button>' : ""}
          <button type="button" class="btn btn-primary" data-p7m="next" autofocus>${step === TOTAL - 1 ? "Xong" : "Tiếp"}</button></div></div>`;
      const t = panel.querySelector("#modal-title");
      if (t) { t.setAttribute("tabindex", "-1"); t.focus(); }
    };
    App.openModal('<div class="p7-modal"></div>');
    const panel = document.querySelector("#modal-root .modal-panel");
    panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-p7m]");
      if (!b) return;
      collect();
      if (b.dataset.p7m === "skip") return App.closeModal();
      if (b.dataset.p7m === "back") { step = Math.max(0, step - 1); return paint(); }
      if (step < TOTAL - 1) { step += 1; return paint(); }
      if (draft.examDate && !P.parseDay(draft.examDate)) draft.examDate = null;
      Profile.save(draft);
      App.closeModal();
      App.toast("Đã lưu cá nhân hóa", "success");
      renderPanel();
    });
    paint();
  }

  /* ---------- Điểm vào: LabFeatures.todayPanel ---------- */
  function renderPanel() {
    const view = App.view;
    if (document.body.dataset.view !== "home" || !view.querySelector(".hero-bg")) return; // đã rời trang chủ
    document.getElementById("p7-today")?.remove();
    if (!hasTrace()) return;
    const profile = Profile.get();
    const section = document.createElement("section");
    section.id = "p7-today";
    section.className = "p7-today";
    section.setAttribute("aria-labelledby", "p7-today-title");
    section.innerHTML = panelHtml(profile);
    view.insertBefore(section, view.firstChild);
    applyIntro();
    fillTopic(profile);
    fillCards();
    fillPlan();
    fillDue();
  }

  function todayPanel() {
    if (document.body.dataset.view !== "home") return;
    const profile = Profile.get();
    if (!profile && !hasTrace()) {
      setTimeout(() => {
        if (document.body.dataset.view === "home" && !Profile.get() && !hasTrace()) openOnboarding();
      }, 900);
      return;
    }
    renderPanel();
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-p7]");
    if (!b) return;
    if (b.dataset.p7 === "edit-exam-date") openExamDate();
    else if (b.dataset.p7 === "toggle-intro") {
      P.write(INTRO_KEY, P.read(INTRO_KEY, "1") === "0" ? "1" : "0");
      const t = document.querySelector(".p7-intro-toggle");
      const collapsed = P.read(INTRO_KEY, "1") === "0";
      if (t) { t.textContent = collapsed ? "Hiện phần giới thiệu" : "Thu gọn phần giới thiệu"; t.setAttribute("aria-pressed", String(collapsed)); }
      applyIntro();
    }
  });
  /* ---------- Hồ sơ: Cá nhân hóa + Sao lưu (hook profileExtras) ---------- */
  function profileExtras() {
    const slot = document.getElementById("p7-profile-slot");
    if (!slot || slot.dataset.p7) return;
    slot.dataset.p7 = "1";
    const p = Profile.get() || { grade: null, focusSubjects: [], examDate: null, dailyGoal: 20 };
    const card = document.createElement("section");
    card.className = "p7-card p7-profile-card";
    card.setAttribute("aria-labelledby", "p7-pers-t");
    card.innerHTML = `<h2 id="p7-pers-t" class="p7-h2">Cá nhân hóa</h2><p class="p7-muted">Dùng để gợi ý ở trang “Hôm nay”, lọc mặc định ở Luyện tập và lập kế hoạch. Lưu trên thiết bị này; tự đồng bộ khi đăng nhập.</p>
      <form class="p7-form" id="p7-pers-form" novalidate>
        ${choiceGroup("radio", "grade", [[10, "Lớp 10"], [11, "Lớp 11"], [12, "Lớp 12"]], p.grade ? [String(p.grade)] : [], "Lớp")}
        ${choiceGroup("checkbox", "focus", Object.keys(SUBJ).map((k) => [k, SUBJ[k].label]), p.focusSubjects, "Môn trọng tâm")}
        ${choiceGroup("radio", "goal", P.GOALS.map((g) => [g, `${g} câu / ngày`]), [String(p.dailyGoal)], "Mục tiêu hằng ngày")}
        <div><label class="p7-label" for="p7-pers-date">Ngày thi (tùy chọn)</label><input id="p7-pers-date" type="date" class="field p7-input" value="${esc(p.examDate || "")}" /></div>
        <label class="p7-check"><input type="checkbox" name="examtools" ${(P.read(P.KEYS.tools(), null) || {}).hideInExam === false ? "checked" : ""}/> Cho phép nút “Công cụ” (máy tính, bảng tuần hoàn) trong đề thi. Mặc định tắt để giống phòng thi nghiêm túc; luôn bật ở luyện tập.</label>
        <div class="p7-actions p7-left"><button type="submit" class="btn btn-primary">Lưu cá nhân hóa</button></div>
      </form>`;
    slot.appendChild(card);
    card.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const g = f.querySelector("input[name=grade]:checked");
      const goal = f.querySelector("input[name=goal]:checked");
      const date = f.querySelector("#p7-pers-date").value || null;
      Profile.save({
        grade: g ? Number(g.value) : null,
        focusSubjects: [...f.querySelectorAll("input[name=focus]:checked")].map((x) => x.value),
        dailyGoal: goal ? Number(goal.value) : 20,
        examDate: date && P.parseDay(date) ? date : null,
      });
      const tp = P.read(P.KEYS.tools(), null);
      P.write(P.KEYS.tools(), { ...(P.isObj(tp) ? tp : {}), v: 1, hideInExam: !f.querySelector("input[name=examtools]").checked });
      App.toast("Đã lưu cá nhân hóa", "success");
      P.live("Đã lưu cá nhân hóa");
    });
    const backupHost = document.createElement("div");
    slot.appendChild(backupHost);
    if (P.renderBackup) P.renderBackup(backupHost);
    slot.appendChild(wipeCard());
  }

  /* ---------- P8·E: xóa dữ liệu trên thiết bị (xác nhận hai bước) ---------- */
  function wipeCard() {
    const sec = document.createElement("section");
    sec.className = "p7-card p7-wipe";
    sec.setAttribute("aria-labelledby", "p7-wipe-t");
    sec.innerHTML = `<h2 id="p7-wipe-t" class="p7-h2">Dữ liệu trên thiết bị</h2>
      <p class="p7-muted">Mọi tiến độ học của bạn (lịch sử, XP, sổ tay lỗi sai, thẻ ghi nhớ, kế hoạch, đề tự tạo…) được lưu <b>trên chính thiết bị này</b> và, khi bạn đăng nhập, được đồng bộ lên Firestore của tài khoản. Xem chi tiết ở <a href="#/privacy">Quyền riêng tư &amp; dữ liệu</a>.</p>
      <div class="p7-actions p7-left"><button type="button" class="btn btn-secondary" data-p7w="open" aria-expanded="false" aria-controls="p7-wipe-confirm">${ICON.trash}Xóa toàn bộ dữ liệu trên thiết bị</button></div>
      <div id="p7-wipe-confirm" class="p7-wipe-confirm hidden" role="group" aria-labelledby="p7-wipe-q">
        <p id="p7-wipe-q"><b>Bước 2/2 — Bạn chắc chắn chứ?</b></p>
        <ul class="p7-wipe-list"><li>Sẽ xóa vĩnh viễn <b data-p7w="count">0</b> mục dữ liệu LabLuyen trên trình duyệt này và <b>không thể khôi phục</b>.</li>
          <li>Không ảnh hưởng dữ liệu của trang web khác. Nếu bạn đang đăng nhập, thao tác này còn xóa cả bản đồng bộ trên đám mây (Firestore) của tài khoản; khi ngoại tuyến, lệnh xóa được giữ lại và gửi khi có mạng.</li>
          <li>Tài khoản Google (nếu đang đăng nhập) vẫn đăng nhập; hãy đăng xuất riêng nếu cần.</li></ul>
        <div class="p7-actions p7-left"><button type="button" class="btn btn-secondary" data-p7w="backup">${ICON.download}Tải bản sao lưu trước</button></div>
        <label class="p7-check"><input type="checkbox" data-p7w="ack"/> Tôi hiểu dữ liệu sẽ bị xóa vĩnh viễn.</label>
        <div class="p7-actions p7-left"><button type="button" class="btn btn-danger" data-p7w="do" disabled>Xóa vĩnh viễn</button><button type="button" class="btn btn-ghost" data-p7w="cancel">Hủy</button></div>
      </div>`;
    const $w = (s) => sec.querySelector(`[data-p7w="${s}"]`);
    const box = sec.querySelector("#p7-wipe-confirm");
    const close = () => { box.classList.add("hidden"); $w("open").setAttribute("aria-expanded", "false"); $w("ack").checked = false; $w("do").disabled = true; $w("open").focus(); };
    $w("open").addEventListener("click", () => {
      $w("count").textContent = String(P.localKeys().length);
      box.classList.remove("hidden");
      $w("open").setAttribute("aria-expanded", "true");
      $w("backup").focus();
    });
    $w("cancel").addEventListener("click", close);
    $w("ack").addEventListener("change", () => { $w("do").disabled = !$w("ack").checked; });
    $w("backup").addEventListener("click", () => {
      const exp = document.querySelector('[data-p7b="export"]');
      if (exp) exp.click(); else App.toast("Mục “Sao lưu” chưa sẵn sàng — thử lại sau giây lát.", "info");
    });
    $w("do").addEventListener("click", () => {
      if (!$w("ack").checked) return;
      const n = P.wipeLocalData().length;
      App.toast(`Đã xóa ${n} mục dữ liệu trên thiết bị. Đang tải lại…`, "success");
      setTimeout(() => { location.hash = "#/"; location.reload(); }, 600);
    });
    return sec;
  }

  window.LabFeatures = Object.assign(window.LabFeatures || {}, { todayPanel, profileExtras });
})();

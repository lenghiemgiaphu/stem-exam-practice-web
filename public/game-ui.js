/* Giao diện nhiệm vụ / tuần / Hồ sơ (#/profile) — tách khỏi game.js ở P8·B để giảm JS ban đầu. Nạp lười bởi router (LAZY.profile)
 * và bởi hook todayPanel. Mã bên dưới được chuyển NGUYÊN VĂN từ game.js; trạng thái/logic điểm vẫn ở game.js (LabGame._i). */
(() => {
  const App = window.LabApp;
  const G = window.LabGame;
  if (!App || !G || !G._i) return;
  const { $, view, esc, toast } = App;
  const { BADGES, FREEZE_MAX, QUEST_ALL_BONUS, TONES, claimQuest, currentStreak, dayKey, ensureQuests, levelFloor, levelOf, load, rollWeek, save, shiftDay, titleOf } = G._i;
  // weeklyView (giữ ở game.js vì snapshot() dùng) — bản này giống hệt, chỉ phục vụ weeklyHtml.
  function weeklyView(state) {
    const copy = { ...state, weekly: { ...state.weekly }, lastWeekly: { ...state.lastWeekly } };
    rollWeek(copy);
    return { cur: copy.weekly, prev: copy.lastWeekly };
  }

  /* ---------- P7·M3.1: nhiệm vụ ngày + tuần này vs tuần trước (dùng ở Hồ sơ và trang "Hôm nay") ---------- */
  function questsHtml(state) {
    const created = ensureQuests(state);
    if (created) save(state);
    const items = state.quests.items;
    const doneCount = items.filter((q) => q.claimed).length;
    const rows = items
      .map((q) => {
        const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
        const ready = !q.claimed && q.progress >= q.target;
        return `<li class="py-3">
          <div class="flex items-center justify-between gap-3">
            <p class="min-w-0 text-sm font-semibold ${q.claimed ? "text-slate-400" : "text-slate-800"}" ${q.claimed ? 'style="text-decoration:line-through"' : ""}>${esc(q.title)}</p>
            ${q.claimed ? `<span class="flex-none text-xs font-bold text-emerald-700"><i class="fa-solid fa-check mr-1" aria-hidden="true"></i>Đã nhận +${q.xp} XP</span>`
              : ready ? `<button type="button" class="btn btn-primary btn-sm flex-none" data-quest-claim="${esc(q.id)}" aria-label="Nhận ${q.xp} XP cho nhiệm vụ: ${esc(q.title)}">Nhận +${q.xp} XP</button>`
              : `<span class="flex-none text-xs font-semibold text-slate-500">+${q.xp} XP</span>`}
          </div>
          <div class="mt-2 flex items-center gap-2"><div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin="0" aria-valuemax="${q.target}" aria-valuenow="${q.progress}" aria-label="Tiến độ nhiệm vụ"><div class="h-full rounded-full bg-indigo-500" style="width:${pct}%"></div></div><span class="text-xs font-semibold text-slate-500">${q.progress}/${q.target}</span></div>
        </li>`;
      })
      .join("");
    return `<div class="card p-6" data-p7-quests>
      <div class="flex items-center justify-between gap-3"><h2 class="text-lg font-extrabold text-slate-900">Nhiệm vụ hôm nay</h2><span class="text-sm font-semibold text-slate-500">${doneCount}/${items.length} đã nhận</span></div>
      <ul class="mt-1 divide-y divide-slate-100">${rows}</ul>
      <p class="mt-2 text-xs text-slate-500">Nhận đủ cả ${items.length} nhiệm vụ để được thêm +${QUEST_ALL_BONUS} XP${state.quests.bonusClaimed ? " (bạn đã nhận)" : ""}. Nhiệm vụ mới xuất hiện mỗi ngày.</p>
    </div>`;
  }

  function weeklyHtml(state) {
    const { cur, prev } = weeklyView(state);
    const acc = (w) => (w.questions ? Math.round((w.correct / w.questions) * 100) : null);
    const delta = (a, b, unit = "") => {
      if (b == null || a == null) return `<span class="text-slate-400">—</span>`;
      const d = a - b;
      if (!d) return `<span class="text-slate-500">Bằng tuần trước</span>`;
      return `<span class="${d > 0 ? "text-emerald-700" : "text-rose-600"}">${d > 0 ? "▲ +" : "▼ "}${d.toLocaleString("vi-VN")}${unit}</span><span class="sr-only"> so với tuần trước</span>`;
    };
    const row = (label, a, b, fmt, unit) => `<tr><th scope="row" class="py-2 pr-3 text-left font-semibold text-slate-600">${label}</th><td class="py-2 pr-3 font-extrabold text-slate-900">${a == null ? "—" : fmt(a)}</td><td class="py-2 pr-3 text-slate-600">${b == null ? "—" : fmt(b)}</td><td class="py-2 text-xs font-bold">${delta(a, b, unit)}</td></tr>`;
    const n = (v) => v.toLocaleString("vi-VN");
    return `<div class="card p-6" data-p7-weekly>
      <h2 class="text-lg font-extrabold text-slate-900">Tuần này so với tuần trước</h2>
      <div class="mt-2 overflow-x-auto"><table class="w-full text-sm"><caption class="sr-only">So sánh XP, số câu và độ chính xác của tuần này với tuần trước</caption>
        <thead><tr class="text-xs text-slate-500"><th scope="col" class="pb-1 text-left"><span class="sr-only">Chỉ số</span></th><th scope="col" class="pb-1 pr-3 text-left">Tuần này</th><th scope="col" class="pb-1 pr-3 text-left">Tuần trước</th><th scope="col" class="pb-1 text-left">Chênh lệch</th></tr></thead>
        <tbody>${row("XP", cur.xp, prev.xp, n, "")}${row("Số câu", cur.questions, prev.questions, n, "")}${row("Chính xác", acc(cur), acc(prev), (v) => `${v}%`, "%")}</tbody></table></div>
      <p class="mt-2 text-xs text-slate-500">Chỉ so sánh với chính bạn, không có bảng xếp hạng. Tuần bắt đầu từ Thứ 2.</p>
    </div>`;
  }
  const freezeHtml = (state) => `<p class="mt-3 flex items-start gap-2 text-sm text-slate-600"><span class="shrink-0 whitespace-nowrap rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-700">❄ ${state.freezes}/${FREEZE_MAX}</span><span>băng giữ chuỗi. Nhận thêm 1 băng khi chuỗi đạt 7, 14, 21… ngày; băng tự dùng khi bạn bỏ lỡ đúng 1 ngày.</span></p>`;

  function refreshQuests() {
    const state = load();
    document.querySelectorAll("[data-p7-quests]").forEach((el) => {
      const tpl = document.createElement("template");
      tpl.innerHTML = questsHtml(state).trim();
      el.replaceWith(tpl.content.firstElementChild);
    });
  }
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-quest-claim]");
    if (!btn) return;
    btn.disabled = true;
    const reward = claimQuest(btn.dataset.questClaim);
    if (reward) toast(`+${reward.xp} XP từ nhiệm vụ`, "success");
    refreshQuests();
  });

  /* ---------- Profile page ---------- */
  const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  function renderProfile() {
    const state = load();
    const level = levelOf(state.xp);
    const floor = levelFloor(level);
    const next = levelFloor(level + 1);
    const pct = Math.round(((state.xp - floor) / (next - floor)) * 100);
    const streak = currentStreak(state);
    const today = dayKey();
    const doneToday = state.streak.lastDay === today;
    const earnedCount = Object.keys(state.badges).length;
    const accuracy = state.stats.questions ? Math.round((state.stats.correct / state.stats.questions) * 100) : 0;
    const C = 2 * Math.PI * 54;

    const week = Array.from({ length: 7 }, (_, i) => {
      const key = shiftDay(today, i - 6);
      const [y, m, d] = key.split("-").map(Number);
      return { key, label: WEEKDAYS[new Date(y, m - 1, d).getDay()], active: state.days.includes(key), today: key === today };
    });

    // Đã đạt lên trước, rồi đến ba huy hiệu gần đạt nhất; phần còn lại gấp lại để trang không dài lê thê.
    const ratio = (b) => { if (b.id === "first-step") return 1; const p = b.progress?.(state); return p ? Math.min(1, p[0] / p[1]) : 0; };
    const earned = BADGES.filter((b) => state.badges[b.id]).sort((a, b) => state.badges[b.id] - state.badges[a.id]);
    const locked = BADGES.filter((b) => !state.badges[b.id]).sort((a, b) => ratio(b) - ratio(a));
    const badgeCard = (b) => {
      const got = state.badges[b.id];
      const prog = !got && b.progress ? b.progress(state) : null;
      return `<li class="fx-badge ${got ? "is-open" : "is-locked"} card flex gap-3 p-4">
        <span class="flex h-12 w-12 flex-none items-center justify-center rounded-2xl text-xl ${got ? TONES[b.tone] : "bg-slate-200 text-slate-400"}"><i class="fa-solid ${got ? b.icon : "fa-lock"}" aria-hidden="true"></i></span>
        <div class="min-w-0">
          <p class="font-bold ${got ? "text-slate-900" : "text-slate-500"}">${esc(b.name)}</p>
          <p class="mt-0.5 text-sm leading-snug text-slate-500">${esc(b.desc)}</p>
          ${got ? `<p class="mt-1.5 text-xs font-semibold text-emerald-700">Đã đạt ${new Date(got).toLocaleDateString("vi-VN")}</p>` : ""}
          ${prog ? `<div class="mt-2 flex items-center gap-2"><div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div class="h-full rounded-full bg-indigo-500" style="width:${Math.min(100, Math.round((prog[0] / prog[1]) * 100))}%"></div></div><span class="text-xs font-semibold text-slate-500">${Math.min(prog[0], prog[1])}/${prog[1]}</span></div>` : ""}
        </div>
      </li>`;
    };
    const badgeGrid = (items) => `<ul class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${items.map(badgeCard).join("")}</ul>`;

    const log = state.log.length
      ? state.log.map((l) => `<li class="flex items-center justify-between gap-3 py-2.5 text-sm"><span class="min-w-0 truncate text-slate-700">${esc(l.label)}</span><span class="flex-none font-bold text-indigo-600">+${l.xp} XP</span></li>`).join("")
      : `<li class="py-6 text-center text-sm text-slate-500">Chưa có hoạt động nào. Làm một bài luyện tập để nhận XP đầu tiên.</li>`;

    const xpGuide = [
      ["fa-list-check", "Hoàn thành bài luyện tập", "+10 XP"],
      ["fa-file-pen", "Hoàn thành đề thi thử", "+40 XP"],
      ["fa-check", "Mỗi câu đúng hoàn toàn", "+5 XP"],
      ["fa-bullseye", "Độ chính xác từ 80% / 100%", "+20 / +40 XP"],
      ["fa-fire", "Học ngày đầu tiên của chuỗi", "+15 đến +45 XP"],
      ["fa-gamepad", "Tham gia trận đấu trực tiếp", "+30 XP và thêm theo hạng"],
      ["fa-calendar-check", "Nhận thưởng nhiệm vụ ngày (và cả 3 nhiệm vụ)", "+15 đến +25 XP (+30 XP)"],
    ]
      .map(([icon, text, xp]) => `<li class="flex items-center gap-3 py-2.5 text-sm"><i class="fa-solid ${icon} w-5 text-center text-indigo-500" aria-hidden="true"></i><span class="flex-1 text-slate-700">${text}</span><span class="font-bold text-slate-900">${xp}</span></li>`)
      .join("");

    view.innerHTML = `
    <section class="page">
      ${LabApp.pageHead("Thành tích", "Mỗi ngày học, mỗi câu đúng đều được ghi nhận thành chuỗi ngày, XP và huy hiệu.", `<button type="button" class="btn btn-ghost btn-sm" data-lay="open" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>Tùy chỉnh</button>`)}
      <div class="lay-fit grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div data-block="profile.level" class="card flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div class="relative mx-auto h-36 w-36 flex-none">
            <svg viewBox="0 0 120 120" class="h-full w-full -rotate-90" role="img" aria-label="Tiến độ lên cấp ${pct}%">
              <circle cx="60" cy="60" r="54" fill="none" stroke-width="10" style="stroke:var(--line)"></circle>
              <circle cx="60" cy="60" r="54" fill="none" stroke-width="10" stroke-linecap="round" style="stroke:var(--color-indigo-600)" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"></circle>
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center"><span class="text-xs font-bold text-slate-500">Cấp</span><span class="text-4xl font-extrabold text-slate-900">${level}</span></div>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xl font-extrabold text-slate-900">${esc(titleOf(level))}</p>
            <p class="mt-1 text-sm text-slate-500">${state.xp.toLocaleString("vi-VN")} XP tích lũy</p>
            <div class="mt-4 h-3 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-indigo-600" style="width:${pct}%"></div></div>
            <p class="mt-2 text-sm text-slate-600">Còn <strong>${(next - state.xp).toLocaleString("vi-VN")} XP</strong> để lên cấp ${level + 1}.</p>
          </div>
        </div>

        <div data-block="profile.streak" class="card p-6 sm:p-8">
          <div class="flex items-center gap-4">
            <span class="flex h-14 w-14 flex-none items-center justify-center rounded-2xl text-2xl ${streak ? "bg-orange-100 text-orange-500" : "bg-slate-100 text-slate-400"}"><i class="fa-solid fa-fire" aria-hidden="true"></i></span>
            <div>
              <p class="text-3xl font-extrabold text-slate-900">${streak} <span class="text-base font-bold text-slate-500">ngày liên tiếp</span></p>
              <p class="text-sm text-slate-500">Kỷ lục: ${state.streak.best} ngày</p>
            </div>
          </div>
          <ol class="mt-5 grid grid-cols-7 gap-1.5" aria-label="Hoạt động 7 ngày gần nhất">
            ${week.map((d) => `<li class="flex flex-col items-center gap-1.5"><span class="text-xs font-semibold ${d.today ? "text-indigo-600" : "text-slate-500"}">${d.label}</span><span class="flex h-9 w-9 items-center justify-center rounded-full text-sm ${d.active ? "bg-orange-500 text-white" : d.today ? "border-2 border-dashed border-indigo-300 text-indigo-300" : "bg-slate-100 text-slate-300"}"><i class="fa-solid ${d.active ? "fa-check" : "fa-fire"}" aria-hidden="true"></i><span class="sr-only">${d.active ? "Đã học" : "Chưa học"}</span></span></li>`).join("")}
          </ol>
          ${freezeHtml(state)}
          <p class="mt-4 text-sm ${doneToday ? "text-emerald-700" : "text-slate-600"}">${doneToday ? "Hôm nay bạn đã giữ chuỗi. Hẹn gặp lại ngày mai." : streak ? "Hoàn thành một bài hôm nay để giữ chuỗi." : "Bắt đầu một bài luyện tập để khởi động chuỗi mới."}</p>
          ${doneToday ? "" : `<a href="#/bank" class="btn btn-primary btn-sm mt-3"><i class="fa-solid fa-play" aria-hidden="true"></i>Luyện tập ngay</a>`}
        </div>
      </div>

      <dl data-block="profile.stats" class="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        ${[["Bài đã làm", state.stats.attempts], ["Câu đã trả lời", state.stats.questions], ["Độ chính xác", state.stats.questions ? `${accuracy}%` : "–"], ["Trận đấu trực tiếp", state.stats.liveGames]]
          .map(([k, v]) => `<div class="card p-4"><dt class="text-xs font-semibold text-slate-500">${k}</dt><dd class="mt-1 text-2xl font-extrabold text-slate-900">${v}</dd></div>`)
          .join("")}
      </dl>
      <div class="lay-fit mt-5 grid gap-5 lg:grid-cols-2">
        <div data-block="profile.quests" class="min-w-0">${questsHtml(state)}</div>
        <div data-block="profile.weekly" class="min-w-0">${weeklyHtml(state)}</div>
      </div>
    </section>

    <section data-block="profile.badges" class="mx-auto max-w-6xl px-4 pt-12" aria-labelledby="badge-title">
      <div class="flex flex-wrap items-end justify-between gap-2"><h2 id="badge-title" class="text-2xl font-extrabold tracking-tight text-slate-900">Huy hiệu</h2><p class="text-sm font-semibold text-slate-500">${earnedCount}/${BADGES.length} đã mở khóa</p></div>
      ${earned.length ? badgeGrid(earned) : ""}
      ${locked.length ? `<h3 class="mt-7 font-extrabold text-slate-900">Gần đạt nhất</h3>${badgeGrid(locked.slice(0, 3))}` : ""}
      ${locked.length > 3 ? `<details class="pf-more"><summary>Xem ${locked.length - 3} huy hiệu còn lại</summary>${badgeGrid(locked.slice(3))}</details>` : ""}
    </section>

    <section class="lay-fit mx-auto grid max-w-6xl gap-5 px-4 pt-12 lg:grid-cols-2">
      <div data-block="profile.xpguide" class="card p-6"><h2 class="text-lg font-extrabold text-slate-900">Cách nhận XP</h2><ul class="mt-2 divide-y divide-slate-100">${xpGuide}</ul></div>
      <div data-block="profile.activity" class="card p-6"><h2 class="text-lg font-extrabold text-slate-900">Hoạt động gần đây</h2><ul class="mt-2 divide-y divide-slate-100">${log}</ul></div>
    </section>
    <div id="p7-profile-slot" class="mx-auto max-w-6xl px-4"></div>
    <p class="mx-auto max-w-6xl px-4 pt-6 text-xs text-slate-500"><span data-sync-status="long" role="status" aria-live="polite"></span> XP chỉ mang tính khích lệ.</p>`;
    if (window.LabSync && window.LabSync.refresh) window.LabSync.refresh();
    // P7: phần "Cá nhân hóa" và "Sao lưu & khôi phục" nạp lười (p7.js, today.js, backup.js).
    if (App.callHook) App.callHook("profileExtras", ["p7.js", "today.js", "backup.js"]);
  }

  Object.assign(window.LabGame, { questsHtml: () => questsHtml(load()), weeklyHtml: () => weeklyHtml(load()), refreshQuests });
  window.LabFeatures = Object.assign(window.LabFeatures || {}, { profile: renderProfile });
})();

/* fx-p5.js — P5A: luyện tập, làm đề, kết quả, thành tích, toast lên cấp. Nạp lười bởi fx.js (xem checkP5). Cần window.LabFx. */
/* =====================================================================
 * P5A — quan sát DOM của #view / #toast-root để nâng trải nghiệm luyện tập, kết quả, thành tích.
 * KHÔNG sửa app.js / game.js: mọi thứ bám vào markup có sẵn (class, data-action, aria-label) và hoàn tác được
 * bằng cách bỏ file này. Mỗi bước đều idempotent (đánh dấu data-fx) nên chạy lặp lại sau mỗi lần app vẽ lại.
 * ===================================================================== */
(() => {
  const view = document.getElementById("view");
  const body = document.body;
  const root = document.documentElement;
  if (!view || !window.LabFx) return;
  const Fx = window.LabFx;
  const $ = (s, r = view) => r.querySelector(s);
  const $$ = (s, r = view) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };
  const mk = (tag, cls, html) => { const el = document.createElement(tag); if (cls) el.className = cls; if (html != null) el.innerHTML = html; return el; };
  const S = (d, extra = "") => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const ICON = {
    focus: S('<path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/><circle cx="12" cy="12" r="2.5"/>'),
    sound: S('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
    copy: S('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
    check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    redo: S('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    target: S('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    medal: S('<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/><path d="M12 6.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2L8.8 8.8 11 8.5z"/>'),
    share: S('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/>'),
  };
  const viewName = () => body.dataset.view || "";

  /* ---------- Tuỳ chọn hiển thị (cỡ chữ, giãn dòng, tốc độ đọc) + chế độ tập trung ---------- */
  const FS_KEY = "labluyen_fontscale";
  const FOCUS_KEY = "labluyen_focus";
  const prefs = { size: 0, loose: false, rate: 1 };
  try {
    const j = JSON.parse(store.get(FS_KEY) || "null");
    if (j && typeof j === "object") {
      if ([0, 1, 2].includes(j.size)) prefs.size = j.size;
      prefs.loose = !!j.loose;
      if ([0.8, 1, 1.2].includes(j.rate)) prefs.rate = j.rate;
    }
  } catch { /* ignore */ }
  const savePrefs = () => store.set(FS_KEY, JSON.stringify(prefs));
  const applyPrefs = () => {
    root.dataset.fxFs = String(prefs.size);
    root.toggleAttribute("data-fx-loose", prefs.loose);
  };
  applyPrefs();
  let focusOn = store.get(FOCUS_KEY) === "1";
  const studyView = () => viewName() === "practice" || viewName() === "take";
  function syncFocus() {
    body.classList.toggle("fx-focus", focusOn && studyView());
    $$('[data-fx="focus"]').forEach((b) => b.setAttribute("aria-pressed", String(focusOn)));
  }

  /* ---------- Đọc to bằng Web Speech API (ẩn hoàn toàn nếu trình duyệt không hỗ trợ) ---------- */
  const ttsOK = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  let speakToken = 0;
  const VI_MARKS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/gi;
  const EN_WORDS = /\b(the|is|are|was|were|of|to|and|in|that|which|have|has|choose|word|sentence|he|she|they|it|with|for|on|as|by|not|but|from)\b/gi;
  function isEnglish(text) {
    const t = String(text || "");
    const letters = (t.match(/[a-z]/gi) || []).length;
    if (letters < 12) return false;
    return (t.match(VI_MARKS) || []).length / letters < 0.01 && (t.match(EN_WORDS) || []).length >= 2;
  }
  const speakable = (t) => String(t).replace(/_{2,}|…{2,}/g, " blank ").replace(/\s+/g, " ").trim();
  function chunks(text) {
    const out = [];
    let cur = "";
    for (const s of text.split(/(?<=[.!?])\s+/)) {
      if ((cur + " " + s).length > 220 && cur) { out.push(cur); cur = s; } else cur = cur ? `${cur} ${s}` : s;
    }
    if (cur) out.push(cur);
    return out;
  }
  function stopSpeak() {
    speakToken++;
    if (ttsOK) speechSynthesis.cancel();
    $$("[aria-pressed='true'][data-fx-say]").forEach((b) => b.setAttribute("aria-pressed", "false"));
  }
  function speak(text, btn) {
    const was = btn.getAttribute("aria-pressed") === "true";
    stopSpeak();
    if (was || !text) return;
    const token = speakToken;
    btn.setAttribute("aria-pressed", "true");
    const voices = speechSynthesis.getVoices();
    const voice = voices.find((v) => /^en-US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
    const parts = chunks(speakable(text));
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = "en-US";
      if (voice) u.voice = voice;
      u.rate = prefs.rate;
      if (i === parts.length - 1) u.onend = () => { if (token === speakToken) btn.setAttribute("aria-pressed", "false"); };
      u.onerror = () => { if (token === speakToken) btn.setAttribute("aria-pressed", "false"); };
      speechSynthesis.speak(u);
    });
  }
  function addSpeakers() {
    if (!ttsOK) return;
    $$(".q-text:not([data-fx-tts])").forEach((el) => {
      el.dataset.fxTts = "1";
      if (!isEnglish(el.textContent)) return;
      const btn = mk("button", "fx-say", ICON.sound);
      btn.type = "button";
      btn.dataset.fxSay = "q";
      btn.setAttribute("aria-pressed", "false");
      btn.setAttribute("aria-label", "Nghe đọc câu hỏi bằng tiếng Anh");
      el.prepend(btn);
    });
    $$(".passage-bar:not([data-fx-tts])").forEach((bar) => {
      bar.dataset.fxTts = "1";
      const pane = bar.closest(".passage-pane");
      if (!pane || !isEnglish($(".passage-body", pane)?.textContent)) return;
      const btn = mk("button", "fx-say-bar", `${ICON.sound}<span>Nghe đoạn văn</span>`);
      btn.type = "button";
      btn.dataset.fxSay = "p";
      btn.setAttribute("aria-pressed", "false");
      bar.insertBefore(btn, bar.lastElementChild);
    });
  }
  function sayText(btn) {
    if (btn.dataset.fxSay === "p") return $(".passage-body", btn.closest(".passage-pane"))?.textContent || "";
    const card = btn.closest(".question-card");
    const q = btn.parentElement.cloneNode(true);
    q.querySelector(".fx-say")?.remove();
    const opts = card ? $$(".opt", card).map((o) => `${$(".opt-key", o)?.textContent || ""}. ${o.textContent.replace($(".opt-key", o)?.textContent || "", "").trim()}`) : [];
    return `${q.textContent.trim().replace(/[.\s]+$/, "")}. ${opts.map((o) => o.replace(/[.\s]+$/, "")).join(". ")}.`;
  }

  /* ---------- Công cụ trên thanh trên: Aa (popover) + Tập trung ---------- */
  function popHtml() {
    const dots = [0, 1, 2].map((i) => `<i class="${i <= prefs.size ? "on" : ""}"></i>`).join("");
    return `<section><h3>Cỡ chữ</h3><div class="fx-row"><button type="button" class="fx-btn" data-fx="fs-" aria-label="Giảm cỡ chữ" ${prefs.size === 0 ? "disabled" : ""}>A−</button>
      <span class="fx-dots" role="img" aria-label="Mức ${prefs.size + 1} trên 3">${dots}</span><button type="button" class="fx-btn" data-fx="fs+" aria-label="Tăng cỡ chữ" ${prefs.size === 2 ? "disabled" : ""}>A+</button></div></section>
      <section><h3>Đoạn văn tiếng Anh</h3><button type="button" class="fx-switch" role="switch" data-fx="loose" aria-checked="${prefs.loose}">Giãn dòng<i aria-hidden="true"></i></button></section>
      ${ttsOK ? `<section><h3>Tốc độ đọc to</h3><div class="fx-row">${[0.8, 1, 1.2].map((r) => `<button type="button" class="fx-btn" data-fx="rate" data-rate="${r}" aria-pressed="${prefs.rate === r}">${String(r).replace(".", ",")}×</button>`).join("")}</div></section>` : ""}
      <small>Chế độ tập trung: phím ←/→ chuyển câu, 1–4 chọn A–D, F gắn cờ. Không hoạt động khi đang gõ vào ô nhập.</small>`;
  }
  function toolsEl() {
    const el = mk("div", "fx-tools", `<button type="button" class="fx-btn" data-fx="pop" aria-haspopup="true" aria-expanded="false" aria-label="Tùy chỉnh cỡ chữ và đọc to"><span aria-hidden="true">Aa</span></button>
      <button type="button" class="fx-btn" data-fx="focus" aria-pressed="${focusOn}" aria-label="Chế độ tập trung">${ICON.focus}<span class="fx-btn-t">Tập trung</span></button>`);
    return el;
  }
  const closePop = () => $$(".fx-pop", document).forEach((p) => { p.closest(".fx-tools")?.querySelector('[data-fx="pop"]')?.setAttribute("aria-expanded", "false"); p.remove(); });
  function togglePop(btn) {
    const tools = btn.closest(".fx-tools");
    if (tools.querySelector(".fx-pop")) return closePop();
    closePop();
    const pop = mk("div", "fx-pop", popHtml());
    tools.appendChild(pop);
    btn.setAttribute("aria-expanded", "true");
    placePop(pop, tools);
  }
  // Định vị cố định và kẹp trong khung nhìn (trên điện thoại nút nằm sát mép trái nên không thể canh theo right:0).
  function placePop(pop, tools) {
    const r = tools.getBoundingClientRect();
    const w = pop.offsetWidth;
    pop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.right - w))}px`;
    pop.style.top = `${Math.min(r.bottom + 8, Math.max(8, innerHeight - pop.offsetHeight - 8))}px`;
  }

  /* ---------- Quan sát màn luyện tập / làm đề ---------- */
  const LV = { "Dễ": ["Nhận biết", 1], "Trung bình": ["Thông hiểu", 2], "Khó": ["Vận dụng", 3] };
  const legend = (v) => {
    const items = v === "practice"
      ? [["", "Chưa làm"], ["done", "Đã làm"], ["ok", "Đúng"], ["bad", "Sai"], ["flag", "Gắn cờ"], ["cur", "Đang ở"]]
      : [["", "Bỏ trống"], ["done-solid", "Đã làm"], ["cur", "Đang ở"]];
    return mk("p", "fx-legend", items.map(([c, t]) => `<span><i class="${c}" aria-hidden="true"></i>${t}</span>`).join(""));
  };
  function enhanceStudy(v) {
    // 1) Chip mức độ: Dễ/Trung bình/Khó → Nhận biết/Thông hiểu/Vận dụng (chip tròn, có màu sẵn từ DIFFICULTY)
    $$("span.inline-flex.rounded-md:not([data-fx])").forEach((chip) => {
      const label = chip.textContent.trim();
      if (!LV[label] || !chip.querySelector("span[aria-hidden]")) return;
      chip.dataset.fx = "1";
      chip.classList.add("fx-lv");
      chip.title = `Mức độ: ${label}`;
      if (chip.lastChild && chip.lastChild.nodeType === 3) chip.lastChild.nodeValue = LV[label][0];
    });
    // 2) Công cụ trên thanh trên
    const host = v === "practice" ? $('[data-action="finish-practice"]')?.parentElement : $("#timer-pill")?.parentElement;
    if (host && !host.querySelector(".fx-tools")) {
      host.prepend(toolsEl());
      host.classList.add("fx-hostbar");
      if (v === "practice") host.parentElement.classList.add("fx-pbar");
      const nm = $('[data-action="submit-exam"]');
      if (nm && !nm.getAttribute("aria-label")) nm.setAttribute("aria-label", "Nộp bài");
    }
    if (v === "practice") $("#practice-stage")?.closest(".grid")?.classList.add("fx-pgrid");
    // 3) Thanh tiến độ mảnh dính mép trên (luyện tập); làm đề thì CSS đưa thanh có sẵn lên mép trên
    let tb = document.getElementById("fx-topbar");
    if (v === "practice") {
      if (!tb) { tb = mk("div", "", "<i></i>"); tb.id = "fx-topbar"; tb.setAttribute("aria-hidden", "true"); body.appendChild(tb); }
      tb.firstChild.style.width = $("#practice-progress-bar")?.style.width || "0%";
    } else if (tb) tb.remove();
    // 4) Đồng hồ: vàng khi còn ≤ 10 phút (app.js tự xử lý ≤ 5 phút và ≤ 1 phút bằng .warn/.danger)
    if (v === "take") {
      const m = ($("#timer")?.textContent || "").trim().split(":").map(Number);
      const sec = m.length === 3 ? m[0] * 3600 + m[1] * 60 + m[2] : m.length === 2 ? m[0] * 60 + m[1] : NaN;
      $("#timer-pill")?.classList.toggle("fx-t10", sec <= 600 && sec > 300);
    }
    // 5) Bảng điều hướng câu dính đáy (điện thoại) + chú giải trạng thái
    const strip = v === "practice" ? $("#palette-mobile") : $(".palette-strip");
    if (strip && !strip.closest(".fx-dock")) {
      const dock = mk("div", "fx-dock");
      dock.append(legend(v), strip);
      view.appendChild(dock);
    }
    const sideLegend = v === "practice" ? $("#practice-side .grid.grid-cols-2.gap-x-3") : $("aside .mt-4.flex.items-center.gap-4");
    if (sideLegend && !sideLegend.querySelector("[data-fx-cur]")) {
      const s = mk("span", "flex items-center gap-1.5", '<span class="h-3 w-3 rounded bg-white ring-2 ring-indigo-600 ring-offset-1" aria-hidden="true"></span>Đang ở');
      s.dataset.fxCur = "1";
      sideLegend.appendChild(s);
    }
    addSpeakers();
    syncFocus();
  }

  /** Câu đang xem trong đề thi: ưu tiên `.is-current` do app đặt; chưa cuộn lần nào thì app chưa đặt nên lấy thẻ câu hỏi đầu tiên còn nằm dưới thanh đầu trang. */
  function currentQid() {
    const mark = $("[data-nav-q].is-current");
    if (mark) return mark.dataset.navQ;
    const top = (document.querySelector(".exam-header")?.getBoundingClientRect().bottom || 0) + 8;
    const hit = $$('[id^="card-"]').find((c) => c.getBoundingClientRect().bottom > top);
    return hit ? hit.id.slice(5) : $("[data-nav-q]")?.dataset.navQ;
  }

  /* ---------- Phím tắt trong chế độ tập trung ---------- */
  document.addEventListener("keydown", (e) => {
    if (!body.classList.contains("fx-focus") || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const t = e.target;
    // Đang gõ (trả lời ngắn, chat, tìm kiếm…) thì không bắt phím. Radio/nút thì vẫn bắt.
    if (t && t.closest && t.closest("textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    if (t && t.tagName === "INPUT" && !["radio", "checkbox", "button"].includes(t.type)) return;
    if (document.querySelector("#modal-root > *")) return;
    const v = viewName();
    const key = e.key;
    const click = (el) => { if (el && !el.disabled) { el.click(); e.preventDefault(); return true; } return false; };
    if (key === "ArrowRight" || key === "ArrowLeft") {
      const dir = key === "ArrowRight" ? 1 : -1;
      if (v === "practice") return void click($(`[data-action="${dir > 0 ? "next-q" : "prev-q"}"]`));
      const dots = $$("[data-nav-q]", $(".fx-dock") || view);
      const now = currentQid();
      const i = dots.findIndex((d) => d.dataset.navQ === now);
      return void click(dots[Math.max(0, Math.min(dots.length - 1, (i < 0 ? 0 : i) + dir))]);
    }
    if (/^[1-4]$/.test(key)) {
      const k = "ABCD"[Number(key) - 1];
      let scope;
      if (v === "practice") scope = $("#practice-stage");
      else {
        const cur = currentQid();
        scope = cur ? $(`#card-${CSS.escape(cur)}`) : null;
      }
      const input = scope && $(`input[type="radio"][value="${k}"][name^="q_"]`, scope);
      if (input && !input.disabled) { input.click(); e.preventDefault(); }
      return;
    }
    if ((key === "f" || key === "F") && v === "practice") click($('[data-action="toggle-flag"]'));
  });

  /* ---------- Trang kết quả ---------- */
  const fmtVi = (n) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  function resultFacts() {
    const svg = $('svg[aria-label^="Điểm"]');
    const m = svg && svg.getAttribute("aria-label").match(/Điểm\s+([\d.,]+)/);
    const score = m ? parseFloat(m[1].replace(",", ".")) : NaN;
    const stat = (label) => $$("dl > div").find((d) => $("dt", d)?.textContent.trim() === label)?.querySelector("dd")?.textContent.trim() || "";
    const rows = $$(".divide-y > li").filter((li) => li.querySelector("a[href]") && /%/.test(li.textContent)).map((li) => {
      const pct = parseFloat((li.querySelector("span.text-sm.font-bold")?.textContent || "").replace(/[^\d.,]/g, "").replace(",", "."));
      return { li, pct, href: li.querySelector("a[href]").getAttribute("href") };
    });
    return { svg, score, correct: stat("Đúng hoàn toàn"), acc: stat("Độ chính xác"), skipped: stat("Bỏ trống"), rows };
  }
  async function shareResult() {
    const f = resultFacts();
    if (!Number.isFinite(f.score)) return;
    try { await document.fonts?.load?.('800 64px "Plus Jakarta Sans"'); } catch { /* font hệ thống */ }
    const W = 1080, H = 1350;
    const c = mk("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const font = (w, px, mono) => `${w} ${px}px ${mono ? '"JetBrains Mono", ui-monospace, monospace' : '"Plus Jakarta Sans", system-ui, sans-serif'}`;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#4F46E5"); bg.addColorStop(0.55, "#7C3AED"); bg.addColorStop(1, "#0EA5E9");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.textAlign = "center"; g.fillStyle = "#fff";
    g.font = font(800, 56); g.fillText("LabLuyen", W / 2, 140);
    g.font = font(600, 34); g.globalAlpha = 0.85;
    const kicker = $("section p.uppercase")?.textContent.trim() || "Kết quả";
    g.fillText(kicker, W / 2, 200);
    const title = ($("section h1")?.textContent || "").trim();
    g.fillText(title.length > 46 ? `${title.slice(0, 45)}…` : title, W / 2, 252); g.globalAlpha = 1;
    // Vòng điểm
    const cx = W / 2, cy = 640, r = 250;
    g.lineWidth = 46; g.lineCap = "round";
    g.strokeStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = f.score >= 8 ? "#34D399" : f.score >= 5 ? "#FCD34D" : "#FB7185";
    g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * f.score) / 10); g.stroke();
    g.fillStyle = "#fff"; g.font = font(800, 230, true); g.fillText(fmtVi(f.score), cx, cy + 60);
    g.font = font(600, 40); g.globalAlpha = 0.85; g.fillText("trên thang 10", cx, cy + 135); g.globalAlpha = 1;
    [["Đúng hoàn toàn", f.correct], ["Độ chính xác", f.acc], ["Bỏ trống", f.skipped]].forEach(([label, val], i) => {
      const x = 90 + i * 300;
      g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.roundRect(x, 1000, 280, 200, 32); g.fill();
      g.fillStyle = "#fff"; g.font = font(800, 62, true); g.fillText(val || "–", x + 140, 1103);
      g.font = font(600, 28); g.globalAlpha = 0.85; g.fillText(label, x + 140, 1160); g.globalAlpha = 1;
    });
    g.font = font(600, 32); g.globalAlpha = 0.85; g.fillText(`${location.host} — Luyện thi THPT`, W / 2, 1290); g.globalAlpha = 1;
    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
    if (!blob) return;
    const r2 = await Fx.share(blob, `labluyen-ket-qua-${String(fmtVi(f.score)).replace(",", "-")}.png`, { title: "Kết quả LabLuyen", text: `Mình được ${fmtVi(f.score)}/10 trên LabLuyen!` });
    if (r2 === "downloaded") flash("Đã tải ảnh kết quả về máy");
  }
  function flash(msg) {
    const root2 = document.getElementById("toast-root");
    if (!root2) return;
    const t = mk("div", "toast success", `<span>${esc(msg)}</span>`);
    root2.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  function enhanceResult() {
    const f = resultFacts();
    if (!f.svg || f.svg.dataset.fx || !Number.isFinite(f.score)) return;
    f.svg.dataset.fx = "1";
    const num = f.svg.parentElement.querySelector("span.text-4xl");
    if (num) Fx.countUp(num, f.score, { from: 0, dur: 1200, fmt: fmtVi });
    if (f.score >= 8) setTimeout(() => Fx.confetti({ count: 90 }), 700);
    // Phân tích theo chuyên đề: thanh chạy + nhãn "Cần ôn" / "Vững"
    f.rows.forEach(({ li, pct }) => {
      const bar = li.querySelector(".h-2 > div");
      if (bar) { const to = bar.style.width; bar.classList.add("fx-bar-anim"); bar.style.width = "0%"; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = to; })); }
      const old = $$("span", li).find((s) => s.textContent.trim() === "Cần tập trung");
      if (old) old.textContent = "Cần ôn";
      else if (pct >= 80) $("p", li)?.appendChild(mk("span", "fx-tag is-strong", "Vững"));
    });
    // Nút lớn
    const hero = f.svg.closest(".card");
    const wrong = !/^(\d+)\/\1$/.test(f.correct) || f.acc !== "100%";
    const weak = f.rows.find((r) => r.pct < 60) || f.rows.find((r) => r.pct < 100);
    const box = mk("div", "fx-actions");
    if (wrong) box.appendChild(mk("button", "btn btn-primary", `${ICON.check}<span>Ôn lại các câu sai</span>`)).dataset.fx = "review-wrong";
    if (weak) { const a = mk("a", "btn btn-secondary", `${ICON.target}<span>Làm lại phần yếu</span>`); a.href = weak.href; box.appendChild(a); }
    const sh = mk("button", "btn btn-secondary", `${ICON.share}<span>Chia sẻ kết quả</span>`);
    sh.dataset.fx = "share"; sh.type = "button"; box.appendChild(sh);
    box.querySelectorAll("svg").forEach((s) => { s.style.cssText = "width:1.1rem;height:1.1rem"; });
    hero?.after(box);
  }

  /* ---------- Trang hồ sơ: vòng cấp độ chạy, lịch 12 tuần, huy hiệu theo nhóm ---------- */
  const BADGE_INFO = { "Bước đầu tiên": ["fa-seedling", "learn"], "Khởi động": ["fa-fire", "streak"], "Một tuần bền bỉ": ["fa-fire-flame-curved", "streak"], "Thói quen thép": ["fa-medal", "streak"], "Chính xác 50": ["fa-bullseye", "learn"], "Cỗ máy kiến thức": ["fa-brain", "learn"], "Điểm tuyệt đối": ["fa-star", "learn"], "Chiến binh phòng thi": ["fa-file-pen", "learn"], "Tam giác khoa học": ["fa-atom", "learn"], "Bạn của AI": ["fa-wand-magic-sparkles", "learn"], "Nhà khoa học trẻ": ["fa-flask-vial", "learn"], "Bậc thầy": ["fa-crown", "learn"], "Lên sàn đấu": ["fa-gamepad", "live"], "Đứng trên bục": ["fa-trophy", "live"], "Quán quân": ["fa-chess-king", "live"], "Chuỗi bất bại": ["fa-bolt", "live"], "Cú đêm": ["fa-moon", "learn"], "Chim sớm": ["fa-sun", "learn"], "Nhiệm vụ đều đặn": ["fa-calendar-check", "learn"], "Dọn sạch sổ tay": ["fa-list-check", "learn"], "Người xây đề": ["fa-pen-to-square", "learn"], "Thợ ôn thẻ": ["fa-layer-group", "learn"] };
  const GROUPS = [["learn", "Học tập"], ["streak", "Chuỗi ngày"], ["live", "Đấu trực tiếp"]];
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function gameDays() {
    try {
      const uid = typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest";
      return new Set(JSON.parse(localStorage.getItem(`labluyen_game_${uid}`) || "{}").days || []);
    } catch { return new Set(); }
  }
  function heatmap() {
    const days = gameDays();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const mondayOffset = (today.getDay() + 6) % 7; // Thứ 2 là đầu tuần
    const start = new Date(today); start.setDate(today.getDate() - mondayOffset - 11 * 7);
    let cells = "";
    let active = 0;
    for (let i = 0; i < 84; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = dayKey(d);
      const future = d > today;
      const on = days.has(key);
      if (on) active++;
      cells += `<i class="${on ? "on" : ""} ${key === dayKey(today) ? "today" : ""} ${future ? "future" : ""}" title="${d.toLocaleDateString("vi-VN")}${on ? " · có học" : ""}"></i>`;
    }
    const sec = mk("section", "card fx-heat p-6", `<h2>Lịch chuỗi ngày · 12 tuần</h2><p>${active} ngày có học trong 12 tuần gần nhất.</p>
      <div class="fx-heat-scroll"><div class="fx-heat-grid" role="img" aria-label="Lịch học 12 tuần, ${active} ngày có học">${cells}</div></div>
      <div class="fx-heat-key"><span><i class="on" aria-hidden="true"></i>Có học</span><span><i aria-hidden="true"></i>Chưa học</span><span>Mỗi cột là một tuần (T2 → CN). Dữ liệu chỉ giữ tối đa 60 ngày gần nhất trên mỗi thiết bị (tự đồng bộ khi đăng nhập).</span></div>`);
    return sec;
  }
  function enhanceProfile() {
    const first = $("section");
    if (!first || first.dataset.fx) return;
    first.dataset.fx = "1";
    // vòng cấp độ + thanh XP chạy
    const ring = $('svg[aria-label^="Tiến độ lên cấp"]');
    const card = ring?.closest(".card");
    if (card) {
      card.classList.add("fx-hero");
      const arc = ring.querySelectorAll("circle")[1];
      const to = arc.getAttribute("stroke-dashoffset");
      const C = arc.getAttribute("stroke-dasharray");
      const bar = card.querySelector(".h-3 > div");
      const bw = bar?.style.width;
      arc.setAttribute("stroke-dashoffset", C);
      if (bar) bar.style.width = "0%";
      const lv = card.querySelector(".text-4xl");
      const lvNum = lv ? parseInt(lv.textContent, 10) : NaN;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        arc.setAttribute("stroke-dashoffset", to);
        if (bar) bar.style.width = bw;
        if (lv && lvNum > 1) Fx.countUp(lv, lvNum, { from: 1, dur: 900, fmt: (n) => String(Math.round(n)) });
      }));
    }
    // lịch chuỗi ngày
    const stats = $("dl.grid", first);
    (stats || first.lastElementChild).before(heatmap());
    // huy hiệu theo nhóm
    const list = $('section[aria-labelledby="badge-title"] ul');
    if (!list) return;
    const items = [...list.children];
    const buckets = { learn: [], streak: [], live: [] };
    items.forEach((li) => {
      const name = li.querySelector("p.font-bold")?.textContent.trim() || "";
      const locked = !!li.querySelector("i.fa-lock");
      li.classList.add("fx-badge", locked ? "is-locked" : "is-open");
      li.dataset.fxBadge = locked ? "locked" : "open";
      (buckets[(BADGE_INFO[name] || [])[1]] || buckets.learn).push(li);
    });
    GROUPS.forEach(([key, label]) => {
      if (!buckets[key].length) return;
      const open = buckets[key].filter((li) => li.dataset.fxBadge === "open").length;
      const g = mk("div", "fx-bgroup", `<h3>${label}<small>${open}/${buckets[key].length} đã mở khóa</small></h3>`);
      const ul = mk("ul", "fx-bgrid");
      buckets[key].forEach((li) => ul.appendChild(li));
      g.appendChild(ul);
      list.before(g);
    });
    list.remove();
  }
  view.addEventListener("pointermove", (e) => {
    const b = e.target.closest && e.target.closest(".fx-badge");
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", `${e.clientX - r.left}px`);
    b.style.setProperty("--my", `${e.clientY - r.top}px`);
  });

  /* ---------- Gia sư AI: nút sao chép + chip "Mẹo nhớ" (👍/👎 và gửi tin do app.js xử lý như cũ) ---------- */
  const modalRoot = document.getElementById("modal-root");
  function enhanceChat() {
    $$("#chat-log .bubble.model:not([data-fx])", document).forEach((b) => {
      b.dataset.fx = "1";
      if (b.classList.contains("typing")) return;
      const btn = mk("button", "fx-copy", ICON.copy);
      btn.type = "button";
      btn.dataset.fx = "copy";
      btn.setAttribute("aria-label", "Sao chép câu trả lời");
      b.appendChild(btn);
    });
    const sug = document.getElementById("chat-suggestions");
    if (sug && !sug.querySelector("[data-fx-tip]")) {
      const tip = mk("button", "", "Cho mình mẹo để nhớ kiến thức này");
      tip.type = "button";
      tip.dataset.action = "chat-suggest";
      tip.dataset.text = "Cho mình mẹo để nhớ kiến thức này";
      tip.dataset.fxTip = "1";
      tip.className = "flex-none whitespace-nowrap";
      sug.appendChild(tip);
    }
  }
  if (modalRoot) new MutationObserver(enhanceChat).observe(modalRoot, { childList: true, subtree: true });

  /* ---------- Toast: "Lên cấp…" → lớp phủ chúc mừng; "Huy hiệu mới…" → thẻ trượt từ trên xuống ---------- */
  const popQueue = [];
  let popBusy = false;
  function nextPop() {
    if (popBusy || !popQueue.length) return;
    popBusy = true;
    const name = popQueue.shift();
    const el = mk("div", "fx-bpop", `<span class="fx-bpop-ic" aria-hidden="true">${ICON.medal}</span><div><small>Huy hiệu mới</small><strong>${esc(name)}</strong></div>`);
    el.setAttribute("aria-hidden", "true");
    body.appendChild(el);
    setTimeout(() => { el.classList.add("is-out"); setTimeout(() => { el.remove(); popBusy = false; nextPop(); }, 380); }, 3200);
  }
  let lvlEl = null;
  function closeLevel() {
    if (!lvlEl) return;
    const el = lvlEl; lvlEl = null;
    el.classList.add("is-out");
    setTimeout(() => el.remove(), 300);
    document.removeEventListener("keydown", onEsc);
  }
  const onEsc = (e) => { if (e.key === "Escape") closeLevel(); };
  function showLevel(level, title) {
    if (lvlEl) lvlEl.remove();
    lvlEl = mk("div", "fx-lvl", `<div><div class="fx-lvl-ring"><span>Cấp</span><b>${esc(level)}</b></div><h2>Lên cấp ${esc(level)}!</h2><p>${esc(title)}</p><small>Bấm để đóng</small></div>`);
    lvlEl.setAttribute("aria-hidden", "true");
    lvlEl.addEventListener("click", closeLevel);
    document.addEventListener("keydown", onEsc);
    body.appendChild(lvlEl);
    Fx.confetti({ count: 160 });
    setTimeout(closeLevel, 3000);
  }
  const toastRoot = document.getElementById("toast-root");
  if (toastRoot) {
    new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1 || !n.classList.contains("toast") || n.dataset.fx) return;
      const text = (n.textContent || "").trim();
      let hit = false;
      const lv = text.match(/^Lên cấp\s+(\d+)\s*:?\s*(.*)$/);
      if (lv) { hit = true; showLevel(lv[1], lv[2]); }
      const bd = text.match(/^Huy hiệu mới\s*:\s*(.+)$/);
      if (bd) { hit = true; popQueue.push(bd[1].trim()); nextPop(); }
      n.dataset.fx = "1";
      if (hit) n.classList.add("fx-sr"); // vẫn nằm trong vùng aria-live cho trình đọc màn hình, chỉ ẩn khỏi mắt
    }))).observe(toastRoot, { childList: true });
  }

  /* ---------- Điều khiển chung ---------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-fx], [data-fx-say]");
    if (!el) { if (!e.target.closest?.(".fx-pop")) closePop(); return; }
    if (el.dataset.fxSay) return speak(sayText(el), el);
    const act = el.dataset.fx;
    if (act === "pop") return togglePop(el);
    if (act === "focus") { focusOn = !focusOn; store.set(FOCUS_KEY, focusOn ? "1" : "0"); return syncFocus(); }
    if (act === "fs+" || act === "fs-") { prefs.size = Math.max(0, Math.min(2, prefs.size + (act === "fs+" ? 1 : -1))); savePrefs(); applyPrefs(); return void (el.closest(".fx-pop").innerHTML = popHtml()); }
    if (act === "loose") { prefs.loose = !prefs.loose; savePrefs(); applyPrefs(); return void el.setAttribute("aria-checked", String(prefs.loose)); }
    if (act === "rate") { prefs.rate = Number(el.dataset.rate); savePrefs(); stopSpeak(); return void $$("[data-fx='rate']", el.parentElement).forEach((b) => b.setAttribute("aria-pressed", String(b === el))); }
    if (act === "review-wrong") { $('[data-action="filter-review"][data-filter="wrong"]')?.click(); return void $("#review-list")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
    if (act === "share") return void shareResult();
    if (act === "copy") {
      const bubble = el.closest(".bubble");
      const txt = bubble ? bubble.innerText.trim() : "";
      return void (navigator.clipboard ? navigator.clipboard.writeText(txt).then(() => { el.classList.add("is-done"); el.innerHTML = ICON.check; setTimeout(() => { el.classList.remove("is-done"); el.innerHTML = ICON.copy; }, 1600); }, () => flash("Không sao chép được")) : 0);
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePop(); });
  let popRaf = 0;
  const repositionPop = () => {
    if (popRaf) return;
    popRaf = requestAnimationFrame(() => {
      popRaf = 0;
      const pop = document.querySelector(".fx-pop");
      if (pop) placePop(pop, pop.closest(".fx-tools"));
    });
  };
  window.addEventListener("scroll", repositionPop, { passive: true });
  window.addEventListener("resize", repositionPop);

  /* ---------- Vòng đời: quan sát #view và data-view ---------- */
  let raf = 0;
  function enhance() {
    raf = 0;
    const v = viewName();
    if (v === "practice" || v === "take") enhanceStudy(v);
    else if (v === "result") enhanceResult();
    else if (v === "profile") enhanceProfile();
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(enhance); };
  new MutationObserver(schedule).observe(view, { childList: true, subtree: true });
  new MutationObserver(() => { stopSpeak(); closePop(); document.getElementById("fx-topbar")?.remove(); syncFocus(); schedule(); }).observe(body, { attributes: true, attributeFilter: ["data-view"] });
  window.addEventListener("beforeunload", stopSpeak);
  schedule();
})();

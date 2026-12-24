/* AI quiz generator (#/ai-quiz), knowledge statistics (#/stats), spaced review (#/review). Nạp lười (P8) qua LAZY của app.js. */
(() => {
  const App = window.LabApp;
  if (!App) return;
  const { $, $$, view, esc, fmtDate, toast, Store, bankById, gradeQuestion, subjOf, startPracticeSession, renderNotFound } = App;

  const uid = () => (typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest");
  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const pct = (x) => `${Math.round(x * 100)}%`;
  const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

  // 5 môn lấy từ SUBJECTS (data.js) để luôn khớp cấu hình môn học; "General" dành cho tài liệu ngoài 5 môn.
  const SUBJECT_OPTIONS = [...Object.entries(SUBJECTS).map(([key, sub]) => [key, sub.label]), ["General", "Môn khác / Tổng hợp"]];
  const TYPE_OPTIONS = [
    ["multiple_choice", "Trắc nghiệm"],
    ["true_false", "Đúng/Sai"],
    ["short_answer", "Trả lời ngắn"],
  ];

  /* ---------------------------------------------------------------
   * Saved AI quizzes (per account, kept in this browser)
   * ------------------------------------------------------------- */
  const QuizStore = {
    key: () => `labluyen_aiquiz_${uid()}`,
    list: () => read(QuizStore.key(), []),
    get: (id) => QuizStore.list().find((q) => q.id === id),
    add(quiz) {
      const list = [quiz, ...QuizStore.list()].slice(0, 20);
      if (!write(QuizStore.key(), list)) throw new Error("Bộ nhớ trên thiết bị đã đầy. Hãy xóa bớt quiz cũ.");
    },
    remove(id) {
      write(QuizStore.key(), QuizStore.list().filter((q) => q.id !== id));
    },
  };

  const registerQuiz = (quiz) => quiz.questions.forEach((q) => bankById.set(q.id, q));
  // Đã đăng ký sẵn ở boot.js lúc khởi động; ở đây chỉ bù khi thiếu (không ghi đè).
  const registerSaved = () => QuizStore.list().forEach((quiz) => quiz.questions.forEach((q) => !bankById.has(q.id) && bankById.set(q.id, q)));
  registerSaved();

  /* ---------------------------------------------------------------
   * Class results store (imported from students' exported files)
   * ------------------------------------------------------------- */
  const ClassStore = {
    key: () => `labluyen_class_${uid()}`,
    load: () => read(ClassStore.key(), { students: [], questions: {} }),
    save: (data) => write(ClassStore.key(), data),
    clear: () => localStorage.removeItem(ClassStore.key()),
  };
  const registerClass = () => {
    const { questions } = ClassStore.load();
    Object.values(questions).forEach((q) => !bankById.has(q.id) && bankById.set(q.id, q));
  };
  registerClass();

  /* ===============================================================
   * AI quiz generator (P5B: 4 tab nguồn, kéo-thả có xem trước, kiểm tra phía client, tiến trình nhiều bước, hủy)
   * ============================================================= */
  const SOURCES = [
    { key: "file", label: "Tải tệp", icon: "fa-file-arrow-up" },
    { key: "link", label: "Link bài báo", icon: "fa-link" },
    { key: "youtube", label: "Video YouTube", icon: "fa-brands fa-youtube" },
    { key: "text", label: "Dán văn bản", icon: "fa-align-left" },
  ];
  const MAX_FILE = 4 * 1024 * 1024;
  const TEXT_MIN = 200;
  const TEXT_MAX = 60000;
  const STEPS = ["Đọc tài liệu", "Tóm tắt", "Soạn câu hỏi", "Kiểm tra"];
  const fmtNum = (n) => n.toLocaleString("vi-VN");
  const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  const fileError = (file) => {
    if (!/\.(pdf|docx|pptx)$/i.test(file.name)) return "Chỉ hỗ trợ tệp PDF, .docx và .pptx.";
    if (file.size > MAX_FILE) return `Tệp nặng ${fmtSize(file.size)}, vượt quá 4 MB. Hãy cắt bớt trang rồi thử lại.`;
    if (!file.size) return "Tệp rỗng. Hãy chọn tệp khác.";
    return "";
  };
  const fileKind = (name) => (/\.pdf$/i.test(name) ? ["PDF", "fa-file-pdf", "bg-rose-100 text-rose-600"] : /\.docx$/i.test(name) ? ["Word", "fa-file-word", "bg-sky-100 text-sky-600"] : ["PowerPoint", "fa-file-powerpoint", "bg-amber-100 text-amber-600"]);

  const sourcePanel = (key) => {
    if (key === "file")
      return `<label for="ai-file" id="ai-drop" class="st-drop">
        <span class="st-drop-ico"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i></span>
        <span class="font-bold text-slate-900" id="ai-file-name">Chọn hoặc kéo thả tệp vào đây</span>
        <span class="text-sm text-slate-500">PDF, Word (.docx), PowerPoint (.pptx) · tối đa 4 MB</span>
        <input id="ai-file" type="file" class="sr-only" accept=".pdf,.docx,.pptx">
      </label>
      <div id="ai-file-info" class="st-fileinfo" hidden></div>`;
    if (key === "link")
      return `<label for="ai-url" class="mb-1.5 block text-sm font-semibold text-slate-700">Đường dẫn bài báo</label>
        <input id="ai-url" type="url" class="field" placeholder="https://vnexpress.net/…" autocomplete="off">
        <p class="mt-2 text-sm text-slate-500">Hệ thống sẽ đọc nội dung chính của bài. Một số trang yêu cầu đăng nhập sẽ không đọc được.</p>`;
    if (key === "youtube")
      return `<label for="ai-url" class="mb-1.5 block text-sm font-semibold text-slate-700">Đường dẫn video YouTube</label>
        <input id="ai-url" type="url" class="field" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off">
        <p class="mt-2 text-sm text-slate-500">AI xem video công khai và soạn câu hỏi từ nội dung bài giảng. Video dài sẽ lâu hơn.</p>`;
    return `<label for="ai-text" class="mb-1.5 block text-sm font-semibold text-slate-700">Nội dung cần tạo quiz</label>
      <textarea id="ai-text" rows="8" class="field" aria-describedby="ai-text-count" placeholder="Dán nội dung bài học, đoạn trích sách giáo khoa… (từ ${TEXT_MIN} đến ${fmtNum(TEXT_MAX)} ký tự)"></textarea>
      <div class="st-counter" id="ai-text-count"><span class="st-counter-bar"><i></i></span><span class="st-counter-t"></span></div>`;
  };

  function renderGenerator() {
    const saved = QuizStore.list();
    let source = "file";
    let running = null; // { controller, cancel() } khi đang tạo

    view.innerHTML = `
    <section class="mx-auto max-w-4xl px-4 pb-16 pt-10">
      <nav aria-label="Breadcrumb" class="text-sm text-slate-500"><a href="#/" class="hover:text-indigo-600">Trang chủ</a> <span class="mx-1">/</span> <span class="font-semibold text-slate-700">Tạo quiz bằng AI</span></nav>
      <div class="mt-3 flex items-center gap-3">
        <h1 class="text-3xl font-extrabold tracking-tight text-slate-900">Tạo quiz bằng AI</h1>
        <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold uppercase text-emerald-700">Mới</span>
      </div>
      <p class="mt-1.5 text-slate-600">Đưa tài liệu vào, AI sẽ tóm tắt nội dung và soạn bộ câu hỏi trắc nghiệm kèm lời giải, phân loại theo chủ đề.</p>

      <form id="ai-form" class="card mt-6 p-5 sm:p-6" novalidate>
        <div role="tablist" aria-label="Nguồn tài liệu" class="flex flex-wrap gap-2" id="ai-tabs">
          ${SOURCES.map((s) => `<button type="button" role="tab" id="ai-tab-${s.key}" aria-controls="ai-panel" data-source="${s.key}" class="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition"><i class="fa-solid ${s.icon}" aria-hidden="true"></i>${s.label}</button>`).join("")}
        </div>
        <div id="ai-panel" role="tabpanel" tabindex="-1" class="mt-5"></div>

        <fieldset class="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
          <legend class="sr-only">Tùy chọn quiz</legend>
          <div><label for="ai-subject" class="mb-1.5 block text-sm font-semibold text-slate-700">Môn học</label>
            <select id="ai-subject" class="field">${SUBJECT_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></div>
          <div><label for="ai-grade" class="mb-1.5 block text-sm font-semibold text-slate-700">Khối lớp</label>
            <select id="ai-grade" class="field"><option>10</option><option>11</option><option selected>12</option></select></div>
          <div><label for="ai-count" class="mb-1.5 block text-sm font-semibold text-slate-700">Số câu hỏi</label>
            <select id="ai-count" class="field">${[5, 10, 15, 20].map((n) => `<option ${n === 10 ? "selected" : ""}>${n}</option>`).join("")}</select></div>
          <div><label for="ai-diff" class="mb-1.5 block text-sm font-semibold text-slate-700">Độ khó</label>
            <select id="ai-diff" class="field"><option value="mixed">Trộn đều</option><option value="easy">Dễ (nhận biết)</option><option value="medium">Trung bình (thông hiểu)</option><option value="hard">Khó (vận dụng)</option></select></div>
          <div class="sm:col-span-2">
            <span class="mb-1.5 block text-sm font-semibold text-slate-700">Dạng câu hỏi</span>
            <div class="flex flex-wrap gap-3">${TYPE_OPTIONS.map(
              ([v, l]) => `<label class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200"><input type="checkbox" name="types" value="${v}" ${v === "multiple_choice" ? "checked" : ""} class="h-4 w-4 accent-indigo-600">${l}</label>`
            ).join("")}</div>
          </div>
        </fieldset>

        <p id="ai-error" role="alert" class="mt-5 hidden rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"></p>
        <div id="ai-run" class="st-run" hidden>
          <ol class="st-steps" aria-label="Tiến trình tạo quiz">${STEPS.map((t, i) => `<li data-step="${i}"><span class="st-step-dot" aria-hidden="true"></span><span>${t}</span></li>`).join("")}</ol>
          <div class="st-skel-list" aria-hidden="true"><div class="st-skel st-skel-h"></div><div class="st-skel"></div><div class="st-skel st-skel-s"></div></div>
        </div>
        <div class="mt-6 flex flex-wrap items-center gap-3">
          <button type="submit" id="ai-submit" class="btn btn-primary btn-lg"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i><span>Tạo quiz</span></button>
          <button type="button" id="ai-cancel" class="btn btn-secondary btn-lg" hidden>Hủy</button>
          <p id="ai-progress" class="text-sm font-semibold text-slate-500" aria-live="polite"></p>
        </div>
      </form>

      <h2 class="mt-12 text-xl font-extrabold text-slate-900">Quiz đã tạo</h2>
      ${
        saved.length
          ? `<ul class="mt-4 grid gap-3">${saved
              .map(
                (q) => `<li class="min-w-0"><a href="#/ai-quiz/${q.id}" class="card card-hover flex items-center gap-4 p-4">
                  <span class="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-violet-100 text-violet-700"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></span>
                  <span class="min-w-0"><span class="block truncate font-bold text-slate-900">${esc(q.title)}</span>
                  <span class="block truncate text-sm text-slate-500">${q.questions.length} câu · ${esc(q.sourceLabel)} · ${fmtDate(q.createdAt)}</span></span>
                  <i class="fa-solid fa-arrow-right ml-auto text-slate-300" aria-hidden="true"></i></a></li>`,
              )
              .join("")}</ul>`
          : `<p class="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">Chưa có quiz nào. Hãy tải tài liệu đầu tiên của bạn lên.</p>`
      }
    </section>`;

    const panel = $("#ai-panel");
    const errorBox = $("#ai-error");
    const showError = (msg) => {
      errorBox.textContent = msg;
      errorBox.classList.toggle("hidden", !msg);
    };

    /* --- xem trước tệp + kiểm tra phía client --- */
    const showFile = (file) => {
      const info = $("#ai-file-info");
      const label = $("#ai-file-name");
      if (!info) return;
      if (!file) {
        info.hidden = true;
        info.innerHTML = "";
        label.textContent = "Chọn hoặc kéo thả tệp vào đây";
        return;
      }
      const [kind, icon, tone] = fileKind(file.name);
      label.textContent = "Chọn tệp khác";
      info.hidden = false;
      info.innerHTML = `<span class="st-file-ico ${tone}"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>
        <span class="min-w-0 flex-1"><span class="block truncate font-bold text-slate-900">${esc(file.name)}</span><span class="block text-xs text-slate-500">${kind} · ${fmtSize(file.size)}</span></span>
        <button type="button" class="st-iconbtn" data-ai="clear-file" aria-label="Bỏ tệp ${esc(file.name)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`;
    };
    const acceptFile = (file) => {
      const input = $("#ai-file");
      const bad = file ? fileError(file) : "";
      if (bad) {
        input.value = "";
        showFile(null);
        return showError(bad);
      }
      showError("");
      showFile(file || null);
    };
    const paintCounter = () => {
      const ta = $("#ai-text");
      if (!ta) return;
      const n = ta.value.trim().length;
      const box = $("#ai-text-count");
      const state = n === 0 ? "idle" : n < TEXT_MIN ? "low" : n > TEXT_MAX ? "high" : "ok";
      box.dataset.state = state;
      box.querySelector("i").style.width = `${Math.min(100, (n / TEXT_MAX) * 100)}%`;
      box.querySelector(".st-counter-t").textContent =
        state === "low" ? `${fmtNum(n)} ký tự · còn thiếu ${fmtNum(TEXT_MIN - n)} ký tự (tối thiểu ${TEXT_MIN})`
          : state === "high" ? `${fmtNum(n)} ký tự · vượt quá ${fmtNum(n - TEXT_MAX)} ký tự (tối đa ${fmtNum(TEXT_MAX)})`
            : `${fmtNum(n)} / ${fmtNum(TEXT_MAX)} ký tự`;
    };

    const paintSource = () => {
      $$("#ai-tabs [data-source]").forEach((b) => {
        const on = b.dataset.source === source;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        b.className = `inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${on ? "bg-indigo-600 text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-indigo-300"}`;
      });
      panel.setAttribute("aria-labelledby", `ai-tab-${source}`);
      panel.innerHTML = sourcePanel(source);
      showError("");
      const input = $("#ai-file");
      if (input) {
        const drop = $("#ai-drop");
        input.addEventListener("change", () => acceptFile(input.files[0]));
        ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
        ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove("is-over")));
        drop.addEventListener("drop", (e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (!f) return;
          try {
            input.files = e.dataTransfer.files;
          } catch {
            /* trình duyệt cũ không cho gán files: vẫn kiểm tra và báo lỗi */
          }
          acceptFile(f);
        });
      }
      $("#ai-text")?.addEventListener("input", paintCounter);
      paintCounter();
    };
    const tabs = $("#ai-tabs");
    tabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-source]");
      if (!btn || running) return;
      source = btn.dataset.source;
      paintSource();
    });
    tabs.addEventListener("keydown", (e) => {
      const keys = SOURCES.map((s) => s.key);
      const i = keys.indexOf(source);
      const next = e.key === "ArrowRight" ? (i + 1) % keys.length : e.key === "ArrowLeft" ? (i + keys.length - 1) % keys.length : e.key === "Home" ? 0 : e.key === "End" ? keys.length - 1 : -1;
      if (next < 0 || running) return;
      e.preventDefault();
      source = keys[next];
      paintSource();
      $(`#ai-tab-${source}`).focus();
    });
    panel.addEventListener("click", (e) => {
      if (e.target.closest('[data-ai="clear-file"]')) {
        $("#ai-file").value = "";
        showFile(null);
        showError("");
      }
    });
    paintSource();

    $("#ai-cancel").addEventListener("click", () => running && running.cancel());

    $("#ai-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (running) return;
      showError("");
      const body = new FormData();
      body.set("mode", source);

      if (source === "file") {
        const file = $("#ai-file").files[0];
        if (!file) return showError("Hãy chọn một tệp PDF, Word hoặc PowerPoint.");
        const bad = fileError(file);
        if (bad) return showError(bad);
        body.set("file", file);
      } else if (source === "text") {
        const text = $("#ai-text").value.trim();
        if (text.length < TEXT_MIN) return showError(`Nội dung quá ngắn. Hãy dán ít nhất ${TEXT_MIN} ký tự.`);
        if (text.length > TEXT_MAX) return showError(`Nội dung quá dài (${fmtNum(text.length)} ký tự). Tối đa ${fmtNum(TEXT_MAX)} ký tự.`);
        body.set("text", text);
      } else {
        const url = $("#ai-url").value.trim();
        if (!/^https?:\/\//i.test(url)) return showError("Hãy nhập đường dẫn bắt đầu bằng http:// hoặc https://");
        body.set("url", url);
      }

      const types = $$('input[name="types"]:checked').map((i) => i.value);
      if (!types.length) return showError("Hãy chọn ít nhất một dạng câu hỏi.");
      types.forEach((t) => body.append("types", t));
      body.set("subject", $("#ai-subject").value);
      body.set("grade", $("#ai-grade").value);
      body.set("count", $("#ai-count").value);
      body.set("difficulty", $("#ai-diff").value);

      const submit = $("#ai-submit");
      const cancel = $("#ai-cancel");
      const progress = $("#ai-progress");
      const runBox = $("#ai-run");
      const items = $$("#ai-run [data-step]");
      const labels = ["Đang đọc tài liệu…", "Đang tóm tắt nội dung…", "Đang soạn câu hỏi…", "Đang kiểm tra đáp án…"];
      let step = 0;
      const paintSteps = () => {
        items.forEach((li, i) => li.setAttribute("data-state", i < step ? "done" : i === step ? "active" : "todo"));
        progress.textContent = labels[step];
      };
      let cancelled = false;
      const controller = new AbortController();
      running = { controller, cancel: () => { cancelled = true; controller.abort(); } };
      submit.disabled = true;
      submit.querySelector("i").className = "fa-solid fa-spinner fa-spin";
      cancel.hidden = false;
      runBox.hidden = false;
      paintSteps();
      const timer = setInterval(() => { step = Math.min(step + 1, STEPS.length - 1); paintSteps(); }, 9000);
      const abort = setTimeout(() => controller.abort(), 115_000);

      try {
        const res = await fetch("/api/generate-quiz", { method: "POST", body, signal: controller.signal });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Không tạo được quiz. Vui lòng thử lại.");

        const id = `aq${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
        const quiz = {
          id,
          title: data.title,
          summary: data.summary,
          keyPoints: data.keyPoints,
          sourceLabel: data.sourceLabel,
          createdAt: Date.now(),
          questions: data.questions.map((q, i) => ({ ...q, id: `ai_${id}_${i + 1}`, aiQuiz: id })),
        };
        QuizStore.add(quiz);
        registerQuiz(quiz);
        toast(`Đã tạo ${quiz.questions.length} câu hỏi`, "success");
        location.hash = `#/ai-quiz/${id}`;
      } catch (err) {
        if (!$("#ai-form")) return; // đã rời trang
        showError(cancelled ? "Đã hủy tạo quiz." : err.name === "AbortError" ? "Quá thời gian chờ. Hãy thử tài liệu ngắn hơn." : err.message);
        submit.disabled = false;
        submit.querySelector("i").className = "fa-solid fa-wand-magic-sparkles";
        progress.textContent = "";
        cancel.hidden = true;
        runBox.hidden = true;
      } finally {
        running = null;
        clearInterval(timer);
        clearTimeout(abort);
      }
    });
  }

  const TYPE_LABEL = { multiple_choice: "Trắc nghiệm", true_false: "Đúng/Sai", short_answer: "Trả lời ngắn", drag_drop: "Kéo thả" };
  const hasLiveQuestions = (quiz) => quiz.questions.some((q) => q.type === "multiple_choice" && q.options && !q.passageId);

  function renderQuizDetail(id) {
    const quiz = QuizStore.get(id);
    if (!quiz) return renderNotFound("Không tìm thấy quiz này. Có thể nó đã bị xóa hoặc được tạo bằng tài khoản khác.");

    const topics = new Map();
    quiz.questions.forEach((q) => topics.set(q.topic, (topics.get(q.topic) || 0) + 1));
    const liveOk = hasLiveQuestions(quiz);
    let filter = "all";

    const qItem = (q, i) => `<li class="st-q card p-4" data-topic="${esc(q.topic)}">
        <div class="flex flex-wrap items-center gap-2"><span class="st-q-n">Câu ${i + 1}</span><span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">${esc(TYPE_LABEL[q.type] || q.type)}</span><span class="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-700">${esc(q.topic)}</span></div>
        <p class="mt-2 text-slate-800">${esc(clip(String(q.questionText || ""), 260))}</p>
        ${q.type === "multiple_choice" && q.options ? `<details class="mt-2 text-sm"><summary class="cursor-pointer font-semibold text-indigo-600">Xem đáp án và lời giải</summary>
          <p class="mt-2 font-bold text-emerald-700">Đáp án ${esc(q.correctAnswer)}: ${esc(clip(String(q.options[q.correctAnswer] ?? ""), 200))}</p>
          ${q.explanation ? `<p class="mt-1 leading-relaxed text-slate-600">${esc(clip(String(q.explanation), 400))}</p>` : ""}</details>` : ""}
      </li>`;

    view.innerHTML = `
    <section class="mx-auto max-w-4xl px-4 pb-16 pt-10">
      <nav aria-label="Breadcrumb" class="text-sm text-slate-500"><a href="#/ai-quiz" class="hover:text-indigo-600">Tạo quiz bằng AI</a> <span class="mx-1">/</span> <span class="font-semibold text-slate-700">${esc(clip(quiz.title, 50))}</span></nav>
      <h1 class="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">${esc(quiz.title)}</h1>
      <p class="mt-1.5 text-sm text-slate-500">${quiz.questions.length} câu · ${esc(quiz.sourceLabel)} · ${fmtDate(quiz.createdAt)}</p>
      <div class="mt-5 flex flex-wrap gap-3">
        <a href="#/ai-quiz/${id}/play" class="btn btn-primary btn-lg"><i class="fa-solid fa-play" aria-hidden="true"></i>Làm quiz</a>
        <button type="button" id="quiz-live" class="btn btn-secondary btn-lg" ${liveOk ? "" : "disabled"} ${liveOk ? "" : 'title="Quiz này không có câu trắc nghiệm 4 phương án"'}><i class="fa-solid fa-bolt" aria-hidden="true"></i>Đấu trực tiếp với quiz này</button>
        <button type="button" id="quiz-export" class="btn btn-secondary btn-lg"><i class="fa-solid fa-file-export" aria-hidden="true"></i>Xuất đề</button>
        <button type="button" id="quiz-delete" class="btn btn-secondary btn-lg"><i class="fa-regular fa-trash-can" aria-hidden="true"></i>Xóa quiz</button>
      </div>

      <article class="card mt-8 p-6">
        <h2 class="flex items-center gap-2 font-extrabold text-slate-900"><i class="fa-solid fa-align-left text-indigo-600" aria-hidden="true"></i>Tóm tắt nội dung</h2>
        <p class="mt-3 leading-relaxed text-slate-700">${esc(quiz.summary)}</p>
      </article>

      <h2 class="mt-8 flex items-center gap-2 text-lg font-extrabold text-slate-900"><i class="fa-solid fa-lightbulb text-amber-500" aria-hidden="true"></i>Ý chính cần nhớ</h2>
      <ul class="st-points mt-3">${quiz.keyPoints.map((k, i) => `<li class="st-point"><span class="st-point-n" aria-hidden="true">${i + 1}</span><p>${esc(k)}</p>
        <button type="button" class="st-iconbtn" data-copy="${i}" aria-label="Sao chép ý chính ${i + 1}"><i class="fa-regular fa-copy" aria-hidden="true"></i></button></li>`).join("")}</ul>

      <div class="mt-10 flex flex-wrap items-end justify-between gap-3">
        <h2 class="text-lg font-extrabold text-slate-900">Câu hỏi trong quiz <span id="quiz-shown" class="text-sm font-semibold text-slate-500"></span></h2>
        <div class="st-chips" role="group" aria-label="Lọc câu hỏi theo chủ đề">
          <button type="button" class="st-chip" data-filter="all" aria-pressed="true">Tất cả · ${quiz.questions.length}</button>
          ${[...topics].map(([t, n]) => `<button type="button" class="st-chip" data-filter="${esc(t)}" aria-pressed="false">${esc(clip(t, 28))} · ${n}</button>`).join("")}
        </div>
      </div>
      <ol id="quiz-qlist" class="mt-4 grid gap-3">${quiz.questions.map(qItem).join("")}</ol>

      <aside class="card mt-8 p-6">
        <h2 class="flex items-center gap-2 font-extrabold text-slate-900"><i class="fa-solid fa-layer-group text-indigo-600" aria-hidden="true"></i>Luyện theo chủ đề</h2>
        <ul class="mt-3 grid gap-2 sm:grid-cols-2">${[...topics]
          .map(([t, n]) => `<li><a href="#/ai-quiz/${id}?topic=${encodeURIComponent(t)}" class="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:ring-indigo-300">
            <span class="min-w-0 truncate">${esc(t)}</span><span class="flex-none text-xs text-slate-500">${n} câu</span></a></li>`)
          .join("")}</ul>
      </aside>
    </section>`;

    const paintFilter = () => {
      let shown = 0;
      $$("#quiz-qlist .st-q").forEach((li) => {
        const on = filter === "all" || li.dataset.topic === filter;
        li.hidden = !on;
        if (on) shown++;
      });
      $$(".st-chips [data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
      $("#quiz-shown").textContent = `(${shown}/${quiz.questions.length})`;
    };
    paintFilter();
    $(".st-chips").addEventListener("click", (e) => {
      const b = e.target.closest("[data-filter]");
      if (!b) return;
      filter = b.dataset.filter;
      paintFilter();
    });
    $(".st-points").addEventListener("click", (e) => {
      const b = e.target.closest("[data-copy]");
      if (!b) return;
      const text = quiz.keyPoints[Number(b.dataset.copy)];
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast("Đã sao chép ý chính", "success"), () => toast("Không sao chép được", "error"));
    });
    $("#quiz-live").addEventListener("click", () => {
      // live.js nạp lười (P8): nạp xong mới chọn sẵn quiz rồi chuyển trang.
      App.loadModules(["live.js"]).then(() => window.LabLive?.prefillAi(id)).catch(() => {}).then(() => { location.hash = "#/live/host"; });
    });
    $("#quiz-export").addEventListener("click", () => window.LabExport.open({ title: quiz.title, questions: quiz.questions }));
    $("#quiz-delete").addEventListener("click", () => {
      if (!confirm("Xóa quiz này? Lịch sử làm bài liên quan sẽ không còn hiển thị câu hỏi.")) return;
      QuizStore.remove(id);
      quiz.questions.forEach((q) => bankById.delete(q.id));
      toast("Đã xóa quiz", "success");
      location.hash = "#/ai-quiz";
    });
  }

  function playQuiz(id, topic) {
    const quiz = QuizStore.get(id);
    if (!quiz) return renderNotFound("Không tìm thấy quiz này.");
    const list = topic ? quiz.questions.filter((q) => q.topic === topic) : quiz.questions;
    if (!list.length) return renderNotFound("Chủ đề này không có câu hỏi nào.");
    startPracticeSession({
      list,
      meta: { subject: quiz.questions[0].subject, grade: quiz.questions[0].grade, topic: topic || quiz.title, types: [], levels: [], aiQuiz: id },
      crumbs: `<a href="#/ai-quiz" class="hover:text-indigo-600">Tạo quiz bằng AI</a><span class="mx-1">/</span>
        <a href="#/ai-quiz/${id}" class="hover:text-indigo-600">${esc(clip(quiz.title, 40))}</a>`,
      heading: topic ? `${quiz.title} · ${topic}` : quiz.title,
    });
  }

  /* ===============================================================
   * Knowledge statistics
   * ============================================================= */
  const mulberry = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

  function makeAnswer(q, correct) {
    if (q.type === "multiple_choice") {
      const keys = Object.keys(q.options);
      return correct ? q.correctAnswer : keys.find((k) => k !== q.correctAnswer);
    }
    if (q.type === "true_false") return Object.fromEntries(q.statements.map((s, i) => [i, correct ? s.isTrue : !s.isTrue]));
    if (q.type === "drag_drop") return Object.fromEntries(q.slots.map((_, i) => [i, correct ? `c${i}` : `c${(i + 1) % q.slots.length}`]));
    return correct ? q.correctAnswer : "0";
  }

  function demoStudents() {
    const names = ["Nguyễn Minh Anh", "Trần Quốc Bảo", "Lê Thu Cúc", "Phạm Gia Huy", "Võ Ngọc Lan", "Đặng Hoàng Nam", "Bùi Khánh Linh", "Hồ Đức Thành", "Ngô Phương Thảo", "Đỗ Tuấn Kiệt", "Dương Mai Chi", "Lý Anh Khoa", "Phan Bảo Ngọc", "Vũ Thế Vinh"];
    const pool = [...bankById.values()].filter((q) => !q.aiQuiz && q.subject !== "General");
    return names.map((name, si) => {
      const rnd = mulberry(si + 11);
      const ability = 0.55 + rnd() * 0.4;
      const attempts = Array.from({ length: 3 }, (_, ai) => {
        const picked = [...pool].sort(() => rnd() - 0.5).slice(0, 14);
        const answers = {};
        picked.forEach((q) => {
          const topicSkill = 0.3 + (mulberry(hash(`${q.subject}${q.topic}`))() * 0.65);
          answers[q.id] = makeAnswer(q, rnd() < topicSkill * 0.6 + ability * 0.4 - 0.05);
        });
        return { id: `demo_${si}_${ai}`, createdAt: Date.now() - (ai + 1) * 86_400_000, questionIds: picked.map((q) => q.id), answers };
      });
      return { id: `demo_${si}`, name, demo: true, attempts };
    });
  }

  function computeStats(students, subject) {
    const topics = new Map();
    let responses = 0;
    let fractionSum = 0;
    let attemptCount = 0;

    students.forEach((st) => {
      st.attempts.forEach((att) => {
        attemptCount++;
        att.questionIds.forEach((qid) => {
          const q = bankById.get(qid);
          if (!q || (subject !== "all" && q.subject !== subject)) return;
          const f = gradeQuestion(q, att.answers[qid]).fraction;
          responses++;
          fractionSum += f;

          const key = `${q.aiQuiz || ""}|${q.subject}|${q.grade}|${q.topic}`;
          const t = topics.get(key) || { key, subject: q.subject, grade: q.grade, topic: q.topic, aiQuiz: q.aiQuiz, sum: 0, n: 0, students: new Map(), questions: new Map() };
          t.sum += f;
          t.n++;
          const s = t.students.get(st.name) || { sum: 0, n: 0 };
          s.sum += f;
          s.n++;
          t.students.set(st.name, s);
          const qs = t.questions.get(qid) || { q, sum: 0, n: 0 };
          qs.sum += f;
          qs.n++;
          t.questions.set(qid, qs);
          topics.set(key, t);
        });
      });
    });

    const rows = [...topics.values()]
      .map((t) => ({
        ...t,
        wrongRate: 1 - t.sum / t.n,
        weak: [...t.students].filter(([, s]) => s.sum / s.n < 0.5).map(([name]) => name),
        hardest: [...t.questions.values()].filter((x) => x.sum / x.n < 0.7).sort((a, b) => a.sum / a.n - b.sum / b.n).slice(0, 3),
      }))
      .sort((a, b) => b.wrongRate - a.wrongRate || b.n - a.n);

    return { rows, responses, attemptCount, accuracy: responses ? fractionSum / responses : 0 };
  }

  const tone = (wrong) =>
    wrong >= 0.5
      ? { bar: "bg-rose-500", text: "text-rose-600", chip: "bg-rose-100 text-rose-700", label: "Cần giảng lại" }
      : wrong >= 0.3
        ? { bar: "bg-amber-500", text: "text-amber-600", chip: "bg-amber-100 text-amber-800", label: "Nên ôn thêm" }
        : { bar: "bg-emerald-500", text: "text-emerald-700", chip: "bg-emerald-100 text-emerald-700", label: "Nắm tốt" };

  const statsState = { mode: "mine", subject: "all" };

  function exportMine() {
    const attempts = Store.list();
    const ids = new Set(attempts.flatMap((a) => a.questionIds));
    const questions = [...ids].map((id) => bankById.get(id)).filter(Boolean);
    const user = typeof Auth !== "undefined" ? Auth.user : null;
    const payload = { kind: "labluyen-results", version: 1, exportedAt: Date.now(), student: { id: user?.uid || "guest", name: user?.name || "Học sinh ẩn danh" }, attempts, questions };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `ket-qua-${(payload.student.name || "hoc-sinh").replace(/\s+/g, "-")}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importFiles(files) {
    const data = ClassStore.load();
    let ok = 0;
    for (const file of files) {
      try {
        const p = JSON.parse(await file.text());
        if (p.kind !== "labluyen-results" || !Array.isArray(p.attempts)) throw new Error("bad");
        const sid = String(p.student?.id || p.student?.name || file.name);
        const student = { id: sid, name: String(p.student?.name || "Học sinh").slice(0, 60), attempts: p.attempts.slice(0, 200).map((a) => ({ id: a.id, createdAt: a.createdAt, questionIds: a.questionIds, answers: a.answers })) };
        data.students = [...data.students.filter((s) => s.id !== sid), student];
        (p.questions || []).forEach((q) => q?.id && (data.questions[q.id] = q));
        ok++;
      } catch {
        toast(`Không đọc được tệp ${file.name}`, "error");
      }
    }
    if (ok && !ClassStore.save(data)) toast("Bộ nhớ trên thiết bị đầy, một phần dữ liệu có thể chưa được lưu.", "error");
    registerClass();
    if (ok) toast(`Đã nhập kết quả của ${ok} học sinh`, "success");
    renderStats();
  }

  const topicHref = (r) => (r.aiQuiz ? `#/ai-quiz/${r.aiQuiz}?topic=${encodeURIComponent(r.topic)}` : r.grade ? `#/practice/${r.subject}/${r.grade}/${encodeURIComponent(r.topic)}` : `#/bank/${r.subject}`);
  const SUBJECT_KEYS = Object.keys(SUBJECTS);
  const DAY = 86_400_000;

  /** Radar 5 môn (độ chính xác). Môn chưa có dữ liệu vẽ ở tâm và ghi "chưa có". */
  function radarSvg(rows) {
    const acc = SUBJECT_KEYS.map((k) => {
      let sum = 0;
      let n = 0;
      rows.forEach((r) => { if (r.subject === k) { sum += r.sum; n += r.n; } });
      return { label: subjOf(k).label, v: n ? sum / n : null };
    });
    const cx = 160, cy = 150, R = 92;
    const at = (i, f) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / acc.length; return [cx + R * f * Math.cos(a), cy + R * f * Math.sin(a)]; };
    const ring = (f) => `<polygon class="st-grid" points="${acc.map((_, i) => at(i, f).map((x) => x.toFixed(1)).join(",")).join(" ")}"/>`;
    const poly = acc.map((a, i) => at(i, a.v ?? 0).map((x) => x.toFixed(1)).join(",")).join(" ");
    const labels = acc.map((a, i) => {
      const [x, y] = at(i, 1.3);
      const anchor = x < cx - 8 ? "end" : x > cx + 8 ? "start" : "middle";
      return `<text class="st-axis" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${esc(a.label)}</text><text class="st-axis-v" x="${x.toFixed(1)}" y="${(y + 14).toFixed(1)}" text-anchor="${anchor}">${a.v == null ? "chưa có" : pct(a.v)}</text>`;
    }).join("");
    const label = `Độ chính xác theo môn: ${acc.map((a) => `${a.label} ${a.v == null ? "chưa có dữ liệu" : pct(a.v)}`).join(", ")}`;
    return `<svg class="st-radar" viewBox="0 0 320 300" role="img" aria-label="${esc(label)}">${[0.25, 0.5, 0.75, 1].map(ring).join("")}
      ${acc.map((_, i) => `<line class="st-grid" x1="${cx}" y1="${cy}" x2="${at(i, 1)[0].toFixed(1)}" y2="${at(i, 1)[1].toFixed(1)}"/>`).join("")}
      <polygon class="st-area" points="${poly}"/>${acc.map((a, i) => (a.v == null ? "" : `<circle class="st-dot" r="4" cx="${at(i, a.v)[0].toFixed(1)}" cy="${at(i, a.v)[1].toFixed(1)}"><title>${esc(a.label)}: ${pct(a.v)}</title></circle>`)).join("")}${labels}</svg>`;
  }

  /** Đường xu hướng độ chính xác 14 ngày gần nhất. */
  function trendSvg(students, subject) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() - (13 - i)); return { t: d.getTime(), sum: 0, n: 0 }; });
    const slot = new Map(days.map((d) => [d.t, d]));
    students.forEach((st) => st.attempts.forEach((att) => {
      const d = new Date(att.createdAt);
      d.setHours(0, 0, 0, 0);
      const s = slot.get(d.getTime());
      if (!s) return;
      att.questionIds.forEach((qid) => {
        const q = bankById.get(qid);
        if (!q || (subject !== "all" && q.subject !== subject)) return;
        s.sum += gradeQuestion(q, att.answers[qid]).fraction;
        s.n++;
      });
    }));
    const W = 560, H = 200, L = 38, B = 28, T = 12, Rr = 12;
    const x = (i) => L + (i * (W - L - Rr)) / 13;
    const y = (v) => T + (1 - v) * (H - T - B);
    const have = days.map((d, i) => (d.n ? { i, v: d.sum / d.n, d } : null)).filter(Boolean);
    const line = have.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
    const grid = [0, 0.5, 1].map((v) => `<line class="st-grid" x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}"/><text class="st-axis-s" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join("");
    const ticks = days.map((d, i) => (i % 2 === 0 || i === 13 ? `<text class="st-axis-s" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${new Date(d.t).getDate()}/${new Date(d.t).getMonth() + 1}</text>` : "")).join("");
    const label = have.length ? `Xu hướng độ chính xác 14 ngày: ${have.map((p) => `${new Date(p.d.t).getDate()}/${new Date(p.d.t).getMonth() + 1} ${pct(p.v)}`).join(", ")}` : "Chưa có dữ liệu trong 14 ngày gần nhất";
    return {
      count: have.length,
      html: `<svg class="st-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${grid}${ticks}
        ${have.length > 1 ? `<polyline class="st-line" points="${line}"/>` : ""}${have.map((p) => `<circle class="st-dot" r="4.5" cx="${x(p.i).toFixed(1)}" cy="${y(p.v).toFixed(1)}"><title>${new Date(p.d.t).toLocaleDateString("vi-VN")}: ${pct(p.v)} (${p.d.n} câu)</title></circle>`).join("")}</svg>`,
    };
  }

  const hmBucket = (v) => (v == null ? "none" : v < 0.5 ? "bad" : v < 0.7 ? "mid" : "ok");
  function heatmapHtml(stats, students) {
    const cols = stats.rows.filter((r) => r.students.size >= 2).slice(0, 10);
    const rows = students
      .map((st) => {
        const cells = cols.map((c) => { const s = c.students.get(st.name); return s && s.n ? s.sum / s.n : null; });
        const vals = cells.filter((v) => v != null);
        return { name: st.name, cells, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
      })
      .filter((r) => r.avg != null)
      .sort((a, b) => a.avg - b.avg);
    if (!cols.length || !rows.length) return `<p class="st-muted">Cần ít nhất 2 học sinh cùng làm một chuyên đề để vẽ bảng nhiệt.</p>`;
    return `<div class="st-hm-wrap"><table class="st-hm"><caption class="sr-only">Độ chính xác của từng học sinh theo chuyên đề, học sinh yếu nhất ở trên cùng</caption>
      <thead><tr><th scope="col" class="st-hm-name">Học sinh</th>${cols.map((c) => `<th scope="col" class="st-hm-col" title="${esc(c.topic)}"><span>${esc(clip(c.topic, 22))}</span></th>`).join("")}<th scope="col" class="st-hm-col"><span>TB</span></th></tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row" class="st-hm-name">${esc(r.name)}</th>${r.cells.map((v, i) => `<td class="st-hm-c st-hm-${hmBucket(v)}" title="${esc(cols[i].topic)}: ${v == null ? "chưa làm" : pct(v)}">${v == null ? "–" : Math.round(v * 100)}</td>`).join("")}<td class="st-hm-c st-hm-${hmBucket(r.avg)} st-hm-avg">${Math.round(r.avg * 100)}</td></tr>`).join("")}</tbody></table></div>
      <ul class="st-hm-key" aria-label="Chú giải bảng nhiệt"><li><i class="st-hm-bad"></i>Dưới 50% · cần hỗ trợ</li><li><i class="st-hm-mid"></i>50–69%</li><li><i class="st-hm-ok"></i>Từ 70% · nắm tốt</li><li><i class="st-hm-none"></i>Chưa làm</li><li class="st-muted">Giá trị là % câu đúng. Hiển thị tối đa 10 chuyên đề có nhiều học sinh làm nhất.</li></ul>`;
  }

  const statsSkeleton = () => `<section class="mx-auto max-w-6xl px-4 pb-16 pt-10" aria-busy="true"><h1 class="text-3xl font-extrabold tracking-tight text-slate-900">Thống kê kiến thức</h1>
    <p class="sr-only" role="status">Đang tính toán thống kê…</p>
    <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">${'<div class="st-skel st-skel-card"></div>'.repeat(4)}</div>
    <div class="mt-6 grid gap-4 lg:grid-cols-2"><div class="st-skel st-skel-chart"></div><div class="st-skel st-skel-chart"></div></div>
    <div class="mt-6 grid gap-3">${'<div class="st-skel st-skel-row"></div>'.repeat(4)}</div></section>`;


  function renderStats() {
    view.innerHTML = statsSkeleton();
    // Cho trình duyệt vẽ khung chờ trước rồi mới tính (tính toán đồng bộ, có thể nặng với lớp đông).
    requestAnimationFrame(() => setTimeout(() => { if (/^#\/stats/.test(location.hash)) paintStats(); }, 0));
  }

  function paintStats() {
    const cls = ClassStore.load();
    const students = statsState.mode === "mine" ? [{ id: "me", name: "Bạn", attempts: Store.list() }] : cls.students;

    const present = new Set();
    students.forEach((s) => s.attempts.forEach((a) => a.questionIds.forEach((id) => bankById.get(id) && present.add(bankById.get(id).subject))));
    if (statsState.subject !== "all" && !present.has(statsState.subject)) statsState.subject = "all";
    const stats = computeStats(students, statsState.subject);
    const allStats = statsState.subject === "all" ? stats : computeStats(students, "all");
    const needReview = stats.rows.filter((r) => r.wrongRate >= 0.4 && r.n >= 3);
    const isClass = statsState.mode === "class";
    const hasDemo = cls.students.some((s) => s.demo);
    const trend = trendSvg(students, statsState.subject);

    const seg = (key, label, icon) =>
      `<button type="button" data-mode="${key}" aria-pressed="${statsState.mode === key}" class="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${statsState.mode === key ? "bg-indigo-600 text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-indigo-300"}"><i class="fa-solid ${icon}" aria-hidden="true"></i>${label}</button>`;

    const kpi = (label, value, icon, color) =>
      `<div class="card flex items-center gap-4 p-4"><span class="flex h-11 w-11 flex-none items-center justify-center rounded-xl ${color}"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>
        <div><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">${label}</p><p class="text-2xl font-extrabold text-slate-900">${value}</p></div></div>`;

    const empty = isClass
      ? `<div class="st-empty"><h2 class="mt-4 text-lg font-extrabold text-slate-900">Chưa có dữ liệu lớp học</h2>
          <p class="mx-auto mt-1.5 max-w-lg text-slate-600">Yêu cầu học sinh bấm “Xuất kết quả” ở trang Thống kê của các em, rồi nhập các tệp .json vào đây. Hoặc xem thử với dữ liệu mẫu.</p>
          ${hasDemo ? "" : `<button type="button" id="stats-demo-cta" class="btn btn-primary mt-5">Xem với dữ liệu mẫu</button>`}</div>`
      : `<div class="st-empty"><h2 class="mt-4 text-lg font-extrabold text-slate-900">Chưa có dữ liệu làm bài</h2>
          <p class="mx-auto mt-1.5 max-w-lg text-slate-600">Hãy làm một vài bài luyện tập hoặc đề thi, thống kê chủ đề sẽ xuất hiện ở đây.</p>
          <a href="#/bank" class="btn btn-primary mt-5">Bắt đầu luyện tập</a></div>`;

    const rowHtml = (r) => {
      const t = tone(r.wrongRate);
      const s = subjOf(r.subject);
      return `<li><details class="group card overflow-hidden">
        <summary class="flex cursor-pointer list-none flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4">
          <div class="min-w-0 sm:w-64 sm:flex-none">
            <p class="truncate font-bold text-slate-900">${esc(r.topic)}</p>
            <p class="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><span class="rounded-md px-1.5 py-0.5 font-bold ${s.badge}">${r.aiQuiz ? "Quiz AI" : s.label}</span>${r.grade ? `Lớp ${r.grade}` : ""}</p>
          </div>
          <div class="flex min-w-0 flex-1 items-center gap-3">
            <div class="h-3 flex-1 overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Tỉ lệ sai ${pct(r.wrongRate)}"><div class="h-full rounded-full ${t.bar}" style="width:${Math.max(3, Math.round(r.wrongRate * 100))}%"></div></div>
            <span class="w-12 flex-none text-right text-sm font-extrabold ${t.text}">${pct(r.wrongRate)}</span>
          </div>
          <div class="flex flex-none items-center gap-3"><span class="rounded-md px-2 py-0.5 text-xs font-bold ${t.chip}">${t.label}</span>
            <span class="w-16 text-right text-xs text-slate-500">${r.n} lượt</span>
            <i class="fa-solid fa-chevron-down text-xs text-slate-400 transition group-open:rotate-180" aria-hidden="true"></i></div>
        </summary>
        <div class="grid gap-5 border-t border-slate-200 bg-slate-50 p-4 lg:grid-cols-2">
          <div><h3 class="text-sm font-bold text-slate-900">Câu sai nhiều nhất</h3>
            ${
              r.hardest.length
                ? `<ul class="mt-2 grid gap-2">${r.hardest
                    .map((h) => `<li class="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200"><p class="text-slate-800">${esc(clip(h.q.questionText, 150))}</p><p class="mt-1 text-xs font-bold text-rose-600">${pct(1 - h.sum / h.n)} sai · ${h.n} lượt</p></li>`)
                    .join("")}</ul>`
                : `<p class="mt-2 text-sm text-slate-500">Chưa có câu nào sai đáng kể.</p>`
            }</div>
          <div><h3 class="text-sm font-bold text-slate-900">${isClass ? "Học sinh cần hỗ trợ" : "Gợi ý"}</h3>
            ${
              isClass
                ? r.weak.length
                  ? `<p class="mt-2 text-sm text-slate-700">${r.weak.length}/${r.students.size} học sinh đạt dưới 50% ở chủ đề này:</p><ul class="mt-2 flex flex-wrap gap-1.5">${r.weak.map((n) => `<li class="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">${esc(n)}</li>`).join("")}</ul>`
                  : `<p class="mt-2 text-sm text-slate-500">Không có học sinh nào dưới 50% ở chủ đề này.</p>`
                : `<p class="mt-2 text-sm text-slate-700">Ôn lại lý thuyết chủ đề này rồi luyện tập thêm để cải thiện tỉ lệ đúng.</p>`
            }
            <a href="${topicHref(r)}" class="btn btn-secondary btn-sm mt-3">Luyện tập chủ đề này</a></div>
        </div>
      </details></li>`;
    };

    // Thẻ "Ôn các chuyên đề này trước": có nút bắt đầu luyện ngay
    const firstList = needReview.length ? needReview : isClass ? [] : stats.rows.filter((r) => r.wrongRate > 0).slice(0, 3);
    const reviewFirst = firstList.length
      ? `<div class="st-first${needReview.length ? "" : " is-soft"}">
          <h2 class="flex items-center gap-2 font-extrabold"><i class="fa-solid fa-chalkboard-user" aria-hidden="true"></i>${isClass ? `Nên giảng lại ${Math.min(3, firstList.length)} chủ đề này trước` : "Ôn các chuyên đề này trước"}</h2>
          ${needReview.length || isClass ? "" : `<p class="mt-1 text-sm">Chưa có chuyên đề nào sai nhiều, đây là những chuyên đề bạn còn yếu nhất.</p>`}
          <ol class="mt-3 grid gap-3 sm:grid-cols-3">${firstList.slice(0, 3).map((r, i) => `<li class="st-first-item"><p class="text-xs font-bold text-rose-600">#${i + 1} · ${pct(r.wrongRate)} sai</p><p class="mt-1 font-bold text-slate-900">${esc(r.topic)}</p><p class="mt-0.5 text-xs text-slate-500">${r.aiQuiz ? "Quiz AI" : subjOf(r.subject).label} · ${r.n} lượt trả lời</p>
            ${isClass ? "" : `<a href="${topicHref(r)}" class="btn btn-primary btn-sm mt-3">Bắt đầu luyện ngay</a>`}</li>`).join("")}</ol></div>`
      : "";

    // --- chế độ lớp ---
    let classBlocks = "";
    if (isClass && stats.responses) {
      const per = new Map();
      stats.rows.forEach((r) => r.students.forEach((s, name) => {
        const p = per.get(name) || { name, sum: 0, n: 0, weak: [] };
        p.sum += s.sum; p.n += s.n;
        if (s.n && s.sum / s.n < 0.5) p.weak.push(r.topic);
        per.set(name, p);
      }));
      const need = [...per.values()].map((p) => ({ ...p, avg: p.n ? p.sum / p.n : 0 })).filter((p) => p.avg < 0.55 || p.weak.length >= 2).sort((a, b) => a.avg - b.avg).slice(0, 8);
      const hard = stats.rows.flatMap((r) => [...r.questions.values()].map((x) => ({ ...x, topic: r.topic, wrong: 1 - x.sum / x.n }))).filter((x) => x.n >= 3).sort((a, b) => b.wrong - a.wrong || b.n - a.n).slice(0, 8);
      classBlocks = `
        <h2 class="mt-10 text-xl font-extrabold text-slate-900">Bảng nhiệt học sinh × chuyên đề</h2>
        <p class="mt-1 text-sm text-slate-500">Học sinh cần hỗ trợ nhất nằm trên cùng.</p>
        <div class="card mt-4 p-4">${heatmapHtml(stats, students)}</div>
        <div class="mt-8 grid gap-6 lg:grid-cols-2">
          <div><h2 class="text-xl font-extrabold text-slate-900">Câu hỏi khó nhất</h2>
            ${hard.length ? `<ol class="mt-3 grid gap-2">${hard.map((h, i) => `<li class="st-hard"><span class="st-hard-pct">${Math.round(h.wrong * 100)}%<small>sai</small></span><span class="min-w-0"><span class="block text-sm font-semibold text-slate-800">${esc(clip(h.q.questionText, 130))}</span><span class="mt-0.5 block text-xs text-slate-500">#${i + 1} · ${esc(h.topic)} · ${h.n} lượt</span></span></li>`).join("")}</ol>` : `<p class="st-muted mt-3">Chưa có câu nào có từ 3 lượt trả lời trở lên.</p>`}</div>
          <div><h2 class="text-xl font-extrabold text-slate-900">Học sinh cần hỗ trợ</h2>
            ${need.length ? `<ul class="mt-3 grid gap-2 sm:grid-cols-2">${need.map((p) => `<li class="st-need"><p class="flex items-baseline justify-between gap-2"><strong class="truncate">${esc(p.name)}</strong><span class="st-need-pct">${pct(p.avg)}</span></p><p class="mt-1 text-xs text-slate-500">${p.weak.length ? `Dưới 50%: ${esc(p.weak.slice(0, 3).map((t) => clip(t, 20)).join(", "))}${p.weak.length > 3 ? ` +${p.weak.length - 3}` : ""}` : "Điểm trung bình thấp"}</p></li>`).join("")}</ul>` : `<p class="st-muted mt-3">Không có học sinh nào cần hỗ trợ đặc biệt.</p>`}</div>
        </div>`;
    }

    view.innerHTML = `
    <section class="st-root mx-auto max-w-6xl px-4 pb-16 pt-10">
      <div class="st-print-head"><h2>Báo cáo ${isClass ? "lớp học" : "cá nhân"} · Thống kê kiến thức LabLuyen</h2><p>Ngày xuất: ${new Date().toLocaleDateString("vi-VN")} · ${students.length} học sinh · Môn: ${statsState.subject === "all" ? "tất cả" : esc(subjOf(statsState.subject).label)}</p></div>
      <nav aria-label="Breadcrumb" class="st-noprint text-sm text-slate-500"><a href="#/" class="hover:text-indigo-600">Trang chủ</a> <span class="mx-1">/</span> <span class="font-semibold text-slate-700">Thống kê kiến thức</span></nav>
      <div class="mt-3 flex flex-wrap items-center gap-3">
        <h1 class="text-3xl font-extrabold tracking-tight text-slate-900">Thống kê kiến thức</h1>
        <span class="st-noprint rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold uppercase text-emerald-700">Mới</span>
      </div>
      <p class="st-noprint mt-1.5 max-w-2xl text-slate-600">Xem chủ đề nào bị sai nhiều nhất để biết chính xác mảng kiến thức cần giảng lại hoặc ôn thêm.</p>

      <div class="st-noprint mt-6 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">${seg("mine", "Của tôi", "fa-user")}${seg("class", "Cả lớp (giáo viên)", "fa-users")}</div>
        <div class="flex flex-wrap items-center gap-2">
          <label for="stats-subject" class="sr-only">Lọc theo môn</label>
          <select id="stats-subject" class="field !w-auto"><option value="all">Tất cả môn</option>${[...present].map((k) => `<option value="${k}" ${statsState.subject === k ? "selected" : ""}>${subjOf(k).label}</option>`).join("")}</select>
          ${
            isClass
              ? `<label class="btn btn-secondary cursor-pointer"><i class="fa-solid fa-file-import" aria-hidden="true"></i>Nhập kết quả (.json)<input id="stats-import" type="file" accept=".json,application/json" multiple class="sr-only"></label>
                 ${hasDemo ? "" : `<button type="button" id="stats-demo" class="btn btn-ghost"><i class="fa-solid fa-flask" aria-hidden="true"></i>Dữ liệu mẫu</button>`}
                 ${cls.students.length ? `<button type="button" id="stats-print" class="btn btn-secondary"><i class="fa-solid fa-print" aria-hidden="true"></i>Xuất báo cáo in</button><button type="button" id="stats-clear" class="btn btn-ghost text-rose-600"><i class="fa-regular fa-trash-can" aria-hidden="true"></i>Xóa dữ liệu lớp</button>` : ""}`
              : `<button type="button" id="stats-export" class="btn btn-secondary" ${Store.list().length ? "" : "disabled"}><i class="fa-solid fa-file-export" aria-hidden="true"></i>Xuất kết quả gửi giáo viên</button>`
          }
        </div>
      </div>
      ${isClass && hasDemo ? `<p class="st-noprint mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800">Dữ liệu minh họa: đang hiển thị dữ liệu mẫu của 14 học sinh giả lập. Xóa dữ liệu lớp để nhập kết quả thật.</p>` : ""}

      ${
        !stats.responses
          ? empty
          : `<div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              ${kpi(isClass ? "Học sinh" : "Số lượt làm", isClass ? students.length : stats.attemptCount, isClass ? "fa-users" : "fa-pen-to-square", "bg-indigo-100 text-indigo-700")}
              ${kpi("Lượt trả lời", stats.responses, "fa-list-check", "bg-sky-100 text-sky-700")}
              ${kpi("Độ chính xác TB", pct(stats.accuracy), "fa-bullseye", "bg-emerald-100 text-emerald-700")}
              ${kpi("Chủ đề cần ôn", needReview.length, "fa-triangle-exclamation", "bg-rose-100 text-rose-700")}
            </div>

            <div class="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <div class="card p-5"><h2 class="font-extrabold text-slate-900">Độ chính xác theo môn</h2><p class="mt-0.5 text-xs text-slate-500">Radar 5 môn, tính trên mọi câu đã làm.</p>${radarSvg(allStats.rows)}</div>
              <div class="card p-5"><h2 class="font-extrabold text-slate-900">Xu hướng 14 ngày</h2><p class="mt-0.5 text-xs text-slate-500">Độ chính xác trung bình mỗi ngày có làm bài.</p>${trend.html}${trend.count < 2 ? `<p class="st-muted mt-1">Cần làm bài ở ít nhất 2 ngày khác nhau để thấy đường xu hướng.</p>` : ""}</div>
            </div>

            ${reviewFirst}
            ${classBlocks}

            <h2 class="mt-10 text-xl font-extrabold text-slate-900">Tỉ lệ sai theo chủ đề</h2>
            <p class="st-noprint mt-1 text-sm text-slate-500">Sắp xếp từ chủ đề yếu nhất. Bấm vào từng dòng để xem câu khó và gợi ý.</p>
            <ul class="mt-4 grid gap-3">${stats.rows.map(rowHtml).join("")}</ul>`
      }
    </section>`;

    $$("[data-mode]").forEach((b) => b.addEventListener("click", () => { statsState.mode = b.dataset.mode; renderStats(); }));
    $("#stats-subject").addEventListener("change", (e) => { statsState.subject = e.target.value; renderStats(); });
    $("#stats-export")?.addEventListener("click", exportMine);
    $("#stats-import")?.addEventListener("change", (e) => importFiles([...e.target.files]));
    const addDemo = () => {
      const data = ClassStore.load();
      data.students = [...data.students, ...demoStudents()];
      ClassStore.save(data);
      renderStats();
    };
    $("#stats-demo")?.addEventListener("click", addDemo);
    $("#stats-demo-cta")?.addEventListener("click", addDemo);
    $("#stats-print")?.addEventListener("click", () => window.print());
    $("#stats-clear")?.addEventListener("click", () => {
      if (!confirm("Xóa toàn bộ dữ liệu lớp đã nhập trên thiết bị này? Nếu bạn đang đăng nhập, bản đồng bộ trên Firebase cũng sẽ bị xóa.")) return;
      ClassStore.clear();
      renderStats();
    });
  }

  // Khi in: mở sẵn mọi dòng chi tiết để báo cáo đầy đủ, in xong thì trả về như cũ.
  let printOpened = [];
  window.addEventListener("beforeprint", () => {
    if (document.body.dataset.view !== "stats") return;
    printOpened = $$("details:not([open])", view);
    printOpened.forEach((d) => d.setAttribute("open", ""));
  });
  window.addEventListener("afterprint", () => {
    printOpened.forEach((d) => d.removeAttribute("open"));
    printOpened = [];
  });

  /* ---------------------------------------------------------------
   * Ôn tập ngắt quãng (#/review): các câu đã đến hạn ôn theo thuật toán SM-2 (tính ở server)
   * ------------------------------------------------------------- */
  const REVIEW_SEC_PER_Q = 40;
  const REVIEW_LIMIT = 30;
  const dayStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  /** Chuỗi ngày hiện tại từ dữ liệu game: chỉ còn hiệu lực nếu lần học gần nhất là hôm nay hoặc hôm qua. */
  function currentStreak() {
    const s = read(`labluyen_game_${uid()}`, null)?.streak;
    if (!s || !s.lastDay) return 0;
    const now = new Date();
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    return s.lastDay === dayStr(now) || s.lastDay === dayStr(y) ? s.current || 0 : 0;
  }

  async function renderReview() {
    const A = window.Analytics;
    const crumbs = `<nav aria-label="Breadcrumb" class="text-sm text-slate-500"><a href="#/" class="hover:text-indigo-600">Trang chủ</a> <span class="mx-1">/</span> <span class="font-semibold text-slate-700">Ôn tập ngắt quãng</span></nav>`;
    const shell = (inner) => `<section class="mx-auto max-w-3xl px-4 pb-16 pt-10">${crumbs}
      <h1 class="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">Ôn tập ngắt quãng</h1>
      <p class="mt-1.5 text-slate-600">Hệ thống nhắc bạn làm lại đúng những câu đã đến lúc dễ quên: làm đúng thì lần ôn sau cách xa hơn (1 → 6 ngày → lâu hơn), làm sai thì được ôn lại sớm vào ngày hôm sau.</p>
      <div class="mt-6">${inner}</div></section>`;
    view.innerHTML = shell('<div class="card p-6" aria-busy="true"><div class="st-skel st-skel-h"></div><div class="st-skel mt-3"></div><div class="st-skel st-skel-s mt-3"></div><p class="sr-only" role="status">Đang tải danh sách câu cần ôn…</p></div>');

    if (A && !A.isOptedIn()) {
      view.innerHTML = shell(`<div class="card p-8 text-center">
        <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><i class="fa-solid fa-rotate text-xl" aria-hidden="true"></i></span>
        <h2 class="mt-4 text-lg font-extrabold text-slate-900">Ôn tập ngắt quãng đang tắt</h2>
        <p class="mx-auto mt-1.5 max-w-md text-sm text-slate-600">Để tính ngày ôn, ứng dụng cần gửi kết quả từng câu bạn làm (câu nào, đúng hay sai, lúc nào) lên máy chủ kèm một mã người học. Mặc định việc này <b>tắt</b>. Bạn có thể tắt lại hoặc xóa dữ liệu bất cứ lúc nào ở trang <a class="font-semibold text-indigo-600 underline" href="#/privacy">Quyền riêng tư</a>.</p>
        <div class="mt-5 flex flex-wrap justify-center gap-2.5"><a href="#/mistakes" class="btn btn-primary">Mở Sổ tay lỗi sai</a><button type="button" id="review-optin" class="btn btn-secondary">Bật thống kê và lịch ôn</button></div>
        <p class="mt-3 text-xs text-slate-500">Sổ tay lỗi sai nằm trên máy bạn và không cần bật gì.</p></div>`);
      $("#review-optin").addEventListener("click", () => {
        A.setOptIn(true);
        toast("Đã bật. Các câu bạn làm từ bây giờ sẽ được xếp lịch ôn.", "success");
        renderReview();
      });
      return;
    }

    const ids = A ? await A.getDueReview({ limit: REVIEW_LIMIT }) : []; // luôn là mảng, không bao giờ ném lỗi
    if (!/^#\/review/.test(location.hash)) return; // người dùng đã chuyển trang trong lúc chờ
    const list = ids.map((id) => bankById.get(id)).filter(Boolean);
    const offline = !A || !A.isEnabled();

    if (!list.length) {
      const streak = offline ? 0 : currentStreak();
      view.innerHTML = shell(offline
        ? `<div class="card p-8 text-center">
            <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><i class="fa-solid fa-plug-circle-xmark text-xl" aria-hidden="true"></i></span>
            <h2 class="mt-4 text-lg font-extrabold text-slate-900">Chưa bật được tính năng này</h2>
            <p class="mx-auto mt-1.5 max-w-md text-sm text-slate-600">Ôn tập ngắt quãng cần hệ thống thống kê học tập (Supabase) đang hoạt động. Các tính năng luyện tập khác vẫn dùng bình thường.</p>
            <a href="#/bank" class="btn btn-primary mt-5">Đến ngân hàng câu hỏi</a></div>`
        : `<div class="card rv-done p-8 text-center">
            <span class="rv-check" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-17"/></svg></span>
            <h2 class="mt-4 text-xl font-extrabold text-slate-900">Bạn đã ôn xong hôm nay</h2>
            <p class="mx-auto mt-1.5 max-w-md text-sm text-slate-600">Hôm nay không còn câu nào đến hạn. Mỗi câu bạn kiểm tra đáp án khi luyện tập sẽ được xếp lịch ôn lại tự động.</p>
            ${streak ? `<p class="rv-streak"><i class="fa-solid fa-fire" aria-hidden="true"></i>Chuỗi ${streak} ngày liên tiếp</p>` : `<p class="mt-4 text-sm font-semibold text-slate-500">Hãy luyện tập hôm nay để bắt đầu chuỗi ngày mới.</p>`}
            <a href="#/bank" class="btn btn-primary mt-5">Luyện tập thêm</a></div>`);
      return;
    }

    const bySubject = {};
    list.forEach((q) => (bySubject[q.subject] = (bySubject[q.subject] || 0) + 1));
    const chips = Object.entries(bySubject).map(([k, n]) => `<span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">${esc(subjOf(k).label)} · ${n}</span>`).join("");
    const mins = Math.max(1, Math.round((list.length * REVIEW_SEC_PER_Q) / 60));
    const C = 2 * Math.PI * 50;
    const frac = Math.min(1, list.length / REVIEW_LIMIT);
    view.innerHTML = shell(`<div class="card rv-card p-6 sm:p-8">
      <div class="rv-ring" role="img" aria-label="${list.length} trên tối đa ${REVIEW_LIMIT} câu của một lượt ôn"><svg viewBox="0 0 120 120"><circle class="rv-bg" cx="60" cy="60" r="50"/><circle class="rv-fg" cx="60" cy="60" r="50" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(1)}" transform="rotate(-90 60 60)"/></svg><span><b>${list.length}</b><small>câu</small></span></div>
      <div class="rv-body">
        <p class="text-sm font-semibold text-slate-500">Đang chờ ôn</p>
        <h2 class="mt-1 text-2xl font-extrabold text-slate-900">Hôm nay có ${list.length} câu cần ôn</h2>
        <p class="mt-2 text-slate-600"><i class="fa-regular fa-clock mr-1.5 text-slate-400" aria-hidden="true"></i>Ước tính khoảng <strong>${mins} phút</strong> (${list.length} × ${REVIEW_SEC_PER_Q} giây)</p>
        <div class="mt-3 flex flex-wrap gap-1.5">${chips}</div>
        <button type="button" id="review-start" class="btn btn-primary btn-lg mt-6"><i class="fa-solid fa-play" aria-hidden="true"></i>Bắt đầu ôn tập</button>
        <p class="mt-3 text-xs text-slate-500">Vòng tròn thể hiện số câu đến hạn so với giới hạn ${REVIEW_LIMIT} câu mỗi lượt.</p>
      </div></div>`);
    $("#review-start")?.addEventListener("click", () => {
      const first = list[0];
      startPracticeSession({
        list,
        meta: { subject: first.subject, grade: first.grade, topic: "Ôn tập ngắt quãng", types: [], levels: [], spacedReview: true },
        crumbs,
        heading: "Ôn tập ngắt quãng",
      });
    });
  }

  /* ---------------------------------------------------------------
   * Router hooks
   * ------------------------------------------------------------- */
  window.LabFeatures = Object.assign(window.LabFeatures || {}, {
    "ai-quiz"(rest, params) {
      const [id, action] = rest;
      if (!id) return renderGenerator();
      if (action === "play" || params.has("topic")) return playQuiz(id, params.get("topic"));
      renderQuizDetail(id);
    },
    stats: () => renderStats(),
    review: () => renderReview(),
  });
  // Nạp lười (P8): router (LAZY trong app.js) tự gọi mô-đun sau khi nạp xong → không tự App.route() ở đây.
})();

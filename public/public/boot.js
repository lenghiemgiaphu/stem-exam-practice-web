/* Khởi động nhẹ (P8·B) — nạp ĐỒNG BỘ ngay sau app.js, thay chỗ của export.js + features.js để giảm JS ban đầu.
 * 1) Đăng ký câu hỏi Quiz AI / lớp học đã lưu vào bankById (Kết quả, Lịch sử, Sổ tay… cần chúng ngay cả khi chưa mở #/ai-quiz).
 *    Hành vi y hệt đoạn khởi động cũ của features.js (cùng thời điểm nạp, cùng khóa localStorage).
 * 2) Stub window.LabExport: open() tự nạp export.js (mô-đun thật) rồi mở hộp thoại; ensure() cho mã cần các hàm đồng bộ khác (builder.js). */
(() => {
  const App = window.LabApp;
  if (!App) return;
  const { bankById } = App;

  const readJson = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  };
  const uid = () => (typeof Auth !== "undefined" && Auth.user ? Auth.user.uid : "guest");

  try {
    const quizzes = readJson(`labluyen_aiquiz_${uid()}`, []);
    (Array.isArray(quizzes) ? quizzes : []).forEach((quiz) => {
      if (quiz && Array.isArray(quiz.questions)) quiz.questions.forEach((q) => q && q.id && bankById.set(q.id, q));
    });
    const cls = readJson(`labluyen_class_${uid()}`, { students: [], questions: {} });
    Object.values((cls && cls.questions) || {}).forEach((q) => q && q.id && !bankById.has(q.id) && bankById.set(q.id, q));
  } catch {
    /* dữ liệu hỏng: bỏ qua */
  }

  let loading = null;
  const stub = {
    ensure() {
      if (window.LabExport !== stub) return Promise.resolve(window.LabExport);
      if (!loading) {
        loading = App.loadModules(["export.js"]).then(() => {
          if (window.LabExport === stub) throw new Error("export.js");
          return window.LabExport;
        });
        loading.catch(() => { loading = null; }); // cho phép thử lại
      }
      return loading;
    },
    open(o) {
      return stub.ensure().then(
        (real) => real.open(o),
        () => App.toast("Không tải được công cụ xuất đề. Hãy kiểm tra kết nối mạng rồi thử lại.", "error"),
      );
    },
    closeModal() {
      if (window.LabExport !== stub) window.LabExport.closeModal();
    },
  };
  window.LabExport = stub;
})();

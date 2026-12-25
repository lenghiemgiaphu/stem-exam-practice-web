/* privacy.js — P8·E: trang "Quyền riêng tư & dữ liệu" (#/privacy). Nạp lười cùng p7.js.
 * BẢN NHÁP KỸ THUẬT: mọi dòng dưới đây mô tả điều mã nguồn hiện làm (đã đối chiếu với app/api/*, lib/live/engine.ts, supabase/migrations/001,
 * public/analytics.js). Không tuyên bố tuân thủ luật/tiêu chuẩn nào. Cần chủ dự án / tư vấn pháp lý duyệt (người dùng có thể dưới 18 tuổi). */
(() => {
  const App = window.LabApp;
  const P = window.LabP7;
  if (!App || !P) return;
  const { esc } = App;

  // Nhóm khóa localStorage/sessionStorage (khớp mục 3.4 tài liệu bàn giao). Khóa không khớp nhóm nào rơi vào "Khác".
  const GROUPS = [
    { id: "history", label: "Lịch sử làm bài & kết quả", test: /^labluyen_history_/, note: "Mỗi lần luyện tập/thi: câu hỏi, đáp án bạn chọn, điểm, thời gian (tối đa 200 lần gần nhất)." },
    { id: "game", label: "Tiến độ trò chơi hóa", test: /^labluyen_game_/, note: "XP, cấp độ, chuỗi ngày học, huy hiệu, nhiệm vụ." },
    { id: "mistakes", label: "Sổ tay lỗi sai, ghi chú, đánh dấu ⭐", test: /^labluyen_(mistakes|marks)_/, note: "Câu từng sai, đáp án sai gần nhất (rút gọn), ghi chú bạn tự viết." },
    { id: "cards", label: "Thẻ ghi nhớ", test: /^labluyen_cards_/, note: "Thẻ bạn tạo/nhập và lịch ôn." },
    { id: "ai", label: "Quiz AI đã tạo & lớp học", test: /^labluyen_(aiquiz|class)_/, note: "Câu hỏi do AI tạo từ nội dung bạn đưa vào; danh sách lớp/học sinh nếu bạn dùng chế độ giáo viên (đồng bộ lên Firestore khi đăng nhập)." },
    { id: "profile", label: "Cá nhân hóa, kế hoạch, đề tự tạo, công cụ", test: /^labluyen_(profile|plan|custom_exams|tools)_/, note: "Lớp, môn trọng tâm, ngày thi, mục tiêu ngày, kế hoạch học, đề bạn tự dựng." },
    { id: "sync", label: "Hàng đợi đồng bộ đám mây", test: /^labluyen_(sync_(meta|base)_|device_id$)/, note: "Danh sách thay đổi đang chờ đẩy lên Firestore (gồm lệnh xóa) và mốc thời gian đã đồng bộ, dấu vết (mã băm) của từng mục để biết mục nào đã sửa hay xóa; và một mã thiết bị ngẫu nhiên để cộng XP giữa các máy. Mã thiết bị có cả khi chưa đăng nhập, nhưng chỉ được gửi đi khi đồng bộ." },
    { id: "live", label: "Đấu trực tiếp (Live)", test: /^labluyen_live_/, note: "Tên hiển thị, mã người chơi theo phòng, thiết lập phòng, âm thanh." },
    { id: "ui", label: "Giao diện & tiện ích", test: /^labluyen_(theme|focus|fontscale|split|tutor|cmdk_recent|home_intro|install_prompt|sw|ref)$/, note: "Sáng/tối, cỡ chữ, trạng thái khung gia sư, tìm kiếm gần đây, nguồn truy cập (?ref=)." },
    { id: "consent", label: "Lựa chọn gửi thống kê", test: /^labluyen_analytics_/, note: "Chỉ có khi bạn đã bật gửi thống kê học tập; lưu riêng cho từng tài khoản trên trình duyệt này." },
    { id: "anon", label: "Mã khách ẩn danh", test: /^labluyen_anon_id$/, note: "Chuỗi ngẫu nhiên (anon_…) dùng làm user_id khi bạn chưa đăng nhập; được gửi cùng thống kê học tập (xem bên dưới)." },
    { id: "check", label: "Bắt lỗi AI", test: /^labluyen_check_/, note: "Câu đã gặp, bước bạn chọn và mức chắc chắn ở lần gặp đầu. Chỉ lưu trên thiết bị này: không đồng bộ, không gửi lên máy chủ, không có trong tệp sao lưu." },
    { id: "practice", label: "Bài luyện tập đang làm dở", test: /^labluyen_practice_/, note: "Câu trả lời và thời gian của bài gần nhất chưa kết thúc, để tải lại trang không mất bài. Xóa khi bạn kết thúc bài hoặc sau 7 ngày; không gửi lên máy chủ." },
    { id: "session", label: "Bài thi chưa nộp", test: /^labluyen_(session$|exam_)/, note: "Câu trả lời, câu đánh dấu và giờ kết thúc của bài thi đang làm, để đóng tab vẫn làm tiếp được. Xóa khi bạn nộp hoặc hủy bài; bản quá 7 ngày bị bỏ ở lần mở sau. Không gửi lên máy chủ." },
  ];

  const fmtKb = (n) => (n < 1024 ? `${n} ký tự` : `${(n / 1024).toFixed(1)} nghìn ký tự`);

  function localTable() {
    const rows = P.localKeys();
    const by = new Map(GROUPS.map((g) => [g.id, { g, n: 0, size: 0 }]));
    const other = { g: { id: "other", label: "Khác (khóa labluyen_* không thuộc nhóm trên)", note: "" }, n: 0, size: 0 };
    rows.forEach((r) => {
      const hit = GROUPS.find((g) => g.test.test(r.key));
      const slot = hit ? by.get(hit.id) : other;
      slot.n += 1;
      slot.size += r.size;
    });
    const list = [...by.values(), other].filter((s) => s.g.id !== "other" || s.n);
    return `<div class="p7-tablewrap" tabindex="0" role="region" aria-label="Bảng dữ liệu lưu trên thiết bị"><table class="p7-table">
      <caption class="p7-sr">Dữ liệu LabLuyen lưu trên thiết bị này</caption>
      <thead><tr><th scope="col">Nhóm dữ liệu</th><th scope="col">Nội dung</th><th scope="col">Hiện có</th></tr></thead>
      <tbody>${list.map((s) => `<tr><th scope="row">${esc(s.g.label)}</th><td>${esc(s.g.note)}</td><td>${s.n ? `${s.n} mục · ${esc(fmtKb(s.size))}` : "—"}</td></tr>`).join("")}</tbody></table></div>
      <p class="p7-muted">Tổng cộng trên thiết bị này: <b>${rows.length}</b> mục. Có hai luồng dữ liệu rời thiết bị: (1) <b>thống kê học tập</b> gửi tới Supabase của người vận hành <b>chỉ khi bạn tự bật</b> (nếu chưa đăng nhập thì dùng mã ẩn danh) như mô tả ở mục 2; (2) <b>đồng bộ cá nhân</b> lên Firestore của tài khoản chỉ khi bạn <b>đăng nhập</b> — các nhóm dữ liệu học tập (trừ mục giao diện, Live, Bắt lỗi AI, mã khách và phiên tạm) được đồng bộ để dùng trên thiết bị khác. Ngoài ra dữ liệu cũng rời thiết bị khi bạn dùng Gia sư AI/Quiz AI hoặc bấm “Sao lưu”.</p>`;
  }

  // Mỗi dòng: [tính năng, dữ liệu được gửi, nơi xử lý/lưu & thời hạn, ghi chú xác minh]
  const SERVER = [
    ["Thống kê học tập (analytics)", "Mã người dùng (anon_… hoặc Firebase uid), loại đăng nhập (ẩn danh/Google), nguồn truy cập (?ref=, ?utm_source=, tên miền giới thiệu); mỗi phiên làm bài: môn, chuyên đề, mã đề, loại phiên, số câu, số đúng, điểm, câu bỏ dở; mỗi lượt trả lời: mã câu, đúng/sai, bối cảnh; lịch ôn ngắt quãng; lượt dùng gia sư AI (mã câu, mô hình, số token, chi phí ước tính, độ trễ, đánh giá hữu ích).", "Cơ sở dữ liệu Supabase của người vận hành — chỉ khi bạn đã bật và máy chủ được cấu hình. Chưa có thời hạn xóa tự động trong mã.", "Không gửi nội dung tin nhắn chat, không gửi tên/email. Tắt mặc định; bật, tắt và xóa ở thẻ “Thống kê học tập của bạn”."],
    ["Gia sư AI", "Nội dung câu hỏi và đáp án đúng, đáp án bạn đã chọn, lời giải, và các tin nhắn bạn gõ trong khung chat (kèm lịch sử hội thoại gần nhất).", "Đi qua máy chủ LabLuyen (/api/ai-explain) tới dịch vụ Gemini của Google để sinh câu trả lời. Máy chủ không ghi nội dung hội thoại vào cơ sở dữ liệu (chỉ số liệu ở hàng trên, và chỉ khi bạn đã bật thống kê).", "Google xử lý nội dung theo điều khoản của Google — người vận hành cần đọc và nêu rõ."],
    ["Quiz AI", "Văn bản bạn dán, tệp bạn tải lên hoặc liên kết bạn nhập.", "Máy chủ (/api/generate-quiz) có thể tải nội dung liên kết (có chặn địa chỉ nội bộ) rồi gửi nội dung tới mô hình AI để tạo câu hỏi. Kết quả được lưu trên máy bạn.", "Đừng đưa dữ liệu cá nhân của người khác vào."],
    ["Kế hoạch học bằng AI", "Dữ liệu đã tổng hợp: số ngày, ngày thi còn lại, phút/ngày, các chuyên đề yếu/mạnh theo môn.", "Máy chủ (/api/ai-plan) → mô hình AI. Không kèm tên hay mã định danh.", ""],
    ["Đồng bộ tiến độ (Firestore)", "Các nhóm dữ liệu học tập ở mục 1 (lịch sử, XP, sổ tay lỗi sai, thẻ ghi nhớ, hồ sơ, kế hoạch, đề tự tạo, quiz AI/lớp) dưới dạng chuỗi JSON, kèm uid Firebase, thời điểm cập nhật và mã thiết bị ngẫu nhiên (để cộng XP kiếm trên từng máy).", "Firestore của Firebase (Google) — chỉ khi bạn đăng nhập. Mỗi tài khoản một vùng riêng users/{uid}/data; xóa dữ liệu trên thiết bị sẽ đẩy lệnh xóa tương ứng lên vùng này (khi có mạng).", "Không đồng bộ khi dùng với tư cách khách; không gửi mật khẩu hay ID token vào Firestore."],
    ["Đấu trực tiếp (Live)", "Tên hiển thị bạn nhập, mã người chơi, đội (nếu có), đáp án và điểm trong trận.", "Redis (Upstash) của người vận hành; dữ liệu phòng tự hết hạn (TTL 6 giờ, được làm mới khi phòng còn hoạt động).", "Người trong phòng thấy tên hiển thị của bạn — đừng dùng tên thật nếu không muốn."],
    ["Đăng nhập Google", "Việc đăng nhập do Firebase Authentication/Google thực hiện; LabLuyen chỉ nhận uid và gửi kèm mã xác thực (ID token) để máy chủ kiểm tra uid không bị giả.", "Firebase/Google quản lý tên, email, ảnh; trạng thái đăng nhập lưu trong trình duyệt (IndexedDB của Firebase, ngoài các khóa labluyen_*).", "Tùy chọn: bạn dùng được ứng dụng với tư cách khách."],
    ["Giới hạn tốc độ (chống lạm dụng)", "Địa chỉ IP và mã người dùng được dùng làm khóa đếm số lần gọi API.", "Redis hoặc bộ nhớ máy chủ, hết hạn theo cửa sổ giới hạn.", "Người vận hành cần xác nhận cách lưu IP (xem lib/analytics/rate-limit.ts)."],
  ];

  const THIRD = [
    ["KaTeX (hiển thị công thức)", "cdn.jsdelivr.net"],
    ["Firebase SDK (đăng nhập, đồng bộ Firestore)", "www.gstatic.com, googleapis.com"],
    ["Đo lượt truy cập trang (Vercel Web Analytics, ở trang giới thiệu /)", "vercel-insights / vercel.com"],
  ];

  function serverTable() {
    return `<div class="p7-tablewrap" tabindex="0" role="region" aria-label="Bảng dữ liệu gửi lên máy chủ"><table class="p7-table">
      <caption class="p7-sr">Dữ liệu gửi lên máy chủ theo từng tính năng</caption>
      <thead><tr><th scope="col">Tính năng</th><th scope="col">Dữ liệu được gửi</th><th scope="col">Nơi xử lý &amp; thời hạn</th><th scope="col">Lưu ý</th></tr></thead>
      <tbody>${SERVER.map((r) => `<tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join("")}</tbody></table></div>`;
  }

  const TABLE_LABEL = { ai_interactions: "lượt hỏi gia sư AI", question_attempts: "lượt trả lời", spaced_repetition: "lịch ôn câu hỏi", study_sessions: "phiên học", learner_profiles: "hồ sơ thống kê" };

  /** Thẻ điều khiển: bật/tắt thống kê và xóa dữ liệu thống kê phía máy chủ (xác nhận hai bước, có biên nhận). */
  function controlsHtml() {
    const A = window.Analytics;
    const on = A.isOptedIn();
    const who = A.getAuthProvider() === "firebase" ? "tài khoản đang đăng nhập" : "mã khách của trình duyệt này";
    return `<section class="p7-card" aria-labelledby="p7-ctl-t" data-p7ctl="card">
      <h2 id="p7-ctl-t" class="p7-h2">Thống kê học tập của bạn</h2>
      <label class="p7-check"><input type="checkbox" data-p7ctl="toggle" ${on ? "checked" : ""}/> Cho phép gửi thống kê học tập của tôi</label>
      <p class="p7-muted"><b>Tắt theo mặc định.</b> Khi tắt, luyện tập, thi thử và gia sư AI vẫn dùng được; chỉ <b>Ôn tập ngắt quãng</b> cần bật, vì lịch ôn do máy chủ tính từ thống kê này.</p>
      <div class="p7-actions p7-left"><button type="button" class="btn btn-secondary" data-p7ctl="open" aria-expanded="false" aria-controls="p7-erase-confirm">${P.ICON.trash}Xóa thống kê trên máy chủ</button></div>
      <div id="p7-erase-confirm" class="p7-wipe-confirm hidden" role="group" aria-labelledby="p7-erase-q">
        <p id="p7-erase-q"><b>Xóa thống kê của ${who}?</b></p>
        <ul class="p7-wipe-list"><li>Xóa vĩnh viễn phiên học, lượt trả lời, lịch ôn, số liệu hỏi AI và hồ sơ thống kê trong Supabase. <b>Không thể khôi phục.</b></li>
          <li>Việc gửi thống kê cũng được tắt; bạn có thể bật lại sau.</li>
          <li>Tiến độ trên thiết bị (lịch sử, XP, sổ tay) không bị ảnh hưởng.</li></ul>
        <div class="p7-actions p7-left"><button type="button" class="btn btn-danger" data-p7ctl="do">Xóa vĩnh viễn</button><button type="button" class="btn btn-ghost" data-p7ctl="cancel">Hủy</button></div>
      </div>
      <p class="p7-muted" role="status" data-p7ctl="status"></p>
    </section>`;
  }

  function bindControls() {
    const A = window.Analytics;
    const $c = (name) => App.view.querySelector(`[data-p7ctl="${name}"]`);
    const box = document.getElementById("p7-erase-confirm");
    const say = (text) => { $c("status").textContent = text; };
    const close = () => { box.classList.add("hidden"); $c("open").setAttribute("aria-expanded", "false"); };
    $c("toggle").addEventListener("change", (e) => {
      A.setOptIn(e.target.checked);
      say(e.target.checked ? "Đã bật gửi thống kê học tập." : "Đã tắt. Từ giờ ứng dụng không gửi thống kê học tập của bạn; dữ liệu đã gửi trước đó vẫn còn cho tới khi bạn xóa.");
    });
    $c("open").addEventListener("click", () => { box.classList.remove("hidden"); $c("open").setAttribute("aria-expanded", "true"); $c("cancel").focus(); });
    $c("cancel").addEventListener("click", () => { close(); $c("open").focus(); });
    $c("do").addEventListener("click", async () => {
      $c("do").disabled = true;
      say("Đang xóa…");
      const res = await A.eraseServerData();
      if (!$c("card")) return; // đã rời trang
      $c("do").disabled = false;
      if (res.status === "done") {
        close();
        $c("toggle").checked = false;
        const parts = Object.entries(res.deleted).filter(([, n]) => n > 0).map(([t, n]) => `${n} ${TABLE_LABEL[t] || t}`);
        say(`Đã xóa lúc ${new Date(res.erasedAt).toLocaleString("vi-VN")}: ${parts.length ? parts.join(", ") : "không có dữ liệu nào trên máy chủ"}. Đã tắt gửi thống kê.`);
        $c("open").focus();
      } else if (res.status === "disabled") say("Máy chủ này không bật lưu thống kê học tập, nên không có gì để xóa.");
      else say("Chưa xóa được. Kiểm tra kết nối mạng (hoặc đăng nhập lại) rồi thử lần nữa.");
    });
  }

  function render() {
    App.view.innerHTML = `<section class="page p7-privacy" data-p7-privacy>
      ${App.pageHead("Quyền riêng tư &amp; dữ liệu", "", "", ' tabindex="-1" id="p7-priv-h"')}
      <div class="p7-draft" role="note"><b>Bản nháp kỹ thuật — cần chủ dự án/tư vấn pháp lý duyệt, đặc biệt vì người dùng có thể dưới 18 tuổi.</b>
        Trang này chỉ mô tả những gì mã nguồn hiện làm; nó <b>không</b> tuyên bố tuân thủ bất kỳ luật hay tiêu chuẩn nào.</div>

      <h2 class="p7-h2">Tóm tắt</h2>
      <ul class="p7-bul">
        <li>Tiến độ học của bạn nằm <b>trên thiết bị này</b>; khi bạn đăng nhập, các nhóm dữ liệu học tập được đồng bộ lên Firestore của tài khoản để dùng trên thiết bị khác. Nút xóa ở cuối trang xóa dữ liệu trên thiết bị và cả bản đồng bộ Firestore của tài khoản (khi có mạng).</li>
        <li><b>Thống kê học tập</b> tắt theo mặc định; chỉ được gửi tới Supabase của người vận hành khi bạn tự bật ở thẻ bên dưới (nếu chưa đăng nhập thì dùng mã ẩn danh). Gia sư AI và Quiz AI chuyển nội dung bạn đưa vào tới dịch vụ AI của bên thứ ba (mục 2).</li>
        <li><b>Đồng bộ cá nhân</b> qua Firestore chỉ diễn ra khi bạn đăng nhập; ở chế độ khách dữ liệu học tập chỉ nằm trên trình duyệt này.</li>
      </ul>

      ${controlsHtml()}

      <h2 class="p7-h2">1. Dữ liệu lưu trên thiết bị của bạn</h2>
      ${localTable()}

      <h2 class="p7-h2">2. Dữ liệu gửi lên máy chủ</h2>
      ${serverTable()}

      <h2 class="p7-h2">3. Dịch vụ bên thứ ba mà trình duyệt của bạn kết nối</h2>
      <p class="p7-muted">Các bên này nhìn thấy địa chỉ IP và thông tin trình duyệt của bạn khi tải tài nguyên.</p>
      <ul class="p7-bul">${THIRD.map((t) => `<li><b>${esc(t[0])}</b> — ${esc(t[1])}</li>`).join("")}</ul>

      <h2 class="p7-h2">4. Quyền của bạn và những khoảng trống hiện tại</h2>
      <ul class="p7-bul">
        <li><b>Có:</b> xem dữ liệu trên thiết bị (mục 1), sao lưu/khôi phục (Thành tích → Sao lưu), xóa toàn bộ dữ liệu trên thiết bị (nút bên dưới); nếu đang đăng nhập, thao tác xóa cũng đẩy lệnh xóa lên bản đồng bộ Firestore của tài khoản (khi có mạng).</li>
        <li><b>Có:</b> tắt gửi thống kê học tập và tự xóa thống kê đã gửi (thẻ “Thống kê học tập của bạn” ở trên). Thống kê <b>tắt theo mặc định</b>, chỉ gửi khi bạn tự bật.</li>
        <li><b>Giới hạn của việc xóa:</b> chỉ xóa đúng danh tính đang dùng. Dữ liệu gửi bằng mã khách trước khi đăng nhập, hoặc từ thiết bị khác, phải xóa riêng tại đó. Bản sao lưu và nhật ký của nhà cung cấp (Supabase, Vercel, Google) không nằm trong tầm xóa của nút này.</li>
        <li><b>Chưa có:</b> thời hạn lưu trữ tự động; xác minh tuổi hay sự đồng ý của phụ huynh/nhà trường. Kênh liên hệ của người vận hành: <i>[Chủ dự án điền kênh liên hệ]</i>.</li>
      </ul>

      <h2 class="p7-h2">5. Dành cho người dưới 18 tuổi</h2>
      <p>LabLuyen hướng tới học sinh 15–18 tuổi. Mã nguồn hiện <b>chưa</b> có cơ chế xác minh tuổi hoặc thu thập sự đồng ý của người giám hộ. Người vận hành cần quyết định chính sách này (và nội dung trang này) trước khi triển khai rộng.</p>

      <h2 class="p7-h2">Xóa dữ liệu trên thiết bị</h2>
      <p>Nút xóa nằm ở <a href="#/profile">Thành tích → Dữ liệu trên thiết bị</a>; có bước xác nhận và gợi ý sao lưu trước.</p>
      <p class="p7-muted">Cập nhật lần cuối theo mã nguồn: đợt P9.</p>
    </section>`;
    bindControls();
    const h = document.getElementById("p7-priv-h");
    if (h) h.focus({ preventScroll: true });
  }

  window.LabFeatures = Object.assign(window.LabFeatures || {}, { privacy: render });
})();

# Kiểm tra tay — P7 (M1–M3)

Chạy `pnpm test` trước (hoặc `node --test "tests/**/*.test.mjs"`). Sau đó thử trên trình duyệt thật (mở `/index.html`), mỗi mục ở cả giao diện sáng/tối, 360 px và 1280 px, và thử một lần với `prefers-reduced-motion`.

## M1 — Hôm nay, Sổ tay, Ghi chú, Sao lưu
**Onboarding / Hôm nay**
1. Xóa dữ liệu trang → mở `/index.html#/`: thấy ngay một câu làm được (xem P17), không có hộp thoại chen ngang.
2. Bắt đầu bài đầu tiên rồi về `#/` → trang Hôm nay hỏi "Bạn đang học lớp mấy?" đúng một lần; chọn hay bỏ qua đều không hỏi lại sau khi tải lại.
3. Làm 1 bài luyện tập 5 câu → về `#/`: bảng "Hôm nay" chỉ có một nút chính (việc nên làm đầu tiên); vòng mục tiêu hiện đúng 5/20 (hoặc mục tiêu bạn chọn); chuỗi 1 ngày.
4. Đặt ngày thi (Thành tích → Cá nhân hóa) → thẻ đếm ngược xuất hiện, bấm để sửa/xóa.
5. Menu có đúng 5 mục (điện thoại: thanh dưới); các trang con nằm ở hàng mục phụ ngay dưới header.

**Sổ tay lỗi sai**
1. Cố ý sai 3 câu trong một bài → `#/mistakes` liệt kê đúng 3 câu, "Sai 1 lần".
2. Bấm "Luyện lại N câu đang lọc", làm đúng cả 3 → làm lại lần nữa đúng → 3 câu thành "Đã thuộc"; bộ lọc "Đã thuộc" hiện chúng; có nút bỏ đánh dấu.
3. Mở một thẻ → ghi chú, bấm ra ngoài → tải lại, ghi chú còn.
4. Trang kết quả có nút "Xem sổ tay lỗi sai". Ctrl+K gõ "so tay" → có mục.
5. Tab "Đã đánh dấu ⭐".

**⭐ & ghi chú ở luyện tập/kết quả**: kiểm tra đáp án một câu → dưới phần giải thích có "Đánh dấu"/"Thêm ghi chú"; ⭐ xuất hiện ở sổ tay.

**Sao lưu**
1. Thành tích → "Xuất tệp sao lưu" → tải `labluyen-backup-YYYYMMDD.json`.
2. DevTools → Application → xóa `labluyen_*` → nhập tệp → xem trước số liệu → Gộp → Tải lại: lịch sử, XP, sổ tay trở lại.
3. Thử nhập một tệp `.json` bất kỳ, một tệp đã sửa tay (đổi 1 ký tự) → báo lỗi, dữ liệu không đổi. Thử "Thay thế" (cần xác nhận lần 2) rồi "Hoàn tác".

## M2 — Xuất đề, Trình tạo đề, Công cụ
**Xuất đề có công thức** (cần mạng cho KaTeX): Đề Toán → Xuất đề → "Xuất PDF / In": công thức hiện đúng (không còn `$…$`). Tắt mạng → cảnh báo, hiện mã LaTeX. Word: có cảnh báo MathML.

**Trình tạo đề**
1. `#/builder` → Toán → "Theo cấu trúc THPT" → tiếp: ngân hàng Toán có ít câu → có thông báo thiếu, danh sách thu nhỏ, không lặp.
2. Bước 2: lọc, thêm tay, đổi thứ tự bằng ▲▼ (dùng bàn phím) và kéo-thả, thay câu, bỏ câu.
3. Bước 3: bật xáo, chọn 4 mã đề → Lưu → bảng đáp án có 4 cột; "Xuất / In đề" chọn mã B và in; so đáp án với bảng.
4. "Làm thử ngay" → làm đề → kết quả; "Đề của tôi" ở đầu `#/exams` có đề, Sửa/Xóa chạy.
5. "Chia sẻ liên kết" → mở tab ẩn danh: bản xem trước + "Làm đề này"/"Lưu vào đề của tôi". Sửa 1 ID trong liên kết → bị bỏ qua/báo lỗi.
6. "Đấu trực tiếp với đề này" → `#/live/host` có lựa chọn "Đề của bạn".

**Công cụ**: ở `#/practice/…` bấm "Công cụ": thử `2,5×sin(30)+√9`, `-2^2` (=-4), `2^3^2` (=512), `1/0` (báo lỗi), DEG/RAD, Enter, phím bấm, lịch sử; tab Bảng tuần hoàn (tìm "natri", lọc loại, bấm ô → chi tiết); tab Hằng số (Chép). Esc đóng; kéo panel trên máy tính; trên 360 px là bottom-sheet. Ở `#/take` nút bị ẩn; bật trong Cá nhân hóa → hiện.

## M3 — Nhiệm vụ, băng, thẻ ghi nhớ
1. Thành tích → "Nhiệm vụ hôm nay" có 3 nhiệm vụ, "Tuần này so với tuần trước", dòng băng giữ chuỗi.
2. Hoàn thành một nhiệm vụ → nút "Nhận +N XP" → bấm 1 lần (XP tăng đúng 1 lần), nhận đủ 3 → +30 XP.
3. Chuỗi: sửa `labluyen_game_guest` trong DevTools (`streak.lastDay` = hôm kia, `freezes:1`) → làm 1 bài: chuỗi giữ nguyên, băng về 0, có toast; lỡ ≥2 ngày: chuỗi về 1.
4. `#/flashcards`: thêm thẻ từ sổ tay, từ Quiz AI (nếu có), tự tạo (thử `$x^2$`; thêm lại cùng nội dung → báo trùng). "Bắt đầu ôn": Space lật, 1–4 chấm; "Lại" gặp lại sau vài thẻ; tổng kết hiện ngày ôn kế tiếp. Bật giảm chuyển động → thẻ chuyển mờ dần thay vì xoay.
5. "Hôm nay" có thẻ "Thẻ ghi nhớ" đếm đến hạn.

## Hồi quy chung (mục 10 của prompt)
Đề 4 dạng câu (điểm Đúng/Sai 1/2/3/4 ý = 0,1/0,25/0,5/1), Live 3 tab trọn trận, `/?ref=fb#/bank` và `/#/live/join/123456` chuyển đúng, admin analytics, PWA offline (mở `offline.html`, luyện tập từ ngân hàng; DevTools → Application → kiểm `sw.js` không cache `/api/*`), Ctrl+K, bàn phím toàn trang. Lighthouse Accessibility ≥ 95 và Performance (trang `/index.html`): chạy lại và so với trước P7.


---
## Đợt M4 → M6 (kế hoạch học, gia sư AI, Live nâng cao, chất lượng)

### Kế hoạch học `#/plan`
1. Làm vài bài ở các chuyên đề khác nhau (cố ý sai một chuyên đề ≥3 câu), vào **Hôm nay → Kế hoạch học** (hoặc Ctrl+K “kế hoạch”) → chọn 14 ngày, 45 phút → **Tạo kế hoạch**. Chuyên đề bạn làm sai nhiều phải xuất hiện sớm; ngày thứ 6 có “Đề thi thử”; ngày cuối nhẹ.
2. Bấm một nhiệm vụ → mở đúng trang luyện tập chuyên đề đó. Làm ≥60% số câu của nhiệm vụ rồi quay lại → nhiệm vụ tự được tick. Thử tick tay, **Dời**, **Bỏ**.
3. Bấm một ngày trong lịch → danh sách việc đổi theo ngày đó; trang Hôm nay có thẻ “Kế hoạch hôm nay”.
4. **Tạo lại kế hoạch** mở phần chọn kèm bản xem trước; **Giữ kế hoạch cũ** đóng lại và trả focus về nút.
5. Không có `GEMINI_API_KEY`: bấm **Viết lại bằng AI** → thông báo thân thiện, kế hoạch luật còn nguyên. Có khóa: cuối trang ghi “Kế hoạch này do AI viết”, mọi liên kết vẫn mở được; thử tắt mạng giữa chừng → vẫn an toàn.
6. Sáng/tối, 360px, reduced-motion, bàn phím (Tab/Space tick).

### Gia sư AI nâng cao
1. Mở “Hỏi gia sư AI” ở một câu: có nhóm nút **Đơn giản (như lớp 8) / Chuẩn / Chuyên sâu** (mũi tên trái/phải đổi mức, nhớ sau khi tải lại).
2. Gửi câu hỏi: chữ hiện dần; xong thì được dựng lại có định dạng + công thức; xuất hiện tối đa 3 chip gợi ý (bấm để gửi).
3. Thử tắt mạng khi đang trả lời → không treo, báo lỗi thân thiện, gửi lại được.
4. Client/trang cũ (hard refresh chưa nạp `tutor.js`) vẫn hỏi đáp như trước.

### Live nâng cao (cần Redis) — 3 tab: host + 2 người chơi
1. **Tắt hết tùy chọn**: chơi trọn 3 câu, điểm như trước (đáp án nhanh ≈ 1000 điểm + 50/chuỗi), tải lại giữa trận vẫn vào lại.
2. Host setup bước 2 → bật **Thêm câu Đúng/Sai**: có câu hiện 2 ô Đúng/Sai; phím 1/2 hoặc A/B; phím C/D không làm gì.
3. Bật **Quyền trợ giúp**: ở một câu bấm **50:50** → 2 đáp án mờ + gạch; **tab kia không thấy** gì; chọn đáp án mờ không được. **Nhân đôi** → câu đúng được gấp đôi, câu sai 0. **Khiên** → trả lời sai nhưng “Chuỗi” còn. Mỗi quyền chỉ dùng một lần; ở câu Đúng/Sai nút 50:50 bị khóa.
4. Bật **Chế độ đội (2 đội)**: sảnh người chơi có nút chọn đội, host thấy danh sách theo đội; reveal/kết thúc có “Bảng xếp hạng đội” (trung bình).
5. Bật **Cảm xúc nổi**: người chơi bấm 👏🔥😮😂 → host thấy bay lên; bấm dồn dập → bị giới hạn (không lỗi đỏ). Bật “giảm chuyển động” → hiện chip tĩnh.
6. Mở DevTools → Network: ở sảnh chờ yêu cầu `GET /api/live` thưa (~3 s) và phản hồi `{"unchanged":true,...}` rất nhỏ khi không có gì mới.
7. Máy chiếu (`F`), phím Space/F của host vẫn như cũ.

### Chất lượng / bảo mật
1. `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm build` — sửa lỗi kiểu nếu có, rồi xóa `typescript.ignoreBuildErrors` trong `next.config.mjs`.
2. Có Redis: gọi `/api/analytics/identify` > 120 lần/phút từ một IP → 429 (kể cả sau khi khởi động lại/instance khác). Tắt Redis → vẫn chạy (bộ nhớ).
3. Đặt `FIREBASE_PROJECT_ID`, đăng nhập Google → DevTools: các request analytics có `Authorization: Bearer …`; `identify` trả `"verified":true`. Thử sửa `userId` trong body thành uid khác bằng curl với token của bạn → 403; bỏ hẳn header `Authorization` → 401.
4. PWA: `sw.js` không cache `/api/ai-plan` (DevTools → Application → Cache Storage).

---
## P12 — Phòng thi
1. Điện thoại: **Thi thử** → mở một đề → thanh trên nằm trên một hàng, thấy số câu đã làm, giờ còn lại và nút "Nộp bài".
2. Đánh dấu câu 2 và câu 8 → danh sách câu có chấm cam → tải lại trang → chấm còn nguyên.
3. Bấm **Nộp bài** → hộp thoại liệt kê câu chưa trả lời và câu đã đánh dấu → bấm số 8 → về đúng câu 8, chưa nộp.
4. Máy tính, cửa sổ rộng từ 1200 px: mở đề Tiếng Anh có bài đọc → kéo vạch giữa → tải lại → tỉ lệ còn nguyên. Bấm đúp vào vạch → về mặc định.

## P13 — Giữ bài thi chưa nộp
1. Mở một đề, trả lời 2 câu, đánh dấu 1 câu → đóng hẳn tab → mở lại ứng dụng → trang Hôm nay có **Tiếp tục làm bài** → câu trả lời, dấu và đồng hồ còn đúng.
2. Đang làm bài, mở thêm một tab và bấm **Tiếp tục làm bài** → tab cũ báo "Bài thi đang mở ở tab khác".
3. Đặt 1 phút, trả lời 1 câu, đóng tab, đợi hết giờ rồi mở lại → trang Đề thi cho **Nộp phần đã làm** hoặc **Bỏ bài này**.
4. Đăng nhập bằng tài khoản thật, làm dở một đề, đóng tab rồi mở lại → bài vẫn còn; đăng xuất → bài không hiện nữa.

## P14 — Kết quả, thống kê, Bắt lỗi AI
1. Điện thoại: làm một bài và cố ý sai 2 câu → trang kết quả → bấm vào một ô màu hồng → đến đúng lời giải câu đó → bấm **Làm lại 2 câu chưa đúng** → chỉ có 2 câu ấy.
2. **Tiến bộ → Thống kê**: kéo ngang không được, chuyên đề mới làm 1–2 câu ghi "Chưa đủ dữ liệu".
3. **Thống kê → Cả lớp → Xem với dữ liệu mẫu → Xuất báo cáo in**: xem bản in có đủ thanh và bảng.
4. **Luyện tập → Bắt lỗi AI**: làm hết một lượt 6 câu, đọc xem lời giải thích có đúng và dễ hiểu không.

## P15 — Chuyên đề, đề thi, sổ tay, thẻ ghi nhớ
1. Điện thoại: **Luyện tập → Chuyên đề** → chạm vào tên một chuyên đề (không chạm nút) → hộp chọn bài mở ra. Làm vài câu rồi quay lại → các ô vuông đổi màu.
2. Chạm biểu tượng xuất đề trên cùng dòng → mở hộp xuất đề, không vào bài.
3. **Thi thử**: nộp một đề → quay lại → đề đó có điểm và ô màu, nút đổi thành "Làm lại".
4. **Sổ tay lỗi sai**: bấm "Luyện lại" ở một chuyên đề → chỉ có câu của chuyên đề ấy.

## P16 — Đấu trực tiếp, Kế hoạch học, Trình tạo đề
1. Máy tính mở `#/live/host`, tạo phòng rồi chiếu; hai điện thoại quét mã QR vào phòng. Chơi hết 5 câu: chọn xong thì thấy "Đã chọn …, chờ mọi người", cuối trận bục nhất cao hơn bục nhì và ba.
2. **Đấu trực tiếp**: kéo hai thanh trượt bằng ngón tay, số điểm và cột đổi theo.
3. **Kế hoạch học** trên điện thoại: đổi số ngày, số phút → lịch xem trước đổi ngay. Tạo xong, bấm vài ngày, đánh dấu một việc → ô vuông của ngày đó chuyển xanh.
4. **Trình tạo đề** trên điện thoại: kéo ⠿ để đổi thứ tự, câu hỏi đọc được hết chiều ngang.

## P17 — Lần đầu sử dụng, Safari và Firefox, bảo mật máy chủ
1. Mở cửa sổ ẩn danh, vào `/index.html` → thấy ngay một câu Vật lí; kéo thanh trượt thì xe chạy. Chọn một đáp án → **Làm tiếp** → vào câu 2, câu 1 đã được tính.
2. Mở một chuyên đề dài → hộp chọn bài để sẵn 10 câu. Bấm **Kiểm tra** khi chưa chọn → dòng nhắc nằm ngay trên thanh nút, không có thông báo đỏ.
3. iPhone hoặc iPad: chạm ô tìm chuyên đề, ô điền đáp án, ô hỏi gia sư → trang không tự phóng to.
4. iPhone: cuộn xuống cuối trang Đề thi rồi mở trang khác → trang mới bắt đầu từ trên cùng.
5. iPhone: in một đề ra PDF và tải tệp Word → mở được, đúng đề. Cài lên màn hình chính → thanh dưới không bị vạch Home che.
6. **Đấu trực tiếp** với hai điện thoại: trả lời xong chưa thấy đúng hay sai cho tới khi công bố; hết giờ mà có bạn chưa trả lời thì đáp án hiện chậm hơn khoảng 1 giây.
7. Triển khai `firestore.rules` xong: đăng nhập tài khoản thật, làm một bài, mở máy khác → lịch sử vẫn đồng bộ.

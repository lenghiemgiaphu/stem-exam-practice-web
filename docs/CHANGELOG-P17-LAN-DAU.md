# P17 — Lần đầu sử dụng (25/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án. Nền: P15. Ảnh trước và sau: `docs/evidence/P17/`.

## Vấn đề (đi thử như một bạn mới ở 360 và 1280 px)
- Từ trang chủ phải bấm bốn lần mới tới câu đầu tiên: môn, chuyên đề, hộp chọn dạng bài, bắt đầu. Sau 0,9 giây còn có hộp thoại ba bước chen ngang.
- Chuyên đề dài mở ra tất cả câu một lượt, dài nhất là 102 câu, nên rất lâu mới thấy kết quả đầu tiên.
- Bấm "Kiểm tra" khi chưa chọn thì hiện thông báo đỏ, che nội dung và còn theo sang câu sau.
- Câu Đúng/Sai ở 360 px bị ép còn hai, ba chữ mỗi dòng.
- Trang báo lỗi nào cũng ghi "Không tìm thấy nội dung", kể cả khi chỉ mất mạng, và không có nút thử lại.

## Đổi gì
- **Trang chủ của người mới:** một câu thật làm được ngay, mỗi môn một câu, kèm hình kéo được (xe tăng tốc, điểm chạy trên parabol, thêm electron, ghép nucleotide, trục thời gian). Trả lời xong thấy lời giải ngay tại chỗ, rồi "Làm tiếp N câu nữa" cùng chuyên đề. Câu, đáp án và lời giải lấy nguyên từ ngân hàng, không có câu mới.
- **Bỏ hộp thoại ba bước.** Sau khi bắt đầu bài đầu tiên, trang Hôm nay hỏi một câu "Bạn đang học lớp mấy?". Các mục khác vẫn ở Thành tích → Cá nhân hóa.
- **Bài ngắn:** hộp chọn bài hỏi "Lượt này làm mấy câu?" (5, 10, 20 hoặc tất cả, mặc định 10 khi chuyên đề dài hơn 10 câu). Câu chưa làm được chọn trước. Dạng bài và độ khó gấp lại. Các nút "Luyện tiếp", "Luyện ngay" ở Hôm nay, kết quả và thống kê cũng mở bài 10 câu.
- **Khi làm bài:** nhắc cạnh nút thay cho thông báo đỏ. Đã kiểm tra hết các câu thì bấm "Hoàn thành" là xong, không hỏi lại. Ý Đúng/Sai nằm trọn dòng trên điện thoại.
- **Kết quả:** có "Làm N câu tiếp" khi chuyên đề còn câu mới, "Chọn chuyên đề khác" khi đã đúng hết. Bỏ thông báo "Đã lưu kết quả" vì trang kết quả đã cho thấy điều đó.
- **Màn trống** ở Thống kê, Lịch sử, Sổ tay lỗi sai: bỏ các nút không dùng được ("Luyện lại cả 0 câu", ô lọc trống), một việc chính.
- **Trang lỗi:** nói rõ thiếu cái gì và dẫn tới chỗ gần nhất. Mất mạng thì có nút "Thử lại".
- **Landing:** "Bắt đầu luyện tập" đưa vào câu đầu tiên thay vì danh sách chuyên đề.

## Sửa kèm
- Chữ xanh nhỏ ở Nhiệm vụ, Tuần này và Thành tích chỉ đạt tương phản 3,8:1; nay dùng bậc đậm hơn.

## Cần giáo viên xem
Năm hình kéo được là phần mới. Riêng hình xe giả định xe tăng 4 m/s mỗi giây; đề bài không cho số này.

## Test
- Mới: `e2e/first-run.spec.mjs` có 17 test: câu đầu tiên ở 360, 768, 1280 px, sáng và tối, đủ năm môn, kèm axe trước và sau khi trả lời; kéo hình bằng bàn phím; đi từ câu đầu tới kết quả đầu, có tải lại giữa chừng; bài ngắn không lặp câu giữa hai lượt; màn trống, trang lỗi, thử lại khi mất mạng.
- Sửa câu chữ mong đợi trong `tests/smoke-ui.test.mjs` và `e2e/practice-resume.spec.mjs` theo lời mới.
- Lần chạy cuối trên P15 cộng phần này (Linux, Chromium qua Playwright, 25/12/2026): 242 kiểm thử đơn vị và 332 kiểm thử trình duyệt đều qua. JS đồng bộ 192,3 KB gzip (trần 200 KB).
- Ghép thử với P16, trước một chỉnh sửa CSS nhỏ cuối cùng ở thanh nút luyện tập: 243 kiểm thử đơn vị, 2 kiểm thử CSP ở chế độ chặn và 69 kiểm thử trình duyệt chọn lọc đều qua. Chưa chạy trọn bộ trên bản ghép.

## Kiểm tra tay
1. Mở trang ở cửa sổ ẩn danh, vào `/index.html`: thấy ngay câu Vật lí, kéo thanh trượt thì xe chạy.
2. Chọn một đáp án, bấm "Làm tiếp": vào câu 2, câu 1 đã được tính.
3. Bấm "Kiểm tra" khi chưa chọn: dòng nhắc vàng nằm ngay trên thanh nút.

## Chưa kiểm
Điện thoại thật, Safari và Firefox, đăng nhập Firebase thật, và người học mới thật: các chỗ vướng ở trên do Claude tự đi thử, chưa quan sát học sinh.

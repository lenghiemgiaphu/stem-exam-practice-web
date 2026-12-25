# P14 — Kết quả, thống kê, lịch sử, thành tích (25/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án. Bản trước là commit `6eccc95`. Ảnh trước và sau: `docs/evidence/P14/`.

## Vấn đề
- Trang kết quả có vòng điểm, bốn thẻ số liệu và nhiều nút ngang hàng, nên khó biết việc cần làm tiếp.
- Trang thống kê tràn ngang ở màn hình 360 px. Biểu đồ mạng nhện vẽ môn chưa làm thành 0%. Người học thấy chữ "Cần giảng lại" dù mới làm 1 câu.
- Trang lịch sử lặp số liệu và cũng tràn ngang ở 360 px. Trang thành tích dài vì liệt kê đủ 22 huy hiệu chưa đạt.

## Đổi gì
- **Kết quả:** điểm lớn, một câu nhận xét, một nút chính "Làm lại N câu chưa đúng". Bên dưới là từng câu thành một ô, xếp theo chuyên đề, có dấu đúng, đúng một phần, sai hoặc bỏ trống. Bấm vào ô thì đến lời giải của câu đó. Lời giải mặc định chỉ hiện câu chưa đúng.
- **Thống kê:** hiện tỉ lệ đúng thay cho tỉ lệ sai. Mỗi môn một thanh, môn chưa làm thì ghi "Chưa làm câu nào". Chuyên đề dưới 3 câu ghi "Chưa đủ dữ liệu" và không được đưa vào gợi ý ôn. Lời cho người học và cho giáo viên tách riêng.
- **Lịch sử:** một danh sách có điểm, tên bài và nút xem lại.
- **Thành tích:** huy hiệu đã đạt, ba huy hiệu gần đạt nhất, phần còn lại gấp lại. Chưa trả lời câu nào thì độ chính xác là "–", không phải 0%.

## Sửa kèm
- Bảng nhiệt của lớp: cột TB trước đây chỉ tính trên các cột đang hiện, nên không khớp với mục "Học sinh cần hỗ trợ". Nay cả hai tính trên mọi câu đã làm.
- Bảng nhiệt ghi là chọn 10 chuyên đề có nhiều học sinh làm nhất nhưng thực ra chọn 10 chuyên đề sai nhiều nhất. Nay chọn đúng như ghi.

## Ghép cùng đợt này
- **Bắt lỗi AI** (`#/check-ai`): bản thử, 26 câu có sẵn trong ngân hàng, 42 lời giải sai soạn sẵn. **Chưa có giáo viên duyệt**, màn hình nói rõ điều đó. Xem `docs/BAT-LOI-AI.md`.
- **Lò Xo đợt 3:** cần dấu hiệu thứ hai trước khi nói học sinh mắc lỗi nào, và tab "Bẫy hay mắc" trong Sổ tay lỗi sai. Xem `docs/TUTOR-SIM.md`.

## Test
- Mới: `e2e/progress.spec.mjs` có 12 test (bốn trang ở 360, 768, 1280 px, sáng và tối, kèm axe; làm lại câu sai rồi nộp; ngưỡng 3 câu; bảng nhiệt; ảnh chia sẻ).
- Lần chạy cuối trên bản ghép cả ba phần (Linux, Chromium qua Playwright): 242 kiểm thử đơn vị, 304 kiểm thử trình duyệt và 2 kiểm thử CSP đều qua. JS đồng bộ 190,0 KB gzip (trần 200 KB).

## Chưa kiểm
Điện thoại thật, Safari và Firefox, đăng nhập Firebase thật, bản in ra giấy của báo cáo lớp (chỉ xem ở chế độ in trên màn hình).

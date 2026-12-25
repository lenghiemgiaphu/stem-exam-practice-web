# P15 — Chuyên đề, đề thi, sổ tay lỗi sai, thẻ ghi nhớ (25/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án. Bản trước là commit `3e155c5`. Ảnh trước và sau: `docs/evidence/P15/`.

## Vấn đề
Bốn trang đều là lưới thẻ giống nhau, mỗi thẻ mang 4 đến 8 nhãn nhỏ. Trên điện thoại phải cuộn dài mới thấy hết, và không trang nào cho biết đã làm tới đâu.

## Đổi gì
- **Chuyên đề:** mỗi lớp là một danh sách. Mỗi câu là một ô vuông, đổi màu theo lần làm gần nhất: đúng, đúng một phần, sai, chưa làm. Bấm chỗ nào trên dòng cũng mở được bài. Lọc mức độ và xuất đề chung nằm trong phần gấp.
- **Đề thi:** số phút, tên đề và cấu trúc đề vẽ bằng ô theo từng dạng câu. Đề đã làm thì ô có màu và ghi điểm lần gần nhất. Mục "Đề của tôi" chỉ hiện khi có đề.
- **Sổ tay lỗi sai:** câu gom theo chuyên đề, mỗi chuyên đề có nút "Luyện lại". Các bộ lọc phụ được gấp lại, bộ lọc chỉ có một lựa chọn thì ẩn.
- **Thẻ ghi nhớ:** người chưa có thẻ thấy một thẻ mẫu để lật thử và nút tạo thẻ từ câu sai, thay cho ba con số 0.

Màu ô chỉ để nhìn nhanh. Chuyên đề luôn ghi thêm "Đúng 3/8 câu" bằng chữ, đề thi luôn ghi điểm lần gần nhất.

## Test
- Mới: `e2e/library.spec.mjs` có 11 test: bốn trang ở 360, 768, 1280 px, sáng và tối, kèm axe; ô theo lần làm gần nhất; bấm vào tên bài; lọc mức độ; luyện lại theo chuyên đề; tạo thẻ từ câu sai.
- Test bấm vào tên bài bắt được một lỗi trước khi giao: nút dịch 1 px khi nhấn làm vùng bấm của cả dòng co lại, nên cú bấm bị mất. Đã sửa.
- Lần chạy cuối (Linux, Chromium qua Playwright): 242 kiểm thử đơn vị, 315 kiểm thử trình duyệt và 2 kiểm thử CSP đều qua. JS đồng bộ 190,4 KB gzip (trần 200 KB).

## Chưa kiểm
Điện thoại thật, Safari và Firefox, đăng nhập Firebase thật.

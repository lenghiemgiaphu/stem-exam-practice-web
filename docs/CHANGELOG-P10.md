# P10 — Màn luyện tập và menu (24/12/2026)

Wireframe và mã do Claude làm theo yêu cầu của chủ dự án. Số đo lấy trong máy ảo Linux, Chromium qua Playwright; bản trước là commit `d98c7fc`. Ảnh: `docs/evidence/P10/`.

## Số đo
| Chỉ số | Trước | Sau |
|---|---|---|
| Liên kết trong menu điện thoại | 15, một danh sách phẳng | 5, trang con nằm ở hàng mục phụ |
| Luyện tập 360×780: thẻ câu hỏi bắt đầu ở | y = 194 | y = 118 |
| Luyện tập 1280×800: thẻ câu hỏi bắt đầu ở | y = 333 | y = 226 |
| 360×780: nút kiểm tra đáp án bấm được ngay, không cuộn | không, bị dải số câu che | có |
| JS đồng bộ (gzip) | 194,7 KB | 191,1 KB |

Ba dòng về màn luyện tập đo trên cùng một bài (Vật lí 10, "Động học chất điểm").

## Đổi gì
- **Menu:** Hôm nay · Luyện tập · Thi thử · Tiến bộ · Lớp học, giống nhau ở máy tính và điện thoại. Bỏ menu "Thêm". Trang con hiện ở `#subnav` (bảng `SECTIONS` trong `shell.js`).
- **Hôm nay:** một danh sách việc, chỉ việc đầu tiên có nút chính. Phần giới thiệu chỉ còn ở landing `/`; người mới thấy phần chọn môn.
- **Luyện tập:** một thanh duy nhất gồm thoát, "Câu n/N" (mở danh sách câu), thời gian và tùy chọn. Trên điện thoại, tùy chọn nằm trong menu "⋯" và hàng nút dính đáy. Nút thoát lưu bài đang làm dở.
- Đồng hồ riêng từng câu không còn hiện lúc làm bài. Thời gian vẫn được ghi và vẫn có ở trang kết quả.
- Sửa lỗi trợ năng có sẵn: biểu tượng đúng/sai trong lời giải có `aria-label` nhưng thiếu `role="img"`. Trước đây chưa test nào quét phần này.

## Test
- Thêm `e2e/nav.spec.mjs` và `e2e/practice-layout.spec.mjs`.
- Bỏ các test bố cục điện thoại 360/390px trong `practice-resume.spec.mjs` vì chúng mô tả giao diện cũ. Test thay thế trong `practice-layout.spec.mjs` đòi hỏi cao hơn: phương án đầu và mọi nút thao tác phải bấm được mà không cuộn, ở 360×640, 360×780, 390×844 và 768×1024.

## Chưa kiểm, chưa làm
- **Chưa kiểm:** điện thoại thật, tài khoản đã đăng nhập, phòng đấu trực tiếp có nhiều người. Chưa có học sinh nào dùng thử, nên chưa thể nói giao diện mới dễ dùng hơn.
- **Chưa làm:** xáo phương án, đánh dấu câu trong phòng thi, chia đôi màn hình kéo được.

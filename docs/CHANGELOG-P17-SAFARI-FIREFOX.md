# P17: Safari và Firefox

Kiểm ngày 25/12/2026 trong container Linux, Playwright 1.66.1, nền là P16. WebKit của Playwright **không phải Safari thật**,
và Firefox ở đây là bản máy tính. Chưa thử trên iPhone, iPad hay máy Mac nào.

## Lỗi tái hiện được trong trình duyệt của Playwright
- **Trang Thành tích đôi khi báo "Không tìm thấy nội dung" sau khi tải lại (mọi trình duyệt).** `app.js` gọi nạp `game-ui.js` trước khi
  `game.js` chạy; nếu tệp có sẵn trong bộ nhớ đệm thì nó chạy quá sớm rồi tự thoát. Trên WebKit gặp 1 trong 14 lần tải lại; làm chậm `game.js`
  600ms thì WebKit và Chromium lần nào cũng hỏng. `loadModules` giờ đợi trình duyệt đọc xong `index.html`.
- **Mở trang khác nhưng đứng ở cuối trang (WebKit).** `html { scroll-behavior: smooth }` biến `scrollTo(0, 0)` thành cuộn mượt; cú cuộn bị bỏ
  dở khi nội dung vừa đổi chiều cao. Đo được: từ `#/exams` sang `#/privacy` thì đứng ở 6150px. Cùng nguyên nhân: nút "Làm lại câu này" đôi khi
  không đưa đề bài về tầm mắt (Firefox), và mẫu "Tạo lại kế hoạch" mở ra ngoài màn hình (WebKit). Đã bỏ quy tắc này; chỗ cần cuộn mượt thì
  truyền `behavior: "smooth"` trong lệnh cuộn.
- **Mở bài luyện lại từ giữa trang Sổ tay lỗi sai mà vị trí cuộn cũ còn nguyên (mọi trình duyệt, khi màn hình thấp hoặc câu dài).**
- **Ô chọn có nền xám của hệ điều hành (WebKit).** Tự vẽ mũi tên, giống nhau trên ba trình duyệt, cả sáng và tối.
- **Mỗi ô đáp án trong phòng đấu thành thêm một điểm dừng của phím Tab (Firefox),** vì vùng chữ cuộn được 1px. Axe báo `scrollable-region-focusable`.
- **Trang Thẻ ghi nhớ tràn ngang ở 320px** (336px, mọi trình duyệt).
- **Ô tìm kiếm nhanh có thêm khung viền thừa (Firefox).**

## Sửa theo hành vi đã biết của Safari, chưa xác nhận trên máy thật
- iPhone tự phóng to trang khi chạm ô nhập có chữ dưới 16px. Các ô `.field` đang là 15px; trên màn hình cảm ứng giờ tối thiểu 16px.
- Safari không đưa focus vào nút khi bấm, nên đóng hộp thoại xong bàn phím và trình đọc màn hình mất chỗ. Kiểm thử mô phỏng hành vi này.
- iOS có thể đóng trang ở nền mà không báo `pagehide`: bài luyện tập giờ được lưu ngay khi chuyển sang ứng dụng khác.
- Tệp tải về (Word, sao lưu, kết quả, ảnh chia sẻ) giữ liên kết 60 giây thay cho 0 đến 10 giây, vì Safari hỏi trước khi tải.
- Âm thanh tự mở lại sau cuộc gọi hoặc khóa máy (trạng thái `interrupted` của iOS).
- Bỏ biểu thức chính quy lookbehind trong `fx-p5.js`: Safari trước 16.4 không đọc được cả tệp.
- Khung đọc đoạn văn trong phòng thi tính chiều cao theo `dvh`; thêm tiền tố `-webkit-` cho nền mờ của thanh phòng thi.

## Kiểm thử
- `PW_BROWSER=webkit pnpm e2e`, `PW_BROWSER=firefox pnpm e2e`. Không đặt biến thì vẫn là Chromium.
- `e2e/browsers.spec.mjs` mới: 11 kiểm thử. Mỗi kiểm thử thất bại trên mã P16 ở ít nhất một trình duyệt, trừ kiểm thử tải tệp kết quả (đạt cả
  trước lẫn sau).
- `lazy.spec.mjs`: thử mất mạng bằng cách đóng hẳn cổng kết nối thay cho `setOffline`, vì trên Firefox cách cũ chặn cả service worker.
- `builder-drag.spec.mjs`: kiểm thử kéo bằng cảm ứng dùng CDP nên chỉ chạy trên Chromium. Hai phép so kích thước (ở đây và trong
  `exam.spec.mjs`) bỏ qua sai số làm tròn dưới 0,01px của Firefox.
- `diagnose.spec.mjs`: kiểm thử vẽ mọi kiểu hình bốc câu ngẫu nhiên 6 vòng, tính ra trượt 1,9% số lần chạy; tăng lên 16 vòng.

Kết quả trên bản này (Linux, P16 cộng bản vá, chưa ghép với các phần P17 khác):

| | WebKit | Firefox | Chromium |
|---|---|---|---|
| e2e đạt | 340 | 339 | 341 |
| bỏ qua (cần CDP hoặc `pointer: coarse`) | 1 | 2 | 0 |
| CSP chế độ chặn | 2 đạt | 2 đạt | 2 đạt |

WebKit ở lượt chạy đủ đạt 339 và trượt 1 (kiểm thử bốc ngẫu nhiên nói trên); sau khi sửa kiểm thử đó, chỉ chạy lại riêng nó và đã đạt.
243 kiểm thử đơn vị đạt. JS đồng bộ 191,0 KB gzip.

## Cần thử tay trên iPhone, iPad
1. Chạm ô tìm chuyên đề, ô điền đáp án, ô hỏi gia sư: trang không tự phóng to.
2. Cuộn xuống cuối trang Đề thi rồi mở trang khác: trang mới bắt đầu từ trên cùng.
3. Trình tạo đề: kéo tay nắm để đổi thứ tự câu.
4. In đề ra PDF và tải tệp Word. Phần in dùng khung ẩn, chưa rõ iPhone in đúng đề hay in cả trang.
5. Cài lên màn hình chính: thanh dưới có bị vạch Home che không. Trang chưa đặt `viewport-fit=cover` nên `safe-area-inset` có thể bằng 0.
6. Trò chuyện với gia sư khi xoay ngang: khung chỉ cao khoảng 340px nên phải cuộn.

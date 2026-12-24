# P13 — Giữ bài thi đang làm dở (24/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án. Bản trước là commit `87e0aee`. Ảnh: `docs/evidence/P13/`.

## Vấn đề
Bài thi chưa nộp chỉ nằm trong `sessionStorage` của một tab, nên đóng tab là mất cả bài.

## Đổi gì
- **Đóng tab vẫn làm tiếp được.** Câu trả lời, câu đánh dấu và giờ kết thúc được lưu thêm ở `localStorage`, khóa `labluyen_exam_<tài khoản>`. Trang Hôm nay và trang Đề thi có nút làm tiếp. Bản lưu chỉ nằm trên máy, không đồng bộ và không vào tệp sao lưu.
- **Đồng hồ không dừng** khi rời phòng thi, giống thi thật. Hộp cài đặt bài thi và hộp "Rời phòng thi?" nói rõ điều này.
- **Quay lại sau khi hết giờ:** nộp phần đã làm hoặc bỏ bài. Bài chưa trả lời câu nào thì tự bỏ. Bản quá 7 ngày bị bỏ ở lần mở sau.
- **Mở cùng một bài ở hai tab:** chỉ tab mở sau được làm tiếp, tab kia dừng lại và có nút lấy bài về. Nhờ vậy hai tab không ghi đè nhau và không nộp hai lần.
- **Rời phòng thi:** trước đây nút mũi tên chỉ cho hủy bài. Nay có "Rời đi" (giữ bài) và "Hủy bài làm".
- **Bắt đầu đề khác khi còn bài chưa nộp:** hộp cài đặt cảnh báo bài cũ sẽ bị bỏ.
- **Tài khoản:** đăng nhập giữa bài thì bài của khách chuyển sang tài khoản. Đăng xuất thì bài ở lại với tài khoản đó, người dùng chung máy không thấy.

## Sửa kèm
- Đề từ 60 phút ở màn hình 360 px: đồng hồ có cả giờ nên đè lên số câu đã làm (lỗi của P12).
- Tương phản: chữ gợi ý trong ô kéo thả và chữ "phút" ở hộp cài đặt dưới 4,5:1, do axe báo khi quét thêm đề Toán. Năm dòng chữ phụ khác dùng cùng màu cũng được đổi sang màu đậm hơn.
- Mở trang Hôm nay khi đã đăng nhập: trang vẽ lại sau khi Firebase xác định tài khoản, trước đây có thể hiện dữ liệu của khách.
- `#/privacy` mô tả bản lưu mới.

## Số đo
JS đồng bộ của ứng dụng: 187,3 KB lên 189,4 KB gzip (`pnpm perf:js`, trần 200 KB).

## Test
- Mới: 11 test trong `e2e/exam.spec.mjs`: đóng tab, hết giờ, hai tab, rời và hủy, bộ nhớ bị chặn, đổi tài khoản (Auth giả lập), đề 90 phút ở 360 px, axe trên đề Toán sáng và tối.
- Lần chạy cuối (Linux, Chromium qua Playwright), trên bản đã ghép với Lò Xo đợt 2: 226 kiểm thử đơn vị, 269 kiểm thử trình duyệt và 2 kiểm thử CSP đều qua. JS đồng bộ của bản ghép là 189,8 KB.

## Chưa kiểm
Điện thoại thật, Safari và Firefox, và đăng nhập Firebase thật. Bài thi không chuyển được sang máy khác vì chỉ lưu trên một máy.

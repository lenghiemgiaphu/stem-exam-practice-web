# P12 — Phòng thi (24/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án. Bản trước là commit `e5c78e0`. Ảnh: `docs/evidence/P12/`.

## Sửa lỗi
- **Thanh trên của phòng thi vỡ trên điện thoại, có từ P10.** Nhãn "Cỡ chữ, đọc to" bị xếp dọc từng chữ, nút nộp chỉ còn biểu tượng, số câu đã làm biến mất. Test lúc đó không quét phòng thi ở 360 px nên không báo. Nay thanh nằm trên một hàng, có số câu đã làm và nút ghi rõ "Nộp bài".
- **Năm chỗ khai báo `font` sai cú pháp** (`font: 700 … inherit`) bị trình duyệt bỏ qua, trong `fx.css` và `live.css`. Chữ ở các nút đó nay đúng cỡ và độ đậm.

## Thêm
- **Đánh dấu câu để xem lại:** nút "Đánh dấu" ở đầu mỗi câu, hoặc phím `F` trong chế độ tập trung. Câu đã đánh dấu có chấm cam ở danh sách câu và còn nguyên sau khi tải lại trang.
- **Hộp nộp bài:** liệt kê số thứ tự câu chưa trả lời và câu đã đánh dấu. Bấm một số để quay lại câu đó.
- **Chia đôi màn hình cho bài đọc:** từ 1200 px, đoạn văn ở bên trái và câu hỏi ở bên phải, cả trong phòng thi lẫn màn luyện tập. Kéo vạch giữa, hoặc dùng phím mũi tên khi vạch đang được chọn; bấm đúp để về mặc định. Tỉ lệ lưu ở `localStorage`, khóa `labluyen_split`, chỉ nằm trên máy và đã có trong `#/privacy`.
- **CI chạy cả ở nhánh `main--temp`** khi push, không chỉ ở `main`.

## Số đo
| Chỉ số | Trước | Sau | Cách đo |
|---|---|---|---|
| Chiều cao thanh trên phòng thi, 360 px | 125 px | 71 px | đếm điểm ảnh trên ảnh chụp |
| JS đồng bộ của ứng dụng (gzip) | 186,0 KB | 187,3 KB | `pnpm perf:js`, trần 200 KB |

## Test
- Mới: `e2e/exam.spec.mjs`, 11 test: thanh trên một hàng, không tràn ngang và axe ở 360, 768, 1280 px, sáng và tối; đánh dấu, tải lại, hộp nộp bài; phím `F`; kéo vạch bằng chuột và bàn phím; màn hẹp xếp dọc; màn luyện tập.
- Lần chạy cuối (Linux, Chromium qua Playwright): 224 kiểm thử đơn vị, 256 kiểm thử trình duyệt và 2 kiểm thử CSP đều qua.

## Chưa kiểm, chưa làm
- **Chưa kiểm:** điện thoại thật, Safari và Firefox, tài khoản đã đăng nhập, một lần CI thật trên GitHub với nhánh `main--temp`. Chưa có học sinh nào làm thử một đề đủ giờ với giao diện này.
- **Giới hạn có sẵn:** bài thi đang làm nằm trong `sessionStorage`, nên đóng tab là mất bài. Tải lại trang thì không mất.
- **Chưa làm:** xáo phương án, đồ thị cho hàm phân thức, mũ và lượng giác.

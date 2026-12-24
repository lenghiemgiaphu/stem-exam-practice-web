# P11 — Hướng giao diện mới (24/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án: màu dịu, bớt vẻ "do AI làm" nhưng vẫn trực quan và gợi tò mò. Trang brilliant.org chỉ là gợi ý về không khí; không dùng lại logo, nhân vật hay nội dung của họ. Bản trước là commit `f490a50`. Ảnh: `docs/evidence/P11/`.

## Ý tưởng
Màn đầu của trang chủ là một câu hỏi có thật trong ngân hàng (`mat_12_01`): kéo điểm M dọc đồ thị, đoạn đi lên tô chàm, đoạn đi xuống tô cam, rồi chọn đáp án. Đồ thị đó cũng nằm trong lời giải của ứng dụng, ở các câu có hàm số đa thức.

## Đổi gì
- **Một nguồn token:** `public/tokens.css` giữ màu, phông, cỡ chữ, bo góc cho cả landing, ứng dụng và trang quản trị. Đổi màu nhấn hay bo góc ở "Giao diện & Cá nhân hóa" thì mọi nơi đổi theo.
- **Màu:** giao diện sáng là màu giấy, giao diện tối là màu bảng phấn. Năm màu nhấn đều dịu hơn, tô phẳng.
- **Phông:** Podkova cho tiêu đề, Onest cho chữ thường, tự lưu trong `public/fonts/` (giấy phép OFL). Không còn gọi Google Fonts nên đã gỡ hai miền đó khỏi CSP và khỏi `#/privacy`.
- **Đồ thị kéo được:** `public/graph.js`, `public/graph.css`. Kéo bằng chuột, ngón tay hoặc phím mũi tên. Trong ứng dụng, tệp chỉ nạp khi bấm "Mở đồ thị và kéo thử".
- **Trang chủ:** viết lại chữ và bố cục. Thẻ môn dẫn thẳng tới chuyên đề có thật.
- **Biểu tượng và ảnh chia sẻ:** vẽ mới theo đường cong và điểm M.
- **Bỏ:** gradient trang trí, bóng phát sáng, dải chữ chạy, hiệu ứng hiện dần khi cuộn, nhãn viết hoa nhỏ trên tiêu đề, số đếm tăng dần.

## Số đo
| Chỉ số | Trước | Sau | Cách đo |
|---|---|---|---|
| `gradient(` trong 10 bảng kiểu viết tay | 82 | 4, đều là vệt sáng khung chờ tải | đếm bằng grep |
| Miền ngoài phải gọi để lấy phông | 2 | 0 | test trong `e2e/landing.spec.mjs` |
| JS đồng bộ của ứng dụng (gzip) | 191,1 KB | 185,9 KB | `pnpm perf:js`, trần 200 KB |
| Hai tệp phông tự lưu | không có | 29,7 KB và 26,6 KB | `ls -l public/fonts` |
| Câu trong ngân hàng có nút mở đồ thị | 0 | 11 trên 433 | chạy `LabGraph.parse` trên ngân hàng |

## Test
- Mới: `tests/tokens.test.mjs`, `tests/graph.test.mjs`, `e2e/design.spec.mjs`, bốn test trong `e2e/landing.spec.mjs`.
- Test tương phản nút ở landing trước đây tính trên hai màu của gradient; nay tính trên một màu nền, ngưỡng vẫn là 4,5:1.
- Lần chạy cuối (Linux, Chromium qua Playwright): 213 kiểm thử đơn vị, 240 kiểm thử trình duyệt và 2 kiểm thử CSP đều qua. Axe không báo vi phạm ở các trang và màu nhấn mà test quét.

## Chưa kiểm, chưa làm
- **Chưa kiểm:** điện thoại thật, Safari và Firefox, tài khoản đã đăng nhập, phòng đấu trực tiếp nhiều người. Chưa có học sinh nào dùng thử, nên chưa thể nói giao diện mới hấp dẫn hay dễ học hơn.
- **Chưa làm:** xáo phương án, đánh dấu câu trong phòng thi, chia đôi màn hình kéo được, đồ thị cho hàm phân thức, mũ và lượng giác.

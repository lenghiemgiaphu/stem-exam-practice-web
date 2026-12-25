# P17: bản ghép ba phần (25/12/2026)

Ba phần do Claude làm song song rồi ghép trên P16. Chi tiết của từng phần:
- [Lần đầu sử dụng](CHANGELOG-P17-LAN-DAU.md)
- [Safari và Firefox](CHANGELOG-P17-SAFARI-FIREFOX.md)
- [Bảo mật phần máy chủ](CHANGELOG-P17-BAO-MAT.md)

## Sửa thêm khi ghép
- Hình parabol ở câu đầu tiên: nhãn tọa độ của điểm M bị cắt hoặc đè lên đường cong khi kéo sang phải. Nay nhãn nằm bên trái điểm.
- Bỏ CSS của hộp thoại ba bước đã xóa; thêm `start.css`, `start.js` vào danh sách tải sẵn khi mất mạng.
- `e2e/exam.spec.mjs`: kiểm thử vị trí đoạn văn đo hai khối ở hai thời điểm. Trên Firefox, phông chữ về giữa hai lần đo làm trang dịch vài chục px
  (gặp 1 trong 40 lần). Nay đo cả hai trong cùng một khung hình; ngưỡng giữ nguyên.

## Kết quả trên bản ghép (Linux, Playwright 1.66.1, build production)
| | Chromium | WebKit | Firefox |
|---|---|---|---|
| e2e đạt | 358 | 357 | 356 |
| bỏ qua | 2 | 3 | 4 |

- Firefox chạy thành hai lượt vì máy chạy khởi động lại giữa chừng; có 1 kiểm thử trượt, là kiểm thử nói ở trên. Sau khi sửa, nó đạt 40 lần liên tiếp trên Firefox,
  5 lần trên WebKit và 5 lần trên Chromium. Cả bộ trên Chromium và WebKit không chạy lại sau thay đổi này (chỉ sửa tệp kiểm thử).
- Hai kiểm thử CSP bị bỏ qua ở cả ba cột được chạy riêng với bản build ở chế độ chặn, trên Chromium: 2 đạt.
- 267 kiểm thử đơn vị đạt. `typecheck`, `audit:security`, `build:spa-css:check`, `validate:questions`, `coverage:check`, `topics:check`, `perf:js` đạt.
- JS đồng bộ 192,9 KB gzip (trần 200 KB).
- Chơi thử câu đầu của một trận với 1 người mở phòng và 3 người chơi trên Redis cục bộ: chạy đúng.

## Chưa kiểm
iPhone, iPad, máy Mac và điện thoại Android thật; Redis Upstash, Firebase, Gemini thật; bản triển khai trên Vercel.

# Danh sách kiểm trên thiết bị thật (~30 phút)

Những điều dưới đây **chưa từng được kiểm tự động** vì cần thiết bị/mạng thật (cảm ứng thật, iOS Safari, cài PWA, in ra giấy, nhiều thiết bị cùng lúc, Google, Redis thật). Hãy làm trên **bản triển khai thật hoặc bản xem trước (Preview)**, không phải máy phát triển.

**Chuẩn bị:** một máy tính (Chrome), một iPhone (Safari), một điện thoại Android (Chrome). Mở địa chỉ `https://<miền của bạn>/index.html`. Đánh dấu ✅/❌ và ghi chú máy + phiên bản.

> Khi một bước ❌: chụp màn hình, ghi lại bước, thiết bị, và (nếu được) lỗi ở Console. Đừng sửa mã trước khi tái hiện được lỗi.

## A. Cài PWA và ngoại tuyến (5 phút) — Android + iPhone + máy tính
| # | Bước | Kết quả mong đợi |
|---|---|---|
| A1 | Android/Chrome: mở trang, chờ vài giây → menu ⋮ → **Cài đặt ứng dụng**. iPhone/Safari: nút Chia sẻ → **Thêm vào Màn hình chính**. Máy tính: biểu tượng cài đặt ở thanh địa chỉ | Có biểu tượng LabLuyen; mở lên không còn thanh địa chỉ |
| A2 | Mở ứng dụng đã cài, làm 1 câu ở **Ngân hàng** → bật **chế độ máy bay** → đóng hẳn và mở lại | Mở được, vẫn **luyện tập** được từ ngân hàng câu hỏi |
| A3 | Khi đang offline, vào **Thống kê**, **Giới thiệu**, **Thành tích**, **Live** | Trang hiện (Live báo cần mạng, không trắng trang) |
| A4 | Tắt máy bay → mở lại | Hoạt động bình thường; không báo lỗi lạ |
| A5 | Vào `…/ten-khong-ton-tai` khi offline | Hiện trang ngoại tuyến thân thiện, không phải lỗi trình duyệt |

## B. In / xuất PDF đề Toán có công thức (5 phút) — máy tính
| # | Bước | Kết quả mong đợi |
|---|---|---|
| B1 | **Đề thi** → chọn đề Toán → **Xuất đề** → **In / PDF** | Cửa sổ in mở ra |
| B2 | Xem trước bản in | Công thức (tích phân, phân số, căn…) hiển thị đúng như trên màn hình, **không** còn mã `$…$` thô, không vỡ chữ |
| B3 | Lưu PDF, mở lại | Đủ trang, đủ câu, có bảng đáp án nếu đã chọn |
| B4 | Lặp lại với **Word** (nếu có tuỳ chọn) | Mở được trong Word, công thức còn đọc được |
| B5 | Trình tạo đề: tạo đề **4 mã** → in | Mỗi mã khác thứ tự câu/đáp án; bảng đáp án khớp từng mã |

## C. Kéo-thả bằng cảm ứng (5 phút) — iPhone + Android
| # | Bước | Kết quả mong đợi |
|---|---|---|
| C1 | **Trình tạo đề** → chọn môn → bước 2 → bấm **Chọn ngẫu nhiên** để có ≥ 5 câu | Danh sách “Đã chọn” hiện |
| C2 | Chạm giữ **biểu tượng ⠿** bên trái một câu rồi **kéo** lên/xuống | Câu di chuyển theo, hàng đích sáng viền; thả → thứ tự đổi, số thứ tự cập nhật |
| C3 | Cuộn **trang** bằng cách vuốt ở phần nội dung câu (không phải ⠿) | Trang cuộn bình thường (không bị “kẹt”) |
| C4 | Kéo sát mép trên/dưới danh sách dài | Danh sách tự cuộn |
| C5 | Dùng nút **▲ ▼** | Vẫn đổi được thứ tự |
| C6 | Làm một câu **Kéo-thả** trong Ngân hàng (Vật lí) | Thẻ kéo được vào ô trên màn hình cảm ứng |

## D. Đấu trực tiếp (Live) với 3 thiết bị (8 phút) — cần Redis đã cấu hình
| # | Bước | Kết quả mong đợi |
|---|---|---|
| D1 | Thiết bị 1 (host): **Live** → tạo phòng với một bộ câu (ví dụ 5 câu) | Có **mã 6 số** và mã QR |
| D2 | Thiết bị 2 và 3: **Live → Tham gia**, nhập mã + tên | Tên hiện ở danh sách của host |
| D3 | Host **Bắt đầu**; cả hai chơi một câu | Đồng hồ chạy đồng bộ; người chơi **không** thấy đáp án trước khi hết giờ/lộ đáp án |
| D4 | Tải lại trang ở thiết bị 2 **giữa trận** | Vào lại đúng phòng, không mất điểm |
| D5 | Chơi hết trận | Có bảng xếp hạng; điểm hợp lí (đúng + nhanh = nhiều điểm hơn) |
| D6 | Thiết bị 3 khóa màn hình ~20 giây rồi mở lại | Tiếp tục/đồng bộ lại được |
| D7 | Thử tùy chọn nâng cao (đội, quyền trợ giúp, biểu tượng cảm xúc) nếu muốn | Hoạt động; không có tùy chọn thì vẫn chơi được |
| D8 | Mở `…/#/live/join/<mã>` trên điện thoại từ tin nhắn | Mở thẳng màn nhập tên |

## E. Giao diện và trợ năng (5 phút)
| # | Bước | Kết quả mong đợi |
|---|---|---|
| E1 | Đổi **sáng ↔ tối** (nút giao diện) rồi mở: Trang chủ, Ngân hàng, Thống kê, Trình tạo đề, Quyền riêng tư | Chữ rõ, không có vùng “trắng chói” lẫn trong nền tối |
| E2 | Mở khi hệ điều hành đang ở chế độ tối, chưa chọn giao diện | Tự theo hệ điều hành; **không nháy** sáng→tối khi tải |
| E3 | Cỡ chữ lớn: tăng cỡ chữ hệ điều hành (hoặc “Cỡ chữ” trong ứng dụng) | Không chữ bị cắt/chồng; không phải cuộn ngang |
| E4 | iPhone: **xoay ngang** | Bố cục vẫn dùng được |
| E5 | Máy tính: dùng **bàn phím** (Tab/Enter/Esc) làm một câu và mở **Ctrl+K** | Thấy khung focus rõ; Esc đóng hộp thoại |
| E6 | iPhone: bật **VoiceOver** (hoặc Android TalkBack) rồi vào Trình tạo đề → “Tiếp tục” | Đọc tiêu đề bước mới; nút có tên |
| E7 | Bật **Giảm chuyển động** trong hệ điều hành | Không còn hiệu ứng chuyển cảnh/pháo giấy mạnh |

## F. Đăng nhập, dữ liệu, riêng tư (4 phút)
| # | Bước | Kết quả mong đợi |
|---|---|---|
| F1 | **Đăng nhập Google** (popup) trên máy tính và trên điện thoại | Đăng nhập thành công, hiện tên; không báo “domain not authorized”. *Bước này chưa từng được chạy thử* |
| F2 | Làm vài câu → **Thành tích → Sao lưu** → tải tệp → **Xóa dữ liệu trên thiết bị** (2 bước) → **Nhập lại** tệp sao lưu | Dữ liệu trở lại đầy đủ |
| F3 | Mở **Quyền riêng tư & dữ liệu** | Có dòng “Bản nháp kỹ thuật…”; bảng khớp dữ liệu thực tế |
| F4 | Hỏi **gia sư AI** một câu; mở lại **Sổ tay lỗi sai** → “Hỏi gia sư AI” ở một câu đã sai | Câu hỏi gửi kèm đáp án sai của bạn (không phải “Chưa trả lời”) |

## G. Hiệu năng cảm nhận (3 phút) — điện thoại tầm trung, mạng 4G
| # | Bước | Kết quả mong đợi |
|---|---|---|
| G1 | Mở `/index.html` lần đầu (xóa dữ liệu trang trước) | Thấy nội dung trong vài giây, không “nhảy” bố cục lúc tải |
| G2 | Mở thẳng `/index.html#/stats` và `#/live` trong **tab mới** | Hiện “Đang tải…” rất ngắn rồi ra trang; không trang trắng |

## Ghi kết quả
Gửi lại: bảng ✅/❌, máy + hệ điều hành + trình duyệt, và ảnh chụp các bước ❌.

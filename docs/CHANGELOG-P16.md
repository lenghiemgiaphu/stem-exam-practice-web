# P16 — Đấu trực tiếp, Kế hoạch học, Trình tạo đề (25/12/2026)

Thiết kế và mã do Claude làm theo yêu cầu của chủ dự án. Bản trước là P15. Ảnh trước và sau: `docs/evidence/P16/`.

## Vấn đề
- **Kế hoạch học:** việc của hôm nay hiện hai lần, sau đó là một danh sách dài đủ mọi ngày. Kế hoạch 14 ngày phải cuộn rất lâu.
- **Đấu trực tiếp:** nhiều thẻ có biểu tượng trang trí và một khung minh họa tối, mục "Cách tính điểm" lệch mép với phần trên.
- **Trình tạo đề:** trên điện thoại, nhãn và bốn nút ép câu hỏi còn một cột chữ hẹp.
- **Trong phòng đấu:** hình khối nền nằm đè sau chữ, bục hạng nhì cao gần bằng hạng nhất, chọn đáp án xong thì cả màn hình bị đẩy xuống.

## Đổi gì
- **Kế hoạch học:** một tờ lịch theo tuần, mỗi việc là một ô vuông, xong thì đổi xanh. Bấm vào ngày để xem việc của ngày đó, mặc định là hôm nay. Khi chưa có kế hoạch, lịch xem trước đổi ngay theo số ngày và số phút bạn chọn, dùng đúng bộ lập kế hoạch thật.
- **Đấu trực tiếp:** ô nhập mã là việc chính, cách mở phòng viết gọn bên cạnh. Mục tính điểm thành phần thử được: kéo thời gian và chuỗi đúng để xem số điểm. Công thức được test so với máy chủ.
- **Mở phòng:** ba bước cùng lề trái với các trang khác, luật chơi thêm được gấp lại, phần xem lại viết thành một câu thay cho dãy nhãn.
- **Trong phòng đấu:** bỏ hình khối nền, sửa chiều cao bục, dòng "Đã chọn A, chờ mọi người" thay chỗ các quyền trợ giúp nên các ô đáp án ít bị xê dịch.
- **Trình tạo đề:** mỗi câu là một dòng, câu hỏi dùng hết chiều ngang, nút nằm dưới. Hình dáng đề vẽ bằng ô vuông theo dạng câu. Đề một mã có đáp án xếp nhiều cột.
- **Chung:** trên màn hình nhỏ, nút đang được focus không còn nằm khuất dưới thanh tab. Hình minh họa của gia sư dừng tự chạy ngay khi bạn chạm vào thanh kéo (trước đây phím Home lúc hình vừa chạy bị bỏ qua).

Luật tính điểm, bộ lập kế hoạch, dữ liệu lưu và API không đổi.

## Test
- Mới: `e2e/classroom.spec.mjs` có 15 test (ba trang ở mọi bước, 360, 768, 1280 px, sáng và tối, kèm axe; thử điểm; lịch, đánh dấu, dời, bỏ, tạo lại; đáp án; bốn màn trong phòng đấu với API giả). Thêm 1 test đơn vị so công thức điểm với `lib/live/scoring.ts`.
- Đã chơi thử một câu với 1 người tổ chức và 3 người chơi trên trình duyệt thật, API thật và Redis chạy cục bộ. Chưa chơi với Upstash thật.
- Lần chạy cuối (Linux, Chromium qua Playwright): 243 kiểm thử đơn vị và 2 kiểm thử CSP đều qua. Lượt chạy đủ 330 kiểm thử trình duyệt có 329 qua, 1 trượt vì lỗi thanh kéo của hình minh họa nói trên; sửa xong chạy lại cả tệp test đó 5 lượt đều qua. JS đồng bộ 190,4 KB gzip (trần 200 KB).

## Chưa kiểm
Điện thoại thật, Safari và Firefox, phòng đông người, đăng nhập Firebase thật, viết lại kế hoạch bằng Gemini.

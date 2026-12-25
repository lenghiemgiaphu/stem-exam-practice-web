# P17 — Rà bảo mật phần máy chủ (25/12/2026)

Claude rà và sửa theo yêu cầu của chủ dự án. Nền: commit `3e155c5` cộng P15. Chỉ thử trên bản chạy cục bộ, không thử trên web thật và không đổi cấu hình Vercel, Firebase hay Supabase.

## Lỗi đã xác nhận và đã sửa

| Mức | Lỗi | Cách sửa | Test |
|---|---|---|---|
| Cao | Đấu trực tiếp: khi cả phòng đã trả lời, đáp án hiện ra. Người vào phòng lúc đó làm câu hỏi mở lại và trả lời được khi đã biết đáp án. | Người vào sau khi đáp án hiện phải chờ câu tiếp theo. | `live-security` |
| Cao | Đấu trực tiếp: ai có (hoặc dò ra) mã 6 số đều xem được tên học sinh, câu hỏi và bảng điểm mà không cần vào phòng. Việc dò không bị giới hạn. | Người ngoài chỉ thấy tên trận, môn, cài đặt, giai đoạn và số người. Tối đa 60 lần xem mỗi phút mỗi IP; người trong phòng không bị tính. | `live-security`, `api-security` |
| Cao | Tạo quiz AI: trang web khác gửi được biểu mẫu tới API bằng trình duyệt của người dùng, tiêu tiền AI của dự án. | Kiểm tra nguồn gửi, như các API khác. | `api-security` |
| Trung bình | Đấu trực tiếp: hết giờ là đáp án hiện, nhưng máy chủ còn nhận bài thêm 1,2 giây. | Chỉ công bố sau khi thôi nhận bài. Màn hình kết quả đến chậm hơn 1,2 giây khi có người chưa trả lời. | `live-security` |
| Trung bình | Đấu trực tiếp: điểm và đúng/sai trả về ngay khi trả lời, nên dùng một tài khoản phụ là dò được đáp án. | Điểm, hạng, chuỗi, điểm đội giữ nguyên cho tới khi công bố. | `live-security` |
| Trung bình | Đấu trực tiếp: người chơi gửi dồn lệnh với mã điều khiển sai làm giáo viên bị khóa nút (lỗi 429). | Đếm theo phòng và mã điều khiển. | `api-security` |
| Trung bình | AI chỉ có giới hạn theo phút: gia sư 90 lượt/phút/IP tương đương 129.600 lượt/ngày. | Thêm trần theo ngày. Gia sư: 200/người, 3.000/IP. Quiz: 100/IP. Kế hoạch: 500/IP. Tùy chọn trần tổng `AI_DAILY_LIMIT`. | `api-security` |
| Trung bình | Khi không có Redis, giới hạn 10 phút của quiz bị xóa sau 1 phút do endpoint khác dọn bộ nhớ. Danh sách lượt gọi phình mãi khi bị gọi dồn. | Mỗi khóa nhớ cửa sổ của mình, lượt bị chặn không ghi thêm, số khóa có trần. | `rate-limit` |
| Trung bình | Firestore: một tài khoản tạo được vô số tài liệu gần 1 MB trong vùng của mình. | Chỉ ghi được đúng 11 tài liệu. **Cần triển khai rules thì mới có tác dụng.** | `firestore-rules` và Emulator |
| Thấp | Mã điều khiển phòng và mã người chơi nằm trong URL, nên bị ghi vào nhật ký truy cập. | Gửi bằng header. Vẫn nhận cách cũ cho trình duyệt còn bản cũ. | `api-security` |
| Thấp | Thân yêu cầu không khai kích thước được đọc hết vào bộ nhớ rồi mới bị từ chối. | Đếm byte trong lúc đọc và ngắt sớm. | `api-security` |
| Thấp | Quiz: lặp trường `types` làm phình lời nhắc gửi AI; tài liệu lồng thẻ tự đóng được vùng "chỉ là dữ liệu". | Bỏ trùng; đổi dấu `<` thay vì xóa thẻ. | `api-security` |
| Thấp | Tên người chơi chứa ký tự ẩn giả được tên bạn khác. | Bỏ ký tự ẩn và ký tự đảo chiều. | `live-security` |
| Thấp | Bộ lọc địa chỉ nội bộ khi tải liên kết thiếu vài dạng IPv6 bọc IPv4. | Bổ sung ba dải. | `safe-fetch` |
| Thấp | `undici` 7.29.0 có cảnh báo bảo mật đã công bố. | Lên 7.30.5 trong lockfile. | `pnpm audit` |

## Đã rà, không thấy lỗi
Cookie và mã đăng nhập quản trị; mọi API quản trị đều đòi đăng nhập; xác minh Firebase ID token; đọc, ghi, xóa thống kê theo đúng chủ; RLS và quyền bảng trong các migration; chống tải địa chỉ nội bộ qua chuyển hướng và đổi DNS; xuất CSV; làm sạch kế hoạch do AI trả về.

## Hai test cũ được sửa kỳ vọng
`tests/live-engine.test.mjs`: một test đọc điểm khi câu còn mở (chính là chỗ lộ đáp án), một test chờ công bố ở 21,0 giây (nay là 21,2 giây).

## Kết quả kiểm tra (25/12/2026, Linux, Node 22, Chromium qua Playwright, trên P15 cộng bản vá này)
- 266 kiểm thử đơn vị qua (trước đó 242). 315 kiểm thử trình duyệt qua. `typecheck`, `build`, `audit:security` và các lệnh kiểm nội dung qua. JS đồng bộ dưới trần 200 KB.
- Đã chạy các test mới trên mã cũ để chắc rằng lỗi có thật: 5/6 test ở `live-security`, 13/13 ở `api-security`, 3 test mới ở `rate-limit` và 1 ở `safe-fetch` đều hỏng trên mã cũ. Tất cả qua trên mã mới.
- `firestore.rules` cũ và mới chạy trên Firestore Emulator: bản cũ cho tạo khóa tùy ý, bản mới chặn; 11 nhóm đồng bộ, đọc, liệt kê, xóa vẫn chạy.
- Chơi thử một trận bằng ba trình duyệt với máy chủ Redis giả: 47 yêu cầu trạng thái, không URL nào chứa mã bí mật.
- `pnpm audit --prod`: từ 25 cảnh báo còn 7. Bảy cảnh báo còn lại nằm ở gói phụ thuộc gián tiếp của công cụ build (browserslist, baseline-browser-mapping, nanoid, source-map-js, semver).
- **Chưa kiểm:** Redis Upstash thật, Gemini và AI Gateway thật, Firebase thật, bản triển khai trên Vercel. Hai kiểm thử CSP chưa chạy lại (bản này không đổi CSP).

## Việc cần chủ dự án làm
1. **Quyết định về Gemini.** Điều khoản Gemini API yêu cầu người dùng API từ 18 tuổi và không cho dùng trong dịch vụ hướng tới hoặc có khả năng được người dưới 18 tuổi truy cập. LabLuyen có người dùng dưới 18. Đây không phải lỗi mã nên bản này không tự đổi. Xem https://ai.google.dev/terms
2. Triển khai `firestore.rules` mới trong Firebase Console, sau khi kiểm tra đồng bộ vẫn chạy bằng tài khoản thật.
3. Đặt Redis trên Vercel nếu chưa có: thiếu Redis thì mọi trần đếm riêng theo từng instance.
4. Nên đặt `AI_DAILY_LIMIT` và hạn mức chi tiêu ở Google AI Studio và Vercel AI Gateway.

## Giới hạn còn lại
- Mã phòng 6 số vẫn dò được qua thao tác vào phòng (200 lần/phút/IP, để cả lớp chung Wi-Fi vào được).
- Khách không đăng nhập có thể đổi mã khách, nên với họ chỉ trần theo IP là chắc chắn.
- Đăng xuất quản trị xóa cookie trên máy đó; cookie đã bị lấy cắp vẫn dùng được tới khi hết 8 giờ hoặc đổi `ADMIN_ANALYTICS_SECRET`.
- Dữ liệu thống kê do trình duyệt khai, nên người cố ý vẫn gửi số liệu sai được. Cần nêu điều này khi dùng cho nghiên cứu.
- CSP vẫn ở chế độ chỉ báo cáo (xem `docs/CSP.md`).

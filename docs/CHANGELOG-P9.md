# P9 — thay đổi (24/12/2026)

Số đo dưới đây lấy trên máy Windows 11 của chủ dự án, bản `pnpm build` + `next start`, Chrome qua Playwright. Ảnh: `docs/evidence/P9/`.

## P9.0 — Sửa niềm tin
| Vấn đề | Trước | Sau |
|---|---|---|
| Chữ nút chính ở landing (giao diện sáng) | `rgb(15,23,42)` trên nền tím | trắng, có test tương phản ≥ 4,5:1 |
| SPA tràn ngang ở 360px | 18 px | 0 px, e2e có thêm khung 360px |
| axe ở landing (sáng) | 4 phần tử lỗi tương phản | 0; e2e quét thêm `/` và `/admin/analytics` |
| `pnpm audit:security` | đỏ | xanh; chỉ miễn trừ đúng khóa web Firebase trong `config.js` |
| `pnpm test` trên Node 26 | 1 test đỏ | xanh |

- Bỏ nhãn gây hiểu nhầm ("Đề minh họa chính thức", "không giới hạn câu hỏi"); sửa FAQ và README về đồng bộ.
- Next 16.4.0 → 16.4.6 (vá 2 lỗi critical), Playwright 1.51.1 → 1.66.1 (bản cũ treo trên Node 26), `shadcn` sang devDependencies.
- Chuyển `functions/`, `labluyen/`, `dataconnect/`, `package-lock.json`, `repomix-output.md` ra ngoài repo.

## P9.1 — Màn luyện tập
- Bài đang làm dở được lưu trên thiết bị (khóa `labluyen_practice_<uid>`, 7 ngày, không đồng bộ), có URL `#/practice/resume` và nút "Tiếp tục" ở trang chủ.
- Điện thoại 360×780: câu hỏi bắt đầu ở y=270 (trước: 615, bị thanh điều hướng ở y=614 che).
- **Chưa làm:** wireframe mới (đã làm ở P10), xáo phương án, đánh dấu câu trong phòng thi, chia đôi màn hình kéo được.

## P9.2 — Danh tính và dữ liệu
- Khai uid Firebase phải kèm token hợp lệ của đúng người (401/403). **Cần `FIREBASE_PROJECT_ID` trên máy chủ.**
- **Thống kê học tập tắt mặc định**, chỉ gửi khi người học tự bật; lựa chọn lưu riêng từng tài khoản. Người dùng cũ chưa từng chọn cũng về tắt. Ôn tập ngắt quãng cần bật mới chạy, và trang ôn tập giải thích điều đó.
- `#/privacy`: công tắc bật/tắt thống kê; nút xóa thống kê trên máy chủ (`POST /api/analytics/erase`, 5 bảng, có biên nhận).
- **Chưa kiểm:** xóa trên Supabase thật và token Google thật (mới test bằng CSDL và khóa giả lập).
- **Lưu ý khi đọc số liệu:** từ P9 dữ liệu chỉ gồm người tự bật, nên không đại diện cho mọi người dùng và không so trực tiếp được với trước P9.
- **Chưa làm:** tự xóa theo thời hạn, đồng ý của phụ huynh, mã phiên khách do máy chủ ký, trần chi phí AI theo ngày.

## P9.3 — Đồng bộ hai thiết bị
| Lỗi (đều có test tái hiện, đỏ trên mã cũ) | Nay |
|---|---|
| `flush()` ghi đè mù: bài nộp trên máy kia biến mất khỏi đám mây, kể cả khi hai máy đều có mạng | Đọc → gộp → ghi trong một transaction |
| XP và số đếm gộp bằng `max` nên mất điểm | Bộ đếm theo thiết bị (`by` trong khóa `game`), tổng = cộng các thiết bị |
| Bài nộp lúc lượt đẩy trước đang chờ máy chủ bị xóa khỏi hàng đợi | Giữ trong hàng đợi và đẩy tiếp |
| Hồ sơ/kế hoạch sửa ở hai máy không bao giờ khớp lại | Bản sửa sau thắng |
| Câu sai của máy kia có thể không vào sổ tay lỗi sai | Sổ tay nhớ theo mã bài (`done`) thay cho một mốc giờ |

- Gộp ba bên: `labluyen_sync_base_<uid>` giữ mã băm từng mục để phân biệt "đã xóa ở máy này" với "mới thêm ở máy kia". Mất base thì chỉ hợp, không xóa.
- Test: `tests/sync.test.mjs`, `tests/sync-merge.test.mjs` (luật giao hoán/kết hợp/lặp lại với 400 bộ ba mỗi nhóm; 40 kịch bản ngẫu nhiên với 3 thiết bị, mất mạng, mất phản hồi, sai giờ). Firestore trong test là bản giả lập.
- Đã thử thêm bằng Firestore Emulator với `firestore.rules` (script tạm, SDK 13 trên Node, không nằm trong repo). Chủ dự án thử trên bản production ngày 24/12/2026 với iPad và máy tính: iPad nộp bài khi mất mạng, máy tính nộp bài khác, có mạng lại thì hai máy cùng lịch sử và cùng XP (một kịch bản, thử tay). **Chưa kiểm trên thiết bị thật:** các kịch bản còn lại trong bộ test.
- **Giới hạn:** XP đã mất trước bản này không khôi phục được; hai máy cùng offline có thể cùng nhận thưởng chuỗi ngày hoặc cùng một nhiệm vụ; chuỗi ngày lấy theo máy học gần nhất, không ghép ngày học của hai máy; hai máy cùng sửa một đề tự tạo thì chỉ giữ một bản; "Thay thế" từ bản sao lưu không hạ được XP đã có trên đám mây.
- **Tác giả:** hàm gộp và phần sửa `sync.js` do Claude viết theo yêu cầu của chủ dự án.

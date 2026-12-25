# Hướng dẫn triển khai LabLuyen (dành cho người không chuyên)

Làm theo thứ tự. Mỗi bước nói rõ **làm gì**, **kết quả mong đợi**, và **biến nào bật tính năng nào**. Ứng dụng vẫn chạy khi thiếu một dịch vụ — chỉ tính năng tương ứng báo “chưa cấu hình”.

## 0. Cần chuẩn bị
- Tài khoản GitHub (chứa mã), Vercel (chạy web). Tùy tính năng: Supabase, Upstash, Firebase, Google AI Studio.
- Mã nguồn đã đẩy lên một kho GitHub. Máy bạn không cần cài gì để triển khai trên Vercel.

## 1. Vercel — tạo dự án
1. vercel.com → **Add New… → Project** → chọn kho GitHub → **Import**.
2. Framework tự nhận **Next.js**. Giữ nguyên lệnh build mặc định (`pnpm build`). Bấm **Deploy** (lần đầu chưa có biến môi trường vẫn chạy được).
3. **Kết quả mong đợi:** có địa chỉ `https://<tên>.vercel.app`; mở `/` thấy trang giới thiệu, mở `/index.html` thấy ứng dụng học.

## 2. Biến môi trường (Vercel → Project → Settings → Environment Variables)
Thêm cho cả *Production* và *Preview*, rồi **Redeploy** (biến chỉ có hiệu lực sau lần triển khai mới). **Không** đặt tiền tố `NEXT_PUBLIC_` cho khóa bí mật.

| Biến | Bắt buộc? | Bật tính năng | Lấy ở đâu / ghi chú |
|---|---|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Tùy chọn | Thống kê học tập (`/api/analytics/*`), trang quản trị | Mục 3. Thiếu → analytics tự tắt, app vẫn chạy |
| `GEMINI_API_KEY` (+ `GEMINI_MODEL`, mặc định `gemini-3.5-flash-lite`) | Tùy chọn | Gia sư AI, “Viết lại kế hoạch bằng AI” | aistudio.google.com/apikey. Thiếu → gia sư báo “chưa được bật” |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` *hoặc* `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Tùy chọn (**bắt buộc cho Đấu trực tiếp**) | Live; giới hạn tần suất bền vững | Mục 4. Thiếu → Live trả thông báo 503 thân thiện |
| `AI_GATEWAY_API_KEY` (chạy trên Vercel thì thường không cần) , `QUIZ_MODEL` | Tùy chọn | Quiz AI (`/api/generate-quiz`) | Bật AI Gateway cho dự án; lần đầu dùng model trả phí có thể cần gắn thẻ |
| `ADMIN_ANALYTICS_SECRET` | Tùy chọn | Trang `/admin/analytics` | Chuỗi ngẫu nhiên ≥ 12 ký tự (ví dụ `openssl rand -hex 32`). Đổi giá trị = đăng xuất mọi phiên quản trị |
| `FIREBASE_PROJECT_ID` | **Bắt buộc nếu bật đăng nhập** (từ P9) | Thống kê và ôn tập ngắt quãng của người đã đăng nhập | Đúng `projectId` trong `public/config.js`. Thiếu → máy chủ trả 401 cho các yêu cầu đó; khách không bị ảnh hưởng |
| `AI_DAILY_LIMIT` | Tùy chọn (từ P17) | Trần tổng số lượt gọi AI mỗi ngày cho cả trang | Số nguyên dương, ví dụ `2000`. Cần Redis để đếm chung giữa các instance |
| `ANALYTICS_PSEUDONYM_SECRET` | Tùy chọn | Mã người học ổn định khi xuất dữ liệu quản trị | Đặt một lần rồi giữ nguyên |
| `NEXT_PUBLIC_SITE_URL` | Khuyến nghị | Địa chỉ gốc cho sitemap, robots, metadata | Ví dụ `https://labluyen.example.vn` (không có dấu `/` cuối) |
| `CSP_ENFORCE` | Tùy chọn, **mặc định tắt** | Chuyển CSP sang chế độ chặn | Chỉ bật sau khi đọc `docs/CSP.md` |
| `CSP_FRAME_ANCESTORS` | Tùy chọn | Cho phép nhúng trang từ miền khác | Mặc định `'self'` |

Danh sách đầy đủ kèm giải thích nằm ở `.env.example`.

## 3. Supabase (thống kê học tập)
1. supabase.com → **New project** → chọn vùng gần Việt Nam (ví dụ Singapore). Chờ tạo xong.
2. **SQL Editor** → chạy **đúng thứ tự** từng tệp trong `supabase/migrations/`, mỗi tệp một lần, bấm **Run**:
   `001_analytics_schema.sql` → `002_generalize_user_profiles.sql` → `003_admin_dashboard_indexes.sql` → `004_align_handover_schema.sql`
   (Chạy mỗi tệp **một lần**, **không** đảo thứ tự. Chưa kiểm chứng việc chạy lại từng tệp có an toàn không — `001` và `003` dùng `IF NOT EXISTS`, còn `002`/`004` chỉ có bảo vệ một phần; nếu một tệp báo lỗi giữa chừng, đừng chạy lại mù quáng, xem `docs/SUPABASE_SETUP.md` mục “Xử lý sự cố”.)
3. **Project Settings → API**: chép *Project URL* → `SUPABASE_URL`; chép khóa *service_role* (hoặc *secret* `sb_secret_…`) → `SUPABASE_SERVICE_ROLE_KEY`. Khóa này **quyền rất cao**: chỉ đặt trong Vercel, không đưa vào mã.
4. Chi tiết và cách xử lý sự cố: `docs/SUPABASE_SETUP.md`.
5. **Kết quả mong đợi:** sau khi bật thống kê ở `#/privacy` (từ P9 tắt mặc định) rồi làm vài câu luyện tập, **Table Editor** có dữ liệu ở các bảng `learner_profiles`, `study_sessions`, `question_attempts`.

## 4. Upstash Redis (Đấu trực tiếp)
1. console.upstash.com → **Create Database** (Redis) → vùng gần nhất. Tab **REST API**: chép URL và Token.
2. Dán vào Vercel (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`; hoặc thêm từ Vercel → Storage → Upstash, Vercel tự điền cặp `KV_REST_API_*`). Redeploy.
3. Dữ liệu phòng Live tự hết hạn sau 6 giờ; không cần dọn tay.

## 5. Firebase (đăng nhập Google) — tùy chọn
1. console.firebase.google.com → tạo dự án → **Build → Authentication → Sign-in method** → bật **Google** (và Email/Password nếu muốn).
2. **Authentication → Settings → Authorized domains**: **thêm** địa chỉ Vercel và tên miền riêng của bạn (thiếu bước này, đăng nhập sẽ báo lỗi “domain not authorized”).
3. **Project settings → Your apps → Web app**: chép `apiKey`, `authDomain`, `projectId`, `appId` vào **`public/config.js`** (khóa web Firebase là công khai, khác với khóa bí mật), commit và triển khai lại. Để nguyên giá trị mẫu = nút đăng nhập tự ẩn, ứng dụng chạy chế độ khách.
4. Đặt `FIREBASE_PROJECT_ID` trong Vercel **trước khi** triển khai bản P9 (thiếu thì thống kê của người đã đăng nhập bị từ chối).

## 6. Tên miền riêng
1. Vercel → **Settings → Domains** → thêm miền, làm theo hướng dẫn DNS.
2. Đặt `NEXT_PUBLIC_SITE_URL` = miền mới và **thêm miền vào Firebase Authorized domains** (mục 5).
3. ⚠ **`public/index.html` có 4 chỗ ghi cứng `https://labluyen.vercel.app`** (canonical, og:url, og:image, twitter:image) — không đọc biến môi trường. Tìm và thay bằng miền của bạn rồi triển khai lại, nếu không bản chia sẻ mạng xã hội sẽ trỏ về địa chỉ cũ.

## 7. Danh sách kiểm sau triển khai
Thay `$URL` bằng địa chỉ của bạn.

```bash
curl -sI $URL/ | head -1                              # HTTP/2 200
curl -sI $URL/index.html | head -1                    # 200
curl -s -o /dev/null -w "%{http_code}\n" $URL/manifest.webmanifest   # 200
curl -s -o /dev/null -w "%{http_code}\n" $URL/sitemap.xml            # 200
curl -s -o /dev/null -w "%{http_code}\n" $URL/robots.txt             # 200
curl -s -o /dev/null -w "%{http_code}\n" $URL/opengraph-image        # 200
curl -s "$URL/api/live?code=123456"                   # chưa có Redis → {"error":"Chưa kết nối Upstash Redis…"} (503); có Redis → báo không tìm thấy phòng
curl -s -X POST $URL/api/ai-plan -H 'content-type: application/json' -d '{"bad":1}'   # 400 "Dữ liệu gửi lên không hợp lệ."
curl -s -w "\n%{http_code}\n" $URL/api/admin/analytics/summary       # 401 (chưa đăng nhập quản trị) — nếu thấy dữ liệu là SAI
curl -sI $URL/ | grep -i -E "content-security|x-frame|x-content-type|referrer|permissions"   # header bảo mật có mặt
```
Thao tác tay (~10 phút):
1. Mở `/index.html` → làm 5 câu → vào **Lịch sử** thấy bài vừa làm.
2. **Hỏi gia sư AI** ở một câu (cần `GEMINI_API_KEY`).
3. **Live**: tạo phòng ở một thiết bị, vào bằng thiết bị thứ hai bằng mã 6 số (cần Redis). Chi tiết: `docs/QA-THIET-BI-THAT.md`.
4. Đăng nhập Google (nếu bật Firebase); đăng xuất.
5. `/admin/analytics` → đăng nhập bằng `ADMIN_ANALYTICS_SECRET` → thấy biểu đồ (cần Supabase).
6. Trình duyệt: **cài PWA**, bật chế độ máy bay, mở lại → vẫn luyện tập được từ ngân hàng câu hỏi.
7. Mở `#/privacy` và điền kênh liên hệ/chính sách còn để trống (xem “Việc chủ dự án phải làm”).

## 8. Quay lui khi có sự cố
- **Lỗi sau khi triển khai:** Vercel → **Deployments** → chọn bản trước đó đang tốt → **⋯ → Promote to Production** (tức thì, không cần sửa mã).
- **Do biến môi trường mới:** xóa/sửa biến rồi **Redeploy**.
- **CSP chặn nhầm:** bỏ `CSP_ENFORCE` rồi Redeploy.
- **Người dùng kẹt giao diện cũ (PWA):** `public/sw.js` tự đổi `VERSION` khi chạy `pnpm stamp:sw` (đã nằm trong `pnpm build`); người dùng nhận bản mới ở lần mở kế tiếp. Không cần làm gì thêm.
- **Migration Supabase:** không có “hoàn tác” tự động. Sao lưu trước khi chạy migration mới (Supabase → Database → Backups).

## 9. Việc chủ dự án phải làm tay (không tự động hóa được)
- Điền kênh liên hệ và duyệt nội dung trang `#/privacy` (bản nháp kỹ thuật, **cần tư vấn pháp lý**, đặc biệt vì người dùng có thể dưới 18 tuổi).
- Quyết định có cần chức năng xóa dữ liệu phía máy chủ (Supabase) theo yêu cầu người dùng hay không; hiện chỉ xóa tay trong Supabase.
- Giáo viên bộ môn duyệt mọi câu hỏi mới trước khi đưa vào ngân hàng (`docs/CONTENT-GUIDE.md`).

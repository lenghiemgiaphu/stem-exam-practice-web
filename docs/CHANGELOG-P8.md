# Nhật ký thay đổi — Đợt P8 (Xác minh · Hiệu năng · Nội dung · Phát hành)

P8 không thêm tính năng lớn. Mục tiêu: xác minh những gì chưa từng được xác minh, lấy lại ngân sách hiệu năng, dựng quy trình chuẩn hóa nội dung, hoàn thiện tài liệu phát hành/quyền riêng tư.

## 1. Tóm tắt cho chủ dự án

- **Build thật lần đầu.** Bản P7 chưa từng được chạy `next build` thật. Khi chạy: lockfile lỗi thời (CI sẽ đỏ ngay bước cài), `next build` thất bại ở ảnh chia sẻ `opengraph-image`, và có 1 lỗi kiểu. Cả ba đã sửa; `typescript.ignoreBuildErrors` đã **gỡ** — từ nay lỗi kiểu làm build đỏ.
- **Nhanh hơn rõ rệt.** JS tải lúc khởi động giảm **217,8 → 156,9 KB** (gzip). Điểm Lighthouse (SPA, mobile, sáng) **60 → 89**, desktop **85 → 98**; nguyên nhân chính là sửa lỗi “nhảy bố cục” (CLS 0,56 → 0,012) chứ không chỉ giảm JS. Số liệu và giới hạn của phép đo: `docs/PERF-BASELINE.md`.
- **Có kiểm thử trình duyệt thật** (Chromium): 154 test e2e + 150 test đơn vị, và **0 vi phạm trợ năng axe** (WCAG A/AA) trên 15 route × sáng/tối × điện thoại/máy tính. Quá trình này phát hiện và sửa 6 lỗi màu/tương phản (một lỗi do chính CSS của P7).
- **Người dùng thấy:** trang tải nhanh hơn, không còn “giật” khi mở; kéo-thả sắp xếp câu hỏi trong Trình tạo đề dùng được trên **cảm ứng**; “Hỏi gia sư AI” từ Sổ tay gửi đúng đáp án sai của bạn; có trang **Quyền riêng tư & dữ liệu** và nút **xóa dữ liệu trên thiết bị**.
- **Nội dung:** có bộ kiểm định câu hỏi (CI chặn câu hỏng), báo cáo phủ nội dung, và 46 câu nháp **do AI soạn, chưa duyệt** cùng quy trình duyệt cho giáo viên.
- **Phát hành:** `docs/DEPLOY.md`, `docs/CSP.md`, công tắc `CSP_ENFORCE`, danh sách kiểm thiết bị thật.

## 2. Phát hiện quan trọng (đã sửa hoặc cần quyết định)

| Phát hiện | Trạng thái |
|---|---|
| `pnpm-lock.yaml` thiếu `@supabase/supabase-js`, `motion` → `pnpm install --frozen-lockfile` thất bại | Đã sửa (sinh lại lockfile) |
| `app/opengraph-image.tsx` dùng `fetch(new URL('file…'))` → `next build` thất bại (Turbopack) | Đã sửa (`readFile`) |
| `ai-explain/route.ts`: `.catch` trên `PromiseLike` (lỗi kiểu thật duy nhất) | Đã sửa |
| Footer bị đẩy xuống ~6000px sau khi vẽ lần đầu → CLS 0,56 | Đã sửa (CSS `#view:empty`) |
| `.p7-stat span` ghi đè màu chip môn → chữ xám, thiếu tương phản (lỗi P7); thêm `.kbd`, “/10”, nút “Xóa lịch sử”, màu phần trăm ở Thống kê | Đã sửa |
| Chính sách CSP của P7 **thiếu** `frame-src`/`apis.google.com` (bật chặn sẽ làm hỏng đăng nhập Google) và thừa nguồn không dùng | Đã sửa trong chính sách đề xuất; **chưa thử đăng nhập Google thật** |
| `public/index.html` ghi cứng `labluyen.vercel.app` (4 chỗ) | **Cần chủ dự án** sửa khi dùng tên miền riêng (`DEPLOY.md` mục 6) |
| Đáp án “B” chiếm **41%** trắc nghiệm; ứng dụng không xáo thứ tự phương án | **Cần giáo viên** cân bằng khi biên soạn thêm |
| Chưa có xóa dữ liệu phía máy chủ, công tắc tắt analytics, xác minh tuổi/đồng ý phụ huynh | **Cần chủ dự án quyết định** (trang `#/privacy` nêu rõ) |

## 3. Chi tiết theo hạng mục

### A — Cổng xác minh
Đã chạy thật và đạt: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `build:spa-css:check`, `topics:check`, `audit:security`, `pnpm test`, `next build`, rồi `next start` + `curl` (`/`, `/index.html`, manifest, sitemap, robots, `/opengraph-image` đều 200; `/api/live` thiếu Redis → 503 tiếng Việt; `/api/ai-plan` dữ liệu sai → 400; `/api/admin/*` chưa đăng nhập → 401; header bảo mật có mặt). Thêm hạ tầng e2e (Playwright 1.51.1, axe-core 4.10.2 làm devDependency), Lighthouse trước/sau.
> Trong môi trường kiểm, `next build` không tải được Google Fonts nên build được chạy trên bản sao có đổi sang phông cục bộ; mã dự án không bị đổi vì việc này. Trên Vercel phông tải bình thường.

### B — Ngân sách hiệu năng
`features.js`, `live.js`, `about.js`, `export.js` nạp theo route (bảng `LAZY`); `boot.js` (1,1 KB) giữ nguyên việc đăng ký Quiz AI/lớp vào `bankById` lúc khởi động và cung cấp stub `LabExport`; `game-ui.js` tách khỏi `game.js`; `ai-stream.js` tách khỏi `ai.js`. Bảo vệ bằng e2e: vào thẳng URL có hash, một lần dựng, offline sau khi cài service worker, kết quả Quiz AI vẫn dựng được. **Không** làm (cố ý): nạp lười dữ liệu câu hỏi `data*.js` (~73 KB) — nhiều nơi dùng `bankById` ngay lúc khởi động, rủi ro cao.

### C — Lỗi, đánh bóng, QA
Dòng đầu `CHANGELOG-P7.md`; khung focus tiêu đề (`:focus-visible`, có test chuột/bàn phím); Sổ tay lỗi sai **schema v2** với `lastAnswer` + hàm di trú v1→v2 (4 test, lấp từ lịch sử, idempotent, không bịa) và nối vào “Hỏi gia sư AI”; kéo-thả **Pointer Events** (chuột + cảm ứng CDP thật + ▲▼) với `reorderIds` thuần có test; axe 0 vi phạm; `docs/QA-THIET-BI-THAT.md`.

### E — Phát hành & quyền riêng tư
`DEPLOY.md`, `CSP.md` + `CSP_ENFORCE=1` (mặc định tắt; kiểm trên bản build chặn: 0 vi phạm do ứng dụng gây ra), trang `#/privacy` (nạp lười, có trong footer/menu “Thêm”/Ctrl+K, nhãn “Bản nháp kỹ thuật”, không tuyên bố tuân thủ), nút **Xóa toàn bộ dữ liệu trên thiết bị** (hai bước, bắt buộc tích xác nhận, gợi ý sao lưu, chỉ khóa `labluyen_*`), README cập nhật.

### D — Quy trình nội dung
`pnpm validate:questions` (CI): chạy trên 433 câu thật → **0 lỗi, 2 cảnh báo thật** (xem dưới); các phép kiểm được chứng minh bằng test “câu hỏng cố ý”. `docs/COVERAGE.md` sinh tự động (CI giữ cho khớp). `content-drafts/` 46 câu nháp + `_verify.mjs` (44 phép **tính lại độc lập** trên 30 câu; 16 câu lí thuyết chỉ giáo viên duyệt được), `merge-drafts.mjs` (chỉ ghép câu `reviewed`, đã chạy thử trên dữ liệu mẫu và thử các trường hợp phải từ chối), `CONTENT-GUIDE.md`.
Hai cảnh báo thật của ngân hàng hiện có (**không tự sửa**, để giáo viên quyết định): `che_11_01` chỉ có 1 ý Đúng/Sai (chấm 0/1, hợp lệ); đáp án B chiếm 41%.

## 4. Tệp tạo/sửa

**Mới (các tệp bên dưới + 46 câu nháp):** `public/boot.js` · `game-ui.js` · `ai-stream.js` · `privacy.js`; `scripts/measure-js.mjs` · `validate-questions.mjs` · `coverage-report.mjs` · `merge-drafts.mjs` · `lib/question-validator.mjs`; `e2e/*` (8 tệp) · `playwright.config.mjs`; `tests/csp.test.mjs` · `validate-questions.test.mjs` · `drafts.test.mjs`; `content-drafts/**` (46 câu + `_verify.mjs`); `docs/` DEPLOY, CSP, PERF-BASELINE, COVERAGE, CONTENT-GUIDE, QA-THIET-BI-THAT, CHANGELOG-P8, HUONG-PHAT-TRIEN-HO-SO-DU-HOC; `.gitignore`.

**Sửa:** `app/api/ai-explain/route.ts` (kiểu) · `app/opengraph-image.tsx` (build) · `next.config.mjs` (gỡ `ignoreBuildErrors`, CSP) · `package.json`, `pnpm-lock.yaml` · `.github/workflows/ci.yml` · `README.md`, `docs/CHANGELOG-P7.md` · `public/` index.html, style.css, shell.css/js, p7.css/js, sw.js, features.js, live.js, about.js, export.js, builder.js, mistakes.js, today.js, backup.js, ai.js, game.js, app.js · `tests/` (helper nạp tệp mới, test mới).

### Mọi chỗ sửa trong vùng nhạy cảm (mục 1.2 của bàn giao)

| Tệp · vị trí | Thay đổi | Vì sao không có cách ít xâm lấn hơn |
|---|---|---|
| `app.js` · bảng `LAZY` | Thêm 6 route (`ai-quiz`, `review`, `stats`, `live`, `about`, `profile`) + `privacy` | Đây chính là cơ chế được handoff chỉ định cho nạp lười |
| `app.js` · hook `todayPanel` | Thêm `game-ui.js` vào danh sách nạp | Bảng “Hôm nay” gọi `LabGame.questsHtml()` đã chuyển sang `game-ui.js` |
| `app.js` · `route()` | Thêm `privacy` vào `navKey`, `titles`, danh sách `case` | Thêm route mới (chỉ thêm) |
| `app.js` · `openAiChat` | 1 dòng: đáp án người dùng lấy thêm từ `LabP7.aiHint` khi không có phiên làm bài | Sổ tay không có `ctx.answers`; gợi ý dùng một lần, hết hạn 3 giây, đặt ở pha capture nên không đổi hành vi nơi khác |
| `app.js` · 2 chuỗi class | `text-slate-400→500` (“/10” ở Lịch sử), `text-rose-600→700` (nút xóa lịch sử) | Chỉ đổi màu để đạt tương phản; không đổi logic |
| `game.js` | Chuyển khối giao diện (quests/weekly/profile) sang `game-ui.js` nguyên văn; thêm `LabGame._i` làm cầu nối; `questsHtml`/`weeklyHtml`/`refreshQuests` giữ tên và được ghi đè khi `game-ui.js` nạp | Không đổi tính điểm/XP/chuỗi/huy hiệu; `weeklyView` giữ lại vì `snapshot()` dùng. Test `game` vẫn xanh |
| `ai.js` | `askStream` chuyển sang `ai-stream.js`, gắn qua `hooks.stream`; mã chuyển nguyên văn | Chỉ nạp khi mở khung gia sư; 5 test client gia sư (kể cả ngắt giữa chừng) vẫn xanh |
| `live.js` | Chỉ bỏ dòng cuối tự gọi `App.route()` | Bộ nạp lười đã gọi; giữ lại sẽ dựng hai lần. **Không đổi** `api()`, poll, `L.offset`, luật dừng poll |
| `export.js` | Thêm `ensure()` | Tương thích stub `LabExport` |
| `features.js` | `Object.assign` thay `=`; bỏ dòng tự gọi route; nút “Đấu trực tiếp” nạp `live.js` trước | `=` sẽ xóa các mô-đun lười đã đăng ký |

## 5. Đã kiểm tra / Chưa kiểm tra được

**Đã kiểm tra (lệnh + kết quả thật):** `pnpm typecheck` · `build:spa-css:check` · `topics:check` · `audit:security` · `validate:questions` (0 lỗi) · `coverage:check` · `perf:js` (156,9 KB) đều thoát mã 0; `pnpm test` **150/150**; e2e **152 đạt + 2 bỏ qua theo thiết kế** (+2 test CSP đạt khi chạy riêng trên bản build chặn); `next build` + `next start` + `curl` như mục A; Lighthouse 12.6.1 (`docs/PERF-BASELINE.md`).

**Chưa kiểm tra được:** Upstash/Gemini/Supabase/JWKS thật · đăng nhập Google (và nguồn CSP của nó) · thiết bị iOS/Android thật, in PDF, cài PWA trên máy thật · Live với 3 thiết bị thật · tải thật từ CDN (môi trường kiểm chặn mạng ngoài) · Lighthouse **landing ở giao diện tối** · job e2e trên GitHub Actions. Cách tự làm: `docs/QA-THIET-BI-THAT.md`, `docs/CSP.md` (mục “Kiểm tra thủ công”), `docs/DEPLOY.md` (mục 7).

## 6. Việc chủ dự án phải làm tay
1. Đặt biến môi trường trên Vercel và chạy migration Supabase theo `docs/DEPLOY.md`; thêm tên miền vào Firebase Authorized domains; thay 4 chỗ `labluyen.vercel.app` trong `public/index.html` nếu dùng tên miền riêng.
2. **Duyệt và điền** trang `#/privacy` (kênh liên hệ; tư vấn pháp lý, đặc biệt với người dưới 18 tuổi); quyết định về xóa dữ liệu phía máy chủ, tắt analytics, đồng ý phụ huynh.
3. Làm danh sách `docs/QA-THIET-BI-THAT.md` (~30 phút) và thử đăng nhập Google trước khi bật `CSP_ENFORCE=1`.
4. **Giáo viên bộ môn duyệt** 46 câu nháp trước khi dùng (AI soạn, chưa ai duyệt) và cân bằng vị trí đáp án.

## 7. Rủi ro còn lại và việc chưa làm
- Dữ liệu câu hỏi (~73 KB gzip) vẫn tải đồng bộ; mỗi câu mới làm nặng thêm khởi động. Nạp lười dữ liệu cần e2e bảo vệ và xử lý `bankById` ở khởi động.
- CSP còn `'unsafe-inline'` cho script/style (cần cho chống nháy giao diện và Next); gỡ bằng nonce là việc riêng.
- Thang đo Lighthouse là số phòng thí nghiệm trong sandbox không có mạng ngoài; điểm thật sẽ thấp hơn.
- Ngân hàng lệch (Vật lí 73%; Hóa/Sinh/Anh không dựng được mẫu THPT) — là công việc biên soạn của giáo viên.
- Ngoài phạm vi theo bàn giao (không làm): bảng xếp hạng công khai, lớp học có tài khoản, đồng bộ đám mây, Live mới (WebSocket), đa ngôn ngữ.

# Nhật ký thay đổi — Đợt P7 (M0 → M6)

Phạm vi đã làm: **M0** (baseline + lưới an toàn), **M1** (học thông minh), **M2** (giáo viên & phòng thi), **M3** (game hóa sâu hơn & thẻ ghi nhớ),
**M4** (kế hoạch học + AI nâng cao), **M5** (Live nâng cao), **M6** (CI, rate-limit bền vững, xác thực ID token, README).
> Sửa ở P8: dòng này từng ghi M4–M6 là "chưa làm" dù các mục bên dưới mô tả chúng đã xong. Riêng việc **gỡ `ignoreBuildErrors`** (một phần của M6) chỉ thực sự hoàn tất ở P8 — xem `CHANGELOG-P8.md`.
Mục "Việc chưa làm" ở cuối tệp là danh sách tại thời điểm kết thúc P7; phần đã được xử lý ở P8 được đánh dấu trong `CHANGELOG-P8.md`.

## Số liệu baseline (từ `node scripts/count-questions.mjs`)
- 433 câu / 50 chuyên đề: Vật lí 315, Toán 39, Tiếng Anh 41, Hóa 19, Sinh 19. Loại: trắc nghiệm 221, Đúng/Sai 81, trả lời ngắn 75, kéo-thả 56. Lớp 10: 40, lớp 11: 339, lớp 12: 54.
- 8 đề thi. (Ngân hàng Hóa/Sinh còn mỏng nên mẫu "Cấu trúc THPT" ở Trình tạo đề sẽ báo thiếu câu cho hai môn này — đúng thiết kế: báo thiếu, không lặp câu.)

## M0 — Lưới an toàn
| Tệp | Thao tác | Ghi chú |
|---|---|---|
| `scripts/count-questions.mjs` | tạo | Đếm câu/đề/route/khóa localStorage bằng cách nạp `data*.js` trong `node:vm`. |
| `tests/helpers/*.mjs` | tạo | Nạp `app.js` + `game.js` + mô-đun P7 trong `vm` với DOM giả (Proxy), đồng hồ giả, nạp TS thuần bằng `stripTypeScriptTypes`. |
| `tests/golden/*` | tạo | 433 câu × 2.786 kịch bản chấm điểm lưu ở `grading.json`; `grading.test.mjs` so khớp. **Chấm điểm chưa thay đổi.** |
| `tests/sm2.test.mjs` | tạo | Kiểm tra `lib/analytics/sm2.ts` (qua `importTs`). |
| `package.json` | sửa | Thêm `test` (`node --test "tests/**/*.test.mjs"`) và `count:questions`. |

Chưa làm trong M0: test cho `lib/quiz/schema.ts` (cần `zod`, không có `node_modules`), `safe-fetch.ts`, và phần tính điểm Live (cần tách hàm khỏi `engine.ts` — sẽ làm ở M5 trước khi sửa Live).

## M1 — Học thông minh (chạy hoàn toàn ở máy)
- **Onboarding 3 bước** (lớp → môn trọng tâm → mục tiêu + ngày thi), bỏ qua được, không hỏi lại. Mục "Cá nhân hóa" ở trang Thành tích để sửa. Khóa `labluyen_profile_<uid>`.
- **Bảng "Hôm nay"** ở `#/` cho người đã có dấu vết học: lời chào, vòng mục tiêu ngày, chuỗi ngày, Tiếp tục đề dang dở, Cần ôn (Supabase → số câu đến hạn; không có → số câu sai chưa thuộc), Chuyên đề nên luyện tiếp, đếm ngược kỳ thi, thẻ ghi nhớ đến hạn, nhiệm vụ ngày, tuần này vs tuần trước, lối tắt. Có nút thu gọn phần giới thiệu.
- **Sổ tay lỗi sai `#/mistakes`**: gom tự động từ lịch sử (đồng bộ tăng dần theo mốc thời gian nên không cộng dồn hai lần); đúng 2 lần liên tiếp → "đã thuộc"; lọc môn/lớp/chuyên đề/mức độ/trạng thái; luyện lại câu đang lọc; Hỏi gia sư AI; tạo thẻ ghi nhớ; tab "Đã đánh dấu ⭐". Khóa `labluyen_mistakes_<uid>`.
- **⭐ & ghi chú (≤500 ký tự)** dưới phần giải thích ở luyện tập/kết quả (`study.js` quan sát DOM — không sửa `app.js`). Liên kết "Xem sổ tay lỗi sai" ở trang kết quả. Khóa `labluyen_marks_<uid>`.
- **Sao lưu & khôi phục** trong Thành tích: xuất `labluyen-backup-YYYYMMDD.json` (checksum SHA-256), nhập có kiểm tra kích thước ≤5 MB/schema/checksum/chặn `__proto__`, xem trước, Gộp hoặc Thay thế (xác nhận hai bước), Hoàn tác (bộ nhớ phiên). Không xuất khóa Live, mã ẩn danh, phiên làm bài.

## M2 — Giáo viên & phòng thi
- **Xuất đề có công thức (`export.js`)**: `$…$`, `$$…$$`, `\(…\)`, `\[…\]` render bằng KaTeX khi có `window.katex`; phần còn lại vẫn qua `rich()/esc()`. In/PDF nhúng KaTeX CSS 0.16.11 và chờ CSS/phông (tối đa 4 giây). Word dùng MathML và có cảnh báo. Mất mạng → hành vi cũ + cảnh báo.
- **Trình tạo đề `#/builder`** (3 bước): mẫu Tự do / Cấu trúc THPT (tham khảo, Phụ lục A) / Theo chuyên đề; chọn ngẫu nhiên cân theo chuyên đề (nhóm đoạn văn đi liền); báo thiếu câu; thêm/bỏ/thay/đổi thứ tự (kéo-thả + nút ▲▼); tối đa 4 mã đề (PRNG có hạt giống, ánh xạ lại đáp án, Đúng/Sai xáo ý); bảng đáp án; làm thử; xuất/in từng mã đề; Đấu trực tiếp với đề này; liên kết chia sẻ `#/exam-share/<token>` (chỉ ID câu, validate nghiêm ngặt, ID lạ bị bỏ qua). Mục "Đề của tôi" ở đầu `#/exams`. Khóa `labluyen_custom_exams_<uid>`.
- **Công cụ phòng thi** (nút "Công cụ" ở luyện tập; ở đề thi mặc định tắt, bật trong Cá nhân hóa): máy tính khoa học tự viết (không `eval`), bảng tuần hoàn 118 nguyên tố (`data-elements.js`), bảng hằng số (KaTeX), panel kéo được/bottom-sheet, Esc đóng, nhớ vị trí.

## M3 — Game hóa & thẻ ghi nhớ
- **`game.js`**: nhiệm vụ hằng ngày (3 nhiệm vụ sinh xác định theo ngày+uid; nhận thủ công; +30 XP khi nhận đủ 3), **băng giữ chuỗi** (nhận ở chuỗi 7/14/21…, tối đa 2; lỡ đúng 1 ngày thì tự dùng), **tuần này vs tuần trước**, 4 huy hiệu mới (Nhiệm vụ đều đặn, Dọn sạch sổ tay, Người xây đề, Thợ ôn thẻ), `LabGame.noteEvent/claimQuest/snapshot` (chỉ thêm). Trạng thái cũ nạp được nhờ `load()` trộn với `blank()`.
- **Thẻ ghi nhớ `#/flashcards`**: nguồn từ sổ tay lỗi sai / ý chính Quiz AI / tự tạo (chặn trùng, hỗ trợ KaTeX); SM-2 cục bộ cổng từ `lib/analytics/sm2.ts` (test so khớp trên 20 chuỗi); 4 nút Lại/Khó/Được/Dễ; giới hạn mới 10/ngày và ôn 50/ngày (đổi được); thẻ lật 3D (reduced-motion → cross-fade); Space/1–4; tổng kết; đọc to cho thẻ tiếng Anh (Web Speech, không dùng bộ đọc của `fx-p5.js` vì nó không công khai API).

## Chỗ sửa trong vùng nhạy cảm (file · hàm · lý do)
**`public/app.js`** (79 dòng thay đổi, hành vi chấm điểm/bộ đếm giờ/analytics không đổi — golden M0 vẫn xanh):
- Trước `route()`: thêm `registerCustomExams`, bảng `LAZY`, `loadAsset/loadModules/callHook/needsTodayModule/lazyRoute` — bộ nạp lười theo yêu cầu mục 3.4.
- `route()`: thêm `navKey`, `titles`, bốn `case` mới (`mistakes`, `flashcards`, `builder`, `exam-share`) và nhánh `LAZY`.
- `renderHome()`: một dòng gọi hook `todayPanel` (chỉ khi `needsTodayModule()`).
- `LabApp`: thêm `examById`, `loadModules`, `callHook`, `registerCustomExams` (chỉ thêm).
- `Auth.onChange` + khởi động: gọi `registerCustomExams()` (đề tự tạo phải nằm trong `examById` để luồng làm đề/làm lại đề hiện có dùng được; không có cách ít xâm lấn hơn vì `examById` là Map riêng của `app.js`).

**`public/game.js`**: `blank()`, `load()` (trường mới), `touchStreak()` (băng), `currentStreak()`, `finalize()` (tuần, thông báo băng, bỏ log khi 0 XP), `award()`/`awardLive()` (tiến độ nhiệm vụ + tuần), `renderChip()` (hiện ❄), `renderProfile()` (khối nhiệm vụ/tuần/băng + khe `#p7-profile-slot`), API công khai. Lý do: M3.1 yêu cầu sửa trực tiếp trạng thái game.

**`public/export.js`**: `text()` (KaTeX), `buildHtml` (nhúng CSS), `printPdf` (chờ CSS/phông), `run()` (cảnh báo), `LabExport` (thêm `renderText/buildPaper/stats/downloadWord/slug/printHtml`; `open()` giữ nguyên chữ ký).

**`public/live.js`** (chỉ để nhận đề từ Trình tạo đề; không đổi `api()`, poll, offset, luật dừng poll): `customLive()`, `setupPool()`, `renderHostSetup()` (lựa chọn "Đề của bạn" xuất hiện khi có dữ liệu), `srcLabel`, `live(rest, params)`.

**Khác**: `fx.js` (nạp `study.js` ở luyện tập/làm đề/kết quả/đề thi), `fx-p5.js` (BADGE_INFO cho 4 huy hiệu), `shell.js` (3 trang + 4 hành động trong Ctrl+K), `index.html` (3 mục trong menu "Thêm" và menu di động), `sw.js` (PRECACHE + `stamp:sw`).

## Tệp mới
`public/p7.js` (lõi), `today.js`, `mistakes.js`, `study.js`, `backup.js`, `builder.js`, `tools.js`, `data-elements.js`, `cards.js`, `p7.css`; `tests/**`; `scripts/count-questions.mjs`; `docs/CHANGELOG-P7.md`, `docs/KIEM-TRA-TAY.md`.
Không tệp mới nào nằm trong `index.html` (thứ tự nạp script không đổi); tất cả nạp lười.

**Ngân sách JS nạp ban đầu — VƯỢT mục tiêu (~3 KB gzip), cần biết:** đo thật so với bản P1–P6, phần tăng ở các tệp nạp đồng bộ là `app.js` +1,7 KB gzip (bộ nạp lười + route — đúng phần được phép), nhưng `game.js` +5,4 KB gzip (nhiệm vụ, băng, tuần, huy hiệu mới và HTML của chúng), `export.js` +1,6 KB, `live.js` +0,4 KB, `shell.js` +0,3 KB, `fx.js` +0,2 KB → tổng ≈ **+9,6 KB gzip**. Phần lớn đến từ việc M3.1 yêu cầu sửa `game.js` (nạp đồng bộ). Cách giảm nếu cần: chuyển `questsHtml/weeklyHtml` và hằng số danh mục nhiệm vụ sang một mô-đun nạp lười (giữ logic điểm/chuỗi trong `game.js`), ước tính giảm ~3 KB gzip. Chưa làm vì sẽ phải thêm một điểm móc nữa vào `game.js`; hãy cho mình biết nếu muốn.

## Đã kiểm tra
- `node --check public/*.js` — tất cả đạt.
- `node --test "tests/**/*.test.mjs"` — **54 test đạt** (golden chấm điểm; SM-2; game: trạng thái cũ, băng giữ chuỗi 4+ tình huống kể cả DST/năm nhuận, nhiệm vụ không double-award; sổ tay lỗi sai; sao lưu/khôi phục + tệp độc; xuất đề KaTeX/XSS (dùng KaTeX giả); trình tạo đề (22 câu → 4 mã đề → 10 điểm, mọi câu trong ngân hàng xáo rồi chấm đúng 100%, liên kết chia sẻ); máy tính (≥30 biểu thức); thẻ ghi nhớ; kiểm tra khói dựng giao diện).
- `node scripts/audit-security.mjs` — đạt.
- `node scripts/stamp-sw.mjs` — đã đóng dấu (49/49 tệp).

## Chưa kiểm tra được (và cách tự kiểm)
- **Trình duyệt thật**: không có trình duyệt/DOM thật ở môi trường này. Toàn bộ giao diện P7 (bố cục, sáng/tối, 360/768/1280 px, focus, kéo-thả, panel Công cụ, thẻ lật) **chưa được nhìn thấy**; chỉ có kiểm tra khói bằng DOM giả. Làm theo `docs/KIEM-TRA-TAY.md`.
- **KaTeX thật**: test dùng KaTeX giả; cần in thử đề Toán ra PDF khi có mạng.
- **`pnpm install`, `build:spa-css:check`, `tsc --noEmit`, `next build`, Lighthouse**: không có `node_modules`/mạng. Mình không đổi `package.json` ngoài hai script, không đổi lockfile, không thêm phụ thuộc. Mình **không dùng class Tailwind mới**: mọi kiểu dáng mới nằm trong `public/p7.css`; các class Tailwind dùng thêm trong `game.js` đã được đối chiếu có sẵn trong `tw.css` (kiểm bằng grep).
- Font Awesome subset không có biểu tượng mới nên module P7 dùng SVG nội tuyến.
- Quiz AI/Redis/Supabase thật: không chạm tới.

## Rủi ro hồi quy còn lại
- `renderProfile()` và `finalize()` là vùng chạm nhiều nhất: kiểm tra overlay lên cấp/huy hiệu (P5) và heatmap trong Thành tích.
- Lớp quan sát DOM của `study.js` phụ thuộc cấu trúc `.explain-box`, `#timer-pill`, `.timer-pill`, bộ lọc `aria-label="Bộ lọc đề thi"`; đổi markup ở các chỗ đó sẽ làm ⭐/ghi chú/nút Công cụ/“Đề của tôi” không hiện (app vẫn chạy).
- "Hỏi gia sư AI" từ sổ tay dùng `openAiChat` có sẵn; ngữ cảnh gửi AI ghi "Chưa trả lời" cho đáp án của bạn vì `ctx` của sổ tay không có câu trả lời (AI vẫn có đáp án đúng).
- Bài luyện từ sổ tay có `practice.mistakes = true`; liên kết "Luyện lại" trên trang kết quả được `study.js` đổi về `#/mistakes`.
- Đề tùy chỉnh sắp câu theo dạng như mọi đề (hàm sắp xếp có sẵn của `app.js`), nên thứ tự bạn chọn chỉ giữ trong từng dạng khi làm trực tiếp; bản in dùng đúng thứ tự mã đề.
- Băng giữ chuỗi: `currentStreak()` coi chuỗi còn sống khi lỡ đúng 1 ngày và còn băng (để chip không hiện 0 trước khi học).

## M4 — AI nâng cao
**Kế hoạch học `#/plan`** (`public/plan.js`, nạp lười; có trong menu “Thêm”, hamburger và Ctrl+K “Kế hoạch học” / “Hôm nay làm gì?”)
- Bộ lập kế hoạch **theo luật** là hàm thuần `buildPlan` (cùng đầu vào → cùng đầu ra): chia 7/14/30 ngày hoặc đến ngày thi (≤60, dừng trước ngày thi); chuyên đề yếu (<60% và ≥3 câu) được ưu tiên, xen kẽ các môn, ~6 ngày một đề thi thử, ngày cuối nhẹ; chỉ tạo nhiệm vụ cho chuyên đề **có trong ngân hàng**; số câu không vượt số câu của chuyên đề; ngân sách phút/ngày được tôn trọng (trừ ngày đề thi).
- Nhiệm vụ có liên kết thật (`#/practice/<môn>/<lớp>/<chuyên đề>`, `#/review`, `#/mistakes`, `#/flashcards`, `#/exams`), tự đánh dấu xong khi phát hiện hành động trong lịch sử/thẻ ghi nhớ, có tick tay, dời sang ngày kế tiếp, bỏ, tạo lại (xác nhận), vòng tiến độ tuần, nút “Hôm nay làm gì”. Thẻ “Kế hoạch hôm nay” hiện ở bảng Hôm nay (chỉ nạp `plan.js` khi đã có kế hoạch).
- **Lớp AI tùy chọn** `POST /api/ai-plan` (`app/api/ai-plan/route.ts`, `lib/ai/plan.ts`, `lib/ai/plan-core.ts`, `lib/ai/topics.generated.ts`): client chỉ gửi số liệu tổng hợp (không thông tin cá nhân); server zod-validate, chỉ nhận tên chuyên đề nằm trong danh sách do server nạp (sinh từ ngân hàng câu hỏi bằng `scripts/build-topics.mjs`, có `--check` trong test/CI); gọi Gemini bằng hàm mới `askGeminiJson` (JSON mode); đầu ra bị làm sạch (loại nhiệm vụ lạ, cắt độ dài, bỏ URL/HTML); luôn trả 200 `{source:"ai"}` hoặc `{source:"rules"}`; client kiểm tra lại lần nữa (`mergeAiPlan`) trước khi dùng. Giới hạn 30 lần/phút/IP.
**Gia sư AI nâng cao** (`lib/ai/tutor-core.ts`, `lib/ai/gemini.ts`, `app/api/ai-explain/route.ts`, `public/ai.js`, `public/tutor.js`)
- Mức giải thích `level: basic|normal|deep` (UI: Đơn giản — “như lớp 8” / Chuẩn / Chuyên sâu, nhớ trong `labluyen_tutor`), `suggest:true` → `suggestions[]` (≤3 × ≤60 ký tự; model không trả thì không có gì — client không bịa), `stream:true` → SSE (`delta` … `done` | `error`). **Client cũ không gửi các trường này nhận đúng phản hồi như trước** (prompt giống hệt khi `level` thiếu/`normal` và không `suggest`).
- Streaming: server giữ lại phần đuôi để dòng “GỢI Ý:” không bao giờ rò ra luồng; client hiển thị dần bằng `textContent` (không HTML), tự rơi về không-stream khi luồng ngắt/không có `done`/im lặng >20 s (trừ lỗi hết hạn mức/thiếu khóa); ghi analytics ở cuối luồng; không cache.
- Không sửa `app.js` cho tutor: `tutor.js` quan sát DOM của khung chat (`#chat-log`, `#chat-suggestions`) và được `ai.js` nạp lười khi bấm `[data-action="ask-ai"]`.

## M5 — Live nâng cao (tất cả opt-in khi tạo phòng)
- **`lib/live/scoring.ts` (mới, thuần, có test)**: công thức điểm tách khỏi `engine.ts` **trước** khi sửa; test đối chiếu công thức gốc trên 1152 tổ hợp đầu vào (tốc độ × thời gian × chuỗi × đúng/sai).
- **Câu Đúng/Sai (`kind:"judge"`)**: A=Đúng, B=Sai; mỗi ý của câu Đúng/Sai trong ngân hàng thành một câu (tối đa ≈40% số câu, chọn ở bước 2 của Host setup). Máy chủ từ chối `C/D` cho câu judge **trước khi ghi nhận đáp án**; `counts` chỉ có cột tồn tại.
- **Quyền trợ giúp** (`action:"powerup"`): Nhân đôi (chỉ nhân khi đúng), 50:50 (máy chủ chọn 2 đáp án sai, chỉ trả riêng trong `me.hidden`; chọn đáp án bị ẩn → 400; không dùng được ở câu judge và **không tốn quyền**), Khiên (giữ chuỗi khi sai). Mỗi người 1 lần/loại/trận. *Khác với đề bài một chút:* thay vì lưu `used` trong `Player` (đọc-sửa-ghi dễ mất cập nhật khi người chơi vừa dùng quyền vừa trả lời), mình dùng `HSETNX` nguyên tử trên khóa `live:<mã>:used` và `live:<mã>:pu:<câu>` — idempotent theo câu, không race; `me.used/armed/hidden` suy ra từ đó.
- **Chế độ đội** 2–4: người chơi chọn đội ở sảnh (hoặc được xếp vào đội ít người nhất), đổi đội chỉ khi ở sảnh; `teamBoard` = điểm **trung bình** (ghi rõ trên UI), có hạng đội ở màn reveal/kết thúc; nhãn đội có tên chữ (không chỉ màu).
- **Cảm xúc nổi** (`action:"react"`): 4 emoji cố định, 1 lần/1,5 giây, tối đa 10 lần/câu (hàm thuần `nextReaction`), chỉ host nhận `reactions:[{emoji,count}]` từ mốc `since`; reduced-motion hiện chip tĩnh thay vì bay.
- **Giảm polling**: bộ đếm phiên bản `live:<mã>:ver` (tăng ở join/team/start/next/end/answer/powerup); `GET ?v=` khớp → `{unchanged:true, serverNow}` (không tải danh sách người chơi); mã phiên bản có thêm cờ thời gian để việc qua hạn giờ vẫn được phát hiện; chu kỳ poll thích ứng (sảnh 3 s, câu hỏi 1 s và hỏi ngay khi hết giờ, reveal 1,5 s, tab ẩn thưa hơn, jitter ±8%). Luật dừng poll khi `finished`, `L.offset`, đếm ngược: không đổi.
- Client cũ: không gửi `options`/`kind`/`v` → hành vi y như trước (có test “client cũ chơi trọn trận” và “phòng cũ trong Redis không có `options`”).

## M6 — Chất lượng, bảo mật, tài liệu
- **CI** `.github/workflows/ci.yml` (Node 22, pnpm cache): `install --frozen-lockfile` → `build:spa-css:check` → `topics:check` → `audit:security` → `typecheck` → `test` → `build`. Script mới: `typecheck`, `topics:build`, `topics:check`; `build` chạy thêm `build-topics`.
- **Giới hạn tần suất bền vững**: `lib/analytics/rate-limit.ts` dùng Upstash (`@upstash/ratelimit`, đã có) khi có biến Redis, rơi về bộ nhớ khi không có/lỗi/chậm >1,5 s; lõi thuần `rate-limit-core.ts` được test cả hai nhánh. Áp cho `/api/generate-quiz` (thay limiter riêng trong file route), `/api/ai-explain`, `/api/ai-plan`, `/api/analytics/*`, `/api/admin/analytics/*`. **`enforceRateLimit` giờ là hàm bất đồng bộ** — mọi nơi gọi đã thêm `await`.
- **Xác minh Firebase ID token (tùy chọn)**: `lib/analytics/firebase-token.ts` (RS256 bằng `crypto.subtle`, không thêm gói; từ chối sai chữ ký/hết hạn/sai `aud`/`iss`/`alg`≠RS256/`kid` lạ/token rác) + `lib/analytics/identity.ts` (JWKS của Google, cache theo `max-age`). Client đã đăng nhập gửi `Authorization: Bearer …` (`auth.js: getIdToken`, `analytics.js`, `ai.js`). Token hợp lệ nhưng `user_id` khai báo là uid của người khác → 403; thiếu/sai token → vẫn chạy như khách “chưa xác thực” (`identify` trả `verified`). Cần `FIREBASE_PROJECT_ID`. Không có migration (nên chưa lưu cờ vào DB).
- **Không gỡ `ignoreBuildErrors`**: môi trường này không có `node_modules` nên không chạy được `tsc --noEmit`; theo yêu cầu đề, cờ được giữ nguyên. CI đã có bước `typecheck` để bạn tự gỡ cờ khi nó xanh.
- Tài liệu: README (số liệu thật 433 câu/8 đề, kiến trúc, route, khóa localStorage, lệnh, hạn chế), `.env.example` (bảng biến ↔ tính năng), `docs/KIEM-TRA-TAY.md` (checklist M4–M6), tệp này. Test mới cho `safe-fetch.ts` (chặn IP private/loopback/link-local, redirect, SSRF) — bù phần M0 còn thiếu.

## Chỗ sửa trong vùng nhạy cảm — bổ sung M4–M6
| Tệp · hàm | Lý do | Vì sao không ít xâm lấn hơn |
| :--- | :--- | :--- |
| `lib/live/engine.ts` · `createRoom`, `joinRoom`, `submitAnswer`, `getState`, `hostAction`; thêm `setTeam`, `usePowerup`, `sendReaction`, `bump` | Tùy chọn phòng, judge, quyền trợ giúp, đội, reactions, phiên bản | Đây là nơi duy nhất giữ trạng thái phòng. Công thức điểm không đổi (chuyển sang `scoring.ts`, có test đối chiếu). `submitAnswer` nay nạp câu hỏi **trước** khi ghi nhận để từ chối đáp án không hợp lệ (judge/50:50) mà không “đốt” lượt trả lời. |
| `app/api/live/route.ts` | Thêm 3 action + `?v=&since=` | Hợp đồng API; các action cũ giữ nguyên |
| `public/live.js` · setup, `tile/tiles`, màn host/người chơi, `poll`, `onState`, `patch`, handler | UI tùy chọn mới + poll theo phiên bản | Thêm thuần: luật dừng poll, `L.offset`, đếm ngược không đổi; `api()` không đổi |
| `public/app.js` · `route()` | Thêm route `plan` (LAZY, navKey, titles, case) | Đúng chỗ sửa được phép ở mức router |
| `public/ai.js` · `ask` | Tùy chọn level/suggest/stream (mặc định tắt) + header Bearer | `AITutor.ask` là điểm duy nhất gọi `/api/ai-explain`; app.js không đổi |
| `public/analytics.js` · `post/get`; `public/auth.js` · `getIdToken` | Gửi Firebase ID token | Chỉ thêm header khi đã đăng nhập; không đổi payload/luồng theo dõi |
| `public/sw.js` | PRECACHE thêm `plan.js`, `tutor.js`; `NEVER_CACHE` thêm `ai-plan` | Hợp đồng PWA |

## Đã kiểm tra (M4–M6) — lệnh + kết quả thật
- `node --check` cho **mọi** `public/*.js` — đạt.
- Cú pháp mọi tệp `.ts` trong `app/` và `lib/` (loại kiểu bằng `module.stripTypeScriptTypes`) — đạt. **Đây không phải kiểm tra kiểu.**
- `npm test` (= `node --test "tests/**/*.test.mjs"`) — **126 test đạt, 0 lỗi** (tổng cả M0–M6); phần mới của M4–M6 gồm: kế hoạch (11), lõi AI/gia sư (11), client gia sư streaming (5, kể cả ngắt giữa chừng và máy chủ cũ), điểm Live (11), **engine Live trên Redis giả trong bộ nhớ** (13: client cũ chơi trọn trận, judge, nhân đôi/50:50/khiên, không lộ `hidden`, đội trung bình, reactions, phiên bản/unchanged, phòng cũ), giao diện Live với DOM giả (7), rate-limit hai nhánh (4), JWT (4), SSRF/safe-fetch (5).
- `node scripts/audit-security.mjs` — đạt. `node scripts/build-topics.mjs --check` — đạt.
- Đo gzip JS nạp đồng bộ so với M3: `live.js` +4,6 KB, `ai.js` +2,1 KB, `auth.js` +0,13 KB, `analytics.js` +0,14 KB, `shell.js` +0,08 KB, `app.js` +0,03 KB → **≈ +7 KB gzip, vượt mục tiêu ~3 KB**. Cách giảm: tách UI Live nâng cao (judge/đội/quyền trợ giúp/reactions ≈ 3 KB) và `askStream` (≈ 1,3 KB) sang tệp nạp lười; chưa làm vì cần thêm điểm móc vào `live.js`/`ai.js` — nói mình nếu muốn.

## Chưa kiểm tra được (M4–M6) và cách tự kiểm
- **`tsc --noEmit` / `next build` / `pnpm build:spa-css:check` / Lighthouse**: không có `node_modules`, không có mạng. Mã TS mới đã được soát bằng mắt (kiểu `Duration`, `hmget`, generator…) nhưng **có thể còn lỗi kiểu**; chạy `pnpm typecheck` (CI cũng chạy). `ignoreBuildErrors` vì thế vẫn bật.
- **Upstash Redis thật**: engine được test trên Redis giả mô phỏng các lệnh dùng (`hsetnx`, `hmget` trả `null` khi thiếu field, `rpush/ltrim/lrange`, pipeline). Khác biệt có thể có ở cách Upstash tuần tự hóa/giải tuần tự (số/chuỗi/mảng). Tự kiểm: tạo phòng bật cả 4 tùy chọn, 3 tab (host + 2 người) chạy 3 câu, bật/tắt từng tùy chọn.
- **Gemini thật** (`/api/ai-explain` stream/level/suggest, `/api/ai-plan`): chưa gọi; định dạng SSE của Gemini (`streamGenerateContent?alt=sse`) viết theo tài liệu. Tự kiểm: đặt `GEMINI_API_KEY`, mở khung chat, đổi mức, xem chữ hiện dần và chip gợi ý; bấm “Viết lại kế hoạch bằng AI”.
- **JWKS thật của Google**: chữ ký được test bằng cặp khóa RSA sinh tại chỗ; việc tải JWKS thật chưa chạy.
- **Trình duyệt thật**: toàn bộ giao diện mới (Live, kế hoạch, tutor) mới được kiểm bằng DOM giả; **chưa nhìn thấy** bố cục, sáng/tối, 360/768/1280 px, focus, animation reactions.
- `class` Tailwind mới: không dùng (CSS nằm ở `p7.css`/`live.css`).

## Rủi ro hồi quy còn lại
- `engine.ts`: đọc câu hỏi trước khi ghi đáp án trong `submitAnswer` (thêm 0 lệnh Redis nhưng đổi thứ tự); `getState` có thêm lệnh `GET ver` trong pipeline.
- Một cửa sổ cực hẹp: nếu hai request `powerup` trùng lặp đến cùng lúc và người chơi trả lời ngay trong vài mili-giây giữa lúc “đã claim” và “đã ghi hiệu lực”, quyền bị tiêu mà không áp dụng. Gần như không xảy ra do UI khóa nút.
- Hạn mức Live `powerup/react/team` dùng limiter riêng của engine (Redis bắt buộc như các action Live khác).
- `enforceRateLimit` bất đồng bộ: mọi route mới viết sau này phải `await`.
- `tutor.js` phụ thuộc id `#chat-log`, `#chat-suggestions`, class `.typing` của khung chat.

## Việc chưa làm
Gỡ `ignoreBuildErrors` (cần `tsc`); lưu cờ “đã xác thực” vào DB (cần migration); tách lười UI Live nâng cao để giảm JS nạp đầu; kiểm thử trình duyệt thật/Redis thật; những mục ngoài phạm vi (bảng xếp hạng công khai, lớp học có tài khoản, đồng bộ đám mây, đa ngôn ngữ, WebSocket). Tham số “kéo-thả” ở trình tạo đề vẫn chưa có phương án cảm ứng riêng (cảm ứng dùng nút ▲▼).

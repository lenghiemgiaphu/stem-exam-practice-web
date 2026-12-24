# Số liệu hiệu năng — P7 → P8

> **Cập nhật 24/12/2026:** các số trong tài liệu này đo ở P8, trước khi có `sync.js`, `layout.js` và `personalize.js`. JS đồng bộ hiện là **190,5 KB** gzip (`pnpm perf:js`). Điểm Lighthouse bên dưới **chưa được đo lại** trên mã hiện tại.

Mọi số trong tệp này **do công cụ đo thật** trong đợt P8, không ước lượng. Nếu bạn đo lại ở máy của mình, số tuyệt đối sẽ khác (xem “Giới hạn”), nhưng chiều hướng trước/sau phải giống.

## 1. JS đồng bộ (gzip -9) — lệnh: `pnpm perf:js`

| Mốc | JS đồng bộ gzip | Ghi chú |
|---|---|---|
| P7 (đầu P8) | **217,8 KB** | `node scripts/measure-js.mjs` (handoff ghi 216,3 KB bằng Python — lệch do bộ nén) |
| Sau B.1 (nạp lười `features`, `live`, `about`, `export`) | 161,4 KB | `boot.js` +1,1 KB |
| Sau B.2 (tách `game-ui.js`) | 157,7 KB | |
| Sau B.3 (tách `ai-stream.js`) | **156,9 KB** | ngân sách ≤ 200 KB ✓, mục tiêu mở rộng ≤ 160 KB ✓ |

Trong 156,9 KB: dữ liệu câu hỏi `data*.js` ≈ 72,6 KB, mã ứng dụng ≈ 84,3 KB. Dữ liệu câu hỏi **chưa** được nạp lười (xem “Rủi ro còn lại” trong `CHANGELOG-P8.md`).

## 2. Lighthouse 12.6.1 — SPA `/index.html`

Trung vị của 3 lần chạy mỗi ô; điểm = Performance / Accessibility.

| Cấu hình | P7 | P8 | LCP P7 → P8 | TBT P7 → P8 | CLS P7 → P8 |
|---|---|---|---|---|---|
| Mobile · sáng | 60 / 96 | **89 / 96** | 3,50 s → 3,34 s | 228 → 94 ms | 0,560 → **0,012** |
| Mobile · tối | 56 / 96 | **86 / 96** | 3,67 s → 3,37 s | 382 → 205 ms | 0,560 → **0,012** |
| Desktop · sáng | 85 / 93 | **98 / 96** | 0,84 s → 0,78 s | 23 → 2 ms | 0,250 → **0,008** |
| Desktop · tối | 86 / 96 | **99 / 96** | 0,81 s → 0,79 s | 17 → 0 ms | 0,250 → **0,007** |

Dung lượng truyền tải (sáng, mobile): 308 KB → 252 KB.

Nguồn lớn nhất của cải thiện là **CLS**, không phải dung lượng JS: khi `#view` còn rỗng, footer nằm ngay dưới header trong khung nhìn đầu tiên rồi bị đẩy xuống ~6000 px (điểm CLS 0,537 riêng footer). Sửa bằng một dòng CSS `#view:empty { min-height: 100vh }` trong `style.css`.

## 3. Lighthouse — landing React `/` (không đổi trong P8)

| Cấu hình | Performance / Accessibility | CLS |
|---|---|---|
| Desktop · sáng | 100 / 97 | 0 |
| Mobile · sáng | 91 / 97 | 0 |

Chưa đo landing ở giao diện tối (landing dựa vào `prefers-color-scheme`/`labluyen_theme`; công cụ đo cần một phương án riêng). Phông trong lần đo landing là phông cục bộ (xem “Giới hạn”).

## 4. Cách đo lại

```bash
pnpm install --frozen-lockfile && pnpm build && pnpm start        # cổng 3000
npx lighthouse http://localhost:3000/index.html --only-categories=performance,accessibility --preset=desktop
npx lighthouse http://localhost:3000/index.html --only-categories=performance,accessibility           # mobile
pnpm perf:js                                                       # ngân sách JS đồng bộ
```
Giao diện tối: mở DevTools → Rendering → “Emulate CSS prefers-color-scheme: dark”, hoặc đặt `localStorage.labluyen_theme = "dark"` trước khi đo.
Lấy trung vị của ≥ 3 lần chạy.

## 5. Giới hạn của các số này (đọc trước khi trích dẫn)

- Môi trường đo là sandbox **không có mạng ra ngoài**: KaTeX (jsdelivr), Firebase SDK (gstatic) và Google Fonts bị chặn, nên script đồng bộ ngoài thất bại nhanh. Ngoài đời thật các script này tốn thêm thời gian ⇒ điểm tuyệt đối thật sẽ **thấp hơn**; so sánh P7 và P8 vẫn công bằng vì cùng điều kiện.
- Cả hai bản được phục vụ bằng cùng một server tĩnh có gzip (mức 6), không phải Vercel; header cache và HTTP/2 khác.
- Chromium 131 (gói `@sparticuz/chromium`), mô phỏng điều tiết mặc định của Lighthouse (mobile: Slow 4G + CPU ×4).
- Giao diện tối của SPA được đặt bằng `localStorage.labluyen_theme = "dark"` (cờ `--blink-settings` không có tác dụng trong môi trường đo).
- Đây là số phòng thí nghiệm, không phải dữ liệu người dùng thật (RUM).

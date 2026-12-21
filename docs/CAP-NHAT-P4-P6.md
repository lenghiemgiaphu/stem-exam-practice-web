# Ghi chú vận hành sau P4 → P6

## Build
| Lệnh | Việc làm |
|---|---|
| `pnpm build` | Biên dịch `public/tw.css` → đóng dấu phiên bản `public/sw.js` → `next build` |
| `pnpm build:spa-css` | Chỉ biên dịch Tailwind cho SPA (`styles/spa.css` → `public/tw.css`) |
| `pnpm build:spa-css:check` | Quét thử, in số tệp/ứng viên, không ghi tệp |
| `pnpm stamp:sw` | Đóng dấu lại `VERSION` trong `public/sw.js` (theo nội dung các tệp trong `PRECACHE`) |

`tw.css`, `fa.css`, `fa/*.woff2` và `sw.js` đã được commit sẵn: triển khai không có bước build vẫn chạy được; có bước build thì chúng được sinh lại.

## Quy tắc Tailwind (quan trọng)
- Class chỉ được sinh ra nếu **xuất hiện nguyên văn** trong `public/*.js` hoặc `public/index.html`. Viết `bg-rose-100`, **không** nối chuỗi `bg-${c}-100`.
- Class chỉ có lúc chạy (nối chuỗi không tránh được): thêm vào `styles/spa-safelist.txt`.
- Bảng màu v3 giữ trong `styles/spa-v3-colors.css` (v4 đổi sang oklch nên sẽ lệch tông nếu bỏ). Một số thang đo v3 được bù trong `styles/spa.css` (shadow-sm, rounded-sm, blur-sm, viền mặc định, ring, outline-none, font-mono).
- `tw.css` KHÔNG dùng `@layer` và phải đứng **cuối `<head>`** — đúng thứ tự của Tailwind Play CDN cũ (đã đo). Đừng đổi thành `@import "tailwindcss"` mặc định.
- Đã biết: tiêu đề có `leading-[…]` đi cùng `sm:text-5xl` nay dùng đúng `line-height` đã khai báo (v3 để `text-5xl` ghi đè về 1) → hero cao hơn ~19px.

## Font Awesome
Chỉ có các biểu tượng đang dùng. Thêm biểu tượng mới → chạy `python3 scripts/build-fa-subset.py <thư mục fontawesome-free>` (xem đầu tệp).

## PWA
- Service worker chỉ đăng ký ở https (không phải localhost). Thử cục bộ: `localStorage.setItem("labluyen_sw","1")` rồi tải lại.
- `sw.js` cache-first cho tệp tĩnh, network-first cho `/api/*` GET, **không bao giờ cache** `/api/live`, `/api/ai-explain`, `/api/admin`, `/api/generate-quiz`, `/api/analytics`.
- Thêm tệp tĩnh mới cần dùng offline → thêm vào mảng `PRECACHE` trong `sw.js`.
- Banner cài đặt: tối đa 1 lần / 7 ngày (`labluyen_install_prompt`).

## Header bảo mật (`next.config.mjs`)
- `Content-Security-Policy-Report-Only` là bản đầy đủ: xem Console để chỉnh danh sách rồi đổi tên thành `Content-Security-Policy`.
- `frame-ancestors 'self'` đang được **thực thi**. Nếu cần nhúng trang vào nơi khác (ví dụ khung xem trước của v0), đặt biến môi trường `CSP_FRAME_ANCESTORS="'self' https://v0.app https://*.vusercontent.net"`.
- Canonical/OG mặc định `https://labluyen.vercel.app` (biến `NEXT_PUBLIC_SITE_URL` cho phần Next; `public/index.html` là HTML tĩnh nên cần sửa tay nếu đổi tên miền).

## Admin /admin/analytics
Biểu đồ vẽ bằng SVG thuần (`app/admin/analytics/charts.tsx`), không dùng recharts vì chưa có trong `pnpm-lock.yaml` (thêm sẽ làm `pnpm install --frozen-lockfile` lỗi).

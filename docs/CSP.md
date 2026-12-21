# Chính sách bảo mật nội dung (CSP)

## Trạng thái

| Chế độ | Cách bật | Hành vi |
|---|---|---|
| **Mặc định** | không cần làm gì | Header `Content-Security-Policy-Report-Only` (đầy đủ chỉ thị, **không chặn gì**, chỉ báo ở Console) + một header thực thi chỉ gồm `frame-ancestors` (chống nhúng khung). |
| **Chặn thật** | đặt biến môi trường `CSP_ENFORCE=1` (cả lúc build lẫn lúc chạy; trên Vercel biến môi trường có ở cả hai) rồi triển khai lại | Một header `Content-Security-Policy` đầy đủ, bỏ Report-Only. Trình duyệt **chặn** mọi nguồn ngoài danh sách. |

Chỉ giá trị đúng `1` mới bật chặn (`true`, `0`, để trống đều giữ chế độ mặc định). Cấu hình nằm ở `next.config.mjs`, có test ở `tests/csp.test.mjs`.

**Không bật mặc định.** Hãy bật thử trên một bản xem trước (Preview Deployment) và làm đủ mục “Kiểm tra thủ công” bên dưới trước khi bật cho bản chính.

## Nguồn bên ngoài thực sự được dùng (quét mã nguồn ở P8)

| Nguồn | Dùng cho | Chỉ thị CSP |
|---|---|---|
| `cdn.jsdelivr.net` | KaTeX (công thức) — script, CSS, phông; cả cửa sổ in/xuất đề | `script-src`, `style-src`, `font-src` |
| `www.gstatic.com` | Firebase SDK (script đồng bộ trong `index.html`) | `script-src` |
| `apis.google.com` | Firebase Auth nạp `gapi` khi đăng nhập bằng cửa sổ (popup) | `script-src` |
| `fonts.googleapis.com`, `fonts.gstatic.com` | Phông chữ (landing dùng `next/font`; SPA nạp CSS phông) | `style-src`, `font-src` |
| `*.googleapis.com` (`identitytoolkit`, `securetoken`…) | API của Firebase Auth | `connect-src` |
| `*.firebaseapp.com` (đúng `authDomain` của bạn) | Khung ẩn và trang xử lý đăng nhập | `connect-src`, `frame-src` |
| `accounts.google.com` | Cửa sổ đăng nhập Google | `frame-src` |
| `va.vercel-scripts.com`, `vitals.vercel-insights.com` | Vercel Web Analytics (chỉ ở trang landing `/`) | `script-src`, `connect-src` |
| `https:` (mọi nguồn HTTPS) | Ảnh đại diện Google, ảnh trong Quiz AI | `img-src` |

Trình duyệt **không** gọi trực tiếp Supabase, Gemini/AI Gateway hay Upstash: các lời gọi này đi qua `/api/*` (cùng nguồn) nên không cần liệt kê.

### Đã gỡ khỏi chính sách so với bản P7 (không có trong mã)
- `https://www.googletagmanager.com` — không có thẻ Google Tag Manager/Analytics nào trong mã.
- `https://*.supabase.co` ở `connect-src` — trình duyệt không gọi Supabase.

### Đã bổ sung (bản P7 còn thiếu — bật chặn nguyên trạng sẽ làm hỏng đăng nhập Google)
- `frame-src https://*.firebaseapp.com https://accounts.google.com`
- `script-src … https://apis.google.com`

## Chính sách đề xuất (đang nằm trong `next.config.mjs`)

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://www.gstatic.com https://apis.google.com https://va.vercel-scripts.com;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net;
font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net;
img-src 'self' data: blob: https:;
connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com https://vitals.vercel-insights.com https://va.vercel-scripts.com;
frame-src https://*.firebaseapp.com https://accounts.google.com;
worker-src 'self'; manifest-src 'self'; media-src 'self' blob:;
object-src 'none'; base-uri 'self'; form-action 'self';
frame-ancestors 'self'
```
`frame-ancestors` lấy từ biến `CSP_FRAME_ANCESTORS` nếu bạn muốn cho phép nhúng từ miền khác (ví dụ trang của nhà trường).

### Điểm yếu còn lại (cần biết)
- `script-src` còn **`'unsafe-inline'`**: cần cho (a) đoạn khởi tạo giao diện sáng/tối chạy trước khi vẽ trang (chống nháy), (b) các script inline của Next.js. Gỡ được bằng nonce/hash nhưng yêu cầu đổi cách phát hành `index.html` — chưa làm ở P8. `unsafe-eval` **không** được cấp và mã của dự án không dùng `eval`/`new Function`.
- `style-src 'unsafe-inline'`: do thuộc tính `style=""` sinh bằng JS.
- `img-src https:` rộng hơn mức tối thiểu (để hiển thị ảnh đại diện/ảnh ở Quiz AI).

## Đã kiểm tra gì ở P8

Có kiểm: bản build với `CSP_ENFORCE=1`, chạy Chromium thật, duyệt 13 route SPA (sáng/tối) và landing — **không có vi phạm CSP nào do chính ứng dụng gây ra** (`e2e/csp.spec.mjs`, bật bằng `E2E_CSP=1`).

**Chưa kiểm** (môi trường kiểm không có mạng ra ngoài, nên các host ngoài bị chặn ở tầng mạng chứ không phải bởi CSP): việc tải thật từ jsDelivr/gstatic/Google, và **đăng nhập Google bằng popup**. Danh sách `apis.google.com` + `frame-src` ở trên dựa trên cách Firebase Auth hoạt động chứ chưa được chạy thử.

## Kiểm tra thủ công trước khi bật chặn (trên Preview, ~10 phút)

1. Đặt `CSP_ENFORCE=1` cho môi trường Preview, triển khai lại.
2. Mở `/index.html`, bật DevTools → Console. Duyệt: Trang chủ, Ngân hàng (có công thức), Thống kê, Live, Quiz AI, Thành tích. **Không được có dòng “Refused to …” / “violates the following Content Security Policy”.**
3. **Đăng nhập Google** bằng popup (cả máy tính và điện thoại). Nếu hỏng, xem Console: host bị chặn cho biết cần thêm vào chỉ thị nào.
4. Làm một đề Toán và bấm “Xuất đề → In/PDF”: công thức KaTeX phải hiển thị trong cửa sổ in.
5. Mở landing `/` và kiểm tra Network có tải được `va.vercel-scripts.com`.
6. Nếu có vấn đề: bỏ biến `CSP_ENFORCE` (hoặc đặt `0`) và triển khai lại — quay về chế độ Report-Only ngay.

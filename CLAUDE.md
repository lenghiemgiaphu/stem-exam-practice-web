# LabLuyen — hướng dẫn cho Claude Code

Web luyện thi THPT. Người dùng gồm học sinh dưới 18 tuổi. Trả lời bằng tiếng Việt.

## Luật cứng
1. KHÔNG `git push`, tạo tag/release/PR trên remote (hook `.claude/hooks/block-push.mjs` cũng chặn).
   Xong một nhóm thay đổi ĐÃ KIỂM CHỨNG: tóm tắt, rồi in đúng 2–3 dòng lệnh (`git add <file cụ thể>`,
   `git commit -m "type(scope): …"`, `git push …`) để chủ dự án tự chạy.
2. KHÔNG bịa số người dùng, Lighthouse hay kết quả thử nghiệm. Mỗi số liệu kèm lệnh, ngày, môi trường.
3. KHÔNG ghép `content-drafts/` vào ứng dụng khi giáo viên chưa duyệt.
4. KHÔNG tuyên bố tuân thủ pháp lý ở `#/privacy`. Đổi luồng dữ liệu thì cập nhật `public/privacy.js`.
   Thống kê học tập TẮT mặc định, chỉ gửi khi người học tự bật. Không đổi thành bật sẵn.
5. Không in khóa/token. Không đưa dữ liệu học sinh thật vào test, ảnh hay prompt.

## Kiến trúc lai
| Vùng | Vị trí | Công nghệ |
|---|---|---|
| Landing `/` | `app/page.tsx`, `components/landing/`, `app/landing.css` | Next 16, React 19 |
| Ứng dụng học `/index.html#/…` | `public/*.js`, `public/*.css` | Vanilla JS, hash router |
| Admin `/admin/analytics` | `app/admin/`, `lib/admin/` | React, Tailwind 4 |
| API | `app/api/`, `lib/` | Route handlers, zod |

- Dữ liệu: localStorage là gốc → Firestore (`sync.js`, `firestore.rules`); analytics → Supabase
  (service role, chỉ ở server); Live và rate limit → Upstash Redis.
- AI: gia sư `/api/ai-explain` (Gemini); tạo quiz `/api/generate-quiz` (AI Gateway).
- `app.js` xuất `window.LabApp`. Mô-đun theo route nạp qua bảng `LAZY`.
- Thứ tự `<script>` trong `public/index.html` có ý nghĩa. Không đổi khi chưa kiểm phụ thuộc.

## CSS
- Token (màu, phông, cỡ chữ, bo góc) chỉ sửa ở `public/tokens.css`; landing, SPA và admin dùng chung.
  Không ghi cứng màu nhấn, `border-radius`, `font-size` (`tests/tokens.test.mjs` chặn).
- Hướng giao diện: màu phẳng, không gradient trang trí, không bóng màu, không nhãn viết hoa trên tiêu đề.
  Phông tự lưu trong `public/fonts/`, không gọi Google Fonts.
- SPA: sửa `styles/spa.css` rồi chạy `pnpm build:spa-css`. KHÔNG sửa tay `public/tw.css`.
- KHÔNG dùng `@layer` trong CSS của SPA. Màu v3 nằm ở `styles/spa-v3-colors.css`.
- Class Tailwind trong SPA viết nguyên văn. Không ghép chuỗi (`"bg-" + c`); nếu buộc phải động,
  khai báo ở `styles/spa-safelist.txt`.
- Reset theo thẻ trong `app/landing.css` phải bọc `:where()` để không đè class của nút.
- Footer có ở cả `app/globals.css` và `public/shell.css`: sửa một nơi thì sửa cả hai.
- Kiểm ở 360/768/1280, sáng và tối. Axe không kết luận được tương phản trên nền gradient.

## Hiệu năng và offline
- JS đồng bộ ≤ 200 KB gzip (`pnpm perf:js`). Mã mới mặc định nạp lười.
- Thêm/xóa/đổi tên file trong `public/`: cập nhật PRECACHE ở `sw.js`; `pnpm build` tự đóng dấu phiên bản.
- `bankById` phải có đủ câu cho lịch sử, sổ lỗi, thẻ nhớ, kết quả và link chia sẻ, kể cả khi offline.

## Kiểm tra bắt buộc
Luôn chạy: `pnpm typecheck` · `pnpm test` · `pnpm audit:security`
Theo vùng thay đổi:
- CSS/SPA: `pnpm build:spa-css:check` · `pnpm perf:js` · `pnpm e2e` (cần `pnpm build` trước)
- Câu hỏi/chuyên đề: `pnpm validate:questions` · `pnpm coverage:check` · `pnpm topics:check`

Trước khi đề nghị commit một phase: chạy TẤT CẢ, cộng `pnpm build`.
Kiểm tra đỏ thì báo nguyên văn. Không nới ngưỡng hay bỏ test để thành xanh.
Không tải Chromium riêng cũng chạy được e2e: đặt `PW_CHROMIUM_PATH` trỏ tới Chrome có sẵn.
Mã TypeScript được test nạp trực tiếp phải chạy được khi chỉ bỏ kiểu (không enum, không parameter property).

## Dùng công cụ tiết kiệm token
- Tìm bằng Grep/LSP trước, đọc theo khoảng dòng. Không đọc trọn `app.js`, `data*.js`,
  `tw.css`, lockfile, `repomix-*`.
- `typescript-lsp`: định nghĩa/tham chiếu trong `app/`, `lib/`, `components/`.
- `context7`: chỉ khi cần API của thư viện, hỏi đúng một chủ đề.
- `frontend-design`: khi tạo hoặc thiết kế lại màn hình, không dùng cho sửa lỗi nhỏ.
- `playwright`: ưu tiên snapshot chữ; ảnh chỉ cho bằng chứng trước/sau.
- `chrome-devtools`: chỉ khi đo LCP/CLS/network. Đo 5 lần, lấy trung vị.

## Quyền tác giả
Với `sync.js`, thang chấm nghiên cứu và phân tích thống kê: giải thích và phản biện,
để chủ dự án viết bản đầu.

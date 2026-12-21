# Hướng dẫn biên soạn & duyệt câu hỏi (dành cho giáo viên bộ môn)

Mục tiêu: mở rộng ngân hàng câu hỏi **an toàn** (không sai đáp án, không làm hỏng ứng dụng) và **đo được** (biết còn thiếu gì). Bạn **không cần biết lập trình**: mỗi câu hỏi là một tệp văn bản nhỏ; máy sẽ kiểm tra phần hình thức và phần số liệu giúp bạn. **Việc quyết định câu hỏi có đúng và hay hay không là của giáo viên** — máy không làm thay được.

> ⚠ **Về bộ nháp có sẵn:** 46 câu trong `content-drafts/` do **AI soạn**, đều ở trạng thái `draft`. Chúng chưa được giáo viên nào duyệt và **không được đưa vào ứng dụng** cho đến khi được duyệt từng câu theo mục 7.

## 1. Nơi lưu và định dạng

Mỗi câu hỏi là **một tệp JSON** trong `content-drafts/<môn>/<id>.json` (thư mục: `toan`, `ly`, `hoa`, `sinh`; tên tệp **phải trùng `id`**). Thư mục này **không** được nạp vào ứng dụng, không vào bộ nhớ đệm ngoại tuyến, không vào bản phát hành.

Trường dùng chung:

| Trường | Ý nghĩa |
|---|---|
| `id` | Duy nhất, dạng `<môn>_<lớp>_<số>` như `hoa_12_d03` (chữ không dấu, số, `_`, `-`) |
| `subject` | `Math` · `Physics` · `Chemistry` · `Biology` · `English` |
| `grade` | `10`, `11` hoặc `12` |
| `topic` | Tên chuyên đề — **dùng đúng tên đã có** trong `docs/COVERAGE.md` (mục 5) trừ khi cố ý mở chuyên đề mới |
| `type` | `multiple_choice` · `true_false` · `short_answer` · `drag_drop` |
| `difficulty` | `easy` (Nhận biết) · `medium` (Thông hiểu) · `hard` (Vận dụng) |
| `questionText` | Đề bài |
| `explanation` | Lời giải (bắt buộc) |
| `reviewStatus` | `"draft"` hoặc `"reviewed"` |
| `author`, `source` | Người soạn; nguồn/ghi chú bản quyền (bắt buộc) |
| `reviewedBy`, `reviewedAt` | **Chỉ khi** `reviewed`: tên giáo viên duyệt và ngày `YYYY-MM-DD` |

Theo loại:

- **Trắc nghiệm:** `options` `{ "A": …, "B": …, "C": …, "D": … }` (đủ bốn, khác nhau) và `correctAnswer` là một chữ cái.
- **Đúng/Sai:** `statements` là mảng các `{ "text": …, "isTrue": true|false }`; chuẩn là **4 ý**.
- **Trả lời ngắn:** `correctAnswer` (chuỗi) và `acceptedAnswers` (mảng chuỗi cũng được chấm đúng, có thể rỗng).
- **Kéo-thả:** `slots` là mảng `{ "prompt": …, "answer": … }` (≥ 2 ô) và `distractors` là mảng thẻ gây nhiễu (không được trùng đáp án của ô nào).

Hãy mở một tệp có sẵn trong `content-drafts/` làm mẫu và sao chép.

## 2. Ba mức nhận thức

| `difficulty` | Mức | Dấu hiệu |
|---|---|---|
| `easy` | **Nhận biết** | Nhớ/nhận ra định nghĩa, công thức, tên gọi, đơn vị; **một bước** |
| `medium` | **Thông hiểu** | Giải thích, so sánh, áp dụng công thức trực tiếp với số liệu cho sẵn; **1–2 bước** |
| `hard` | **Vận dụng** | Kết hợp nhiều kiến thức, bài toán nhiều bước, tình huống mới; **≥ 3 bước** |

Ngân hàng hiện chưa có mức “Vận dụng cao”. Tỉ lệ hiện tại và khoảng trống: `docs/COVERAGE.md` (mục 3).

## 3. Phong cách từng loại

**Trắc nghiệm.** Một đáp án đúng rõ ràng; 3 phương án nhiễu **hợp lí** (lỗi học sinh hay mắc) và độ dài, văn phong tương đương đáp án đúng. Tránh “Tất cả đều đúng/sai”. **Hãy xoay vị trí đáp án đúng đều giữa A, B, C, D** — ứng dụng *không* xáo thứ tự phương án, và hiện đáp án B chiếm 41% (xem `docs/COVERAGE.md`), học sinh có thể đoán theo vị trí.

**Đúng/Sai (4 ý).** Mỗi ý phải **đúng hoặc sai độc lập**, không suy ra từ ý khác. Trộn cả ý đúng lẫn sai (tránh cả 4 cùng đúng/cùng sai). Không dùng “luôn luôn”, “không bao giờ”, “chỉ” để đánh lừa. Điểm của cả câu tính theo số ý đúng: 1 ý → 0,1; 2 ý → 0,25; 3 ý → 0,5; 4 ý → 1 (đã có sẵn trong ứng dụng).

**Trả lời ngắn — định dạng đáp án.** Đáp án là **một số** (hoặc một ký hiệu ngắn). Đã kiểm chứng trên bộ chấm hiện tại:

| Học sinh gõ | Đáp án `0,5` / `-4` / `Na` | Kết quả |
|---|---|---|
| `0,5` · `0.5` · ` 0,5 ` · `0,50` · `+0,5` | `0,5` | ✅ đúng |
| `−4` (dấu trừ Unicode) · `- 4` | `-4` | ✅ đúng |
| `na` (chữ thường) | `Na` | ✅ đúng |
| `3 900` (có khoảng trắng) | `3900` | ✅ đúng |
| `1/2` | `0,5` | ❌ **sai** — nếu muốn chấp nhận, thêm vào `acceptedAnswers` |
| `4 m/s` (có đơn vị) | `4` | ❌ **sai** — ghi đơn vị trong đề (“… bằng bao nhiêu m/s?”), đáp án chỉ là số |
| `3.900` (dấu chấm ngăn nghìn) | `3900` | ❌ **sai** |

Quy tắc: nêu rõ trong đề cách làm tròn/đơn vị/dạng số (“viết dưới dạng số thập phân”, “làm tròn đến hàng phần mười”); đáp án là số thập phân dùng dấu phẩy hoặc chấm; tránh phân số trừ khi khai `acceptedAnswers`.

**Kéo-thả.** 3–5 ô, mỗi ô một đáp án **khác nhau**; thêm 1–2 thẻ nhiễu hợp lí.

## 4. Công thức (KaTeX), ký hiệu, HTML

- Công thức đặt trong `$…$` **cùng một dòng** (khối riêng: `$$…$$`). Dấu `$` phải **đóng mở cân bằng**; muốn ghi ký hiệu tiền thì thoát `\$`.
- Trong tệp JSON, dấu gạch chéo ngược phải **nhân đôi**: viết `"$\\int_0^1 x\\,dx$"`. (Trong tệp dữ liệu `.js` có thể dùng `String.raw` — công cụ `merge-drafts` lo việc này.)
- Đơn vị và công thức hóa học: `$\\mathrm{CH_3COOC_2H_5}$`, `$25\\,^{\\circ}\\mathrm{C}$`. Số thập phân trong công thức: `$0{,}5$`.
- **Không dùng HTML** trong đề, phương án, ý Đúng/Sai. Ngoại lệ được phép: `<u>…</u>` (gạch chân, cho câu phát âm tiếng Anh), `<b>`, `<i>`, `<sub>`, `<sup>`, `<br>`. Mọi thẻ khác (`<script>`, `<img>`, `<a>`…) bị máy từ chối.

## 5. Chuẩn lời giải

Lời giải **bắt buộc**, tối thiểu 15 ký tự, và phải: (1) nêu **công thức/định luật** dùng; (2) trình bày **các bước** có số liệu thay vào; (3) nêu **kết quả cuối** kèm đơn vị; (4) với trắc nghiệm/Đúng-Sai, **giải thích vì sao các lựa chọn còn lại sai** (ít nhất lỗi điển hình). Viết cho học sinh lớp đó đọc hiểu được, không rút gọn kiểu “dễ thấy”.

## 6. Cho máy kiểm tra giúp bạn

```bash
pnpm validate:questions                    # kiểm ngân hàng chính (CI chạy bước này)
node scripts/validate-questions.mjs --dir=content-drafts   # kiểm toàn bộ bộ nháp
node content-drafts/_verify.mjs            # TÍNH LẠI độc lập các đáp án có số liệu
pnpm coverage                              # sinh lại docs/COVERAGE.md
```

Máy **kiểm được**: đủ trường, đáp án thuộc phương án, bốn phương án khác nhau, thẻ HTML nguy hiểm, `$` cân bằng, đáp án mẫu tự chấm được 100%, trùng/gần trùng, id trùng, đoạn văn tồn tại; và (với `_verify.mjs`) **số liệu tính toán**.

Máy **không kiểm được**: kiến thức có **đúng** hay không (định nghĩa, tính chất, tên gọi, sự kiện), đề có **mơ hồ** hay không, mức độ có phù hợp, nội dung có **đúng chương trình GDPT 2018**, và bản quyền. `_verify.mjs` chỉ phủ các câu có tính toán — câu lí thuyết thuần (hiện 16/46 câu nháp) **chỉ có bạn duyệt được**. “Máy báo đạt” **không** có nghĩa là “đã được duyệt”.

## 7. Quy trình duyệt

1. **Soạn** → tệp `.json` với `reviewStatus: "draft"`.
2. **Máy kiểm** (mục 6) — sửa mọi lỗi máy báo.
3. **Giáo viên bộ môn duyệt từng câu** theo danh sách dưới đây. Câu không đạt: sửa tại chỗ hoặc xóa tệp.
4. Câu đạt: đổi `reviewStatus` thành `"reviewed"` và thêm `reviewedBy` (tên bạn) + `reviewedAt` (`YYYY-MM-DD`). **Người duyệt nên khác người soạn.**
5. **Ghép vào ứng dụng:** `node scripts/merge-drafts.mjs` — chỉ ghép câu `reviewed` (câu `draft` **không bao giờ** được ghép), kiểm định lại, sinh `public/data-reviewed.js`, cập nhật danh sách chuyên đề cho kế hoạch AI, rồi in các bước còn lại.
6. **Nối vào ứng dụng thủ công** (ghi trong đầu ra của lệnh): thêm thẻ `<script src="data-reviewed.js">` sau `data-english.js` trong `public/index.html`, thêm vào `PRECACHE` của `public/sw.js`, chạy `pnpm stamp:sw`, `pnpm coverage`, `pnpm test`, `pnpm perf:js`.
7. Một người có quyền xem lại thay đổi trước khi phát hành.

### ⚠ Chi phí hiệu năng của việc thêm câu hỏi
`data-reviewed.js` là **JS đồng bộ nạp lúc khởi động** — mỗi câu hỏi mới làm nặng thêm mọi lần mở ứng dụng. Ngân sách hiện tại: **156,9 KB gzip** (ngân sách ≤ 200 KB; xem `docs/PERF-BASELINE.md`). Dữ liệu câu hỏi hiện đã chiếm ≈ 72,6 KB. Ước lượng thô ≈ 0,15–0,2 KB gzip/câu ⇒ vài trăm câu mới có thể làm thêm vài chục KB. Khi ngân hàng lớn lên, cần nạp dữ liệu theo môn/chuyên đề lúc cần (nạp lười) — đây là thay đổi kỹ thuật riêng, chưa làm ở P8 vì nhiều nơi dùng ngân hàng ngay khi khởi động.

### Danh sách kiểm của người duyệt (mỗi câu)
- [ ] Đáp án đúng **thật sự đúng** (tự giải lại, không chỉ đọc lời giải).
- [ ] Các phương án/ý còn lại **thật sự sai** và hợp lí; không có hai đáp án cùng đúng.
- [ ] Đề **không mơ hồ**; đủ dữ kiện; đơn vị, điều kiện (đktc/đkc, nhiệt độ…) rõ.
- [ ] Đúng **chương trình GDPT 2018**, đúng lớp và chuyên đề; mức `difficulty` hợp lí.
- [ ] Lời giải đúng, đủ các bước, đúng đơn vị.
- [ ] Câu trả lời ngắn: định dạng đáp án thuận tiện cho học sinh (mục 3); `acceptedAnswers` hợp lí.
- [ ] Không sao chép nguyên văn từ sách/đề thi có bản quyền; ghi rõ `source`.
- [ ] Vị trí đáp án đúng giúp cân bằng A–D.

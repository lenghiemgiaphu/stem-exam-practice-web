# Hướng đi để LabLuyen trở thành một dự án “hạng nặng” trong hồ sơ du học

> Tài liệu **đề xuất**, chưa triển khai. Tôi không biết yêu cầu riêng của từng trường/học bổng bạn nhắm tới — hãy hỏi cố vấn tuyển sinh và đối chiếu với trang tuyển sinh chính thức của từng trường.

## 1. Ban tuyển sinh thực sự nhìn vào điều gì

Một dự án “nặng ký” hiếm khi vì **nhiều tính năng**. Họ thường tìm: (1) **tác động thật** lên người thật, đo được; (2) **sáng kiến và sự bền bỉ** của chính bạn; (3) **chiều sâu** — bạn hiểu vì sao, không chỉ làm cái gì; (4) **đạo đức và trách nhiệm**, nhất là khi làm việc với học sinh nhỏ tuổi; (5) **vai trò cá nhân** nói rõ, trung thực.

LabLuyen đã đủ rộng về tính năng. Phần còn thiếu là **bằng chứng tác động** và **chiều sâu nghiên cứu/đạo đức** — và đó là thứ làm nên khác biệt.

> **Về sự trung thực (rất quan trọng):** mã nguồn của dự án được xây dựng với sự hỗ trợ đáng kể của AI. Khi viết hồ sơ/bài luận/phỏng vấn, hãy nói đúng bạn làm gì (ví dụ: xác định vấn đề, thiết kế thử nghiệm, làm việc với giáo viên, ra quyết định sản phẩm, kiểm chứng) và công cụ AI hỗ trợ ở đâu. Nhiều trường có quy định riêng về việc dùng AI; đừng để một chi tiết bị hiểu sai làm hỏng cả hồ sơ. **Không bịa số liệu, không phóng đại số người dùng.**

## 2. Dự án đã có sẵn những “bằng chứng kỹ thuật” có thể chỉ ra

Tất cả đều kiểm lại được bằng lệnh trong kho mã:
- 150 test đơn vị + 154 test trình duyệt thật; **0 vi phạm trợ năng** (axe, WCAG A/AA) trên 15 route × sáng/tối × điện thoại/máy tính.
- Một báo cáo hiệu năng **có số đo thật trước/sau** (`docs/PERF-BASELINE.md`): JS khởi động −28%; Lighthouse mobile 60 → 89; nguyên nhân gốc (lỗi nhảy bố cục) được tìm ra bằng đo đạc.
- Quy trình nội dung có kiểm định tự động (`pnpm validate:questions`) và báo cáo phủ nội dung — dữ liệu thật cho thấy Vật lí chiếm 73% ngân hàng.
- Thiết kế quyền riêng tư và trang `#/privacy` thành thật về khoảng trống.
- Offline-first (PWA), chạy được trên mạng yếu.

## 3. Năm hướng đề xuất (xếp theo giá trị/khả thi)

### Hướng 1 — Một thử nghiệm nhỏ, có đạo đức, để đo tác động ⭐ (giá trị cao nhất)
- **Ý tưởng:** chọn **một** câu hỏi nghiên cứu hẹp, ví dụ: *“Ôn tập ngắt quãng (Sổ tay lỗi sai + thẻ nhắc ôn) có giúp học sinh lớp 11 nhớ lâu hơn so với cách ôn thông thường không?”*
- **Làm gì:** thỏa thuận với **một giáo viên/nhà trường** (có văn bản cho phép); xin **sự đồng ý của phụ huynh** với học sinh dưới 18 tuổi; thiết kế trước–sau hoặc hai nhóm; dùng dữ liệu ẩn danh; tiền đăng ký giả thuyết và cách phân tích **trước** khi xem kết quả; bài kiểm tra do giáo viên ra (không phải do ứng dụng tự chấm).
- **Bằng chứng tạo ra:** biểu đồ, báo cáo 3–5 trang, bảng hạn chế. Với cỡ mẫu nhỏ, hãy báo cáo **khiêm tốn** (“gợi ý”, không “chứng minh”) — sự trung thực về giới hạn là điểm cộng.
- **Cạm bẫy:** thu dữ liệu học sinh không xin phép (hiện chưa có đồng ý phụ huynh/xóa dữ liệu server — **phải làm trước khi thử nghiệm**, xem hướng 4); kết luận quá mức.

### Hướng 2 — Nghiên cứu độ tin cậy của gia sư AI với giáo viên chấm
- **Ý tưởng:** AI giải thích sai đến mức nào? Lấy ~100 lời giải AI cho các câu có đáp án đã biết, nhờ **giáo viên bộ môn** chấm đúng/sai/thiếu; phân loại lỗi (tính toán, khái niệm, bịa), so sánh theo môn/mức độ.
- **Vì sao hay:** đề tài thời sự, khả thi trong vài tuần, tạo ra số liệu gốc, và đưa tới thiết kế thật (nhãn “AI có thể sai”, chặn loại câu AI hay sai, kiểm chứng số liệu bằng code như `_verify.mjs`).
- **Bằng chứng:** bảng lỗi, bài báo cáo kỹ thuật, thay đổi sản phẩm rút ra từ dữ liệu.

### Hướng 3 — Công bằng tiếp cận: học tốt cả khi mạng yếu, máy cũ
- **Ý tưởng:** đo và cải thiện trải nghiệm trên điện thoại tầm thấp, 3G, dung lượng hạn chế; PWA offline đã là nền tảng.
- **Làm gì:** thử trên 3–5 thiết bị thật cũ; ghi thời gian tải, dung lượng, tính năng nào dùng được offline; phối hợp một trường ở vùng khó khăn (nếu có thể); thực hiện mục QA thiết bị thật (`docs/QA-THIET-BI-THAT.md`); nạp lười dữ liệu theo môn để giảm dung lượng.
- **Bằng chứng:** bảng đo trước/sau, phản hồi người dùng thật, ảnh/đoạn ghi chú.

### Hướng 4 — Quyền riêng tư cho học sinh vị thành niên (trách nhiệm công nghệ)
- **Ý tưởng:** biến những “khoảng trống” đã ghi ở `#/privacy` thành thiết kế thật: xóa dữ liệu phía máy chủ theo yêu cầu, công tắc tắt analytics, thời hạn lưu trữ, đồng ý của phụ huynh/nhà trường, thông báo bằng tiếng Việt dễ hiểu cho tuổi 15–18.
- **Vì sao:** ít dự án học sinh nào làm nghiêm túc; thể hiện sự trưởng thành. Đây còn là **điều kiện cần** cho hướng 1.
- **Lưu ý:** cần **tư vấn pháp lý**; tài liệu của tôi **không** là tư vấn pháp lý và không tuyên bố tuân thủ luật nào.

### Hướng 5 — Mở mã nguồn và chia sẻ kiến thức
- **Ý tưởng:** công khai những phần có giá trị độc lập: bộ kiểm định câu hỏi, quy trình giáo viên duyệt nội dung, bài phân tích “từ 60 xuống 89 điểm Lighthouse: cái gì thật sự có tác dụng”; thêm giấy phép, hướng dẫn đóng góp, “câu hỏi cần giáo viên duyệt” dạng nhiệm vụ mở.
- **Bằng chứng:** sao/fork/đóng góp thật, bài viết, người dùng thật liên hệ. (Đừng mua lượt hay tự tạo số liệu.)

## 4. Dự án nên có gì để “xuất sắc” một cách đáng tin
Chọn **1 trục chính** (gợi ý: Hướng 1 hoặc 2, kèm Hướng 4 làm nền) và **1–2 trục hỗ trợ**; đừng làm cả năm. Một dự án tập trung, có bằng chứng thật, vượt qua nhiều tính năng nửa vời.

## 5. Lộ trình 12 tuần (gợi ý)
| Tuần | Việc |
|---|---|
| 1–2 | Chọn câu hỏi nghiên cứu; gặp giáo viên/nhà trường; viết kế hoạch + mẫu đồng ý. Làm các việc “chủ dự án phải làm tay” trong `CHANGELOG-P8.md` (privacy, xóa dữ liệu server) |
| 3–4 | Giáo viên duyệt bộ câu hỏi dùng cho thử nghiệm (`CONTENT-GUIDE.md`); đo nền (baseline) |
| 5–9 | Chạy thử nghiệm với nhóm nhỏ; ghi chép nhật ký và các sự cố |
| 10–11 | Phân tích theo kế hoạch đã đăng ký trước; viết báo cáo; xin giáo viên nhận xét |
| 12 | Hoàn thiện hồ sơ: báo cáo, mã nguồn, ảnh/video minh họa, thư giới thiệu từ giáo viên đã làm việc cùng |

## 6. Những điều KHÔNG nên làm
- Bịa hoặc làm tròn lên số người dùng/kết quả; dùng ảnh chụp số liệu giả.
- Thu dữ liệu học sinh khi chưa có đồng ý hợp lệ; đưa dữ liệu thật vào ảnh minh họa công khai.
- Thêm tính năng ồ ạt trong lúc chưa đo được tác động của những gì đã có.
- Chép đề thi/sách có bản quyền vào ngân hàng; để câu hỏi AI soạn đi vào ứng dụng khi giáo viên chưa duyệt.
- Mô tả quá mức vai trò cá nhân hoặc che giấu việc dùng AI hỗ trợ.

## 7. Cuộc thi và hồ sơ
Có thể cân nhắc các cuộc thi khoa học kỹ thuật cho học sinh (cấp trường/tỉnh/quốc gia và các cuộc thi quốc tế có hạng mục phần mềm). **Tôi chưa xác minh quy chế hiện hành** (độ tuổi, nguyên bản, việc dùng AI, yêu cầu đạo đức nghiên cứu với đối tượng là người) — hãy đọc thể lệ năm hiện tại và hỏi giáo viên hướng dẫn. Nhìn chung, một dự án có **câu hỏi nghiên cứu rõ, phương pháp đúng, dữ liệu thật và hạn chế được nêu thẳng** có sức nặng hơn nhiều so với danh sách tính năng.

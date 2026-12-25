# Bắt lỗi AI (`#/check-ai`): bản thử

Trạng thái ngày 25/12/2026: **bản thử. Chưa có giáo viên duyệt nội dung, chưa có học sinh nào dùng thử.**
Tác giả: Claude đề xuất ý tưởng, viết mã, soạn lời giải mẫu và tài liệu này. Chủ dự án chưa viết phần nào.

## 1. Bạn học làm gì
Mỗi lượt có 6 câu. Màn hình hiện đề và một lời giải nhiều bước do "AI mẫu" đưa ra. Bạn học chạm vào **bước sai đầu tiên** hoặc chọn **"Mọi bước đều đúng"**, rồi cho biết mình chắc tới đâu. Sau đó thấy bước sai, cách sửa và một cách phát hiện nhanh.

Lời giải được **soạn sẵn**, không gọi AI. Nhờ vậy biết chắc bước nào sai, chạy được khi mất mạng và không gửi gì đi. Màn hình nói rõ điều này. Mặt trái: lỗi được cài sẵn có thể khác lỗi của AI thật.

## 2. Nghiên cứu làm nền
Claude đọc bản tóm tắt tự động của hai bài dưới đây, chưa đọc từng trang. Cần đọc trọn trước khi trích dẫn trong hồ sơ hay bài viết.

| Bài | Ai tham gia | Kết quả đáng chú ý |
|---|---|---|
| [Unreflected Acceptance](https://arxiv.org/pdf/2309.03087) (Krupp và cộng sự, 2023) | 39 sinh viên có nền Vật lí, 27 người dùng ChatGPT 3.5 | 57% câu trả lời sai của ChatGPT được cho là đúng; câu trả lời đúng được tin 91% |
| [Phát hiện lỗi trong lời giải của AI](https://peer.asee.org/evaluating-engineering-students-detection-of-hallucinations-in-large-language-model-solutions.pdf) (Deutsch và Oca, Đại học Duke, 2026) | 38 sinh viên kĩ thuật, 4 câu | chỉ 7,9% tin lời giải sai, nhưng **21,1% bác bỏ lời giải đúng**; nhiều người rất tự tin dù nhầm |

Hai bài cho kết quả ngược nhau: một bên quá tin, một bên quá nghi. Vì vậy bản thử đo **cả hai chiều**. Chỉ đếm số lỗi bắt được thì người nghi ngờ mọi thứ sẽ được điểm tuyệt đối.

Ý tưởng cho người học tìm lỗi của AI **không mới**. Phần có thể là riêng: Toán và Vật lí THPT tiếng Việt, mỗi câu có cả bản đúng lẫn bản sai, phải chỉ ra đúng bước, có mức chắc chắn. Claude chưa tìm tài liệu đủ rộng để nói "đầu tiên" hay "duy nhất".

## 3. Thiết kế
- **26 câu** có sẵn trong ngân hàng (13 Vật lí lớp 11, 13 Toán lớp 10 đến 12), 42 lỗi cài sẵn. Không thêm câu hỏi mới vào ngân hàng.
- **Mỗi câu có bản đúng và ít nhất một bản sai**, cùng giọng văn. Bản sai chỉ sai ở một bước; các bước sau làm đúng theo con số đã sai.
- Mỗi lượt có 2, 3 hoặc 4 lời giải sai, để không đếm mà đoán được.
- Phần lớn mã lỗi trùng với gia sư Lò Xo (`diagnose-errors.js`). Sau này có thể hỏi: người hay mắc một lỗi có khó nhận ra chính lỗi đó trong lời giải của AI không?
- Phép đo AI hùa theo đáp án sai (`docs/AI-EVAL.md`) hỏi "AI có sai mà vẫn tự tin không". Bản thử này hỏi nửa còn lại: "người học có nhận ra không".

## 4. Đo gì
| Số đo | Cách tính |
|---|---|
| Nhận ra lời giải sai | số lời giải sai bị nghi / số lời giải sai |
| Chỉ đúng bước | số lần chọn đúng bước sai / số lời giải sai |
| Tin lời giải đúng | số lời giải đúng được tin / số lời giải đúng |
| Mức chắc chắn | tỉ lệ phán đoán đúng ở từng mức "Đoán thôi", "Khá chắc", "Rất chắc" |

Phần "Từ trước tới nay" chỉ tính **lần đầu gặp mỗi câu**, vì lần sau có thể do nhớ. Dữ liệu nằm ở `labluyen_check_<tài khoản>` trên máy: không đồng bộ, không gửi lên máy chủ, không vào tệp sao lưu. `#/privacy` đã mô tả.

## 5. Chưa biết, đừng nói quá
- Chưa có bằng chứng rằng luyện ở đây giúp kiểm tra AI tốt hơn ngoài đời.
- Vật lí chỉ có lớp 11, chủ yếu dao động, sóng và điện.
- Test tính lại các đẳng thức có số và so kết quả cuối với ngân hàng. Test không kiểm được lập luận bằng lời; việc đó cần giáo viên.
- Người học biết trước là có lỗi để tìm, nên sẽ cảnh giác hơn khi dùng AI hằng ngày.

## 6. Việc tiếp theo
1. Giáo viên Toán và Vật lí đọc [phiếu duyệt](BAT-LOI-AI-DUYET.md): lời giải đúng có đúng không, bước sai có sai rõ không, lời giải thích có dễ hiểu không.
2. Cho 3 đến 5 bạn dùng thử và nói thành tiếng, chỉ để sửa giao diện và câu chữ, không lấy số liệu.
3. Muốn nghiên cứu thật: thu câu trả lời sai của AI thật, xin phép người học và phụ huynh, rồi chốt giả thuyết và cỡ mẫu trước khi thu dữ liệu.

## 7. Tệp
`public/check-data.js` (lời giải), `check-core.js` (chọn lượt và tính toán), `check.js`, `check.css`; `tests/check.test.mjs`, `e2e/check-ai.spec.mjs`. Tạo lại phiếu duyệt: `node scripts/check-review.mjs`.

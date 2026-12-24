# Đo gia sư Lò Xo bằng học sinh giả lập

Chạy ngày 24/12/2026 trên Linux, một container đám mây. Lặp lại: `node scripts/tutor-sim.mjs` (cùng seed thì ra cùng số).

**Đây không phải kết quả với học sinh thật.** Học sinh ở đây là chương trình máy tính, và chỉ mắc những lỗi mà gia sư đã biết hoặc sai vì "lý do khác". Bảng dưới cho biết cách tính có hợp lý không, chứ không cho biết gia sư giúp được ai. Mô hình lỗi do Claude soạn và chưa có giáo viên duyệt.

## Rút ra
- **Hỏi trước khi kết luận là đáng.** Nếu nhìn đáp án sai rồi phán ngay, gia sư gán nhầm 15,0% số lượt lên tiếng. Hỏi thêm khoảng một câu thì còn 4,4%. Đổi lại, gia sư bỏ ngỏ nhiều hơn (8,4% lên 20,5%).
- **Chọn câu hỏi theo lượng tin tiết kiệm câu hỏi, không giảm gán nhầm.** So với hỏi ngẫu nhiên: ít câu hơn (1,03 so với 1,53), đúng lỗi nhỉnh hơn (75,0% so với 72,0%), nhưng gán nhầm cũng cao hơn một chút (4,4% so với 3,5%).
- **Điểm yếu nhất:** khi học sinh sai vì một lý do gia sư không biết, trong số lượt lên tiếng gia sư vẫn gán nhầm 24,4%. Vì vậy lời thoại dùng "mình nghĩ" và luôn có nút xem lời giải.
- **Con số phần trăm chưa được hiệu chỉnh.** Với học sinh hay sai vì lý do lạ, mức 72% của gia sư chỉ đúng 58%.
- **Giữ ngưỡng kết luận 0,6.** Nâng lên 0,7 chỉ giảm gán nhầm 0,3 đến 1,8 điểm phần trăm; nâng lên 0,9 thì bỏ ngỏ từ ba phần tư số lượt trở lên.

## Học sinh giả lập
| Kiểu | Sai vì lý do khác | Chọn đúng đáp án mà lỗi dẫn tới | Mắc bẫy ở câu kiểm tra | Biết thì trả lời đúng |
|---|---|---|---|---|
| giống giả định | 30% | 90% | 80% | 85% |
| trả lời thất thường | 30% | 75% | 60% | 70% |
| hay sai vì lý do lạ | 60% | 90% | 80% | 85% |
| không ai mắc lỗi đã biết | 100% | – | – | – |

Phần còn lại của ba cột sau là chọn ngẫu nhiên, nên vẫn có thể trùng đáp án đó. Trong nhóm mắc lỗi đã biết, 8% mắc hai lỗi cùng lúc ở những câu có mô hình cặp lỗi. Các tỉ lệ này do Claude đặt ra.

## Kết quả
Lượt mỗi cấu hình: 20000 · seed: 2026 · 139 câu · Node v22.24.0

| Học sinh giả lập | Cách hỏi | Lên tiếng | Đúng lỗi | Đúng một phần | Gán nhầm | Bỏ ngỏ | Số câu hỏi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| giống giả định | không hỏi | 78,8% | 76,6% | 0,0% | 15,0% | 8,4% | 0,00 |
| giống giả định | hỏi ngẫu nhiên | 78,5% | 72,0% | 0,0% | 3,5% | 24,5% | 1,53 |
| giống giả định | Lò Xo | 79,3% | 75,0% | 0,0% | 4,4% | 20,5% | 1,03 |
| trả lời thất thường | không hỏi | 73,0% | 73,2% | 0,1% | 17,7% | 9,0% | 0,00 |
| trả lời thất thường | hỏi ngẫu nhiên | 73,0% | 59,8% | 0,0% | 4,1% | 36,1% | 1,54 |
| trả lời thất thường | Lò Xo | 73,1% | 63,8% | 0,1% | 5,4% | 30,7% | 1,05 |
| hay sai vì lý do lạ | không hỏi | 63,3% | 53,9% | 0,0% | 35,2% | 10,8% | 0,00 |
| hay sai vì lý do lạ | hỏi ngẫu nhiên | 62,9% | 51,9% | 0,0% | 8,2% | 39,9% | 1,56 |
| hay sai vì lý do lạ | Lò Xo | 63,6% | 53,4% | 0,0% | 10,4% | 36,2% | 1,07 |
| không ai mắc lỗi đã biết | không hỏi | 43,3% | 0,0% | 0,0% | 83,7% | 16,3% | 0,00 |
| không ai mắc lỗi đã biết | hỏi ngẫu nhiên | 43,1% | 0,0% | 0,0% | 20,6% | 79,4% | 1,66 |
| không ai mắc lỗi đã biết | Lò Xo | 42,8% | 0,0% | 0,0% | 24,4% | 75,6% | 1,14 |

Bốn cột sau "Lên tiếng" tính trên số lượt gia sư lên tiếng. Sai số lấy mẫu (95%) tối đa ±1,1 điểm phần trăm.

Độ tin của con số phần trăm (Lò Xo): gia sư nói p, thực tế đúng bao nhiêu

| Học sinh giả lập | 0–20% | 20–40% | 40–60% | 60–80% | 80–100% |
| --- | --- | --- | --- | --- | --- |
| giống giả định | 2,7% → 1,8% | 32,2% → 36,2% | 52,5% → 40,3% | 71,4% → 81,3% | 87,6% → 95,4% |
| trả lời thất thường | 3,5% → 4,9% | 32,2% → 46,6% | 52,2% → 56,8% | 72,0% → 74,6% | 87,5% → 93,8% |
| hay sai vì lý do lạ | 4,2% → 1,0% | 32,1% → 15,5% | 52,5% → 30,0% | 72,0% → 58,0% | 87,4% → 86,1% |
| không ai mắc lỗi đã biết | 7,2% → 0,0% | 31,9% → 0,0% | 52,2% → 0,0% | 72,8% → 0,0% | 84,5% → 0,0% |

Ngưỡng kết luận (Lò Xo; đang dùng 0,6): đúng lỗi / gán nhầm / bỏ ngỏ

| Học sinh giả lập | 0,5 | 0,6 | 0,7 | 0,8 | 0,9 |
| --- | --- | --- | --- | --- | --- |
| giống giả định | 75,4% / 5,0% / 19,6% | 75,0% / 4,4% / 20,5% | 72,1% / 4,1% / 23,8% | 70,2% / 3,4% / 26,4% | 24,9% / 0,2% / 74,9% |
| trả lời thất thường | 64,6% / 6,0% / 29,3% | 63,8% / 5,4% / 30,7% | 61,5% / 4,9% / 33,5% | 59,8% / 4,0% / 36,1% | 19,3% / 0,3% / 80,3% |
| hay sai vì lý do lạ | 53,9% / 11,5% / 34,6% | 53,4% / 10,4% / 36,2% | 51,3% / 9,6% / 39,1% | 49,9% / 8,1% / 41,9% | 18,0% / 0,4% / 81,6% |
| không ai mắc lỗi đã biết | 0,0% / 27,5% / 72,5% | 0,0% / 24,4% / 75,6% | 0,0% / 22,6% / 77,4% | 0,0% / 19,5% / 80,5% | 0,0% / 1,2% / 98,8% |

## Việc cần làm để có số liệu thật
Cho học sinh làm thử, để giáo viên đọc bài và ghi lỗi thật mà không xem kết luận của gia sư, rồi so hai bên. Trước đó không nên viết "gia sư đoán đúng X%".

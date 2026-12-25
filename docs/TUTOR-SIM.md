# Đo gia sư Lò Xo bằng học sinh giả lập

Chạy ngày 24/12/2026 trên Linux, một container đám mây. Lặp lại: `pnpm tutor:sim` (cùng seed thì ra cùng số).

**Đây không phải kết quả với học sinh thật.** Học sinh ở đây là chương trình máy tính, và chỉ mắc những lỗi mà gia sư đã biết hoặc sai vì "lí do khác". Bảng dưới cho biết cách tính có hợp lí không, chứ không cho biết gia sư giúp được ai. Mô hình lỗi do Claude soạn và chưa có giáo viên duyệt.

## Rút ra
- **Vấn đề của bản trước:** khi học sinh sai vì một lí do gia sư không biết, trong số lượt lên tiếng gia sư vẫn đổ cho một lỗi quen 25,2%. Chỉ cần chọn trúng bẫy một lần ở câu kiểm tra là nó kết luận.
- **Cách sửa:** chưa thật chắc thì phải có bằng chứng thứ hai. Học sinh nhận ra dòng tính của mình trong hai hoặc ba dòng (có cả "Không dòng nào"), hoặc trả lời lại câu đó với số khác. Không nhận dòng nào thì gia sư nói là không biết.
- **Được:** gán nhầm ở nhóm đó còn 7,0%. Ở nhóm giống giả định, từ 4,4% còn 1,2%.
- **Mất:** trong những học sinh thật sự mắc lỗi đã biết, gia sư tìm ra 84,4% thay vì 89,6%. Với học sinh trả lời thất thường thì từ 78,3% còn 67,2%, là cái giá đắt nhất. Mỗi lượt cũng hỏi nhiều hơn: 1,58 câu thay vì 1,04.
- **Phụ thuộc giả định:** nếu học sinh nào cũng nhận bừa một dòng, và đã trúng bẫy một lần là luôn trúng lại, thì gán nhầm lên 15,6%. Vẫn thấp hơn bản trước, nhưng hơn gấp đôi con số 7,0%.
- **Con số phần trăm chưa được hiệu chỉnh.** Với học sinh hay sai vì lí do lạ, mức 60–80% của gia sư chỉ đúng khoảng 42%. Vì vậy khi dưới 95% lời thoại dùng "có thể".
- **Nhớ bài cũ:** tìm ra lỗi nhiều hơn (ở nhóm mắc 10% số lỗi, từ lượt sai thứ 11: 86,2% so với 81,2%), nhưng gán nhầm cũng nhỉnh hơn (2,3% so với 1,9%).
- **Tab "Bẫy hay mắc":** những bẫy bị xếp "hay mắc" gần như đều là lỗi thật ở nhóm có mắc lỗi (97,6% đến 99,4%). Ở nhóm không mắc lỗi nào đã biết, khoảng 11% số người vẫn bị gán oan ít nhất một bẫy, nên mỗi bẫy đều kèm bằng chứng để tự kiểm tra.

## Học sinh giả lập
| Kiểu | Sai vì lí do khác | Chọn đúng đáp án mà lỗi dẫn tới | Mắc bẫy ở câu kiểm tra | Biết thì trả lời đúng | Nhận ra dòng tính của mình |
|---|---|---|---|---|---|
| giống giả định | 30% | 90% | 80% | 85% | 80% |
| trả lời thất thường | 30% | 75% | 60% | 70% | 60% |
| hay sai vì lí do lạ | 60% | 90% | 80% | 85% | 80% |
| không ai mắc lỗi đã biết | 100% | – | – | – | – |

Một phần ba số lượt "lí do khác" là đặt phép tính đúng nhưng bấm nhầm. Ai không thấy dòng của mình thì 30% vẫn nhận bừa một dòng. Trong nhóm mắc lỗi đã biết, 8% mắc hai lỗi cùng lúc ở những câu có mô hình cặp lỗi. Mọi tỉ lệ này do Claude đặt ra, không lấy từ dữ liệu.

## Kết quả
Lượt mỗi cấu hình: 20000 · seed: 2026 · 139 câu · Node v22.24.0

| Học sinh giả lập | Cách hỏi | Lên tiếng | Gán nhầm | Bỏ ngỏ | Nói đúng lỗi | Tìm ra lỗi đã biết | Số câu hỏi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| giống giả định | không hỏi | 78,8% | 14,2% | 8,0% | 77,8% | 92,3% | 0,00 |
| giống giả định | bản trước: một lần mắc bẫy là kết luận | 78,8% | 4,4% | 20,1% | 75,6% | 89,6% | 1,04 |
| giống giả định | thêm: hỏi lại với số khác | 78,8% | 1,9% | 25,3% | 72,8% | 86,3% | 1,55 |
| giống giả định | thêm: nhận dòng tính của mình | 78,8% | 2,1% | 25,1% | 72,8% | 86,3% | 1,31 |
| giống giả định | bản này: cả hai | 78,8% | 1,2% | 27,6% | 71,1% | 84,4% | 1,58 |
| trả lời thất thường | không hỏi | 72,4% | 17,4% | 9,0% | 73,7% | 88,8% | 0,00 |
| trả lời thất thường | bản trước: một lần mắc bẫy là kết luận | 72,4% | 5,4% | 29,7% | 64,9% | 78,3% | 1,05 |
| trả lời thất thường | thêm: hỏi lại với số khác | 72,4% | 2,4% | 37,8% | 59,7% | 72,0% | 1,52 |
| trả lời thất thường | thêm: nhận dòng tính của mình | 72,4% | 2,5% | 39,0% | 58,5% | 70,6% | 1,34 |
| trả lời thất thường | bản này: cả hai | 72,4% | 1,5% | 42,7% | 55,7% | 67,2% | 1,56 |
| hay sai vì lí do lạ | không hỏi | 63,0% | 33,7% | 10,7% | 55,5% | 92,0% | 0,00 |
| hay sai vì lí do lạ | bản trước: một lần mắc bẫy là kết luận | 63,0% | 10,5% | 35,4% | 54,1% | 89,6% | 1,07 |
| hay sai vì lí do lạ | thêm: hỏi lại với số khác | 63,0% | 4,6% | 43,4% | 52,1% | 86,3% | 1,49 |
| hay sai vì lí do lạ | thêm: nhận dòng tính của mình | 63,0% | 4,8% | 43,3% | 51,9% | 86,0% | 1,32 |
| hay sai vì lí do lạ | bản này: cả hai | 63,0% | 2,8% | 46,5% | 50,7% | 84,0% | 1,53 |
| không ai mắc lỗi đã biết | không hỏi | 42,0% | 82,6% | 17,4% | 0,0% | – | 0,00 |
| không ai mắc lỗi đã biết | bản trước: một lần mắc bẫy là kết luận | 42,0% | 25,2% | 74,8% | 0,0% | – | 1,15 |
| không ai mắc lỗi đã biết | thêm: hỏi lại với số khác | 42,0% | 11,0% | 89,0% | 0,0% | – | 1,34 |
| không ai mắc lỗi đã biết | thêm: nhận dòng tính của mình | 42,0% | 11,7% | 88,3% | 0,0% | – | 1,33 |
| không ai mắc lỗi đã biết | bản này: cả hai | 42,0% | 7,0% | 93,0% | 0,0% | – | 1,40 |

"Tìm ra lỗi đã biết" tính trên những học sinh thật sự mắc lỗi gia sư biết; các cột còn lại tính trên số lượt gia sư lên tiếng. Sai số lấy mẫu (95%) khoảng ±1,1 điểm phần trăm trở xuống.

Đổi từ bản trước sang bản này, trên đúng những học sinh giống nhau (phần trăm số lượt lên tiếng)

| Học sinh giả lập | Hết gán nhầm | Mới gán nhầm | Đang đúng thành bỏ ngỏ | Đang bỏ ngỏ thành đúng |
| --- | --- | --- | --- | --- |
| giống giả định | 3,4% | 0,2% | 5,7% | 1,3% |
| trả lời thất thường | 4,1% | 0,3% | 10,9% | 1,8% |
| hay sai vì lí do lạ | 8,1% | 0,4% | 4,2% | 0,8% |
| không ai mắc lỗi đã biết | 19,3% | 1,1% | 0,0% | 0,0% |

Nếu học sinh không cư xử như giả định (bản này): tìm ra lỗi đã biết / gán nhầm

| Khác giả định ở chỗ | giống giả định | không ai mắc lỗi đã biết |
| --- | --- | --- |
| như giả định | 84,4% / 1,2% | – / 7,0% |
| không thấy dòng của mình thì 60% vẫn nhận bừa | 84,9% / 1,5% | – / 8,8% |
| luôn nhận bừa một dòng | 85,7% / 2,0% | – / 11,0% |
| chỉ 40% nhận ra dòng của chính mình, 80% nhận bừa | 77,5% / 1,9% | – / 10,9% |
| trúng bẫy một lần thì nửa số lần trúng lại | 84,4% / 1,6% | – / 9,3% |
| trúng bẫy một lần thì luôn trúng lại | 84,4% / 2,0% | – / 11,5% |
| luôn trúng lại, và luôn nhận bừa | 85,7% / 2,7% | – / 15,6% |

Chuỗi 40 câu, mỗi học sinh giữ nguyên lỗi của mình (bản này): tìm ra lỗi đã biết / gán nhầm

| Học sinh giả lập | Gia sư | 10 lượt sai đầu | từ lượt sai thứ 11 |
| --- | --- | --- | --- |
| mắc 10% số lỗi, 15% số câu sai vì lí do lạ | không nhớ | 83,3% / 2,2% | 81,2% / 1,9% |
| mắc 10% số lỗi, 15% số câu sai vì lí do lạ | có nhớ bài cũ | 84,8% / 2,4% | 86,2% / 2,3% |
| mắc 30% số lỗi, 15% số câu sai vì lí do lạ | không nhớ | 83,4% / 0,8% | 82,7% / 1,0% |
| mắc 30% số lỗi, 15% số câu sai vì lí do lạ | có nhớ bài cũ | 86,2% / 1,0% | 88,1% / 1,6% |
| không mắc lỗi nào đã biết, 50% số câu sai vì lí do lạ | không nhớ | – / 7,0% | – / 5,9% |
| không mắc lỗi nào đã biết, 50% số câu sai vì lí do lạ | có nhớ bài cũ | – / 7,1% | – / 5,8% |

Tab "Bẫy hay mắc" (chỉ từ đáp án, không hỏi lại)

| Học sinh giả lập | Số bẫy bị xếp "hay mắc" mỗi người | Trong đó đúng là lỗi thật | Người bị gán ít nhất một bẫy oan | Lỗi thật đã gặp từ 3 lần được chỉ ra |
| --- | --- | --- | --- | --- |
| mắc 10% số lỗi, làm 40 câu | 0,88 | 97,6% | 2,0% | 71,3% |
| mắc 30% số lỗi, làm 40 câu | 2,36 | 99,4% | 1,4% | 65,2% |
| mắc 30% số lỗi, làm 100 câu | 6,97 | 99,3% | 4,7% | 68,0% |
| không mắc lỗi nào đã biết, sai một nửa, làm 40 câu | 0,11 | 0,0% | 10,7% | – |
| không mắc lỗi nào đã biết, sai một nửa, làm 100 câu | 0,14 | 0,0% | 11,3% | – |

Độ tin của con số phần trăm (bản này): gia sư nói p, thực tế đúng bao nhiêu

| Học sinh giả lập | 0–20% | 20–40% | 40–60% | 60–80% | 80–100% |
| --- | --- | --- | --- | --- | --- |
| giống giả định | 3,5% → 3,6% | 24,1% → 34,2% | 52,4% → 63,5% | 68,0% → 71,5% | 97,4% → 98,3% |
| trả lời thất thường | 4,7% → 8,5% | 24,6% → 47,9% | 52,3% → 72,1% | 68,5% → 80,5% | 96,8% → 97,3% |
| hay sai vì lí do lạ | 5,5% → 2,4% | 24,1% → 13,0% | 51,9% → 34,8% | 67,9% → 41,5% | 97,2% → 94,6% |
| không ai mắc lỗi đã biết | 8,7% → 0,0% | 23,9% → 0,0% | 51,6% → 0,0% | 68,0% → 0,0% | 92,0% → 0,0% |

Ngưỡng kết luận (bản này; đang dùng 0,6): tìm ra lỗi đã biết / gán nhầm

| Học sinh giả lập | 0,5 | 0,6 | 0,7 | 0,8 |
| --- | --- | --- | --- | --- |
| giống giả định | 88,5% / 2,5% | 84,4% / 1,2% | 84,3% / 1,2% | 83,9% / 1,1% |
| trả lời thất thường | 74,0% / 3,0% | 67,2% / 1,5% | 67,1% / 1,5% | 66,6% / 1,4% |
| hay sai vì lí do lạ | 88,3% / 5,6% | 84,0% / 2,8% | 83,9% / 2,7% | 83,6% / 2,5% |
| không ai mắc lỗi đã biết | – / 14,2% | – / 7,0% | – / 6,8% | – / 6,4% |

## Việc cần làm để có số liệu thật
Cho học sinh làm thử, để giáo viên đọc bài và ghi lỗi thật mà không xem kết luận của gia sư, rồi so hai bên. Trước đó không nên viết "gia sư đoán đúng X%".

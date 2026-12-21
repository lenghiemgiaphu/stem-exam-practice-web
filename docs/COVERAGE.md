# Báo cáo phủ nội dung ngân hàng câu hỏi

> Tệp **sinh tự động** bởi `node scripts/coverage-report.mjs` từ `public/data*.js` — đừng sửa tay (chạy lại sau khi đổi ngân hàng). Chỉ phản ánh **số lượng**, không đánh giá **chất lượng** nội dung (việc của giáo viên bộ môn).

Tổng: **433** câu · **50** chuyên đề · 8 đề thi.

## 1. Môn × loại câu

| Môn | Trắc nghiệm | Đúng/Sai | Trả lời ngắn | Kéo-thả | Tổng | Tỉ lệ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Toán học | 18 | 9 | 9 | 3 | **39** | 9% |
| Vật lí | 165 | 59 | 53 | 38 | **315** | 73% |
| Hóa học | 6 | 4 | 3 | 6 | **19** | 4% |
| Sinh học | 6 | 3 | 4 | 6 | **19** | 4% |
| Tiếng Anh | 26 | 6 | 6 | 3 | **41** | 9% |
| **Tổng** | **221** | **81** | **75** | **56** | **433** | 100% |

## 2. Môn × lớp

| Môn | Lớp 10 | Lớp 11 | Lớp 12 | Tổng |
| --- | ---: | ---: | ---: | ---: |
| Toán học | 9 | 13 | 17 | **39** |
| Vật lí | 7 | 302 | 6 | **315** |
| Hóa học | 6 | 7 | 6 | **19** |
| Sinh học | 6 | 6 | 7 | **19** |
| Tiếng Anh | 12 | 11 | 18 | **41** |
| **Tổng** | **40** | **339** | **54** | **433** |

## 3. Môn × mức độ nhận thức

| Môn | Nhận biết | Thông hiểu | Vận dụng | Thiếu mức |
| --- | ---: | ---: | ---: | ---: |
| Toán học | 11 | 21 | 7 | 0 |
| Vật lí | 139 | 133 | 43 | 0 |
| Hóa học | 9 | 7 | 3 | 0 |
| Sinh học | 8 | 8 | 3 | 0 |
| Tiếng Anh | 12 | 24 | 5 | 0 |

## 4. Mẫu “Cấu trúc THPT” của Trình tạo đề — có đủ câu để dựng không?

Cấu trúc tham khảo (Toán 22 = 12+4+6; Lý/Hóa/Sinh 28 = 18+4+6; Anh 40 trắc nghiệm) — **cần đối chiếu nguồn chính thức của Bộ GD&ĐT mỗi năm**. Cột “Có” là số câu của môn trong toàn ngân hàng (mọi lớp).

| Môn | Loại | Cần | Có | Thiếu | Kết luận |
| --- | --- | ---: | ---: | ---: | --- |
| Toán học | Trắc nghiệm | 12 | 18 | 0 | ⚠ đủ nhưng ít để xoay đề |
| Toán học | Đúng/Sai | 4 | 9 | 0 | ✅ đủ |
| Toán học | Trả lời ngắn | 6 | 9 | 0 | ⚠ đủ nhưng ít để xoay đề |
| Vật lí | Trắc nghiệm | 18 | 165 | 0 | ✅ đủ |
| Vật lí | Đúng/Sai | 4 | 59 | 0 | ✅ đủ |
| Vật lí | Trả lời ngắn | 6 | 53 | 0 | ✅ đủ |
| Hóa học | Trắc nghiệm | 18 | 6 | **12** | ❌ thiếu |
| Hóa học | Đúng/Sai | 4 | 4 | 0 | ⚠ đủ nhưng ít để xoay đề |
| Hóa học | Trả lời ngắn | 6 | 3 | **3** | ❌ thiếu |
| Sinh học | Trắc nghiệm | 18 | 6 | **12** | ❌ thiếu |
| Sinh học | Đúng/Sai | 4 | 3 | **1** | ❌ thiếu |
| Sinh học | Trả lời ngắn | 6 | 4 | **2** | ❌ thiếu |
| Tiếng Anh | Trắc nghiệm | 40 | 26 | **14** | ❌ thiếu |

Khả thi theo môn: **Toán học** ✅ · **Vật lí** ✅ · **Hóa học** ❌ thiếu 15 câu · **Sinh học** ❌ thiếu 15 câu · **Tiếng Anh** ❌ thiếu 14 câu

Mẫu theo từng lớp (nếu giáo viên muốn đề chỉ gồm câu của một lớp):

| Môn | Lớp 10 | Lớp 11 | Lớp 12 |
| --- | --- | --- | --- |
| Toán học | ❌ thiếu 14 | ❌ thiếu 10 | ❌ thiếu 6 |
| Vật lí | ❌ thiếu 23 | ✅ | ❌ thiếu 24 |
| Hóa học | ❌ thiếu 24 | ❌ thiếu 23 | ❌ thiếu 24 |
| Sinh học | ❌ thiếu 24 | ❌ thiếu 24 | ❌ thiếu 23 |
| Tiếng Anh | ❌ thiếu 33 | ❌ thiếu 34 | ❌ thiếu 27 |

## 5. Chi tiết theo chuyên đề

Số câu theo loại: TN = trắc nghiệm, ĐS = Đúng/Sai, TLN = trả lời ngắn, KT = kéo-thả. Chuyên đề **≤ 2 câu** được đánh dấu ⚠.

### Toán học

| Lớp | Chuyên đề | TN | ĐS | TLN | KT | Tổng |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 10 | Hàm số bậc hai | 2 | 1 | 1 | 1 | **5** |
| 10 | Mệnh đề và tập hợp | 2 | 1 | 1 | 0 | **4** |
| 11 | Cấp số cộng và cấp số nhân | 2 | 1 | 1 | 0 | **4** |
| 11 | Đạo hàm | 2 | 1 | 1 | 1 | **5** |
| 11 | Quan hệ vuông góc trong không gian | 2 | 1 | 1 | 0 | **4** |
| 12 | Nguyên hàm và tích phân | 2 | 1 | 1 | 1 | **5** |
| 12 | Ứng dụng đạo hàm khảo sát hàm số | 2 | 1 | 1 | 0 | **4** |
| 12 | Vectơ và hệ tọa độ trong không gian | 2 | 1 | 1 | 0 | **4** |
| 12 | Xác suất có điều kiện | 2 | 1 | 1 | 0 | **4** |

### Vật lí

| Lớp | Chuyên đề | TN | ĐS | TLN | KT | Tổng |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 10 | Các định luật Newton | 2 | 0 | 0 | 1 | **3** |
| 10 | Động học chất điểm | 1 | 1 | 1 | 1 | **4** |
| 11 | Dao động điều hòa | 73 | 9 | 14 | 6 | **102** |
| 11 | Dao động tắt dần và dao động cưỡng bức | 10 | 4 | 1 | 2 | **17** |
| 11 | Dòng điện và điện trở | 7 | 3 | 2 | 4 | **16** |
| 11 | Điện trường | 15 | 8 | 6 | 7 | **36** |
| 11 | Giao thoa sóng và ánh sáng | 5 | 3 | 3 | 2 | **13** |
| 11 | Năng lượng trong dao động điều hòa | 16 | 7 | 6 | 1 | **30** |
| 11 | Năng lượng và công suất điện | 6 | 3 | 4 | 0 | **13** |
| 11 | Nguồn điện và định luật Ohm toàn mạch | 7 | 6 | 4 | 4 | **21** |
| 11 | Sóng cơ và sóng âm | 7 | 4 | 3 | 2 | **16** |
| 11 | Sóng dừng | 4 | 3 | 3 | 3 | **13** |
| 11 | Sóng điện từ | 4 | 2 | 1 | 1 | **8** |
| 11 | Tụ điện | 6 | 5 | 4 | 2 | **17** |
| 12 | Khí lí tưởng | 1 | 0 | 1 | 1 | **3** |
| 12 | Vật lí hạt nhân | 1 | 1 | 0 | 1 | **3** |

### Hóa học

| Lớp | Chuyên đề | TN | ĐS | TLN | KT | Tổng |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 10 | Cấu tạo nguyên tử | 1 | 0 | 1 | 1 | **3** |
| 10 | Liên kết hóa học | 1 | 1 | 0 | 1 | **3** |
| 11 | Nitrogen – Sulfur | 1 | 1 | 0 | 1 | **3** |
| 11 | Sự điện li | 1 | 1 | 1 | 1 | **4** |
| 12 | Đại cương về kim loại | 1 | 1 | 0 | 1 | **3** |
| 12 | Ester – Lipid | 1 | 0 | 1 | 1 | **3** |

### Sinh học

| Lớp | Chuyên đề | TN | ĐS | TLN | KT | Tổng |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 10 | Cấu trúc tế bào | 1 | 1 | 0 | 1 | **3** |
| 10 | Thành phần hóa học của tế bào | 1 | 0 | 1 | 1 | **3** |
| 11 | Cảm ứng ở động vật | 1 | 1 | 0 | 1 | **3** |
| 11 | Quang hợp ở thực vật | 1 | 0 | 1 | 1 | **3** |
| 12 | Di truyền học | 1 | 0 | 2 | 1 | **4** |
| 12 | Tiến hóa | 1 | 1 | 0 | 1 | **3** |

### Tiếng Anh

| Lớp | Chuyên đề | TN | ĐS | TLN | KT | Tổng |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 10 | Ngữ âm ⚠ | 2 | 0 | 0 | 0 | **2** |
| 10 | Thì của động từ | 2 | 1 | 1 | 0 | **4** |
| 10 | Trọng âm ⚠ | 1 | 0 | 0 | 0 | **1** |
| 10 | Từ vựng theo chủ đề | 2 | 1 | 1 | 1 | **5** |
| 11 | Câu điều kiện | 2 | 1 | 1 | 0 | **4** |
| 11 | Mệnh đề quan hệ | 2 | 1 | 1 | 1 | **5** |
| 11 | Ngữ âm ⚠ | 1 | 0 | 0 | 0 | **1** |
| 11 | Trọng âm ⚠ | 1 | 0 | 0 | 0 | **1** |
| 12 | Câu tường thuật | 2 | 1 | 1 | 0 | **4** |
| 12 | Điền từ vào đoạn văn | 4 | 0 | 0 | 0 | **4** |
| 12 | Đọc hiểu và từ vựng | 5 | 1 | 1 | 1 | **8** |
| 12 | Ngữ âm ⚠ | 1 | 0 | 0 | 0 | **1** |
| 12 | Trọng âm ⚠ | 1 | 0 | 0 | 0 | **1** |

## 6. Khoảng trống nên ưu tiên biên soạn

Tổ hợp môn × lớp có **dưới 10 câu**:

| Môn | Lớp | Số câu |
| --- | ---: | ---: |
| Vật lí | 12 | 6 |
| Hóa học | 10 | 6 |
| Hóa học | 12 | 6 |
| Sinh học | 10 | 6 |
| Sinh học | 11 | 6 |
| Vật lí | 10 | 7 |
| Hóa học | 11 | 7 |
| Sinh học | 12 | 7 |
| Toán học | 10 | 9 |

### Thiên lệch vị trí đáp án đúng (trắc nghiệm)

| Đáp án | A | B | C | D |
| --- | ---: | ---: | ---: | ---: |
| Số câu | 51 | 90 | 49 | 31 |
| Tỉ lệ | 23% | 41% | 22% | 14% |

Ứng dụng **không xáo thứ tự phương án** khi hiển thị, nên nếu một đáp án chiếm quá nhiều, học sinh có thể đoán mò theo vị trí. Kỳ vọng ≈ 25% mỗi đáp án khi biên soạn thêm.


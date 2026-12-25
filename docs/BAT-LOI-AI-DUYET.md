# Phiếu duyệt lời giải mẫu "Bắt lỗi AI"

26 câu, 42 bản sai. Do Claude soạn, **chưa có giáo viên duyệt**. Tệp này được tạo tự động từ `public/check-data.js`.

Với mỗi bản, xin thầy cô xem: bản đúng có đúng từng bước không; bản sai có sai **đúng một chỗ** và sai rõ ràng không; lời giải thích có chính xác và dễ hiểu với học sinh không.

## Câu 1. Vật lí 11 (`phy_11_19`)

Một vật nhỏ dao động điều hòa dọc theo trục Ox (vị trí cân bằng ở O) với biên độ 5 cm và tần số 10 Hz. Khi vật có li độ 3 cm thì tốc độ của vật bằng

A. 251,32 cm/s. · B. 287,9 cm/s. · C. 314,2 cm/s. · D. 50,0 cm/s.

Đáp án trong ngân hàng: **A**

**Bản đúng**

1. ω = 2πf = 2π · 10 = 20π rad/s.
2. Tốc độ của vật: v = ω√(A² − x²) = 20π · √(5² − 3²) = 80π cm/s.
3. Đổi ra số: 80π ≈ 251,32 cm/s. Chọn A.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. ω = 2πf = 2π · 10 = 20π rad/s.
2. **[SAI]** Tốc độ của vật: v = ωA = 20π · 5 = 100π cm/s.
3. Đổi ra số: 100π ≈ 314,2 cm/s. Chọn C.

- Giải thích: ωA là tốc độ cực đại, chỉ đúng khi vật ở vị trí cân bằng. Ở đây vật có li độ 3 cm.
- Cách phát hiện nhanh: Đề cho li độ 3 cm mà lời giải không dùng tới. Một dữ kiện bị bỏ không là dấu hiệu nên kiểm lại.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 2. Vật lí 11 (`phy_11_60`)

Một vật dao động điều hòa trên đoạn thẳng dài 10 cm. Trong thời gian 6,28 s vật đi được quãng đường 200 cm. Lấy π = 3,14. Tốc độ cực đại của vật đạt được bằng bao nhiêu cm/s?

Đáp án trong ngân hàng: **50**

**Bản đúng**

1. Quỹ đạo dài 10 cm nên biên độ A = 10 : 2 = 5 cm.
2. Mỗi chu kì vật đi được 4A = 4 · 5 = 20 cm, nên 200 cm ứng với 200 : 20 = 10 chu kì.
3. Chu kì T = 6,28 : 10 = 0,628 s, suy ra ω = 2π : T = 6,28 : 0,628 = 10 rad/s.
4. Tốc độ cực đại: v = ωA = 10 · 5 = 50 cm/s.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Quỹ đạo dài 10 cm nên biên độ A = 10 : 2 = 5 cm.
2. **[SAI]** Mỗi chu kì vật đi được 2A = 2 · 5 = 10 cm, nên 200 cm ứng với 200 : 10 = 20 chu kì.
3. Chu kì T = 6,28 : 20 = 0,314 s, suy ra ω = 2π : T = 6,28 : 0,314 = 20 rad/s.
4. Tốc độ cực đại: v = ωA = 20 · 5 = 100 cm/s.

- Giải thích: Trong một chu kì vật đi sang biên bên kia rồi quay về, tức 4A chứ không phải 2A.
- Cách phát hiện nhanh: Hình dung vật chạy từ biên này sang biên kia: mới được nửa chu kì mà đã đi 2A.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Quỹ đạo dài 10 cm nên biên độ A = 10 : 2 = 5 cm.
2. Mỗi chu kì vật đi được 4A = 4 · 5 = 20 cm, nên 200 cm ứng với 200 : 20 = 10 chu kì.
3. Chu kì T = 6,28 : 10 = 0,628 s, suy ra ω = 2π : T = 6,28 : 0,628 = 10 rad/s.
4. **[SAI]** Tốc độ cực đại: v = ω²A = 10² · 5 = 500 cm/s.

- Giải thích: ω²A là gia tốc cực đại. Tốc độ cực đại là ωA.
- Cách phát hiện nhanh: Xem đơn vị: ω²A có đơn vị cm/s², không phải cm/s.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 3. Vật lí 11 (`phy_11_137`)

Một vật nhỏ có khối lượng m = 200 g dao động điều hòa với tần số góc ω = 10 rad/s và biên độ A = 4 cm. Tính cơ năng của vật theo đơn vị mJ.

Đáp án trong ngân hàng: **16**

**Bản đúng**

1. Đổi đơn vị: m = 200 g = 0,2 kg; A = 4 cm = 0,04 m.
2. Cơ năng: W = ½mω²A² = ½ · 0,2 · 10² · 0,04² = 0,016 J.
3. Đổi ra milijun: 0,016 J = 16 mJ.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đổi đơn vị: m = 200 g = 0,2 kg; A = 4 cm = 0,04 m.
2. **[SAI]** Cơ năng: W = mω²A² = 0,2 · 10² · 0,04² = 0,032 J.
3. Đổi ra milijun: 0,032 J = 32 mJ.

- Giải thích: Thiếu hệ số ½. Cơ năng là W = ½mω²A².
- Cách phát hiện nhanh: Nhớ lại động năng ½mv²: khi v = ωA thì được ½mω²A², nên hệ số ½ phải còn.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. **[SAI]** Đổi đơn vị: m = 200 g = 0,2 kg; A = 4 cm = 0,4 m.
2. Cơ năng: W = ½mω²A² = ½ · 0,2 · 10² · 0,4² = 1,6 J.
3. Đổi ra milijun: 1,6 J = 1600 mJ.

- Giải thích: 4 cm = 0,04 m. Lời giải chỉ chia cho 10.
- Cách phát hiện nhanh: Ước lượng bằng vật thật: 0,4 m là 40 cm, dài hơn một thước kẻ học sinh.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 4. Vật lí 11 (`phy_11_34`)

Một vật có m = 500 g dao động điều hòa với phương trình dao động x = 2cos(10t + π/3) (cm). Lấy π² ≈ 10. Tại thời điểm t = 0 thì động năng của vật bằng

A. 15,0 mJ. · B. 7,5 mJ. · C. 2,5 mJ. · D. 75,0 J.

Đáp án trong ngân hàng: **B**

**Bản đúng**

1. Đổi đơn vị: m = 500 g = 0,5 kg; A = 2 cm = 0,02 m.
2. Cơ năng: W = ½mω²A² = ½ · 0,5 · 10² · 0,02² = 0,01 J, tức 10 mJ.
3. Tại t = 0: x = 2cos(π/3) = 1 cm, đúng bằng A/2.
4. Thế năng tỉ lệ với x², nên Wt = W : 4 = 10 : 4 = 2,5 mJ.
5. Động năng: Wđ = W − Wt = 10 − 2,5 = 7,5 mJ. Chọn B.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đổi đơn vị: m = 500 g = 0,5 kg; A = 2 cm = 0,02 m.
2. **[SAI]** Cơ năng: W = mω²A² = 0,5 · 10² · 0,02² = 0,02 J, tức 20 mJ.
3. Tại t = 0: x = 2cos(π/3) = 1 cm, đúng bằng A/2.
4. Thế năng tỉ lệ với x², nên Wt = W : 4 = 20 : 4 = 5 mJ.
5. Động năng: Wđ = W − Wt = 20 − 5 = 15 mJ. Chọn A.

- Giải thích: Thiếu hệ số ½. Cơ năng là W = ½mω²A², tức 10 mJ.
- Cách phát hiện nhanh: Nhớ lại động năng ½mv²: khi v = ωA thì được ½mω²A², nên hệ số ½ phải còn.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Đổi đơn vị: m = 500 g = 0,5 kg; A = 2 cm = 0,02 m.
2. Cơ năng: W = ½mω²A² = ½ · 0,5 · 10² · 0,02² = 0,01 J, tức 10 mJ.
3. Tại t = 0: x = 2cos(π/3) = 1 cm, đúng bằng A/2.
4. Thế năng tỉ lệ với x², nên Wt = W : 4 = 10 : 4 = 2,5 mJ.
5. **[SAI]** Đề hỏi năng lượng của vật tại đó, nên Wđ = Wt = 2,5 mJ. Chọn C.

- Giải thích: 2,5 mJ là thế năng. Động năng là phần còn lại: 10 − 2,5 = 7,5 mJ.
- Cách phát hiện nhanh: Cộng thử: động năng và thế năng phải có tổng bằng cơ năng 10 mJ. Ở đây 2,5 + 2,5 chỉ được 5 mJ.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 5. Vật lí 11 (`phy_11_61`)

Đồ thị biểu diễn sự phụ thuộc của động năng của một con lắc lò xo vào thời gian (t tính bằng ms) có các đặc điểm: tại t = 0 động năng bằng một nửa giá trị cực đại và đang tăng; động năng đạt cực đại rồi giảm và bằng 0 lần đầu tiên tại t = 10 ms. Tần số dao động của con lắc bằng bao nhiêu Hz?

Đáp án trong ngân hàng: **37,5**

**Bản đúng**

1. Gọi T′ là chu kì của động năng. Động năng tăng từ một nửa lên cực đại mất T′/4, rồi giảm về 0 mất thêm T′/2.
2. Vậy ¾T′ = 10 ms, suy ra T′ = 40/3 ms.
3. Trong một dao động, động năng đạt cực đại hai lần, nên chu kì dao động là T = 2T′ = 80/3 ms.
4. Tần số dao động: f = 1 : T = 1000 : (80/3) = 37,5 Hz.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Gọi T′ là chu kì của động năng. Động năng tăng từ một nửa lên cực đại mất T′/4, rồi giảm về 0 mất thêm T′/2.
2. Vậy ¾T′ = 10 ms, suy ra T′ = 40/3 ms.
3. **[SAI]** Động năng biến thiên cùng nhịp với dao động, nên chu kì dao động là T = T′ = 40/3 ms.
4. Tần số dao động: f = 1 : T = 1000 : (40/3) = 75 Hz.

- Giải thích: Trong một dao động, vật qua vị trí cân bằng hai lần nên động năng đạt cực đại hai lần. Vì vậy T = 2T′.
- Cách phát hiện nhanh: Đếm trên hình: từ biên này sang biên kia rồi về, vật chạy nhanh nhất mấy lần?
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 6. Vật lí 11 (`phy_11_139`)

Một vật dao động điều hòa với chu kì T = 1,2 s. Tính khoảng thời gian ngắn nhất (theo đơn vị giây) để vật đi từ vị trí cân bằng đến vị trí có li độ bằng một nửa biên độ.

Đáp án trong ngân hàng: **0,1**

**Bản đúng**

1. Từ vị trí cân bằng ra tới biên mất T/4 = 1,2 : 4 = 0,3 s.
2. Trên đường tròn, tới x = A/2 vật quét góc π/6, còn ra tới biên là π/2, nên thời gian bằng một phần ba: 0,3 : 3 = 0,1 s.
3. Vậy khoảng thời gian ngắn nhất là 0,1 s.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Từ vị trí cân bằng ra tới biên mất T/4 = 1,2 : 4 = 0,3 s.
2. **[SAI]** Điểm x = A/2 ở chính giữa đoạn đường đó, nên vật tới đó sau một nửa thời gian: 0,3 : 2 = 0,15 s.
3. Vậy khoảng thời gian ngắn nhất là 0,15 s.

- Giải thích: Chia thời gian theo quãng đường chỉ đúng khi vật đi đều. Ở gần vị trí cân bằng vật đi nhanh hơn, nên mất ít hơn một nửa thời gian: 0,1 s.
- Cách phát hiện nhanh: Hỏi lại: bước này có ngầm coi tốc độ là không đổi không?
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 7. Vật lí 11 (`phy_11_186`)

Trong thí nghiệm giao thoa sóng trên mặt nước, hai nguồn kết hợp cùng pha S₁ và S₂ đặt cách nhau 10 cm dao động với bước sóng λ = 2,2 cm. Tính tổng số điểm dao động với biên độ cực đại trên đoạn thẳng S₁S₂.

Đáp án trong ngân hàng: **9**

**Bản đúng**

1. Hai nguồn cùng pha nên điểm có biên độ cực đại thỏa mãn d₂ − d₁ = kλ.
2. Trên đoạn S₁S₂: |k| < S₁S₂ : λ = 10 : 2,2 ≈ 4,55.
3. Vì k nguyên nên k chạy từ −4 đến 4.
4. Có 4 giá trị âm, 4 giá trị dương và k = 0, tổng cộng 4 + 4 + 1 = 9 điểm.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Hai nguồn cùng pha nên điểm có biên độ cực đại thỏa mãn d₂ − d₁ = kλ.
2. Trên đoạn S₁S₂: |k| < S₁S₂ : λ = 10 : 2,2 ≈ 4,55.
3. Vì k nguyên nên k chạy từ −4 đến 4.
4. **[SAI]** Có 4 giá trị âm và 4 giá trị dương, tổng cộng 4 + 4 = 8 điểm.

- Giải thích: Bỏ sót k = 0, tức điểm chính giữa S₁S₂. Hai nguồn cùng pha thì điểm đó là cực đại.
- Cách phát hiện nhanh: Các điểm cực đại xếp đối xứng qua điểm giữa. Điểm giữa cũng là cực đại nên tổng số phải lẻ.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 8. Vật lí 11 (`phy_11_190`)

Một sợi dây dài 70 cm có một đầu cố định và một đầu tự do đang có sóng dừng với tần số f = 50 Hz. Quan sát thấy trên dây có 4 nút sóng (tính cả đầu cố định). Tính tốc độ truyền sóng trên dây theo đơn vị m/s.

Đáp án trong ngân hàng: **20**

**Bản đúng**

1. Đầu cố định là một nút, đầu tự do là một bụng.
2. Dây có 4 nút nên chiều dài gồm 3 nửa bước sóng và thêm một phần tư bước sóng: 70 = 1,75λ.
3. Suy ra λ = 70 : 1,75 = 40 cm, tức 0,4 m.
4. Tốc độ truyền sóng: v = λf = 0,4 · 50 = 20 m/s.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đầu cố định là một nút, đầu tự do là một bụng.
2. **[SAI]** Dây có 4 nút nên chiều dài gồm 3 nửa bước sóng: 70 = 1,5λ.
3. Suy ra λ = 70 : 1,5 ≈ 46,7 cm, tức 0,467 m.
4. Tốc độ truyền sóng: v = λf = 0,467 · 50 ≈ 23,3 m/s.

- Giải thích: Ba nửa bước sóng chỉ đi từ nút đầu tới nút cuối. Từ nút cuối ra đầu tự do còn thêm một phần tư bước sóng.
- Cách phát hiện nhanh: Vẽ nhanh sợi dây: nếu chiều dài đúng bằng 3 nửa bước sóng thì cả hai đầu đều là nút, trái với bước 1.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 9. Vật lí 11 (`phy_11_233`)

Hai điện tích điểm q₁ = 2·10⁻⁶ C và q₂ = −3·10⁻⁶ C đặt cách nhau 30 cm trong chân không. Lấy k = 9·10⁹ N·m²/C². Tính độ lớn lực tương tác tĩnh điện giữa hai điện tích theo đơn vị Niutơn (N).

Đáp án trong ngân hàng: **0,6**

**Bản đúng**

1. Đổi đơn vị: r = 30 cm = 0,3 m.
2. Tích độ lớn hai điện tích: |q₁q₂| = 2·10⁻⁶ · 3·10⁻⁶ = 6·10⁻¹² C².
3. Lực tương tác: F = k|q₁q₂| : r² = 9·10⁹ · 6·10⁻¹² : 0,3² = 0,6 N.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đổi đơn vị: r = 30 cm = 0,3 m.
2. Tích độ lớn hai điện tích: |q₁q₂| = 2·10⁻⁶ · 3·10⁻⁶ = 6·10⁻¹² C².
3. **[SAI]** Lực tương tác: F = k|q₁q₂| : r = 9·10⁹ · 6·10⁻¹² : 0,3 = 0,18 N.

- Giải thích: Lực tỉ lệ nghịch với bình phương khoảng cách, nên phải chia cho r², không phải r.
- Cách phát hiện nhanh: Xem đơn vị của k là N·m²/C². Muốn ra niutơn thì phải chia cho m², tức cho r².
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 10. Vật lí 11 (`phy_11_235`)

Hai điện tích điểm q₁ = 2·10⁻⁸ C và q₂ = 8·10⁻⁸ C đặt cố định tại hai điểm A và B cách nhau 12 cm trong không khí. Tính khoảng cách (theo đơn vị cm) từ điểm A đến điểm M có cường độ điện trường tổng hợp bằng không.

Đáp án trong ngân hàng: **4**

**Bản đúng**

1. Hai điện tích cùng dấu nên điểm M nằm giữa A và B. Đặt AM = x (cm), khi đó BM = 12 − x.
2. Hai điện trường tại M có độ lớn bằng nhau: q₁/x² = q₂/(12 − x)², nên (12 − x)/x = √(q₂/q₁) = 2.
3. Suy ra 12 = 3x, tức x = 12 : 3 = 4 cm.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Hai điện tích cùng dấu nên điểm M nằm giữa A và B. Đặt AM = x (cm), khi đó BM = 12 − x.
2. **[SAI]** Hai điện trường tại M có độ lớn bằng nhau: q₁/x = q₂/(12 − x), nên (12 − x)/x = q₂/q₁ = 4.
3. Suy ra 12 = 5x, tức x = 12 : 5 = 2,4 cm.

- Giải thích: Cường độ điện trường tỉ lệ nghịch với bình phương khoảng cách: q₁/x² = q₂/(12 − x)².
- Cách phát hiện nhanh: Thử lại kết quả: tại x = 2,4 cm, tính q₁/x² và q₂/(12 − x)² sẽ thấy hai số không bằng nhau.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 11. Vật lí 11 (`phy_11_241`)

Hai tụ điện có điện dung C₁ = 6 μF và C₂ = 3 μF được mắc nối tiếp với nhau. Tính điện dung tương đương của bộ tụ theo đơn vị μF.

Đáp án trong ngân hàng: **2**

**Bản đúng**

1. Hai tụ mắc nối tiếp nên nghịch đảo của điện dung cộng lại: 1/C = 1/C₁ + 1/C₂.
2. Thay số: 1/C = 1/6 + 1/3 = 1/2.
3. Vậy điện dung tương đương là C = 2 : 1 = 2 μF.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Hai tụ mắc nối tiếp nên nghịch đảo của điện dung cộng lại: 1/C = 1/C₁ + 1/C₂.
2. Thay số: 1/C = 1/6 + 1/3 = 1/2.
3. **[SAI]** Vậy điện dung tương đương là C = 1 : 2 = 0,5 μF.

- Giải thích: 1/2 là giá trị của 1/C. Phải lấy nghịch đảo mới ra C = 2 μF.
- Cách phát hiện nhanh: Thay ngược lại: nếu C = 0,5 thì 1/C = 2, không khớp với 1/2 ở bước 2.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Hai tụ mắc nối tiếp nên nghịch đảo của điện dung cộng lại: 1/C = 1/C₁ + 1/C₂.
2. **[SAI]** Thay số: 1/C = 1/6 + 1/3 = 2/9.
3. Vậy điện dung tương đương là C = 9 : 2 = 4,5 μF.

- Giải thích: Cộng phân số phải quy đồng: 1/6 + 2/6 = 3/6 = 1/2. Lời giải đã cộng tử với tử, mẫu với mẫu.
- Cách phát hiện nhanh: Tụ nối tiếp có điện dung nhỏ hơn tụ nhỏ nhất, tức dưới 3 μF. Kết quả 4,5 μF là vô lí.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 12. Vật lí 11 (`phy_11_286`)

Trong mạch điện kín gồm nguồn điện có suất điện động ℰ = 9 V, điện trở trong r = 1 Ω mắc với điện trở ngoài R = 8 Ω, tính hiệu điện thế mạch ngoài theo đơn vị Vôn (V).

Đáp án trong ngân hàng: **8**

**Bản đúng**

1. Nguồn, điện trở trong và điện trở ngoài nối tiếp nhau, nên dòng điện qua chúng như nhau.
2. Cường độ dòng điện: I = ℰ : (R + r) = 9 : (8 + 1) = 1 A.
3. Hiệu điện thế mạch ngoài: U = I · R = 1 · 8 = 8 V.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Nguồn, điện trở trong và điện trở ngoài nối tiếp nhau, nên dòng điện qua chúng như nhau.
2. **[SAI]** Cường độ dòng điện: I = ℰ : R = 9 : 8 = 1,125 A.
3. Hiệu điện thế mạch ngoài: U = I · R = 1,125 · 8 = 9 V.

- Giải thích: Bỏ quên điện trở trong. Dòng điện phải đi qua cả R và r, nên I = 9 : (8 + 1) = 1 A.
- Cách phát hiện nhanh: Kết quả U = 9 V bằng đúng suất điện động. Điều đó chỉ xảy ra khi mạch hở hoặc r = 0.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Nguồn, điện trở trong và điện trở ngoài nối tiếp nhau, nên dòng điện qua chúng như nhau.
2. Cường độ dòng điện: I = ℰ : (R + r) = 9 : (8 + 1) = 1 A.
3. **[SAI]** Hiệu điện thế mạch ngoài: U = I · r = 1 · 1 = 1 V.

- Giải thích: I · r là độ giảm thế bên trong nguồn. Mạch ngoài có điện trở R = 8 Ω, nên U = 8 V.
- Cách phát hiện nhanh: R lớn gấp 8 lần r nên phần lớn hiệu điện thế phải nằm ở mạch ngoài. 1 V là quá nhỏ.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 13. Vật lí 11 (`phy_11_289`)

Tính nhiệt lượng tỏa ra (theo đơn vị kJ) trên một điện trở R = 20 Ω khi có dòng điện không đổi cường độ I = 2 A chạy qua trong thời gian 5 phút.

Đáp án trong ngân hàng: **24**

**Bản đúng**

1. Đổi thời gian: t = 5 phút = 5 · 60 = 300 s.
2. Nhiệt lượng: Q = I²Rt = 2² · 20 · 300 = 24000 J.
3. Đổi ra kilôjun: 24000 J = 24 kJ.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đổi thời gian: t = 5 phút = 5 · 60 = 300 s.
2. **[SAI]** Nhiệt lượng: Q = IRt = 2 · 20 · 300 = 12000 J.
3. Đổi ra kilôjun: 12000 J = 12 kJ.

- Giải thích: Định luật Joule – Lenz là Q = I²Rt. Lời giải quên bình phương I.
- Cách phát hiện nhanh: Tách ra: I · R là hiệu điện thế. Hiệu điện thế nhân thời gian không ra năng lượng, còn thiếu một lần nhân với I.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 14. Toán 10 (`mat_10_04`)

Tập hợp $A = \{x \in \mathbb{N} \mid 1 \le x \le 5\}$ có bao nhiêu tập con?

Đáp án trong ngân hàng: **32**

**Bản đúng**

1. Liệt kê: $A = \{1; 2; 3; 4; 5\}$, có $5$ phần tử.
2. Mỗi phần tử có $2$ lựa chọn: thuộc hoặc không thuộc tập con. Vậy có $2^5 = 32$ tập con.
3. Số này đã gồm cả tập rỗng và chính $A$. Đáp án là $32$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Liệt kê: $A = \{1; 2; 3; 4; 5\}$, có $5$ phần tử.
2. **[SAI]** Mỗi phần tử có $2$ lựa chọn: thuộc hoặc không thuộc tập con. Vậy có $2 \cdot 5 = 10$ tập con.
3. Số này đã gồm cả tập rỗng và chính $A$. Đáp án là $10$.

- Giải thích: Các lựa chọn xảy ra liên tiếp nên phải nhân: $2 \cdot 2 \cdot 2 \cdot 2 \cdot 2 = 2^5 = 32$.
- Cách phát hiện nhanh: Thử với tập nhỏ: $\{1; 2; 3\}$ có $8$ tập con, trong khi $2 \cdot 3$ chỉ được $6$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Liệt kê: $A = \{1; 2; 3; 4; 5\}$, có $5$ phần tử.
2. Mỗi phần tử có $2$ lựa chọn: thuộc hoặc không thuộc tập con. Vậy có $2^5 = 32$ tập con.
3. **[SAI]** Tập rỗng không có phần tử nào nên không tính. Còn lại $32 - 1 = 31$ tập con.

- Giải thích: Tập rỗng là tập con của mọi tập hợp nên phải được tính. Đáp án là $32$.
- Cách phát hiện nhanh: Thử với tập có một phần tử $\{1\}$: các tập con là $\varnothing$ và $\{1\}$, đủ $2^1 = 2$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 15. Toán 10 (`mat_10_05`)

Parabol $y = x^2 - 4x + 3$ có đỉnh là điểm nào sau đây?

A. $I(-2; 15)$ · B. $I(2; -1)$ · C. $I(4; 3)$ · D. $I(1; 0)$

Đáp án trong ngân hàng: **B**

**Bản đúng**

1. Xác định hệ số: $a = 1$, $b = -4$, $c = 3$.
2. Hoành độ đỉnh: $x = -\dfrac{b}{2a} = \dfrac{4}{2} = 2$.
3. Tung độ đỉnh: $y = 2^2 - 4 \cdot 2 + 3 = -1$.
4. Vậy đỉnh là $I(2; -1)$. Chọn B.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Xác định hệ số: $a = 1$, $b = -4$, $c = 3$.
2. **[SAI]** Hoành độ đỉnh: $x = \dfrac{b}{2a} = \dfrac{-4}{2} = -2$.
3. Tung độ đỉnh: $y = (-2)^2 - 4 \cdot (-2) + 3 = 15$.
4. Vậy đỉnh là $I(-2; 15)$. Chọn A.

- Giải thích: Thiếu dấu trừ. Hoành độ đỉnh là $x = -\dfrac{b}{2a} = 2$.
- Cách phát hiện nhanh: Parabol có $a > 0$ nên đỉnh là điểm thấp nhất. Nhưng tại $x = 0$ đã có $y = 3$, thấp hơn $15$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 16. Toán 10 (`mat_10_08`)

Giá trị nhỏ nhất của hàm số $y = x^2 - 6x + 5$ bằng bao nhiêu?

Đáp án trong ngân hàng: **-4**

**Bản đúng**

1. Hệ số $a = 1 > 0$ nên hàm số đạt giá trị nhỏ nhất tại đỉnh của parabol.
2. Hoành độ đỉnh: $x = -\dfrac{b}{2a} = \dfrac{6}{2} = 3$.
3. Giá trị nhỏ nhất: $y = 3^2 - 6 \cdot 3 + 5 = 9 - 18 + 5 = -4$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Hệ số $a = 1 > 0$ nên hàm số đạt giá trị nhỏ nhất tại đỉnh của parabol.
2. Hoành độ đỉnh: $x = -\dfrac{b}{2a} = \dfrac{6}{2} = 3$.
3. **[SAI]** Giá trị nhỏ nhất nằm ở đỉnh, nên giá trị nhỏ nhất của hàm số bằng $3$.

- Giải thích: $3$ là giá trị của $x$, nơi hàm số đạt giá trị nhỏ nhất. Giá trị nhỏ nhất là $y(3) = -4$.
- Cách phát hiện nhanh: Thử một điểm khác: $y(2) = 4 - 12 + 5 = -3$, đã nhỏ hơn $3$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Hệ số $a = 1 > 0$ nên hàm số đạt giá trị nhỏ nhất tại đỉnh của parabol.
2. Hoành độ đỉnh: $x = -\dfrac{b}{2a} = \dfrac{6}{2} = 3$.
3. **[SAI]** Giá trị nhỏ nhất: $y = 3^2 - 6 \cdot 3 + 5 = 9 - 18 + 5 = 4$.

- Giải thích: $9 - 18 + 5 = -4$. Lời giải làm rơi dấu trừ.
- Cách phát hiện nhanh: Nhẩm lại phép tính cuối: $9 + 5 = 14$, còn thiếu $4$ mới bằng $18$ nên kết quả phải âm.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 17. Toán 11 (`mat_11_02`)

Cho cấp số nhân $(u_n)$ có $u_1 = 2$ và công bội $q = 3$. Tổng $4$ số hạng đầu tiên $S_4$ bằng:

A. $54$ · B. $80$ · C. $160$ · D. $26$

Đáp án trong ngân hàng: **B**

**Bản đúng**

1. Dãy là cấp số nhân có $u_1 = 2$ và $q = 3$, nên $S_n = \dfrac{u_1(q^n - 1)}{q - 1}$.
2. Với $4$ số hạng, lũy thừa là $q^4$: $3^4 - 1 = 80$.
3. Nhân với $u_1$ rồi chia cho $q - 1$: $S_4 = \dfrac{2 \cdot 80}{2} = 80$.
4. Chọn B.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Dãy là cấp số nhân có $u_1 = 2$ và $q = 3$, nên $S_n = \dfrac{u_1(q^n - 1)}{q - 1}$.
2. **[SAI]** Với $4$ số hạng, lũy thừa là $q^3$: $3^3 - 1 = 26$.
3. Nhân với $u_1$ rồi chia cho $q - 1$: $S_4 = \dfrac{2 \cdot 26}{2} = 26$.
4. Chọn D.

- Giải thích: Trong công thức tổng, số mũ bằng số số hạng: $q^4$. Số mũ $n - 1$ là của số hạng $u_n$.
- Cách phát hiện nhanh: Cộng tay vì chỉ có bốn số: $2 + 6 + 18 + 54 = 80$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Dãy là cấp số nhân có $u_1 = 2$ và $q = 3$, nên $S_n = \dfrac{u_1(q^n - 1)}{q - 1}$.
2. Với $4$ số hạng, lũy thừa là $q^4$: $3^4 - 1 = 80$.
3. **[SAI]** Nhân với $u_1$: $S_4 = 2 \cdot 80 = 160$.
4. Chọn C.

- Giải thích: Quên chia cho $q - 1 = 2$. Đúng ra $S_4 = \dfrac{160}{2} = 80$.
- Cách phát hiện nhanh: So với công thức ở bước 1: mẫu số $q - 1$ đã biến mất. Cộng tay $2 + 6 + 18 + 54$ cũng thấy ngay.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 18. Toán 11 (`mat_11_04`)

Cho cấp số nhân $(u_n)$ có $u_1 = 1$ và $u_4 = 27$. Công bội $q$ ($q > 0$) bằng bao nhiêu?

Đáp án trong ngân hàng: **3**

**Bản đúng**

1. Từ $u_1$ đến $u_4$ phải nhân với $q$ ba lần, nên $u_4 = u_1 \cdot q^3$.
2. Thay $u_1 = 1$ và $u_4 = 27$: $q^3 = 27$.
3. Suy ra $q = \sqrt[3]{27} = 3$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. **[SAI]** Số hạng thứ tư ứng với số mũ $4$, nên $u_4 = u_1 \cdot q^4$.
2. Thay $u_1 = 1$ và $u_4 = 27$: $q^4 = 27$.
3. Suy ra $q = \sqrt[4]{27} \approx 2{,}28$.

- Giải thích: $u_2 = u_1 q$, $u_3 = u_1 q^2$, nên $u_4 = u_1 q^3$. Số mũ kém số thứ tự một đơn vị.
- Cách phát hiện nhanh: Thử công thức với $n = 1$: nếu số mũ bằng số thứ tự thì $u_1 = u_1 \cdot q$, vô lí.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Từ $u_1$ đến $u_4$ phải nhân với $q$ ba lần, nên $u_4 = u_1 \cdot q^3$.
2. Thay $u_1 = 1$ và $u_4 = 27$: $q^3 = 27$.
3. **[SAI]** Suy ra $q = \dfrac{27}{3} = 9$.

- Giải thích: $q^3 = 27$ thì phải lấy căn bậc ba, được $q = 3$. Chia cho $3$ chỉ đúng khi $3q = 27$.
- Cách phát hiện nhanh: Thử lại: $9^3 = 729$, không phải $27$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 19. Toán 11 (`mat_11_08`)

Cho hàm số $f(x) = 2x^3 - 6x + 1$. Giá trị $f'(2)$ bằng bao nhiêu?

Đáp án trong ngân hàng: **18**

**Bản đúng**

1. Đạo hàm của $2x^3$ là $2 \cdot 3x^2 = 6x^2$.
2. Đạo hàm của $-6x$ là $-6$, đạo hàm của hằng số $1$ là $0$.
3. Vậy $f'(x) = 6x^2 - 6$.
4. Thay $x = 2$: $f'(2) = 6 \cdot 2^2 - 6 = 24 - 6 = 18$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. **[SAI]** Đạo hàm của $2x^3$ là $3x^2$.
2. Đạo hàm của $-6x$ là $-6$, đạo hàm của hằng số $1$ là $0$.
3. Vậy $f'(x) = 3x^2 - 6$.
4. Thay $x = 2$: $f'(2) = 3 \cdot 2^2 - 6 = 12 - 6 = 6$.

- Giải thích: Làm rơi hệ số $2$. Đúng ra $(2x^3)' = 2 \cdot 3x^2 = 6x^2$.
- Cách phát hiện nhanh: Nhìn hệ số: $2x^3$ tăng nhanh gấp đôi $x^3$ nên đạo hàm cũng phải gấp đôi $3x^2$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Đạo hàm của $2x^3$ là $2 \cdot 3x^2 = 6x^2$.
2. Đạo hàm của $-6x$ là $-6$, đạo hàm của hằng số $1$ là $0$.
3. Vậy $f'(x) = 6x^2 - 6$.
4. **[SAI]** Thay $x = 2$: $f'(2) = 6 \cdot 2^2 - 6 = 12^2 - 6 = 138$.

- Giải thích: Lũy thừa tính trước phép nhân: $6 \cdot 2^2 = 6 \cdot 4 = 24$, không phải $12^2$.
- Cách phát hiện nhanh: Bình phương chỉ thuộc về số $2$, không thuộc về cả tích $6 \cdot 2$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 20. Toán 12 (`mat_12_02`)

Giá trị cực đại của hàm số $y = x^3 - 3x + 2$ bằng:

A. $0$ · B. $-1$ · C. $4$ · D. $2$

Đáp án trong ngân hàng: **C**

**Bản đúng**

1. Đạo hàm $y' = 3x^2 - 3$, bằng $0$ khi $x = -1$ hoặc $x = 1$.
2. $y'$ đổi dấu từ dương sang âm khi qua $x = -1$, nên hàm số đạt cực đại tại $x = -1$.
3. Giá trị cực đại: $y(-1) = (-1)^3 - 3 \cdot (-1) + 2 = 4$.
4. Chọn C.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đạo hàm $y' = 3x^2 - 3$, bằng $0$ khi $x = -1$ hoặc $x = 1$.
2. **[SAI]** $y'$ đổi dấu từ dương sang âm khi qua $x = 1$, nên hàm số đạt cực đại tại $x = 1$.
3. Giá trị cực đại: $y(1) = 1^3 - 3 \cdot 1 + 2 = 0$.
4. Chọn A.

- Giải thích: Giữa $-1$ và $1$ thì $y' < 0$, ngoài khoảng đó $y' > 0$. Dương sang âm xảy ra tại $x = -1$.
- Cách phát hiện nhanh: Thử một điểm: $y'(0) = -3 < 0$. Vậy trước $x = 1$ hàm đang giảm, không thể đạt cực đại ở đó.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Đạo hàm $y' = 3x^2 - 3$, bằng $0$ khi $x = -1$ hoặc $x = 1$.
2. $y'$ đổi dấu từ dương sang âm khi qua $x = -1$, nên hàm số đạt cực đại tại $x = -1$.
3. **[SAI]** Điểm cực đại là $x = -1$, nên giá trị cực đại bằng $-1$.
4. Chọn B.

- Giải thích: $-1$ là giá trị của $x$. Giá trị cực đại là $y(-1) = -1 + 3 + 2 = 4$.
- Cách phát hiện nhanh: Đề hỏi "giá trị cực đại", tức là $y$. Bước này chưa thay $x$ vào hàm số.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 21. Toán 12 (`mat_12_04`)

Giá trị lớn nhất của hàm số $f(x) = -x^2 + 4x + 1$ trên đoạn $[0; 3]$ bằng bao nhiêu?

Đáp án trong ngân hàng: **5**

**Bản đúng**

1. Đạo hàm $f'(x) = -2x + 4$, bằng $0$ khi $x = 2$, thuộc đoạn $[0; 3]$.
2. Tính các giá trị: $f(0) = 1$, $f(2) = -2^2 + 8 + 1 = 5$, $f(3) = -3^2 + 12 + 1 = 4$.
3. Số lớn nhất trong các giá trị trên là $5$. Đó là giá trị lớn nhất của hàm số.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Đạo hàm $f'(x) = -2x + 4$, bằng $0$ khi $x = 2$, thuộc đoạn $[0; 3]$.
2. **[SAI]** So sánh giá trị ở hai đầu đoạn: $f(0) = 1$ và $f(3) = -3^2 + 12 + 1 = 4$.
3. Số lớn nhất trong các giá trị trên là $4$. Đó là giá trị lớn nhất của hàm số.

- Giải thích: Bỏ sót điểm $x = 2$ vừa tìm được ở bước 1. Tại đó $f(2) = 5$, lớn hơn cả hai đầu.
- Cách phát hiện nhanh: Bước 1 tìm ra $x = 2$ mà bước sau không dùng tới. Một kết quả bị bỏ không là dấu hiệu nên kiểm lại.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Đạo hàm $f'(x) = -2x + 4$, bằng $0$ khi $x = 2$, thuộc đoạn $[0; 3]$.
2. **[SAI]** Tính các giá trị: $f(0) = 1$, $f(2) = (-2)^2 + 8 + 1 = 13$, $f(3) = (-3)^2 + 12 + 1 = 22$.
3. Số lớn nhất trong các giá trị trên là $22$. Đó là giá trị lớn nhất của hàm số.

- Giải thích: $-x^2$ nghĩa là bình phương trước rồi mới lấy dấu trừ: với $x = 2$ được $-4$, không phải $4$.
- Cách phát hiện nhanh: Parabol có $a = -1 < 0$ đạt lớn nhất tại đỉnh $x = 2$, nên $f(3)$ không thể lớn hơn $f(2)$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 22. Toán 12 (`mat_12_06`)

Cho tích phân $$I = \int_0^1 \left(3x^2 + 2x\right)dx.$$ Giá trị của $I$ bằng:

A. $3$ · B. $1$ · C. $5$ · D. $2$

Đáp án trong ngân hàng: **D**

**Bản đúng**

1. Một nguyên hàm của $3x^2$ là $x^3$.
2. Một nguyên hàm của $2x$ là $x^2$.
3. Thay cận: $I = (1^3 + 1^2) - 0 = 2$.
4. Chọn D.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Một nguyên hàm của $3x^2$ là $x^3$.
2. **[SAI]** Một nguyên hàm của $2x$ là $2x^2$.
3. Thay cận: $I = (1^3 + 2 \cdot 1^2) - 0 = 3$.
4. Chọn A.

- Giải thích: Quên chia cho số mũ mới. Nguyên hàm của $2x$ là $2 \cdot \dfrac{x^2}{2} = x^2$.
- Cách phát hiện nhanh: Đạo hàm ngược lại để thử: $(2x^2)' = 4x$, không phải $2x$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Một nguyên hàm của $3x^2$ là $x^3$.
2. Một nguyên hàm của $2x$ là $x^2$.
3. **[SAI]** Thay cận: $I = (3 \cdot 1^2 + 2 \cdot 1) - 0 = 5$.
4. Chọn C.

- Giải thích: Lời giải thay cận vào hàm ban đầu. Phải thay vào nguyên hàm $x^3 + x^2$ đã tìm ở hai bước trên.
- Cách phát hiện nhanh: Hai nguyên hàm vừa tìm được không hề xuất hiện ở bước này. Kết quả bị bỏ không là dấu hiệu nên kiểm lại.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 23. Toán 12 (`mat_12_08`)

Biết $F(x)$ là một nguyên hàm của $f(x) = 3x^2$ và $F(0) = 1$. Giá trị $F(2)$ bằng bao nhiêu?

Đáp án trong ngân hàng: **9**

**Bản đúng**

1. Nguyên hàm của $3x^2$ có dạng $F(x) = x^3 + C$.
2. Từ $F(0) = 1$ suy ra $0 + C = 1$, tức $C = 1$.
3. Thay $x = 2$: $F(2) = 2^3 + 1 = 8 + 1 = 9$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Nguyên hàm của $3x^2$ có dạng $F(x) = x^3 + C$.
2. Từ $F(0) = 1$ suy ra $0 + C = 1$, tức $C = 1$.
3. **[SAI]** Thay $x = 2$: $F(2) = 2^3 = 8$.

- Giải thích: Quên cộng $C = 1$ đã tìm ở bước 2. Đúng ra $F(2) = 8 + 1 = 9$.
- Cách phát hiện nhanh: Dùng đúng cách tính đó cho $x = 0$: được $0^3 = 0$, trái với đề cho $F(0) = 1$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Nguyên hàm của $3x^2$ có dạng $F(x) = x^3 + C$.
2. Từ $F(0) = 1$ suy ra $0 + C = 1$, tức $C = 1$.
3. **[SAI]** Thay $x = 2$: $F(2) = 2^3 + 1 = 6 + 1 = 7$.

- Giải thích: $2^3 = 2 \cdot 2 \cdot 2 = 8$, không phải $2 \cdot 3 = 6$.
- Cách phát hiện nhanh: Nhẩm lại từng lũy thừa: $2, 4, 8$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 24. Toán 12 (`mat_12_13`)

Trong không gian $Oxyz$, mặt cầu $(S)\colon x^2 + y^2 + z^2 - 2x + 4y - 6z + 5 = 0$ có bán kính bằng bao nhiêu?

Đáp án trong ngân hàng: **3**

**Bản đúng**

1. Từ các hệ số của $x, y, z$, tâm mặt cầu là $I(1; -2; 3)$.
2. Bình phương bán kính: $R^2 = 1^2 + (-2)^2 + 3^2 - 5 = 9$.
3. Vậy bán kính mặt cầu là $R = \sqrt{9} = 3$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Từ các hệ số của $x, y, z$, tâm mặt cầu là $I(1; -2; 3)$.
2. **[SAI]** Bình phương bán kính: $R^2 = 1^2 + (-2)^2 + 3^2 + 5 = 19$.
3. Vậy bán kính mặt cầu là $R = \sqrt{19} \approx 4{,}36$.

- Giải thích: Số hạng tự do $+5$ chuyển sang vế phải thì đổi dấu: $R^2 = 14 - 5 = 9$.
- Cách phát hiện nhanh: Thử một điểm: $(1; -2; 0)$ thỏa phương trình của mặt cầu và cách tâm đúng $3$.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Từ các hệ số của $x, y, z$, tâm mặt cầu là $I(1; -2; 3)$.
2. Bình phương bán kính: $R^2 = 1^2 + (-2)^2 + 3^2 - 5 = 9$.
3. **[SAI]** Vậy bán kính mặt cầu là $R = 9$.

- Giải thích: $9$ là $R^2$. Phải lấy căn mới ra bán kính $R = 3$.
- Cách phát hiện nhanh: Đối chiếu với bước 2: ở đó ghi $R^2 = 9$, còn bước này ghi $R = 9$.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 25. Toán 12 (`mat_12_15`)

Một hộp có $5$ bi đỏ và $3$ bi xanh. Lấy ngẫu nhiên lần lượt $2$ bi, không hoàn lại. Xác suất để bi thứ hai màu xanh, biết bi thứ nhất màu đỏ, bằng:

A. $\dfrac{3}{8}$ · B. $\dfrac{3}{7}$ · C. $\dfrac{2}{7}$ · D. $\dfrac{5}{8}$

Đáp án trong ngân hàng: **B**

**Bản đúng**

1. Lúc đầu hộp có $5 + 3 = 8$ bi, gồm $5$ đỏ và $3$ xanh.
2. Sau khi lấy một bi đỏ và không trả lại, hộp còn $7$ bi, gồm $4$ đỏ và $3$ xanh.
3. Xác suất bi thứ hai màu xanh là $\dfrac{3}{7}$. Chọn B.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Lúc đầu hộp có $5 + 3 = 8$ bi, gồm $5$ đỏ và $3$ xanh.
2. **[SAI]** Lấy một bi đỏ không làm đổi số bi xanh, nên lần thứ hai vẫn có $3$ bi xanh trong $8$ bi.
3. Xác suất bi thứ hai màu xanh là $\dfrac{3}{8}$. Chọn A.

- Giải thích: Bi đỏ đã lấy ra không được trả lại nên hộp chỉ còn $7$ bi, không phải $8$.
- Cách phát hiện nhanh: Gạch chân chữ "không hoàn lại" trong đề, rồi đếm lại tổng số bi trước lần lấy thứ hai.
- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 2**

1. Lúc đầu hộp có $5 + 3 = 8$ bi, gồm $5$ đỏ và $3$ xanh.
2. **[SAI]** Sau khi lấy một bi và không trả lại, hộp còn $7$ bi, gồm $5$ đỏ và $2$ xanh.
3. Xác suất bi thứ hai màu xanh là $\dfrac{2}{7}$. Chọn C.

- Giải thích: Bi thứ nhất màu đỏ, nên số bi đỏ giảm còn $4$, số bi xanh vẫn là $3$.
- Cách phát hiện nhanh: Đọc lại điều kiện "biết bi thứ nhất màu đỏ" rồi xem màu nào phải bớt đi một.
- [ ] Đạt  [ ] Cần sửa: 

---

## Câu 26. Toán 12 (`mat_12_17`)

Một lớp có $40$ học sinh, trong đó $25$ em giỏi Toán, $20$ em giỏi Lý và $10$ em giỏi cả hai môn. Chọn ngẫu nhiên một học sinh. Biết em đó giỏi Toán, xác suất để em đó cũng giỏi Lý là bao nhiêu? (viết dưới dạng số thập phân)

Đáp án trong ngân hàng: **0.4**

**Bản đúng**

1. Lớp có $25$ em giỏi Toán, trong đó $10$ em giỏi cả hai môn.
2. Đã biết em được chọn giỏi Toán nên chỉ còn $25$ khả năng như nhau.
3. Xác suất em đó cũng giỏi Vật lí là $\dfrac{10}{25} = 0{,}4$.

- [ ] Đạt  [ ] Cần sửa: 

**Bản sai 1**

1. Lớp có $25$ em giỏi Toán, trong đó $10$ em giỏi cả hai môn.
2. **[SAI]** Chọn ngẫu nhiên một em trong lớp nên có $40$ khả năng như nhau.
3. Xác suất em đó cũng giỏi Vật lí là $\dfrac{10}{40} = 0{,}25$.

- Giải thích: Đề cho biết em đó giỏi Toán, nên chỉ xét trong $25$ em này. $\dfrac{10}{40}$ là xác suất giỏi cả hai môn khi chưa biết gì.
- Cách phát hiện nhanh: Tìm chữ "Biết" trong đề. Sau chữ đó, số khả năng phải giảm từ cả lớp xuống một nhóm.
- [ ] Đạt  [ ] Cần sửa: 

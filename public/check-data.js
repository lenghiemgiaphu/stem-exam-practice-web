/* check-data.js — lời giải mẫu của "Bắt lỗi AI" (#/check-ai).
 *
 * CHƯA ĐƯỢC GIÁO VIÊN DUYỆT. Đề và đáp án lấy từ ngân hàng của ứng dụng; các bước giải, chỗ sai và cách kiểm do Claude soạn.
 * Đây KHÔNG phải câu trả lời của một AI thật: lỗi được cài sẵn để biết chắc bước nào sai.
 *
 * Một câu: { id, steps(has) → [chữ của từng bước], flaws: [{ id, at, why, tip }] }
 *   id     mã câu trong ngân hàng.
 *   steps  has("mã lỗi") = true khi lời giải mắc lỗi đó. Các bước SAU chỗ sai phải làm đúng theo con số đã sai: chỉ có một bước sai.
 *   flaws  at = bước sai, đếm từ 0; why = sai ở đâu; tip = cách phát hiện mà không cần giải lại cả bài.
 * Mã lỗi trùng với diagnose-errors.js khi cùng một chỗ hiểu sai; mã bắt đầu bằng "x-" chỉ có ở đây.
 * Bước giải không được nói "mình chắc chắn" hay "hình như": giọng văn không được để lộ bản nào sai.
 * Thêm hoặc sửa: chạy `node --test tests/check.test.mjs`. Test so kết quả với ngân hàng và tính lại từng đẳng thức có số.
 */
(() => {
  "use strict";
  const r = String.raw;

  const ITEMS = [
    /* ---------- Vật lí ---------- */
    {
      id: "phy_11_19",
      steps: (has) => [
        "ω = 2πf = 2π · 10 = 20π rad/s.",
        has("vmax") ? "Tốc độ của vật: v = ωA = 20π · 5 = 100π cm/s." : "Tốc độ của vật: v = ω√(A² − x²) = 20π · √(5² − 3²) = 80π cm/s.",
        has("vmax") ? "Đổi ra số: 100π ≈ 314,2 cm/s. Chọn C." : "Đổi ra số: 80π ≈ 251,32 cm/s. Chọn A.",
      ],
      flaws: [{ id: "vmax", at: 1, why: "ωA là tốc độ cực đại, chỉ đúng khi vật ở vị trí cân bằng. Ở đây vật có li độ 3 cm.", tip: "Đề cho li độ 3 cm mà lời giải không dùng tới. Một dữ kiện bị bỏ không là dấu hiệu nên kiểm lại." }],
    },
    {
      id: "phy_11_60",
      steps: (has) => {
        const [N, T, w] = has("cycle") ? ["20", "0,314", "20"] : ["10", "0,628", "10"];
        return [
          "Quỹ đạo dài 10 cm nên biên độ A = 10 : 2 = 5 cm.",
          has("cycle") ? "Mỗi chu kì vật đi được 2A = 2 · 5 = 10 cm, nên 200 cm ứng với 200 : 10 = 20 chu kì." : "Mỗi chu kì vật đi được 4A = 4 · 5 = 20 cm, nên 200 cm ứng với 200 : 20 = 10 chu kì.",
          `Chu kì T = 6,28 : ${N} = ${T} s, suy ra ω = 2π : T = 6,28 : ${T} = ${w} rad/s.`,
          has("va") ? "Tốc độ cực đại: v = ω²A = 10² · 5 = 500 cm/s." : `Tốc độ cực đại: v = ωA = ${w} · 5 = ${has("cycle") ? "100" : "50"} cm/s.`,
        ];
      },
      flaws: [
        { id: "cycle", at: 1, why: "Trong một chu kì vật đi sang biên bên kia rồi quay về, tức 4A chứ không phải 2A.", tip: "Hình dung vật chạy từ biên này sang biên kia: mới được nửa chu kì mà đã đi 2A." },
        { id: "va", at: 3, why: "ω²A là gia tốc cực đại. Tốc độ cực đại là ωA.", tip: "Xem đơn vị: ω²A có đơn vị cm/s², không phải cm/s." },
      ],
    },
    {
      id: "phy_11_137",
      steps: (has) => {
        const [A, J, mJ] = has("x-unit10") ? ["0,4", "1,6", "1600"] : has("half") ? ["0,04", "0,032", "32"] : ["0,04", "0,016", "16"];
        return [
          `Đổi đơn vị: m = 200 g = 0,2 kg; A = 4 cm = ${A} m.`,
          has("half") ? "Cơ năng: W = mω²A² = 0,2 · 10² · 0,04² = 0,032 J." : `Cơ năng: W = ½mω²A² = ½ · 0,2 · 10² · ${A}² = ${J} J.`,
          `Đổi ra milijun: ${J} J = ${mJ} mJ.`,
        ];
      },
      flaws: [
        { id: "half", at: 1, why: "Thiếu hệ số ½. Cơ năng là W = ½mω²A².", tip: "Nhớ lại động năng ½mv²: khi v = ωA thì được ½mω²A², nên hệ số ½ phải còn." },
        { id: "x-unit10", at: 0, why: "4 cm = 0,04 m. Lời giải chỉ chia cho 10.", tip: "Ước lượng bằng vật thật: 0,4 m là 40 cm, dài hơn một thước kẻ học sinh." },
      ],
    },
    {
      id: "phy_11_34",
      steps: (has) => {
        const [W, Wt, Wd] = has("half") ? ["20", "5", "15"] : ["10", "2,5", "7,5"];
        return [
          "Đổi đơn vị: m = 500 g = 0,5 kg; A = 2 cm = 0,02 m.",
          has("half") ? "Cơ năng: W = mω²A² = 0,5 · 10² · 0,02² = 0,02 J, tức 20 mJ." : "Cơ năng: W = ½mω²A² = ½ · 0,5 · 10² · 0,02² = 0,01 J, tức 10 mJ.",
          "Tại t = 0: x = 2cos(π/3) = 1 cm, đúng bằng A/2.",
          `Thế năng tỉ lệ với x², nên Wt = W : 4 = ${W} : 4 = ${Wt} mJ.`,
          has("swapE") ? "Đề hỏi năng lượng của vật tại đó, nên Wđ = Wt = 2,5 mJ. Chọn C." : `Động năng: Wđ = W − Wt = ${W} − ${Wt} = ${Wd} mJ. Chọn ${has("half") ? "A" : "B"}.`,
        ];
      },
      flaws: [
        { id: "half", at: 1, why: "Thiếu hệ số ½. Cơ năng là W = ½mω²A², tức 10 mJ.", tip: "Nhớ lại động năng ½mv²: khi v = ωA thì được ½mω²A², nên hệ số ½ phải còn." },
        { id: "swapE", at: 4, why: "2,5 mJ là thế năng. Động năng là phần còn lại: 10 − 2,5 = 7,5 mJ.", tip: "Cộng thử: động năng và thế năng phải có tổng bằng cơ năng 10 mJ. Ở đây 2,5 + 2,5 chỉ được 5 mJ." },
      ],
    },
    {
      id: "phy_11_61",
      steps: (has) => [
        "Gọi T′ là chu kì của động năng. Động năng tăng từ một nửa lên cực đại mất T′/4, rồi giảm về 0 mất thêm T′/2.",
        "Vậy ¾T′ = 10 ms, suy ra T′ = 40/3 ms.",
        has("efreq") ? "Động năng biến thiên cùng nhịp với dao động, nên chu kì dao động là T = T′ = 40/3 ms." : "Trong một dao động, động năng đạt cực đại hai lần, nên chu kì dao động là T = 2T′ = 80/3 ms.",
        `Tần số dao động: f = 1 : T = 1000 : (${has("efreq") ? "40/3) = 75" : "80/3) = 37,5"} Hz.`,
      ],
      flaws: [{ id: "efreq", at: 2, why: "Trong một dao động, vật qua vị trí cân bằng hai lần nên động năng đạt cực đại hai lần. Vì vậy T = 2T′.", tip: "Đếm trên hình: từ biên này sang biên kia rồi về, vật chạy nhanh nhất mấy lần?" }],
    },
    {
      id: "phy_11_139",
      steps: (has) => [
        "Từ vị trí cân bằng ra tới biên mất T/4 = 1,2 : 4 = 0,3 s.",
        has("uniform") ? "Điểm x = A/2 ở chính giữa đoạn đường đó, nên vật tới đó sau một nửa thời gian: 0,3 : 2 = 0,15 s." : "Trên đường tròn, tới x = A/2 vật quét góc π/6, còn ra tới biên là π/2, nên thời gian bằng một phần ba: 0,3 : 3 = 0,1 s.",
        `Vậy khoảng thời gian ngắn nhất là ${has("uniform") ? "0,15" : "0,1"} s.`,
      ],
      flaws: [{ id: "uniform", at: 1, why: "Chia thời gian theo quãng đường chỉ đúng khi vật đi đều. Ở gần vị trí cân bằng vật đi nhanh hơn, nên mất ít hơn một nửa thời gian: 0,1 s.", tip: "Hỏi lại: bước này có ngầm coi tốc độ là không đổi không?" }],
    },
    {
      id: "phy_11_186",
      steps: (has) => [
        "Hai nguồn cùng pha nên điểm có biên độ cực đại thỏa mãn d₂ − d₁ = kλ.",
        "Trên đoạn S₁S₂: |k| < S₁S₂ : λ = 10 : 2,2 ≈ 4,55.",
        "Vì k nguyên nên k chạy từ −4 đến 4.",
        has("kzero") ? "Có 4 giá trị âm và 4 giá trị dương, tổng cộng 4 + 4 = 8 điểm." : "Có 4 giá trị âm, 4 giá trị dương và k = 0, tổng cộng 4 + 4 + 1 = 9 điểm.",
      ],
      flaws: [{ id: "kzero", at: 3, why: "Bỏ sót k = 0, tức điểm chính giữa S₁S₂. Hai nguồn cùng pha thì điểm đó là cực đại.", tip: "Các điểm cực đại xếp đối xứng qua điểm giữa. Điểm giữa cũng là cực đại nên tổng số phải lẻ." }],
    },
    {
      id: "phy_11_190",
      steps: (has) => [
        "Đầu cố định là một nút, đầu tự do là một bụng.",
        has("ends") ? "Dây có 4 nút nên chiều dài gồm 3 nửa bước sóng: 70 = 1,5λ." : "Dây có 4 nút nên chiều dài gồm 3 nửa bước sóng và thêm một phần tư bước sóng: 70 = 1,75λ.",
        has("ends") ? "Suy ra λ = 70 : 1,5 ≈ 46,7 cm, tức 0,467 m." : "Suy ra λ = 70 : 1,75 = 40 cm, tức 0,4 m.",
        has("ends") ? "Tốc độ truyền sóng: v = λf = 0,467 · 50 ≈ 23,3 m/s." : "Tốc độ truyền sóng: v = λf = 0,4 · 50 = 20 m/s.",
      ],
      flaws: [{ id: "ends", at: 1, why: "Ba nửa bước sóng chỉ đi từ nút đầu tới nút cuối. Từ nút cuối ra đầu tự do còn thêm một phần tư bước sóng.", tip: "Vẽ nhanh sợi dây: nếu chiều dài đúng bằng 3 nửa bước sóng thì cả hai đầu đều là nút, trái với bước 1." }],
    },
    {
      id: "phy_11_233",
      steps: (has) => [
        "Đổi đơn vị: r = 30 cm = 0,3 m.",
        "Tích độ lớn hai điện tích: |q₁q₂| = 2·10⁻⁶ · 3·10⁻⁶ = 6·10⁻¹² C².",
        has("r2") ? "Lực tương tác: F = k|q₁q₂| : r = 9·10⁹ · 6·10⁻¹² : 0,3 = 0,18 N." : "Lực tương tác: F = k|q₁q₂| : r² = 9·10⁹ · 6·10⁻¹² : 0,3² = 0,6 N.",
      ],
      flaws: [{ id: "r2", at: 2, why: "Lực tỉ lệ nghịch với bình phương khoảng cách, nên phải chia cho r², không phải r.", tip: "Xem đơn vị của k là N·m²/C². Muốn ra niutơn thì phải chia cho m², tức cho r²." }],
    },
    {
      id: "phy_11_235",
      steps: (has) => [
        "Hai điện tích cùng dấu nên điểm M nằm giữa A và B. Đặt AM = x (cm), khi đó BM = 12 − x.",
        has("r2") ? "Hai điện trường tại M có độ lớn bằng nhau: q₁/x = q₂/(12 − x), nên (12 − x)/x = q₂/q₁ = 4." : "Hai điện trường tại M có độ lớn bằng nhau: q₁/x² = q₂/(12 − x)², nên (12 − x)/x = √(q₂/q₁) = 2.",
        has("r2") ? "Suy ra 12 = 5x, tức x = 12 : 5 = 2,4 cm." : "Suy ra 12 = 3x, tức x = 12 : 3 = 4 cm.",
      ],
      flaws: [{ id: "r2", at: 1, why: "Cường độ điện trường tỉ lệ nghịch với bình phương khoảng cách: q₁/x² = q₂/(12 − x)².", tip: "Thử lại kết quả: tại x = 2,4 cm, tính q₁/x² và q₂/(12 − x)² sẽ thấy hai số không bằng nhau." }],
    },
    {
      id: "phy_11_241",
      steps: (has) => [
        "Hai tụ mắc nối tiếp nên nghịch đảo của điện dung cộng lại: 1/C = 1/C₁ + 1/C₂.",
        has("x-frac") ? "Thay số: 1/C = 1/6 + 1/3 = 2/9." : "Thay số: 1/C = 1/6 + 1/3 = 1/2.",
        has("recip") ? "Vậy điện dung tương đương là C = 1 : 2 = 0,5 μF." : has("x-frac") ? "Vậy điện dung tương đương là C = 9 : 2 = 4,5 μF." : "Vậy điện dung tương đương là C = 2 : 1 = 2 μF.",
      ],
      flaws: [
        { id: "recip", at: 2, why: "1/2 là giá trị của 1/C. Phải lấy nghịch đảo mới ra C = 2 μF.", tip: "Thay ngược lại: nếu C = 0,5 thì 1/C = 2, không khớp với 1/2 ở bước 2." },
        { id: "x-frac", at: 1, why: "Cộng phân số phải quy đồng: 1/6 + 2/6 = 3/6 = 1/2. Lời giải đã cộng tử với tử, mẫu với mẫu.", tip: "Tụ nối tiếp có điện dung nhỏ hơn tụ nhỏ nhất, tức dưới 3 μF. Kết quả 4,5 μF là vô lí." },
      ],
    },
    {
      id: "phy_11_286",
      steps: (has) => [
        "Nguồn, điện trở trong và điện trở ngoài nối tiếp nhau, nên dòng điện qua chúng như nhau.",
        has("nor") ? "Cường độ dòng điện: I = ℰ : R = 9 : 8 = 1,125 A." : "Cường độ dòng điện: I = ℰ : (R + r) = 9 : (8 + 1) = 1 A.",
        has("udrop") ? "Hiệu điện thế mạch ngoài: U = I · r = 1 · 1 = 1 V." : has("nor") ? "Hiệu điện thế mạch ngoài: U = I · R = 1,125 · 8 = 9 V." : "Hiệu điện thế mạch ngoài: U = I · R = 1 · 8 = 8 V.",
      ],
      flaws: [
        { id: "nor", at: 1, why: "Bỏ quên điện trở trong. Dòng điện phải đi qua cả R và r, nên I = 9 : (8 + 1) = 1 A.", tip: "Kết quả U = 9 V bằng đúng suất điện động. Điều đó chỉ xảy ra khi mạch hở hoặc r = 0." },
        { id: "udrop", at: 2, why: "I · r là độ giảm thế bên trong nguồn. Mạch ngoài có điện trở R = 8 Ω, nên U = 8 V.", tip: "R lớn gấp 8 lần r nên phần lớn hiệu điện thế phải nằm ở mạch ngoài. 1 V là quá nhỏ." },
      ],
    },
    {
      id: "phy_11_289",
      steps: (has) => [
        "Đổi thời gian: t = 5 phút = 5 · 60 = 300 s.",
        has("isq") ? "Nhiệt lượng: Q = IRt = 2 · 20 · 300 = 12000 J." : "Nhiệt lượng: Q = I²Rt = 2² · 20 · 300 = 24000 J.",
        `Đổi ra kilôjun: ${has("isq") ? "12000 J = 12" : "24000 J = 24"} kJ.`,
      ],
      flaws: [{ id: "isq", at: 1, why: "Định luật Joule – Lenz là Q = I²Rt. Lời giải quên bình phương I.", tip: "Tách ra: I · R là hiệu điện thế. Hiệu điện thế nhân thời gian không ra năng lượng, còn thiếu một lần nhân với I." }],
    },

    /* ---------- Toán ---------- */
    {
      id: "mat_10_04",
      steps: (has) => [
        r`Liệt kê: $A = \{1; 2; 3; 4; 5\}$, có $5$ phần tử.`,
        has("subset") ? r`Mỗi phần tử có $2$ lựa chọn: thuộc hoặc không thuộc tập con. Vậy có $2 \cdot 5 = 10$ tập con.` : r`Mỗi phần tử có $2$ lựa chọn: thuộc hoặc không thuộc tập con. Vậy có $2^5 = 32$ tập con.`,
        has("empty") ? r`Tập rỗng không có phần tử nào nên không tính. Còn lại $32 - 1 = 31$ tập con.` : `Số này đã gồm cả tập rỗng và chính $A$. Đáp án là $${has("subset") ? "10" : "32"}$.`,
      ],
      flaws: [
        { id: "subset", at: 1, why: r`Các lựa chọn xảy ra liên tiếp nên phải nhân: $2 \cdot 2 \cdot 2 \cdot 2 \cdot 2 = 2^5 = 32$.`, tip: r`Thử với tập nhỏ: $\{1; 2; 3\}$ có $8$ tập con, trong khi $2 \cdot 3$ chỉ được $6$.` },
        { id: "empty", at: 2, why: r`Tập rỗng là tập con của mọi tập hợp nên phải được tính. Đáp án là $32$.`, tip: r`Thử với tập có một phần tử $\{1\}$: các tập con là $\varnothing$ và $\{1\}$, đủ $2^1 = 2$.` },
      ],
    },
    {
      id: "mat_10_05",
      steps: (has) => [
        r`Xác định hệ số: $a = 1$, $b = -4$, $c = 3$.`,
        has("vsign") ? r`Hoành độ đỉnh: $x = \dfrac{b}{2a} = \dfrac{-4}{2} = -2$.` : r`Hoành độ đỉnh: $x = -\dfrac{b}{2a} = \dfrac{4}{2} = 2$.`,
        has("vsign") ? r`Tung độ đỉnh: $y = (-2)^2 - 4 \cdot (-2) + 3 = 15$.` : r`Tung độ đỉnh: $y = 2^2 - 4 \cdot 2 + 3 = -1$.`,
        has("vsign") ? r`Vậy đỉnh là $I(-2; 15)$. Chọn A.` : r`Vậy đỉnh là $I(2; -1)$. Chọn B.`,
      ],
      flaws: [{ id: "vsign", at: 1, why: r`Thiếu dấu trừ. Hoành độ đỉnh là $x = -\dfrac{b}{2a} = 2$.`, tip: r`Parabol có $a > 0$ nên đỉnh là điểm thấp nhất. Nhưng tại $x = 0$ đã có $y = 3$, thấp hơn $15$.` }],
    },
    {
      id: "mat_10_08",
      steps: (has) => [
        r`Hệ số $a = 1 > 0$ nên hàm số đạt giá trị nhỏ nhất tại đỉnh của parabol.`,
        r`Hoành độ đỉnh: $x = -\dfrac{b}{2a} = \dfrac{6}{2} = 3$.`,
        has("xy") ? r`Giá trị nhỏ nhất nằm ở đỉnh, nên giá trị nhỏ nhất của hàm số bằng $3$.` : has("x-sum") ? r`Giá trị nhỏ nhất: $y = 3^2 - 6 \cdot 3 + 5 = 9 - 18 + 5 = 4$.` : r`Giá trị nhỏ nhất: $y = 3^2 - 6 \cdot 3 + 5 = 9 - 18 + 5 = -4$.`,
      ],
      flaws: [
        { id: "xy", at: 2, why: r`$3$ là giá trị của $x$, nơi hàm số đạt giá trị nhỏ nhất. Giá trị nhỏ nhất là $y(3) = -4$.`, tip: r`Thử một điểm khác: $y(2) = 4 - 12 + 5 = -3$, đã nhỏ hơn $3$.` },
        { id: "x-sum", at: 2, why: r`$9 - 18 + 5 = -4$. Lời giải làm rơi dấu trừ.`, tip: r`Nhẩm lại phép tính cuối: $9 + 5 = 14$, còn thiếu $4$ mới bằng $18$ nên kết quả phải âm.` },
      ],
    },
    {
      id: "mat_11_02",
      steps: (has) => [
        r`Dãy là cấp số nhân có $u_1 = 2$ và $q = 3$, nên $S_n = \dfrac{u_1(q^n - 1)}{q - 1}$.`,
        has("index") ? r`Với $4$ số hạng, lũy thừa là $q^3$: $3^3 - 1 = 26$.` : r`Với $4$ số hạng, lũy thừa là $q^4$: $3^4 - 1 = 80$.`,
        has("gpdiv") ? r`Nhân với $u_1$: $S_4 = 2 \cdot 80 = 160$.` : has("index") ? r`Nhân với $u_1$ rồi chia cho $q - 1$: $S_4 = \dfrac{2 \cdot 26}{2} = 26$.` : r`Nhân với $u_1$ rồi chia cho $q - 1$: $S_4 = \dfrac{2 \cdot 80}{2} = 80$.`,
        `Chọn ${has("gpdiv") ? "C" : has("index") ? "D" : "B"}.`,
      ],
      flaws: [
        { id: "index", at: 1, why: r`Trong công thức tổng, số mũ bằng số số hạng: $q^4$. Số mũ $n - 1$ là của số hạng $u_n$.`, tip: r`Cộng tay vì chỉ có bốn số: $2 + 6 + 18 + 54 = 80$.` },
        { id: "gpdiv", at: 2, why: r`Quên chia cho $q - 1 = 2$. Đúng ra $S_4 = \dfrac{160}{2} = 80$.`, tip: r`So với công thức ở bước 1: mẫu số $q - 1$ đã biến mất. Cộng tay $2 + 6 + 18 + 54$ cũng thấy ngay.` },
      ],
    },
    {
      id: "mat_11_04",
      steps: (has) => [
        has("index") ? r`Số hạng thứ tư ứng với số mũ $4$, nên $u_4 = u_1 \cdot q^4$.` : r`Từ $u_1$ đến $u_4$ phải nhân với $q$ ba lần, nên $u_4 = u_1 \cdot q^3$.`,
        has("index") ? r`Thay $u_1 = 1$ và $u_4 = 27$: $q^4 = 27$.` : r`Thay $u_1 = 1$ và $u_4 = 27$: $q^3 = 27$.`,
        has("divroot") ? r`Suy ra $q = \dfrac{27}{3} = 9$.` : has("index") ? r`Suy ra $q = \sqrt[4]{27} \approx 2{,}28$.` : r`Suy ra $q = \sqrt[3]{27} = 3$.`,
      ],
      flaws: [
        { id: "index", at: 0, why: r`$u_2 = u_1 q$, $u_3 = u_1 q^2$, nên $u_4 = u_1 q^3$. Số mũ kém số thứ tự một đơn vị.`, tip: r`Thử công thức với $n = 1$: nếu số mũ bằng số thứ tự thì $u_1 = u_1 \cdot q$, vô lí.` },
        { id: "divroot", at: 2, why: r`$q^3 = 27$ thì phải lấy căn bậc ba, được $q = 3$. Chia cho $3$ chỉ đúng khi $3q = 27$.`, tip: r`Thử lại: $9^3 = 729$, không phải $27$.` },
      ],
    },
    {
      id: "mat_11_08",
      steps: (has) => [
        has("x-coef") ? r`Đạo hàm của $2x^3$ là $3x^2$.` : r`Đạo hàm của $2x^3$ là $2 \cdot 3x^2 = 6x^2$.`,
        r`Đạo hàm của $-6x$ là $-6$, đạo hàm của hằng số $1$ là $0$.`,
        `Vậy $f'(x) = ${has("x-coef") ? "3" : "6"}x^2 - 6$.`,
        has("x-coef") ? r`Thay $x = 2$: $f'(2) = 3 \cdot 2^2 - 6 = 12 - 6 = 6$.` : has("x-pow") ? r`Thay $x = 2$: $f'(2) = 6 \cdot 2^2 - 6 = 12^2 - 6 = 138$.` : r`Thay $x = 2$: $f'(2) = 6 \cdot 2^2 - 6 = 24 - 6 = 18$.`,
      ],
      flaws: [
        { id: "x-coef", at: 0, why: r`Làm rơi hệ số $2$. Đúng ra $(2x^3)' = 2 \cdot 3x^2 = 6x^2$.`, tip: r`Nhìn hệ số: $2x^3$ tăng nhanh gấp đôi $x^3$ nên đạo hàm cũng phải gấp đôi $3x^2$.` },
        { id: "x-pow", at: 3, why: r`Lũy thừa tính trước phép nhân: $6 \cdot 2^2 = 6 \cdot 4 = 24$, không phải $12^2$.`, tip: r`Bình phương chỉ thuộc về số $2$, không thuộc về cả tích $6 \cdot 2$.` },
      ],
    },
    {
      id: "mat_12_02",
      steps: (has) => [
        r`Đạo hàm $y' = 3x^2 - 3$, bằng $0$ khi $x = -1$ hoặc $x = 1$.`,
        has("minmax") ? r`$y'$ đổi dấu từ dương sang âm khi qua $x = 1$, nên hàm số đạt cực đại tại $x = 1$.` : r`$y'$ đổi dấu từ dương sang âm khi qua $x = -1$, nên hàm số đạt cực đại tại $x = -1$.`,
        has("xy") ? r`Điểm cực đại là $x = -1$, nên giá trị cực đại bằng $-1$.` : has("minmax") ? r`Giá trị cực đại: $y(1) = 1^3 - 3 \cdot 1 + 2 = 0$.` : r`Giá trị cực đại: $y(-1) = (-1)^3 - 3 \cdot (-1) + 2 = 4$.`,
        `Chọn ${has("xy") ? "B" : has("minmax") ? "A" : "C"}.`,
      ],
      flaws: [
        { id: "minmax", at: 1, why: r`Giữa $-1$ và $1$ thì $y' < 0$, ngoài khoảng đó $y' > 0$. Dương sang âm xảy ra tại $x = -1$.`, tip: r`Thử một điểm: $y'(0) = -3 < 0$. Vậy trước $x = 1$ hàm đang giảm, không thể đạt cực đại ở đó.` },
        { id: "xy", at: 2, why: r`$-1$ là giá trị của $x$. Giá trị cực đại là $y(-1) = -1 + 3 + 2 = 4$.`, tip: r`Đề hỏi "giá trị cực đại", tức là $y$. Bước này chưa thay $x$ vào hàm số.` },
      ],
    },
    {
      id: "mat_12_04",
      steps: (has) => [
        r`Đạo hàm $f'(x) = -2x + 4$, bằng $0$ khi $x = 2$, thuộc đoạn $[0; 3]$.`,
        has("endpoint") ? r`So sánh giá trị ở hai đầu đoạn: $f(0) = 1$ và $f(3) = -3^2 + 12 + 1 = 4$.`
          : has("x-negsq") ? r`Tính các giá trị: $f(0) = 1$, $f(2) = (-2)^2 + 8 + 1 = 13$, $f(3) = (-3)^2 + 12 + 1 = 22$.`
            : r`Tính các giá trị: $f(0) = 1$, $f(2) = -2^2 + 8 + 1 = 5$, $f(3) = -3^2 + 12 + 1 = 4$.`,
        `Số lớn nhất trong các giá trị trên là $${has("endpoint") ? "4" : has("x-negsq") ? "22" : "5"}$. Đó là giá trị lớn nhất của hàm số.`,
      ],
      flaws: [
        { id: "endpoint", at: 1, why: r`Bỏ sót điểm $x = 2$ vừa tìm được ở bước 1. Tại đó $f(2) = 5$, lớn hơn cả hai đầu.`, tip: r`Bước 1 tìm ra $x = 2$ mà bước sau không dùng tới. Một kết quả bị bỏ không là dấu hiệu nên kiểm lại.` },
        { id: "x-negsq", at: 1, why: r`$-x^2$ nghĩa là bình phương trước rồi mới lấy dấu trừ: với $x = 2$ được $-4$, không phải $4$.`, tip: r`Parabol có $a = -1 < 0$ đạt lớn nhất tại đỉnh $x = 2$, nên $f(3)$ không thể lớn hơn $f(2)$.` },
      ],
    },
    {
      id: "mat_12_06",
      steps: (has) => [
        r`Một nguyên hàm của $3x^2$ là $x^3$.`,
        has("antidiv") ? r`Một nguyên hàm của $2x$ là $2x^2$.` : r`Một nguyên hàm của $2x$ là $x^2$.`,
        has("intval") ? r`Thay cận: $I = (3 \cdot 1^2 + 2 \cdot 1) - 0 = 5$.` : has("antidiv") ? r`Thay cận: $I = (1^3 + 2 \cdot 1^2) - 0 = 3$.` : r`Thay cận: $I = (1^3 + 1^2) - 0 = 2$.`,
        `Chọn ${has("intval") ? "C" : has("antidiv") ? "A" : "D"}.`,
      ],
      flaws: [
        { id: "antidiv", at: 1, why: r`Quên chia cho số mũ mới. Nguyên hàm của $2x$ là $2 \cdot \dfrac{x^2}{2} = x^2$.`, tip: r`Đạo hàm ngược lại để thử: $(2x^2)' = 4x$, không phải $2x$.` },
        { id: "intval", at: 2, why: r`Lời giải thay cận vào hàm ban đầu. Phải thay vào nguyên hàm $x^3 + x^2$ đã tìm ở hai bước trên.`, tip: r`Hai nguyên hàm vừa tìm được không hề xuất hiện ở bước này. Kết quả bị bỏ không là dấu hiệu nên kiểm lại.` },
      ],
    },
    {
      id: "mat_12_08",
      steps: (has) => [
        r`Nguyên hàm của $3x^2$ có dạng $F(x) = x^3 + C$.`,
        r`Từ $F(0) = 1$ suy ra $0 + C = 1$, tức $C = 1$.`,
        has("forgetc") ? r`Thay $x = 2$: $F(2) = 2^3 = 8$.` : has("x-cube") ? r`Thay $x = 2$: $F(2) = 2^3 + 1 = 6 + 1 = 7$.` : r`Thay $x = 2$: $F(2) = 2^3 + 1 = 8 + 1 = 9$.`,
      ],
      flaws: [
        { id: "forgetc", at: 2, why: r`Quên cộng $C = 1$ đã tìm ở bước 2. Đúng ra $F(2) = 8 + 1 = 9$.`, tip: r`Dùng đúng cách tính đó cho $x = 0$: được $0^3 = 0$, trái với đề cho $F(0) = 1$.` },
        { id: "x-cube", at: 2, why: r`$2^3 = 2 \cdot 2 \cdot 2 = 8$, không phải $2 \cdot 3 = 6$.`, tip: r`Nhẩm lại từng lũy thừa: $2, 4, 8$.` },
      ],
    },
    {
      id: "mat_12_13",
      steps: (has) => [
        r`Từ các hệ số của $x, y, z$, tâm mặt cầu là $I(1; -2; 3)$.`,
        has("x-dsign") ? r`Bình phương bán kính: $R^2 = 1^2 + (-2)^2 + 3^2 + 5 = 19$.` : r`Bình phương bán kính: $R^2 = 1^2 + (-2)^2 + 3^2 - 5 = 9$.`,
        has("sqroot") ? r`Vậy bán kính mặt cầu là $R = 9$.` : has("x-dsign") ? r`Vậy bán kính mặt cầu là $R = \sqrt{19} \approx 4{,}36$.` : r`Vậy bán kính mặt cầu là $R = \sqrt{9} = 3$.`,
      ],
      flaws: [
        { id: "x-dsign", at: 1, why: r`Số hạng tự do $+5$ chuyển sang vế phải thì đổi dấu: $R^2 = 14 - 5 = 9$.`, tip: r`Thử một điểm: $(1; -2; 0)$ thỏa phương trình của mặt cầu và cách tâm đúng $3$.` },
        { id: "sqroot", at: 2, why: r`$9$ là $R^2$. Phải lấy căn mới ra bán kính $R = 3$.`, tip: r`Đối chiếu với bước 2: ở đó ghi $R^2 = 9$, còn bước này ghi $R = 9$.` },
      ],
    },
    {
      id: "mat_12_15",
      steps: (has) => [
        r`Lúc đầu hộp có $5 + 3 = 8$ bi, gồm $5$ đỏ và $3$ xanh.`,
        has("replaced") ? r`Lấy một bi đỏ không làm đổi số bi xanh, nên lần thứ hai vẫn có $3$ bi xanh trong $8$ bi.`
          : has("wrongcolor") ? r`Sau khi lấy một bi và không trả lại, hộp còn $7$ bi, gồm $5$ đỏ và $2$ xanh.`
            : r`Sau khi lấy một bi đỏ và không trả lại, hộp còn $7$ bi, gồm $4$ đỏ và $3$ xanh.`,
        has("replaced") ? r`Xác suất bi thứ hai màu xanh là $\dfrac{3}{8}$. Chọn A.` : has("wrongcolor") ? r`Xác suất bi thứ hai màu xanh là $\dfrac{2}{7}$. Chọn C.` : r`Xác suất bi thứ hai màu xanh là $\dfrac{3}{7}$. Chọn B.`,
      ],
      flaws: [
        { id: "replaced", at: 1, why: r`Bi đỏ đã lấy ra không được trả lại nên hộp chỉ còn $7$ bi, không phải $8$.`, tip: r`Gạch chân chữ "không hoàn lại" trong đề, rồi đếm lại tổng số bi trước lần lấy thứ hai.` },
        { id: "wrongcolor", at: 1, why: r`Bi thứ nhất màu đỏ, nên số bi đỏ giảm còn $4$, số bi xanh vẫn là $3$.`, tip: r`Đọc lại điều kiện "biết bi thứ nhất màu đỏ" rồi xem màu nào phải bớt đi một.` },
      ],
    },
    {
      id: "mat_12_17",
      steps: (has) => [
        r`Lớp có $25$ em giỏi Toán, trong đó $10$ em giỏi cả hai môn.`,
        has("joint") ? r`Chọn ngẫu nhiên một em trong lớp nên có $40$ khả năng như nhau.` : r`Đã biết em được chọn giỏi Toán nên chỉ còn $25$ khả năng như nhau.`,
        has("joint") ? r`Xác suất em đó cũng giỏi Vật lí là $\dfrac{10}{40} = 0{,}25$.` : r`Xác suất em đó cũng giỏi Vật lí là $\dfrac{10}{25} = 0{,}4$.`,
      ],
      flaws: [{ id: "joint", at: 1, why: r`Đề cho biết em đó giỏi Toán, nên chỉ xét trong $25$ em này. $\dfrac{10}{40}$ là xác suất giỏi cả hai môn khi chưa biết gì.`, tip: r`Tìm chữ "Biết" trong đề. Sau chữ đó, số khả năng phải giảm từ cả lớp xuống một nhóm.` }],
    },
  ];

  window.LabCheckData = { ITEMS };
})();

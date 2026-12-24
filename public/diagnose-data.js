/* diagnose-data.js — dữ liệu của gia sư tìm chỗ hiểu sai: các lỗi thường gặp (ERRORS) và mô hình từng câu (MODELS).
 *
 * CHƯA ĐƯỢC GIÁO VIÊN DUYỆT. Danh sách lỗi và câu hỏi kiểm tra do Claude soạn, suy từ cách mỗi phương án sai được tính ra.
 * Thêm một câu: khai mô hình ở MODELS rồi chạy `node --test tests/diagnose.test.mjs` (test giải lại câu và so với ngân hàng).
 *
 * ERRORS[id] = { name, ask, options, ok, trap, fix, scene }
 *   ok = phương án đúng, trap = phương án mà người còn hiểu sai sẽ chọn; scene = hình trong diagnose.js.
 * MODELS[mã câu] có một trong hai dạng:
 *   { errs, values?, calc(has) }  câu có số: calc trả kết quả khi mắc các lỗi `has(id)`; values = số của từng phương án.
 *   { wrong: { B: [["lỗi"], …] } } câu chữ: phương án sai nào do lỗi nào.
 */
(() => {
  "use strict";
  const { PI, sqrt } = Math;

  const ERRORS = {
    /* ---------- Vật lí: dao động điều hòa ---------- */
    half: {
      name: "quên hệ số ½ trong công thức năng lượng",
      ask: "Một vật 2 kg đang chạy với tốc độ 3 m/s. Động năng của nó bằng bao nhiêu?",
      options: ["18 J", "9 J", "6 J"], ok: 1, trap: 0,
      fix: "Động năng là ½mv², nên cơ năng của vật dao động là ½mω²A². Thiếu ½ thì kết quả lớn gấp đôi.",
      scene: { type: "energy", A: 4 },
    },
    unit: {
      name: "chưa đổi cm sang m trước khi tính năng lượng",
      ask: "Muốn có kết quả là jun thì biên độ 5 cm phải thay vào công thức bằng số nào?",
      options: ["5", "0,5", "0,05"], ok: 2, trap: 0,
      fix: "Jun đi với kg, m và s. Biên độ được bình phương, nên quên đổi cm sang m làm kết quả lớn gấp 100² = 10 000 lần.",
      scene: { type: "ruler", cm: 5 },
    },
    square: {
      name: "quên bình phương biên độ",
      ask: "Giữ nguyên khối lượng và tần số, tăng biên độ lên gấp 3. Cơ năng tăng mấy lần?",
      options: ["3 lần", "6 lần", "9 lần"], ok: 2, trap: 0,
      fix: "Cơ năng tỉ lệ với A², không phải với A.",
      scene: { type: "energy", A: 4 },
    },
    vmax: {
      name: "lấy tốc độ cực đại ωA cho mọi vị trí",
      ask: "Kéo vật dọc trục và nhìn mũi tên tốc độ. Vật đạt tốc độ ωA ở đâu?",
      options: ["Ở mọi vị trí", "Ở vị trí cân bằng", "Ở hai biên"], ok: 1, trap: 0,
      fix: "ωA chỉ đúng khi x = 0. Ở li độ x, tốc độ là v = ω√(A² − x²), càng ra xa vị trí cân bằng càng nhỏ.",
      scene: { type: "spring", A: 5, show: "v" },
    },
    vx: {
      name: "nhân ω với li độ x để ra tốc độ",
      ask: "Kéo vật ra biên, nơi x = A. Tốc độ của vật lúc đó bằng bao nhiêu?",
      options: ["ωA", "0", "½ωA"], ok: 1, trap: 0,
      fix: "Vật ở xa nhất thì dừng lại, nên v không thể bằng ωx. Công thức đúng là v = ω√(A² − x²).",
      scene: { type: "spring", A: 5, show: "v" },
    },
    va: {
      name: "nhầm công thức tốc độ cực đại với gia tốc cực đại",
      ask: "Một vật dao động có A = 2 cm và ω = 3 rad/s. Gia tốc cực đại bằng bao nhiêu?",
      options: ["6 cm/s²", "18 cm/s²", "12 cm/s²"], ok: 1, trap: 0,
      fix: "Tốc độ cực đại là ωA, còn gia tốc cực đại là ω²A: thêm một lần nhân ω nữa.",
      scene: { type: "spring", A: 4, show: "a" },
    },
    noomega: {
      name: "bỏ qua ω khi tính gia tốc",
      ask: "Hai vật có cùng biên độ, vật thứ hai có ω gấp đôi. Gia tốc cực đại của vật thứ hai so với vật thứ nhất thế nào?",
      options: ["Bằng nhau", "Gấp 2 lần", "Gấp 4 lần"], ok: 2, trap: 0,
      fix: "Gia tốc cực đại là ω²A, nên phụ thuộc ω rất mạnh. Không thể chỉ lấy biên độ.",
      scene: { type: "spring", A: 4, show: "a" },
    },
    fomega: {
      name: "dùng tần số f thay cho tần số góc ω",
      ask: "Một vật dao động với tần số 1 Hz. Tần số góc ω bằng bao nhiêu?",
      options: ["1 rad/s", "2π rad/s", "π rad/s"], ok: 1, trap: 0,
      fix: "Mỗi dao động ứng với một vòng 2π rad, nên ω = 2πf.",
      scene: { type: "circle" },
    },
    traj: {
      name: "coi chiều dài quỹ đạo là biên độ",
      ask: "Vật chạy qua lại giữa hai đầu cách nhau 12 cm. Biên độ bằng bao nhiêu?",
      options: ["12 cm", "6 cm", "3 cm"], ok: 1, trap: 0,
      fix: "Biên độ tính từ vị trí cân bằng ra một biên. Quỹ đạo dài 2A.",
      scene: { type: "spring", A: 6, show: "range" },
    },
    cycle: {
      name: "nghĩ rằng một chu kì vật chỉ đi được 2A",
      ask: "Xem vật chạy đúng một chu kì. Vật đã đi quãng đường bao nhiêu?",
      options: ["2A", "4A", "A"], ok: 1, trap: 0,
      fix: "Trong một chu kì, vật đi sang biên bên kia rồi quay về: 2A + 2A = 4A.",
      scene: { type: "path", A: 5, periods: 1 },
    },
    partial: {
      name: "bỏ phần thời gian lẻ, chỉ tính số chu kì trọn",
      ask: "Vật dao động trong 1,5 chu kì. Quãng đường đi được bằng bao nhiêu?",
      options: ["4A", "6A", "8A"], ok: 1, trap: 0,
      fix: "Phần lẻ vẫn phải cộng vào. Nửa chu kì vật luôn đi thêm 2A.",
      scene: { type: "path", A: 5, periods: 1.5 },
    },
    roundup: {
      name: "làm tròn thời gian lên thành số chu kì trọn",
      ask: "Vật dao động trong 2,5 chu kì. Quãng đường đi được bằng bao nhiêu?",
      options: ["12A", "8A", "10A"], ok: 2, trap: 0,
      fix: "2,5 chu kì là 2 × 4A + 2A = 10A. Nửa chu kì cuối chỉ đi thêm 2A.",
      scene: { type: "path", A: 5, periods: 2.5 },
    },
    ptotal: {
      name: "so thế năng với cơ năng thay vì với động năng",
      ask: "Kéo vật tới chỗ thế năng bằng ¼ cơ năng. Khi đó động năng bằng mấy phần cơ năng?",
      options: ["Bằng cả cơ năng", "¾ cơ năng", "¼ cơ năng"], ok: 1, trap: 0,
      fix: "Cơ năng = động năng + thế năng. Thế năng chiếm ¼ thì động năng chiếm ¾, nên tỉ số thế năng trên động năng là ⅓.",
      scene: { type: "energy", A: 10 },
    },
    swapE: {
      name: "nhầm thế năng với động năng",
      ask: "Kéo vật ra xa vị trí cân bằng. Phần năng lượng nào giảm dần?",
      options: ["Thế năng", "Động năng", "Cơ năng"], ok: 1, trap: 0,
      fix: "Ra xa vị trí cân bằng thì thế năng ½mω²x² tăng, còn động năng ½mω²(A² − x²) giảm.",
      scene: { type: "energy", A: 2 },
    },

    /* ---------- Toán ---------- */
    vsign: {
      name: "quên dấu trừ trong hoành độ đỉnh −b/2a",
      ask: "Kéo điểm trên parabol $y = x^2 - 2x$. Đỉnh nằm ở hoành độ nào?",
      options: ["$x = -1$", "$x = 1$", "$x = 0$"], ok: 1, trap: 0,
      fix: "Hoành độ đỉnh là $-\\dfrac{b}{2a}$. Khi $b$ âm, hai dấu trừ triệt tiêu nên đỉnh nằm bên phải trục tung.",
      scene: { type: "graph", f: (x) => x * x - 2 * x, x: [-2, 4], y: [-2, 8], start: -1 },
    },
    vhalf: {
      name: "quên chia 2 khi tính hoành độ đỉnh",
      ask: "Parabol $y = x^2 - 6x$ cắt trục hoành tại $x = 0$ và $x = 6$. Đỉnh nằm ở hoành độ nào?",
      options: ["$x = 6$", "$x = 3$", "$x = 0$"], ok: 1, trap: 0,
      fix: "Parabol đối xứng qua đỉnh, nên đỉnh ở chính giữa hai nghiệm: $-\\dfrac{b}{2a}$, không phải $-\\dfrac{b}{a}$.",
      scene: { type: "graph", f: (x) => x * x - 6 * x, x: [-1, 7], y: [-10, 8], start: 6 },
    },
    root: {
      name: "nhầm giao điểm với trục hoành là đỉnh",
      ask: "Kéo điểm trên parabol. Đỉnh của parabol này là điểm nào?",
      options: ["Điểm đồ thị cắt trục hoành", "Điểm thấp nhất", "Điểm đồ thị cắt trục tung"], ok: 1, trap: 0,
      fix: "Giao với trục hoành là nghiệm của phương trình. Đỉnh là điểm thấp nhất (khi $a > 0$), ở giữa hai nghiệm.",
      scene: { type: "graph", f: (x) => x * x - 4 * x + 3, x: [-1, 5], y: [-2, 8], start: 1 },
    },
    mono: {
      name: "nhầm chiều đồng biến với nghịch biến",
      ask: "Kéo điểm từ trái sang phải. Trên đoạn đồ thị đi xuống, hàm số thế nào?",
      options: ["Đồng biến", "Nghịch biến", "Không đổi"], ok: 1, trap: 0,
      fix: "Đi từ trái sang phải: đồ thị đi lên là đồng biến, đi xuống là nghịch biến.",
      scene: { type: "graph", f: (x) => (x * x * x) / 3 - x * x + 1, x: [-1.5, 3.5], y: [-2, 4], start: 0 },
    },
    xy: {
      name: "lấy hoành độ thay cho giá trị của hàm số",
      ask: "Hàm số đạt cực đại tại điểm $(1; 7)$. Giá trị cực đại bằng bao nhiêu?",
      options: ["$1$", "$7$", "$8$"], ok: 1, trap: 0,
      fix: "Giá trị của hàm số là tung độ $y$. Tìm được $x$ rồi còn phải thay vào hàm số.",
      scene: { type: "graph", f: (x) => 7 - (x - 1) * (x - 1), x: [-2, 4], y: [-2, 8], start: 1 },
    },
    minmax: {
      name: "nhầm cực tiểu với cực đại",
      ask: "Kéo điểm trên đồ thị. Tại điểm cực đại, $y'$ đổi dấu thế nào?",
      options: ["Từ âm sang dương", "Từ dương sang âm", "Không đổi dấu"], ok: 1, trap: 0,
      fix: "Đồ thị đi lên rồi đi xuống thì có cực đại, tức $y'$ đổi từ dương sang âm.",
      scene: { type: "graph", f: (x) => (x * x * x - 3 * x) * 0.8 + 2, x: [-2.2, 2.2], y: [-1, 5], start: 1, tangent: true },
    },
    zero: {
      name: "lấy giá trị tại x = 0 làm cực trị",
      ask: "Kéo điểm tới $x = 0$. Tiếp tuyến ở đó có nằm ngang không?",
      options: ["Có, nên đó là cực trị", "Không, nên đó không phải cực trị"], ok: 1, trap: 0,
      fix: "Phải tìm chỗ $y' = 0$ trước. $x = 0$ chỉ là chỗ đồ thị cắt trục tung.",
      scene: { type: "graph", f: (x) => x * x * x - 3 * x + 2, x: [-2.2, 2.2], y: [-1, 5], start: 0, tangent: true },
    },
    index: {
      name: "đếm lệch một số hạng",
      ask: "Từ $u_1$ đến $u_4$ phải bước mấy lần?",
      options: ["4 bước", "3 bước", "2 bước"], ok: 1, trap: 0,
      fix: "Từ $u_1$ đến $u_n$ có $n - 1$ bước. Đếm số bước nhảy, đừng đếm số chấm.",
      scene: { type: "steps", start: 2, d: 2, n: 4 },
    },
    first: {
      name: "quên cộng số hạng đầu",
      ask: "Cấp số cộng có $u_1 = 5$ và $d = 2$. Số hạng $u_3$ bằng bao nhiêu?",
      options: ["$4$", "$9$", "$11$"], ok: 1, trap: 0,
      fix: "$(n - 1)d$ mới chỉ là phần tăng thêm. Phải cộng vào $u_1$, chỗ mà dãy bắt đầu.",
      scene: { type: "steps", start: 5, d: 2, n: 3 },
    },
    term: {
      name: "lấy số hạng cuối thay cho tổng",
      ask: "Dãy $1; 2; 4$ có tổng ba số hạng đầu bằng bao nhiêu?",
      options: ["$4$", "$7$", "$8$"], ok: 1, trap: 0,
      fix: "$u_n$ là một số hạng, còn $S_n$ là tổng của tất cả các số hạng từ $u_1$ đến $u_n$.",
      scene: { type: "bars", values: [1, 2, 4] },
    },
    gpdiv: {
      name: "quên chia cho q − 1 trong công thức tổng",
      ask: "Cấp số nhân $1; 3; 9$ có tổng bằng bao nhiêu?",
      options: ["$26$", "$13$", "$9$"], ok: 1, trap: 0,
      fix: "$S_n = \\dfrac{u_1(q^n - 1)}{q - 1}$. Cộng thử vài số hạng đầu là phát hiện được ngay.",
      scene: { type: "bars", values: [1, 3, 9] },
    },
    power: {
      name: "quên nhân số mũ xuống khi lấy đạo hàm",
      ask: "Đạo hàm của $x^4$ là gì?",
      options: ["$x^3$", "$4x^3$", "$4x^4$"], ok: 1, trap: 0,
      fix: "$(x^n)' = n x^{n-1}$: số mũ vừa được nhân ra ngoài, vừa giảm đi 1. Quy tắc này áp dụng cho từng số hạng.",
      scene: { type: "graph", f: (x) => x * x, x: [-3, 3], y: [-1, 8], start: 1, tangent: true },
    },
    keepc: {
      name: "giữ lại hằng số khi lấy đạo hàm",
      ask: "Kéo điểm trên đường thẳng $y = 5$. Hệ số góc bằng bao nhiêu?",
      options: ["$5$", "$0$", "$1$"], ok: 1, trap: 0,
      fix: "Đạo hàm đo tốc độ thay đổi. Hằng số không đổi nên đạo hàm bằng 0.",
      scene: { type: "graph", f: () => 5, x: [-3, 3], y: [-1, 8], start: 0, tangent: true },
    },
    fval: {
      name: "dùng giá trị hàm số thay cho hệ số góc",
      ask: "Kéo điểm tới $x = 1$ trên đồ thị $y = x^2$. Hệ số góc của tiếp tuyến ở đó bằng bao nhiêu?",
      options: ["$1$", "$2$", "$0$"], ok: 1, trap: 0,
      fix: "Hệ số góc là $f'(x_0)$, còn $f(x_0)$ là độ cao của điểm. Tại $x = 1$, độ cao là 1 nhưng hệ số góc là 2.",
      scene: { type: "graph", f: (x) => x * x, x: [-3, 3], y: [-1, 8], start: -1, tangent: true },
    },
    coef: {
      name: "chưa thay hoành độ vào đạo hàm",
      ask: "Kéo điểm trên parabol $y = x^2$. Hệ số góc của tiếp tuyến có giống nhau ở mọi điểm không?",
      options: ["Có, luôn bằng 2", "Không, bằng $2x$ nên đổi theo $x$"], ok: 1, trap: 0,
      fix: "$y' = 2x$ là một hàm số. Phải thay $x_0$ vào mới ra hệ số góc tại điểm đó.",
      scene: { type: "graph", f: (x) => x * x, x: [-3, 3], y: [-1, 8], start: 1, tangent: true },
    },
    antidiv: {
      name: "quên chia cho số mũ mới khi lấy nguyên hàm",
      ask: "Hàm số nào có đạo hàm bằng $2x$?",
      options: ["$2x^2$", "$x^2$", "$x$"], ok: 1, trap: 0,
      fix: "$\\displaystyle\\int x^n dx = \\dfrac{x^{n+1}}{n+1} + C$. Lấy đạo hàm của kết quả để tự kiểm tra.",
      scene: { type: "area", f: (x) => 2 * x, x: [0, 2], y: [0, 5], b: 1 },
    },
    dropterm: {
      name: "bỏ sót một số hạng khi lấy nguyên hàm",
      ask: "Một nguyên hàm của $f(x) = 4x + 3$ là hàm số nào?",
      options: ["$2x^2$", "$2x^2 + 3x$", "$2x^2 + 3$"], ok: 1, trap: 0,
      fix: "Lấy nguyên hàm từng số hạng. Hằng số $k$ có nguyên hàm là $kx$, không biến mất.",
      scene: { type: "area", f: () => 3, x: [0, 2], y: [0, 5], b: 1 },
    },
    antider: {
      name: "lấy đạo hàm trong khi đề hỏi nguyên hàm",
      ask: "$F(x)$ là một nguyên hàm của $f(x)$ khi nào?",
      options: ["Khi $f'(x) = F(x)$", "Khi $F'(x) = f(x)$", "Khi $F(x) = f(x) + C$"], ok: 1, trap: 0,
      fix: "Nguyên hàm là phép ngược của đạo hàm: tìm $F$ sao cho $F' = f$.",
      scene: { type: "area", f: (x) => 2 * x, x: [0, 2], y: [0, 5], b: 1 },
    },
    intval: {
      name: "thay cận vào hàm số khi chưa lấy nguyên hàm",
      ask: "Kéo cận trên tới 3. Diện tích dưới đường $y = 2x$ từ 0 đến 3 bằng bao nhiêu?",
      options: ["$6$", "$9$", "$3$"], ok: 1, trap: 0,
      fix: "Tích phân là $F(b) - F(a)$ với $F$ là nguyên hàm. $f(b)$ chỉ là chiều cao của đồ thị tại $b$.",
      scene: { type: "area", f: (x) => 2 * x, x: [0, 3], y: [0, 7], b: 1 },
    },
    noscale: {
      name: "quên nhân hệ số trước vectơ",
      ask: "Cho $\\vec{b} = (2; 0; -1)$. Vectơ $3\\vec{b}$ có tọa độ nào?",
      options: ["$(2; 0; -1)$", "$(6; 0; -3)$", "$(6; 0; -1)$"], ok: 1, trap: 0,
      fix: "Nhân một số với vectơ là nhân số đó vào cả ba tọa độ, rồi mới cộng.",
      scene: null,
    },
    midsum: {
      name: "quên chia 2 khi tính trung điểm",
      ask: "Trên trục số, điểm chính giữa 2 và 8 là số nào?",
      options: ["10", "5", "3"], ok: 1, trap: 0,
      fix: "Trung điểm là trung bình cộng của hai đầu. Kết quả luôn phải nằm giữa hai điểm.",
      scene: { type: "mid", a: 2, b: 8 },
    },
    middiff: {
      name: "lấy hiệu thay vì tổng khi tính trung điểm",
      ask: "Trên trục số, điểm chính giữa 4 và 10 là số nào?",
      options: ["3", "7", "6"], ok: 1, trap: 0,
      fix: "$\\dfrac{b - a}{2}$ là nửa khoảng cách. Trung điểm là $\\dfrac{a + b}{2}$.",
      scene: { type: "mid", a: 4, b: 10 },
    },
    joint: {
      name: "lấy P(A ∩ B) mà quên chia cho xác suất của điều kiện",
      ask: "Lớp có 20 bạn: 10 bạn học đàn, trong đó 5 bạn cũng học vẽ. Đã biết một bạn học đàn, xác suất bạn đó học vẽ là bao nhiêu?",
      options: ["5/20", "5/10", "10/20"], ok: 1, trap: 0,
      fix: "Biết điều kiện đã xảy ra thì chỉ còn xét những trường hợp thỏa điều kiện, nên phải chia cho xác suất của điều kiện.",
      scene: { type: "dots", total: 20, a: 10, both: 5, b: 8, la: "Học đàn", lb: "Học vẽ" },
    },
    reverse: {
      name: "đảo ngược điều kiện: tính P(B | A) thay cho P(A | B)",
      ask: "Trong $P(A \\mid B)$, điều đã biết chắc là gì?",
      options: ["$A$ đã xảy ra", "$B$ đã xảy ra", "Cả hai đã xảy ra"], ok: 1, trap: 0,
      fix: "Biến cố đứng sau dấu gạch là điều đã biết, và là mẫu số.",
      scene: { type: "dots", total: 20, a: 10, both: 4, b: 8, la: "A", lb: "B" },
    },
    ratio: {
      name: "chia hai xác suất cho nhau, bỏ qua phần chung",
      ask: "Muốn tính $P(A \\mid B)$ thì tử số là gì?",
      options: ["$P(B)$", "$P(A \\cap B)$", "$P(A)$"], ok: 1, trap: 0,
      fix: "Trong những lần $B$ xảy ra, ta đếm các lần $A$ cũng xảy ra. Đó là phần chung $A \\cap B$.",
      scene: { type: "dots", total: 20, a: 10, both: 4, b: 8, la: "A", lb: "B" },
    },
    replaced: {
      name: "tính như thể bi đã được bỏ lại vào hộp",
      ask: "Hộp có 4 bi. Lấy ra 1 bi và không trả lại. Lần sau còn mấy bi để lấy?",
      options: ["4 bi", "3 bi", "2 bi"], ok: 1, trap: 0,
      fix: "Không hoàn lại thì sau lần đầu, tổng số bi giảm đi 1.",
      scene: { type: "bag", red: 5, green: 3 },
    },
    wrongcolor: {
      name: "bớt nhầm màu bi đã lấy ra",
      ask: "Hộp có 5 bi đỏ và 3 bi xanh. Lấy ra 1 bi đỏ. Trong hộp còn mấy bi xanh?",
      options: ["2 bi xanh", "3 bi xanh", "4 bi xanh"], ok: 1, trap: 0,
      fix: "Bi lấy ra màu đỏ, nên số bi xanh giữ nguyên. Chỉ số bi đỏ và tổng số bi giảm.",
      scene: { type: "bag", red: 5, green: 3 },
    },
    sqroot: {
      name: "quên lấy căn bậc hai",
      ask: "Đường tròn $x^2 + y^2 = 16$ có bán kính bằng bao nhiêu?",
      options: ["$16$", "$4$", "$8$"], ok: 1, trap: 0,
      fix: "Vế phải của phương trình là $R^2$. Phải lấy căn mới ra $R$.",
      scene: null,
    },
    forgetc: {
      name: "quên hằng số C của nguyên hàm",
      ask: "Biết $F'(x) = 2x$ và $F(0) = 4$. $F(x)$ là hàm số nào?",
      options: ["$x^2$", "$x^2 + 4$", "$4x^2$"], ok: 1, trap: 0,
      fix: "Nguyên hàm có vô số hàm, chỉ khác nhau hằng số $C$. Dữ kiện $F(0)$ dùng để tìm $C$.",
      scene: { type: "graph", f: (x) => x * x + 4, x: [-2.5, 2.5], y: [-1, 10], start: 0 },
    },
  };

  const cm = (has) => (has("unit") ? 1 : 0.01); // hệ số đổi cm → m
  const energy = (m, w, A) => (has) => (has("half") ? 1 : 0.5) * m * w * w * (has("square") ? A * cm(has) : (A * cm(has)) ** 2);
  const speedAt = (w, A, x) => (has) => w(has) * (has("vmax") ? A : has("vx") ? x : sqrt(A * A - x * x));

  const MODELS = {
    /* Vật lí */
    phy_11_18: { errs: ["va", "noomega"], values: { A: 100 * PI, B: 100, C: 10 * PI, D: 10 }, calc: (has) => (has("noomega") ? 10 : has("va") ? 10 * PI : 100) },
    phy_11_19: { errs: ["fomega", "vmax", "vx"], values: { A: 251.32, B: 287.9, C: 314.2, D: 50 }, calc: speedAt((has) => (has("fomega") ? 10 : 20 * PI), 5, 3) },
    phy_11_23: { errs: ["traj", "cycle"], values: { A: 4, B: 32, C: 16, D: 8 }, calc: (has) => ((has("cycle") ? 2 : 4) * (has("traj") ? 16 : 8)) / 2 },
    phy_11_32: { errs: ["half", "unit", "square"], values: { A: 0.6, B: 0.018, C: 180, D: 0.036 }, calc: energy(0.1, 20, 3) },
    phy_11_33: { errs: ["half", "unit", "square"], values: { A: 3.6e-4, B: 7.2, C: 3.6, D: 7.2e-4 }, calc: energy(0.05, 3, 4) },
    phy_11_34: { errs: ["half", "swapE", "unit"], values: { A: 0.015, B: 0.0075, C: 0.0025, D: 75 }, calc: (has) => energy(0.5, 10, 2)(has) * (has("swapE") ? 0.25 : 0.75) },
    phy_11_35: { wrong: { C: [["ptotal"]] } },
    phy_11_79: { wrong: { A: [["traj"]] } },
    phy_11_107: { errs: ["vmax", "vx"], values: { A: 20, B: 20 * sqrt(3), C: 40, D: 10 }, calc: speedAt(() => 5, 8, 4 * sqrt(3)) },
    phy_11_113: { errs: ["cycle", "partial", "roundup"], values: { A: 15, B: 20, C: 30, D: 40 }, calc: (has) => (has("cycle") ? 2 : 4) * 5 * (has("partial") ? 1 : has("roundup") ? 2 : 1.5) },
    phy_11_137: { errs: ["half", "square"], calc: (has) => energy(0.2, 10, 4)(has) * 1000 },
    phy_11_138: { errs: ["vmax", "vx"], calc: speedAt(() => 5, 10, 6) },
    /* Toán */
    mat_10_05: { wrong: { A: [["vsign"]], C: [["vhalf"]], D: [["root"]] } },
    mat_10_06: { wrong: { A: [["mono"]], B: [["mono", "vsign"]], C: [["vsign"]] } },
    mat_10_08: { errs: ["xy", "vsign"], calc: (has) => { const x = has("vsign") ? -3 : 3; return has("xy") ? x : x * x - 6 * x + 5; } },
    mat_11_01: { wrong: { B: [["index"]], C: [["first"]], D: [["index"]] } },
    mat_11_02: { wrong: { A: [["term"]], C: [["gpdiv"]], D: [["index"]] } },
    mat_11_05: { wrong: { A: [["power"]], B: [["power"]], D: [["keepc"]] } },
    mat_11_06: { wrong: { A: [["coef"]], C: [["fval"]] } },
    mat_11_08: { errs: ["fval"], calc: (has) => (has("fval") ? 5 : 18) },
    mat_12_01: { wrong: { A: [["mono"]] } },
    mat_12_02: { wrong: { A: [["minmax"]], B: [["xy"]], D: [["zero"]] } },
    mat_12_05: { wrong: { B: [["antidiv"]], C: [["dropterm"]], D: [["antider"]] } },
    mat_12_06: { wrong: { A: [["antidiv"]], B: [["dropterm"]], C: [["intval"]] } },
    mat_12_08: { errs: ["forgetc", "intval"], calc: (has) => (has("intval") ? 12 : 8) + (has("forgetc") || has("intval") ? 0 : 1) },
    mat_12_10: { wrong: { A: [["noscale"]] } },
    mat_12_11: { wrong: { A: [["midsum"]], B: [["middiff"]] } },
    mat_12_13: { errs: ["sqroot"], calc: (has) => (has("sqroot") ? 9 : 3) },
    mat_12_14: { wrong: { A: [["joint"]], B: [["reverse"]], D: [["ratio"]] } },
    mat_12_15: { wrong: { A: [["replaced"]], C: [["wrongcolor"]] } },
    mat_12_17: { errs: ["joint", "reverse"], calc: (has) => 10 / (has("joint") ? 40 : has("reverse") ? 20 : 25) },
  };

  const probeOf = (err) => ({ err, ...ERRORS[err] });
  window.LabDxData = { ERRORS, MODELS, probeOf };
})();

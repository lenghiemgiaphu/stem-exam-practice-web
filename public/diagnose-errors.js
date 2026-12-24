/* diagnose-errors.js — các lỗi thường gặp mà gia sư biết, kèm câu hỏi kiểm tra và lời sửa cho từng lỗi.
 *
 * CHƯA ĐƯỢC GIÁO VIÊN DUYỆT. Do Claude soạn, suy từ cách mỗi phương án sai trong ngân hàng được tính ra.
 *
 * ERRORS[id] = { name, fix, probe }
 *   probe(pick) → { ask, options, also?, scene? }: câu hỏi mới mỗi lần, số do pick(…) chọn.
 *     options[0] = phương án mà người còn mắc lỗi này sẽ chọn, options[1] = phương án đúng, còn lại là phương án khác.
 *     also = { lỗi khác: phương án bẫy của lỗi đó }: một câu hỏi tách được nhiều lỗi thì cần hỏi ít hơn.
 *   probe: "id"  dùng chung câu hỏi của lỗi khác (câu đó phải khai lỗi này trong also).
 *   scene = hình trong diagnose-scenes.js. Người học ĐOÁN TRƯỚC, chọn xong hình mới chạy, nên lời hỏi không được nhắc tới việc kéo hình
 *     và hình trước khi chọn không được làm lộ đáp án. at = [a, b, c]: hình minh họa đúng hệ quả của phương án vừa chọn.
 */
(() => {
  "use strict";
  const n = (v) => String(+v.toFixed(3)).replace(".", ",").replace("-", "−");
  const sup = (k) => String(k).replace(/[0-9]/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
  const pi = (a, b = 1) => `${a < 0 ? "−" : ""}${Math.abs(a) === 1 ? "" : n(Math.abs(a))}π${b === 1 ? "" : `/${b}`}`; // pi(-1, 3) → −π/3

  const ERRORS = {
    /* ---------- Vật lí: dao động điều hòa ---------- */
    traj: {
      name: "coi chiều dài quỹ đạo là biên độ",
      fix: "Biên độ tính từ vị trí cân bằng ra một biên. Quỹ đạo dài 2A.",
      probe: (pick) => {
        const L = pick(10, 12, 18, 24);
        return { ask: `Vật chạy qua lại giữa hai đầu cách nhau ${L} cm. Biên độ bằng bao nhiêu?`, options: [`${L} cm`, `${n(L / 2)} cm`, `${n(L / 4)} cm`], scene: { type: "spring", A: L / 2, L, show: "range", at: -1 } };
      },
    },
    negamp: {
      name: "cho biên độ mang dấu âm",
      fix: "Biên độ là một độ dài nên luôn dương. Dấu trừ trước hàm cos được chuyển vào pha: −cos α = cos(α + π).",
      probe: (pick) => {
        const A = pick(3, 4, 6);
        return { ask: `Vật dao động giữa hai vị trí x = −${A} cm và x = ${A} cm. Biên độ bằng bao nhiêu?`, options: [`−${A} cm`, `${A} cm`, `${2 * A} cm`], also: { traj: 2 }, scene: { type: "spring", A, show: "range", at: 1 } };
      },
    },
    lostsign: {
      name: "bỏ mất dấu trừ đứng trước hàm cos",
      fix: "Đưa về dạng chuẩn x = Acos(ωt + φ) với A > 0 thì dấu trừ phải đi vào pha: −cos α = cos(α + π).",
      probe: (pick) => {
        const A = pick(3, 4, 6);
        return { ask: `Vật dao động theo x = −${A}cos(2πt) (cm). Lúc t = 0, vật ở đâu?`, options: [`Biên dương, x = ${A} cm`, `Biên âm, x = −${A} cm`, "Vị trí cân bằng"], scene: { type: "phasor", at: 12 } };
      },
    },
    cycle: {
      name: "nghĩ rằng một chu kì vật chỉ đi được 2A",
      fix: "Trong một chu kì, vật đi sang biên bên kia rồi quay về: 2A + 2A = 4A.",
      probe: (pick) => {
        const A = pick(3, 5, 7);
        return { ask: `Vật dao động với biên độ ${A} cm. Sau đúng một chu kì, vật đã đi được bao nhiêu xentimét?`, options: [`${2 * A} cm`, `${4 * A} cm`, `${A} cm`], scene: { type: "path", A, periods: 1 } };
      },
    },
    partial: {
      name: "bỏ phần thời gian lẻ, chỉ tính số chu kì trọn",
      fix: "Phần lẻ vẫn phải cộng vào. Nửa chu kì vật luôn đi thêm 2A.",
      probe: (pick) => {
        const k = pick(1, 2, 3);
        return { ask: `Vật dao động trong ${k},5 chu kì. Quãng đường đi được bằng bao nhiêu?`, options: [`${4 * k}A`, `${4 * k + 2}A`, `${4 * k + 4}A`], also: { roundup: 2 }, scene: { type: "path", A: 5, periods: k + 0.5 } };
      },
    },
    roundup: {
      name: "làm tròn thời gian lên thành số chu kì trọn",
      fix: "Chỉ cộng đúng phần đã đi: 2,5 chu kì là 2 × 4A + 2A = 10A, không phải 12A.",
      probe: "partial",
    },
    uniform: {
      name: "coi như vật đi đều nên chia thời gian theo quãng đường",
      fix: "Vật nhanh nhất ở vị trí cân bằng và chậm dần khi ra biên. Từ O tới A/2 mất T/12, còn từ A/2 tới biên mất T/6.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Vật đi từ vị trí cân bằng O ra biên. Nửa đoạn đường đầu mất bao nhiêu thời gian?", options: ["Đúng một nửa thời gian", "Ít hơn một nửa", "Nhiều hơn một nửa"], scene: { type: "xt", T: 1.2, from: "O" } }
        : { ask: "Vật đi từ biên về vị trí cân bằng O. Nửa đoạn đường đầu mất bao nhiêu thời gian?", options: ["Đúng một nửa thời gian", "Nhiều hơn một nửa", "Ít hơn một nửa"], scene: { type: "xt", T: 1.2, from: "A" } }),
    },
    vmax: {
      name: "lấy tốc độ cực đại ωA cho mọi vị trí",
      fix: "ωA chỉ đúng khi x = 0. Ở li độ x, tốc độ là v = ω√(A² − x²), càng ra xa vị trí cân bằng càng nhỏ.",
      probe: (pick) => {
        const w = pick(2, 4, 6);
        return pick(true, false)
          ? { ask: "Một vật dao động điều hòa. Nó đạt tốc độ ωA ở đâu?", options: ["Ở mọi vị trí", "Ở vị trí cân bằng", "Ở hai biên"], scene: { type: "spring", A: 5, show: "v" } }
          : { ask: `Vật có A = 5 cm và ω = ${w} rad/s, nên ωA = ${5 * w} cm/s. Khi vật ở li độ x = 3 cm, tốc độ của nó thế nào?`, options: [`Vẫn bằng ${5 * w} cm/s`, `Nhỏ hơn ${5 * w} cm/s`, `Lớn hơn ${5 * w} cm/s`], scene: { type: "spring", A: 5, show: "v" } };
      },
    },
    vx: {
      name: "nhân ω với li độ x để ra tốc độ",
      fix: "Vật ở xa nhất thì dừng lại, nên v không thể bằng ωx. Công thức đúng là v = ω√(A² − x²).",
      probe: (pick) => {
        const [A, w] = pick([6, 5], [4, 3], [5, 4]);
        return { ask: `Vật có A = ${A} cm và ω = ${w} rad/s. Khi vật ra tới biên, x = ${A} cm, tốc độ của nó bằng bao nhiêu?`, options: [`${A * w} cm/s`, "0 cm/s", `${n((A * w) / 2)} cm/s`], scene: { type: "spring", A, show: "v", at: 1 } };
      },
    },
    va: {
      name: "nhầm công thức tốc độ cực đại với gia tốc cực đại",
      fix: "Tốc độ cực đại là ωA, còn gia tốc cực đại là ω²A: thêm một lần nhân ω nữa.",
      probe: (pick) => {
        const [A, w] = pick([2, 3], [3, 4], [4, 5], [2, 5]);
        return { ask: `Một vật dao động có A = ${A} cm và ω = ${w} rad/s. Gia tốc cực đại bằng bao nhiêu?`, options: [`${A * w} cm/s²`, `${A * w * w} cm/s²`, `${A} cm/s²`], also: { noomega: 2 }, scene: { type: "spring", A, show: "a", at: 1 } };
      },
    },
    noomega: {
      name: "bỏ qua ω khi tính gia tốc",
      fix: "Gia tốc cực đại là ω²A, nên phụ thuộc ω rất mạnh. Không thể chỉ lấy biên độ.",
      probe: (pick) => {
        const k = pick(2, 3);
        return { ask: `Hai vật có cùng biên độ, vật thứ hai có ω gấp ${k} lần. Gia tốc cực đại của vật thứ hai so với vật thứ nhất thế nào?`, options: ["Bằng nhau", `Gấp ${k * k} lần`, `Gấp ${k} lần`], also: { va: 2 }, scene: { type: "squares", by: "ω", to: "gia tốc cực đại", max: 4, k } };
      },
    },
    edgezero: {
      name: "nghĩ rằng gia tốc bằng 0 khi vật dừng ở biên",
      fix: "Ở biên vật dừng lại (v = 0) nhưng lò xo kéo mạnh nhất, nên gia tốc lớn nhất. Vận tốc bằng 0 không kéo theo gia tốc bằng 0.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Vật gắn lò xo vừa ra tới biên và dừng lại trong khoảnh khắc. Gia tốc lúc đó thế nào?", options: ["Bằng 0, vì vật đang dừng", "Lớn nhất, hướng về vị trí cân bằng", "Lớn nhất, hướng ra ngoài"], scene: { type: "spring", A: 5, show: "a", at: 1 } }
        : { ask: "Ném một quả bóng thẳng đứng lên. Ở điểm cao nhất, gia tốc của nó bằng bao nhiêu?", options: ["Bằng 0, vì bóng dừng lại", "Bằng g, hướng xuống", "Bằng g, hướng lên"] }),
    },
    speedup: {
      name: "nghĩ rằng nhanh dần thì vận tốc phải dương",
      fix: "Dấu của vận tốc chỉ cho biết chiều chuyển động. Vật nhanh dần khi vận tốc và gia tốc cùng dấu, kể cả cùng âm.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Vật đi theo chiều âm và ngày càng nhanh. Vận tốc của nó mang dấu gì?", options: ["Dương, vì đang nhanh dần", "Âm, vì đi theo chiều âm", "Không có dấu"], scene: { type: "arrows", v: -2, a: -3 } }
        : { ask: "Lúc này v = −2 m/s và a = −3 m/s². Vật đang chuyển động thế nào?", options: ["Chậm dần, vì gia tốc âm", "Nhanh dần, vì v và a cùng dấu", "Đều"], scene: { type: "arrows", v: -2, a: -3 } }),
    },
    asign: {
      name: "quên rằng gia tốc luôn ngược dấu với li độ",
      fix: "a = −ω²x: gia tốc ngược dấu với li độ, nên luôn kéo vật về vị trí cân bằng.",
      probe: (pick) => {
        const [side, back, sg] = pick(["phải", "trái", ">"], ["trái", "phải", "<"]);
        return { ask: `Vật đang ở bên ${side} vị trí cân bằng (x ${sg} 0). Gia tốc hướng về phía nào?`, options: [`Bên ${side}, cùng phía với li độ`, `Bên ${back}, về vị trí cân bằng`, "Bằng 0"], scene: { type: "spring", A: 5, show: "a", at: side === "phải" ? 0.6 : -0.6 } };
      },
    },
    fomega: {
      name: "dùng tần số f thay cho tần số góc ω",
      fix: "Mỗi dao động ứng với một vòng 2π rad, nên ω = 2πf.",
      probe: (pick) => {
        const f = pick(1, 2, 5);
        return { ask: `Một vật dao động với tần số ${f} Hz. Tần số góc ω bằng bao nhiêu?`, options: [`${f} rad/s`, `${pi(2 * f)} rad/s`, `${pi(f)} rad/s`], also: { pi1: 2 }, scene: { type: "circle", f } };
      },
    },
    pi1: {
      name: "coi một chu kì (hay một bước sóng) ứng với π rad",
      fix: "Một dao động, cũng như một bước sóng, ứng với trọn một vòng 2π rad. π chỉ là nửa vòng.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Vật thực hiện xong đúng một dao động. Pha đã tăng thêm bao nhiêu?", options: ["π rad", "2π rad", "4π rad"], scene: { type: "circle", f: 1 } }
        : { ask: "Hai điểm trên phương truyền sóng cách nhau nửa bước sóng. Chúng lệch pha bao nhiêu?", options: ["π/2 rad", "π rad", "2π rad"], scene: { type: "wave" } }),
    },
    twopi: {
      name: "lấy con số đứng trước πt làm tần số",
      fix: "Số nhân với t là ω = 2πf, nên muốn có f thì chia cho 2π: 10πt ứng với f = 5 Hz.",
      probe: (pick) => {
        const f = pick(2, 3, 5);
        return { ask: `Vật dao động theo x = 3cos(${2 * f}πt), t tính bằng giây. Mỗi giây vật thực hiện mấy dao động?`, options: [`${2 * f}`, `${f}`, `${4 * f}`], scene: { type: "circle", f } };
      },
    },
    nopi: {
      name: "đánh rơi π trong tần số góc",
      fix: "π là một phần của con số: 4π rad/s xấp xỉ 12,6 rad/s, không phải 4. Khi bình phương, (4π)² = 16π², tức 160 nếu lấy π² = 10.",
      probe: (pick) => {
        const w = pick(2, 4, 5);
        return { ask: `Cho ω = ${w}π rad/s và lấy π² = 10. Giá trị ω² bằng bao nhiêu?`, options: [`${w * w}`, `${10 * w * w}`, `${10 * w}`] };
      },
    },
    tf: {
      name: "nhầm chu kì với tần số",
      fix: "Chu kì T là thời gian của một dao động, tính bằng giây. Tần số f là số dao động trong một giây. Hai số này nghịch đảo nhau: f = 1/T.",
      probe: (pick) => {
        const [k, t] = pick([10, 5], [20, 5], [4, 8], [5, 20]);
        return { ask: `Một vật thực hiện ${k} dao động trong ${t} giây. Chu kì bằng bao nhiêu?`, options: [`${n(k / t)} s`, `${n(t / k)} s`, `${k * t} s`], scene: { type: "osc", k, t } };
      },
    },
    omegaphase: {
      name: "nhầm tần số góc với pha ban đầu",
      fix: "Số nhân với t là tần số góc ω. Phần đứng riêng, không nhân với t, mới là pha ban đầu φ.",
      probe: (pick) => {
        const [w, d] = pick([2, 4], [5, 3], [4, 6]);
        return { ask: `Trong x = 5cos(${w}πt + π/${d}), pha ban đầu là số nào?`, options: [`${w}π`, `π/${d}`, "5"], scene: { type: "phasor", at: 12 / d } };
      },
    },
    nophase: {
      name: "bỏ quên pha ban đầu khi thay số",
      fix: "Phải thay t vào cả góc ωt + φ rồi mới lấy cos. Bỏ φ nghĩa là coi như vật bắt đầu từ biên dương.",
      probe: (pick) => {
        const A = pick(3, 4, 6);
        return pick(true, false)
          ? { ask: `Vật dao động theo x = ${A}cos(2πt + π/2) (cm). Lúc t = 0, li độ bằng bao nhiêu?`, options: [`${A} cm`, "0 cm", `−${A} cm`], scene: { type: "phasor", at: 6 } }
          : { ask: `Vật dao động theo x = ${A}cos(2πt + π) (cm). Lúc t = 0, li độ bằng bao nhiêu?`, options: [`${A} cm`, `−${A} cm`, "0 cm"], scene: { type: "phasor", at: 12 } };
      },
    },
    phasesign: {
      name: "nhầm dấu của pha ban đầu với chiều chuyển động",
      fix: "v = −ωA sin φ. Lúc t = 0, vật đi theo chiều dương thì φ âm, đi theo chiều âm thì φ dương.",
      probe: (pick) => {
        const [where, a, b, at] = pick(["ở vị trí cân bằng", 1, 2, 6], ["ở li độ x = A/2", 1, 3, 4]);
        return pick(true, false)
          ? { ask: `Lúc t = 0, vật ${where} và đi theo chiều dương. Pha ban đầu bằng bao nhiêu?`, options: [pi(a, b), pi(-a, b), "π"], scene: { type: "phasor", at: [at, -at, 12] } }
          : { ask: `Lúc t = 0, vật ${where} và đi theo chiều âm. Pha ban đầu bằng bao nhiêu?`, options: [pi(-a, b), pi(a, b), "0"], scene: { type: "phasor", at: [-at, at, 0] } };
      },
    },
    vphase: {
      name: "lấy luôn pha của vận tốc làm pha của li độ",
      fix: "Vận tốc sớm pha π/2 so với li độ. Biết pha của vận tốc thì trừ đi π/2 mới ra pha của li độ.",
      probe: (pick) => {
        const [v, x, wrong] = pick([[1, 3], [-1, 6], [5, 6]], [[1, 2], [0, 1], [1, 1]], [[2, 3], [1, 6], [7, 6]]);
        const show = ([a, b]) => (a ? pi(a, b) : "0");
        return { ask: `Vận tốc của vật có pha ban đầu ${show(v)}. Pha ban đầu của li độ bằng bao nhiêu?`, options: [show(v), show(x), show(wrong)], also: { vlead: 2 }, scene: { type: "lead", at: (12 * v[0]) / v[1] } };
      },
    },
    vlead: {
      name: "cộng thêm π/2 thay vì trừ khi suy ra pha của li độ",
      fix: "Vận tốc đi trước li độ π/2. Đi từ vận tốc về li độ là đi lùi, nên phải trừ π/2.",
      probe: "vphase",
    },
    forced: {
      name: "nghĩ rằng vật bị cưỡng bức vẫn dao động theo tần số riêng",
      fix: "Khi đã ổn định, vật dao động theo tần số của ngoại lực. Tần số riêng chỉ quyết định khi nào có cộng hưởng.",
      probe: (pick) => {
        const [f0, f] = pick([3, 5], [2, 6], [7, 4]);
        return { ask: `Một hệ có tần số riêng ${f0} Hz bị ngoại lực có tần số ${f} Hz kéo đẩy liên tục. Khi đã ổn định, hệ dao động với tần số nào?`, options: [`${f0} Hz`, `${f} Hz`, `${f0 + f} Hz`], scene: { type: "drive", f0, f } };
      },
    },

    /* ---------- Vật lí: năng lượng ---------- */
    half: {
      name: "quên hệ số ½ trong công thức năng lượng",
      fix: "Các công thức năng lượng ½mv², ½mω²A², ½CU² đều có hệ số ½. Thiếu nó thì kết quả lớn gấp đôi.",
      probe: (pick) => {
        const [m, v] = pick([2, 3], [2, 5], [4, 3], [6, 3]);
        return { ask: `Một vật ${m} kg đang chạy với tốc độ ${v} m/s. Động năng của nó bằng bao nhiêu?`, options: [`${m * v * v} J`, `${(m * v * v) / 2} J`, `${m * v} J`] };
      },
    },
    unit: {
      name: "chưa đổi cm sang m trước khi thay số",
      fix: "Jun, niutơn và vôn đều đi với mét. Nếu chiều dài có bình phương trong công thức, quên đổi làm kết quả lệch tới 100² = 10 000 lần.",
      probe: (pick) => {
        const cm = pick(2, 5, 8);
        return { ask: `Công thức cần chiều dài tính bằng mét. ${cm} cm phải thay vào bằng số nào?`, options: [`${cm}`, n(cm / 100), n(cm / 10)], scene: { type: "ruler", cm } };
      },
    },
    square: {
      name: "quên bình phương biên độ (hay li độ) trong công thức năng lượng",
      fix: "Cơ năng tỉ lệ với A², thế năng tỉ lệ với x². Biên độ gấp 3 thì cơ năng gấp 9.",
      probe: (pick) => {
        const k = pick(3, 4, 5);
        return { ask: `Giữ nguyên khối lượng và tần số, tăng biên độ lên gấp ${k}. Cơ năng tăng mấy lần?`, options: [`${k} lần`, `${k * k} lần`, `${2 * k} lần`], scene: { type: "squares", by: "Biên độ", to: "cơ năng", max: 5, k } };
      },
    },
    ptotal: {
      name: "so với cơ năng thay vì so động năng với thế năng",
      fix: "Cơ năng = động năng + thế năng. Thế năng chiếm ¼ thì động năng chiếm ¾, nên tỉ số thế năng trên động năng là ⅓.",
      probe: (pick) => {
        const k = pick(3, 4, 5);
        return { ask: `Tại một vị trí, thế năng bằng 1/${k} cơ năng. Khi đó động năng bằng mấy phần cơ năng?`, options: ["Bằng cả cơ năng", `${k - 1}/${k} cơ năng`, `1/${k} cơ năng`], scene: { type: "energy", A: 10, at: Math.sqrt(1 / k) } };
      },
    },
    swapE: {
      name: "nhầm thế năng với động năng",
      fix: "Ra xa vị trí cân bằng thì thế năng ½mω²x² tăng, còn động năng ½mω²(A² − x²) giảm.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Vật đi từ vị trí cân bằng ra biên. Phần năng lượng nào giảm dần?", options: ["Thế năng", "Động năng", "Cơ năng"], scene: { type: "energy", A: 4 } }
        : { ask: "Vật đi từ biên về vị trí cân bằng. Phần năng lượng nào tăng dần?", options: ["Thế năng", "Động năng", "Cơ năng"], scene: { type: "energy", A: 4 } }),
    },
    efreq: {
      name: "nghĩ rằng động năng biến thiên cùng tần số với dao động",
      fix: "Mỗi chu kì vật đi qua vị trí cân bằng 2 lần, nên động năng lên cực đại 2 lần: tần số gấp đôi, chu kì bằng một nửa.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Trong một chu kì dao động, động năng đạt cực đại mấy lần?", options: ["1 lần", "2 lần", "4 lần"], scene: { type: "energy", A: 4, count: true } }
        : { ask: "Vật dao động với chu kì 2 s. Cứ sau bao lâu động năng lại đạt cực đại?", options: ["2 s", "1 s", "4 s"], scene: { type: "energy", A: 4, count: true } }),
    },
    econst: {
      name: "nghĩ rằng cơ năng cũng tăng giảm theo thời gian",
      fix: "Động năng giảm bao nhiêu thì thế năng tăng bấy nhiêu, nên tổng của chúng, tức cơ năng, không đổi khi không có ma sát.",
      probe: () => ({ ask: "Bỏ qua ma sát. Khi vật dao động, tổng động năng và thế năng thế nào?", options: ["Tăng giảm tuần hoàn", "Không đổi", "Giảm dần"], scene: { type: "energy", A: 4 } }),
    },

    /* ---------- Vật lí: sóng ---------- */
    lamf: {
      name: "nhầm khi nào nhân, khi nào chia để tính bước sóng",
      fix: "Trong một chu kì sóng đi được một bước sóng: λ = vT. Vì T = 1/f nên cũng có λ = v/f. Nhân với chu kì, chia cho tần số.",
      probe: (pick) => {
        const [v, f] = pick([10, 5], [20, 5], [8, 2], [12, 2]);
        return { ask: `Sóng truyền với tốc độ ${v} m/s, nguồn dao động ${f} lần mỗi giây. Bước sóng bằng bao nhiêu?`, options: [`${v * f} m`, `${v / f} m`, `${n(f / v)} m`], scene: { type: "emit", v, f } };
      },
    },
    halfwave: {
      name: "nhầm nửa bước sóng với cả bước sóng",
      fix: "Hai nút liền nhau, cũng như hai điểm ngược pha gần nhau nhất, cách nhau nửa bước sóng. Một bước sóng chứa hai bó.",
      probe: (pick) => {
        const d = pick(10, 15, 20);
        return { ask: `Trên dây có sóng dừng, hai nút liền nhau cách nhau ${d} cm. Bước sóng bằng bao nhiêu?`, options: [`${d} cm`, `${2 * d} cm`, `${4 * d} cm`], also: { nodeanti: 2 }, scene: { type: "standing", loops: 3, d } };
      },
    },
    nodeanti: {
      name: "nhầm khoảng cách nút – nút với nút – bụng",
      fix: "Từ nút tới bụng gần nhất là λ/4. Từ nút tới nút liền kề là hai đoạn như vậy, tức λ/2.",
      probe: "halfwave",
    },
    ends: {
      name: "nhầm dây hai đầu cố định với dây có một đầu tự do",
      fix: "Đầu buộc chặt là nút, đầu tự do là bụng. Hai đầu cố định thì dây chứa số bó nguyên; một đầu tự do thì dư ra nửa bó.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Dây có một đầu tự do. Khi có sóng dừng, số bó sóng trên dây là những số nào?", options: ["1; 2; 3…", "0,5; 1,5; 2,5…", "Số nào cũng được"], scene: { type: "modes", free: true } }
        : { ask: "Dây buộc chặt cả hai đầu. Khi có sóng dừng, số bó sóng trên dây là những số nào?", options: ["0,5; 1,5; 2,5…", "1; 2; 3…", "Số nào cũng được"], scene: { type: "modes", free: false } }),
    },
    maxmin: {
      name: "nhầm điều kiện cực đại với cực tiểu giao thoa",
      fix: "Hai sóng cùng pha gặp nhau thì mạnh lên khi hiệu đường đi là số nguyên lần λ, và triệt tiêu khi lệch thêm nửa bước sóng.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Hai nguồn cùng pha. Một điểm cách đều hai nguồn dao động thế nào?", options: ["Đứng yên", "Mạnh nhất", "Bằng một sóng"], scene: { type: "interf", at: 0 } }
        : { ask: "Hai nguồn cùng pha. Tại một điểm, hai sóng đi lệch nhau đúng nửa bước sóng. Điểm đó dao động thế nào?", options: ["Mạnh nhất", "Đứng yên", "Bằng một sóng"], scene: { type: "interf", at: 0.5 } }),
    },
    dark: {
      name: "lấy vị trí vân sáng cùng thứ tự làm vân tối",
      fix: "Vân tối thứ n nằm giữa vân sáng bậc n − 1 và bậc n, nên cách vân trung tâm (n − ½) khoảng vân.",
      probe: (pick) => {
        const k = pick(1, 2);
        return { ask: `Vân tối thứ ${k === 1 ? "nhất" : "hai"} cách vân sáng trung tâm mấy khoảng vân?`, options: [`${k}`, `${k - 1},5`, `${k},5`], also: { darkoff: 2 }, scene: { type: "fringes", max: 3, at: [k, k - 0.5, k + 0.5] } };
      },
    },
    darkoff: {
      name: "cộng nửa khoảng vân thay vì trừ khi tìm vân tối",
      fix: "Vân tối thứ nhất ở 0,5i chứ không phải 1,5i, nên vân tối thứ n ở (n − ½)i.",
      probe: "dark",
    },
    side: {
      name: "cộng hai khoảng cách dù hai vân nằm cùng một phía",
      fix: "Cùng phía so với vân trung tâm thì trừ hai khoảng cách, khác phía mới cộng.",
      probe: (pick) => {
        const k = pick(3, 4, 5);
        return { ask: `Vân sáng bậc ${k} và vân sáng bậc 1 nằm cùng một phía. Hai vân cách nhau mấy khoảng vân?`, options: [`${k + 1}`, `${k - 1}`, `${k}`], scene: { type: "fringes", max: 5, from: 1, to: k } };
      },
    },
    crest: {
      name: "đếm số ngọn sóng thay vì số khoảng giữa chúng",
      fix: "Mỗi khoảng giữa hai ngọn liền nhau mới là một chu kì. n ngọn sóng chỉ có n − 1 khoảng.",
      probe: (pick) => {
        const k = pick(4, 5, 6);
        return { ask: `Có ${k} ngọn sóng liên tiếp đi qua trước mặt bạn. Từ ngọn đầu đến ngọn cuối là mấy chu kì?`, options: [`${k} chu kì`, `${k - 1} chu kì`, `${k + 1} chu kì`], scene: { type: "crests", n: k } };
      },
    },
    kzero: {
      name: "đếm thiếu điểm ở chính giữa, ứng với k = 0",
      fix: "k chạy từ âm, qua 0, rồi đến dương. k = 0 là điểm nằm giữa hai nguồn và cũng phải đếm.",
      probe: (pick) => {
        const k = pick(2, 3, 5);
        return { ask: `Có bao nhiêu số nguyên k nằm giữa −${k},4 và ${k},4?`, options: [`${2 * k}`, `${2 * k + 1}`, `${k}`], also: { oneside: 2 }, scene: { type: "ints", k } };
      },
    },
    oneside: {
      name: "chỉ đếm các điểm ở một phía",
      fix: "Hai phía của đường trung trực đối xứng nhau, nên phải đếm cả k âm, k dương và k = 0.",
      probe: "kzero",
    },

    /* ---------- Vật lí: điện ---------- */
    nor: {
      name: "bỏ qua điện trở trong của nguồn",
      fix: "Dòng điện chạy qua cả nguồn, nên I = ℰ/(R + r) và hiệu điện thế mạch ngoài chỉ còn U = ℰ − Ir.",
      probe: (pick) => {
        const [E, r, R] = pick([12, 1, 5], [6, 1, 2], [10, 1, 4], [9, 1, 2]);
        return { ask: `Nguồn có ℰ = ${E} V, r = ${r} Ω nối với điện trở ${R} Ω. Cường độ dòng điện bằng bao nhiêu?`, options: [`${n(E / R)} A`, `${n(E / (R + r))} A`, `${n(E / (R - r))} A`], scene: { type: "circuit", E, r, R } };
      },
    },
    udrop: {
      name: "nhầm phần sụt bên trong nguồn với phần của mạch ngoài",
      fix: "ℰ chia làm hai phần: Ir sụt ngay trong nguồn (hao phí), phần còn lại U = IR mới đến mạch ngoài.",
      probe: (pick) => {
        const [E, d] = pick([12, 2], [9, 1], [6, 1.5]);
        return { ask: `Nguồn có ℰ = ${E} V, trong đó ${n(d)} V bị sụt ngay bên trong nguồn. Mạch ngoài nhận được bao nhiêu vôn?`, options: [`${n(d)} V`, `${n(E - d)} V`, `${E} V`], also: { nor: 2 }, scene: { type: "circuit", E, r: 1, R: E / d - 1 } };
      },
    },
    openzero: {
      name: "nghĩ rằng mạch hở thì không có hiệu điện thế",
      fix: "Mạch hở thì I = 0, nên không có gì sụt trong nguồn: U = ℰ − Ir = ℰ. Không có dòng điện nhưng vẫn có hiệu điện thế.",
      probe: (pick) => {
        const E = pick(9, 12);
        return { ask: `Một nguồn điện ${E} V để trên bàn, không nối với gì. Hiệu điện thế giữa hai cực bằng bao nhiêu?`, options: ["0 V, vì không có dòng điện", `${E} V`, `${n(E / 2)} V`], scene: { type: "circuit", E, r: 1, open: true } };
      },
    },
    maxI: {
      name: "nghĩ rằng dòng điện lớn nhất thì công suất mạch ngoài lớn nhất",
      fix: "P = I²R. Khi R = 0 thì dòng điện lớn nhất nhưng P = 0. P lớn nhất khi R = r.",
      probe: (pick) => {
        const E = pick(6, 12);
        return { ask: "Nối tắt hai cực của nguồn (R = 0). Mạch ngoài tiêu thụ công suất thế nào?", options: ["Lớn nhất, vì dòng điện lớn nhất", "Bằng 0, vì P = I²R mà R = 0", "Bằng một nửa công suất nguồn"], scene: { type: "circuit", E, r: 2, R: 8, power: true } };
      },
    },
    isq: {
      name: "quên bình phương cường độ dòng điện",
      fix: "Q = I²Rt: dòng điện gấp 3 thì nhiệt lượng gấp 9.",
      probe: (pick) => {
        const k = pick(3, 4, 5);
        return { ask: `Dòng điện qua một dây dẫn tăng gấp ${k}. Nhiệt lượng tỏa ra trong cùng thời gian tăng mấy lần?`, options: [`${k} lần`, `${k * k} lần`, `${2 * k} lần`], scene: { type: "squares", by: "Dòng điện", to: "nhiệt lượng", max: 5, k } };
      },
    },
    usq: {
      name: "quên bình phương hiệu điện thế trong năng lượng của tụ",
      fix: "W = ½CU²: hiệu điện thế gấp 3 thì năng lượng gấp 9.",
      probe: (pick) => {
        const k = pick(3, 4, 5);
        return { ask: `Tăng hiệu điện thế giữa hai bản tụ lên gấp ${k}. Năng lượng của tụ tăng mấy lần?`, options: [`${k} lần`, `${k * k} lần`, `${2 * k} lần`], scene: { type: "squares", by: "Hiệu điện thế", to: "năng lượng", max: 5, k } };
      },
    },
    rarea: {
      name: "nghĩ rằng dây càng to thì điện trở càng lớn",
      fix: "Dây to giống con đường rộng: electron đi dễ hơn. Vì vậy tiết diện S nằm ở mẫu: R = ρl/S.",
      probe: () => ({ ask: "Hai dây cùng chất, cùng chiều dài. Dây nào có điện trở nhỏ hơn?", options: ["Dây mảnh", "Dây to", "Bằng nhau"], scene: { type: "wires" } }),
    },
    kilo: {
      name: "nhầm một nghìn lần khi đổi kilo",
      fix: "Kilo nghĩa là một nghìn: 1 kW = 1000 W, 1 kJ = 1000 J, 1 kV = 1000 V.",
      probe: (pick) => {
        const w = pick(500, 1500, 2500);
        return { ask: `${w} W bằng bao nhiêu kilôoát?`, options: [`${w} kW`, `${n(w / 1000)} kW`, `${n(w / 100)} kW`] };
      },
    },
    time: {
      name: "chưa đổi thời gian ra giây",
      fix: "1 J = 1 W × 1 s, nên thời gian phải tính bằng giây: 1 phút = 60 s, 1 giờ = 3600 s.",
      probe: (pick) => {
        const m = pick(2, 3, 4);
        return { ask: `Tính nhiệt lượng bằng jun cho một bếp chạy ${m} phút. Thay t bằng số nào?`, options: [`${m}`, `${60 * m}`, `${100 * m}`] };
      },
    },
    r2: {
      name: "quên bình phương khoảng cách",
      fix: "Lực và cường độ điện trường tỉ lệ nghịch với r², không phải với r. Xa gấp 3 thì yếu đi 9 lần.",
      probe: (pick) => {
        const k = pick(3, 4, 5);
        return { ask: `Hai điện tích ở xa nhau gấp ${k} lần trước. Lực giữa chúng giảm mấy lần?`, options: [`${k} lần`, `${k * k} lần`, `${2 * k} lần`], scene: { type: "coulomb", k } };
      },
    },
    oneq: {
      name: "chỉ tính phần tăng của một điện tích",
      fix: "Lực tỉ lệ với tích q₁q₂. Hai điện tích cùng gấp đôi thì lực được nhân 2 hai lần, tức gấp 4.",
      probe: (pick) => {
        const k = pick(3, 5);
        return { ask: `Giữ nguyên khoảng cách, tăng cả hai điện tích lên gấp ${k}. Lực giữa chúng tăng mấy lần?`, options: [`${k} lần`, `${k * k} lần`, `${2 * k} lần`], scene: { type: "squares", by: "Cả hai điện tích", to: "lực", max: 5, k } };
      },
    },
    qsign: {
      name: "bỏ qua dấu âm của điện tích",
      fix: "Lực lên điện tích dương cùng chiều với điện trường, lên điện tích âm thì ngược chiều. Dấu của q cũng phải thay vào A = qU.",
      probe: (pick) => {
        const [to, back] = pick(["phải", "trái"], ["trái", "phải"]);
        return { ask: `Điện trường hướng sang ${to}. Lực tác dụng lên một điện tích âm đặt trong đó hướng về đâu?`, options: [`Sang ${to}`, `Sang ${back}`, "Vuông góc với điện trường"], scene: { type: "field", dir: to === "phải" ? 1 : -1 } };
      },
    },
    esign: {
      name: "quên rằng điện trường của điện tích âm hướng vào nó",
      fix: "Vectơ E có chiều của lực tác dụng lên điện tích thử dương, nên hướng vào Q âm và hướng ra xa Q dương.",
      probe: () => ({ ask: "Đặt một điện tích thử dương gần một điện tích Q âm. Điện tích thử bị kéo về đâu?", options: ["Ra xa Q", "Lại gần Q", "Không bị kéo"], scene: { type: "test" } }),
    },
    testq: {
      name: "nghĩ rằng điện trường phụ thuộc vào điện tích thử",
      fix: "Điện trường do Q tạo ra và có sẵn ở M, dù có điện tích thử hay không. Dấu của điện tích thử chỉ quyết định chiều của lực.",
      probe: () => ({ ask: "Lấy điện tích thử ra khỏi điểm M. Điện trường mà Q gây ra tại M thế nào?", options: ["Mất đi", "Vẫn như cũ", "Đổi chiều"], scene: { type: "test", gone: true } }),
    },
    cap: {
      name: "ghép tụ điện theo quy tắc của điện trở",
      fix: "Ghép song song thì diện tích bản tụ cộng lại nên điện dung cộng lại. Ghép nối tiếp mới phải cộng nghịch đảo. Ngược với điện trở.",
      probe: (pick) => {
        const C = pick(2, 4, 6);
        return pick(true, false)
          ? { ask: `Ghép song song hai tụ ${C} μF giống nhau. Điện dung của bộ tụ bằng bao nhiêu?`, options: [`${n(C / 2)} μF`, `${2 * C} μF`, `${C} μF`], scene: { type: "caps", mode: "parallel", C } }
          : { ask: `Ghép nối tiếp hai tụ ${C} μF giống nhau. Điện dung của bộ tụ bằng bao nhiêu?`, options: [`${2 * C} μF`, `${n(C / 2)} μF`, `${C} μF`], scene: { type: "caps", mode: "series", C } };
      },
    },
    recip: {
      name: "quên nghịch đảo ở bước cuối",
      fix: "Cộng xong mới có 1/C. Phải lấy nghịch đảo một lần nữa để ra C.",
      probe: (pick) => {
        const [inv, C] = pick([0.25, 4], [0.2, 5], [0.1, 10]);
        return { ask: `Tính được 1/C = ${n(inv)} (với C tính bằng μF). Điện dung C bằng bao nhiêu?`, options: [`${n(inv)} μF`, `${C} μF`, `${n(C / 2)} μF`] };
      },
    },

    /* ---------- Vật lí: cơ học, hạt nhân ---------- */
    massmul: {
      name: "nhân lực với khối lượng để ra gia tốc",
      fix: "Cùng một lực, vật càng nặng càng khó tăng tốc, nên a = F/m: khối lượng nằm ở mẫu.",
      probe: () => ({ ask: "Đẩy hai xe bằng hai lực như nhau. Xe nặng hơn có gia tốc thế nào?", options: ["Lớn hơn", "Nhỏ hơn", "Như xe nhẹ"], scene: { type: "carts" } }),
    },
    action3: {
      name: "nghĩ rằng lực và phản lực đặt vào cùng một vật",
      fix: "Lực và phản lực đặt vào hai vật khác nhau nên không triệt tiêu nhau. Hai lực cân bằng mới cùng đặt vào một vật.",
      probe: (pick) => {
        const [a, b] = pick(["quyển sách", "mặt bàn"], ["bàn chân", "mặt đất"]);
        return { ask: `Khi ${a} ép xuống ${b}, phản lực của lực ép đó đặt vào vật nào?`, options: [`Vào ${b}, cùng chỗ với lực ép`, `Vào ${a}`, "Không vào vật nào"], scene: { type: "pair", a, b } };
      },
    },
    nucleon: {
      name: "lấy số khối làm số neutron",
      fix: "Số khối A đếm cả proton lẫn neutron, nên số neutron là A − Z.",
      probe: (pick) => {
        const [s, A, Z] = pick(["Li", 7, 3], ["Be", 9, 4], ["B", 11, 5]);
        const sub = String(Z).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);
        return { ask: `Hạt nhân ${sup(A)}${sub}${s} có số khối ${A} và ${Z} proton. Số neutron bằng bao nhiêu?`, options: [`${A}`, `${A - Z}`, `${Z}`], also: { proton: 2 }, scene: { type: "nucleus", A, Z } };
      },
    },
    proton: {
      name: "lấy số proton làm số neutron",
      fix: "Số nhỏ ở dưới (Z) là số proton. Số neutron là số khối trừ đi số proton: A − Z.",
      probe: "nucleon",
    },

    /* ---------- Toán ---------- */
    cupcap: {
      name: "nhầm giao với hợp của hai tập hợp",
      fix: "$A \\cap B$ là phần chung: phải nằm trong cả hai tập. $A \\cup B$ mới là gộp lại.",
      probe: (pick) => {
        const [a, b, c] = pick([1, 2, 3], [4, 5, 6], [2, 5, 7]);
        return { ask: `Cho $A = \\{${a}; ${b}\\}$ và $B = \\{${b}; ${c}\\}$. Những số nào nằm trong cả $A$ và $B$?`, options: [`$${a}; ${b}; ${c}$`, `$${b}$`, `$${a}$`], scene: { type: "venn", a, b, c } };
      },
    },
    quant: {
      name: "giữ nguyên “với mọi” khi phủ định",
      fix: "Muốn bác bỏ “mọi … đều”, chỉ cần một trường hợp sai. Vì vậy phủ định của $\\forall$ là $\\exists$.",
      probe: (pick) => {
        const [yes, no] = pick(["biết bơi", "không biết bơi"], ["đã nộp bài", "chưa nộp bài"]);
        return { ask: `Câu “Mọi bạn trong lớp đều ${yes}” là sai. Điều nào chắc chắn đúng?`, options: [`Mọi bạn đều ${no}`, `Có ít nhất một bạn ${no}`, `Có ít nhất một bạn ${yes}`] };
      },
    },
    strict: {
      name: "quên bỏ dấu bằng khi phủ định bất đẳng thức",
      fix: "$x \\ge a$ sai nghĩa là $x < a$. Trường hợp $x = a$ đã thuộc về $x \\ge a$ rồi.",
      probe: (pick) => {
        const a = pick(3, 5, 8);
        return { ask: `Phủ định của $x \\ge ${a}$ là gì?`, options: [`$x \\le ${a}$`, `$x < ${a}$`, `$x > ${a}$`], scene: { type: "ray", a } };
      },
    },
    subset: {
      name: "nhân 2 thay vì lũy thừa của 2 khi đếm tập con",
      fix: "Mỗi phần tử có hai lựa chọn: có mặt hoặc không. Với $n$ phần tử có $2 \\times 2 \\times \\dots \\times 2 = 2^n$ tập con.",
      probe: (pick) => {
        const k = pick(3, 4);
        return { ask: `Tập $\\{${["a", "b", "c", "d"].slice(0, k).join("; ")}\\}$ có bao nhiêu tập con?`, options: [`$${2 * k}$`, `$${2 ** k}$`, `$${2 ** k - 1}$`], also: { empty: 2 }, scene: { type: "subsets", k } };
      },
    },
    empty: {
      name: "đếm thiếu tập rỗng",
      fix: "Tập rỗng $\\varnothing$ cũng là tập con của mọi tập hợp, nên cũng phải đếm.",
      probe: "subset",
    },
    vsign: {
      name: "quên dấu trừ trong hoành độ đỉnh −b/2a",
      fix: "Hoành độ đỉnh là $-\\dfrac{b}{2a}$. Khi $b$ âm, hai dấu trừ triệt tiêu nên đỉnh nằm bên phải trục tung.",
      probe: (pick) => {
        const p = pick(1, 2, -1, -2);
        return { ask: `Parabol $y = x^2 ${p > 0 ? "-" : "+"} ${2 * Math.abs(p)}x$ có đỉnh ở hoành độ nào?`, options: [`$x = ${-p}$`, `$x = ${p}$`, "$x = 0$"], scene: { type: "graph", f: (x) => x * x - 2 * p * x, x: [-4, 4], y: [-5, 8], start: [-p, p, 0] } };
      },
    },
    vhalf: {
      name: "quên chia 2 khi tính hoành độ đỉnh",
      fix: "Parabol đối xứng qua đỉnh, nên đỉnh ở chính giữa hai nghiệm: $-\\dfrac{b}{2a}$, không phải $-\\dfrac{b}{a}$.",
      probe: (pick) => {
        const R = pick(4, 6);
        return { ask: `Parabol $y = x^2 - ${R}x$ cắt trục hoành tại $x = 0$ và $x = ${R}$. Đỉnh nằm ở hoành độ nào?`, options: [`$x = ${R}$`, `$x = ${R / 2}$`, "$x = 0$"], scene: { type: "graph", f: (x) => x * x - R * x, x: [-1, R + 1], y: [(-R * R) / 4 - 1, R + 1], start: [R, R / 2, 0] } };
      },
    },
    root: {
      name: "nhầm giao điểm với trục hoành là đỉnh",
      fix: "Giao với trục hoành là nghiệm của phương trình. Đỉnh là điểm thấp nhất (khi $a > 0$), ở giữa hai nghiệm.",
      probe: (pick) => {
        const p = pick(1, 2);
        return { ask: "Một parabol có bề lõm quay lên. Đỉnh của nó là điểm nào?", options: ["Điểm cắt trục hoành", "Điểm thấp nhất", "Điểm cắt trục tung"], scene: { type: "graph", f: (x) => (x - p) * (x - p - 2), x: [p - 2, p + 4], y: [-2, 8], start: [p, p + 1, 0] } };
      },
    },
    mono: {
      name: "nhầm chiều đồng biến với nghịch biến",
      fix: "Đi từ trái sang phải: đồ thị đi lên là đồng biến, đi xuống là nghịch biến.",
      probe: (pick) => {
        const down = pick(true, false);
        const o = down ? ["Đồng biến", "Nghịch biến"] : ["Nghịch biến", "Đồng biến"];
        return { ask: `Nhìn đồ thị từ trái sang phải. Trên đoạn đồ thị đi ${down ? "xuống" : "lên"}, hàm số thế nào?`, options: [...o, "Không đổi"], scene: { type: "graph", f: (x) => (x * x * x) / 3 - x * x + 1, x: [-1.5, 3.5], y: [-2, 4], start: down ? 1 : 2.8, open: true } };
      },
    },
    xy: {
      name: "lấy hoành độ thay cho giá trị của hàm số",
      fix: "Giá trị của hàm số là tung độ $y$. Tìm được $x$ rồi còn phải thay vào hàm số.",
      probe: (pick) => {
        const [a, b] = pick([1, 7], [2, 5], [3, 6]);
        return { ask: `Hàm số đạt cực đại tại điểm $(${a}; ${b})$. Giá trị cực đại bằng bao nhiêu?`, options: [`$${a}$`, `$${b}$`, `$${a + b}$`], scene: { type: "graph", f: (x) => b - (x - a) * (x - a), x: [a - 3, a + 3], y: [-2, 8], start: a, open: true } };
      },
    },
    minmax: {
      name: "nhầm cực tiểu với cực đại",
      fix: "Đồ thị đi lên rồi đi xuống thì có cực đại, tức $y'$ đổi từ dương sang âm. Cực tiểu thì ngược lại.",
      probe: (pick) => {
        const max = pick(true, false);
        const o = max ? ["Từ âm sang dương", "Từ dương sang âm"] : ["Từ dương sang âm", "Từ âm sang dương"];
        return { ask: `Đi từ trái sang phải qua một điểm cực ${max ? "đại" : "tiểu"}, $y'$ đổi dấu thế nào?`, options: [...o, "Không đổi dấu"], scene: { type: "graph", f: (x) => (x * x * x - 3 * x) * 0.8 + 2, x: [-2.2, 2.2], y: [-1, 5], start: max ? -1 : 1, tangent: true, open: true } };
      },
    },
    zero: {
      name: "lấy giá trị tại x = 0 làm cực trị",
      fix: "Phải tìm chỗ $y' = 0$ trước. $x = 0$ chỉ là chỗ đồ thị cắt trục tung.",
      probe: (pick) => {
        const c = pick(1, 2, 3);
        return { ask: `Hàm số $y = x^3 - 3x + ${c}$ có $y' = 3x^2 - 3$. Tại $x = 0$ hàm số có cực trị không?`, options: ["Có", "Không, vì $y'(0) \\ne 0$"], scene: { type: "graph", f: (x) => x * x * x - 3 * x + c, x: [-2.2, 2.2], y: [c - 3, c + 3], start: 0, tangent: true } };
      },
    },
    endpoint: {
      name: "chỉ so giá trị ở hai đầu mút",
      fix: "Giá trị lớn nhất có thể nằm bên trong đoạn. Phải so cả hai đầu mút với các điểm có $f'(x) = 0$.",
      probe: () => ({ ask: "Trên một đoạn $[a; b]$, một hàm đa thức đạt giá trị lớn nhất ở đâu?", options: ["Luôn ở một trong hai đầu mút", "Ở đầu mút, hoặc ở nơi $f'(x) = 0$", "Luôn ở chính giữa đoạn"], scene: { type: "graph", f: (x) => 4 - (x - 1.4) * (x - 1.4), x: [0, 3], y: [-0.5, 5], start: 3, tangent: true } }),
    },
    index: {
      name: "đếm lệch một số hạng",
      fix: "Từ $u_1$ đến $u_n$ có $n - 1$ bước. Đếm số bước nhảy, đừng đếm số chấm.",
      probe: (pick) => {
        const k = pick(4, 5, 6);
        return { ask: `Từ $u_1$ đến $u_${k}$ phải bước mấy lần?`, options: [`${k} bước`, `${k - 1} bước`, `${k - 2} bước`], scene: { type: "steps", start: 2, d: 2, n: k } };
      },
    },
    first: {
      name: "quên cộng số hạng đầu",
      fix: "$(n - 1)d$ mới chỉ là phần tăng thêm. Phải cộng vào $u_1$, chỗ mà dãy bắt đầu.",
      probe: (pick) => {
        const [u, d] = pick([5, 2], [7, 3], [4, 5]);
        return { ask: `Cấp số cộng có $u_1 = ${u}$ và $d = ${d}$. Số hạng $u_3$ bằng bao nhiêu?`, options: [`$${2 * d}$`, `$${u + 2 * d}$`, `$${u + 3 * d}$`], also: { index: 2 }, scene: { type: "steps", start: u, d, n: 3 } };
      },
    },
    term: {
      name: "lấy số hạng cuối thay cho tổng",
      fix: "$u_n$ là một số hạng, còn $S_n$ là tổng của tất cả các số hạng từ $u_1$ đến $u_n$.",
      probe: (pick) => {
        const t = pick([1, 2, 4], [2, 5, 8], [3, 4, 6]);
        return { ask: `Dãy $${t.join("; ")}$ có tổng ba số hạng đầu bằng bao nhiêu?`, options: [`$${t[2]}$`, `$${t[0] + t[1] + t[2]}$`, `$${t[1] + t[2]}$`], scene: { type: "bars", values: t } };
      },
    },
    gpdiv: {
      name: "quên chia cho q − 1 trong công thức tổng",
      fix: "$S_n = \\dfrac{u_1(q^n - 1)}{q - 1}$. Cộng thử vài số hạng đầu là phát hiện được ngay.",
      probe: (pick) => {
        const q = pick(3, 4, 5);
        return { ask: `Cấp số nhân $1; ${q}; ${q * q}$ có tổng bằng bao nhiêu?`, options: [`$${q ** 3 - 1}$`, `$${1 + q + q * q}$`, `$${q * q}$`], also: { term: 2 }, scene: { type: "bars", values: [1, q, q * q] } };
      },
    },
    divroot: {
      name: "chia cho số mũ thay vì lấy căn",
      fix: "$q^3 = 27$ nghĩa là $q \\times q \\times q = 27$, nên $q$ là căn bậc ba của 27, không phải 27 chia 3.",
      probe: (pick) => {
        const q = pick(2, 4, 5);
        return { ask: `Biết $q > 0$ và $q^3 = ${q ** 3}$. Giá trị của $q$ bằng bao nhiêu?`, options: [`$${n(q ** 3 / 3).replace(",", "{,}")}$`, `$${q}$`, `$${3 * q ** 3}$`] };
      },
    },
    power: {
      name: "quên nhân số mũ xuống khi lấy đạo hàm",
      fix: "$(x^n)' = n x^{n-1}$: số mũ vừa được nhân ra ngoài, vừa giảm đi 1. Quy tắc này áp dụng cho từng số hạng.",
      probe: (pick) => {
        const k = pick(4, 5, 6);
        return { ask: `Đạo hàm của $x^${k}$ là gì?`, options: [`$x^${k - 1}$`, `$${k}x^${k - 1}$`, `$${k}x^${k}$`] };
      },
    },
    keepc: {
      name: "giữ lại hằng số khi lấy đạo hàm",
      fix: "Đạo hàm đo tốc độ thay đổi. Hằng số không đổi nên đạo hàm bằng 0.",
      probe: (pick) => {
        const c = pick(3, 5, 7);
        return { ask: `Đường thẳng $y = ${c}$ có hệ số góc bằng bao nhiêu?`, options: [`$${c}$`, "$0$", "$1$"], scene: { type: "graph", f: () => c, x: [-3, 3], y: [-1, 8], start: 0, tangent: true, open: true } };
      },
    },
    fval: {
      name: "dùng giá trị hàm số thay cho hệ số góc",
      fix: "Hệ số góc là $f'(x_0)$, còn $f(x_0)$ chỉ là độ cao của điểm.",
      probe: (pick) => {
        const x = pick(1, -1, -2);
        return { ask: `Hàm số $y = x^2$ có $y' = 2x$. Hệ số góc của tiếp tuyến tại $x = ${x}$ bằng bao nhiêu?`, options: [`$${x * x}$`, `$${2 * x}$`, "$0$"], scene: { type: "graph", f: (t) => t * t, x: [-3, 3], y: [-1, 8], start: x, tangent: true } };
      },
    },
    coef: {
      name: "chưa thay hoành độ vào đạo hàm",
      fix: "$y' = 2x$ là một hàm số. Phải thay $x_0$ vào mới ra hệ số góc tại điểm đó.",
      probe: (pick) => (pick(true, false)
        ? { ask: "Trên parabol $y = x^2$, hệ số góc của tiếp tuyến có giống nhau ở mọi điểm không?", options: ["Có, luôn bằng 2", "Không, bằng $2x$ nên đổi theo $x$"], scene: { type: "graph", f: (x) => x * x, x: [-3, 3], y: [-1, 8], start: 1, tangent: true, open: true } }
        : { ask: "Trên parabol $y = x^2$, hệ số góc của tiếp tuyến tại $x = 1$ và tại $x = 2$ lần lượt bằng bao nhiêu?", options: ["Đều bằng 2", "2 và 4", "1 và 4"], also: { fval: 2 }, scene: { type: "graph", f: (x) => x * x, x: [-3, 3], y: [-1, 8], start: 2, tangent: true } }),
    },
    antidiv: {
      name: "quên chia cho số mũ mới khi lấy nguyên hàm",
      fix: "$\\displaystyle\\int x^n dx = \\dfrac{x^{n+1}}{n+1} + C$. Lấy đạo hàm của kết quả để tự kiểm tra.",
      probe: (pick) => {
        const k = pick(2, 3, 4);
        const pw = (e) => (e === 1 ? "x" : `x^${e}`);
        return { ask: `Hàm số nào có đạo hàm bằng $${k}${pw(k - 1)}$?`, options: [`$${k}${pw(k)}$`, `$${pw(k)}$`, `$${pw(k - 1)}$`] };
      },
    },
    dropterm: {
      name: "bỏ sót một số hạng khi lấy nguyên hàm",
      fix: "Lấy nguyên hàm từng số hạng. Hằng số $k$ có nguyên hàm là $kx$, không biến mất.",
      probe: (pick) => {
        const [a, b] = pick([4, 3], [6, 5], [4, 7]);
        return { ask: `Một nguyên hàm của $f(x) = ${a}x + ${b}$ là hàm số nào?`, options: [`$${a / 2}x^2$`, `$${a / 2}x^2 + ${b}x$`, `$${a / 2}x^2 + ${b}$`], scene: { type: "area", f: () => b, x: [0, 2], y: [0, 8], b: 2, term: b } };
      },
    },
    antider: {
      name: "lấy đạo hàm trong khi đề hỏi nguyên hàm",
      fix: "Nguyên hàm là phép ngược của đạo hàm: tìm $F$ sao cho $F' = f$.",
      probe: (pick) => {
        const [f, d, F] = pick(["2x", "2", "x^2"], ["3x^2", "6x", "x^3"], ["4x^3", "12x^2", "x^4"]);
        return { ask: `Hàm số nào là một nguyên hàm của $f(x) = ${f}$?`, options: [`$${d}$`, `$${F}$`, `$${f}$`] };
      },
    },
    intval: {
      name: "thay cận vào hàm số khi chưa lấy nguyên hàm",
      fix: "Tích phân là $F(b) - F(a)$ với $F$ là nguyên hàm. $f(b)$ chỉ là chiều cao của đồ thị tại $b$.",
      probe: (pick) => {
        const b = pick(3, 4);
        return { ask: `Diện tích dưới đường $y = 2x$ từ $x = 0$ đến $x = ${b}$ bằng bao nhiêu?`, options: [`$${2 * b}$`, `$${b * b}$`, `$${b}$`], scene: { type: "area", f: (x) => 2 * x, x: [0, b], y: [0, 2 * b + 1], b } };
      },
    },
    forgetc: {
      name: "quên hằng số C của nguyên hàm",
      fix: "Nguyên hàm có vô số hàm, chỉ khác nhau hằng số $C$. Dữ kiện $F(0)$ dùng để tìm $C$.",
      probe: (pick) => {
        const c = pick(3, 4, 5);
        return { ask: `Biết $F'(x) = 2x$ và $F(0) = ${c}$. $F(x)$ là hàm số nào?`, options: ["$x^2$", `$x^2 + ${c}$`, `$${c}x^2$`], scene: { type: "graph", f: (x) => x * x + c, x: [-2.5, 2.5], y: [-1, 12], start: 0 } };
      },
    },
    noscale: {
      name: "quên nhân hệ số trước vectơ",
      fix: "Nhân một số với vectơ là nhân số đó vào cả ba tọa độ, rồi mới cộng.",
      probe: (pick) => {
        const [k, v] = pick([3, [2, 0, -1]], [2, [1, -2, 3]], [4, [1, 0, 2]]);
        const show = (t) => `$(${t.join("; ")})$`;
        return { ask: `Cho $\\vec{b} = (${v.join("; ")})$. Vectơ $${k}\\vec{b}$ có tọa độ nào?`, options: [show(v), show(v.map((x) => k * x)), show([k * v[0], v[1], v[2]])] };
      },
    },
    midsum: {
      name: "quên chia 2 khi tính trung điểm",
      fix: "Trung điểm là trung bình cộng của hai đầu. Kết quả luôn phải nằm giữa hai điểm.",
      probe: (pick) => {
        const [a, b] = pick([2, 8], [4, 10], [1, 7], [5, 11]);
        return { ask: `Trên trục số, điểm chính giữa ${a} và ${b} là số nào?`, options: [`${a + b}`, `${(a + b) / 2}`, `${(b - a) / 2}`], also: { middiff: 2 }, scene: { type: "mid", a, b } };
      },
    },
    middiff: {
      name: "lấy hiệu thay vì tổng khi tính trung điểm",
      fix: "$\\dfrac{b - a}{2}$ là nửa khoảng cách. Trung điểm là $\\dfrac{a + b}{2}$.",
      probe: "midsum",
    },
    sqroot: {
      name: "quên lấy căn bậc hai",
      fix: "Vế phải của phương trình đường tròn hay mặt cầu là $R^2$. Phải lấy căn mới ra $R$.",
      probe: (pick) => {
        const R = pick(4, 5, 6);
        return { ask: `Đường tròn $x^2 + y^2 = ${R * R}$ có bán kính bằng bao nhiêu?`, options: [`$${R * R}$`, `$${R}$`, `$${2 * R}$`] };
      },
    },
    facediag: {
      name: "lấy đường chéo của một mặt thay cho đường chéo của khối",
      fix: "Đường chéo khối đi xuyên qua lòng hộp: $AC'^2 = a^2 + a^2 + a^2 = 3a^2$. Đường chéo một mặt chỉ có hai cạnh góp vào.",
      probe: (pick) => {
        const a = pick(1, 2, 5);
        const s = a === 1 ? "" : a;
        return { ask: `Hộp hình lập phương cạnh ${a}. Que dài nhất đặt vừa trong hộp dài bao nhiêu?`, options: [`$${s}\\sqrt{2}$`, `$${s}\\sqrt{3}$`, `$${3 * a}$`], scene: { type: "cube", a } };
      },
    },
    joint: {
      name: "lấy P(A ∩ B) mà quên chia cho xác suất của điều kiện",
      fix: "Biết điều kiện đã xảy ra thì chỉ còn xét những trường hợp thỏa điều kiện, nên phải chia cho xác suất của điều kiện.",
      probe: (pick) => {
        const [la, lb, a, both, b] = pick(["học đàn", "học vẽ", 10, 5, 8], ["đá bóng", "chơi cờ", 8, 6, 9], ["học đàn", "học vẽ", 10, 4, 8]);
        return { ask: `Lớp có 20 bạn: ${a} bạn ${la}, trong đó ${both} bạn cũng ${lb}. Đã biết một bạn ${la}, xác suất bạn đó ${lb} là bao nhiêu?`, options: [`${both}/20`, `${both}/${a}`, `${a}/20`], scene: { type: "dots", given: "a", total: 20, a, both, b, la, lb } };
      },
    },
    reverse: {
      name: "đảo ngược điều kiện: tính P(B | A) thay cho P(A | B)",
      fix: "Biến cố đứng sau dấu gạch là điều đã biết, và là mẫu số.",
      probe: (pick) => {
        const [x, y] = pick(["A", "B"], ["B", "A"]);
        return { ask: `Trong $P(${x} \\mid ${y})$, điều đã biết chắc là gì?`, options: [`$${x}$ đã xảy ra`, `$${y}$ đã xảy ra`, "Cả hai đã xảy ra"], scene: { type: "dots", given: y === "A" ? "a" : "b", total: 20, a: 10, both: 4, b: 8, la: "A", lb: "B" } };
      },
    },
    ratio: {
      name: "chia hai xác suất cho nhau, bỏ qua phần chung",
      fix: "Trong những lần điều kiện xảy ra, ta đếm các lần biến cố kia cũng xảy ra. Đó là phần chung $A \\cap B$.",
      probe: (pick) => {
        const [x, y] = pick(["A", "B"], ["B", "A"]);
        return { ask: `Muốn tính $P(${x} \\mid ${y})$ thì tử số là gì?`, options: [`$P(${x})$`, "$P(A \\cap B)$", `$P(${y})$`], scene: { type: "dots", given: y === "A" ? "a" : "b", total: 20, a: 10, both: 4, b: 8, la: "A", lb: "B" } };
      },
    },
    replaced: {
      name: "tính như thể bi đã được bỏ lại vào hộp",
      fix: "Không hoàn lại thì sau lần đầu, tổng số bi giảm đi 1.",
      probe: (pick) => {
        const [r, g] = pick([5, 3], [4, 3], [4, 2]);
        return { ask: `Hộp có ${r + g} bi. Lấy ra 1 bi và không trả lại. Lần sau còn mấy bi để lấy?`, options: [`${r + g} bi`, `${r + g - 1} bi`, `${r + g - 2} bi`], scene: { type: "bag", red: r, green: g } };
      },
    },
    wrongcolor: {
      name: "bớt nhầm màu bi đã lấy ra",
      fix: "Lấy ra bi đỏ thì số bi xanh giữ nguyên. Chỉ số bi đỏ và tổng số bi giảm.",
      probe: (pick) => {
        const [r, g] = pick([5, 3], [4, 3], [3, 5]);
        return { ask: `Hộp có ${r} bi đỏ và ${g} bi xanh. Lấy ra 1 bi đỏ. Trong hộp còn mấy bi xanh?`, options: [`${g - 1} bi xanh`, `${g} bi xanh`, `${g + 1} bi xanh`], scene: { type: "bag", red: r, green: g } };
      },
    },
  };

  /** Một câu kiểm tra cho lỗi err: { id, ask, options, ok, traps, scene }. pick lấy từ LabDxCore.picker(). */
  function probeOf(err, pick) {
    const id = typeof ERRORS[err].probe === "string" ? ERRORS[err].probe : err;
    const { ask, options, also, scene } = ERRORS[id].probe(pick);
    return { id, ask, options, ok: 1, traps: { [id]: 0, ...also }, scene: scene || null };
  }

  window.LabDxErrors = { ERRORS, probeOf };
})();

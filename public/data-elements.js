/* data-elements.js — P7·M2.3: 118 nguyên tố (nạp lười cùng tools.js khi mở Bảng tuần hoàn).
 * Mỗi phần tử: [ký hiệu, tên tiếng Việt, nguyên tử khối làm tròn theo SGK, phóng xạ?]. Số hiệu = chỉ số + 1.
 * Chu kì, nhóm, loại được SUY RA bằng quy tắc ở cuối tệp (xem LabElements.build).
 * Với nguyên tố phóng xạ không có đồng vị bền, số liệu là SỐ KHỐI của đồng vị bền nhất/phổ biến (theo IUPAC/NIST).
 * LƯU Ý: giáo viên Hóa nên rà lại tên gọi và nguyên tử khối trước khi dùng chính thức. */
(() => {
  "use strict";
  const RAW = [
    ["H", "Hiđro", 1], ["He", "Heli", 4], ["Li", "Liti", 7], ["Be", "Beri", 9], ["B", "Bo", 11], ["C", "Cacbon", 12], ["N", "Nitơ", 14], ["O", "Oxi", 16], ["F", "Flo", 19], ["Ne", "Neon", 20],
    ["Na", "Natri", 23], ["Mg", "Magie", 24], ["Al", "Nhôm", 27], ["Si", "Silic", 28], ["P", "Photpho", 31], ["S", "Lưu huỳnh", 32], ["Cl", "Clo", 35.5], ["Ar", "Agon", 40],
    ["K", "Kali", 39], ["Ca", "Canxi", 40], ["Sc", "Scandi", 45], ["Ti", "Titan", 48], ["V", "Vanađi", 51], ["Cr", "Crom", 52], ["Mn", "Mangan", 55], ["Fe", "Sắt", 56], ["Co", "Coban", 59], ["Ni", "Niken", 59],
    ["Cu", "Đồng", 64], ["Zn", "Kẽm", 65], ["Ga", "Gali", 70], ["Ge", "Gecmani", 73], ["As", "Asen", 75], ["Se", "Selen", 79], ["Br", "Brom", 80], ["Kr", "Kripton", 84],
    ["Rb", "Rubiđi", 85.5], ["Sr", "Stronti", 88], ["Y", "Itri", 89], ["Zr", "Ziriconi", 91], ["Nb", "Niobi", 93], ["Mo", "Molipđen", 96], ["Tc", "Tecneti", 98, 1], ["Ru", "Rutheni", 101], ["Rh", "Rođi", 103], ["Pd", "Paladi", 106],
    ["Ag", "Bạc", 108], ["Cd", "Cađimi", 112], ["In", "Inđi", 115], ["Sn", "Thiếc", 119], ["Sb", "Antimon", 122], ["Te", "Telu", 128], ["I", "Iot", 127], ["Xe", "Xenon", 131],
    ["Cs", "Xesi", 133], ["Ba", "Bari", 137], ["La", "Lantan", 139], ["Ce", "Xeri", 140], ["Pr", "Praseođim", 141], ["Nd", "Neođim", 144], ["Pm", "Prometi", 145, 1], ["Sm", "Samari", 150], ["Eu", "Europi", 152], ["Gd", "Gađolini", 157],
    ["Tb", "Terbi", 159], ["Dy", "Dysprosi", 163], ["Ho", "Honmi", 165], ["Er", "Erbi", 167], ["Tm", "Tuli", 169], ["Yb", "Ytecbi", 173], ["Lu", "Lutexi", 175],
    ["Hf", "Hafni", 178.5], ["Ta", "Tantan", 181], ["W", "Vonfram", 184], ["Re", "Reni", 186], ["Os", "Osmi", 190], ["Ir", "Inđi (Iriđi)", 192], ["Pt", "Platin", 195], ["Au", "Vàng", 197], ["Hg", "Thủy ngân", 201],
    ["Tl", "Tali", 204], ["Pb", "Chì", 207], ["Bi", "Bitmut", 209], ["Po", "Poloni", 209, 1], ["At", "Astatin", 210, 1], ["Rn", "Radon", 222, 1],
    ["Fr", "Franxi", 223, 1], ["Ra", "Rađi", 226, 1], ["Ac", "Actini", 227, 1], ["Th", "Thori", 232], ["Pa", "Protactini", 231], ["U", "Urani", 238], ["Np", "Neptuni", 237, 1], ["Pu", "Plutoni", 244, 1], ["Am", "Americi", 243, 1], ["Cm", "Curi", 247, 1],
    ["Bk", "Berkeli", 247, 1], ["Cf", "Califoni", 251, 1], ["Es", "Einsteini", 252, 1], ["Fm", "Fermi", 257, 1], ["Md", "Menđelevi", 258, 1], ["No", "Nobeli", 259, 1], ["Lr", "Lorenxi", 266, 1],
    ["Rf", "Rutherfordi", 267, 1], ["Db", "Dubni", 268, 1], ["Sg", "Seaborgi", 269, 1], ["Bh", "Bohri", 270, 1], ["Hs", "Hassi", 277, 1], ["Mt", "Meitneri", 278, 1], ["Ds", "Darmstadti", 281, 1], ["Rg", "Roentgeni", 282, 1], ["Cn", "Copernixi", 285, 1],
    ["Nh", "Nihoni", 286, 1], ["Fl", "Flerovi", 289, 1], ["Mc", "Moscovi", 290, 1], ["Lv", "Livermori", 293, 1], ["Ts", "Tennessin", 294, 1], ["Og", "Oganesson", 294, 1],
  ];
  // Hóa học không có "Inđi (Iriđi)": tên đúng của Z=77 là Iriđi — sửa ở đây để dễ rà soát.
  RAW[76][1] = "Iriđi";
  RAW[70][1] = "Lutexi";

  const CAT = {
    alkali: "Kim loại kiềm", alkaline: "Kim loại kiềm thổ", transition: "Kim loại chuyển tiếp", post: "Kim loại yếu", metalloid: "Á kim",
    nonmetal: "Phi kim", halogen: "Halogen", noble: "Khí hiếm", lanthanide: "Họ lantan", actinide: "Họ actini",
  };
  const METALLOIDS = new Set([5, 14, 32, 33, 51, 52]);
  const POST = new Set([13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116]);
  const period = (z) => (z <= 2 ? 1 : z <= 10 ? 2 : z <= 18 ? 3 : z <= 36 ? 4 : z <= 54 ? 5 : z <= 86 ? 6 : 7);
  function group(z) {
    if (z === 1) return 1;
    if (z === 2) return 18;
    if ((z >= 57 && z <= 71) || (z >= 89 && z <= 103)) return null; // họ lantan / actini
    const first = [3, 11, 19, 37, 55, 87].find((s) => z >= s && z < s + 2);
    if (first) return z - first + 1;
    const ranges = [[21, 3], [39, 3], [72, 4], [104, 4]]; // [Z đầu khối d, nhóm đầu]
    for (const [s, g] of ranges) if (z >= s && z < s + (g === 3 ? 10 : 9)) return z - s + g;
    const p = [[5, 13], [13, 13], [31, 13], [49, 13], [81, 13], [113, 13]];
    for (const [s, g] of p) if (z >= s && z < s + 6) return z - s + g;
    return null;
  }
  function category(z, g) {
    if (z >= 57 && z <= 71) return "lanthanide";
    if (z >= 89 && z <= 103) return "actinide";
    if (z === 1 || [6, 7, 8, 15, 16, 34].includes(z)) return "nonmetal";
    if (METALLOIDS.has(z)) return "metalloid";
    if (POST.has(z)) return "post";
    if (g === 1) return "alkali";
    if (g === 2) return "alkaline";
    if (g === 17) return "halogen";
    if (g === 18) return "noble";
    return "transition";
  }
  const elements = RAW.map(([sym, name, mass, rad], i) => {
    const z = i + 1;
    const g = group(z);
    return { z, sym, name, mass, radioactive: !!rad, period: period(z), group: g, cat: category(z, g) };
  });
  window.LabElements = { list: elements, CAT, build: () => elements };
})();

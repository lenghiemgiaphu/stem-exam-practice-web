/* LabQR — bộ mã hóa mã QR tối giản, tự viết, không gọi dịch vụ ngoài.
 * Chế độ byte (UTF-8), sửa lỗi mức M, phiên bản 1–10 (tối đa 213 byte — đủ cho liên kết vào phòng).
 * Nạp lười bởi live.js khi mở sảnh của host. API: LabQR.matrix(text) → boolean[][] | null; LabQR.svg(text) → chuỗi SVG | null. */
(() => {
  // Mỗi phiên bản: [tổng codeword, byte sửa lỗi / khối, nhóm 1 [số khối, data/khối], nhóm 2 (nếu có)]
  const VER = [null, [26, 10, [1, 16]], [44, 16, [1, 28]], [70, 26, [1, 44]], [100, 18, [2, 32]], [134, 24, [2, 43]],
    [172, 16, [4, 27]], [196, 18, [4, 31]], [242, 22, [2, 38], [2, 39]], [292, 22, [3, 36], [2, 37]], [346, 26, [4, 43], [1, 44]]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function rsEncode(data, n) {
    let g = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(g.length + 1).fill(0);
      g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
      g = next;
    }
    const rem = new Array(n).fill(0);
    for (const d of data) {
      const f = d ^ rem.shift();
      rem.push(0);
      if (f) for (let i = 0; i < n; i++) rem[i] ^= mul(g[i + 1], f);
    }
    return rem;
  }

  function codewords(bytes, v) {
    const [total, eccLen, ...groups] = VER[v];
    const blocks = [];
    groups.forEach(([count, len]) => { for (let i = 0; i < count; i++) blocks.push(len); });
    const dataLen = blocks.reduce((a, b) => a + b, 0);
    const bits = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    put(4, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach((b) => put(b, 8));
    for (let i = 0; i < 4 && bits.length < dataLen * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let pad = 0; data.length < dataLen; pad++) data.push(pad % 2 ? 0x11 : 0xec);

    let off = 0;
    const dBlocks = blocks.map((len) => { const b = data.slice(off, off + len); off += len; return b; });
    const eBlocks = dBlocks.map((b) => rsEncode(b, eccLen));
    const out = [];
    for (let i = 0; i < Math.max(...blocks); i++) dBlocks.forEach((b) => { if (i < b.length) out.push(b[i]); });
    for (let i = 0; i < eccLen; i++) eBlocks.forEach((b) => out.push(b[i]));
    return { out, total };
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (((r / 2) | 0) + ((c / 3) | 0)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  function build(v, cw, mask) {
    const n = 17 + 4 * v;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fn = Array.from({ length: n }, () => new Array(n).fill(false)); // ô chức năng (không chứa dữ liệu)
    const set = (r, c, val) => { if (r >= 0 && c >= 0 && r < n && c < n) { m[r][c] = val; fn[r][c] = true; } };

    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        set(r0 + r, c0 + c, r >= 0 && r <= 6 && c >= 0 && c <= 6 && (edge || core));
      }
    };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const pos = ALIGN[v];
    pos.forEach((r) => pos.forEach((c) => {
      if ((r === 6 && c === 6) || (r === 6 && c === pos[pos.length - 1]) || (c === 6 && r === pos[pos.length - 1])) return;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }));

    // Thông tin định dạng (mức M = 00) + phiên bản
    let f = (0 << 3) | mask;
    let d = f << 10;
    for (let i = 14; i >= 10; i--) if ((d >> i) & 1) d ^= 0x537 << (i - 10);
    const fmt = ((f << 10) | d) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const b = ((fmt >> i) & 1) === 1;
      set(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, b);
      set(8, i < 8 ? n - i - 1 : i < 9 ? 15 - i : 14 - i, b);
    }
    set(n - 8, 8, true);
    if (v >= 7) {
      let vd = v << 12;
      for (let i = 17; i >= 12; i--) if ((vd >> i) & 1) vd ^= 0x1f25 << (i - 12);
      const vb = (v << 12) | vd;
      for (let i = 0; i < 18; i++) {
        const b = ((vb >> i) & 1) === 1;
        set((i / 3) | 0, (i % 3) + n - 11, b);
        set((i % 3) + n - 11, (i / 3) | 0, b);
      }
    }

    // Đặt dữ liệu theo đường zig-zag từ góc phải dưới
    let bit = 0;
    for (let col = n - 1, up = true; col > 0; col -= 2, up = !up) {
      if (col === 6) col--;
      for (let i = 0; i < n; i++) {
        const r = up ? n - 1 - i : i;
        for (let c = col; c >= col - 1; c--) {
          if (fn[r][c]) continue;
          const val = bit < cw.length * 8 ? ((cw[bit >> 3] >> (7 - (bit & 7))) & 1) === 1 : false;
          bit++;
          m[r][c] = MASKS[mask](r, c) ? !val : val;
        }
      }
    }
    return m;
  }

  function penalty(m) {
    const n = m.length;
    let p = 0;
    const line = (get) => {
      for (let a = 0; a < n; a++) {
        let run = 1;
        for (let b = 1; b < n; b++) {
          if (get(a, b) === get(a, b - 1)) run++;
          else { if (run >= 5) p += run - 2; run = 1; }
        }
        if (run >= 5) p += run - 2;
        const s = Array.from({ length: n }, (_, b) => (get(a, b) ? 1 : 0)).join("");
        for (const pat of ["10111010000", "00001011101"]) {
          let i = s.indexOf(pat);
          while (i !== -1) { p += 40; i = s.indexOf(pat, i + 1); }
        }
      }
    };
    line((r, c) => m[r][c]);
    line((r, c) => m[c][r]);
    let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (m[r][c]) dark++;
      if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3;
    }
    return p + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
  }

  function matrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let v = 1;
    const room = (ver) => VER[ver].slice(2).reduce((a, [k, l]) => a + k * l, 0) * 8 - 4 - (ver < 10 ? 8 : 16);
    while (v <= 10 && bytes.length * 8 > room(v)) v++;
    if (v > 10) return null;
    const { out } = codewords(bytes, v);
    let best = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = build(v, out, mask);
      const s = penalty(m);
      if (s < bestScore) { best = m; bestScore = s; }
    }
    return best;
  }

  function svg(text, { quiet = 4 } = {}) {
    const m = matrix(text);
    if (!m) return null;
    const n = m.length + quiet * 2;
    let path = "";
    m.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (!row[c]) continue;
        let end = c;
        while (end + 1 < row.length && row[end + 1]) end++;
        path += `M${c + quiet} ${r + quiet}h${end - c + 1}v1h-${end - c + 1}z`;
        c = end;
      }
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Mã QR vào phòng"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  }

  window.LabQR = { matrix, svg };
})();

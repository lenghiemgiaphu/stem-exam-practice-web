/* LabFx — hiệu ứng dùng chung cho các trang (P4 Arena; P5 sẽ bổ sung phần quan sát DOM).
 * Nạp SAU about.js (đặt cuối index.html, defer). Mọi nơi gọi đều dùng window.LabFx?.… nên thiếu file này
 * thì giao diện vẫn chạy, chỉ mất hiệu ứng. Không phát âm thanh nào trước thao tác của người dùng.
 * D1: công tắc Âm thanh / Pháo hoa lấy từ window.LabPrefs (labluyen_prefs.sound / .confetti, mặc định BẬT = hành vi cũ);
 *     "giảm chuyển động" = tùy chọn người dùng HOẶC prefers-reduced-motion của hệ thống (LabPrefs.reducedMotion()). */
(() => {
  const reduceMq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const reduced = () => (window.LabPrefs && window.LabPrefs.reducedMotion ? window.LabPrefs.reducedMotion() : reduceMq.matches);
  // Công tắc người dùng (mặc định bật). Thiếu LabPrefs → coi như bật.
  const enabled = (k) => !(window.LabPrefs && window.LabPrefs.opt && window.LabPrefs.opt(k) === false);
  // Màu đầu theo màu nhấn đang chọn, còn lại là các màu phẳng của bảng màu.
  const confettiColors = () => {
    const a = window.LabPrefs && window.LabPrefs.accentColors ? window.LabPrefs.accentColors() : null;
    return [a ? a.brand : "#3e5eab", "#FFD970", "#2F7D5B", "#C9562F", "#4C8DB8", "#C24A63"];
  };

  /* ---------- Confetti canvas: tự viết, tự dừng sau `duration` ms, tắt khi reduced-motion hoặc người dùng tắt pháo hoa ---------- */
  function confetti({ count = 140, duration = 4000, colors = confettiColors() } = {}) {
    if (reduced() || !enabled("confetti") || !document.body) return () => {};
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90";
    const ctx = c.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fit = () => {
      c.width = innerWidth * dpr;
      c.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    addEventListener("resize", fit);
    document.body.appendChild(c);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const bits = Array.from({ length: count }, () => ({
      x: rnd(0, innerWidth), y: rnd(-innerHeight * 0.5, -10), vx: rnd(-1.6, 1.6), vy: rnd(1.5, 4.5),
      w: rnd(6, 12), h: rnd(4, 8), a: rnd(0, 6.28), va: rnd(-0.25, 0.25), round: Math.random() < 0.3,
      col: colors[(Math.random() * colors.length) | 0],
    }));
    let raf = 0, done = false;
    const t0 = performance.now();
    const stop = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      removeEventListener("resize", fit);
      c.remove();
    };
    const frame = (t) => {
      const el = t - t0;
      if (done || el > duration) return stop();
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.globalAlpha = el > duration - 700 ? Math.max(0, (duration - el) / 700) : 1;
      for (const p of bits) {
        p.vy += 0.07; p.vx *= 0.995; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.fillStyle = p.col;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h / 1.4, 0, 6.28); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return stop;
  }

  /* ---------- Đếm số: ghi vào text node (không sinh childList → không kích hoạt MutationObserver của shell/theme) ---------- */
  const ease = (p) => 1 - Math.pow(1 - p, 3);
  function countUp(el, to, { from, dur = 700, fmt = (n) => Math.round(n).toLocaleString("vi-VN"), prefix = "", suffix = "" } = {}) {
    if (!el) return;
    const set = (v) => {
      const s = prefix + fmt(v) + suffix;
      const n = el.firstChild;
      if (n && n.nodeType === 3) { if (n.nodeValue !== s) n.nodeValue = s; } else el.textContent = s;
    };
    cancelAnimationFrame(el.__fxRaf);
    const start = from == null ? parseFloat(String(el.textContent).replace(/[^\d.-]/g, "")) || 0 : from;
    if (reduced() || start === to || dur <= 0) return set(to);
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      set(start + (to - start) * ease(p));
      if (p < 1) el.__fxRaf = requestAnimationFrame(step);
    };
    set(start);
    el.__fxRaf = requestAnimationFrame(step);
  }

  /* ---------- Âm thanh tự tổng hợp (không dùng tệp). Chỉ chạy khi AudioContext đang "running" và người dùng không tắt âm thanh ---------- */
  let ctx = null;
  function unlock() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = ctx || new AC();
      if (ctx.state !== "running") ctx.resume()?.catch?.(() => {}); // iOS dùng thêm trạng thái "interrupted" sau cuộc gọi hoặc khóa máy
      return true;
    } catch {
      return false;
    }
  }
  function tone(freq, at, len, { type = "sine", vol = 0.12, to = 0 } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  const SOUNDS = {
    tick: () => tone(1400, 0, 0.05, { type: "square", vol: 0.04 }),
    pick: () => tone(660, 0, 0.07, { type: "triangle", vol: 0.08 }),
    ding: () => { tone(880, 0, 0.4, { vol: 0.14 }); tone(1318, 0.1, 0.5, { vol: 0.12 }); },
    buzz: () => tone(170, 0, 0.38, { type: "sawtooth", vol: 0.07, to: 90 }),
    fanfare: () => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.28, { type: "triangle", vol: 0.13 }));
      [523, 659, 784, 1047].forEach((f) => tone(f, 0.6, 0.9, { type: "triangle", vol: 0.07 }));
    },
  };
  const sound = {
    unlock,
    play(name) {
      if (!enabled("sound") || !ctx || ctx.state !== "running" || !SOUNDS[name]) return;
      try { SOUNDS[name](); } catch { /* ignore */ }
    },
  };

  /* ---------- Chia sẻ ảnh: Web Share (kèm tệp) → dự phòng tải về ---------- */
  async function share(blob, filename, { title = "", text = "" } = {}) {
    const file = new File([blob], filename, { type: blob.type || "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title, text });
        return "shared";
      } catch (e) {
        if (e && e.name === "AbortError") return "cancelled";
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000); // Safari trên iPhone hỏi trước khi tải: thu hồi sớm thì tệp hỏng
    return "downloaded";
  }

  window.LabFx = Object.assign(window.LabFx || {}, { reduced, confetti, countUp, sound, share });

  /* ---------- P5A: nạp lười fx-p5.js (quan sát DOM) chỉ khi vào các route cần nó ---------- */
  const P5_VIEWS = /^(practice|take|result|profile|live)$/;
  let p5Loaded = false;
  function loadP5() {
    if (p5Loaded) return;
    p5Loaded = true;
    const el = document.createElement("script");
    el.src = "fx-p5.js";
    el.async = true;
    el.onerror = () => { p5Loaded = false; };
    document.head.appendChild(el);
  }
  // P7: study.js (⭐/ghi chú, liên kết sổ tay, nút Công cụ) — nạp lười ở luyện tập / làm đề / kết quả.
  const P7_VIEWS = /^(practice|take|result|exams)$/;
  const checkP7 = () => {
    const A = window.LabApp;
    if (P7_VIEWS.test(document.body.dataset.view || "") && A && A.loadModules) A.loadModules(["p7.js", "study.js"]).catch(() => {});
  };
  const checkP5 = () => { if (P5_VIEWS.test(document.body.dataset.view || "")) loadP5(); checkP7(); };
  new MutationObserver(checkP5).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });
  checkP5();
})();

/* sync.js — Đồng bộ dữ liệu LabLuyen lên Firestore cho người dùng đã đăng nhập.
 *
 * Nguyên tắc an toàn:
 *  - Mỗi khóa labluyen_<nhóm>_<uid> là một tài liệu users/<uid>/data/<khóa>.
 *  - Tài liệu luôn có dạng { v: 1, key, json, updatedAt, deleted } với `json` là CHUỖI
 *    đúng bằng giá trị localStorage (không lưu object thô) => tránh nested array/undefined.
 *  - Xóa dùng tombstone (`deleted: true`, `json: ""`) và được ghi vào
 *    labluyen_sync_meta_<uid> NGAY LẬP TỨC, trước khi debounce, để mất mạng / đóng tab
 *    vẫn không mất lệnh xóa.
 *  - Đẩy = ĐỌC bản đám mây → GỘP → GHI trong một transaction, nên không bao giờ ghi đè mù
 *    lên thay đổi của máy khác. `updatedAt` của mỗi tài liệu luôn tăng.
 *  - Gộp ba bên: labluyen_sync_base_<uid> giữ mã băm của từng mục ở lần đồng bộ trước, nhờ đó
 *    phân biệt được "máy này đã xóa/sửa mục" với "máy kia vừa thêm mục". Mất base thì chỉ hợp,
 *    không xóa. Khi cả hai máy cùng sửa một mục, luật gộp giao hoán + kết hợp + lặp lại không đổi.
 *  - XP và số đếm là bộ đếm theo thiết bị (`by`, do game.js ghi); tổng = cộng các thiết bị.
 *  - Khi đổi uid hoặc đăng xuất, timer debounce của uid cũ bị hủy ngay.
 *
 * Không chặn khởi động: SDK Firestore chỉ được nạp khi thực sự cần đồng bộ, và mọi lỗi
 * mạng đều được giữ lại hàng đợi để thử lại (fail-safe, không làm hỏng dữ liệu máy).
 */
(() => {
  "use strict";
  const App = window.LabApp;
  if (!App || window.LabSync) return;

  const AUTH = typeof Auth !== "undefined" ? Auth : null;
  const META_PREFIX = "labluyen_sync_meta_";
  const BASE_PREFIX = "labluyen_sync_base_";
  const SYNC_RE = /^labluyen_(history|game|aiquiz|class|profile|mistakes|marks|cards|custom_exams|tools|plan)_([A-Za-z0-9_-]{1,128})$/;
  const MAX_JSON = 949999; // nhỏ hơn giới hạn 950000 của firestore.rules
  const DEBOUNCE_MS = 1200;
  const FS_SDK = "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js";
  const FS_LOAD_TIMEOUT_MS = 12000;
  const NOTE_MAX = 500;

  let activeUid = null;
  let timer = 0;
  let timerUid = null;
  let flushingUid = null;
  let reflushUid = null;
  let suppress = 0;
  let suppressKeys = null;
  let firestorePromise = null;

  /* ---------- Trạng thái đồng bộ ---------- */
  let syncingCount = 0;
  let lastSyncedAt = 0;
  let lastError = null;
  let lastStatusKey = "";
  const statusListeners = new Set();

  const safeLocal = () => {
    try { return window.localStorage; } catch (_) { return null; }
  };
  const now = () => Date.now();

  // Firestore giới hạn 1 MiB/tài liệu; chuỗi tiếng Việt có thể > 1 byte/ký tự.
  const tooLarge = (text) => {
    if (typeof text !== "string") return true;
    if (text.length > MAX_JSON) return true;
    try { return new TextEncoder().encode(text).length > 900000; } catch (_) { return false; }
  };

  /* ---------- Gộp xung đột ---------- */
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const arr = (x) => (Array.isArray(x) ? x : []);
  const obj = (x) => (isObj(x) ? x : {});
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const parseJson = (raw) => { try { return JSON.parse(raw); } catch (_) { return undefined; } };
  const BAD = new Set(["__proto__", "constructor", "prototype"]);
  const keysOf = (...objs) => [...new Set(objs.flatMap((o) => Object.keys(obj(o))))].filter((k) => !BAD.has(k)).sort();

  /** Chuỗi JSON không phụ thuộc thứ tự khóa: dùng để so sánh và để phân định khi hai bản ngang nhau. */
  const canon = (x) => {
    if (Array.isArray(x)) return `[${x.map(canon).join()}]`;
    if (isObj(x)) return `{${Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canon(x[k])}`).join()}}`;
    return JSON.stringify(x === undefined ? null : x);
  };
  /** Mã băm 53 bit (cyrb53) của một mục; không dùng cho bảo mật. */
  const hash = (x) => {
    const s = canon(x);
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  /** Lấy bản "lớn hơn" theo lần lượt từng tiêu chí; ngang hết thì so chuỗi chuẩn hóa. Không phụ thuộc thứ tự a, b. */
  const later = (a, b, ...ranks) => {
    for (const rank of ranks) {
      const x = rank(a), y = rank(b);
      if (x !== y) return x > y ? a : b;
    }
    return canon(a) >= canon(b) ? a : b;
  };
  const str = (x) => String(x || "");
  const longer = (a, b) => later(str(a), str(b), (t) => t.length);
  const union = (a, b, cap) => [...new Set([...arr(a), ...arr(b)])].sort().reverse().slice(0, cap);

  /* Bộ đếm theo thiết bị: by[thiết bị][trường] chỉ do đúng thiết bị đó tăng, nên lấy max từng ô rồi cộng
   * lại không mất và không đếm hai lần. Phần của bản cũ chưa có `by` nằm ở ô "_". */
  const total = (by, f) => Object.keys(by).reduce((n, d) => n + num(obj(by[d])[f]), 0);
  function mergeCounts(a, b, fields) {
    const full = ({ by, get }) => {
      const out = {};
      keysOf(by).forEach((d) => { out[d] = { ...obj(by[d]) }; });
      fields.forEach((f) => {
        const rest = num(get(f)) - total(out, f);
        if (rest > 0) out._ = { ...out._, [f]: num(obj(out._)[f]) + rest };
      });
      return out;
    };
    const A = full(a), B = full(b);
    const by = {};
    keysOf(A, B).forEach((d) => {
      by[d] = {};
      fields.forEach((f) => {
        const n = Math.max(num(obj(A[d])[f]), num(obj(B[d])[f]));
        if (n) by[d][f] = n;
      });
    });
    return by;
  }
  const COUNTERS = ["xp", "attempts", "exams", "questions", "correct", "perfect", "ai", "liveGames", "liveWins", "livePodium", "night", "early", "examsBuilt", "cardsReviewed"];
  const WEEK_COUNTERS = ["xp", "questions", "correct"];
  const weekBefore = (week) => {
    const d = new Date(`${week}T00:00:00Z`);
    return Number.isFinite(d.getTime()) ? new Date(d.getTime() - 7 * 86400000).toISOString().slice(0, 10) : "";
  };
  function mergeWeeks(rows, week) {
    const same = rows.filter((r) => isObj(r) && str(r.week) === week);
    const side = (r) => ({ by: r.by, get: (f) => r[f] });
    const by = same.reduce((acc, r) => mergeCounts({ by: acc, get: () => 0 }, side(r), WEEK_COUNTERS), {});
    const out = { week };
    WEEK_COUNTERS.forEach((f) => { out[f] = total(by, f); });
    if (Object.keys(by).length) out.by = by;
    return out;
  }
  function mergeQuests(a, b) {
    const day = str(obj(a).day) > str(obj(b).day) ? str(obj(a).day) : str(obj(b).day);
    const [L, I] = [obj(a), obj(b)].map((q) => (str(q.day) === day ? q : {})); // chỉ giữ nhiệm vụ của ngày mới nhất
    const items = new Map();
    [...arr(L.items), ...arr(I.items)].forEach((q) => {
      if (!isObj(q) || typeof q.id !== "string") return;
      const o = items.get(q.id);
      if (!o) { items.set(q.id, q); return; }
      const plain = (x) => canon({ ...x, progress: 0, claimed: false });
      items.set(q.id, { ...later(o, q, (x) => num(x.target), plain), progress: Math.max(num(o.progress), num(q.progress)), claimed: !!(o.claimed || q.claimed) });
    });
    return { day, items: [...items.values()].sort((x, y) => (x.id < y.id ? -1 : 1)), bonusClaimed: !!(L.bonusClaimed || I.bonusClaimed) };
  }

  function mergeGame(local, inc) {
    const L = obj(local), I = obj(inc);
    const out = {};
    keysOf(L, I).forEach((k) => { out[k] = !(k in L) ? I[k] : !(k in I) ? L[k] : later(L[k], I[k]); }); // trường lạ

    const ls = obj(L.stats), is = obj(I.stats);
    const side = (g, stats) => ({ by: g.by, get: (f) => (f === "xp" ? g.xp : stats[f]) });
    out.by = mergeCounts(side(L, ls), side(I, is), COUNTERS);
    out.xp = total(out.by, "xp");
    out.stats = {};
    keysOf(ls, is).forEach((k) => {
      if (Array.isArray(ls[k]) || Array.isArray(is[k])) out.stats[k] = union(ls[k], is[k], 1000);
      else out.stats[k] = COUNTERS.includes(k) ? total(out.by, k) : Math.max(num(ls[k]), num(is[k]));
    });
    if (out.stats.masteredIds) out.stats.mastered = Math.max(num(out.stats.mastered), out.stats.masteredIds.length);

    const a = obj(L.streak), b = obj(I.streak);
    const s = later(a, b, (x) => str(x.lastDay), (x) => num(x.current));
    out.streak = { current: num(s.current), best: Math.max(num(a.best), num(b.best)), lastDay: s.lastDay || null };
    out.days = union(L.days, I.days, 60).filter((d) => typeof d === "string").sort();
    out.badges = {};
    keysOf(L.badges, I.badges).forEach((k) => {
      const x = obj(L.badges)[k], y = obj(I.badges)[k];
      out.badges[k] = x && y ? Math.min(x, y) : x || y;
    });
    out.freezes = Math.min(2, Math.max(num(L.freezes), num(I.freezes)));
    out.liveAwarded = union(L.liveAwarded, I.liveAwarded, 300);
    out.seenEvents = union(L.seenEvents, I.seenEvents, 300);
    const log = new Map([...arr(L.log), ...arr(I.log)].map((e) => [canon(e), e]));
    out.log = [...log.entries()].sort((x, y) => num(obj(y[1]).at) - num(obj(x[1]).at) || (x[0] < y[0] ? -1 : 1)).map((e) => e[1]).slice(0, 20);
    out.quests = mergeQuests(L.quests, I.quests);
    const weeks = [L.weekly, L.lastWeekly, I.weekly, I.lastWeekly];
    const week = weeks.map((w) => str(obj(w).week)).sort().pop();
    out.weekly = mergeWeeks(weeks, week);
    out.lastWeekly = mergeWeeks(weeks, weekBefore(week));
    return out;
  }

  /* Nhóm dạng "tập hợp mục": đọc thành Map id → mục, gộp từng mục, rồi dựng lại.
   *  both: cả hai máy cùng sửa một mục kể từ lần đồng bộ trước. */
  const newest = (x, y) => num(y.createdAt) - num(x.createdAt) || (canon(x) < canon(y) ? 1 : -1);
  const listOf = (id, cap, get, put) => ({
    items: (v) => new Map(arr(get(v)).filter((x) => isObj(x) && typeof x[id] === "string" && x[id]).map((x) => [x[id], x])),
    build: (m) => put([...m.values()].sort(newest).slice(0, cap)),
    both: later,
  });
  const recordOf = (field, both, rest) => ({
    items: (v) => new Map(Object.entries(obj(obj(v)[field])).filter(([k, x]) => !BAD.has(k) && isObj(x))),
    build: (m, a, b) => ({ [field]: Object.fromEntries(m), ...rest(obj(a), obj(b)) }),
    both,
  });
  const SETS = {
    history: listOf("id", 200, (v) => v, (items) => items),
    aiquiz: listOf("id", 20, (v) => v, (items) => items),
    custom_exams: listOf("examId", 60, (v) => obj(v).items, (items) => ({ v: 1, items })),
    mistakes: recordOf("items", (a, b) => ({
      ...later(a, b, (x) => num(x.lastWrongAt), (x) => canon({ ...x, wrongCount: 0, note: "" })),
      wrongCount: Math.max(num(a.wrongCount), num(b.wrongCount)),
      note: longer(a.note, b.note),
    }), (a, b) => ({ v: 2, syncedAt: Math.max(num(a.syncedAt), num(b.syncedAt)), done: union(a.done, b.done, 400) })),
    marks: recordOf("items", (a, b) => ({ star: !!(a.star || b.star), note: longer(a.note, b.note).slice(0, NOTE_MAX) }), () => ({ v: 1 })),
    cards: recordOf("cards", (a, b) => later(a, b, (x) => num(x.reps), (x) => str(x.due)), (a, b) => {
      const x = obj(a.daily), y = obj(b.daily);
      const day = str(x.day) > str(y.day) ? str(x.day) : str(y.day);
      const most = (f) => Math.max(...[x, y].map((d) => (str(d.day) === day ? num(d[f]) : 0)));
      return { v: 1, daily: { day, new: most("new"), review: most("review") } };
    }),
  };

  /** Dấu vết của một giá trị đã đồng bộ: { id: mã băm }; nhóm không phải tập hợp dùng một mã băm chung. */
  function fingerprint(name, value) {
    if (!SETS[name]) return { "": hash(value) };
    const out = {};
    SETS[name].items(value).forEach((x, id) => { out[id] = hash(x); });
    return out;
  }

  /** Gộp bản trên máy (local) với bản kia (inc). base = dấu vết lần đồng bộ trước, null nếu không có.
   *  localWins chỉ dùng cho nhóm một giá trị (hồ sơ, kế hoạch, lớp, công cụ) khi cả hai bên cùng đổi. */
  function mergeItem(name, local, inc, base = null, localWins = null) {
    if (local == null || (inc == null && !SETS[name])) return local == null ? inc : local;
    if (name === "game") return mergeGame(local, inc);
    const set = SETS[name];
    if (!set) {
      if (base && hash(local) === base[""]) return inc;
      if (base && hash(inc) === base[""]) return local;
      return localWins == null ? later(local, inc) : localWins ? local : inc;
    }
    const L = set.items(local), I = set.items(inc);
    const out = new Map();
    new Set([...L.keys(), ...I.keys()]).forEach((id) => {
      const a = L.get(id), b = I.get(id);
      const was = base && Object.prototype.hasOwnProperty.call(base, id) ? base[id] : null;
      if (a && b) out.set(id, canon(a) === canon(b) ? a : was === hash(a) ? b : was === hash(b) ? a : set.both(a, b));
      // Chỉ còn một bên: bên kia đã xóa, trừ khi mục này mới hoặc vừa được sửa sau lần đồng bộ trước.
      else if (was === null || was !== hash(a || b)) out.set(id, a || b);
    });
    return set.build(out, local, inc);
  }

  /* ---------- Khóa / meta ---------- */
  const emptyMeta = () => ({ v: 1, pending: [], tombstones: [], synced: {} });
  const validEntries = (rows) =>
    (Array.isArray(rows) ? rows : [])
      .filter((e) => e && typeof e.key === "string" && Number(e.updatedAt) > 0)
      .map((e) => ({ key: e.key, updatedAt: Number(e.updatedAt) }));

  function readMeta(uid) {
    const ls = safeLocal();
    if (!uid || !ls) return emptyMeta();
    try {
      const raw = ls.getItem(META_PREFIX + uid);
      const m = raw ? JSON.parse(raw) : null;
      if (!m || typeof m !== "object") return emptyMeta();
      const synced = m.synced && typeof m.synced === "object" && !Array.isArray(m.synced) ? m.synced : {};
      const out = { v: 1, pending: validEntries(m.pending), tombstones: validEntries(m.tombstones), synced: {} };
      Object.keys(synced).forEach((k) => {
        const at = Number(synced[k]);
        if (at > 0) out.synced[k] = at;
      });
      return out;
    } catch (_) {
      return emptyMeta();
    }
  }

  function writeMeta(uid, m) {
    const ls = safeLocal();
    if (!uid || !ls) return;
    try {
      ls.setItem(META_PREFIX + uid, JSON.stringify({
        v: 1,
        pending: validEntries(m.pending),
        tombstones: validEntries(m.tombstones),
        synced: m.synced || {},
      }));
    } catch (_) { /* hết chỗ: giữ nguyên bản cũ nếu có */ }
  }

  const syncable = (key, uid) => {
    if (!uid || typeof key !== "string" || key.length > 200) return false;
    const m = SYNC_RE.exec(key);
    return !!m && m[2] === uid;
  };

  function localSyncKeys(uid) {
    const ls = safeLocal();
    const out = [];
    if (!uid || !ls) return out;
    try {
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (syncable(k, uid)) out.push(k);
      }
    } catch (_) { /* bỏ qua */ }
    return out;
  }

  // Mốc của máy này luôn lớn hơn mốc đã thấy trên đám mây, kể cả khi đồng hồ máy chạy chậm.
  const stamp = (m, key, at) => Math.max(at, (Number(m.synced[key]) || 0) + 1);

  function setPending(uid, key, at) {
    // Giữ nguyên tombstone đang chờ (nếu có): lệnh xóa được đẩy trước, rồi mới tới dữ liệu mới tạo.
    const m = readMeta(uid);
    const i = m.pending.findIndex((e) => e.key === key);
    if (i >= 0) m.pending[i].updatedAt = Math.max(m.pending[i].updatedAt, stamp(m, key, at));
    else m.pending.push({ key, updatedAt: stamp(m, key, at) });
    writeMeta(uid, m);
  }

  function setTombstone(uid, key, at) {
    const m = readMeta(uid);
    m.pending = m.pending.filter((e) => e.key !== key);
    const i = m.tombstones.findIndex((e) => e.key === key);
    if (i >= 0) m.tombstones[i].updatedAt = Math.max(m.tombstones[i].updatedAt, stamp(m, key, at));
    else m.tombstones.push({ key, updatedAt: stamp(m, key, at) });
    writeMeta(uid, m);
  }

  /** Ghi nhận đã thấy bản đám mây có mốc `at`; done = "pending"/"tombstones" thì bỏ khóa khỏi hàng đợi đó. */
  function finishOp(uid, done, key, at) {
    const m = readMeta(uid);
    if (done) m[done] = m[done].filter((e) => e.key !== key);
    m.synced[key] = Math.max(Number(m.synced[key]) || 0, at);
    writeMeta(uid, m);
  }

  function readBases(uid) {
    try { return obj(parseJson(safeLocal().getItem(BASE_PREFIX + uid) || "{}")); } catch (_) { return {}; }
  }
  const baseOf = (uid, key) => (isObj(readBases(uid)[key]) ? readBases(uid)[key] : null);
  function setBase(uid, key, base) {
    const all = readBases(uid);
    if (base) all[key] = base;
    else delete all[key];
    const ls = safeLocal();
    // Không ghi được thì bỏ hẳn: thiếu base chỉ làm mục đã xóa có thể quay lại, còn base sai có thể xóa nhầm.
    try { ls.setItem(BASE_PREFIX + uid, JSON.stringify(all)); } catch (_) { try { ls.removeItem(BASE_PREFIX + uid); } catch (_e) { /* bỏ qua */ } }
  }

  /** Đưa kết quả đồng bộ về máy. sentRaw = giá trị trên máy lúc bắt đầu gộp; cloud = giá trị đang nằm trên đám mây
   *  (null = đã xóa); next = giá trị cần có trên máy. Trả về false nếu máy đã đổi tiếp trong lúc chờ mạng. */
  function settle(uid, key, sentRaw, cloud, next, at) {
    const ls = safeLocal();
    const name = SYNC_RE.exec(key)[1];
    const curRaw = ls.getItem(key);
    const unchanged = curRaw === sentRaw;
    let value = next;
    if (!unchanged && curRaw != null) {
      const cur = parseJson(curRaw), sent = parseJson(sentRaw);
      value = cur === undefined ? next : mergeItem(name, cur, next, sent == null ? null : fingerprint(name, sent), true);
    }
    let stored = true;
    suppress++;
    try {
      if (value == null) { if (unchanged) ls.removeItem(key); }
      else if (unchanged || curRaw != null) { // vừa bị xóa trên máy thì để nguyên, tombstone sẽ lo
        if (curRaw == null || canon(parseJson(curRaw)) !== canon(value)) ls.setItem(key, JSON.stringify(value));
      }
    } catch (_) { stored = false; } finally { suppress--; }
    // Ghi dữ liệu trước, base sau: đứt giữa chừng thì mục mới bị coi là "vừa thêm", không bị coi là "đã xóa".
    setBase(uid, key, stored && cloud != null ? fingerprint(name, cloud) : null);
    finishOp(uid, null, key, at);
    if (name === "game" && window.LabGame && window.LabGame.renderChip) { try { window.LabGame.renderChip(); } catch (_) { /* bỏ qua */ } }
    return unchanged;
  }

  const markUpsert = (uid, key, at) => {
    if (!syncable(key, uid)) return;
    setPending(uid, key, at || now());
    schedule(uid);
    emitStatus();
  };
  const markTombstone = (uid, key) => {
    if (!syncable(key, uid)) return;
    setTombstone(uid, key, now());
    schedule(uid);
    emitStatus();
  };

  /* ---------- Trạng thái: tính toán, phát sự kiện, vẽ nhãn ---------- */
  const online = () => typeof navigator === "undefined" || navigator.onLine !== false;

  function errorText(err) {
    if (!err) return null;
    if (typeof err === "string") return err;
    return String(err.code || err.message || "sync-failed");
  }

  function pendingCountFor(uid) {
    if (!uid) return 0;
    const m = readMeta(uid);
    return m.pending.length + m.tombstones.length;
  }

  function computeStatus() {
    const uid = activeUid || null;
    const pendingCount = pendingCountFor(uid);
    let status;
    if (!uid || !AUTH || !AUTH.enabled) status = "signed-out";
    else if (!online()) status = "offline";
    else if (syncingCount > 0) status = "syncing";
    else if (lastError) status = "error";
    else if (lastSyncedAt && pendingCount === 0) status = "synced";
    else status = "idle";
    return {
      status,
      lastSyncedAt: lastSyncedAt || null,
      uid,
      pendingCount,
      lastError: lastError || null,
    };
  }

  const STATUS_LABELS = {
    "signed-out": "Chưa đăng nhập",
    syncing: "Đang đồng bộ…",
    synced: "Đã đồng bộ",
    offline: "Ngoại tuyến — chờ mạng",
    error: "Lỗi đồng bộ",
    idle: "Chưa đồng bộ",
  };
  function shortLabel(s) {
    if (s.status === "idle" && s.pendingCount > 0) return "Chờ đồng bộ…";
    return STATUS_LABELS[s.status] || STATUS_LABELS.idle;
  }
  function longLabel(s) {
    switch (s.status) {
      case "signed-out": return "Dữ liệu lưu trên thiết bị này (chưa đăng nhập).";
      case "syncing": return "Đang đồng bộ dữ liệu lên tài khoản…";
      case "synced": return "Đã đồng bộ với tài khoản.";
      case "offline": return "Ngoại tuyến — thay đổi sẽ được đồng bộ khi có mạng trở lại.";
      case "error": return "Lỗi đồng bộ — dữ liệu vẫn được giữ trên thiết bị và sẽ thử lại.";
      default: return s.pendingCount > 0 ? "Có thay đổi đang chờ đồng bộ…" : "Dữ liệu lưu trên thiết bị này.";
    }
  }

  function updateStatusUI(s) {
    if (typeof document === "undefined") return;
    let nodes = [];
    try { nodes = document.querySelectorAll("[data-sync-status]"); } catch (_) { return; }
    nodes.forEach((el) => {
      const long = el.getAttribute("data-sync-status") === "long";
      const text = long ? longLabel(s) : shortLabel(s);
      if (el.textContent !== text) el.textContent = text;
      try {
        el.dataset.syncState = s.status;
        el.title = s.lastError ? String(s.lastError) : "";
      } catch (_) { /* bỏ qua */ }
    });
  }

  function emitStatus(force) {
    const snapshot = computeStatus();
    const key = JSON.stringify(snapshot);
    if (!force && key === lastStatusKey) {
      updateStatusUI(snapshot);
      return;
    }
    lastStatusKey = key;
    updateStatusUI(snapshot);
    statusListeners.forEach((fn) => {
      try { fn(snapshot); } catch (_) { /* listener lỗi không làm hỏng sync */ }
    });
  }

  function onStatus(fn) {
    if (typeof fn !== "function") return () => {};
    statusListeners.add(fn);
    try { fn(computeStatus()); } catch (_) { /* bỏ qua */ }
    return () => { statusListeners.delete(fn); };
  }

  /* ---------- Timer debounce (thuộc đúng một uid) ---------- */
  function schedule(uid) {
    if (!uid || uid !== activeUid) return;
    if (timer && timerUid && timerUid !== uid) {
      clearTimeout(timer);
      timer = 0;
      timerUid = null;
    }
    if (timer) clearTimeout(timer);
    timerUid = uid;
    timer = setTimeout(() => {
      timer = 0;
      timerUid = null;
      flush(uid);
    }, DEBOUNCE_MS);
  }

  /* ---------- Bắt thay đổi localStorage ---------- */
  function installStoragePatch() {
    const proto = window.Storage && window.Storage.prototype;
    if (!proto || proto.setItem.__labSync) return;
    const origSet = proto.setItem;
    const origRemove = proto.removeItem;
    const origClear = proto.clear;

    const onLocal = (self) => {
      try { return self === safeLocal(); } catch (_) { return false; }
    };
    const consumeSuppressed = (key) => {
      if (suppressKeys && suppressKeys.has(key)) {
        suppressKeys.delete(key);
        return true;
      }
      return false;
    };

    proto.setItem = function (key, value) {
      origSet.call(this, key, value);
      if (!onLocal(this) || suppress > 0) return;
      if (consumeSuppressed(key)) return;
      markUpsert(activeUid, key);
    };
    proto.removeItem = function (key) {
      let had = false;
      try { had = this.getItem(key) != null; } catch (_) { had = false; }
      origRemove.call(this, key);
      if (!onLocal(this) || suppress > 0) return;
      const skip = consumeSuppressed(key);
      if (skip || !had) return;
      markTombstone(activeUid, key);
    };
    proto.clear = function () {
      const uid = activeUid;
      let keys = [];
      if (onLocal(this) && suppress === 0 && uid) keys = localSyncKeys(uid);
      origClear.call(this);
      if (!keys.length || !uid || uid !== activeUid) return;
      const m = readMeta(uid);
      const at = now();
      const map = new Map(m.tombstones.map((e) => [e.key, e.updatedAt]));
      keys.forEach((k) => map.set(k, at));
      m.tombstones = [...map.entries()].map(([key, updatedAt]) => ({ key, updatedAt }));
      m.pending = m.pending.filter((e) => !keys.includes(e.key));
      writeMeta(uid, m);
      schedule(uid);
      emitStatus();
    };

    try {
      proto.setItem.__labSync = true;
      proto.removeItem.__labSync = true;
      proto.clear.__labSync = true;
    } catch (_) { /* bỏ qua */ }
  }

  /* ---------- Firestore ---------- */
  function ensureFirestore() {
    if (!AUTH || !AUTH.enabled) {
      const err = new Error("auth-not-configured");
      err.code = "auth-not-configured";
      return Promise.reject(err);
    }
    if (!online()) {
      const err = new Error("offline");
      err.code = "offline";
      return Promise.reject(err);
    }
    if (firestorePromise) return firestorePromise;

    const p = new Promise((resolve, reject) => {
      const fb = window.firebase;
      if (!fb) {
        const err = new Error("firebase-missing");
        err.code = "firebase-missing";
        reject(err);
        return;
      }
      if (typeof fb.firestore === "function") {
        try { resolve(fb.firestore()); } catch (err) { reject(err); }
        return;
      }
      let settled = false;
      let timeoutId = 0;
      const s = document.createElement("script");
      const fail = (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        try { s.remove(); } catch (_) { /* bỏ qua */ }
        const err = new Error(code);
        err.code = code;
        reject(err);
      };
      timeoutId = setTimeout(() => fail("firestore-load-timeout"), FS_LOAD_TIMEOUT_MS);
      s.src = FS_SDK;
      s.async = true;
      s.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        try {
          if (typeof fb.firestore !== "function") {
            const err = new Error("firestore-missing");
            err.code = "firestore-missing";
            reject(err);
            return;
          }
          resolve(fb.firestore());
        } catch (err) { reject(err); }
      };
      s.onerror = () => fail("firestore-load-failed");
      (document.head || document.documentElement).appendChild(s);
    });

    firestorePromise = p.catch((err) => {
      firestorePromise = null;
      throw err;
    });
    return firestorePromise;
  }

  const readDoc = (snap) => {
    const d = snap.exists ? snap.data() || {} : {};
    const value = d.deleted === true || typeof d.json !== "string" ? null : parseJson(d.json);
    return { at: num(d.updatedAt), deleted: d.deleted === true, value: value === undefined ? null : value };
  };

  /** Đẩy một khóa: đọc → gộp → ghi trong transaction (Firestore tự chạy lại nếu máy khác vừa ghi). */
  async function pushKey(db, ref, uid, e) {
    const name = SYNC_RE.exec(e.key)[1];
    let sentRaw, merged, at;
    await db.runTransaction(async (tx) => {
      const cloud = readDoc(await tx.get(ref));
      sentRaw = safeLocal().getItem(e.key);
      const local = sentRaw == null ? null : parseJson(sentRaw);
      const base = baseOf(uid, e.key);
      if (local == null) merged = cloud.value; // vừa bị xóa hoặc hỏng JSON: không đẩy gì
      else if (!cloud.deleted) merged = mergeItem(name, local, cloud.value, base, e.updatedAt > cloud.at);
      else if (SETS[name]) merged = mergeItem(name, local, null, base); // chỉ giữ mục mới hơn lệnh xóa
      else merged = e.updatedAt > cloud.at ? local : null;
      at = cloud.at;
      if (local == null || merged == null || (cloud.value != null && canon(merged) === canon(cloud.value))) return;
      if (cloud.deleted && SETS[name] && !SETS[name].items(merged).size) { merged = null; return; }
      const json = JSON.stringify(merged);
      if (tooLarge(json)) throw Object.assign(new Error("too-large"), { code: "too-large" });
      at = Math.max(e.updatedAt, cloud.at + 1);
      tx.set(ref, { v: 1, key: e.key, json, updatedAt: at, deleted: false });
    });
    if (settle(uid, e.key, sentRaw, merged, merged, at)) finishOp(uid, "pending", e.key, at);
    else reflushUid = uid; // có thay đổi mới trong lúc chờ máy chủ: giữ trong hàng đợi
  }

  async function pushTombstone(db, ref, uid, e) {
    let at;
    await db.runTransaction(async (tx) => {
      at = Math.max(e.updatedAt, readDoc(await tx.get(ref)).at + 1);
      tx.set(ref, { v: 1, key: e.key, json: "", updatedAt: at, deleted: true });
    });
    setBase(uid, e.key, null);
    finishOp(uid, "tombstones", e.key, at);
  }

  async function flush(uid) {
    if (!uid || uid !== activeUid || !AUTH || !AUTH.enabled) return;
    if (!online()) { emitStatus(); return; }
    if (flushingUid === uid) {
      // Có thay đổi mới trong lúc đang đẩy: hẹn lượt kế tiếp, không chạy song song.
      reflushUid = uid;
      return;
    }
    const meta = readMeta(uid);
    if (!meta.pending.length && !meta.tombstones.length) return;

    flushingUid = uid;
    syncingCount++;
    emitStatus();
    let hadError = null;
    try {
      const db = await ensureFirestore();
      if (uid !== activeUid) return;
      const col = db.collection("users").doc(uid).collection("data");

      // Tombstone trước: lệnh xóa không bị lần pull sau "hồi sinh" dữ liệu.
      for (const e of meta.tombstones.slice()) {
        if (uid !== activeUid) return;
        try {
          await pushTombstone(db, col.doc(e.key), uid, e);
        } catch (err) { hadError = err; /* giữ lại để thử lần sau */ }
      }

      const undeleted = new Set(readMeta(uid).tombstones.map((e) => e.key));
      for (const e of meta.pending.slice()) {
        if (uid !== activeUid) return;
        if (undeleted.has(e.key)) continue; // lệnh xóa chưa đẩy được: dữ liệu mới phải chờ sau nó
        let json = null;
        try {
          const ls = safeLocal();
          json = ls ? ls.getItem(e.key) : null;
        } catch (_) { json = null; }

        if (json == null) {
          // Giá trị đã bị xóa trong lúc chờ debounce => chuyển thành tombstone.
          setTombstone(uid, e.key, now());
          finishOp(uid, "pending", e.key, e.updatedAt);
          reflushUid = uid;
          continue;
        }
        if (tooLarge(json)) {
          // Quá lớn so với giới hạn rules: bỏ khỏi hàng đợi để không lặp vô hạn.
          finishOp(uid, "pending", e.key, e.updatedAt);
          continue;
        }
        try {
          await pushKey(db, col.doc(e.key), uid, e);
        } catch (err) { hadError = err; /* giữ lại để thử lần sau */ }
      }
    } catch (err) {
      /* Firebase chưa cấu hình / đang ngoại tuyến: giữ nguyên meta để thử lại. */
      hadError = err;
    } finally {
      if (uid === activeUid) {
        const after = readMeta(uid);
        const empty = !after.pending.length && !after.tombstones.length;
        if (hadError) lastError = errorText(hadError);
        else {
          lastError = null;
          if (empty) lastSyncedAt = now();
        }
      }
      if (flushingUid === uid) flushingUid = null;
      syncingCount = Math.max(0, syncingCount - 1);
      emitStatus();
      if (reflushUid === uid && uid === activeUid && online()) {
        reflushUid = null;
        schedule(uid);
      }
    }
  }

  async function pull(uid) {
    if (!uid || uid !== activeUid || !AUTH || !AUTH.enabled) return;
    if (!online()) { emitStatus(); return; }
    const db = await ensureFirestore();
    if (uid !== activeUid) return;
    const snap = await db.collection("users").doc(uid).collection("data").get();
    if (uid !== activeUid) return;

    const m = readMeta(uid);
    const pending = new Set(m.pending.map((e) => e.key));
    const tombstones = new Set(m.tombstones.map((e) => e.key));
    const cloud = {};
    snap.forEach((doc) => {
      const d = doc.data() || {};
      const key = doc.id;
      if (!syncable(key, uid) || d.key !== key) return;
      const at = Number(d.updatedAt);
      if (!(at > 0)) return;
      cloud[key] = {
        deleted: d.deleted === true,
        json: typeof d.json === "string" ? d.json : "",
        updatedAt: at,
      };
    });

    const ls = safeLocal();
    const bases = readBases(uid);
    let more = false;
    for (const key of Object.keys(cloud)) {
      if (pending.has(key) || tombstones.has(key)) continue; // flush() sẽ đọc lại đám mây và gộp trong transaction
      const c = cloud[key];
      const seen = c.updatedAt <= (Number(m.synced[key]) || 0);
      if (seen && (c.deleted || isObj(bases[key]))) continue; // chưa có base (bản cũ để lại): vẫn đối chiếu một lần
      const raw = ls ? ls.getItem(key) : null;
      if (c.deleted) { settle(uid, key, raw, null, null, c.updatedAt); continue; }
      const value = parseJson(c.json);
      if (tooLarge(c.json) || value == null) { finishOp(uid, null, key, c.updatedAt); continue; }
      const local = raw == null ? null : parseJson(raw);
      const name = SYNC_RE.exec(key)[1];
      const merged = mergeItem(name, local, value, isObj(bases[key]) ? bases[key] : null, false);
      settle(uid, key, raw, value, merged, c.updatedAt);
      if (canon(merged) !== canon(value)) { setPending(uid, key, now()); more = true; }
    }
    if (more) schedule(uid);
    emitStatus();

    if (uid !== activeUid) return;
    // Đẩy các khóa chỉ có ở máy này lên (trừ khóa đang có tombstone mới hơn).
    localSyncKeys(uid).forEach((key) => {
      const c = cloud[key];
      if (c && !c.deleted) return;
      if (c && c.deleted && c.updatedAt > (Number(m.synced[key]) || 0)) return;
      if (!pending.has(key) && !tombstones.has(key)) markUpsert(uid, key); // đang chờ sẵn thì giữ mốc sửa thật
    });
  }

  async function syncNow(uid) {
    if (!uid || uid !== activeUid || !AUTH || !AUTH.enabled) return;
    if (!online()) { emitStatus(); return; }
    syncingCount++;
    emitStatus();
    let pullError = null;
    try {
      try { await pull(uid); } catch (err) { pullError = err; /* ngoại tuyến / lỗi tạm */ }
      if (uid !== activeUid) return;
      if (pullError) lastError = errorText(pullError);
      await flush(uid);
      if (uid !== activeUid) return;
      const m = readMeta(uid);
      const empty = !m.pending.length && !m.tombstones.length;
      if (pullError) lastError = errorText(pullError);
      else if (empty) { lastError = null; lastSyncedAt = now(); }
    } catch (err) {
      if (uid === activeUid) lastError = errorText(err);
    } finally {
      syncingCount = Math.max(0, syncingCount - 1);
      emitStatus();
    }
  }

  /* ---------- Đổi tài khoản: hủy timer của uid cũ NGAY ---------- */
  function onAuth(user) {
    const uid = user && user.uid ? String(user.uid) : null;
    if (uid === activeUid) return;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    timerUid = null;
    reflushUid = null;
    suppressKeys = null;
    activeUid = uid;
    lastError = null;
    lastSyncedAt = 0;
    if (uid) syncNow(uid);
    else emitStatus();
  }

  /* ---------- Bọc wipeLocalData: giữ tombstone qua lần xóa localStorage ---------- */
  function wrapWipe() {
    const P = window.LabP7;
    if (!P || typeof P.wipeLocalData !== "function" || P.wipeLocalData.__labSync) return;
    const orig = P.wipeLocalData;
    const wrapped = function () {
      const uid = activeUid;
      const before = uid ? readMeta(uid) : null;
      let removed = [];
      suppress++;
      try {
        removed = orig.apply(P, arguments) || [];
      } finally {
        suppress--;
      }

      if (uid && uid === activeUid) {
        // wipeLocalData đã xóa luôn meta => ghi lại danh sách tombstone ngay.
        const m = readMeta(uid);
        const at = now();
        const map = new Map();
        if (before) {
          before.tombstones.forEach((e) => map.set(e.key, e.updatedAt));
          before.pending.forEach((e) => map.set(e.key, e.updatedAt));
        }
        removed.forEach((k) => { if (syncable(k, uid)) map.set(k, at); });
        m.tombstones = [...map.entries()].map(([key, updatedAt]) => ({ key, updatedAt }));
        m.pending = [];
        m.synced = before ? before.synced : {};
        writeMeta(uid, m);
        flush(uid);
        emitStatus();
      }
      return removed;
    };
    try { wrapped.__labSync = true; } catch (_) { /* bỏ qua */ }
    P.wipeLocalData = wrapped;
  }

  /* ---------- Bọc Store.clear: chỉ ghi tombstone một lần ---------- */
  function wrapStore() {
    const Store = App.Store;
    if (!Store || typeof Store.clear !== "function" || Store.clear.__labSync) return;
    const orig = Store.clear;
    const wrapped = function () {
      const uid = activeUid;
      let key = null;
      let exists = false;
      try { key = Store.key(); } catch (_) { key = null; }
      try { exists = !!(safeLocal() && key && safeLocal().getItem(key) != null); } catch (_) { exists = false; }

      if (uid && exists && syncable(key, uid)) {
        // Đánh dấu tombstone thủ công + chặn patch removeItem ghi lần thứ hai.
        suppressKeys = suppressKeys || new Set();
        suppressKeys.add(key);
        setTombstone(uid, key, now());
        schedule(uid);
        emitStatus();
      }
      return orig.apply(Store, arguments);
    };
    try { wrapped.__labSync = true; } catch (_) { /* bỏ qua */ }
    Store.clear = wrapped;
  }

  /* ---------- Khởi động ---------- */
  installStoragePatch();
  wrapStore();
  if (window.LabP7) wrapWipe();
  window.addEventListener("labp7:ready", wrapWipe);

  if (AUTH && typeof AUTH.onChange === "function") {
    AUTH.onChange(onAuth);
    onAuth(AUTH.user);
  } else {
    onAuth(null);
  }

  window.addEventListener("online", () => { emitStatus(); if (activeUid) syncNow(activeUid); });
  window.addEventListener("offline", () => emitStatus());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && activeUid) flush(activeUid);
  });

  window.LabSync = {
    get uid() { return activeUid; },
    get pending() { return pendingCountFor(activeUid); },
    now() { return activeUid ? syncNow(activeUid) : Promise.resolve(); },
    flush() { return activeUid ? flush(activeUid) : Promise.resolve(); },
    getStatus: computeStatus,
    onStatus,
    /** Cập nhật ngay các nhãn [data-sync-status] vừa được chèn vào DOM. */
    refresh() { updateStatusUI(computeStatus()); },
    /** Hàm thuần, xuất ra để kiểm thử. */
    mergeItem,
    mergeGame,
  };

  emitStatus(true);
})();

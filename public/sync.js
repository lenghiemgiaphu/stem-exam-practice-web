/* sync.js — Đồng bộ dữ liệu LabLuyen lên Firestore cho người dùng đã đăng nhập.
 *
 * Nguyên tắc an toàn:
 *  - Mỗi khóa labluyen_<nhóm>_<uid> là một tài liệu users/<uid>/data/<khóa>.
 *  - Tài liệu luôn có dạng { v: 1, key, json, updatedAt, deleted } với `json` là CHUỖI
 *    đúng bằng giá trị localStorage (không lưu object thô) => tránh nested array/undefined.
 *  - Xóa dùng tombstone (`deleted: true`, `json: ""`) và được ghi vào
 *    labluyen_sync_meta_<uid> NGAY LẬP TỨC, trước khi debounce, để mất mạng / đóng tab
 *    vẫn không mất lệnh xóa.
 *  - Khi kéo dữ liệu về, xung đột được GỘP theo đúng ngữ nghĩa mergeItem/mergeGame của
 *    backup.js (hợp lịch sử, XP/chuỗi lấy giá trị tốt hơn, hợp sổ tay/thẻ/đề…) thay vì
 *    ghi đè thô theo updatedAt.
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

  /* ---------- Gộp xung đột (cùng ngữ nghĩa với public/backup.js) ---------- */
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const arr = (x) => (Array.isArray(x) ? x : []);
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const parseJson = (raw) => { try { return JSON.parse(raw); } catch (_) { return undefined; } };
  const BAD = new Set(["__proto__", "constructor", "prototype"]);

  const byIdUnion = (a, b, idOf, order) => {
    const m = new Map();
    [...arr(b), ...arr(a)].forEach((x) => {
      const id = isObj(x) ? idOf(x) : null;
      if (typeof id === "string" && id && !m.has(id)) m.set(id, x);
    });
    const out = [...m.values()];
    return order ? out.sort(order) : out;
  };

  function mergeGame(local, inc) {
    const L = isObj(local) ? local : {};
    const I = isObj(inc) ? inc : {};
    const out = { ...I, ...L };
    out.xp = Math.max(num(L.xp), num(I.xp));
    const ls = isObj(L.streak) ? L.streak : {};
    const is = isObj(I.streak) ? I.streak : {};
    const later = String(ls.lastDay || "") >= String(is.lastDay || "") ? ls : is;
    out.streak = { current: num(later.current), best: Math.max(num(ls.best), num(is.best)), lastDay: later.lastDay || null };
    out.days = [...new Set([...arr(L.days), ...arr(I.days)].filter((d) => typeof d === "string"))].sort().slice(-60);
    out.badges = { ...(isObj(I.badges) ? I.badges : {}) };
    Object.keys(isObj(L.badges) ? L.badges : {}).forEach((k) => {
      if (BAD.has(k)) return;
      out.badges[k] = out.badges[k] ? Math.min(out.badges[k], L.badges[k]) : L.badges[k];
    });
    const st = {};
    const lst = isObj(L.stats) ? L.stats : {};
    const ist = isObj(I.stats) ? I.stats : {};
    new Set([...Object.keys(lst), ...Object.keys(ist)]).forEach((k) => {
      if (BAD.has(k)) return;
      const a = lst[k], b = ist[k];
      if (Array.isArray(a) || Array.isArray(b)) st[k] = [...new Set([...arr(a), ...arr(b)])].slice(-300);
      else st[k] = Math.max(num(a), num(b));
    });
    out.stats = st;
    out.freezes = Math.min(2, Math.max(num(L.freezes), num(I.freezes)));
    out.liveAwarded = [...new Set([...arr(L.liveAwarded), ...arr(I.liveAwarded)])].slice(0, 30);
    out.log = arr(L.log).length ? L.log : arr(I.log);
    out.quests = isObj(L.quests) ? L.quests : { day: "", items: [], bonusClaimed: false };
    out.weekly = isObj(L.weekly) ? L.weekly : { week: "", xp: 0, questions: 0, correct: 0 };
    out.lastWeekly = isObj(L.lastWeekly) ? L.lastWeekly : { week: "", xp: 0, questions: 0, correct: 0 };
    out.seenEvents = arr(L.seenEvents);
    return out;
  }

  function mergeItem(name, local, inc) {
    switch (name) {
      case "history":
        return byIdUnion(local, inc, (a) => a.id, (x, y) => num(y.createdAt) - num(x.createdAt)).slice(0, 200);
      case "game":
        return mergeGame(local, inc);
      case "aiquiz":
        return byIdUnion(local, inc, (q) => q.id).slice(0, 20);
      case "mistakes": {
        const L = isObj(local) && isObj(local.items) ? local.items : {};
        const I = isObj(inc) && isObj(inc.items) ? inc.items : {};
        const items = {};
        new Set([...Object.keys(L), ...Object.keys(I)]).forEach((k) => {
          if (BAD.has(k)) return;
          const a = L[k], b = I[k];
          if (!a || !b) { items[k] = a || b; return; }
          const win = num(a.lastWrongAt) >= num(b.lastWrongAt) ? a : b;
          items[k] = {
            ...win,
            wrongCount: Math.max(num(a.wrongCount), num(b.wrongCount)),
            lastWrongAt: Math.max(num(a.lastWrongAt), num(b.lastWrongAt)),
            note: a.note || b.note || "",
          };
        });
        return { v: 2, items, syncedAt: Math.max(num(local && local.syncedAt), num(inc && inc.syncedAt)) };
      }
      case "marks": {
        const L = isObj(local) && isObj(local.items) ? local.items : {};
        const I = isObj(inc) && isObj(inc.items) ? inc.items : {};
        const items = {};
        new Set([...Object.keys(L), ...Object.keys(I)]).forEach((k) => {
          if (BAD.has(k)) return;
          const a = L[k] || {}, b = I[k] || {};
          items[k] = { star: !!(a.star || b.star), note: String(a.note || b.note || "").slice(0, NOTE_MAX) };
        });
        return { v: 1, items };
      }
      case "cards": {
        const L = isObj(local) && isObj(local.cards) ? local.cards : {};
        const I = isObj(inc) && isObj(inc.cards) ? inc.cards : {};
        const cards = { ...I };
        Object.keys(L).forEach((k) => {
          if (BAD.has(k)) return;
          cards[k] = cards[k] && num(cards[k].reps) > num(L[k].reps) ? cards[k] : L[k];
        });
        return { v: 1, cards, daily: isObj(local && local.daily) ? local.daily : { day: "", new: 0, review: 0 } };
      }
      case "custom_exams":
        return { v: 1, items: byIdUnion(local && local.items, inc && inc.items, (e) => e.examId).slice(0, 60) };
      default: // profile, class, tools: giữ bản trên máy nếu có, nếu không lấy từ đám mây
        return local != null ? local : inc;
    }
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

  function setPending(uid, key, at) {
    const m = readMeta(uid);
    m.tombstones = m.tombstones.filter((e) => e.key !== key);
    const i = m.pending.findIndex((e) => e.key === key);
    if (i >= 0) m.pending[i].updatedAt = Math.max(m.pending[i].updatedAt, at);
    else m.pending.push({ key, updatedAt: at });
    writeMeta(uid, m);
  }

  function setTombstone(uid, key, at) {
    const m = readMeta(uid);
    m.pending = m.pending.filter((e) => e.key !== key);
    const i = m.tombstones.findIndex((e) => e.key === key);
    if (i >= 0) m.tombstones[i].updatedAt = Math.max(m.tombstones[i].updatedAt, at);
    else m.tombstones.push({ key, updatedAt: at });
    writeMeta(uid, m);
  }

  function finishOp(uid, list, key, at) {
    const m = readMeta(uid);
    m[list] = m[list].filter((e) => e.key !== key);
    m.synced[key] = Math.max(Number(m.synced[key]) || 0, at);
    writeMeta(uid, m);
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
          await col.doc(e.key).set({ v: 1, key: e.key, json: "", updatedAt: e.updatedAt, deleted: true });
          finishOp(uid, "tombstones", e.key, e.updatedAt);
        } catch (err) { hadError = err; /* giữ lại để thử lần sau */ }
      }

      for (const e of meta.pending.slice()) {
        if (uid !== activeUid) return;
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
          await col.doc(e.key).set({ v: 1, key: e.key, json, updatedAt: e.updatedAt, deleted: false });
          finishOp(uid, "pending", e.key, e.updatedAt);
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
    const toPush = [];
    suppress++;
    try {
      for (const key of Object.keys(cloud)) {
        if (uid !== activeUid) return;
        if (pending.has(key) || tombstones.has(key)) continue;
        const c = cloud[key];
        const applied = Number(m.synced[key]) || 0;
        if (c.updatedAt <= applied) continue;
        if (c.deleted) {
          try { if (ls) ls.removeItem(key); } catch (_) { /* bỏ qua */ }
          m.synced[key] = c.updatedAt;
          continue;
        }
        if (tooLarge(c.json)) {
          m.synced[key] = c.updatedAt;
          continue;
        }

        let localRaw = null;
        try { localRaw = ls ? ls.getItem(key) : null; } catch (_) { localRaw = null; }
        let nextRaw = c.json;
        let needsPush = false;

        if (localRaw != null) {
          const localVal = parseJson(localRaw);
          const cloudVal = parseJson(c.json);
          if (localVal !== undefined && cloudVal !== undefined) {
            const name = SYNC_RE.exec(key)[1];
            let merged;
            try { merged = mergeItem(name, localVal, cloudVal); } catch (_) { merged = localVal; }
            let mergedRaw = null;
            try { mergedRaw = JSON.stringify(merged); } catch (_) { mergedRaw = null; }
            if (mergedRaw != null && !tooLarge(mergedRaw)) {
              nextRaw = mergedRaw;
              needsPush = mergedRaw !== c.json;
            } else {
              // Không gộp được thành chuỗi hợp lệ: giữ bản trên máy và đẩy lại.
              nextRaw = localRaw;
              needsPush = true;
            }
          }
        }

        try { if (ls) ls.setItem(key, nextRaw); } catch (_) { /* bỏ qua */ }
        m.synced[key] = c.updatedAt;
        if (needsPush) {
          // Đẩy kết quả gộp lên với mốc thời gian mới hơn bản đám mây vừa đọc.
          toPush.push({ key, at: Math.max(now(), c.updatedAt + 1) });
        }
      }
    } finally {
      suppress--;
    }

    if (toPush.length && uid === activeUid) {
      toPush.forEach(({ key, at }) => {
        m.tombstones = m.tombstones.filter((e) => e.key !== key);
        const i = m.pending.findIndex((e) => e.key === key);
        if (i >= 0) m.pending[i].updatedAt = Math.max(m.pending[i].updatedAt, at);
        else m.pending.push({ key, updatedAt: at });
      });
    }
    writeMeta(uid, m);
    if (toPush.length && uid === activeUid) schedule(uid);
    emitStatus();

    if (uid !== activeUid) return;
    // Đẩy các khóa chỉ có ở máy này lên (trừ khóa đang có tombstone mới hơn).
    localSyncKeys(uid).forEach((key) => {
      const c = cloud[key];
      if (c && !c.deleted) return;
      if (c && c.deleted && c.updatedAt > (Number(m.synced[key]) || 0)) return;
      markUpsert(uid, key);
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
    /** Cùng logic gộp với backup.js (tiện cho kiểm thử / dùng chung). */
    mergeItem,
    mergeGame,
  };

  emitStatus(true);
})();

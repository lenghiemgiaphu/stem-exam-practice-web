/* Gia sư AI — gọi qua máy chủ (POST /api/ai-explain).
 * Khóa Gemini chỉ nằm ở biến môi trường GEMINI_API_KEY của server, không còn trong file client.
 * Server cũng ghi thống kê lượt hỏi (token, chi phí, độ trễ, hỏi lại) và trả về interactionId
 * để người học đánh giá 👍/👎 câu trả lời. */
const AITutor = (() => {
  const fail = (code, message) => {
    const err = new Error(message || code);
    err.code = code;
    return err;
  };

  /* P7·M4: tùy chọn do tutor.js (nạp lười khi mở khung chat) bật. Mặc định = hành vi cũ (không stream, mức chuẩn, không gợi ý). */
  const options = { level: "normal", stream: false, suggest: false };
  const api = { options, onDelta: null, lastSuggestions: [] };
  const hooks = { stream: null }; // askStream nằm ở ai-stream.js (nạp lười cùng tutor.js) và tự gắn vào đây

  const buildBody = (ctx, history, m, extra) => {
    const analytics = window.Analytics;
    const body = {
      ctx,
      history,
      userId: analytics ? analytics.getUserId() : "anon_local",
      sessionId: m.sessionId || null,
      questionId: m.questionId || null,
      questionType: m.questionType || null,
      subject: m.subject || null,
      topicId: m.topicId || null,
    };
    if (options.level && options.level !== "normal") body.level = options.level;
    if (options.suggest) body.suggest = true;
    if (analytics && analytics.isOptedIn()) body.stats = true; // chỉ ghi số liệu khi người học đã tự bật thống kê
    return Object.assign(body, extra || {});
  };

  const post = async (body, signal) => {
    const headers = { "Content-Type": "application/json" };
    try {
      const token = typeof Auth !== "undefined" && Auth && Auth.user && Auth.getIdToken ? await Auth.getIdToken() : null; // `Auth` là const toàn cục (không nằm trên window)
      if (token) headers.Authorization = `Bearer ${token}`; // máy chủ xác minh danh tính (bắt buộc khi khai uid)
    } catch (_) {
      /* khách hoặc lỗi token: bỏ qua */
    }
    return fetch("/api/ai-explain", { method: "POST", headers, body: JSON.stringify(body), signal });
  };

  const cleanSuggestions = (list) =>
    (Array.isArray(list) ? list : []).filter((x) => typeof x === "string" && x.trim() && x.length <= 60).slice(0, 3);

  const finish = (text, interactionId, suggestions) => {
    const list = cleanSuggestions(suggestions);
    api.lastSuggestions = list;
    try {
      window.dispatchEvent(new CustomEvent("labtutor:done", { detail: { suggestions: list } }));
    } catch (_) {
      /* không quan trọng */
    }
    return { text: String(text), interactionId: interactionId || null, suggestions: list };
  };

  async function readJsonResult(response) {
    // Không chạy trên Next.js (ví dụ mở thẳng public/index.html) → không có API.
    if (response.status === 404 || response.status === 405) throw fail("ai/unavailable");
    let data = null;
    try {
      data = await response.json();
    } catch (_) {
      /* xử lý bên dưới */
    }
    if (!response.ok) throw fail((data && data.code) || `ai/http-${response.status}`, data && data.error);
    if (!data || !data.answer) throw fail("ai/empty");
    return finish(data.answer, data.interactionId, data.suggestions);
  }

  async function askPlain(body) {
    let response;
    try {
      response = await post(body);
    } catch (_) {
      throw fail("ai/network");
    }
    return readJsonResult(response);
  }


  /**
   * @param {object} ctx      ngữ cảnh câu hỏi (cùng cấu trúc cũ)
   * @param {{role:string,text:string}[]} history
   * @param {{questionId?:string,questionType?:string,subject?:string,topicId?:string,sessionId?:string|null}} [meta]
   * @returns {Promise<{text:string, interactionId:string|null, suggestions:string[]}>}
   */
  async function ask(ctx, history, meta) {
    const body = buildBody(ctx, history, meta || {});
    api.lastSuggestions = [];
    if (options.stream && hooks.stream && window.ReadableStream && window.TextDecoder && window.AbortController) {
      try {
        return await hooks.stream(body);
      } catch (e) {
        if (e && e.final) throw e;
        if (typeof api.onDelta === "function") api.onDelta(null); // xóa phần hiển thị dở rồi thử lại không stream
        return askPlain(body);
      }
    }
    return askPlain(body);
  }

  function errorMessage(error) {
    switch (error && error.code) {
      case "ai/missing-key":
        return "Gia sư AI chưa được bật: máy chủ chưa cấu hình GEMINI_API_KEY. Vui lòng liên hệ quản trị viên.";
      case "ai/unavailable":
        return "Không tìm thấy máy chủ AI. Gia sư AI cần chạy trên Next.js (pnpm dev) hoặc bản đã triển khai.";
      case "ai/http-429":
        return "Đã vượt quá giới hạn yêu cầu. Vui lòng thử lại sau ít phút.";
      case "ai/empty":
        return "AI không trả về nội dung. Hãy thử đặt câu hỏi theo cách khác.";
      case "ai/bad-request":
        return "Yêu cầu không hợp lệ (nội dung quá dài?). Hãy thử rút gọn câu hỏi.";
      case "ai/network":
      case "ai/stream":
        return "Không thể kết nối tới AI. Vui lòng kiểm tra mạng và thử lại.";
      default:
        return "Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.";
    }
  }

  // P7·M4: khung chat được mở bằng [data-action="ask-ai"] → nạp lười tutor.js (mức giải thích, hiển thị dần, gợi ý hỏi tiếp).
  let tutorAsked = false;
  document.addEventListener(
    "click",
    (e) => {
      const t = e.target;
      if (tutorAsked || !t || !t.closest || !t.closest('[data-action=\"ask-ai\"]')) return;
      const A = window.LabApp;
      if (!A || !A.loadModules) return;
      tutorAsked = true;
      A.loadModules(["p7.css", "ai-stream.js", "tutor.js"]).catch(() => {
        tutorAsked = false; // mất mạng: gia sư vẫn chạy như cũ, lần sau thử nạp lại
      });
    },
    true
  );

  // onDelta/lastSuggestions phải đọc-ghi thẳng vào `api` (Object.assign sẽ chỉ sao chép giá trị lúc khởi tạo).
  const exported = { ask, errorMessage, options, _i: { api, hooks, post, readJsonResult, finish, fail } };
  Object.defineProperty(exported, "onDelta", { enumerable: true, get: () => api.onDelta, set: (f) => { api.onDelta = f; } });
  Object.defineProperty(exported, "lastSuggestions", { enumerable: true, get: () => api.lastSuggestions });
  return exported;
})();

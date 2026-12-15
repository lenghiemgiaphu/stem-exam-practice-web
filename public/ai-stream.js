/* Gia sư AI — luồng SSE (P8·B). Tách khỏi ai.js để giảm JS ban đầu; nạp lười cùng tutor.js khi mở khung chat.
 * Mã askStream chuyển NGUYÊN VĂN từ ai.js; dùng lại post/readJsonResult/finish/fail qua AITutor._i. */
(() => {
  if (typeof AITutor === "undefined" || !AITutor._i) return;
  const { api, hooks, post, readJsonResult, finish, fail } = AITutor._i;

  // Streaming (SSE). Lỗi "cuối cùng" (hết hạn mức, thiếu khóa, dữ liệu sai) ném thẳng; lỗi truyền tải → rơi về askPlain.
  async function askStream(body) {
    const controller = new AbortController();
    let idle = 0;
    const arm = () => {
      clearTimeout(idle);
      idle = setTimeout(() => controller.abort(), 20000); // 20 giây không có dữ liệu → bỏ luồng
    };
    arm();
    try {
      let response;
      try {
        response = await post(Object.assign({}, body, { stream: true }), controller.signal);
      } catch (_) {
        throw fail("ai/stream");
      }
      const type = response.headers.get("content-type") || "";
      if (!response.ok || !type.includes("text/event-stream") || !response.body) {
        const result = await readJsonResult(response).catch((e) => {
          if (e && e.code && !/^ai\/(network|stream)$/.test(e.code)) e.final = true;
          throw e;
        });
        return result; // máy chủ cũ bỏ qua `stream` và trả JSON thường
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let text = "";
      for (;;) {
        let chunk;
        try {
          chunk = await reader.read();
        } catch (_) {
          throw fail("ai/stream");
        }
        if (chunk.done) break;
        arm();
        buf += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, "\n");
        const parts = buf.split("\n\n");
        buf = parts.pop();
        for (const block of parts) {
          const line = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
          if (!line) continue;
          let ev;
          try {
            ev = JSON.parse(line);
          } catch (_) {
            continue;
          }
          if (ev.t === "delta" && typeof ev.text === "string") {
            text += ev.text;
            if (typeof api.onDelta === "function") {
              try {
                api.onDelta(text);
              } catch (_) {
                /* hiển thị dần là phụ */
              }
            }
          } else if (ev.t === "done") {
            const answer = typeof ev.answer === "string" && ev.answer ? ev.answer : text;
            if (!answer.trim()) throw fail("ai/empty");
            return finish(answer, ev.interactionId, ev.suggestions);
          } else if (ev.t === "error") {
            const e = fail(ev.code || "ai/stream", ev.error);
            if (ev.code === "ai/http-429" || ev.code === "ai/missing-key") e.final = true;
            throw e;
          }
        }
      }
      throw fail("ai/stream"); // luồng đóng mà chưa có sự kiện "done"
    } finally {
      clearTimeout(idle);
      controller.abort();
    }
  }

  hooks.stream = askStream;
})();

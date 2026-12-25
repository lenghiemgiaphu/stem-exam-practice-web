import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSupabaseAdmin } from '@/lib/supabase/server'
import { assertSameOrigin, failure, NO_STORE, readJson } from '@/lib/analytics/http'
import { enforceDailyQuota, enforceRateLimit } from '@/lib/analytics/rate-limit'
import { checkIdentity, firebaseProjectId } from '@/lib/analytics/identity'
import { REQUERY_WINDOW_MINUTES } from '@/lib/analytics/constants'
import { idText, optionalText, sessionIdSchema, userIdSchema } from '@/lib/analytics/schemas'
import { HttpError } from '@/lib/quiz/errors'
import { askGemini, estimateCostUsd, GeminiError, hasGeminiKey, openGeminiStream, type ChatMessage, type GeminiUsage, type TutorContext } from '@/lib/ai/gemini'
import { splitSuggestions, SuggestionFilter, sseEvent } from '@/lib/ai/tutor-core'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Chuỗi tùy chọn (null/undefined → ''), có giới hạn độ dài để chặn lạm dụng. */
const text = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((v) => v ?? '')

const ctxSchema = z.object({
  subjectLabel: text(60),
  subjectKey: text(32),
  grade: z
    .union([z.string().max(8), z.number()])
    .nullish()
    .transform((v) => (v == null ? '' : String(v))),
  topic: text(200),
  questionText: text(6000),
  passageText: text(12000),
  optionsText: text(6000),
  correctAnswerText: text(3000),
  userAnswerText: text(3000),
  explanation: text(8000),
})

const bodySchema = z.object({
  /** Cùng định dạng với `ctx` và `history` mà public/ai.js đang gửi trực tiếp tới Gemini. */
  ctx: ctxSchema,
  history: z
    .array(z.object({ role: z.enum(['user', 'model']), text: z.string().min(1).max(4000) }))
    .min(1)
    .max(60),
  // Thông tin phục vụ thống kê.
  userId: userIdSchema,
  sessionId: sessionIdSchema.nullish(),
  questionId: idText.nullish(),
  questionType: optionalText(32),
  subject: optionalText(32),
  topicId: optionalText(128),
  // P7·M4 — tất cả đều tùy chọn: client cũ không gửi thì nhận phản hồi y như trước.
  stream: z.boolean().optional(),
  level: z.enum(['basic', 'normal', 'deep']).optional(),
  suggest: z.boolean().optional(),
  /** true = người học đã tự bật thống kê. Thiếu/false (kể cả client cũ) → vẫn trả lời nhưng không ghi `ai_interactions`. */
  stats: z.boolean().optional(),
})

const MAX_HISTORY_MESSAGES = 20

/** Chỉ giữ các tin gần nhất, bắt đầu bằng tin của học sinh và kết thúc cũng bằng tin của học sinh. */
function prepareHistory(history: ChatMessage[]): ChatMessage[] {
  let trimmed = history.slice(-MAX_HISTORY_MESSAGES)
  while (trimmed.length && trimmed[0].role !== 'user') trimmed = trimmed.slice(1)
  return trimmed
}

/**
 * POST /api/ai-explain
 * Proxy gọi Gemini ở phía server (khóa GEMINI_API_KEY không còn lộ ra trình duyệt) và ghi
 * thống kê vào `ai_interactions`: token thực tế, chi phí ước tính, độ trễ, cờ hỏi lại.
 *
 * Phản hồi thành công: { answer, interactionId }  (interactionId = null nếu chưa cấu hình Supabase
 * hoặc lưu thống kê thất bại — gia sư AI vẫn hoạt động bình thường).
 * Phản hồi lỗi: { error, code } với code dạng `ai/http-429`, `ai/empty`, `ai/missing-key`...
 *
 * P7·M4 (tùy chọn, tương thích ngược): `level` (basic|normal|deep), `suggest` (thêm `suggestions` ≤3), `stream` (text/event-stream:
 * các sự kiện `{t:'delta',text}` … `{t:'done',answer,interactionId,suggestions}` hoặc `{t:'error',code,error}`).
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const body = bodySchema.parse(await readJson(req, 160 * 1024))

    if (!hasGeminiKey()) {
      return NextResponse.json(
        { error: 'Máy chủ chưa cấu hình GEMINI_API_KEY nên chưa thể bật Gia sư AI.', code: 'ai/missing-key' },
        { status: 503, headers: NO_STORE },
      )
    }
    // Máy chủ chưa có FIREBASE_PROJECT_ID thì không xác minh được tài khoản nào: vẫn trả lời, nhưng không ghi thống kê dưới uid tự khai.
    const canVerify = firebaseProjectId() !== ''
    if (canVerify) await checkIdentity(req, body.userId)
    await enforceRateLimit(req, 'ai-explain', body.userId, { ip: 90, user: 12 })
    const keepStats = body.stats === true && (canVerify || body.userId.startsWith('anon_'))

    const history = prepareHistory(body.history)
    if (!history.length || history[history.length - 1].role !== 'user') {
      return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.', code: 'ai/bad-request' }, { status: 400, headers: NO_STORE })
    }

    await enforceDailyQuota(req, 'ai-explain', body.userId, { ip: 3000, user: 200 })

    const supabase = keepStats ? getSupabaseAdmin() : null
    const questionId = body.questionId ?? null
    const opts = { level: body.level, suggest: !!body.suggest }

    // Kiểm tra "hỏi lại" chạy song song với lần gọi Gemini để không tăng độ trễ.
    // Query builder của Supabase chỉ là PromiseLike (không có .catch) → bọc bằng Promise.resolve để bắt lỗi đúng kiểu.
    const requeryCheck: Promise<boolean> =
      supabase && questionId
        ? Promise.resolve(
            supabase
              .from('ai_interactions')
              .select('id')
              .eq('user_id', body.userId)
              .eq('question_id', questionId)
              .gte('created_at', new Date(Date.now() - REQUERY_WINDOW_MINUTES * 60_000).toISOString())
              .limit(1)
              .then(({ data, error }) => (error ? false : (data?.length ?? 0) > 0)),
          ).catch(() => false)
        : Promise.resolve(false)

    /** Ghi thống kê chi phí/token (dùng chung cho cả hai chế độ). Lỗi lưu không làm hỏng câu trả lời. */
    const record = async (result: { model: string; usage: GeminiUsage; latencyMs: number }, isRequery: boolean): Promise<string | null> => {
      if (!supabase) return null
      const { data, error } = await supabase
        .from('ai_interactions')
        .insert({
          user_id: body.userId,
          session_id: body.sessionId ?? null,
          question_id: questionId,
          subject: body.subject || body.ctx.subjectKey || null,
          topic_id: body.topicId || null,
          question_type: body.questionType || null,
          model_name: result.model,
          input_tokens: result.usage.inputTokens,
          output_tokens: result.usage.outputTokens,
          estimated_cost_usd: estimateCostUsd(result.model, result.usage),
          is_requery: isRequery,
          latency_ms: result.latencyMs,
        })
        .select('id')
        .single()
      if (error) {
        console.error('[ai-explain] không lưu được ai_interactions', error.code, error.message)
        return null
      }
      return data.id
    }

    // ---- Chế độ streaming (SSE): chỉ khi client xin `stream: true` ----
    if (body.stream) {
      const events = await openGeminiStream(body.ctx as TutorContext, history, opts, req.signal) // lỗi mở luồng → JSON + mã HTTP như thường
      const encoder = new TextEncoder()
      const filter = new SuggestionFilter()
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (payload: unknown) => controller.enqueue(encoder.encode(sseEvent(payload)))
          try {
            for await (const ev of events) {
              if (ev.type === 'delta') {
                const safe = filter.push(ev.text)
                if (safe) send({ t: 'delta', text: safe })
              } else {
                const fin = filter.end()
                if (fin.tail) send({ t: 'delta', text: fin.tail })
                const interactionId = await record(ev, await requeryCheck.catch(() => false))
                send({ t: 'done', answer: fin.answer, interactionId, suggestions: opts.suggest ? fin.suggestions : [] })
              }
            }
          } catch (error) {
            const e = error instanceof GeminiError ? error : null
            send({ t: 'error', code: e?.code ?? 'ai/network', error: e?.message ?? 'Luồng AI bị ngắt giữa chừng.' })
          } finally {
            controller.close()
          }
        },
        cancel() {
          // Người dùng đóng khung chat/rời trang: req.signal đã hủy kết nối tới Gemini.
        },
      })
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-store, no-transform',
          'X-Accel-Buffering': 'no',
        },
      })
    }

    const [result, isRequery] = await Promise.all([askGemini(body.ctx as TutorContext, history, opts), requeryCheck.catch(() => false)])
    const interactionId = await record(result, isRequery)

    // Client cũ (không gửi level/suggest) → đúng như trước: { answer, interactionId }.
    if (opts.suggest) {
      const { answer, suggestions } = splitSuggestions(result.text)
      return NextResponse.json({ answer: answer || result.text, interactionId, suggestions }, { headers: NO_STORE })
    }
    return NextResponse.json({ answer: result.text, interactionId }, { headers: NO_STORE })
  } catch (error) {
    // Mọi lỗi của endpoint này đều kèm `code` để client hiển thị thông báo phù hợp.
    if (error instanceof GeminiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status, headers: NO_STORE })
    }
    if (error instanceof HttpError) {
      return NextResponse.json(
        { error: error.message, code: error.status === 429 ? 'ai/http-429' : 'ai/rejected' },
        { status: error.status, headers: NO_STORE },
      )
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.', code: 'ai/bad-request' }, { status: 400, headers: NO_STORE })
    }
    return failure('ai-explain', error)
  }
}

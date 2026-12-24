import { HttpError } from '@/lib/quiz/errors'
import { levelInstruction, parseSseBuffer, suggestInstruction, type TutorLevel } from '@/lib/ai/tutor-core'

/** Ngữ cảnh câu hỏi — cùng cấu trúc với `chat.context` mà public/app.js gửi cho AITutor. */
export interface TutorContext {
  subjectLabel: string
  subjectKey: string
  grade: string
  topic: string
  questionText: string
  passageText: string
  optionsText: string
  correctAnswerText: string
  userAnswerText: string
  explanation: string
}

export interface ChatMessage {
  role: 'user' | 'model'
  text: string
}

export interface GeminiUsage {
  inputTokens: number
  outputTokens: number
  /**
   * Token "suy nghĩ" của Gemini 2.5 — được tính tiền như token đầu ra nhưng nằm ngoài candidatesTokenCount.
   * Tùy chọn: nơi gọi chỉ cần `{ inputTokens, outputTokens }` (thiếu thì coi như 0).
   */
  thinkingTokens?: number
}

export interface GeminiResult {
  text: string
  usage: GeminiUsage
  model: string
  latencyMs: number
  finishReason: string | null
}

/** Giữ nguyên nội dung prompt của public/ai.js để hành vi gia sư không đổi khi chuyển sang server. */
export interface TutorOptions {
  /** Mức giải thích; thiếu/`normal` → prompt giữ nguyên như trước. */
  level?: TutorLevel | null
  /** Yêu cầu model thêm dòng "GỢI Ý: …" ở cuối (server tách ra thành `suggestions`). */
  suggest?: boolean
}

export function buildSystemPrompt(ctx: TutorContext, opts: TutorOptions = {}) {
  return [
    'Bạn là gia sư Toán học, Vật lí, Hóa học, Sinh học, Tiếng Anh THPT thân thiện, trả lời bằng tiếng Việt, ngắn gọn và dễ hiểu.',
    'Hãy giải thích từng bước, nêu rõ kiến thức/công thức liên quan, và chỉ ra lỗi sai thường gặp khi phù hợp.',
    'Không bịa đặt dữ kiện. Nếu chưa chắc chắn, hãy nói rõ.',
    'Mọi công thức toán học, ký hiệu và biểu thức phải viết bằng LaTeX: dùng $...$ cho công thức trên cùng dòng và $$...$$ cho công thức đứng riêng một dòng (ví dụ $x^2 - 4x + 3 = 0$, $\\int_0^1 f(x)\\,dx$). Không dùng ký tự Unicode thay cho công thức phức tạp.',
    ...(ctx.subjectKey === 'English'
      ? [
          'Với câu hỏi Tiếng Anh: khi học sinh nhờ giải thích câu hỏi, hãy trả lời theo 3 mục có tiêu đề in đậm: **Đáp án đúng**; **Dịch nghĩa** (dịch câu/ngữ cảnh liên quan sang tiếng Việt); **Giải thích ngữ pháp / từ vựng** (nêu cấu trúc, quy tắc, vì sao các đáp án khác sai và vài từ/cụm từ mở rộng). Giữ nguyên từ tiếng Anh, giải thích bằng tiếng Việt. Với câu hỏi phụ của học sinh thì trả lời trực tiếp, không cần đủ 3 mục.',
        ]
      : []),
    ...levelInstruction(opts.level),
    ...(opts.suggest ? suggestInstruction() : []),
    '',
    'BỐI CẢNH CÂU HỎI:',
    `Môn: ${ctx.subjectLabel}${ctx.grade ? ` - Lớp ${ctx.grade}` : ''} - Chuyên đề: ${ctx.topic}`,
    ctx.passageText ? `Đoạn văn dùng chung cho câu hỏi:\n${ctx.passageText}` : '',
    `Câu hỏi: ${ctx.questionText}`,
    ctx.optionsText ? `Các lựa chọn:\n${ctx.optionsText}` : '',
    `Đáp án đúng: ${ctx.correctAnswerText}`,
    `Học sinh đã trả lời: ${ctx.userAnswerText}`,
    `Giải thích có sẵn: ${ctx.explanation}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Đơn giá USD / 1 triệu token (đã gồm thinking tokens ở phía đầu ra).
 * Nguồn: https://ai.google.dev/gemini-api/docs/pricing — kiểm tra lại khi đổi model.
 * Có thể ghi đè bằng GEMINI_PRICE_INPUT_PER_M / GEMINI_PRICE_OUTPUT_PER_M.
 */
const PRICING_PER_MILLION: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5 },
  'gemini-2.5-flash': { input: 0.3, output: 2.5 },
  'gemini-2.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-2.5-pro': { input: 1.25, output: 10 },
}
const FALLBACK_PRICING = PRICING_PER_MILLION['gemini-3.5-flash-lite']

function priceFor(model: string) {
  const envIn = Number(process.env.GEMINI_PRICE_INPUT_PER_M)
  const envOut = Number(process.env.GEMINI_PRICE_OUTPUT_PER_M)
  if (envIn > 0 && envOut > 0) return { input: envIn, output: envOut }
  const key = Object.keys(PRICING_PER_MILLION)
    .filter((k) => model.startsWith(k))
    .sort((a, b) => b.length - a.length)[0]
  return key ? PRICING_PER_MILLION[key] : FALLBACK_PRICING
}

export function estimateCostUsd(model: string, usage: GeminiUsage) {
  const price = priceFor(model)
  const cost = (usage.inputTokens * price.input + (usage.outputTokens + (usage.thinkingTokens ?? 0)) * price.output) / 1_000_000
  return Math.round(cost * 1e6) / 1e6
}

/** Từ 12/2026 Google trả 404 cho `gemini-2.5-flash` với tài khoản mới và chỉ định model này thay thế. */
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite'

export function resolveModel() {
  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim()
  // Model được ghép vào URL → chỉ cho phép ký tự an toàn.
  return /^[A-Za-z0-9._-]+$/.test(model) ? model : DEFAULT_MODEL
}

export const hasGeminiKey = () => {
  const key = process.env.GEMINI_API_KEY?.trim()
  return !!key && !/YOUR_/i.test(key)
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number }
}

const REQUEST_TIMEOUT_MS = 50_000

/** Mức chuyên sâu cần nhiều chỗ hơn; các mức khác giữ 1024 như cũ. */
export const maxTokensFor = (level?: TutorLevel | null) => (level === 'deep' ? 2048 : 1024)

export async function askGemini(ctx: TutorContext, history: ChatMessage[], opts: TutorOptions = {}): Promise<GeminiResult> {
  // Route đã kiểm tra hasGeminiKey() trước, nhưng hàm này vẫn tự bảo vệ để không bao giờ sập bằng TypeError.
  if (!hasGeminiKey()) {
    throw new GeminiError(503, 'ai/missing-key', 'Máy chủ chưa cấu hình GEMINI_API_KEY nên chưa thể bật Gia sư AI.')
  }
  const model = resolveModel()
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const startedAt = Date.now()

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY!.trim() },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(ctx, opts) }] },
        contents: history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: { temperature: 0.4, maxOutputTokens: maxTokensFor(opts.level) },
      }),
      signal: controller.signal,
      cache: 'no-store',
    })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError'
    throw new GeminiError(timedOut ? 504 : 502, timedOut ? 'ai/timeout' : 'ai/network', 'Không thể kết nối tới AI. Vui lòng thử lại.')
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    // Chỉ log mã trạng thái, không log nội dung (có thể chứa nội dung câu hỏi).
    console.error('[ai-explain] Gemini HTTP', response.status)
    throw new GeminiError(
      response.status === 429 ? 429 : 502,
      `ai/http-${response.status}`,
      response.status === 429
        ? 'AI đang quá tải hoặc đã vượt giới hạn yêu cầu. Vui lòng thử lại sau ít phút.'
        : 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
    )
  }

  const data = (await response.json()) as GeminiResponse
  const candidate = data.candidates?.[0]
  const text = (candidate?.content?.parts ?? []).map((p) => p.text || '').join('').trim()
  if (!text) throw new GeminiError(502, 'ai/empty', 'AI không trả về nội dung. Hãy thử đặt câu hỏi theo cách khác.')

  const meta = data.usageMetadata ?? {}
  if (candidate?.finishReason === 'MAX_TOKENS') console.warn('[ai-explain] câu trả lời bị cắt do chạm maxOutputTokens')

  return {
    text,
    model,
    latencyMs: Date.now() - startedAt,
    finishReason: candidate?.finishReason ?? null,
    usage: {
      inputTokens: meta.promptTokenCount ?? 0,
      outputTokens: meta.candidatesTokenCount ?? 0,
      thinkingTokens: meta.thoughtsTokenCount ?? 0,
    },
  }
}

/** Lỗi kèm `code` (ví dụ `ai/http-429`) để client ánh xạ sang thông báo, giống AITutor.errorMessage. */
export class GeminiError extends HttpError {
  code: string

  // Gán tường minh thay cho parameter property: test và scripts/ai-eval nạp tệp này ở chế độ chỉ bỏ kiểu.
  constructor(status: number, code: string, message: string) {
    super(status, message)
    this.code = code
  }
}

/* =====================================================================
 * P7·M4 — streaming (SSE) và JSON có cấu trúc. Hàm cũ ở trên KHÔNG đổi hành vi.
 * ===================================================================== */

export type GeminiStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; usage: GeminiUsage; model: string; latencyMs: number; finishReason: string | null }

function httpFailure(response: Response, scope: string): GeminiError {
  console.error(`[${scope}] Gemini HTTP`, response.status)
  return new GeminiError(
    response.status === 429 ? 429 : 502,
    `ai/http-${response.status}`,
    response.status === 429
      ? 'AI đang quá tải hoặc đã vượt giới hạn yêu cầu. Vui lòng thử lại sau ít phút.'
      : 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
  )
}

/**
 * Mở luồng streamGenerateContent (SSE). Kiểm tra kết nối/HTTP TRƯỚC khi trả về, nên lỗi mở luồng vẫn là JSON + mã HTTP
 * bình thường; chỉ lỗi giữa chừng mới phải báo qua sự kiện của luồng.
 */
export async function openGeminiStream(
  ctx: TutorContext,
  history: ChatMessage[],
  opts: TutorOptions = {},
  signal?: AbortSignal,
): Promise<AsyncGenerator<GeminiStreamEvent>> {
  if (!hasGeminiKey()) throw new GeminiError(503, 'ai/missing-key', 'Máy chủ chưa cấu hình GEMINI_API_KEY nên chưa thể bật Gia sư AI.')
  const model = resolveModel()
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  signal?.addEventListener('abort', () => controller.abort(), { once: true })
  const startedAt = Date.now()

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY!.trim() },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(ctx, opts) }] },
        contents: history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: { temperature: 0.4, maxOutputTokens: maxTokensFor(opts.level) },
      }),
      signal: controller.signal,
      cache: 'no-store',
    })
  } catch (error) {
    clearTimeout(timer)
    const timedOut = error instanceof Error && error.name === 'AbortError'
    throw new GeminiError(timedOut ? 504 : 502, timedOut ? 'ai/timeout' : 'ai/network', 'Không thể kết nối tới AI. Vui lòng thử lại.')
  }
  if (!response.ok || !response.body) {
    clearTimeout(timer)
    throw httpFailure(response, 'ai-explain')
  }

  const body = response.body
  async function* run(): AsyncGenerator<GeminiStreamEvent> {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let usage: GeminiUsage = { inputTokens: 0, outputTokens: 0, thinkingTokens: 0 }
    let finishReason: string | null = null
    let produced = false
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parsed = parseSseBuffer(buffer)
        buffer = parsed.rest
        for (const data of parsed.events) {
          let chunk: GeminiResponse
          try {
            chunk = JSON.parse(data) as GeminiResponse
          } catch {
            continue
          }
          const cand = chunk.candidates?.[0]
          const text = (cand?.content?.parts ?? []).map((p) => p.text || '').join('')
          if (text) {
            produced = true
            yield { type: 'delta', text }
          }
          if (cand?.finishReason) finishReason = cand.finishReason
          if (chunk.usageMetadata) {
            usage = {
              inputTokens: chunk.usageMetadata.promptTokenCount ?? usage.inputTokens,
              outputTokens: chunk.usageMetadata.candidatesTokenCount ?? usage.outputTokens,
              thinkingTokens: chunk.usageMetadata.thoughtsTokenCount ?? usage.thinkingTokens,
            }
          }
        }
      }
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'AbortError'
      throw new GeminiError(timedOut ? 504 : 502, timedOut ? 'ai/timeout' : 'ai/network', 'Luồng AI bị ngắt giữa chừng. Vui lòng thử lại.')
    } finally {
      clearTimeout(timer)
      reader.cancel().catch(() => {})
    }
    if (!produced) throw new GeminiError(502, 'ai/empty', 'AI không trả về nội dung. Hãy thử đặt câu hỏi theo cách khác.')
    yield { type: 'done', usage, model, latencyMs: Date.now() - startedAt, finishReason }
  }
  return run()
}

/**
 * Gọi Gemini và yêu cầu JSON (responseMimeType: application/json). Dùng cho kế hoạch học. Không đổi hàm cũ.
 * Trả về văn bản thô; nơi gọi tự phân tích + làm sạch (xem lib/ai/plan-core.ts).
 */
export async function askGeminiJson(system: string, user: string, maxOutputTokens = 4096): Promise<{ text: string; usage: GeminiUsage; model: string }> {
  if (!hasGeminiKey()) throw new GeminiError(503, 'ai/missing-key', 'Máy chủ chưa cấu hình GEMINI_API_KEY nên chưa thể dùng AI.')
  const model = resolveModel()
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY!.trim() },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens, responseMimeType: 'application/json' },
      }),
      signal: controller.signal,
      cache: 'no-store',
    })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError'
    throw new GeminiError(timedOut ? 504 : 502, timedOut ? 'ai/timeout' : 'ai/network', 'Không thể kết nối tới AI. Vui lòng thử lại.')
  } finally {
    clearTimeout(timer)
  }
  if (!response.ok) throw httpFailure(response, 'ai-plan')
  const data = (await response.json()) as GeminiResponse
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text || '').join('').trim()
  if (!text) throw new GeminiError(502, 'ai/empty', 'AI không trả về nội dung.')
  const meta = data.usageMetadata ?? {}
  return { text, model, usage: { inputTokens: meta.promptTokenCount ?? 0, outputTokens: meta.candidatesTokenCount ?? 0, thinkingTokens: meta.thoughtsTokenCount ?? 0 } }
}

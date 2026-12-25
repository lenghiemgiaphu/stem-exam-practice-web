import { NextResponse } from 'next/server'
import { z } from 'zod'
import { assertSameOrigin, failure, NO_STORE, readJson } from '@/lib/analytics/http'
import { enforceDailyQuota, enforceRateLimit } from '@/lib/analytics/rate-limit'
import { HttpError } from '@/lib/quiz/errors'
import { askGeminiJson, GeminiError, hasGeminiKey } from '@/lib/ai/gemini'
import { buildPlanPrompt, extractJson, sanitizePlanOutput } from '@/lib/ai/plan-core'
import { planRequestSchema, restrictToAllowed } from '@/lib/ai/plan'
import { TOPICS_BY_SUBJECT } from '@/lib/ai/topics.generated'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * POST /api/ai-plan — viết lại kế hoạch học bằng AI (TÙY CHỌN).
 * Body: dữ liệu ĐÃ TỔNG HỢP, không có thông tin cá nhân: { horizonDays, examInDays, minutesPerDay, subjects:[{key,weakTopics,strongTopics,accuracy}], dueReview }.
 * Phản hồi luôn là HTTP 200 với { source:"ai", tips, days } hoặc { source:"rules", reason } — client rơi về kế hoạch luật khi nhận "rules".
 * Chỉ dữ liệu sai định dạng/quá giới hạn/môn lạ mới bị 400; thiếu khóa, lỗi mạng, JSON hỏng đều → "rules".
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const parsed = planRequestSchema.parse(await readJson(req, 16 * 1024))
    const input = restrictToAllowed(parsed)
    if (!input) return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400, headers: NO_STORE })

    if (!hasGeminiKey()) return NextResponse.json({ source: 'rules', reason: 'missing-key' }, { headers: NO_STORE })
    await enforceRateLimit(req, 'ai-plan', undefined, { ip: 30 })
    await enforceDailyQuota(req, 'ai-plan', undefined, { ip: 500 })

    const allowed: Record<string, string[]> = {}
    for (const s of input.subjects) allowed[s.key] = TOPICS_BY_SUBJECT[s.key]
    const { system, user } = buildPlanPrompt(input, allowed)

    try {
      const { text } = await askGeminiJson(system, user)
      const clean = sanitizePlanOutput(extractJson(text), { allowed, horizonDays: input.horizonDays })
      if (!clean) return NextResponse.json({ source: 'rules', reason: 'bad-output' }, { headers: NO_STORE })
      return NextResponse.json({ source: 'ai', ...clean }, { headers: NO_STORE })
    } catch (error) {
      if (error instanceof GeminiError) {
        // 429 của Gemini cũng rơi về luật: người học vẫn có kế hoạch.
        return NextResponse.json({ source: 'rules', reason: error.code }, { headers: NO_STORE })
      }
      throw error
    }
  } catch (error) {
    if (error instanceof HttpError && error.status === 429) {
      return NextResponse.json({ error: error.message, source: 'rules', reason: 'rate-limit' }, { status: 429, headers: NO_STORE })
    }
    if (error instanceof z.ZodError) return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400, headers: NO_STORE })
    return failure('ai-plan', error)
  }
}

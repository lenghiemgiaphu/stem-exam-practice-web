import { z } from 'zod'
import { TOPICS_BY_SUBJECT } from '@/lib/ai/topics.generated'
import { PLAN_LIMITS } from '@/lib/ai/plan-core'

export const SUBJECT_KEYS = Object.keys(TOPICS_BY_SUBJECT)

/** Tên chuyên đề do client gửi phải nằm trong danh sách server nạp từ ngân hàng câu hỏi — không nhận chuỗi tự do. */
const topicName = z.string().max(PLAN_LIMITS.topicLen)

export const planRequestSchema = z.object({
  horizonDays: z.number().int().min(1).max(PLAN_LIMITS.maxDays),
  examInDays: z.number().int().min(0).max(3650).nullable(),
  minutesPerDay: z.number().int().min(10).max(240),
  subjects: z
    .array(
      z.object({
        key: z.string().max(32),
        weakTopics: z.array(topicName).max(12),
        strongTopics: z.array(topicName).max(12),
        accuracy: z.number().min(0).max(100).nullable(),
      }),
    )
    .min(1)
    .max(5),
  dueReview: z.number().int().min(0).max(100_000),
})

/**
 * Đối chiếu với danh sách cho phép: môn lạ → từ chối (null); chuyên đề lạ trong weak/strong → bị loại (không báo lỗi,
 * để client cũ/dữ liệu cũ vẫn dùng được). Trả về dữ liệu đã làm sạch hoặc null.
 */
export function restrictToAllowed(input: z.infer<typeof planRequestSchema>) {
  const subjects = []
  for (const s of input.subjects) {
    const allowed = Object.prototype.hasOwnProperty.call(TOPICS_BY_SUBJECT, s.key) ? TOPICS_BY_SUBJECT[s.key] : null
    if (!allowed) return null
    subjects.push({
      key: s.key,
      weakTopics: s.weakTopics.filter((t) => allowed.includes(t)),
      strongTopics: s.strongTopics.filter((t) => allowed.includes(t)),
      accuracy: s.accuracy == null ? null : Math.round(s.accuracy),
    })
  }
  const keys = new Set<string>()
  if (subjects.some((s) => (keys.has(s.key) ? true : (keys.add(s.key), false)))) return null // môn trùng lặp
  return { ...input, subjects }
}

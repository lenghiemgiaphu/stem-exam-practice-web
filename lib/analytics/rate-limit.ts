import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { HttpError } from '@/lib/quiz/errors'
import { clientIp } from '@/lib/analytics/http'
import { checkLimits, createMemoryLimit, withTimeout, type LimitFn, type Limits } from '@/lib/analytics/rate-limit-core'

/**
 * Giới hạn tần suất dạng cửa sổ trượt.
 *  - Có Redis (KV_REST_API_URL/TOKEN hoặc UPSTASH_REDIS_REST_URL/TOKEN) → dùng Upstash: bền vững giữa các instance.
 *  - Không có Redis, hoặc Redis lỗi/chậm quá 1,5 giây → rơi về bộ nhớ (best-effort, mỗi instance một bản).
 *    Lỗi hạ tầng không bao giờ chặn người dùng.
 *
 * Lưu ý: nhiều học sinh trong cùng một trường thường chung một IP công cộng, nên hạn mức theo IP
 * được đặt rộng; hạn mức theo user chặt hơn.
 */
const REDIS_TIMEOUT_MS = 1500
const memory = createMemoryLimit()

let redisLimit: LimitFn | null | undefined
function getRedisLimit(): LimitFn | null {
  if (redisLimit !== undefined) return redisLimit
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return (redisLimit = null)
  const redis = new Redis({ url, token })
  const limiters = new Map<string, Ratelimit>()
  redisLimit = withTimeout(async (key, limit, windowMs) => {
    const id = `${limit}:${windowMs}`
    let rl = limiters.get(id)
    if (!rl) {
      rl = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, `${Math.max(1, Math.round(windowMs / 1000))} s` as `${number} s`), prefix: 'rl:api' })
      limiters.set(id, rl)
    }
    const { success } = await rl.limit(key)
    return success
  }, REDIS_TIMEOUT_MS)
  return redisLimit
}

let warned = false
const onError = (error: unknown) => {
  if (warned) return
  warned = true // chỉ cảnh báo một lần mỗi instance để không làm đầy log
  console.error('[rate-limit] Redis lỗi, tạm dùng bộ nhớ:', error instanceof Error ? error.message : error)
}

/**
 * @param bucket tên nhóm giới hạn (mỗi endpoint một nhóm riêng, ví dụ 'attempts', 'ai-explain').
 * Ném HttpError(429) khi IP hoặc user vượt ngưỡng trong cửa sổ (mặc định 1 phút; đổi bằng limits.windowMs).
 * LƯU Ý: hàm này bất đồng bộ — luôn `await`.
 */
export async function enforceRateLimit(req: Request, bucket: string, userId: string | undefined, limits: Limits, message?: string) {
  const ok = await checkLimits({ redis: getRedisLimit(), memory, onError }, { bucket, ip: clientIp(req), userId, limits })
  if (!ok) throw new HttpError(429, message ?? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.')
}

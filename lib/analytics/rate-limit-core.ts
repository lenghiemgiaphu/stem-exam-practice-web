/**
 * Lõi THUẦN của giới hạn tần suất (không phụ thuộc gói) để test cả hai nhánh bằng `node --test`:
 *  - nhánh Redis (Upstash) khi có biến môi trường → bền vững giữa các instance serverless;
 *  - nhánh bộ nhớ khi không có Redis, HOẶC khi Redis lỗi/chậm (không bao giờ chặn người dùng vì lỗi hạ tầng).
 * Bản bọc ném HttpError(429) nằm ở rate-limit.ts.
 */

export interface Limits {
  /** Số request tối đa trong một cửa sổ cho mỗi IP. */
  ip: number
  /** Số request tối đa trong một cửa sổ cho mỗi user_id (bỏ qua nếu không truyền userId). */
  user?: number
  /** Độ dài cửa sổ (ms). Mặc định 60 giây. */
  windowMs?: number
}

/** Trả về true nếu cho phép. Mỗi lần gọi tính là một lượt dùng. */
export type LimitFn = (key: string, limit: number, windowMs: number) => Promise<boolean>

/** Cửa sổ trượt trong bộ nhớ (mỗi instance một bản, reset khi cold start). */
export function createMemoryLimit(): LimitFn {
  const hits = new Map<string, number[]>()
  let lastSweep = 0
  return async (key, limit, windowMs) => {
    const now = Date.now()
    if (now - lastSweep > 60_000) {
      lastSweep = now
      for (const [k, list] of hits) if (!list.length || now - list[list.length - 1] > windowMs) hits.delete(k)
    }
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
    list.push(now)
    hits.set(key, list)
    return list.length <= limit
  }
}

export interface LimitDeps {
  redis: LimitFn | null
  memory: LimitFn
  /** Gọi khi nhánh Redis lỗi (đã rơi về bộ nhớ). */
  onError?: (error: unknown) => void
}

/** Bọc một LimitFn để quá `ms` thì coi như lỗi (rơi về bộ nhớ) — Redis chậm không làm chậm API. */
export function withTimeout(fn: LimitFn, ms: number): LimitFn {
  return (key, limit, windowMs) =>
    new Promise<boolean>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('rate-limit redis timeout')), ms)
      fn(key, limit, windowMs).then(
        (v) => {
          clearTimeout(timer)
          resolve(v)
        },
        (e) => {
          clearTimeout(timer)
          reject(e)
        },
      )
    })
}

/** Kiểm tra cả hạn mức theo IP lẫn theo user. Trả về true nếu CẢ HAI còn trong hạn mức. */
export async function checkLimits(
  deps: LimitDeps,
  input: { bucket: string; ip: string; userId?: string; limits: Limits },
): Promise<boolean> {
  const windowMs = input.limits.windowMs ?? 60_000
  const run = async (key: string, limit: number) => {
    if (deps.redis) {
      try {
        return await deps.redis(key, limit, windowMs)
      } catch (error) {
        deps.onError?.(error)
      }
    }
    return deps.memory(key, limit, windowMs)
  }
  const [okIp, okUser] = await Promise.all([
    run(`${input.bucket}:ip:${input.ip}`, input.limits.ip),
    !input.userId || !input.limits.user ? Promise.resolve(true) : run(`${input.bucket}:user:${input.userId}`, input.limits.user),
  ])
  return okIp && okUser
}

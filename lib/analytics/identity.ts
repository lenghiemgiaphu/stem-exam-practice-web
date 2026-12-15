import { HttpError } from '@/lib/quiz/errors'
import { verifyFirebaseIdToken } from '@/lib/analytics/firebase-token'

/**
 * Xác thực danh tính cho analytics/AI (TÙY CHỌN, không phá luồng hiện tại):
 *  - Client đã đăng nhập gửi `Authorization: Bearer <Firebase ID token>`.
 *  - Token hợp lệ → verified = true. Thiếu token / chưa cấu hình / token sai hoặc hết hạn → verified = false
 *    (khách `anon_<uuid>` vẫn hợp lệ nhưng ở trạng thái "chưa xác thực").
 *  - Token HỢP LỆ nhưng user_id khai trong body là một uid KHÁC (không phải anon_…) → 403: đó là giả mạo danh tính.
 * Cần FIREBASE_PROJECT_ID (hoặc NEXT_PUBLIC_FIREBASE_PROJECT_ID) ở server; không có thì tính năng tự tắt.
 */
const JWKS_URL = 'https://www.googleapis.com/robot/v1/metadata/jwk/securetoken@system.gserviceaccount.com'

let cache: { keys: Map<string, JsonWebKey>; expires: number } | null = null

async function loadKeys(): Promise<Map<string, JsonWebKey>> {
  const now = Date.now()
  if (cache && cache.expires > now) return cache.keys
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4000)
  try {
    const res = await fetch(JWKS_URL, { cache: 'no-store', signal: controller.signal })
    if (!res.ok) throw new Error(`JWKS ${res.status}`)
    const data = (await res.json()) as { keys?: (JsonWebKey & { kid?: string })[] }
    const keys = new Map<string, JsonWebKey>()
    for (const k of data.keys ?? []) if (k.kid && k.kty === 'RSA') keys.set(k.kid, k)
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1]) || 3600
    cache = { keys, expires: now + Math.min(Math.max(maxAge, 60), 24 * 3600) * 1000 }
    return keys
  } finally {
    clearTimeout(timer)
  }
}

export const firebaseProjectId = () => (process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '').trim()

/** Trả về uid đã xác minh, hoặc null nếu không có/không hợp lệ/chưa cấu hình. Không ném lỗi. */
export async function verifiedUid(req: Request): Promise<string | null> {
  const projectId = firebaseProjectId()
  if (!projectId) return null
  const auth = req.headers.get('authorization') ?? ''
  const m = /^Bearer\s+([\w-]+\.[\w-]+\.[\w-]+)$/.exec(auth)
  if (!m) return null
  try {
    const result = await verifyFirebaseIdToken(m[1], {
      projectId,
      getKey: async (kid) => (await loadKeys()).get(kid) ?? null,
    })
    return result.ok ? result.uid : null
  } catch {
    return null
  }
}

/**
 * Gọi sau khi đã có `claimedUserId` từ body/query. Trả về { verified }.
 * Ném HttpError(403) CHỈ khi token hợp lệ mà user_id khai báo là uid của người khác.
 */
export async function checkIdentity(req: Request, claimedUserId: string | undefined): Promise<{ verified: boolean; uid: string | null }> {
  const uid = await verifiedUid(req)
  if (!uid) return { verified: false, uid: null }
  if (claimedUserId && !claimedUserId.startsWith('anon_') && claimedUserId !== uid) {
    throw new HttpError(403, 'Danh tính không khớp với tài khoản đang đăng nhập.')
  }
  return { verified: true, uid }
}

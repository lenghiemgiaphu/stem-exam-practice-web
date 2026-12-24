import { HttpError } from '@/lib/quiz/errors'
import { verifyFirebaseIdToken } from '@/lib/analytics/firebase-token'

/**
 * Danh tính cho analytics/AI (P9.2 — bắt buộc xác minh):
 *  - Khai `user_id` là uid Firebase → PHẢI kèm `Authorization: Bearer <Firebase ID token>` hợp lệ của đúng uid đó.
 *    Thiếu/sai/hết hạn → 401; token của người khác → 403. Trước P9 thiếu token vẫn đi tiếp, nên ai biết uid cũng ghi/đọc thay được.
 *  - Khách `anon_<uuid>` không có tài khoản để xác minh: mã ngẫu nhiên 122 bit do chính trình duyệt sinh ra đóng vai trò bí mật.
 * Cần FIREBASE_PROJECT_ID (hoặc NEXT_PUBLIC_FIREBASE_PROJECT_ID) ở server. Thiếu biến này thì KHÔNG xác minh được ai,
 * nên mọi yêu cầu khai uid đều bị từ chối (khách vẫn dùng bình thường).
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

const ANON_PREFIX = 'anon_'

/** Gọi ngay sau khi đọc `claimedUserId` từ body, TRƯỚC giới hạn tốc độ (để không ai dùng hết hạn mức thay người khác). */
export async function checkIdentity(req: Request, claimedUserId: string): Promise<{ verified: boolean; uid: string | null }> {
  const uid = await verifiedUid(req)
  if (claimedUserId.startsWith(ANON_PREFIX)) return { verified: uid !== null, uid }
  if (!uid) throw new HttpError(401, 'Cần đăng nhập lại để xác minh tài khoản.')
  if (claimedUserId !== uid) throw new HttpError(403, 'Danh tính không khớp với tài khoản đang đăng nhập.')
  return { verified: true, uid }
}

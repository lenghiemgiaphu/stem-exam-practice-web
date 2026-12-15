/**
 * Xác minh Firebase ID token (JWT RS256) — LÕI THUẦN, chỉ dùng Web Crypto (crypto.subtle), không thêm gói.
 * Tham chiếu: https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 *
 * Kiểm tra: alg = RS256, có kid, chữ ký hợp lệ với khóa công khai Google, aud = projectId,
 * iss = https://securetoken.google.com/<projectId>, exp chưa hết hạn, iat/auth_time không ở tương lai, sub là chuỗi không rỗng.
 * Không bao giờ ném lỗi: trả về { ok:false, reason } để nơi gọi quyết định (thiếu/sai token → coi là "chưa xác thực").
 */

export interface VerifyOptions {
  projectId: string
  /** Giây kể từ epoch (mặc định: giờ hiện tại). Cho phép test cố định thời gian. */
  now?: number
  /** Lệch đồng hồ cho phép (giây). */
  skewSec?: number
  /** Lấy khóa công khai (JWK) theo kid; null nếu không có. */
  getKey: (kid: string) => Promise<JsonWebKey | null>
}

export type VerifyResult =
  | { ok: true; uid: string; claims: Record<string, unknown> }
  | { ok: false; reason: 'malformed' | 'alg' | 'kid' | 'no-key' | 'signature' | 'aud' | 'iss' | 'expired' | 'future' | 'sub' }

const MAX_TOKEN_LEN = 8192

function b64urlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(input)) return null
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4))
  try {
    const bin = atob(input.replace(/-/g, '+').replace(/_/g, '/') + pad)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

function parseJson(bytes: Uint8Array | null): Record<string, unknown> | null {
  if (!bytes) return null
  try {
    const v = JSON.parse(new TextDecoder().decode(bytes))
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export async function verifyFirebaseIdToken(token: string, opts: VerifyOptions): Promise<VerifyResult> {
  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LEN) return { ok: false, reason: 'malformed' }
  const parts = token.split('.')
  if (parts.length !== 3) return { ok: false, reason: 'malformed' }
  const header = parseJson(b64urlToBytes(parts[0]))
  const payload = parseJson(b64urlToBytes(parts[1]))
  const signature = b64urlToBytes(parts[2])
  if (!header || !payload || !signature || !signature.length) return { ok: false, reason: 'malformed' }
  if (header.alg !== 'RS256') return { ok: false, reason: 'alg' } // chặn alg=none / HS256 (tấn công đổi thuật toán)
  if (typeof header.kid !== 'string' || !header.kid || header.kid.length > 128) return { ok: false, reason: 'kid' }

  const jwk = await opts.getKey(header.kid).catch(() => null)
  if (!jwk) return { ok: false, reason: 'no-key' }
  let valid = false
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature as BufferSource, new TextEncoder().encode(`${parts[0]}.${parts[1]}`))
  } catch {
    valid = false
  }
  if (!valid) return { ok: false, reason: 'signature' }

  const now = opts.now ?? Math.floor(Date.now() / 1000)
  const skew = opts.skewSec ?? 300
  if (payload.aud !== opts.projectId) return { ok: false, reason: 'aud' }
  if (payload.iss !== `https://securetoken.google.com/${opts.projectId}`) return { ok: false, reason: 'iss' }
  if (typeof payload.exp !== 'number' || payload.exp <= now) return { ok: false, reason: 'expired' }
  if (typeof payload.iat !== 'number' || payload.iat > now + skew) return { ok: false, reason: 'future' }
  if (payload.auth_time !== undefined && (typeof payload.auth_time !== 'number' || payload.auth_time > now + skew)) return { ok: false, reason: 'future' }
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return { ok: false, reason: 'sub' }
  return { ok: true, uid: payload.sub, claims: payload }
}

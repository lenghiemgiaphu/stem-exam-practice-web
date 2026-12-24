import { z } from 'zod'
import { getSupabaseAdmin } from '@/lib/supabase/server'
import { assertSameOrigin, dbError, disabledResponse, failure, json, readJson } from '@/lib/analytics/http'
import { enforceRateLimit } from '@/lib/analytics/rate-limit'
import { checkIdentity } from '@/lib/analytics/identity'
import { eraseLearner, type EraseDb } from '@/lib/analytics/erase'
import { userIdSchema } from '@/lib/analytics/schemas'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  /** uid Firebase (bắt buộc kèm token hợp lệ) hoặc đúng dạng anon_<uuid> do trình duyệt này sinh ra. */
  userId: userIdSchema.refine((id) => !id.startsWith('anon_') || /^anon_[0-9a-f-]{36}$/i.test(id)),
  confirm: z.literal(true),
})

/**
 * POST /api/analytics/erase — người học tự xóa toàn bộ dữ liệu thống kê của mình (5 bảng). Trả về số hàng đã xóa làm biên nhận.
 * Không đụng tới Firestore (client xóa qua sync.js), Redis (tự hết hạn) hay bản sao lưu của nhà cung cấp.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const supabase = getSupabaseAdmin()
    if (!supabase) return disabledResponse()

    const body = bodySchema.parse(await readJson(req))
    await checkIdentity(req, body.userId)
    await enforceRateLimit(req, 'erase', body.userId, { ip: 20, user: 5 })

    const result = await eraseLearner(supabase as unknown as EraseDb, body.userId)
    if (!result.ok) throw dbError(`erase/${result.failedTable}`, result.error)
    return json({ ok: true, erasedAt: new Date().toISOString(), deleted: result.deleted })
  } catch (error) {
    return failure('analytics/erase', error)
  }
}

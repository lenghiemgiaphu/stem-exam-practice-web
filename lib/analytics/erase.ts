/**
 * Xóa mọi dữ liệu thống kê của MỘT người học (P9.2). Tách khỏi route để kiểm thử được mà không cần Supabase thật.
 * Thứ tự: bảng con trước, hồ sơ sau cùng → nếu đứt giữa chừng thì gọi lại là xóa nốt được (thao tác lặp lại an toàn).
 */
export const LEARNER_TABLES = ['ai_interactions', 'question_attempts', 'spaced_repetition', 'study_sessions', 'learner_profiles'] as const

type DeleteResult = { count: number | null; error: { message?: string; code?: string } | null }
export interface EraseDb {
  from(table: string): { delete(options: { count: 'exact' }): { eq(column: string, value: string): PromiseLike<DeleteResult> } }
}

export type EraseOutcome =
  | { ok: true; deleted: Record<string, number> }
  | { ok: false; failedTable: string; error: NonNullable<DeleteResult['error']> }

export async function eraseLearner(db: EraseDb, userId: string): Promise<EraseOutcome> {
  if (!userId) throw new Error('eraseLearner: thiếu userId')
  const deleted: Record<string, number> = {}
  for (const table of LEARNER_TABLES) {
    const { count, error } = await db.from(table).delete({ count: 'exact' }).eq('user_id', userId)
    if (error) return { ok: false, failedTable: table, error }
    deleted[table] = count ?? 0
  }
  return { ok: true, deleted }
}

/**
 * Phần THUẦN của engine Đấu trực tiếp (không Redis, không phụ thuộc gói) — test bằng `node --test`.
 * Chế độ mặc định (không bật tùy chọn) PHẢI cho đúng kết quả như công thức gốc:
 *   điểm = đúng ? round(1000·(1 − 0.5·ms/(timeSec·1000))) + min(chuỗi, 5)·50 : 0
 * Các tính năng mới (quyền trợ giúp, đội, reactions) là opt-in và chỉ thêm, không đổi công thức trên.
 */

export const SPEED_BASE = 1000
export const SPEED_DROP = 0.5
export const STREAK_STEP = 50
export const STREAK_CAP = 5

export const POWERUPS = ['double', 'fifty', 'shield'] as const
export type Powerup = (typeof POWERUPS)[number]

export const REACTION_EMOJIS = ['👏', '🔥', '😮', '😂'] as const
export const REACT_GAP_MS = 1500
export const REACT_MAX_PER_QUESTION = 10
export const MAX_TEAMS = 4

/** Điểm tốc độ: trả lời ngay = 1000, hết giờ = 500. */
export function speedPoints(ms: number, timeSec: number): number {
  return Math.round(SPEED_BASE * (1 - SPEED_DROP * (ms / (timeSec * 1000))))
}

/** Thưởng chuỗi: 50 điểm cho mỗi câu đúng liên tiếp trước đó, tối đa 5 câu. */
export function streakBonus(carried: number): number {
  return Math.min(carried, STREAK_CAP) * STREAK_STEP
}

export interface StreakState {
  streak: number
  lastQ: number
  lastCorrect: boolean
  /** Câu liền trước được Khiên giữ chuỗi (vẫn tính là liên tiếp). */
  lastShielded?: boolean
}

/** Chuỗi được mang sang câu `qIndex`: chỉ khi câu liền trước đúng (hoặc được Khiên giữ). */
export function carriedStreak(p: StreakState, qIndex: number): number {
  return (p.lastCorrect || !!p.lastShielded) && p.lastQ === qIndex - 1 ? p.streak : 0
}

export interface ScoreInput {
  correct: boolean
  ms: number
  timeSec: number
  carried: number
  /** Quyền trợ giúp đã kích hoạt cho câu này (máy chủ đã xác nhận). */
  double?: boolean
  shield?: boolean
}

export interface ScoreResult {
  pts: number
  streak: number
  shielded: boolean
}

export function scoreAnswer(i: ScoreInput): ScoreResult {
  const base = i.correct ? speedPoints(i.ms, i.timeSec) + streakBonus(i.carried) : 0
  // "Nhân đôi" chỉ nhân phần điểm khi trả lời đúng.
  const pts = i.correct && i.double ? base * 2 : base
  if (i.correct) return { pts, streak: i.carried + 1, shielded: false }
  // Sai: chuỗi về 0, trừ khi có Khiên (giữ nguyên chuỗi, không +1).
  if (i.shield && i.carried > 0) return { pts: 0, streak: i.carried, shielded: true }
  return { pts: 0, streak: 0, shielded: false }
}

/* ---------------- Quyền trợ giúp 50:50 ---------------- */

/** Chọn 2 đáp án SAI để ẩn. `rand` ∈ [0,1) (truyền Math.random hoặc hàm xác định khi test). Câu chỉ có 2 đáp án → không thể. */
export function pickHidden(correct: string, optionKeys: string[], rand: () => number = Math.random): string[] | null {
  const wrong = optionKeys.filter((k) => k !== correct)
  if (wrong.length < 3) return null
  const pool = [...wrong]
  const out: string[] = []
  while (out.length < 2) out.push(pool.splice(Math.min(pool.length - 1, Math.floor(rand() * pool.length)), 1)[0])
  return out.sort()
}

/* ---------------- Đội ---------------- */

/** Số đội hợp lệ: 0 (tắt) hoặc 2..4. */
export const normalizeTeams = (n: unknown): number => {
  const t = Math.floor(Number(n))
  return Number.isFinite(t) && t >= 2 && t <= MAX_TEAMS ? t : 0
}

/** Đội ít người nhất (hòa → chỉ số nhỏ nhất) — dùng khi người chơi không tự chọn đội. */
export function leastPopulatedTeam(teams: number, members: (number | undefined)[]): number {
  const counts = Array.from({ length: teams }, () => 0)
  for (const t of members) if (typeof t === 'number' && t >= 0 && t < teams) counts[t] += 1
  let best = 0
  for (let i = 1; i < teams; i++) if (counts[i] < counts[best]) best = i
  return best
}

export interface TeamRow {
  team: number
  /** Điểm TRUNG BÌNH của các thành viên (công bằng khi đội lệch số người). */
  score: number
  members: number
  total: number
  rank: number
}

export function teamBoard(players: { team?: number; score: number }[], teams: number): TeamRow[] {
  const rows = Array.from({ length: teams }, (_, team) => ({ team, total: 0, members: 0 }))
  for (const p of players) {
    if (typeof p.team !== 'number' || p.team < 0 || p.team >= teams) continue
    rows[p.team].total += p.score
    rows[p.team].members += 1
  }
  return rows
    .map((r) => ({ ...r, score: r.members ? Math.round(r.total / r.members) : 0 }))
    .sort((a, b) => b.score - a.score || b.members - a.members || a.team - b.team)
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

/* ---------------- Reactions ---------------- */

export interface ReactState {
  /** Mốc thời gian lần gần nhất. */
  at: number
  /** Câu hỏi đang đếm. */
  q: number
  /** Số reaction trong câu `q`. */
  n: number
}

export interface ReactDecision {
  ok: boolean
  reason?: 'too-fast' | 'too-many'
  state: ReactState
}

/** Giới hạn: tối thiểu 1,5 giây giữa hai lần, tối đa 10 lần mỗi câu. Bị từ chối thì KHÔNG đổi trạng thái. */
export function nextReaction(prev: ReactState | null | undefined, now: number, qIndex: number): ReactDecision {
  const sameQ = !!prev && prev.q === qIndex
  const n = sameQ ? prev!.n : 0
  if (prev && now - prev.at < REACT_GAP_MS && now >= prev.at) return { ok: false, reason: 'too-fast', state: prev }
  if (n >= REACT_MAX_PER_QUESTION) return { ok: false, reason: 'too-many', state: prev as ReactState }
  return { ok: true, state: { at: now, q: qIndex, n: n + 1 } }
}

/** Gộp các sự kiện reaction thành [{emoji,count}] (chỉ emoji hợp lệ), theo thứ tự cố định. */
export function tallyReactions(events: { e: string; t: number }[], since: number): { emoji: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const ev of events) {
    if (!ev || typeof ev.t !== 'number' || ev.t <= since || !(REACTION_EMOJIS as readonly string[]).includes(ev.e)) continue
    counts.set(ev.e, (counts.get(ev.e) ?? 0) + 1)
  }
  return REACTION_EMOJIS.filter((e) => counts.has(e)).map((emoji) => ({ emoji, count: counts.get(emoji)! }))
}

/* ---------------- Phiên bản trạng thái (giảm polling) ---------------- */

/**
 * Mã phiên bản gửi cho client: bộ đếm ghi (tăng ở mỗi thay đổi) + cờ theo thời gian — vì câu hỏi tự chuyển sang
 * "reveal" khi hết giờ mà không có lệnh ghi nào, nên qua deadline mã phải đổi một lần.
 */
export function versionToken(counter: number, phase: string, now: number, deadline: number): string {
  const timed = phase === 'question' ? (now >= deadline ? 'r' : 'q') : ''
  return `${Math.max(0, Math.floor(counter) || 0)}${timed}`
}

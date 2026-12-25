import { Redis } from '@upstash/redis'
import { Ratelimit } from '@upstash/ratelimit'
import { z } from 'zod'
import { HttpError } from '@/lib/quiz/errors'
import {
  carriedStreak,
  leastPopulatedTeam,
  nextReaction,
  normalizeTeams,
  pickHidden,
  POWERUPS,
  REACTION_EMOJIS,
  scoreAnswer,
  tallyReactions,
  teamBoard,
  versionToken,
  type Powerup,
  type ReactState,
} from '@/lib/live/scoring'

export const ROOM_TTL_SEC = 6 * 60 * 60
/** Câu trả lời gửi sát giờ còn được nhận thêm chừng này. Đáp án chỉ được công bố SAU khoảng này (P17). */
const ANSWER_GRACE_MS = 1200
const MAX_PLAYERS = 200
const CHOICES = ['A', 'B', 'C', 'D'] as const

type Choice = (typeof CHOICES)[number]
type Phase = 'lobby' | 'question' | 'reveal' | 'finished'

interface Meta {
  code: string
  title: string
  subject: string
  hostToken: string
  timeSec: number
  total: number
  phase: Phase
  qIndex: number
  qStartedAt: number
  createdAt: number
  /** P7·M5: tùy chọn bật khi tạo phòng. Phòng cũ (không có trường này) = mọi thứ tắt. */
  options?: RoomOptions
}

/** Tùy chọn Live nâng cao — tất cả opt-in; mặc định giữ nguyên hành vi cũ. */
export interface RoomOptions {
  /** 0 = tắt; 2..4 = số đội. */
  teams: number
  powerups: boolean
  reactions: boolean
}
const DEFAULT_OPTIONS: RoomOptions = { teams: 0, powerups: false, reactions: false }
const optionsOf = (meta: Meta): RoomOptions => {
  const o = { ...DEFAULT_OPTIONS, ...(meta.options ?? {}) }
  return { teams: normalizeTeams(o.teams), powerups: !!o.powerups, reactions: !!o.reactions }
}

interface StoredQuestion {
  text: string
  /** Câu trắc nghiệm có A–D; câu Đúng/Sai (judge) chỉ có A=Đúng, B=Sai. */
  options: Partial<Record<Choice, string>>
  correct: Choice
  explanation: string
  kind?: 'choice' | 'judge'
}

interface Player {
  name: string
  score: number
  streak: number
  correct: number
  totalMs: number
  joinedAt: number
  lastQ: number
  lastChoice: Choice | null
  lastPts: number
  lastCorrect: boolean
  /** P7·M5: câu liền trước được Khiên giữ chuỗi. */
  lastShielded?: boolean
  /** P17: chuỗi trước khi trả lời câu `lastQ`, để che kết quả khi câu còn mở. */
  prevStreak?: number
  /** P17: câu đầu tiên được trả lời. Vào phòng khi đáp án đã hiện thì phải chờ câu sau. */
  fromQ?: number
  /** P7·M5: đội (0-based) khi phòng bật chế độ đội. */
  team?: number
}

interface StoredAnswer {
  choice: Choice
  ms: number
}

let redisClient: Redis | null = null
export function getRedis() {
  if (redisClient) return redisClient
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new HttpError(503, 'Chưa kết nối Upstash Redis nên chưa thể tạo phòng đấu trực tiếp.')
  redisClient = new Redis({ url, token })
  return redisClient
}

const limiters = new Map<string, Ratelimit>()
export async function enforceLimit(name: string, key: string, requests: number, window: `${number} ${'s' | 'm'}`) {
  let limiter = limiters.get(name)
  if (!limiter) {
    limiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(requests, window),
      prefix: `live:rl:${name}`,
    })
    limiters.set(name, limiter)
  }
  const { success } = await limiter.limit(key)
  if (!success) throw new HttpError(429, 'Bạn thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.')
}

const keys = (code: string) => ({
  meta: `live:${code}:meta`,
  questions: `live:${code}:q`,
  players: `live:${code}:players`,
  answers: (i: number) => `live:${code}:a:${i}`,
  /** Bộ đếm phiên bản: tăng ở mọi thay đổi quan trọng (client gửi ?v= để nhận { unchanged: true }). */
  ver: `live:${code}:ver`,
  /** Quyền trợ giúp đã dùng trong cả trận: field `${pid}:${kind}` → qIndex (hsetnx = nguyên tử, dùng đúng một lần). */
  used: `live:${code}:used`,
  /** Quyền trợ giúp đang có hiệu lực ở câu i: field `${pid}:${kind}` → 1 (hoặc danh sách đáp án bị ẩn với fifty). */
  pu: (i: number) => `live:${code}:pu:${i}`,
  /** Hàng đợi reactions (chỉ host đọc) và trạng thái giới hạn tần suất theo người chơi. */
  react: `live:${code}:rx`,
  reactState: `live:${code}:rxs`,
})

const optionText = z.string().trim().min(1).max(300)
const questionSchema = z
  .object({
    text: z.string().trim().min(1).max(600),
    // P7·M5: client cũ không gửi `kind` → 'choice' (đủ 4 phương án như trước).
    kind: z.enum(['choice', 'judge']).default('choice'),
    options: z.object({ A: optionText, B: optionText, C: optionText.optional(), D: optionText.optional() }),
    correct: z.enum(CHOICES),
    explanation: z.string().trim().max(900).optional().default(''),
  })
  .refine(
    (q) =>
      q.kind === 'judge'
        ? q.options.C === undefined && q.options.D === undefined && (q.correct === 'A' || q.correct === 'B')
        : q.options.C !== undefined && q.options.D !== undefined,
    { message: 'Câu hỏi không hợp lệ.' },
  )

/** Tùy chọn mới đều có .default() để client cũ tạo phòng y như trước. */
const roomOptionsSchema = z
  .object({
    teams: z
      .number()
      .int()
      .min(0)
      .max(4)
      .refine((n) => n !== 1, { message: 'Chế độ đội cần từ 2 đến 4 đội.' })
      .default(0),
    powerups: z.boolean().default(false),
    reactions: z.boolean().default(false),
  })
  .default({ teams: 0, powerups: false, reactions: false })

export const createSchema = z.object({
  title: z.string().trim().min(1).max(80),
  subject: z.string().trim().max(40).default(''),
  timeSec: z.number().int().min(8).max(90),
  questions: z.array(questionSchema).min(1).max(40),
  options: roomOptionsSchema,
})

const cleanName = (raw: string) =>
  raw
    // Ký tự điều khiển, ký tự ẩn và ký tự đảo chiều: dùng để giả tên người khác hoặc tạo tên trống.
    .replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20)

function generateCode() {
  return String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
}

async function loadMeta(code: string) {
  if (!/^\d{6}$/.test(code)) throw new HttpError(404, 'Mã phòng không hợp lệ.')
  const meta = await getRedis().get<Meta>(keys(code).meta)
  if (!meta) throw new HttpError(404, 'Không tìm thấy phòng. Phòng có thể đã hết hạn.')
  return meta
}

function assertHost(meta: Meta, hostToken: string | undefined) {
  if (!hostToken || hostToken !== meta.hostToken) throw new HttpError(403, 'Chỉ người tổ chức mới thực hiện được thao tác này.')
}

/** Thời điểm máy chủ thôi nhận câu trả lời, cũng là lúc sớm nhất được lộ đáp án vì hết giờ. */
const closesAt = (meta: Meta) => meta.qStartedAt + meta.timeSec * 1000 + ANSWER_GRACE_MS

/** Số người được trả lời câu `qIndex`: không tính người vào phòng khi đáp án câu đó đã hiện. */
const eligibleCount = (players: Player[], qIndex: number) => players.filter((p) => (p.fromQ ?? 0) <= qIndex).length

function effectivePhase(meta: Meta, answeredCount: number, playerCount: number, now: number): Phase {
  if (meta.phase !== 'question') return meta.phase
  if (now > closesAt(meta)) return 'reveal'
  if (playerCount > 0 && answeredCount >= playerCount) return 'reveal'
  return 'question'
}

export async function createRoom(input: z.infer<typeof createSchema>) {
  const redis = getRedis()
  const hostToken = crypto.randomUUID()
  const meta = (code: string): Meta => ({
    code,
    title: input.title,
    subject: input.subject,
    hostToken,
    timeSec: input.timeSec,
    total: input.questions.length,
    phase: 'lobby',
    qIndex: -1,
    qStartedAt: 0,
    createdAt: Date.now(),
    options: { teams: normalizeTeams(input.options?.teams), powerups: !!input.options?.powerups, reactions: !!input.options?.reactions },
  })

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateCode()
    const created = await redis.set(keys(code).meta, meta(code), { nx: true, ex: ROOM_TTL_SEC })
    if (!created) continue

    const k = keys(code)
    const entries: Record<string, StoredQuestion> = {}
    input.questions.forEach((q, i) => {
      // Lưu gọn: câu trắc nghiệm giữ nguyên dạng cũ (không thêm trường), câu judge ghi rõ kind.
      entries[String(i)] = q.kind === 'judge' ? ({ ...q, kind: 'judge' } as StoredQuestion) : ({ text: q.text, options: q.options, correct: q.correct, explanation: q.explanation } as StoredQuestion)
    })
    const pipe = redis.pipeline()
    pipe.hset(k.questions, entries)
    pipe.expire(k.questions, ROOM_TTL_SEC)
    await pipe.exec()
    return { code, hostToken }
  }
  throw new HttpError(503, 'Không tạo được mã phòng. Vui lòng thử lại.')
}

/** Tăng bộ đếm phiên bản sau mỗi thay đổi quan trọng. Lỗi ở đây không được làm hỏng thao tác chính. */
async function bump(code: string) {
  try {
    const k = keys(code)
    const pipe = getRedis().pipeline()
    pipe.incr(k.ver)
    pipe.expire(k.ver, ROOM_TTL_SEC)
    await pipe.exec()
  } catch (error) {
    console.error('[live] không tăng được phiên bản', error)
  }
}

export async function joinRoom(code: string, rawName: string, existingPid?: string, requestedTeam?: number) {
  const redis = getRedis()
  const meta = await loadMeta(code)
  if (meta.phase === 'finished') throw new HttpError(409, 'Phòng này đã kết thúc.')
  const k = keys(code)
  const teams = optionsOf(meta).teams

  if (existingPid) {
    const existing = await redis.hget<Player>(k.players, existingPid)
    if (existing) return { pid: existingPid, name: existing.name, ...(teams ? { team: existing.team ?? 0 } : {}) }
  }

  const name = cleanName(rawName)
  if (name.length < 1) throw new HttpError(400, 'Hãy nhập tên hiển thị.')

  const players = (await redis.hgetall<Record<string, Player>>(k.players)) ?? {}
  const list = Object.values(players)
  if (list.length >= MAX_PLAYERS) throw new HttpError(409, 'Phòng đã đủ người.')
  const taken = new Set(list.map((p) => p.name.toLowerCase()))
  let finalName = name
  for (let n = 2; taken.has(finalName.toLowerCase()); n++) finalName = `${name.slice(0, 17)} ${n}`

  // Câu đang mở nhưng mọi người đã trả lời xong thì đáp án đã hiện trên màn hình. Nếu tính người mới vào câu này,
  // câu sẽ mở lại và họ trả lời khi đã biết đáp án.
  const revealed =
    meta.phase === 'question' &&
    effectivePhase(meta, await redis.hlen(k.answers(meta.qIndex)), eligibleCount(list, meta.qIndex), Date.now()) === 'reveal'

  const pid = crypto.randomUUID()
  const player: Player = {
    name: finalName,
    score: 0,
    streak: 0,
    correct: 0,
    totalMs: 0,
    joinedAt: Date.now(),
    lastQ: -1,
    lastChoice: null,
    lastPts: 0,
    lastCorrect: false,
    ...(revealed ? { fromQ: meta.qIndex + 1 } : {}),
  }
  if (teams) {
    // Tự chọn đội hợp lệ thì dùng; nếu không thì tự cân bằng vào đội ít người nhất.
    player.team =
      typeof requestedTeam === 'number' && Number.isInteger(requestedTeam) && requestedTeam >= 0 && requestedTeam < teams
        ? requestedTeam
        : leastPopulatedTeam(teams, list.map((p) => p.team))
  }
  const pipe = redis.pipeline()
  pipe.hset(k.players, { [pid]: player })
  pipe.expire(k.players, ROOM_TTL_SEC)
  await pipe.exec()
  await bump(code)
  return { pid, name: finalName, ...(teams ? { team: player.team } : {}) }
}

/** Đổi đội — chỉ ở sảnh chờ, chỉ khi phòng bật chế độ đội. */
export async function setTeam(code: string, pid: string | undefined, team: number) {
  if (!pid) throw new HttpError(400, 'Thiếu mã người chơi.')
  const redis = getRedis()
  const meta = await loadMeta(code)
  const teams = optionsOf(meta).teams
  if (!teams) throw new HttpError(409, 'Phòng này không bật chế độ đội.')
  if (meta.phase !== 'lobby') throw new HttpError(409, 'Chỉ đổi đội được khi trận chưa bắt đầu.')
  if (!Number.isInteger(team) || team < 0 || team >= teams) throw new HttpError(400, 'Đội không hợp lệ.')
  const k = keys(code)
  const player = await redis.hget<Player>(k.players, pid)
  if (!player) throw new HttpError(404, 'Bạn chưa tham gia phòng này.')
  if (player.team !== team) {
    await redis.hset(k.players, { [pid]: { ...player, team } })
    await bump(code)
  }
  return { ok: true, team }
}

export async function hostAction(code: string, hostToken: string | undefined, action: 'start' | 'next' | 'end') {
  const redis = getRedis()
  const meta = await loadMeta(code)
  assertHost(meta, hostToken)
  const k = keys(code)
  const now = Date.now()

  if (action === 'end') {
    meta.phase = 'finished'
  } else if (action === 'start') {
    if (meta.phase !== 'lobby') throw new HttpError(409, 'Trò chơi đã bắt đầu.')
    const count = await redis.hlen(k.players)
    if (count < 1) throw new HttpError(409, 'Cần ít nhất một người chơi để bắt đầu.')
    meta.phase = 'question'
    meta.qIndex = 0
    meta.qStartedAt = now
  } else {
    if (meta.phase === 'lobby' || meta.phase === 'finished') throw new HttpError(409, 'Không thể chuyển câu lúc này.')
    const [answeredCount, players] = await Promise.all([redis.hlen(k.answers(meta.qIndex)), redis.hgetall<Record<string, Player>>(k.players)])
    const phase = effectivePhase(meta, answeredCount, eligibleCount(Object.values(players ?? {}), meta.qIndex), now)
    if (phase === 'question') {
      meta.phase = 'reveal'
      meta.qStartedAt = Math.min(meta.qStartedAt, now - meta.timeSec * 1000)
    } else if (meta.qIndex + 1 < meta.total) {
      meta.phase = 'question'
      meta.qIndex += 1
      meta.qStartedAt = now
    } else {
      meta.phase = 'finished'
    }
  }
  await redis.set(k.meta, meta, { ex: ROOM_TTL_SEC })
  await bump(code)
  return { ok: true }
}

export async function submitAnswer(code: string, pid: string | undefined, choice: string) {
  if (!pid) throw new HttpError(400, 'Thiếu mã người chơi.')
  if (!CHOICES.includes(choice as Choice)) throw new HttpError(400, 'Đáp án không hợp lệ.')
  const redis = getRedis()
  const meta = await loadMeta(code)
  const k = keys(code)
  const now = Date.now()
  const opts = optionsOf(meta)

  if (meta.phase !== 'question') throw new HttpError(409, 'Câu hỏi đã đóng.')
  if (now > closesAt(meta)) throw new HttpError(409, 'Đã hết giờ cho câu này.')

  const puFields = [`${pid}:double`, `${pid}:fifty`, `${pid}:shield`]
  const [player, question, pu] = await Promise.all([
    redis.hget<Player>(k.players, pid),
    redis.hget<StoredQuestion>(k.questions, String(meta.qIndex)),
    opts.powerups ? redis.hmget<Record<string, unknown>>(k.pu(meta.qIndex), ...puFields) : Promise.resolve(null),
  ])
  if (!player) throw new HttpError(404, 'Bạn chưa tham gia phòng này.')
  if ((player.fromQ ?? 0) > meta.qIndex) throw new HttpError(409, 'Bạn vào khi đáp án câu này đã hiện. Hãy chờ câu tiếp theo.')
  if (!question) throw new HttpError(500, 'Không tải được câu hỏi.')
  // Kiểm tra TRƯỚC khi ghi nhận: câu Đúng/Sai chỉ có A, B; đáp án bị 50:50 loại thì không chọn được.
  if (!Object.prototype.hasOwnProperty.call(question.options, choice)) throw new HttpError(400, 'Đáp án không hợp lệ.')
  const hidden = pu?.[`${pid}:fifty`]
  if (Array.isArray(hidden) && hidden.includes(choice)) throw new HttpError(400, 'Đáp án này đã bị loại bởi 50:50.')

  const ms = Math.max(0, Math.min(now - meta.qStartedAt, meta.timeSec * 1000))
  const first = await redis.hsetnx(k.answers(meta.qIndex), pid, { choice: choice as Choice, ms } satisfies StoredAnswer)
  if (!first) throw new HttpError(409, 'Bạn đã trả lời câu này rồi.')
  await redis.expire(k.answers(meta.qIndex), ROOM_TTL_SEC)

  const correct = question.correct === choice
  const carried = carriedStreak(player, meta.qIndex)
  const result = scoreAnswer({
    correct,
    ms,
    timeSec: meta.timeSec,
    carried,
    double: !!pu?.[`${pid}:double`],
    shield: !!pu?.[`${pid}:shield`],
  })

  const updated: Player = {
    ...player,
    score: player.score + result.pts,
    streak: result.streak,
    correct: player.correct + (correct ? 1 : 0),
    totalMs: player.totalMs + ms,
    lastQ: meta.qIndex,
    lastChoice: choice as Choice,
    lastPts: result.pts,
    lastCorrect: correct,
    lastShielded: result.shielded,
    prevStreak: carried,
  }
  await redis.hset(k.players, { [pid]: updated })
  await bump(code)
  return { ok: true }
}

/**
 * Kích hoạt quyền trợ giúp cho CÂU HIỆN TẠI (trước khi trả lời). Máy chủ quyết định mọi thứ:
 *  - mỗi người 1 lần/loại/trận (hsetnx nguyên tử trên `used`); gọi lại cho cùng câu là idempotent (không tốn thêm);
 *  - fifty: máy chủ chọn 2 đáp án sai và chỉ trả riêng cho người đó (me.hidden), không lộ qua trạng thái chung;
 *  - double/shield: được áp dụng khi chấm điểm ở submitAnswer.
 */
export async function usePowerup(code: string, pid: string | undefined, kind: string) {
  if (!pid) throw new HttpError(400, 'Thiếu mã người chơi.')
  if (!(POWERUPS as readonly string[]).includes(kind)) throw new HttpError(400, 'Quyền trợ giúp không hợp lệ.')
  const power = kind as Powerup
  const redis = getRedis()
  const meta = await loadMeta(code)
  if (!optionsOf(meta).powerups) throw new HttpError(409, 'Phòng này không bật quyền trợ giúp.')
  const now = Date.now()
  if (meta.phase !== 'question') throw new HttpError(409, 'Chỉ dùng được khi câu hỏi đang mở.')
  if (now > meta.qStartedAt + meta.timeSec * 1000) throw new HttpError(409, 'Đã hết giờ cho câu này.')
  const k = keys(code)
  const q = meta.qIndex
  const field = `${pid}:${power}`

  const [player, answered, existing] = await Promise.all([
    redis.hget<Player>(k.players, pid),
    redis.hexists(k.answers(q), pid),
    redis.hget<unknown>(k.pu(q), field),
  ])
  if (!player) throw new HttpError(404, 'Bạn chưa tham gia phòng này.')
  if ((player.fromQ ?? 0) > q) throw new HttpError(409, 'Bạn vào khi đáp án câu này đã hiện. Hãy chờ câu tiếp theo.')
  if (existing != null) return { ok: true, already: true, ...(power === 'fifty' && Array.isArray(existing) ? { hidden: existing as string[] } : {}) }
  if (answered) throw new HttpError(409, 'Bạn đã trả lời câu này nên không dùng được quyền trợ giúp nữa.')

  let hiddenChoices: string[] | null = null
  if (power === 'fifty') {
    const question = await redis.hget<StoredQuestion>(k.questions, String(q))
    if (!question) throw new HttpError(500, 'Không tải được câu hỏi.')
    hiddenChoices = pickHidden(question.correct, Object.keys(question.options))
    if (!hiddenChoices) throw new HttpError(409, 'Câu Đúng/Sai không dùng được 50:50.') // chưa tiêu quyền
  }

  const claimed = await redis.hsetnx(k.used, field, q)
  if (!claimed) {
    // Hai yêu cầu song song cho cùng câu: yêu cầu đến sau coi như đã xong (idempotent). Khác câu → đã dùng rồi.
    const usedOn = await redis.hget<number>(k.used, field)
    if (usedOn === q) {
      const v = await redis.hget<unknown>(k.pu(q), field)
      return { ok: true, already: true, ...(power === 'fifty' && Array.isArray(v) ? { hidden: v as string[] } : {}) }
    }
    throw new HttpError(409, 'Bạn đã dùng quyền trợ giúp này trong trận rồi.')
  }
  const pipe = redis.pipeline()
  pipe.hset(k.pu(q), { [field]: hiddenChoices ?? 1 })
  pipe.expire(k.pu(q), ROOM_TTL_SEC)
  pipe.expire(k.used, ROOM_TTL_SEC)
  await pipe.exec()
  await bump(code)
  return { ok: true, ...(hiddenChoices ? { hidden: hiddenChoices } : {}) }
}

/** Gửi cảm xúc nổi (4 emoji cố định, không có văn bản tự do). Giới hạn: 1 lần/1,5 giây, tối đa 10 lần mỗi câu. */
export async function sendReaction(code: string, pid: string | undefined, emoji: string) {
  if (!pid) throw new HttpError(400, 'Thiếu mã người chơi.')
  if (!(REACTION_EMOJIS as readonly string[]).includes(emoji)) throw new HttpError(400, 'Cảm xúc không hợp lệ.')
  const redis = getRedis()
  const meta = await loadMeta(code)
  if (!optionsOf(meta).reactions) throw new HttpError(409, 'Phòng này không bật cảm xúc.')
  if (meta.phase !== 'question' && meta.phase !== 'reveal') throw new HttpError(409, 'Chưa gửi cảm xúc được lúc này.')
  const k = keys(code)
  const prev = await redis.hget<ReactState>(k.reactState, pid)
  if (prev == null && !(await redis.hexists(k.players, pid))) throw new HttpError(404, 'Bạn chưa tham gia phòng này.')
  const now = Date.now()
  const d = nextReaction(prev, now, meta.qIndex)
  if (!d.ok) throw new HttpError(429, d.reason === 'too-fast' ? 'Bạn gửi hơi nhanh, đợi một chút nhé.' : 'Bạn đã gửi đủ cảm xúc cho câu này.')
  const pipe = redis.pipeline()
  pipe.hset(k.reactState, { [pid]: d.state })
  pipe.expire(k.reactState, ROOM_TTL_SEC)
  pipe.rpush(k.react, { e: emoji, t: now })
  pipe.ltrim(k.react, -200, -1)
  pipe.expire(k.react, 600)
  await pipe.exec()
  return { ok: true }
}

const rankPlayers = (entries: [string, Player][]) =>
  [...entries].sort(([, a], [, b]) => b.score - a.score || a.totalMs - b.totalMs || a.joinedAt - b.joinedAt)

async function readReactions(code: string, since: number) {
  const events = (await getRedis().lrange<{ e: string; t: number }>(keys(code).react, -100, -1)) ?? []
  return tallyReactions(events, since)
}

export async function getState(code: string, opts: { pid?: string; hostToken?: string; v?: string; since?: number }) {
  const redis = getRedis()
  const k = keys(code)
  const now = Date.now()

  let meta: Meta
  let counter = 0
  if (opts.v && (opts.pid || opts.hostToken)) {
    // Một vòng mạng lấy cả meta lẫn bộ đếm; nếu không đổi thì trả {unchanged:true} rất nhỏ (không tải danh sách người chơi).
    if (!/^\d{6}$/.test(code)) throw new HttpError(404, 'Mã phòng không hợp lệ.')
    const [m, ver] = await redis.pipeline().get(k.meta).get(k.ver).exec<[Meta | null, number | null]>()
    if (!m) throw new HttpError(404, 'Không tìm thấy phòng. Phòng có thể đã hết hạn.')
    meta = m
    counter = Number(ver) || 0
    const token0 = versionToken(counter, meta.phase, now, closesAt(meta) + 1)
    if (token0 === opts.v) {
      const hostSide = !!opts.hostToken && opts.hostToken === meta.hostToken
      const o = optionsOf(meta)
      const extra = hostSide && o.reactions ? { reactions: await readReactions(code, opts.since ?? 0), reactionsAt: now } : {}
      return { unchanged: true as const, serverNow: now, version: token0, ...extra }
    }
  } else {
    meta = await loadMeta(code)
  }
  const options = optionsOf(meta)
  const isHost = !!opts.hostToken && opts.hostToken === meta.hostToken
  const inGame = meta.phase === 'question' || meta.phase === 'reveal'
  const puFields = opts.pid ? [`${opts.pid}:double`, `${opts.pid}:fifty`, `${opts.pid}:shield`] : []

  const pipe = redis.pipeline()
  pipe.hgetall(k.players) // 0
  pipe.get(k.ver) // 1
  if (inGame) {
    pipe.hgetall(k.answers(meta.qIndex)) // 2
    pipe.hget(k.questions, String(meta.qIndex)) // 3
  }
  const wantPu = !!opts.pid && options.powerups
  if (wantPu) {
    pipe.hmget(k.used, ...puFields)
    if (inGame) pipe.hmget(k.pu(meta.qIndex), ...puFields)
  }
  const results = await pipe.exec<unknown[]>()
  let at = 2
  const players = (results[0] as Record<string, Player> | null) ?? {}
  counter = Number(results[1]) || 0
  const answers = inGame ? ((results[at++] as Record<string, StoredAnswer> | null) ?? {}) : {}
  const question = inGame ? (results[at++] as StoredQuestion | null) : null
  const usedMap = wantPu ? (results[at++] as Record<string, unknown> | null) : null
  const puMap = wantPu && inGame ? (results[at++] as Record<string, unknown> | null) : null

  const phase = effectivePhase(meta, Object.keys(answers).length, eligibleCount(Object.values(players), meta.qIndex), now)
  // Câu còn mở: trả điểm/chuỗi như TRƯỚC câu này. Nếu không, một tài khoản phụ trả lời thử là biết ngay đúng hay sai.
  const entries = Object.entries(players).map(([id, p]): [string, Player] =>
    phase === 'question' && p.lastQ === meta.qIndex
      ? [id, { ...p, score: p.score - p.lastPts, correct: p.correct - (p.lastCorrect ? 1 : 0), streak: p.prevStreak ?? 0, totalMs: p.totalMs - (answers[id]?.ms ?? 0), lastPts: 0, lastCorrect: false, lastShielded: false }]
      : [id, p],
  )
  const ranked = rankPlayers(entries)
  const rankOf = new Map(ranked.map(([id], i) => [id, i + 1]))
  const mePlayer = entries.find(([id]) => id === opts.pid)?.[1]
  /** Người ngoài (chỉ biết mã 6 số) không được xem tên học sinh, câu hỏi hay bảng điểm. */
  const member = isHost || !!mePlayer
  const deadline = meta.qStartedAt + meta.timeSec * 1000

  const base = {
    code: meta.code,
    title: meta.title,
    subject: meta.subject,
    phase,
    total: meta.total,
    timeSec: meta.timeSec,
    qIndex: meta.qIndex,
    serverNow: now,
    startedAt: meta.qStartedAt,
    deadline,
    playerCount: entries.length,
    answeredCount: Object.keys(answers).length,
    version: versionToken(counter, meta.phase, now, closesAt(meta) + 1),
    options,
  }

  const lobbySorted = member && phase === 'lobby' ? [...entries].sort(([, a], [, b]) => a.joinedAt - b.joinedAt) : undefined
  const lobbyNames = lobbySorted?.map(([, p]) => p.name)
  const roster = lobbySorted && options.teams ? lobbySorted.map(([id, p]) => ({ name: p.name, team: p.team ?? 0, me: id === opts.pid })) : undefined

  const leaderboard = (member && (phase === 'reveal' || phase === 'finished') ? ranked : [])
    .slice(0, phase === 'finished' ? 20 : 8)
    .map(([id, p], i) => ({
      rank: i + 1,
      name: p.name,
      score: p.score,
      streak: p.lastQ === meta.qIndex ? p.streak : 0,
      gained: p.lastQ === meta.qIndex ? p.lastPts : 0,
      me: id === opts.pid,
      ...(options.teams ? { team: p.team ?? 0 } : {}),
    }))

  const showQuestion = member && question && (phase === 'question' || phase === 'reveal')
  const reveal = phase === 'reveal' && question
  const counts: Partial<Record<Choice, number>> = {}
  if (question) for (const key of Object.keys(question.options)) counts[key as Choice] = 0
  if (reveal) Object.values(answers).forEach((a) => (counts[a.choice] = (counts[a.choice] ?? 0) + 1))

  const myAnswer = mePlayer ? answers[opts.pid as string] : undefined
  const me = mePlayer
    ? {
        name: mePlayer.name,
        score: mePlayer.score,
        rank: rankOf.get(opts.pid as string) ?? 0,
        correct: mePlayer.correct,
        streak: mePlayer.lastQ >= meta.qIndex - 1 ? mePlayer.streak : 0,
        answered: !!myAnswer,
        choice: myAnswer?.choice ?? null,
        gained: mePlayer.lastQ === meta.qIndex ? mePlayer.lastPts : 0,
        wasCorrect: mePlayer.lastQ === meta.qIndex ? mePlayer.lastCorrect : false,
        totalMs: mePlayer.totalMs,
        ...(options.teams ? { team: mePlayer.team ?? 0 } : {}),
        ...(options.powerups
          ? {
              shielded: mePlayer.lastQ === meta.qIndex ? !!mePlayer.lastShielded : false,
              // Chỉ trả cho CHÍNH người chơi này (pid bí mật) — không có trong trạng thái chung/host.
              used: {
                double: usedMap?.[`${opts.pid}:double`] != null,
                fifty: usedMap?.[`${opts.pid}:fifty`] != null,
                shield: usedMap?.[`${opts.pid}:shield`] != null,
              },
              armed: { double: puMap?.[`${opts.pid}:double`] != null, shield: puMap?.[`${opts.pid}:shield`] != null },
              hidden: phase === 'question' && Array.isArray(puMap?.[`${opts.pid}:fifty`]) ? (puMap?.[`${opts.pid}:fifty`] as string[]) : [],
            }
          : {}),
      }
    : null

  const reactions = isHost && options.reactions ? { reactions: await readReactions(code, opts.since ?? 0), reactionsAt: now } : {}

  return {
    ...base,
    isHost,
    names: lobbyNames,
    ...(roster ? { roster } : {}),
    ...(member && options.teams ? { teamBoard: teamBoard(entries.map(([, p]) => ({ team: p.team, score: p.score })), options.teams) } : {}),
    leaderboard,
    question: showQuestion
      ? {
          text: question.text,
          options: question.options,
          kind: question.kind ?? 'choice',
          ...(reveal ? { correct: question.correct, explanation: question.explanation, counts } : {}),
        }
      : null,
    me,
    ...reactions,
  }
}

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { assertSameOrigin, clientIp, readBytes } from '@/lib/analytics/http'
import { HttpError } from '@/lib/quiz/errors'
import { createRoom, createSchema, enforceLimit, getState, hostAction, joinRoom, sendReaction, setTeam, submitAnswer, usePowerup } from '@/lib/live/engine'
import { POWERUPS } from '@/lib/live/scoring'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
// 40 câu × (câu hỏi 600 + 4 phương án × 300 + giải thích 900) ≈ 112 KB; chừa dư cho ký tự thoát JSON.
const MAX_BODY_BYTES = 600_000 // tiếng Việt tới 3 byte mỗi ký tự

const codeSchema = z.string().regex(/^\d{6}$/)
/** Mã người chơi và mã điều khiển đều do máy chủ sinh (crypto.randomUUID). */
const tokenSchema = z.uuid()

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create') }).extend(createSchema.shape),
  z.object({ action: z.literal('join'), code: codeSchema, name: z.string().max(60), pid: tokenSchema.optional().catch(undefined), team: z.number().int().min(0).max(3).optional() }),
  z.object({ action: z.enum(['start', 'next', 'end']), code: codeSchema, hostToken: tokenSchema }),
  z.object({ action: z.literal('answer'), code: codeSchema, pid: tokenSchema, choice: z.string().max(2) }),
  // P7·M5 — các hành động mới (opt-in theo tùy chọn phòng; client cũ không gửi).
  z.object({ action: z.literal('powerup'), code: codeSchema, pid: tokenSchema, kind: z.enum(POWERUPS) }),
  z.object({ action: z.literal('react'), code: codeSchema, pid: tokenSchema, emoji: z.string().max(8) }),
  z.object({ action: z.literal('team'), code: codeSchema, pid: tokenSchema, team: z.number().int().min(0).max(3) }),
])

const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, { ...init, headers: { ...NO_STORE, ...init?.headers } })

function failure(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, { status: error.status })
  if (error instanceof z.ZodError) return json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 })
  console.error('[live] unexpected error', error)
  return json({ error: 'Đã xảy ra lỗi máy chủ. Vui lòng thử lại.' }, { status: 500 })
}

/** Đọc thân JSON có giới hạn kích thước; JSON hỏng là lỗi 400 của người gửi, không phải lỗi máy chủ. */
async function readBody(req: Request): Promise<unknown> {
  const raw = new TextDecoder().decode(await readBytes(req, MAX_BODY_BYTES))
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ.')
  }
}

/**
 * Mã phòng chỉ có 6 số nên dò được. Chỉ đếm người KHÔNG ở trong phòng (hoặc hỏi phòng không có thật): 60 lần / phút / IP.
 * Trúng phòng thật cũng bị đếm và chặn như trượt. Người chơi và người tổ chức không bị tính, kể cả khi chung IP Wi-Fi.
 */
const limitOutsider = (req: Request) => enforceLimit('outsider', clientIp(req), 60, '1 m')

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const code = codeSchema.parse(searchParams.get('code') ?? '')
    // ?v= (mã phiên bản lần trước) → nếu không có gì mới, trả {unchanged:true, serverNow} rất nhỏ. ?since= (ms) cho host nhận reactions.
    const v = (searchParams.get('v') ?? '').slice(0, 24)
    const sinceRaw = Number(searchParams.get('since'))
    // Hai mã này là bí mật nên client gửi bằng header (URL bị ghi vào nhật ký truy cập). Vẫn nhận ?pid=/?host= cho client cũ còn trong cache.
    const state = await getState(code, {
      pid: req.headers.get('x-live-pid') ?? searchParams.get('pid') ?? undefined,
      hostToken: req.headers.get('x-live-host') ?? searchParams.get('host') ?? undefined,
      v: /^\d+[qr]?$/.test(v) ? v : undefined,
      since: Number.isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : undefined,
    }).catch(async (error) => {
      if (error instanceof HttpError && error.status === 404) await limitOutsider(req)
      throw error
    })
    if (!('unchanged' in state) && !state.isHost && !state.me) await limitOutsider(req)
    return json(state)
  } catch (error) {
    if (error instanceof z.ZodError) return json({ error: 'Mã phòng không hợp lệ.' }, { status: 404 })
    return failure(error)
  }
}

/**
 * Giới hạn tốc độ theo từng hành động (Upstash Ratelimit, cửa sổ trượt):
 *  - create : 8 / phút / IP                (tạo phòng tốn tài nguyên nhất)
 *  - join   : 200 / phút / IP  và  300 / phút / phòng
 *             — cả một lớp (tới 200 học sinh) thường dùng CHUNG một IP Wi-Fi nên không thể đặt ngưỡng IP thấp;
 *               ngưỡng IP vẫn đủ chặn việc dò mã phòng 6 số hàng loạt.
 *  - answer : 20 / 10 giây / người chơi    (không giới hạn theo IP vì cả lớp trả lời cùng lúc)
 *  - start | next | end : 30 / 10 giây / phòng + mã điều khiển (tính theo phòng thì người chơi gửi mã sai cũng khóa được nút của giáo viên)
 *  - powerup / team : 10 / 10 giây / người chơi;  react : 12 / 10 giây / người chơi (ngoài ra engine giới hạn 1 lần/1,5 giây và 10 lần/câu)
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req)
    const body = actionSchema.parse(await readBody(req))
    const ip = clientIp(req)

    switch (body.action) {
      case 'create': {
        await enforceLimit('create', ip, 8, '1 m')
        const { action: _action, ...input } = body
        return json(await createRoom(input))
      }
      case 'join':
        await enforceLimit('join-ip', ip, 200, '1 m')
        await enforceLimit('join-room', body.code, 300, '1 m')
        return json(await joinRoom(body.code, body.name, body.pid, body.team))
      case 'answer':
        await enforceLimit('answer', body.pid, 20, '10 s')
        return json(await submitAnswer(body.code, body.pid, body.choice))
      case 'powerup':
        await enforceLimit('powerup', body.pid, 10, '10 s')
        return json(await usePowerup(body.code, body.pid, body.kind))
      case 'react':
        await enforceLimit('react', body.pid, 12, '10 s')
        return json(await sendReaction(body.code, body.pid, body.emoji))
      case 'team':
        await enforceLimit('team', body.pid, 10, '10 s')
        return json(await setTeam(body.code, body.pid, body.team))
      default:
        await enforceLimit('host', `${body.code}:${body.hostToken}`, 30, '10 s')
        return json(await hostAction(body.code, body.hostToken, body.action))
    }
  } catch (error) {
    return failure(error)
  }
}

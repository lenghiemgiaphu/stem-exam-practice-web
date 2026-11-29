'use client'

import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useActive, usePrefersReduced } from './hooks'
import { Leaderboard } from './leaderboard'
import { appHref } from '@/lib/app-href'

// Mã phòng chỉ để minh họa (hằng số, không phải phòng thật).
const CODES = ['482913', '207584', '615339']

function Digit({ d, delay }: { d: string; delay: number }) {
  const reduced = usePrefersReduced()
  return (
    <span className="ln-digit">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={d}
          initial={reduced ? false : { rotateX: -90, opacity: 0, y: -10 }}
          animate={{ rotateX: 0, opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { rotateX: 90, opacity: 0, y: 10 }}
          transition={{ duration: 0.42, delay, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ display: 'inline-block', transformOrigin: '50% 50%' }}
        >
          {d}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function RoomCode() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!active || reduced) return
    const id = setInterval(() => setI((v) => (v + 1) % CODES.length), 3200)
    return () => clearInterval(id)
  }, [active, reduced])
  const code = CODES[i]
  return (
    <div ref={ref}>
      <div className="ln-code" role="img" aria-label="Ví dụ mã phòng gồm 6 chữ số (minh họa)">
        {code.split('').map((d, k) => (
          <span key={k} style={{ display: 'contents' }}>
            {k === 3 && <span className="ln-code-gap" aria-hidden="true" />}
            <Digit d={d} delay={k * 0.05} />
          </span>
        ))}
      </div>
    </div>
  )
}

// QR minh họa: ma trận 21×21 sinh từ hằng số (không quét được).
function FakeQr() {
  const cells = useMemo(() => {
    const n = 21
    let seed = 20240611
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
    const g: boolean[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() > 0.52))
    const finder = (ox: number, oy: number) => {
      for (let y = -1; y <= 7; y++)
        for (let x = -1; x <= 7; x++) {
          const X = ox + x, Y = oy + y
          if (X < 0 || Y < 0 || X >= n || Y >= n) continue
          const edge = x === 0 || x === 6 || y === 0 || y === 6
          const core = x >= 2 && x <= 4 && y >= 2 && y <= 4
          g[Y][X] = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (edge || core)
        }
    }
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7)
    return g
  }, [])
  return (
    <div className="ln-qr" style={{ width: 96 }} role="img" aria-label="Hình QR minh họa">
      <svg viewBox="0 0 21 21" width="100%" shapeRendering="crispEdges" aria-hidden="true">
        {cells.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0B1020" /> : null)))}
      </svg>
      <span style={{ display: 'block', marginTop: 4, textAlign: 'center', fontSize: 9, fontWeight: 700, color: '#475569' }}>Dữ liệu minh họa</span>
    </div>
  )
}

function JoinForm() {
  const [val, setVal] = useState('')
  const [err, setErr] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(val)) {
      setErr('Mã phòng gồm đúng 6 chữ số.')
      return
    }
    window.location.href = appHref(`live/join/${val}`)
  }
  return (
    <form onSubmit={submit} noValidate aria-label="Nhập mã phòng để tham gia">
      <div className="ln-join">
        <label htmlFor="join-code" className="ln-sr">Mã phòng 6 chữ số</label>
        <input
          id="join-code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          placeholder="000000"
          value={val}
          aria-invalid={!!err}
          aria-describedby="join-err"
          onChange={(e) => {
            setVal(e.target.value.replace(/\D/g, '').slice(0, 6))
            setErr('')
          }}
        />
        <button type="submit" className="ln-btn ln-btn-primary ln-btn-lg">
          Vào phòng
        </button>
      </div>
      <p id="join-err" className="ln-err" role="alert">
        {err}
      </p>
    </form>
  )
}

function Phone({ pick, who }: { pick: number; who: string }) {
  const shapes = ['▲', '◆', '●', '■']
  return (
    <div className="ln-phone" aria-hidden="true">
      <div className="ln-phone-top">
        <span>{who}</span>
        <span className="ln-mono">Câu 3/10</span>
      </div>
      <div style={{ marginTop: '.6rem', borderRadius: 10, background: 'rgba(255,255,255,.07)', padding: '.5rem', fontSize: '.7rem', lineHeight: 1.4 }}>Chọn đáp án đúng trước khi hết giờ!</div>
      <div className="ln-tiles">
        {shapes.map((s, i) => (
          <span key={s} className={`t${i + 1}`} data-pick={i === pick || undefined}>
            {s}
          </span>
        ))}
      </div>
    </div>
  )
}

export function Arena() {
  return (
    <section id="dau-truc-tiep" className="ln-arena ln-section" aria-labelledby="arena-title">
      <div className="ln-wrap ln-arena-grid">
        <div>
          <p className="ln-eyebrow">Đấu trực tiếp</p>
          <h2 id="arena-title" className="ln-h2">
            Cả lớp cùng vào một phòng
          </h2>
          <p className="ln-lead">Giáo viên tạo phòng và chia sẻ mã 6 số. Học sinh nhập mã trên điện thoại, trả lời càng nhanh càng đúng thì điểm càng cao. Mỗi phòng tối đa 200 người.</p>
          <div style={{ marginTop: '1.75rem' }}>
            <RoomCode />
          </div>
          <JoinForm />
        </div>
        <div className="ln-phones">
          <Phone pick={1} who="Minh Anh" />
          <div style={{ display: 'grid', gap: '1rem', alignContent: 'start', marginTop: '3rem' }}>
            <div className="ln-phone" style={{ marginTop: 0 }}>
              <div className="ln-phone-top" aria-hidden="true"><span>Bảng xếp hạng</span></div>
              <Leaderboard count={4} dark />
            </div>
            <FakeQr />
          </div>
        </div>
      </div>
    </section>
  )
}

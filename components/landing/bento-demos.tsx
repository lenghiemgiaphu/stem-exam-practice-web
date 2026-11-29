'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import { useActive, usePrefersReduced } from './hooks'
import { Leaderboard } from './leaderboard'

/* a) Quiz AI: PDF/Word/PPT/YouTube bay vào ngôi sao rồi hiện thẻ câu hỏi */
function QuizAiDemo() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [phase, setPhase] = useState<0 | 1 | 2>(reduced ? 2 : 0)
  const [cycle, setCycle] = useState(0)
  useEffect(() => {
    if (reduced) {
      setPhase(2)
      return
    }
    if (!active) return
    setPhase(0)
    const t1 = setTimeout(() => setPhase(1), 1400)
    const t2 = setTimeout(() => setPhase(2), 2200)
    const t3 = setTimeout(() => setCycle((c) => c + 1), 7000)
    return () => [t1, t2, t3].forEach(clearTimeout)
  }, [active, cycle, reduced])
  const SRC = [
    { l: 'PDF', x: -38, y: -30 },
    { l: 'DOC', x: 38, y: -30 },
    { l: 'PPT', x: -38, y: 34 },
    { l: '▶', x: 38, y: 34 },
  ]
  return (
    <div ref={ref} className="ln-demo" aria-hidden="true" style={{ minHeight: '13rem' }}>
      <AnimatePresence mode="wait">
        {phase < 2 ? (
          <motion.div key="in" exit={{ opacity: 0, scale: 0.8 }} style={{ position: 'relative', width: '100%', height: '100%', minHeight: '13rem' }}>
            {SRC.map((s, i) => (
              <motion.span
                key={s.l}
                className="ln-src"
                style={{ left: '50%', top: '50%', marginLeft: '-1.3rem', marginTop: '-1.3rem' }}
                initial={{ x: `${s.x * 2.4}%`, y: `${s.y * 2.4}%`, opacity: 0 }}
                animate={phase === 0 ? { x: `${s.x * 2.4}%`, y: `${s.y * 2.4}%`, opacity: 1 } : { x: 0, y: 0, opacity: 0, scale: 0.4 }}
                transition={{ duration: phase === 0 ? 0.5 : 0.7, delay: phase === 0 ? i * 0.12 : i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {s.l}
              </motion.span>
            ))}
            <span className="ln-star" style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: '-1.6rem', marginTop: '-1.6rem' }}>
              <Sparkles size={22} />
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="out"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ width: '82%', borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', padding: '.85rem', boxShadow: 'var(--shadow-2)', fontSize: '.82rem' }}
          >
            <b style={{ display: 'block', marginBottom: '.5rem' }}>Câu 1. Đơn vị của lực trong hệ SI là gì?</b>
            {['A. Jun (J)', 'B. Niutơn (N)', 'C. Oát (W)'].map((o, i) => (
              <div key={o} style={{ marginTop: '.3rem', borderRadius: 10, border: `1.5px solid ${i === 1 ? '#10B981' : 'var(--line)'}`, background: i === 1 ? 'color-mix(in srgb, #10B981 14%, var(--surface))' : 'transparent', padding: '.3rem .6rem', fontWeight: 600 }}>
                {o}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* c) Radar 5 môn vẽ dần */
function RadarDemo() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (active) setSeen(true)
  }, [active])
  const labels = ['Toán', 'Lý', 'Hóa', 'Sinh', 'Anh']
  const vals = [0.82, 0.68, 0.55, 0.74, 0.9] // dữ liệu minh họa
  const cx = 100,
    cy = 96,
    R = 70
  const pt = (i: number, k: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5
    return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k] as const
  }
  const poly = (k: number | number[]) =>
    labels.map((_, i) => pt(i, Array.isArray(k) ? k[i] : k).map((n) => n.toFixed(1)).join(',')).join(' ')
  const d = 'M' + vals.map((v, i) => pt(i, v).map((n) => n.toFixed(1)).join(',')).join(' L') + ' Z'
  return (
    <div ref={ref} className="ln-demo" aria-hidden="true">
      <svg viewBox="0 0 200 190" width="100%" style={{ maxWidth: 220 }}>
        {[0.33, 0.66, 1].map((k) => (
          <polygon key={k} points={poly(k)} fill="none" stroke="var(--line)" strokeWidth="1" />
        ))}
        {labels.map((l, i) => {
          const [x, y] = pt(i, 1.2)
          return (
            <text key={l} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fontWeight="700" fill="var(--muted)">
              {l}
            </text>
          )
        })}
        <motion.path
          d={d}
          fill="rgba(99,102,241,.22)"
          stroke="#6366F1"
          strokeWidth="2.2"
          strokeLinejoin="round"
          initial={reduced ? false : { pathLength: 0, fillOpacity: 0 }}
          animate={seen || reduced ? { pathLength: 1, fillOpacity: 1 } : { pathLength: 0, fillOpacity: 0 }}
          transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
    </div>
  )
}

/* d) Lưới 7×5 sáng dần như heatmap */
const HEAT = [0, 1, 2, 0, 3, 2, 1, 1, 3, 0, 2, 3, 3, 1, 0, 2, 3, 1, 3, 2, 2, 3, 3, 0, 3, 3, 2, 1, 3, 3, 3, 2, 3, 3, 3] // 35 ô, cố định
const HEAT_COL = ['', 'rgba(99,102,241,.28)', 'rgba(99,102,241,.58)', '#4F46E5']
function HeatDemo() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (active) setSeen(true)
  }, [active])
  return (
    <div ref={ref} className="ln-demo" aria-hidden="true">
      <div className="ln-heat">
        {HEAT.map((v, i) => (
          <motion.i
            key={i}
            initial={reduced ? false : { scale: 0.6, opacity: 0.4 }}
            animate={seen || reduced ? { scale: 1, opacity: 1, backgroundColor: v ? HEAT_COL[v] : undefined } : {}}
            transition={{ delay: reduced ? 0 : i * 0.035, duration: 0.4 }}
          />
        ))}
      </div>
    </div>
  )
}

/* e) Chồng thẻ xáo trộn */
const CARDS = [
  { q: 'Gia tốc', a: 'a = Δv / Δt' },
  { q: 'Số mol', a: 'n = m / M' },
  { q: 'Đạo hàm xⁿ', a: 'n·xⁿ⁻¹' },
]
function CardsDemo() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [order, setOrder] = useState([0, 1, 2])
  useEffect(() => {
    if (!active || reduced) return
    const id = setInterval(() => setOrder((o) => [...o.slice(1), o[0]]), 2400)
    return () => clearInterval(id)
  }, [active, reduced])
  return (
    <div ref={ref} className="ln-demo" aria-hidden="true">
      {CARDS.map((c, idx) => {
        const pos = order.indexOf(idx)
        return (
          <motion.div
            key={c.q}
            className="ln-fc"
            animate={{ y: pos * 12 - 12, x: pos * 6 - 6, scale: 1 - pos * 0.05, rotate: pos === 0 ? -2 : pos * 2, zIndex: 3 - pos, opacity: 1 - pos * 0.18 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          >
            <b>{c.q}</b>
            <span style={{ color: 'var(--muted)' }}>{c.a}</span>
          </motion.div>
        )
      })}
    </div>
  )
}

/* f) Gia sư AI: khung chat gõ từng dòng, có công thức */
const TUTOR = [
  { r: 'u', t: 'Vì sao đáp án là B vậy ạ?' },
  { r: 'a', t: 'Vì vật chuyển động nhanh dần đều nên v = v₀ + a·t. Với a > 0, vận tốc tăng đều theo thời gian.' },
] as const
function TutorDemo() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [n, setN] = useState(reduced ? 999 : 0)
  const total = TUTOR[0].t.length + TUTOR[1].t.length + 24
  useEffect(() => {
    if (reduced) {
      setN(999)
      return
    }
    if (!active) return
    const id = setInterval(() => setN((v) => (v > total + 60 ? 0 : v + 1)), 45)
    return () => clearInterval(id)
  }, [active, reduced, total])
  const u = Math.min(n, TUTOR[0].t.length)
  const a = Math.max(0, Math.min(n - TUTOR[0].t.length - 12, TUTOR[1].t.length))
  return (
    <div ref={ref} className="ln-demo" aria-hidden="true" style={{ alignItems: 'flex-start' }}>
      <div className="ln-chat">
        {u > 0 && <div className="ln-msg u">{TUTOR[0].t.slice(0, u)}</div>}
        {a > 0 && (
          <div className="ln-msg a">
            {TUTOR[1].t.slice(0, a)}
            {a < TUTOR[1].t.length && <span className="ln-caret" />}
          </div>
        )}
      </div>
    </div>
  )
}

function Tile({ cls, title, desc, children }: { cls: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <article className={`ln-tile ${cls}`}>
      <h3>{title}</h3>
      <p className="d">{desc}</p>
      {children}
    </article>
  )
}

export function BentoGrid() {
  return (
    <div className="ln-bento">
      <Tile cls="ln-b1" title="Quiz AI từ tài liệu của bạn" desc="Tải lên PDF, Word, PowerPoint hoặc dán liên kết YouTube — AI soạn bộ câu hỏi để bạn luyện ngay. Nên kiểm tra lại nội dung vì AI có thể sai.">
        <QuizAiDemo />
      </Tile>
      <Tile cls="ln-b2" title="Đấu trực tiếp" desc="Tạo phòng, chia sẻ mã 6 số; cả lớp trả lời cùng lúc và xem bảng xếp hạng cập nhật liên tục.">
        <div className="ln-demo">
          <Leaderboard />
        </div>
      </Tile>
      <Tile cls="ln-b3" title="Thống kê kiến thức" desc="Nhìn nhanh mạnh – yếu theo từng môn để biết nên ôn gì trước.">
        <RadarDemo />
      </Tile>
      <Tile cls="ln-b4" title="Chuỗi ngày học" desc="Học đều mỗi ngày để giữ chuỗi, nhận XP và mở khóa huy hiệu.">
        <HeatDemo />
      </Tile>
      <Tile cls="ln-b5" title="Ôn tập ngắt quãng" desc="Câu làm sai được nhắc lại đúng lúc để bạn nhớ lâu hơn.">
        <CardsDemo />
      </Tile>
      <Tile cls="ln-b6" title="Gia sư AI giải thích từng câu" desc="Hỏi lại ngay trong lúc xem lời giải: vì sao đúng, vì sao sai, công thức nào được dùng.">
        <TutorDemo />
      </Tile>
    </div>
  )
}

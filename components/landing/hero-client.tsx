'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react'
import { useActive, useFinePointer, usePrefersReduced } from './hooks'
import { AppLink } from './app-link'
import { ArrowRight } from 'lucide-react'

/* ------------------------------------------------------------------ */
/* Nền hero: đèn rọi + ký hiệu khoa học parallax                        */
/* ------------------------------------------------------------------ */
type Sym = { g: React.ReactNode; x: number; y: number; size: number; depth: number; delay: number }

const Dna = ({ s }: { s: number }) => (
  <svg width={s} height={s * 1.6} viewBox="0 0 40 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M8 2c0 14 24 14 24 30S8 50 8 62M32 2c0 14-24 14-24 30s24 18 24 30" />
    <path d="M11 10h18M9 22h22M9 42h22M11 54h18" strokeWidth="2" />
  </svg>
)
const Atom = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
    <circle cx="32" cy="32" r="3.5" fill="currentColor" />
    <ellipse cx="32" cy="32" rx="28" ry="10" />
    <ellipse cx="32" cy="32" rx="28" ry="10" transform="rotate(60 32 32)" />
    <ellipse cx="32" cy="32" rx="28" ry="10" transform="rotate(120 32 32)" />
  </svg>
)

// Vị trí cố định (hằng số) để không lệch hydration.
const SYMBOLS: Sym[] = [
  { g: 'Σ', x: 6, y: 16, size: 72, depth: 0.9, delay: 0 },
  { g: 'π', x: 88, y: 10, size: 64, depth: 0.6, delay: -2 },
  { g: '∫', x: 44, y: 6, size: 80, depth: 0.4, delay: -4 },
  { g: 'Δ', x: 92, y: 52, size: 56, depth: 1, delay: -1 },
  { g: 'λ', x: 3, y: 62, size: 60, depth: 0.7, delay: -5 },
  { g: 'H₂O', x: 76, y: 82, size: 36, depth: 0.5, delay: -3 },
  { g: 'e=mc²', x: 14, y: 88, size: 34, depth: 0.8, delay: -6 },
  { g: <Dna s={44} />, x: 52, y: 90, size: 0, depth: 0.6, delay: -2 },
  { g: <Atom s={76} />, x: 30, y: 38, size: 0, depth: 1, delay: -7 },
]

function SymbolItem({ s, scrollY }: { s: Sym; scrollY: ReturnType<typeof useScroll>['scrollY'] }) {
  const y = useTransform(scrollY, [0, 700], [0, -70 * s.depth])
  return (
    <motion.div
      style={{ position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, y }}
    >
      <div
        style={{ transform: `translate(calc(var(--px, 0) * ${s.depth * 18}px), calc(var(--py, 0) * ${s.depth * 18}px))`, transition: 'transform 300ms cubic-bezier(.2,.8,.2,1)' }}
      >
        <div className="ln-sym" style={{ fontSize: s.size, animationDelay: `${s.delay}s` }}>
          {s.g}
        </div>
      </div>
    </motion.div>
  )
}

export function HeroBackdrop() {
  const root = useRef<HTMLDivElement>(null)
  const [wrapRef, active] = useActive<HTMLDivElement>()
  const fine = useFinePointer()
  const reduced = usePrefersReduced()
  const { scrollY } = useScroll()
  const [spotOn, setSpotOn] = useState(false)

  useEffect(() => {
    if (!fine || reduced) return
    const hero = root.current?.closest('.ln-hero') as HTMLElement | null
    const layer = root.current
    if (!hero || !layer) return
    let raf = 0
    let mx = 0,
      my = 0
    const apply = () => {
      raf = 0
      const r = hero.getBoundingClientRect()
      layer.style.setProperty('--mx', `${mx - r.left}px`)
      layer.style.setProperty('--my', `${my - r.top}px`)
      layer.style.setProperty('--px', String(((mx - r.left) / r.width - 0.5).toFixed(3)))
      layer.style.setProperty('--py', String(((my - r.top) / r.height - 0.5).toFixed(3)))
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      mx = e.clientX
      my = e.clientY
      setSpotOn(true)
      if (!raf) raf = requestAnimationFrame(apply)
    }
    const onLeave = () => setSpotOn(false)
    hero.addEventListener('pointermove', onMove)
    hero.addEventListener('pointerleave', onLeave)
    return () => {
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [fine, reduced])

  return (
    <div ref={wrapRef} data-paused={!active} aria-hidden="true">
      <div className="ln-aurora">
        <div className="ln-blob ln-blob-1" />
        <div className="ln-blob ln-blob-2" />
        <div className="ln-blob ln-blob-3" />
      </div>
      <div className="ln-dots" />
      <div ref={root} style={{ position: 'absolute', inset: 0 }}>
        <div className="ln-spot" data-on={spotOn && active} />
        <div className="ln-symbols">
          {SYMBOLS.map((s, i) => (
            <SymbolItem key={i} s={s} scrollY={scrollY} />
          ))}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tiêu đề: từ môn học đổi mỗi 2,2 giây                                  */
/* ------------------------------------------------------------------ */
const WORDS = [
  { t: 'Toán', s: 'Math' },
  { t: 'Lý', s: 'Physics' },
  { t: 'Hóa', s: 'Chemistry' },
  { t: 'Sinh', s: 'Biology' },
  { t: 'Anh', s: 'English' },
]

export function RotatingWord() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLSpanElement>()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduced || !active) return
    const id = setInterval(() => setI((v) => (v + 1) % WORDS.length), 2200)
    return () => clearInterval(id)
  }, [reduced, active])

  if (reduced) {
    return (
      <span aria-hidden="true">
        {WORDS.map((w, k) => (
          <span key={w.s} data-s={w.s}>
            <span className="ln-s-ink">{w.t}</span>
            {k < WORDS.length - 1 ? ', ' : ''}
          </span>
        ))}
      </span>
    )
  }
  const cur = WORDS[i]
  return (
    <span ref={ref} className="ln-word" aria-hidden="true">
      {/* Khối vô hình giữ chiều rộng của từ dài nhất → không giật bố cục (CLS) */}
      {WORDS.map((w) => (
        <span key={w.s} style={{ visibility: 'hidden' }}>
          {w.t}
        </span>
      ))}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={cur.s}
          data-s={cur.s}
          className="ln-s-ink"
          initial={{ y: '60%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-60%', opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ display: 'inline-block' }}
        >
          {cur.t}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Nút "nam châm"                                                       */
/* ------------------------------------------------------------------ */
export function MagnetLink({ route, children }: { route: string; children: React.ReactNode }) {
  const fine = useFinePointer()
  const reduced = usePrefersReduced()
  const ref = useRef<HTMLSpanElement>(null)
  const onMove = (e: React.PointerEvent) => {
    if (!fine || reduced || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.22
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.3
    ref.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  const reset = () => {
    if (ref.current) ref.current.style.transform = ''
  }
  return (
    <span
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ display: 'inline-block', transition: 'transform 250ms cubic-bezier(.2,.8,.2,1)' }}
    >
      <AppLink route={route} className="ln-btn ln-btn-primary ln-btn-lg">
        {children}
        <ArrowRight size={18} aria-hidden="true" />
      </AppLink>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Đếm số                                                               */
/* ------------------------------------------------------------------ */
export function CountUp({ to, decimals = 0, duration = 1100, suffix = '' }: { to: number; decimals?: number; duration?: number; suffix?: string }) {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLSpanElement>()
  const [val, setVal] = useState(to)
  const done = useRef(false)
  const started = useRef(false)

  useEffect(() => {
    if (reduced) {
      setVal(to)
      return
    }
    if (!started.current) setVal(0)
  }, [reduced, to])

  useEffect(() => {
    if (!active || done.current || reduced) return
    started.current = true
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      setVal(to * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
      else done.current = true
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, to, duration, reduced])

  return (
    <span ref={ref} className="ln-mono" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {val.toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Tờ đề thi tương tác                                                  */
/* ------------------------------------------------------------------ */
type Q = { subj: string; s: string; text: string; options: string[]; answer: number; why: string }

const QUESTIONS: Q[] = [
  {
    subj: 'Vật lí',
    s: 'Physics',
    text: 'Một ô tô đang chuyển động với vận tốc 10 m/s thì tăng tốc đều. Đây là chuyển động gì?',
    options: ['Thẳng đều', 'Thẳng nhanh dần đều', 'Thẳng chậm dần đều', 'Tròn đều'],
    answer: 1,
    why: 'Ô tô tăng tốc đều nên vận tốc tăng đều theo thời gian: đây là chuyển động thẳng nhanh dần đều (gia tốc cùng chiều vận tốc).',
  },
  {
    subj: 'Hóa học',
    s: 'Chemistry',
    text: 'Chất nào sau đây là chất điện li mạnh?',
    options: ['CH₃COOH', 'NaCl', 'C₂H₅OH', 'H₂O'],
    answer: 1,
    why: 'NaCl là muối tan, phân li hoàn toàn trong nước thành Na⁺ và Cl⁻ nên là chất điện li mạnh.',
  },
  {
    subj: 'Toán học',
    s: 'Math',
    text: 'Đạo hàm của hàm số y = x² là:',
    options: ['x', '2x', 'x²', '2'],
    answer: 1,
    why: 'Áp dụng (xⁿ)′ = n·xⁿ⁻¹ với n = 2 ta được y′ = 2x.',
  },
]
const KEYS = ['A', 'B', 'C', 'D']
const START = 49 * 60 + 12
const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export function ExamCard() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [qi, setQi] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [seconds, setSeconds] = useState(START)
  const [typed, setTyped] = useState(0)
  const [xpKey, setXpKey] = useState(0)
  const q = QUESTIONS[qi]
  const correct = picked !== null && picked === q.answer
  const wrong = picked !== null && picked !== q.answer

  // Đồng hồ chạy thật
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : START)), 1000)
    return () => clearInterval(id)
  }, [active])

  // Xoay vòng câu hỏi: chờ 9s nếu chưa ai bấm, 5s sau khi đã trả lời
  useEffect(() => {
    if (!active) return
    const id = setTimeout(() => {
      setQi((v) => (v + 1) % QUESTIONS.length)
      setPicked(null)
      setTyped(0)
    }, picked === null ? 9000 : 5200)
    return () => clearTimeout(id)
  }, [active, qi, picked])

  // Typewriter cho gia sư AI
  useEffect(() => {
    if (!wrong) return
    if (reduced) {
      setTyped(q.why.length)
      return
    }
    if (!active) return
    const id = setInterval(() => setTyped((n) => (n < q.why.length ? n + 1 : n)), 24)
    return () => clearInterval(id)
  }, [wrong, active, reduced, q.why])

  const pick = useCallback(
    (i: number) => {
      if (picked !== null) return
      setPicked(i)
      setTyped(0)
      if (i === q.answer) setXpKey((k) => k + 1)
    },
    [picked, q.answer],
  )

  const progress = ((qi + (picked !== null ? 1 : 0)) / QUESTIONS.length) * 100

  return (
    <div ref={ref} className="ln-stage" data-s={q.s}>
      <div className="ln-paper">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '.5rem' }}>
          <span style={{ fontSize: '.72rem', fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--muted)' }}>
            Đề thi thử · <span className="ln-s-ink">{q.subj}</span>
          </span>
          <span className="ln-timer ln-mono" role="timer" aria-label="Thời gian còn lại (minh họa)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            {fmtTime(seconds)}
          </span>
        </div>
        <div className="ln-prog" style={{ marginTop: '.85rem' }} role="progressbar" aria-label="Tiến độ làm bài (minh họa)" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <i style={{ width: `${progress}%` }} />
        </div>

        <p style={{ marginTop: '1.1rem', minHeight: '3.9rem', fontSize: '.95rem', fontWeight: 600, lineHeight: 1.6 }}>
          <span style={{ marginRight: '.5rem', borderRadius: 8, background: 'var(--ink)', color: 'var(--bg)', padding: '.15rem .55rem', fontSize: '.75rem', fontWeight: 800 }}>
            Câu {qi + 1}
          </span>
          {q.text}
        </p>

        <div role="group" aria-label="Các đáp án" style={{ marginTop: '.75rem', display: 'grid', gap: '.5rem' }}>
          {q.options.map((o, i) => {
            const state = picked === null ? undefined : i === q.answer ? (picked === i ? 'correct' : 'key') : picked === i ? 'wrong' : undefined
            return (
              <button key={`${qi}-${i}`} type="button" className="ln-opt" data-state={state} disabled={picked !== null} onClick={() => pick(i)}>
                <span className="ln-opt-key">{KEYS[i]}</span>
                <span style={{ flex: 1 }}>{o}</span>
                {state === 'correct' && <span className="ln-sr">Đúng</span>}
                {state === 'wrong' && <span className="ln-sr">Sai</span>}
                {state === 'key' && <span className="ln-sr">Đáp án đúng</span>}
              </button>
            )
          })}
        </div>

        <div aria-live="polite" style={{ minHeight: '5.2rem' }}>
          {wrong && (
            <div className="ln-bubble">
              <span aria-hidden="true" style={{ display: 'inline-flex', width: '1.6rem', height: '1.6rem', flex: 'none', alignItems: 'center', justifyContent: 'center', borderRadius: 99, background: 'var(--grad)', color: '#fff', fontSize: '.7rem', fontWeight: 800 }}>
                AI
              </span>
              <span>
                <b style={{ display: 'block', fontSize: '.72rem', letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--brand-ink)' }}>Gia sư AI</b>
                <span className={typed < q.why.length ? 'ln-caret' : ''}>{q.why.slice(0, typed)}</span>
              </span>
            </div>
          )}
          {correct && (
            <p style={{ marginTop: '.85rem', fontSize: '.85rem', fontWeight: 700, color: '#059669' }}>
              Chính xác! Câu tiếp theo sắp hiện…
            </p>
          )}
        </div>

        <AnimatePresence>
          {correct && !reduced && (
            <motion.span
              key={xpKey}
              initial={{ opacity: 0, y: 0, scale: 0.8 }}
              animate={{ opacity: [0, 1, 1, 0], y: -64, scale: 1 }}
              transition={{ duration: 1.3, ease: 'easeOut' }}
              aria-hidden="true"
              style={{ position: 'absolute', right: '1.4rem', top: '48%', zIndex: 3, borderRadius: 99, background: '#059669', color: '#fff', padding: '.3rem .75rem', fontSize: '.82rem', fontWeight: 800, boxShadow: '0 8px 20px -6px rgba(5,150,105,.7)' }}
            >
              +10 XP
            </motion.span>
          )}
        </AnimatePresence>
        {correct && reduced && <span className="ln-sr">Cộng 10 XP (minh họa)</span>}
      </div>

      <div className="ln-float-card ln-bob" style={{ left: '-1.1rem', bottom: '3.2rem' }} aria-hidden="true">
        <div>
          <div style={{ fontSize: '.68rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.05em' }}>Điểm ước tính</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
            <CountUp to={8.5} decimals={1} />
            <span style={{ color: 'var(--muted)', fontSize: '.8rem' }}>/10</span>
          </div>
        </div>
      </div>
      <div className="ln-float-card ln-bob" style={{ right: '-.6rem', top: '.2rem', animationDelay: '-2s' }} aria-hidden="true">
        <span style={{ fontSize: '1.2rem' }}>🔥</span>
        <b>7 ngày</b>
      </div>
      <p style={{ marginTop: '.85rem', textAlign: 'center' }}>
        <span className="ln-badge-demo">Dữ liệu minh họa</span>
      </p>
    </div>
  )
}

'use client'

import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { AppLink } from './app-link'
import { useFinePointer, usePrefersReduced } from './hooks'
import { PauseWhenHidden } from './pause'

const Ico = {
  Math: (
    <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
      <text className="ln-sigma" x="20" y="31" textAnchor="middle" fontSize="32" fontWeight="800" fill="currentColor" style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>Σ</text>
    </svg>
  ),
  Physics: (
    <svg width="38" height="38" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
      <circle cx="32" cy="32" r="4" fill="currentColor" />
      <g className="ln-spin">
        <ellipse cx="32" cy="32" rx="27" ry="10" />
        <ellipse cx="32" cy="32" rx="27" ry="10" transform="rotate(60 32 32)" />
        <ellipse cx="32" cy="32" rx="27" ry="10" transform="rotate(120 32 32)" />
      </g>
    </svg>
  ),
  Chemistry: (
    <svg width="38" height="38" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M24 8h16M27 8v18L12 52a4 4 0 0 0 3.6 6h32.8A4 4 0 0 0 52 52L37 26V8" />
      <path d="M19 42h26" strokeWidth="2.4" />
      <circle className="ln-bubble-up" cx="28" cy="48" r="2.6" fill="currentColor" stroke="none" />
      <circle className="ln-bubble-up" style={{ animationDelay: '-1s' }} cx="37" cy="50" r="2" fill="currentColor" stroke="none" />
      <circle className="ln-bubble-up" style={{ animationDelay: '-2s' }} cx="33" cy="46" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  ),
  Biology: (
    <svg width="34" height="40" viewBox="0 0 40 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <path d="M8 2c0 14 24 14 24 30S8 50 8 62M32 2c0 14-24 14-24 30s24 18 24 30" />
      {[10, 22, 42, 54].map((y) => (
        <path key={y} className="ln-helix" d={`M${y === 10 || y === 54 ? 12 : 10} ${y}h${y === 10 || y === 54 ? 16 : 20}`} strokeWidth="2.4" />
      ))}
    </svg>
  ),
  English: (
    <svg width="38" height="38" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 12h44a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H30l-12 10v-10h-8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" />
      {[22, 32, 42].map((x, i) => (
        <circle key={x} className="ln-dot-t" style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy="29" r="2.8" fill="currentColor" stroke="none" />
      ))}
    </svg>
  ),
}

const SUBJECTS = [
  { k: 'Math', name: 'Toán học', d: 'Hàm số, đạo hàm, tích phân, hình học không gian, xác suất.' },
  { k: 'Physics', name: 'Vật lí', d: 'Dao động, sóng, điện học, khí lí tưởng, vật lí hạt nhân.' },
  { k: 'Chemistry', name: 'Hóa học', d: 'Cấu tạo nguyên tử, liên kết, sự điện li, kim loại, hợp chất hữu cơ.' },
  { k: 'Biology', name: 'Sinh học', d: 'Tế bào, quang hợp, di truyền học, tiến hóa.' },
  { k: 'English', name: 'Tiếng Anh', d: 'Ngữ pháp, từ vựng, ngữ âm, đọc hiểu và điền từ vào đoạn văn.' },
] as const

function Tilt({ children }: { children: React.ReactNode }) {
  const fine = useFinePointer()
  const reduced = usePrefersReduced()
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 220, damping: 20 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 220, damping: 20 })
  const enabled = fine && !reduced
  return (
    <motion.div
      ref={ref}
      style={enabled ? { rotateX: rx, rotateY: ry, transformPerspective: 900, transformStyle: 'preserve-3d' } : undefined}
      onPointerMove={(e) => {
        if (!enabled || !ref.current || e.pointerType !== 'mouse') return
        const r = ref.current.getBoundingClientRect()
        mx.set((e.clientX - r.left) / r.width - 0.5)
        my.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
    >
      {children}
    </motion.div>
  )
}

export function SubjectGrid() {
  return (
    <PauseWhenHidden>
      <ul className="ln-subjects" style={{ listStyle: 'none', padding: 0, marginBottom: 0 }}>
        {SUBJECTS.map((s) => (
          <li key={s.k}>
            <Tilt>
              <AppLink route={`bank/${s.k}`} className="ln-subj" data-s={s.k}>
                <span className="ln-subj-ico">{Ico[s.k]}</span>
                <h3>{s.name}</h3>
                <p>{s.d}</p>
                <span className="go">
                  Luyện tập <ArrowRight size={15} aria-hidden="true" />
                </span>
              </AppLink>
            </Tilt>
          </li>
        ))}
      </ul>
    </PauseWhenHidden>
  )
}

export function Subjects() {
  return (
    <section id="mon-hoc" className="ln-section" aria-labelledby="subj-title">
      <div className="ln-wrap">
        <p className="ln-eyebrow">Năm môn học</p>
        <h2 id="subj-title" className="ln-h2">
          Chọn môn, vào luyện ngay
        </h2>
        <p className="ln-lead">Mỗi môn có ngân hàng câu hỏi theo lớp và chuyên đề, kèm lời giải chi tiết.</p>
        <SubjectGrid />
      </div>
    </section>
  )
}

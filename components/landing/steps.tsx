'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { usePrefersReduced } from './hooks'

const STEPS = [
  { t: 'Chọn môn và chuyên đề', d: 'Duyệt ngân hàng câu hỏi theo môn, lớp và chuyên đề — hoặc chọn một đề thi thử có sẵn.' },
  { t: 'Làm bài như thi thật', d: 'Đề cuộn dọc như đề giấy, có đồng hồ đếm ngược, đánh dấu câu cần xem lại, chấm điểm thang 10.' },
  { t: 'Xem lời giải và ôn lại', d: 'Đọc lời giải từng câu, hỏi gia sư AI khi chưa hiểu, rồi ôn lại câu sai theo lịch ngắt quãng.' },
]

function StepItem({ i, p, reduced }: { i: number; p: MotionValue<number>; reduced: boolean }) {
  const a = i / STEPS.length
  const b = (i + 0.6) / STEPS.length
  const scale = useTransform(p, [Math.max(0, a - 0.12), a + 0.04, b], [1, 1.22, 1.22])
  const bg = useTransform(p, [Math.max(0, a - 0.12), a + 0.04], ['rgba(0,0,0,0)', 'rgba(79,70,229,1)'])
  const color = useTransform(p, [Math.max(0, a - 0.12), a + 0.04], ['rgb(100,116,139)', 'rgb(255,255,255)'])
  return (
    <li style={{ position: 'relative', listStyle: 'none' }}>
      <motion.span
        className="ln-step-n"
        aria-hidden="true"
        style={reduced ? { background: 'var(--brand)', color: '#fff', borderColor: 'var(--brand)' } : { scale, backgroundColor: bg, color, borderColor: 'var(--line)' }}
      >
        {i + 1}
      </motion.span>
      <div className="ln-step">
        <h3>
          <span className="ln-sr">Bước {i + 1}: </span>
          {STEPS[i].t}
        </h3>
        <p>{STEPS[i].d}</p>
      </div>
    </li>
  )
}

export function StepsTimeline() {
  const reduced = usePrefersReduced()
  const ref = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 65%', 'end 60%'] })
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1])
  return (
    <ol ref={ref} className="ln-timeline" style={{ margin: 0 }}>
      <span className="ln-line-bg" aria-hidden="true" />
      <motion.span className="ln-line" aria-hidden="true" style={{ scaleY: reduced ? 1 : scaleY }} />
      {STEPS.map((_, i) => (
        <StepItem key={i} i={i} p={scrollYProgress} reduced={reduced} />
      ))}
    </ol>
  )
}

export function Steps() {
  return (
    <section id="cach-hoc" className="ln-section" aria-labelledby="steps-title">
      <div className="ln-wrap">
        <div className="ln-steps">
          <div className="ln-steps-side">
            <p className="ln-eyebrow">Cách học</p>
            <h2 id="steps-title" className="ln-h2">
              Học theo 3 bước
            </h2>
            <p className="ln-lead">Đơn giản, không cần cài đặt hay đăng ký — mở lên là luyện được ngay.</p>
          </div>
          <StepsTimeline />
        </div>
      </div>
    </section>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Brain, Flame, Footprints, Medal, Target, Trophy } from 'lucide-react'
import { useActive, usePrefersReduced } from './hooks'
import { PauseWhenHidden } from './pause'

// Tên huy hiệu lấy từ hệ thống thành tích thật (public/game.js).
const BADGES = [
  { n: 'Bước đầu tiên', I: Footprints, s: 'Math' },
  { n: 'Một tuần bền bỉ', I: Flame, s: 'Chemistry' },
  { n: 'Điểm tuyệt đối', I: Target, s: 'Biology' },
  { n: 'Cỗ máy kiến thức', I: Brain, s: 'Physics' },
  { n: 'Đứng trên bục', I: Medal, s: 'English' },
  { n: 'Quán quân', I: Trophy, s: 'Chemistry' },
] as const

function LevelCard() {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLDivElement>()
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (active) setSeen(true)
  }, [active])
  const C = 2 * Math.PI * 54
  const pct = 0.68 // minh họa
  const on = seen || reduced
  return (
    <div ref={ref} className="ln-levelcard">
      <div style={{ position: 'relative', width: 148, height: 148, margin: '0 auto' }}>
        <svg viewBox="0 0 128 128" width="148" height="148" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
          <circle cx="64" cy="64" r="54" fill="none" stroke="var(--line)" strokeWidth="10" />
          <motion.circle
            cx="64"
            cy="64"
            r="54"
            fill="none"
            stroke="url(#lvgrad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: reduced ? C * (1 - pct) : C }}
            animate={{ strokeDashoffset: on ? C * (1 - pct) : C }}
            transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1] }}
          />
          <defs>
            <linearGradient id="lvgrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#4F46E5" />
              <stop offset="1" stopColor="#0EA5E9" />
            </linearGradient>
          </defs>
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: '.7rem', fontWeight: 800, letterSpacing: '.08em', color: 'var(--muted)' }}>CẤP</span>
          <span className="ln-mono" style={{ fontSize: '2.2rem', fontWeight: 700, lineHeight: 1 }}>5</span>
        </div>
      </div>
      <p style={{ marginTop: '1rem', fontWeight: 800 }}>Nhà khoa học trẻ</p>
      <div className="ln-xpbar" style={{ marginTop: '.85rem' }} role="progressbar" aria-label="Tiến độ lên cấp (minh họa)" aria-valuemin={0} aria-valuemax={100} aria-valuenow={68}>
        <motion.i initial={{ width: reduced ? '68%' : 0 }} animate={{ width: on ? '68%' : 0 }} transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
      </div>
      <p className="ln-mono" style={{ marginTop: '.5rem', fontSize: '.78rem', color: 'var(--muted)' }}>
        XP đến cấp tiếp theo · <span className="ln-badge-demo">Dữ liệu minh họa</span>
      </p>
    </div>
  )
}

export function Gamification() {
  return (
    <section className="ln-section" aria-labelledby="game-title">
      <div className="ln-wrap">
        <p className="ln-eyebrow">Giữ nhịp học</p>
        <h2 id="game-title" className="ln-h2">
          Học đều thì lên cấp, có huy hiệu
        </h2>
        <p className="ln-lead">Mỗi câu làm đúng, mỗi ngày học đều đều được tính XP. Tiến độ được lưu ngay trong trình duyệt của bạn.</p>
        <div className="ln-game">
          <LevelCard />
          <PauseWhenHidden>
            <ul className="ln-shelf" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {BADGES.map(({ n, I, s }) => (
                <li key={n} className="ln-medal" data-s={s}>
                  <span className="m">
                    <I size={22} aria-hidden="true" />
                  </span>
                  {n}
                </li>
              ))}
            </ul>
          </PauseWhenHidden>
        </div>
      </div>
    </section>
  )
}

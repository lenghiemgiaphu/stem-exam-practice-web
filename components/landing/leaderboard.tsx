'use client'

import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useActive, usePrefersReduced } from './hooks'

type P = { name: string; score: number }
// Tên và điểm là dữ liệu minh họa.
const START: P[] = [
  { name: 'Minh Anh', score: 1840 },
  { name: 'Quốc Bảo', score: 1790 },
  { name: 'Hà My', score: 1720 },
  { name: 'Gia Huy', score: 1660 },
  { name: 'Thu Trang', score: 1590 },
]
// Mỗi nhịp: cộng điểm cho một người (cố định, không dùng random → không lệch hydration)
const STEPS = [
  [3, 260], [4, 300], [2, 140], [4, 120], [1, 90], [0, 60], [3, 110], [2, 200],
] as const

export function Leaderboard({ count = 5, dark = false }: { count?: number; dark?: boolean }) {
  const reduced = usePrefersReduced()
  const [ref, active] = useActive<HTMLUListElement>()
  const [players, setPlayers] = useState<P[]>(START)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!active || reduced) return
    const id = setInterval(() => setTick((t) => t + 1), 2500)
    return () => clearInterval(id)
  }, [active, reduced])

  useEffect(() => {
    if (tick === 0) return
    if (tick % (STEPS.length + 1) === 0) {
      setPlayers(START)
      return
    }
    const [idx, add] = STEPS[(tick - 1) % STEPS.length]
    setPlayers((prev) => prev.map((p) => (p.name === START[idx].name ? { ...p, score: p.score + add } : p)))
  }, [tick])

  const sorted = [...players].sort((a, b) => b.score - a.score).slice(0, count)
  return (
    <ul ref={ref} className="ln-lb" aria-hidden="true" data-dark={dark || undefined}>
      {sorted.map((p, i) => (
        <motion.li key={p.name} layout={!reduced} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
          <span className="rk">{i + 1}</span>
          <span>{p.name}</span>
          <span className="sc">{p.score.toLocaleString('vi-VN')}</span>
        </motion.li>
      ))}
    </ul>
  )
}

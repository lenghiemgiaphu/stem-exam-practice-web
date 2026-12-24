'use client'

import { useEffect, useState } from 'react'
import { AppLink } from './app-link'
import { EXAM_DATE } from '@/lib/landing-stats'

function daysUntil(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const d = Math.round((target.getTime() - today.getTime()) / 86400000)
  return d >= 0 ? d : null
}

export function CtaBand() {
  const [days, setDays] = useState<number | null>(null)
  useEffect(() => {
    if (EXAM_DATE) setDays(daysUntil(EXAM_DATE))
  }, [])
  return (
    <section className="ln-section" aria-labelledby="cta-title">
      <div className="ln-wrap">
        <div className="ln-cta">
          <div>
            {days !== null && (
              <p className="ln-countdown">
                Còn <b>{days}</b> ngày đến kỳ thi
              </p>
            )}
            <h2 id="cta-title" className="ln-h2">
              Làm thử một câu ngay bây giờ
            </h2>
          </div>
          <div className="ln-actions">
            <AppLink route="bank" className="ln-btn ln-btn-lg ln-btn-chalk">
              Bắt đầu luyện tập
            </AppLink>
            <AppLink route="exams" className="ln-btn ln-btn-lg ln-btn-line">
              Làm đề thi thử
            </AppLink>
          </div>
        </div>
      </div>
    </section>
  )
}

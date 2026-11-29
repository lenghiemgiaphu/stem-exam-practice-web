'use client'

import { useEffect, useState } from 'react'
import { AppLink } from './app-link'
import { PauseWhenHidden } from './pause'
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
        <PauseWhenHidden>
          <div className="ln-cta">
            <div className="ln-cta-in">
              {days !== null && (
                <p className="ln-countdown">
                  Còn <b>{days}</b> ngày đến kỳ thi
                </p>
              )}
              <h2 id="cta-title" className="ln-h2" style={{ marginTop: 0 }}>
                Sẵn sàng làm đề đầu tiên?
              </h2>
              <p className="ln-lead" style={{ marginInline: 'auto' }}>
                Không cần đăng ký. Mở lên là luyện được ngay.
              </p>
              <div style={{ marginTop: '1.75rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '.75rem' }}>
                <AppLink route="" className="ln-btn ln-btn-primary ln-btn-lg">
                  Vào học ngay
                </AppLink>
                <AppLink route="exams" className="ln-btn ln-btn-ghost ln-btn-lg">
                  Xem các đề thi thử
                </AppLink>
              </div>
            </div>
          </div>
        </PauseWhenHidden>
      </div>
    </section>
  )
}

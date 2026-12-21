'use client'

import { ArrowUp, SlidersHorizontal } from 'lucide-react'

/** Nút "Giao diện & cá nhân hóa" ở chân trang: gửi sự kiện cho <PersonalizeMenu /> (ở header) mở bảng. */
export function FooterPrefsButton() {
  return (
    <button
      type="button"
      className="lab-foot-btn"
      aria-haspopup="dialog"
      onClick={(e) => window.dispatchEvent(new CustomEvent('labluyen:open-prefs', { detail: { opener: e.currentTarget } }))}
    >
      <SlidersHorizontal size={14} aria-hidden="true" />
      <span>Giao diện &amp; cá nhân hóa</span>
    </button>
  )
}

export function FooterTopButton() {
  return (
    <button
      type="button"
      className="lab-foot-btn"
      aria-label="Lên đầu trang"
      onClick={() => {
        const reduce = (window.LabPrefs && window.LabPrefs.reducedMotion()) || matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
        document.getElementById('noi-dung')?.focus({ preventScroll: true })
      }}
    >
      <ArrowUp size={14} aria-hidden="true" />
      <span>Lên đầu trang</span>
    </button>
  )
}

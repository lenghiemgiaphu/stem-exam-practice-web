'use client'

import { useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { AppLink } from './app-link'
import { LogoMark } from './logo'
import { PersonalizeMenu } from './personalize-menu'

const LINKS = [
  { href: '#mon-hoc', label: 'Môn học' },
  { href: '#tinh-nang', label: 'Tính năng' },
  { href: '#dau-truc-tiep', label: 'Đấu trực tiếp' },
  { href: '#faq', label: 'Câu hỏi thường gặp' },
]

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="ln-nav" data-scrolled={scrolled || open}>
      <nav className="ln-wrap ln-nav-in" aria-label="Điều hướng chính" style={{ position: 'relative' }}>
        <a href="#noi-dung" className="ln-logo" aria-label="LabLuyen, về đầu trang" onClick={() => setOpen(false)}>
          <LogoMark className="ln-logo-mark" />
          LabLuyen
        </a>
        <div className="ln-nav-links">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '.5rem' }}>
          <PersonalizeMenu />
          <AppLink route="" className="ln-btn ln-btn-primary ln-nav-cta">
            Vào học ngay
          </AppLink>
          <button
            type="button"
            className="ln-icon-btn ln-burger"
            aria-expanded={open}
            aria-controls="ln-mobile"
            aria-label={open ? 'Đóng menu' : 'Mở menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
        {open && (
          <div id="ln-mobile" className="ln-mobile">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            ))}
            <AppLink route="" className="ln-btn ln-btn-primary" style={{ width: '100%', marginTop: '.5rem' }}>
              Vào học ngay
            </AppLink>
          </div>
        )}
      </nav>
    </header>
  )
}

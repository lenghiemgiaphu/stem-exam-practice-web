'use client'

import { useEffect, useRef, useState } from 'react'
import { Moon, Sun, Check } from 'lucide-react'

type Mode = 'light' | 'dark' | 'system'
const KEY = 'labluyen_theme'
const MODES: { id: Mode; label: string }[] = [
  { id: 'light', label: 'Sáng' },
  { id: 'dark', label: 'Tối' },
  { id: 'system', label: 'Theo hệ thống' },
]

function readMode(): Mode {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function applyMode(mode: Mode) {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const h = document.documentElement
  h.classList.toggle('dark', dark)
  h.classList.toggle('light', !dark)
  h.style.colorScheme = dark ? 'dark' : 'light'
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#0B1020' : '#4f46e5'))
  return dark
}

/** Nút đổi giao diện — dùng chung khóa labluyen_theme với SPA. */
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>('system')
  const [dark, setDark] = useState(false)
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const m = readMode()
    setMode(m)
    setDark(document.documentElement.classList.contains('dark'))
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onSys = () => {
      if (readMode() === 'system') setDark(applyMode('system'))
    }
    mq.addEventListener('change', onSys)
    return () => mq.removeEventListener('change', onSys)
  }, [])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    wrap.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const choose = (m: Mode) => {
    try {
      localStorage.setItem(KEY, m)
    } catch {}
    setMode(m)
    setDark(applyMode(m))
    setOpen(false)
    btn.current?.focus()
  }

  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[(i + 1) % items.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      items[(i - 1 + items.length) % items.length]?.focus()
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      <button
        ref={btn}
        type="button"
        className="ln-icon-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Đổi giao diện (đang dùng: ${MODES.find((x) => x.id === mode)?.label})`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        {dark ? <Moon size={20} aria-hidden="true" /> : <Sun size={20} aria-hidden="true" />}
      </button>
      {open && (
        <div className="ln-theme-menu" role="menu" aria-label="Chọn giao diện" onKeyDown={onMenuKey}>
          {MODES.map((m) => (
            <button key={m.id} type="button" role="menuitemradio" aria-checked={mode === m.id} onClick={() => choose(m.id)}>
              {m.label}
              {mode === m.id && <Check size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

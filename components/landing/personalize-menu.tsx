'use client'

/**
 * Bảng "Giao diện & Cá nhân hóa" của landing (D2) — mở từ nút sáng/tối ở header (thay cho <ThemeToggle />).
 * Cùng thiết kế và hành vi với SPA: popover dưới nút ở máy tính, bottom sheet ở điện thoại (<640px), role="dialog",
 * Esc đóng và trả focus, bấm ra ngoài để đóng, bẫy Tab, công tắc role="switch", nhóm radio, xem trước trực tiếp,
 * "Khôi phục mặc định" xác nhận ngay trong bảng (không dùng confirm()).
 *
 * Chỉ gồm tùy chọn có nghĩa ở landing: chế độ màu, màu nhấn, cỡ chữ, độ bo góc, giảm chuyển động, ẩn/hiện khối của trang chủ,
 * chân trang (chế độ + nhóm), lối tắt "Mở trang luyện tập". Bỏ: chip XP, tab dưới, âm thanh, mật độ (chỉ có ở SPA).
 * Dữ liệu qua lib/prefs.ts (= window.LabPrefs của /prefs-boot.js, cùng khóa labluyen_prefs với SPA).
 *
 * Bảng được dựng bằng portal vào <body> (header có backdrop-filter nên một phần tử position:fixed bên trong nó sẽ bị "nhốt" trong header).
 * Lúc render ở máy chủ chỉ có nút; bảng chỉ tồn tại sau khi bấm → không có lệch hydration.
 */
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronRight, Moon, SlidersHorizontal, Sun, X } from 'lucide-react'
import { AppLink } from './app-link'
import {
  ACCENT_LABELS,
  ACCENT_ORDER,
  ACCENT_SWATCH,
  LANDING_PAGE,
  canSavePrefs,
  prefsAvailable,
  resetPrefs,
  setPrefs,
  setThemeMode,
  useThemeMode,
  usePrefs,
  type FooterGroup,
  type ThemeMode,
} from '@/lib/prefs'

/** Khối của trang chủ landing có thể ẩn (khớp data-block trong app/page.tsx). Hero luôn hiển thị. Nhãn đặt theo tên component. */
const BLOCKS: { id: string; label: string }[] = [
  { id: 'landing.marquee', label: 'Dải chạy ngang dưới banner' },
  { id: 'landing.bento', label: 'Tính năng nổi bật' },
  { id: 'landing.steps', label: 'Các bước sử dụng' },
  { id: 'landing.subjects', label: 'Các môn học' },
  { id: 'landing.arena', label: 'Đấu trực tiếp' },
  { id: 'landing.audience', label: 'Dành cho ai' },
  { id: 'landing.gamification', label: 'Điểm thưởng và thành tích' },
  { id: 'landing.faq', label: 'Câu hỏi thường gặp' },
  { id: 'landing.cta', label: 'Lời kêu gọi cuối trang' },
]
const FOOT_GROUPS: { id: FooterGroup; label: string }[] = [
  { id: 'learn', label: 'Học & luyện tập' },
  { id: 'tools', label: 'Công cụ' },
  { id: 'info', label: 'Thông tin' },
]

type Pos = { sheet: true } | { sheet: false; left: number; top: number; width: number; maxHeight: number }

function Seg<T extends string>({
  name,
  legend,
  value,
  options,
  onChange,
  note,
}: {
  name: string
  legend: string
  value: T
  options: { value: T; label: string; pre?: ReactNode }[]
  onChange: (v: T) => void
  note?: string
}) {
  return (
    <fieldset className="pz-field">
      <legend className="pz-legend">{legend}</legend>
      <div className="pz-segs" style={{ '--n': options.length } as CSSProperties}>
        {options.map((o) => (
          <label key={o.value} className="pz-opt">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>
              {o.pre}
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {note ? <p className="pz-note">{note}</p> : null}
    </fieldset>
  )
}

function SwitchRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  const id = useId()
  return (
    <li className="pz-row">
      <label className="pz-label" htmlFor={`${id}-sw`}>
        <span className="pz-text">
          <span className="pz-name" id={`${id}-n`}>
            {label}
          </span>
          {hint ? (
            <span className="pz-hint" id={`${id}-d`}>
              {hint}
            </span>
          ) : null}
        </span>
      </label>
      <input
        id={`${id}-sw`}
        className="pz-switch"
        type="checkbox"
        role="switch"
        aria-labelledby={`${id}-n`}
        aria-describedby={hint ? `${id}-d` : undefined}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </li>
  )
}

export function PersonalizeMenu() {
  const prefs = usePrefs()
  const mode = useThemeMode()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<Pos>({ sheet: true })
  const [present, setPresent] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const [status, setStatus] = useState('')
  const btnRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const noReset = useRef<HTMLButtonElement>(null)

  const place = useCallback((): Pos => {
    const btn = btnRef.current
    const r = btn ? btn.getBoundingClientRect() : null
    const visible = !!r && r.width > 0 && !!btn && btn.offsetParent !== null
    if (window.innerWidth < 640 || !visible || !r) return { sheet: true }
    const width = Math.min(384, window.innerWidth - 16)
    const top = Math.round(r.bottom + 8)
    return {
      sheet: false,
      width,
      top,
      left: Math.round(Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8))),
      maxHeight: Math.max(260, window.innerHeight - top - 12),
    }
  }, [])

  const openPanel = useCallback(
    (opener?: HTMLElement | null) => {
      openerRef.current = opener ?? btnRef.current
      setPresent(BLOCKS.filter((b) => document.querySelector(`[data-block="${b.id}"]`)).map((b) => b.id))
      setConfirming(false)
      setStatus('')
      setPos(place())
      setOpen(true)
    },
    [place],
  )
  const closePanel = useCallback((restore = true) => {
    setOpen(false)
    const t = openerRef.current
    openerRef.current = null
    if (restore && t && t.isConnected) requestAnimationFrame(() => t.focus({ preventScroll: true }))
  }, [])

  // Nút "Giao diện & cá nhân hóa" ở chân trang gửi sự kiện này (chân trang là Server Component nên không giữ state).
  useEffect(() => {
    const on = (e: Event) => openPanel(((e as CustomEvent).detail?.opener as HTMLElement | undefined) ?? null)
    window.addEventListener('labluyen:open-prefs', on)
    return () => window.removeEventListener('labluyen:open-prefs', on)
  }, [openPanel])

  // Đang mở: vị trí theo cuộn/đổi cỡ, bàn phím (Esc, Tab), focus vào bảng
  useEffect(() => {
    if (!open) return
    let raf = 0
    const update = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setPos(place()))
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closePanel(true)
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const panel = panelRef.current
      const all = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(
        (n) => n.offsetParent !== null,
      )
      // trong một nhóm radio chỉ ô đang chọn (hoặc ô đầu) nhận Tab
      const seen = new Set<string>()
      const f = all.filter((n) => {
        const inp = n as HTMLInputElement
        if (inp.type !== 'radio') return true
        if (seen.has(inp.name)) return false
        const group = all.filter((x) => (x as HTMLInputElement).type === 'radio' && (x as HTMLInputElement).name === inp.name) as HTMLInputElement[]
        seen.add(inp.name)
        return inp === (group.find((x) => x.checked) ?? group[0])
      })
      if (!f.length) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = f[0]
      const last = f[f.length - 1]
      const a = document.activeElement
      if (!panel.contains(a) || (a === panel && !e.shiftKey)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && (a === first || a === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && a === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, { passive: true })
    panelRef.current?.focus({ preventScroll: true })
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update)
    }
  }, [open, place, closePanel])

  // Cỡ chữ đổi → kích thước nút ở header đổi → tính lại vị trí
  useEffect(() => {
    if (open) setPos(place())
  }, [open, prefs.fontSize, place])

  const hiddenBlocks = prefs.hide[LANDING_PAGE] ?? []
  const toggleBlock = (id: string, show: boolean) => {
    const next = show ? hiddenBlocks.filter((x) => x !== id) : [...hiddenBlocks.filter((x) => x !== id), id]
    setPrefs({ hide: { ...prefs.hide, [LANDING_PAGE]: next } })
  }
  const toggleGroup = (g: FooterGroup, show: boolean) => {
    const next = FOOT_GROUPS.map((x) => x.id).filter((x) => (x === g ? !show : prefs.footerHide.includes(x)))
    setPrefs({ footerHide: next })
  }
  const doReset = () => {
    resetPrefs()
    setThemeMode('system')
    setConfirming(false)
    setStatus('Đã khôi phục mặc định.')
    btnRef.current?.focus({ preventScroll: true })
  }

  const modeIcon = { light: <Sun size={15} aria-hidden="true" />, dark: <Moon size={15} aria-hidden="true" />, system: <SlidersHorizontal size={15} aria-hidden="true" /> }
  const panel =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div className={`pz-root${pos.sheet ? ' is-sheet' : ''}`}>
            <div className="pz-backdrop" onClick={() => closePanel(true)} />
            <div
              ref={panelRef}
              id="pz-panel"
              className="pz-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Giao diện và cá nhân hóa"
              tabIndex={-1}
              style={pos.sheet ? undefined : { left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxHeight }}
            >
              <div className="pz-grab" aria-hidden="true" />
              <div className="pz-head">
                <div>
                  <h2 className="pz-title">Giao diện &amp; Cá nhân hóa</h2>
                  <p className="pz-sub">Áp dụng ngay, chỉ lưu trên thiết bị này</p>
                </div>
                <button type="button" className="pz-x" aria-label="Đóng" onClick={() => closePanel(true)}>
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="pz-body">
                {!prefsAvailable() ? (
                  <p className="pz-warn" role="status">
                    Không tải được mô-đun cá nhân hóa nên chỉ đổi được chế độ màu.
                  </p>
                ) : !canSavePrefs() ? (
                  <p className="pz-warn" role="status">
                    Không lưu được trên thiết bị này (bộ nhớ trình duyệt bị chặn). Thay đổi chỉ có tác dụng trong phiên hiện tại.
                  </p>
                ) : null}

                <section className="pz-sec" aria-labelledby="pz-h-look">
                  <h3 className="pz-h" id="pz-h-look">
                    Giao diện
                  </h3>
                  <div className="pz-preview" aria-hidden="true">
                    <div className="pz-pv-row">
                      <span className="ln-btn ln-btn-primary">Nút chính</span>
                      <span className="pz-pv-chip">Chip</span>
                      <span className="pz-pv-link">Liên kết</span>
                    </div>
                    <p className="pz-pv-text">Dao động điều hòa: x = A cos(ωt + φ)</p>
                    <div className="pz-pv-bar">
                      <i />
                    </div>
                  </div>
                  <Seg<ThemeMode>
                    name="pz-theme"
                    legend="Chế độ màu"
                    value={mode}
                    onChange={setThemeMode}
                    options={[
                      { value: 'light', label: 'Sáng', pre: modeIcon.light },
                      { value: 'dark', label: 'Tối', pre: modeIcon.dark },
                      { value: 'system', label: 'Theo hệ thống', pre: modeIcon.system },
                    ]}
                  />
                  <fieldset className="pz-field">
                    <legend className="pz-legend">Màu nhấn</legend>
                    <div className="pz-swatches">
                      {ACCENT_ORDER.map((a) => (
                        <label key={a} className="pz-sw">
                          <input type="radio" name="pz-accent" value={a} checked={prefs.accent === a} onChange={() => setPrefs({ accent: a })} />
                          <span className="pz-dot" style={{ '--c1': ACCENT_SWATCH[a][0], '--c2': ACCENT_SWATCH[a][1] } as CSSProperties}>
                            <Check aria-hidden="true" strokeWidth={3.2} />
                          </span>
                          <span className="pz-sw-name">{ACCENT_LABELS[a]}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <Seg
                    name="pz-fontSize"
                    legend="Cỡ chữ"
                    value={prefs.fontSize}
                    onChange={(v) => setPrefs({ fontSize: v })}
                    options={[
                      { value: 'sm', label: 'Nhỏ', pre: <span className="pz-aa" style={{ fontSize: '.8rem' }}>Aa</span> },
                      { value: 'md', label: 'Vừa', pre: <span className="pz-aa" style={{ fontSize: '.95rem' }}>Aa</span> },
                      { value: 'lg', label: 'Lớn', pre: <span className="pz-aa" style={{ fontSize: '1.15rem' }}>Aa</span> },
                    ]}
                  />
                  <Seg
                    name="pz-radius"
                    legend="Độ bo góc"
                    value={prefs.radius}
                    onChange={(v) => setPrefs({ radius: v })}
                    options={[
                      { value: 'sharp', label: 'Vuông', pre: <i className="pz-sq" style={{ borderTopLeftRadius: 0 }} aria-hidden="true" /> },
                      { value: 'md', label: 'Vừa', pre: <i className="pz-sq" style={{ borderTopLeftRadius: 5 }} aria-hidden="true" /> },
                      { value: 'round', label: 'Tròn', pre: <i className="pz-sq" style={{ borderTopLeftRadius: 10 }} aria-hidden="true" /> },
                    ]}
                  />
                  <Seg
                    name="pz-motion"
                    legend="Giảm chuyển động"
                    value={prefs.motion}
                    onChange={(v) => setPrefs({ motion: v })}
                    options={[
                      { value: 'auto', label: 'Theo hệ thống' },
                      { value: 'reduce', label: 'Luôn giảm' },
                    ]}
                  />
                </section>

                {present.length > 0 ? (
                  <section className="pz-sec" aria-labelledby="pz-h-page">
                    <h3 className="pz-h" id="pz-h-page">
                      Trang này: Trang chủ
                    </h3>
                    <ul className="pz-list">
                      {BLOCKS.filter((b) => present.includes(b.id)).map((b) => (
                        <SwitchRow key={b.id} label={b.label} checked={!hiddenBlocks.includes(b.id)} onChange={(on) => toggleBlock(b.id, on)} />
                      ))}
                    </ul>
                    <p className="pz-note">Banner đầu trang luôn hiển thị.</p>
                  </section>
                ) : null}

                <section className="pz-sec" aria-labelledby="pz-h-foot">
                  <h3 className="pz-h" id="pz-h-foot">
                    Chân trang
                  </h3>
                  <Seg
                    name="pz-footer"
                    legend="Chế độ hiển thị"
                    value={prefs.footer}
                    onChange={(v) => setPrefs({ footer: v })}
                    options={[
                      { value: 'full', label: 'Đầy đủ' },
                      { value: 'compact', label: 'Gọn' },
                      { value: 'hidden', label: 'Ẩn' },
                    ]}
                    note="Gọn: logo và liên kết trên một vùng nhỏ. Ẩn: chỉ còn dòng bản quyền và nút Tùy chỉnh."
                  />
                  <ul className="pz-list" aria-label="Nhóm liên kết hiển thị ở chân trang">
                    {FOOT_GROUPS.map((g) => (
                      <SwitchRow key={g.id} label={g.label} checked={!prefs.footerHide.includes(g.id)} disabled={prefs.footer === 'hidden'} onChange={(on) => toggleGroup(g.id, on)} />
                    ))}
                  </ul>
                </section>

                <section className="pz-sec" aria-labelledby="pz-h-go">
                  <h3 className="pz-h" id="pz-h-go">
                    Luyện tập
                  </h3>
                  <AppLink route="bank" className="pz-link">
                    <span>Mở trang luyện tập</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </AppLink>
                </section>

                <section className="pz-sec" aria-labelledby="pz-h-reset">
                  <h3 className="pz-h" id="pz-h-reset">
                    Khôi phục mặc định
                  </h3>
                  {!confirming ? (
                    <div className="pz-actions">
                      <button
                        type="button"
                        className="ln-btn pz-btn"
                        aria-expanded="false"
                        onClick={() => {
                          setConfirming(true)
                          setStatus('')
                          requestAnimationFrame(() => noReset.current?.focus())
                        }}
                      >
                        Khôi phục mặc định
                      </button>
                    </div>
                  ) : (
                    <div className="pz-confirm" role="group" aria-label="Xác nhận khôi phục mặc định">
                      <p>Đưa giao diện, khối ẩn và chân trang về mặc định?</p>
                      <div className="pz-actions">
                        <button type="button" className="ln-btn ln-btn-primary pz-btn" onClick={doReset}>
                          Khôi phục
                        </button>
                        <button ref={noReset} type="button" className="ln-btn pz-btn" onClick={() => setConfirming(false)}>
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}
                  <p className="pz-note" role="status">
                    {status}
                  </p>
                </section>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="ln-icon-btn pz-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="pz-panel"
        aria-label="Giao diện và cá nhân hóa"
        onClick={() => (open ? closePanel(true) : openPanel(btnRef.current))}
      >
        {/* Hai biểu tượng cùng có mặt ở máy chủ; CSS (class dark do script ở <head> đặt trước khi vẽ) chọn cái nào hiện → không lệch hydration */}
        <Sun className="pz-ic-sun" size={20} aria-hidden="true" />
        <Moon className="pz-ic-moon" size={20} aria-hidden="true" />
        <SlidersHorizontal className="pz-ic-badge" size={11} strokeWidth={3} aria-hidden="true" />
      </button>
      {panel}
    </>
  )
}

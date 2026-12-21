/**
 * lib/prefs.ts — lớp mỏng dùng chung trong landing Next.js cho "Giao diện & Cá nhân hóa" (D2).
 *
 * Dữ liệu và hợp đồng nằm ở /public/prefs-boot.js (D1), nạp ĐỒNG BỘ trong <head> (app/layout.tsx) trước khi vẽ:
 *   localStorage["labluyen_prefs"] = { v:1, accent, fontSize, radius, density, motion, sound, confetti, nav, hide, footer, footerHide }
 *   thuộc tính trên <html>: data-accent, data-fs, data-radius, data-density, data-motion, data-foot-mode, data-foot-hide, data-hide-landing…
 * Module này KHÔNG chép lại logic làm sạch/ghi dữ liệu mà gọi window.LabPrefs (cùng một mã với SPA) → định dạng khớp 100% với D1,
 * landing và SPA cùng đọc/ghi một khóa, tab khác tự cập nhật nhờ sự kiện `storage` (prefs-boot.js lắng nghe).
 * Chế độ màu dùng khóa chung `labluyen_theme` (light | dark | system) và cơ chế sẵn có của landing: class `dark`/`light` + color-scheme trên <html>.
 *
 * Hydration: máy chủ và lần vẽ đầu của máy khách đều dùng DEFAULT_PREFS (getServerSnapshot), sau đó useSyncExternalStore
 * chuyển sang giá trị thật → không lệch HTML, không cảnh báo hydration. Phần nhìn thấy (màu, cỡ chữ…) do thuộc tính trên <html>
 * đã đặt từ trước khi vẽ nên không nháy.
 */
import { useSyncExternalStore } from 'react'

export type Accent = 'indigo' | 'teal' | 'purple' | 'amber' | 'rose'
export type FontSize = 'sm' | 'md' | 'lg'
export type Radius = 'sharp' | 'md' | 'round'
export type Density = 'cozy' | 'compact'
export type Motion = 'auto' | 'reduce'
export type FooterMode = 'full' | 'compact' | 'hidden'
export type FooterGroup = 'learn' | 'tools' | 'info'
export type ThemeMode = 'light' | 'dark' | 'system'

export interface Prefs {
  v: 1
  accent: Accent
  fontSize: FontSize
  radius: Radius
  density: Density
  motion: Motion
  sound: boolean
  confetti: boolean
  nav: { xp: boolean; search: boolean; tabbar: boolean }
  hide: Record<string, string[]>
  footer: FooterMode
  footerHide: FooterGroup[]
}

export const DEFAULT_PREFS: Prefs = {
  v: 1,
  accent: 'indigo',
  fontSize: 'md',
  radius: 'md',
  density: 'cozy',
  motion: 'auto',
  sound: true,
  confetti: true,
  nav: { xp: true, search: true, tabbar: true },
  hide: {},
  footer: 'full',
  footerHide: [],
}

export const ACCENT_ORDER: Accent[] = ['indigo', 'teal', 'purple', 'amber', 'rose']
export const ACCENT_LABELS: Record<Accent, string> = { indigo: 'Chàm', teal: 'Xanh ngọc', purple: 'Tím', amber: 'Hổ phách', rose: 'Hồng' }
// Màu thương hiệu (nút chính) và màu thứ hai của gradient — cùng bảng hex với D1 (personalize.css).
export const ACCENT_SWATCH: Record<Accent, [string, string]> = {
  indigo: ['#4f46e5', '#7c3aed'],
  teal: ['#0f766e', '#0e7490'],
  purple: ['#9333ea', '#c026d3'],
  amber: ['#b45309', '#c2410c'],
  rose: ['#e11d48', '#db2777'],
}

/** Trang dùng cho `hide` của landing (SPA dùng khóa "home", "profile"… nên không trùng). */
export const LANDING_PAGE = 'landing'

interface LabPrefsApi {
  get(): Prefs
  set(patch: Partial<Omit<Prefs, 'v' | 'nav'>> & { nav?: Partial<Prefs['nav']> }): boolean
  reset(): boolean
  subscribe(fn: (p: Prefs, source: string) => void): () => void
  canSave(): boolean
  reducedMotion(): boolean
  syncMeta?(): void
}
declare global {
  interface Window {
    LabPrefs?: LabPrefsApi
  }
}

const api = (): LabPrefsApi | null => (typeof window !== 'undefined' && window.LabPrefs ? window.LabPrefs : null)

/** false khi /prefs-boot.js không nạp được (bị chặn, lỗi mạng): bảng vẫn mở nhưng chỉ chế độ màu hoạt động. */
export const prefsAvailable = () => api() !== null

/* ---------- Kho ngoài cho useSyncExternalStore ---------- */
let snap: Prefs | null = null
let hooked: (() => void) | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function ensureHooked() {
  if (hooked) return
  const p = api()
  if (!p) return
  snap = p.get()
  hooked = p.subscribe((next) => {
    snap = next
    notify()
  })
}
function subscribe(cb: () => void) {
  listeners.add(cb)
  ensureHooked()
  return () => {
    listeners.delete(cb)
  }
}
function getSnapshot(): Prefs {
  ensureHooked()
  return snap ?? DEFAULT_PREFS
}
const getServerSnapshot = () => DEFAULT_PREFS

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
export function setPrefs(patch: Parameters<LabPrefsApi['set']>[0]): boolean {
  return api()?.set(patch) ?? false
}
export function resetPrefs(): boolean {
  return api()?.reset() ?? false
}
export const canSavePrefs = () => api()?.canSave() ?? true

/* ---------- Chế độ màu (khóa chung labluyen_theme) ---------- */
const THEME_KEY = 'labluyen_theme'
const themeListeners = new Set<() => void>()
let themeHooked = false

function readTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}
function applyTheme(mode: ThemeMode) {
  const h = document.documentElement
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  h.classList.remove('dark', 'light')
  h.classList.add(dark ? 'dark' : 'light')
  h.style.colorScheme = dark ? 'dark' : 'light'
  api()?.syncMeta?.()
}
export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    /* bộ nhớ bị chặn: vẫn áp dụng cho phiên này */
  }
  applyTheme(mode)
  themeListeners.forEach((l) => l())
}
function hookTheme() {
  if (themeHooked || typeof window === 'undefined') return
  themeHooked = true
  const again = () => {
    if (readTheme() === 'system') applyTheme('system')
    themeListeners.forEach((l) => l())
  }
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY || e.key === null) {
      applyTheme(readTheme())
      themeListeners.forEach((l) => l())
    }
  })
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', again)
}
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb)
  hookTheme()
  return () => {
    themeListeners.delete(cb)
  }
}
export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribeTheme, readTheme, () => 'system' as ThemeMode)
}

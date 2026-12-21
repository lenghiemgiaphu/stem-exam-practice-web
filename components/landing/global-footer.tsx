'use client'

import { usePathname } from 'next/navigation'
import { Footer } from './footer'

/**
 * Chân trang cho MỌI trang của phần Next.js (đặt ở app/layout.tsx).
 * Landing ("/") đã tự vẽ <Footer /> bên trong khối .landing (app/page.tsx) nên ở đó không vẽ lần hai.
 * Trang khác (hiện có /admin/analytics, và trang 404 mặc định của Next) nhận chân trang này. Route /api/* không phải trang nên không có.
 * Muốn bỏ chân trang ở một đường dẫn (vd. bảng quản trị): thêm tiền tố vào SKIP.
 */
const SKIP: string[] = []

export function GlobalFooter() {
  const path = usePathname() || '/'
  if (path === '/' || SKIP.some((p) => path.startsWith(p))) return null
  return <Footer />
}

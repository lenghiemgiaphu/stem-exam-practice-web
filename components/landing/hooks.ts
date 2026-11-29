'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'

/** true khi phần tử đang trong màn hình VÀ tab đang hiển thị — dùng để tạm dừng mọi animation vòng lặp. */
export function useActive<T extends Element>(margin = '0px'): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin, threshold: 0.15 })
    io.observe(el)
    const onVis = () => setVisible(!document.hidden)
    onVis()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [margin])
  return [ref, inView && visible]
}

/** true nếu người dùng bật prefers-reduced-motion (false khi SSR). */
export function usePrefersReduced(): boolean {
  const [r, setR] = useState(false)
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    setR(m.matches)
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}

/** true nếu thiết bị có con trỏ chính xác + hover (không phải cảm ứng). */
export function useFinePointer(): boolean {
  const [f, setF] = useState(false)
  useEffect(() => {
    setF(window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  }, [])
  return f
}

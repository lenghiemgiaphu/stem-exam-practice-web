'use client'

import { useActive } from './hooks'

/** Bọc phần có animation CSS vòng lặp: đặt data-paused khi ngoài màn hình hoặc tab ẩn. */
export function PauseWhenHidden({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const [ref, active] = useActive<HTMLDivElement>('120px')
  return (
    <div ref={ref} data-paused={!active} className={className} style={style}>
      {children}
    </div>
  )
}

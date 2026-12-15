import type { ReactNode } from 'react'

/**
 * Biểu đồ SVG thuần cho trang quản trị (không thêm thư viện: recharts chưa có trong pnpm-lock.yaml nên không cài được
 * mà không làm hỏng `pnpm install --frozen-lockfile`). Màu lấy từ `currentColor` + lớp Tailwind nên tự đổi theo sáng/tối.
 * Mọi biểu đồ có role="img" + aria-label tóm tắt; số liệu cũng được ghi trong <title> của từng điểm và trong chú giải.
 */

export interface Point {
  label: string
  value: number
}
export interface Series {
  name: string
  /** Lớp màu chữ Tailwind, ví dụ 'text-indigo-500' — nét vẽ dùng currentColor. */
  tone: string
  data: Point[]
}

const nfmt = new Intl.NumberFormat('vi-VN')
const defaultFormat = (n: number) => nfmt.format(Math.round(n * 100) / 100)

const GRID = 'stroke-slate-200 dark:stroke-slate-700'
const AXIS = 'fill-slate-500 dark:fill-slate-400'

function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

export const NoData = () => <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Chưa có dữ liệu trong bộ lọc này.</p>

export function Legend({ items }: { items: { name: string; tone: string; note?: string }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
      {items.map((i) => (
        <li key={i.name} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full bg-current ${i.tone}`} />
          {i.name}
          {i.note && <span className="text-slate-500 dark:text-slate-400">{i.note}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Đường theo ngày (một hoặc nhiều chuỗi, cùng trục x). */
export function LineChart({ series, format = defaultFormat, area = false, height = 200 }: { series: Series[]; format?: (n: number) => string; area?: boolean; height?: number }) {
  const first = series[0]?.data ?? []
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.data.map((d) => d.value))))
  if (first.length === 0 || series.every((s) => s.data.every((d) => d.value === 0))) return <NoData />
  const W = 640
  const H = height
  const L = 44
  const R = 10
  const T = 10
  const B = 24
  const n = first.length
  const x = (i: number) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1))
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  const step = Math.max(1, Math.ceil(n / 8))
  const summary = series.map((s) => `${s.name}: tổng ${format(s.data.reduce((a, d) => a + d.value, 0))}, cao nhất ${format(Math.max(...s.data.map((d) => d.value)))}`).join('; ')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Biểu đồ đường theo ngày. ${summary}`} className="block h-auto w-full overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} className={GRID} strokeWidth={1} />
            <text x={L - 6} y={y(max * f) + 4} textAnchor="end" fontSize={10} className={AXIS}>
              {format(max * f)}
            </text>
          </g>
        ))}
        {first.map((d, i) => (i % step === 0 ? (
          <text key={d.label + i} x={x(i)} y={H - 6} textAnchor="middle" fontSize={10} className={AXIS}>
            {d.label}
          </text>
        ) : null))}
        {series.map((s) => {
          const pts = s.data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`)
          return (
            <g key={s.name} className={s.tone}>
              {area && n > 1 && <polygon points={`${x(0).toFixed(1)},${y(0)} ${pts.join(' ')} ${x(n - 1).toFixed(1)},${y(0)}`} fill="currentColor" opacity={0.16} />}
              {n > 1 && <polyline points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />}
              {s.data.map((d, i) => (
                <circle key={d.label + i} cx={x(i)} cy={y(d.value)} r={n > 40 ? 0 : 3.2} fill="currentColor" className="stroke-white dark:stroke-slate-900" strokeWidth={1.5}>
                  <title>{`${d.label} · ${s.name}: ${format(d.value)}`}</title>
                </circle>
              ))}
            </g>
          )
        })}
      </svg>
      {series.length > 1 && <Legend items={series.map((s) => ({ name: s.name, tone: s.tone }))} />}
    </div>
  )
}

/** Cột nhóm theo hạng mục (ví dụ theo môn): mỗi hạng mục có nhiều chuỗi. */
export function GroupedBars({ categories, series, format = defaultFormat }: { categories: string[]; series: { name: string; tone: string; values: number[] }[]; format?: (n: number) => string }) {
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)))
  if (!categories.length || series.every((s) => s.values.every((v) => v === 0))) return <NoData />
  const W = 640
  const H = 220
  const L = 44
  const T = 10
  const B = 40
  const slot = (W - L - 10) / categories.length
  const bw = Math.min(34, (slot * 0.7) / series.length)
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  const summary = categories.map((c, i) => `${c}: ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(', ')}`).join('; ')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Biểu đồ cột theo hạng mục. ${summary}`} className="block h-auto w-full overflow-visible">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - 10} y1={y(max * f)} y2={y(max * f)} className={GRID} strokeWidth={1} />
            <text x={L - 6} y={y(max * f) + 4} textAnchor="end" fontSize={10} className={AXIS}>
              {format(max * f)}
            </text>
          </g>
        ))}
        {categories.map((c, i) => {
          const cx = L + slot * i + slot / 2
          return (
            <g key={c}>
              {series.map((s, k) => {
                const bx = cx - (bw * series.length) / 2 + k * bw
                const v = s.values[i] ?? 0
                return (
                  <rect key={s.name} x={bx} y={y(v)} width={bw - 2} height={Math.max(v ? 2 : 0, y(0) - y(v))} rx={3} fill="currentColor" className={s.tone}>
                    <title>{`${c} · ${s.name}: ${format(v)}`}</title>
                  </rect>
                )
              })}
              <text x={cx} y={H - 20} textAnchor="middle" fontSize={11} fontWeight={600} className="fill-slate-700 dark:fill-slate-200">
                {c.length > 10 ? `${c.slice(0, 9)}…` : c}
              </text>
              <text x={cx} y={H - 6} textAnchor="middle" fontSize={10} className={AXIS}>
                {series.map((s) => format(s.values[i] ?? 0)).join(' · ')}
              </text>
            </g>
          )
        })}
      </svg>
      <Legend items={series.map((s) => ({ name: s.name, tone: s.tone }))} />
    </div>
  )
}

/** Donut + chú giải có số và % (không chỉ dựa vào màu). */
export function Donut({ slices, centerLabel = 'tổng', format = defaultFormat }: { slices: { label: string; value: number; tone: string }[]; centerLabel?: string; format?: (n: number) => string }) {
  const total = slices.reduce((a, s) => a + s.value, 0)
  if (!total) return <NoData />
  const R = 52
  const C = 2 * Math.PI * R
  let acc = 0
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 140 140" role="img" aria-label={`Biểu đồ tròn: ${slices.map((s) => `${s.label} ${Math.round((s.value / total) * 100)}%`).join(', ')}`} className="h-40 w-40 flex-none -rotate-90">
        <circle cx={70} cy={70} r={R} fill="none" strokeWidth={22} className="stroke-slate-100 dark:stroke-slate-800" />
        {slices.map((s) => {
          const len = (s.value / total) * C
          const el = (
            <circle key={s.label} cx={70} cy={70} r={R} fill="none" strokeWidth={22} stroke="currentColor" className={s.tone} strokeDasharray={`${Math.max(0, len - 1.5)} ${C - Math.max(0, len - 1.5)}`} strokeDashoffset={-acc}>
              <title>{`${s.label}: ${format(s.value)} (${((s.value / total) * 100).toFixed(1)}%)`}</title>
            </circle>
          )
          acc += len
          return el
        })}
        <g className="rotate-90 origin-center" transform="rotate(90 70 70)">
          <text x={70} y={68} textAnchor="middle" fontSize={17} fontWeight={800} className="fill-slate-900 dark:fill-slate-100">
            {format(total)}
          </text>
          <text x={70} y={84} textAnchor="middle" fontSize={9} className={AXIS}>
            {centerLabel}
          </text>
        </g>
      </svg>
      <ul className="w-full min-w-0 space-y-2 text-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="inline-flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
              <span aria-hidden="true" className={`h-3 w-3 flex-none rounded-full bg-current ${s.tone}`} />
              <span className="truncate" title={s.label}>
                {s.label}
              </span>
            </span>
            <span className="flex-none font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {format(s.value)} <span className="font-normal text-slate-500 dark:text-slate-400">· {((s.value / total) * 100).toFixed(1)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Đường nhỏ cho thẻ KPI (trang trí; giá trị đã có ở số lớn nên ẩn khỏi trình đọc màn hình). */
export function Sparkline({ values, tone = 'text-indigo-500' }: { values: number[]; tone?: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) return <div className="h-8" aria-hidden="true" />
  const W = 120
  const H = 32
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => `${((i * W) / (values.length - 1)).toFixed(1)},${(H - 3 - ((v - min) / span) * (H - 6)).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className={`h-8 w-full overflow-visible ${tone}`} preserveAspectRatio="none">
      <polygon points={`0,${H} ${pts.join(' ')} ${W},${H}`} fill="currentColor" opacity={0.14} />
      <polyline points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Mũi tên so với kỳ trước: chữ + ký hiệu, không chỉ dựa vào màu. `goodWhenUp=false` cho chỉ số càng thấp càng tốt (ví dụ chi phí). */
export function Delta({ now, prev, kind = 'relative', goodWhenUp = true }: { now: number | null | undefined; prev: number | null | undefined; kind?: 'relative' | 'points'; goodWhenUp?: boolean }): ReactNode {
  if (now == null || prev == null) return <span className="text-xs text-slate-400 dark:text-slate-500">chưa có kỳ trước để so sánh</span>
  const diff = now - prev
  if (Math.abs(diff) < 1e-9) return <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">■ không đổi so với kỳ trước</span>
  const up = diff > 0
  const good = up === goodWhenUp
  let text: string
  if (kind === 'points') text = `${Math.abs(diff * 100).toFixed(1)} điểm %`
  else if (prev === 0) text = 'mới phát sinh'
  else text = `${Math.abs((diff / prev) * 100).toFixed(1)}%`
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${good ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
      <span aria-hidden="true">{up ? '▲' : '▼'}</span>
      {text}
      <span className="font-medium text-slate-500 dark:text-slate-400">so với kỳ trước</span>
      <span className="sr-only">{up ? ' (tăng)' : ' (giảm)'}</span>
    </span>
  )
}

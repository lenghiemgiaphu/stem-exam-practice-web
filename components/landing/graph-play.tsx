'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import LabGraph from '@/public/graph.js'
import { AppLink } from './app-link'

/**
 * Màn đầu landing: một câu hỏi thật của ngân hàng (mat_12_01 trong public/data-math.js) làm được ngay tại chỗ.
 * Đồ thị do public/graph.js vẽ, cùng mã với đồ thị trong lời giải của ứng dụng học, nên đây không phải ảnh minh họa.
 */
const COEF = [2, 0, -3, 1]
const OPTIONS = [
  { k: 'A', t: '(0; 2)' },
  { k: 'B', t: '(−∞; 0)' },
  { k: 'C', t: '(−1; 1)' },
  { k: 'D', t: '(1; 3)' },
]
const ANSWER = 'B'
const TOPIC = `practice/Math/12/${encodeURIComponent('Ứng dụng đạo hàm khảo sát hàm số')}?n=5`

export function GraphPlay() {
  const box = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const markup = useMemo(() => ({ __html: LabGraph.html(COEF, { id: 'hero', start: -1 }) }), [])
  useEffect(() => (box.current ? LabGraph.mount(box.current) : undefined), [])
  const right = picked === ANSWER

  return (
    <div className="ln-sheet">
      <p className="ln-sheet-q">
        Hàm số <i>y</i> = <i>x</i>³ − 3<i>x</i>² + 2 đồng biến trên khoảng nào sau đây?
      </p>
      <p className="ln-sheet-hint">Kéo điểm M dọc đồ thị rồi chọn đáp án.</p>
      <div ref={box} dangerouslySetInnerHTML={markup} />
      <div role="group" aria-label="Các đáp án" className="ln-opts">
        {OPTIONS.map((o) => {
          const state = picked === o.k ? (right ? 'correct' : 'wrong') : undefined
          return (
            <button key={o.k} type="button" className="ln-opt" data-state={state} aria-pressed={picked === o.k} onClick={() => setPicked(o.k)}>
              <b>{o.k}</b>
              {o.t}
              {state && <span className="ln-sr">{right ? 'Đúng' : 'Sai'}</span>}
            </button>
          )
        })}
      </div>
      <div aria-live="polite" className="ln-sheet-fb">
        {!picked && <p className="ln-note">Chọn một đáp án để xem giải thích.</p>}
        {picked && right && (
          <p>
            <b>Đúng rồi.</b> <i>y</i>′ = 3<i>x</i>(<i>x</i> − 2) dương khi <i>x</i> &lt; 0 hoặc <i>x</i> &gt; 2, nên đồ thị đi lên trên (−∞; 0) và (2; +∞).{' '}
            <AppLink route={TOPIC} className="ln-link">
              Làm tiếp chuyên đề này
            </AppLink>
          </p>
        )}
        {picked && !right && (
          <p>
            <b>Chưa đúng.</b> Trong khoảng {OPTIONS.find((o) => o.k === picked)?.t} có đoạn đồ thị đi xuống. Kéo M qua khoảng đó để thấy.
          </p>
        )}
      </div>
    </div>
  )
}

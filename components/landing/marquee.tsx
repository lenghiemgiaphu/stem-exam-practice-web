import { PauseWhenHidden } from './pause'

type T = { t: string; s: 'Math' | 'Physics' | 'Chemistry' | 'Biology' | 'English' }

// Tên chuyên đề lấy từ ngân hàng câu hỏi thật (public/data*.js).
const ROW_1: T[] = [
  { t: 'Động học chất điểm', s: 'Physics' },
  { t: 'Đạo hàm', s: 'Math' },
  { t: 'Sự điện li', s: 'Chemistry' },
  { t: 'Di truyền học', s: 'Biology' },
  { t: 'Mệnh đề quan hệ', s: 'English' },
  { t: 'Các định luật Newton', s: 'Physics' },
  { t: 'Nguyên hàm và tích phân', s: 'Math' },
  { t: 'Liên kết hóa học', s: 'Chemistry' },
  { t: 'Quang hợp ở thực vật', s: 'Biology' },
  { t: 'Câu điều kiện', s: 'English' },
  { t: 'Dao động điều hòa', s: 'Physics' },
  { t: 'Hàm số bậc hai', s: 'Math' },
]
const ROW_2: T[] = [
  { t: 'Sóng cơ và sóng âm', s: 'Physics' },
  { t: 'Cấu tạo nguyên tử', s: 'Chemistry' },
  { t: 'Xác suất có điều kiện', s: 'Math' },
  { t: 'Cấu trúc tế bào', s: 'Biology' },
  { t: 'Thì của động từ', s: 'English' },
  { t: 'Điện trường', s: 'Physics' },
  { t: 'Ester – Lipid', s: 'Chemistry' },
  { t: 'Cấp số cộng và cấp số nhân', s: 'Math' },
  { t: 'Tiến hóa', s: 'Biology' },
  { t: 'Câu tường thuật', s: 'English' },
  { t: 'Giao thoa sóng và ánh sáng', s: 'Physics' },
  { t: 'Vectơ và hệ tọa độ trong không gian', s: 'Math' },
]

function Track({ items, hidden }: { items: T[]; hidden?: boolean }) {
  return (
    <ul className="ln-track" aria-hidden={hidden || undefined} style={{ listStyle: 'none', margin: 0 }}>
      {items.map((c, i) => (
        <li key={`${c.t}-${i}`} className="ln-chip" data-s={c.s}>
          <i aria-hidden="true" />
          {c.t}
        </li>
      ))}
    </ul>
  )
}

export function Marquee() {
  return (
    <PauseWhenHidden>
      <div className="ln-marquee" role="region" aria-label="Một số chuyên đề có trong ngân hàng câu hỏi">
        <div className="ln-row">
          <Track items={ROW_1} />
          <Track items={ROW_1} hidden />
        </div>
        <div className="ln-row" data-rev="true">
          <Track items={ROW_2} />
          <Track items={ROW_2} hidden />
        </div>
      </div>
    </PauseWhenHidden>
  )
}

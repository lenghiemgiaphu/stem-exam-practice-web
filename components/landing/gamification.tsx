// Tên huy hiệu lấy từ hệ thống thành tích thật (public/game.js).
const BADGES = [
  { n: 'Bước đầu tiên', s: 'Math' },
  { n: 'Một tuần bền bỉ', s: 'Chemistry' },
  { n: 'Điểm tuyệt đối', s: 'Biology' },
  { n: 'Cỗ máy kiến thức', s: 'Physics' },
  { n: 'Dọn sạch sổ tay', s: 'English' },
  { n: 'Chim sớm', s: 'Chemistry' },
] as const

export function Gamification() {
  return (
    <section className="ln-section" aria-labelledby="game-title">
      <div className="ln-wrap ln-game">
        <div>
          <h2 id="game-title" className="ln-h2">
            Học đều thì lên cấp, có huy hiệu
          </h2>
          <p className="ln-lead">Mỗi câu làm đúng và mỗi ngày học đều được tính XP. Tiến độ lưu ngay trong trình duyệt của bạn.</p>
          <div className="ln-level">
            <p className="ln-level-top">
              <span>Cấp 5</span>
              <span>Còn 120 XP</span>
            </p>
            <div className="ln-xpbar" role="progressbar" aria-label="Tiến độ lên cấp (ví dụ minh họa)" aria-valuemin={0} aria-valuemax={100} aria-valuenow={68}>
              <i style={{ width: '68%' }} />
            </div>
            <p className="ln-badge-demo">Ví dụ minh họa</p>
          </div>
        </div>
        <ul className="ln-shelf" aria-label="Một số huy hiệu">
          {BADGES.map(({ n, s }) => (
            <li key={n} className="ln-medal" data-s={s}>
              <Seal />
              {n}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Con dấu răng cưa dùng chung cho mọi huy hiệu; màu theo currentColor. */
function Seal() {
  const pts = Array.from({ length: 32 }, (_, i) => {
    const a = (i * Math.PI) / 16
    const r = i % 2 ? 17 : 20
    return `${(20 + r * Math.cos(a)).toFixed(1)},${(20 + r * Math.sin(a)).toFixed(1)}`
  }).join(' ')
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <polygon points={pts} fill="currentColor" />
      <path d="M12.5 20.5l5 5 10-11" fill="none" stroke="var(--t)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

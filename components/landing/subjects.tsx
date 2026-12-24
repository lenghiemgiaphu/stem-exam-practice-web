import { AppLink } from './app-link'

/**
 * Năm môn, mỗi môn một nét vẽ lấy từ chính nội dung môn đó. Chấm vàng là "điểm M" của màn đầu, đặt ở chỗ đáng chú ý nhất:
 * đỉnh parabol, đỉnh sóng, nhóm thế trên vòng benzen, một cặp base, âm tiết mang trọng âm.
 * Tên chuyên đề và lớp phải khớp ngân hàng câu hỏi (e2e/landing.spec.mjs kiểm từng liên kết).
 */
const helix = (phase: number) =>
  Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${(i * 4.9).toFixed(1)} ${(50 + 34 * Math.sin((i / 60) * Math.PI * 3 + phase)).toFixed(1)}`).join('')
const RUNGS = [4, 8, 12, 16, 24, 28, 32, 36, 44, 48, 52, 56].map((i) => ({ x: i * 4.9, h: 34 * Math.sin((i / 60) * Math.PI * 3) }))
const wave = Array.from({ length: 73 }, (_, i) => `${i ? 'L' : 'M'}${(i * 5.5).toFixed(1)} ${(50 - 34 * Math.sin((i / 72) * Math.PI * 4)).toFixed(1)}`).join('')

const ART = {
  Math: (
    <svg viewBox="0 0 396 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <path className="thin" d="M0 84H290M40 0V100" />
      <path d="M70 4Q150 172 230 4" />
      <circle cx="150" cy="88" r="8" />
      <text x="262" y="42">x² − 4x + 3</text>
    </svg>
  ),
  Physics: (
    <svg viewBox="0 0 396 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <path className="thin" d="M0 50H396" />
      <path d={wave} />
      <circle cx="49.5" cy="16" r="8" />
    </svg>
  ),
  Chemistry: (
    <svg viewBox="0 0 260 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <path d="M50 8L86 29V71L50 92L14 71V29Z" />
      <path d="M50 20L75 34.5M75 65.5L50 80M25 65.5V34.5" />
      <path d="M86 29L118 11" />
      <circle cx="118" cy="11" r="8" />
      <text x="136" y="24">OH</text>
    </svg>
  ),
  Biology: (
    <svg viewBox="0 0 296 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      {RUNGS.map((r) => (
        <line key={r.x} className="thin" x1={r.x.toFixed(1)} x2={r.x.toFixed(1)} y1={(50 - r.h).toFixed(1)} y2={(50 + r.h).toFixed(1)} />
      ))}
      <path d={helix(0)} />
      <path d={helix(Math.PI)} />
      <circle cx="147" cy="16" r="8" />
    </svg>
  ),
  English: (
    <svg viewBox="0 0 260 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <text x="0" y="76">pho·to·gra·pher</text>
      <circle cx="80" cy="34" r="8" />
    </svg>
  ),
}

type Topic = [grade: number, name: string]
const SUBJECTS: { k: keyof typeof ART; name: string; topics: Topic[] }[] = [
  { k: 'Math', name: 'Toán', topics: [[10, 'Hàm số bậc hai'], [11, 'Đạo hàm'], [12, 'Nguyên hàm và tích phân'], [12, 'Xác suất có điều kiện']] },
  { k: 'Physics', name: 'Vật lí', topics: [[11, 'Dao động điều hòa'], [11, 'Sóng dừng'], [11, 'Điện trường'], [12, 'Khí lí tưởng']] },
  { k: 'Chemistry', name: 'Hóa học', topics: [[10, 'Cấu tạo nguyên tử'], [11, 'Sự điện li'], [12, 'Ester – Lipid']] },
  { k: 'Biology', name: 'Sinh học', topics: [[10, 'Cấu trúc tế bào'], [12, 'Di truyền học'], [12, 'Tiến hóa']] },
  { k: 'English', name: 'Tiếng Anh', topics: [[11, 'Mệnh đề quan hệ'], [11, 'Trọng âm'], [12, 'Đọc hiểu và từ vựng']] },
]

export function Subjects() {
  return (
    <section id="mon-hoc" className="ln-section" aria-labelledby="subj-title">
      <div className="ln-wrap">
        <h2 id="subj-title" className="ln-h2">
          Chọn một môn để bắt đầu
        </h2>
        <ul className="ln-subjects" style={{ listStyle: 'none', padding: 0, marginBottom: 0 }}>
          {SUBJECTS.map((s) => (
            <li key={s.k} className="ln-subj" data-s={s.k}>
              <h3>
                <AppLink route={`bank/${s.k}`}>{s.name}</AppLink>
              </h3>
              <div className="ln-subj-art">{ART[s.k]}</div>
              <ul className="ln-topics" aria-label={`Một số chuyên đề ${s.name}`}>
                {s.topics.map(([grade, t]) => (
                  <li key={t}>
                    <AppLink route={`practice/${s.k}/${grade}/${encodeURIComponent(t)}`}>{t}</AppLink>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

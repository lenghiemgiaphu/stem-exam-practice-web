'use client'

import { useRef, useState } from 'react'

type Tab = 'hs' | 'gv'
const DATA: Record<Tab, { t: string; d: string }[]> = {
  hs: [
    { t: 'Luyện theo chuyên đề', d: 'Chọn môn, lớp, chuyên đề rồi làm từng câu và xem lời giải ngay.' },
    { t: 'Đề thi thử có bấm giờ', d: 'Làm đề như thi thật, chấm điểm thang 10 và lưu vào lịch sử.' },
    { t: 'Gia sư AI', d: 'Hỏi lại khi chưa hiểu. AI có thể sai, hãy đối chiếu với sách giáo khoa.' },
    { t: 'Ôn tập ngắt quãng', d: 'Câu sai được nhắc lại để bạn ghi nhớ lâu hơn.' },
    { t: 'XP, chuỗi ngày và huy hiệu', d: 'Học đều mỗi ngày để lên cấp và mở khóa huy hiệu.' },
    { t: 'Dùng được trên điện thoại', d: 'Giao diện ưu tiên màn hình nhỏ, không cần cài ứng dụng.' },
  ],
  gv: [
    { t: 'Tạo phòng đấu trực tiếp', d: 'Chia sẻ mã 6 số hoặc liên kết; tối đa 200 học sinh mỗi phòng.' },
    { t: 'Quiz AI từ tài liệu', d: 'Tạo bộ câu hỏi từ PDF, Word, PowerPoint hoặc YouTube. Cần rà soát lại trước khi dùng.' },
    { t: 'Xem nhanh kết quả', d: 'Bảng xếp hạng theo thời gian thực giúp nắm được lớp đang yếu ở đâu.' },
    { t: 'Xuất đề để in', d: 'Xuất đề thi sang PDF hoặc in trực tiếp để dùng trên lớp.' },
  ],
}

export function Audience() {
  const [tab, setTab] = useState<Tab>('hs')
  const refs = useRef<Record<Tab, HTMLButtonElement | null>>({ hs: null, gv: null })
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      const next: Tab = e.key === 'ArrowRight' || e.key === 'End' ? 'gv' : 'hs'
      setTab(next)
      refs.current[next]?.focus()
    }
  }
  const tabs: { id: Tab; label: string }[] = [
    { id: 'hs', label: 'Học sinh' },
    { id: 'gv', label: 'Giáo viên' },
  ]
  return (
    <section className="ln-section" aria-labelledby="aud-title">
      <div className="ln-wrap">
        <h2 id="aud-title" className="ln-h2">
          Dùng một mình hoặc dùng cho cả lớp
        </h2>
        <div className="ln-seg" role="tablist" aria-label="Đối tượng sử dụng" onKeyDown={onKey}>
          {tabs.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tabs.map((t) => (
          <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} className="ln-benefits" hidden={tab !== t.id}>
            {DATA[t.id].map((b) => (
              <div key={b.t} className="ln-benefit">
                <h3>{b.t}</h3>
                <p>{b.d}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

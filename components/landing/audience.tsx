'use client'

import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Clock, Sparkles, Repeat, Trophy, Smartphone, Users, Upload, TrendingUp, Printer } from 'lucide-react'

type Tab = 'hs' | 'gv'
const DATA: Record<Tab, { icon: React.ElementType; t: string; d: string }[]> = {
  hs: [
    { icon: BookOpen, t: 'Luyện theo chuyên đề', d: 'Chọn môn, lớp, chuyên đề rồi làm từng câu và xem lời giải ngay.' },
    { icon: Clock, t: 'Đề thi thử có bấm giờ', d: 'Làm đề như thi thật, chấm điểm thang 10 và lưu vào lịch sử.' },
    { icon: Sparkles, t: 'Gia sư AI', d: 'Hỏi lại khi chưa hiểu. AI có thể sai — hãy đối chiếu với sách giáo khoa.' },
    { icon: Repeat, t: 'Ôn tập ngắt quãng', d: 'Câu sai được nhắc lại để bạn ghi nhớ lâu hơn.' },
    { icon: Trophy, t: 'XP, chuỗi ngày và huy hiệu', d: 'Học đều mỗi ngày để lên cấp và mở khóa huy hiệu.' },
    { icon: Smartphone, t: 'Dùng được trên điện thoại', d: 'Giao diện ưu tiên màn hình nhỏ, không cần cài ứng dụng.' },
  ],
  gv: [
    { icon: Users, t: 'Tạo phòng đấu trực tiếp', d: 'Chia sẻ mã 6 số hoặc liên kết; tối đa 200 học sinh mỗi phòng.' },
    { icon: Upload, t: 'Quiz AI từ tài liệu', d: 'Tạo bộ câu hỏi từ PDF, Word, PowerPoint hoặc YouTube. Cần rà soát lại trước khi dùng.' },
    { icon: TrendingUp, t: 'Xem nhanh kết quả', d: 'Bảng xếp hạng theo thời gian thực giúp nắm được lớp đang yếu ở đâu.' },
    { icon: Printer, t: 'Xuất đề để in', d: 'Xuất đề thi sang PDF hoặc in trực tiếp để dùng trên lớp.' },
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
        <p className="ln-eyebrow">Dành cho ai</p>
        <h2 id="aud-title" className="ln-h2">
          Một nền tảng, hai cách dùng
        </h2>
        <div style={{ marginTop: '1.5rem' }}>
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
                {tab === t.id && <motion.span layoutId="aud-pill" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            className="ln-benefits"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {DATA[tab].map(({ icon: Icon, t, d }) => (
              <div key={t} className="ln-benefit">
                <span className="ic">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span>
                  <b>{t}</b>
                  <span className="t">{d}</span>
                </span>
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}

import { AppLink } from './app-link'
import { GraphPlay } from './graph-play'
import { LANDING_STATS } from '@/lib/landing-stats'

export function Hero() {
  return (
    <section className="ln-hero" aria-labelledby="hero-title">
      <div className="ln-wrap ln-hero-grid">
        <div className="ln-hero-text">
          <h1 id="hero-title" className="ln-h1">
            Tự tay thử, rồi mới chọn đáp án
          </h1>
          <p className="ln-lead">
            LabLuyen có {LANDING_STATS.questions} câu hỏi Toán, Lý, Hóa, Sinh, Anh cho kỳ thi THPT, câu nào cũng có lời giải. Có thêm {LANDING_STATS.exams} đề bấm giờ chấm theo thang 10.
          </p>
          <div className="ln-actions">
            <AppLink route="bank" className="ln-btn ln-btn-primary ln-btn-lg">
              Bắt đầu luyện tập
            </AppLink>
            <AppLink route="exams" className="ln-btn ln-btn-ghost ln-btn-lg">
              Làm đề thi thử
            </AppLink>
          </div>
          <p className="ln-note">Miễn phí, mở lên là làm, không cần tài khoản.</p>
        </div>
        <GraphPlay />
      </div>
    </section>
  )
}

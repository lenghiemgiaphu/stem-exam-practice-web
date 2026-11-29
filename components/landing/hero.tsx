import { AppLink } from './app-link'
import { CountUp, ExamCard, HeroBackdrop, MagnetLink, RotatingWord } from './hero-client'
import { LANDING_STATS } from '@/lib/landing-stats'

export function Hero() {
  return (
    <section className="ln-hero" aria-labelledby="hero-title">
      <HeroBackdrop />
      <div className="ln-wrap ln-hero-grid">
        <div>
          <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem', listStyle: 'none', padding: 0, margin: 0 }} aria-label="Điểm nổi bật">
            <li className="ln-pill">5 môn cốt lõi</li>
            <li className="ln-pill">Chương trình THPT</li>
            <li className="ln-pill">Dùng ngay, không cần đăng ký</li>
          </ul>
          <h1 id="hero-title" className="ln-h1" style={{ marginTop: '1.5rem' }}>
            <span className="ln-sr">Chinh phục Toán, Lý, Hóa, Sinh, Anh cùng đề thi như thật.</span>
            <span aria-hidden="true">
              Chinh phục <RotatingWord /> cùng đề thi như thật.
            </span>
          </h1>
          <p className="ln-lead" style={{ fontSize: '1.15rem' }}>
            Ngân hàng câu hỏi theo chuyên đề, đề thi thử có đồng hồ đếm ngược, chấm điểm thang 10, gia sư AI giải thích từng câu và đấu trắc nghiệm trực tiếp cùng cả lớp.
          </p>
          <div style={{ marginTop: '2rem', display: 'flex', flexWrap: 'wrap', gap: '.75rem', alignItems: 'center' }}>
            <MagnetLink route="bank">Bắt đầu luyện tập</MagnetLink>
            <AppLink route="exams" className="ln-btn ln-btn-ghost ln-btn-lg">
              Làm đề thi thử
            </AppLink>
          </div>
          <dl className="ln-stats">
            <div style={{ display: 'flex', flexDirection: 'column-reverse' }}>
              <dt className="ln-stat-l">Câu hỏi</dt>
              <dd className="ln-stat-n" style={{ margin: 0 }}>
                <CountUp to={LANDING_STATS.questions} />
              </dd>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column-reverse' }}>
              <dt className="ln-stat-l">Chuyên đề</dt>
              <dd className="ln-stat-n" style={{ margin: 0 }}>
                <CountUp to={LANDING_STATS.topics} />
              </dd>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column-reverse' }}>
              <dt className="ln-stat-l">Đề thi</dt>
              <dd className="ln-stat-n" style={{ margin: 0 }}>
                <CountUp to={LANDING_STATS.exams} />
              </dd>
            </div>
          </dl>
        </div>
        <ExamCard />
      </div>
    </section>
  )
}

import { AppLink } from './app-link'

export function Footer() {
  return (
    <footer className="ln-footer">
      <div className="ln-wrap" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2rem' }}>
        <div style={{ maxWidth: '22rem' }}>
          <p className="ln-logo">
            Lab<span style={{ color: 'var(--brand)' }}>Luyen</span>
          </p>
          <p style={{ marginTop: '.6rem', fontSize: '.88rem', lineHeight: 1.65, color: 'var(--muted)' }}>
            Nền tảng luyện thi THPT môn Toán – Vật lí – Hóa học – Sinh học – Tiếng Anh. Dữ liệu học tập được lưu trên thiết bị của bạn.
          </p>
        </div>
        <nav aria-label="Liên kết chân trang">
          <ul className="ln-links" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            <li><AppLink route="bank">Ngân hàng câu hỏi</AppLink></li>
            <li><AppLink route="exams">Đề thi</AppLink></li>
            <li><AppLink route="ai-quiz">Quiz AI</AppLink></li>
            <li><AppLink route="live">Đấu trực tiếp</AppLink></li>
            <li><AppLink route="about">Giới thiệu</AppLink></li>
          </ul>
        </nav>
      </div>
    </footer>
  )
}

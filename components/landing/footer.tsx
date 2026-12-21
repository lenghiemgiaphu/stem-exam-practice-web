import { AppLink } from './app-link'
import { FooterPrefsButton, FooterTopButton } from './footer-actions'

/**
 * Chân trang landing (D2) — tương đương chân trang mới của SPA (public/index.html): thương hiệu · Học & luyện tập · Công cụ · Thông tin,
 * thanh đáy: bản quyền, ghi chú đề thi, dòng dữ liệu, nút "Lên đầu trang". 4 cột ở máy tính, 2 cột ở máy tính bảng, xếp gọn ở điện thoại.
 * Liên kết dùng <AppLink route="…"> như navbar (đường dẫn vào SPA do AppLink quyết định). Nhóm có data-foot="…" để chế độ Gọn/Ẩn và
 * ẩn từng nhóm (thuộc tính data-foot-mode / data-foot-hide trên <html>, do /prefs-boot.js đặt trước khi vẽ) hoạt động như ở SPA.
 * Là Server Component; chỉ hai nút ở thanh đáy là Client Component.
 */
const GROUPS: { id: 'learn' | 'tools' | 'info'; title: string; links: { route: string; label: string }[] }[] = [
  {
    id: 'learn',
    title: 'Học & luyện tập',
    links: [
      { route: 'bank', label: 'Luyện tập' },
      { route: 'exams', label: 'Đề thi' },
      { route: 'review', label: 'Ôn tập' },
      { route: 'plan', label: 'Kế hoạch học' },
      { route: 'mistakes', label: 'Sổ tay lỗi sai' },
      { route: 'flashcards', label: 'Thẻ ghi nhớ' },
    ],
  },
  {
    id: 'tools',
    title: 'Công cụ',
    links: [
      { route: 'ai-quiz', label: 'Quiz AI' },
      { route: 'builder', label: 'Trình tạo đề' },
      { route: 'live', label: 'Đấu trực tiếp' },
      { route: 'stats', label: 'Thống kê' },
      { route: 'history', label: 'Lịch sử' },
    ],
  },
  {
    id: 'info',
    title: 'Thông tin',
    links: [
      { route: 'profile', label: 'Thành tích' },
      { route: 'about', label: 'Giới thiệu' },
      { route: 'privacy', label: 'Quyền riêng tư & dữ liệu' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="lab-foot" id="chan-trang">
      <div className="lab-foot-in">
        <div className="lab-foot-grid">
          <div data-foot="brand" className="lab-foot-brand">
            <p className="lab-foot-logo">
              Lab<span>Luyen</span>
            </p>
            <p className="lab-foot-desc">Nền tảng luyện thi THPT môn Toán – Vật lí – Hóa học – Sinh học – Tiếng Anh.</p>
          </div>
          {GROUPS.map((g) => (
            <nav key={g.id} data-foot={g.id} aria-labelledby={`foot-h-${g.id}`}>
              <h2 id={`foot-h-${g.id}`} className="lab-foot-title">
                {g.title}
              </h2>
              <ul className="lab-foot-list">
                {g.links.map((l) => (
                  <li key={l.route}>
                    <AppLink route={l.route} className="lab-foot-link">
                      {l.label}
                    </AppLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div data-foot="bottom" className="lab-foot-bottom">
          <div className="lab-foot-notes">
            <p>
              © <span suppressHydrationWarning>{new Date().getFullYear()}</span> LabLuyen
            </p>
            <p>Đề mẫu biên soạn theo chương trình GDPT 2018, không phải đề chính thức của Bộ GD&amp;ĐT.</p>
            <p>Dữ liệu học tập được lưu trên thiết bị của bạn và tự đồng bộ lên tài khoản khi đăng nhập.</p>
          </div>
          <div className="lab-foot-actions">
            <FooterPrefsButton />
            <FooterTopButton />
          </div>
        </div>
      </div>
    </footer>
  )
}

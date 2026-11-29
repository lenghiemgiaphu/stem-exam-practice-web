import { BentoGrid } from './bento-demos'

export function Bento() {
  return (
    <section id="tinh-nang" className="ln-section" aria-labelledby="bento-title">
      <div className="ln-wrap">
        <p className="ln-eyebrow">Tính năng</p>
        <h2 id="bento-title" className="ln-h2">
          Mọi thứ trong một nơi
        </h2>
        <p className="ln-lead">Từ luyện theo chuyên đề đến thi thử, ôn lại câu sai và đấu cùng bạn bè — tất cả chạy ngay trong trình duyệt.</p>
        <BentoGrid />
        <p style={{ marginTop: '1rem', fontSize: '.8rem', color: 'var(--muted)' }}>Các khung minh họa trên chỉ mang tính giới thiệu (dữ liệu minh họa).</p>
      </div>
    </section>
  )
}

import { ChevronDown } from 'lucide-react'

const ITEMS = [
  { q: 'Tôi có cần đăng ký tài khoản không?', a: 'Không. Khách có thể luyện tập, làm đề thi thử và dùng các tính năng cơ bản ngay. Đăng nhập giúp tách riêng tiến độ của từng tài khoản và đồng bộ tiến độ lên tài khoản đó.' },
  { q: 'Tiến độ học của tôi được lưu ở đâu?', a: 'Lịch sử làm bài, XP và huy hiệu được lưu trong trình duyệt trên thiết bị của bạn. Khi bạn đăng nhập, dữ liệu này còn được đồng bộ lên tài khoản. Nếu dùng chế độ khách mà xóa dữ liệu trình duyệt hoặc đổi thiết bị, bạn sẽ không thấy lại tiến độ.' },
  { q: 'Gia sư AI có thể sai không?', a: 'Có. AI hỗ trợ giải thích nhưng đôi khi nhầm lẫn hoặc diễn đạt chưa chính xác. Hãy đối chiếu với sách giáo khoa và hỏi giáo viên khi còn băn khoăn.' },
  { q: 'Đề thi trên LabLuyen có phải đề thi thật không?', a: 'Không. Đây là các đề mẫu được biên soạn theo cấu trúc đề thi để bạn làm quen với dạng bài và áp lực thời gian, không phải đề chính thức của Bộ Giáo dục và Đào tạo.' },
  { q: 'Tôi có dùng được trên điện thoại không?', a: 'Được. Giao diện ưu tiên màn hình nhỏ và chạy trực tiếp trên trình duyệt, không cần cài ứng dụng. Chế độ sáng/tối có thể đổi bất cứ lúc nào.' },
  { q: 'Một phòng Đấu trực tiếp có tối đa bao nhiêu người?', a: 'Tối đa 200 người chơi trong mỗi phòng. Giáo viên tạo phòng, chia sẻ mã 6 số hoặc liên kết để học sinh tham gia.' },
]

export function Faq() {
  return (
    <section id="faq" className="ln-section" aria-labelledby="faq-title">
      <div className="ln-wrap">
        <p className="ln-eyebrow">Giải đáp</p>
        <h2 id="faq-title" className="ln-h2">
          Câu hỏi thường gặp
        </h2>
        <div className="ln-faq-list">
          {ITEMS.map((it) => (
            <details key={it.q} className="ln-faq">
              <summary>
                {it.q}
                <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <p className="a">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

import { JoinForm } from './join-form'
import { Leaderboard } from './leaderboard'

/** Màn hình điện thoại và bảng xếp hạng minh họa. Câu hỏi lấy ý từ ngân hàng Vật lí 10. */
export function Arena() {
  return (
    <section id="dau-truc-tiep" className="ln-arena ln-section" aria-labelledby="arena-title">
      <div className="ln-wrap ln-arena-grid">
        <div>
          <h2 id="arena-title" className="ln-h2">
            Cả lớp cùng vào một phòng
          </h2>
          <p className="ln-lead">Giáo viên mở phòng và đọc mã 6 số. Học sinh nhập mã trên điện thoại rồi cùng trả lời, đúng và nhanh thì nhiều điểm. Mỗi phòng tối đa 200 người.</p>
          <JoinForm />
        </div>
        <div>
          <div className="ln-room" aria-hidden="true">
            <div className="ln-screen">
              <p className="ln-screen-top">
                <span>Câu 3/10</span>
                <span>12 giây</span>
              </p>
              <p className="ln-screen-q">Ô tô đang chạy 10 m/s thì tăng tốc đều. Đây là chuyển động gì?</p>
              <div className="ln-tiles">
                <span className="t1">Thẳng đều</span>
                <span className="t2" data-pick="true">
                  Nhanh dần đều
                </span>
                <span className="t3">Chậm dần đều</span>
                <span className="t4">Tròn đều</span>
              </div>
            </div>
            <div className="ln-screen">
              <p className="ln-screen-top">
                <span>Bảng xếp hạng</span>
              </p>
              <Leaderboard count={5} />
            </div>
          </div>
          <p className="ln-badge-demo" style={{ marginTop: '.85rem' }}>
            Tên và điểm là ví dụ minh họa.
          </p>
        </div>
      </div>
    </section>
  )
}

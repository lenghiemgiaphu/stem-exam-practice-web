const STEPS = [
  { t: 'Chọn môn và chuyên đề', d: 'Lọc ngân hàng câu hỏi theo môn, lớp, chuyên đề, hoặc chọn một đề thi thử có sẵn.' },
  { t: 'Làm bài như thi thật', d: 'Đề cuộn dọc như đề giấy, có đồng hồ đếm ngược, đánh dấu được câu cần xem lại.' },
  { t: 'Xem lời giải, ôn câu sai', d: 'Đọc lời giải từng câu, hỏi thêm khi chưa hiểu, rồi làm lại câu sai theo lịch nhắc.' },
]

export function Steps() {
  return (
    <section id="cach-hoc" className="ln-section" aria-labelledby="steps-title">
      <div className="ln-wrap ln-steps">
        <h2 id="steps-title" className="ln-h2">
          Một buổi học diễn ra thế nào
        </h2>
        <ol className="ln-timeline">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <span className="ln-step-n" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

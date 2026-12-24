/** Bốn tính năng, mỗi tính năng một minh họa tĩnh đọc được ngay (không tự chạy). Đấu trực tiếp và chuỗi ngày học có khối riêng bên dưới. */
function QuizDemo() {
  return (
    <div className="ln-demo">
      <div className="ln-quiz">
        <div>
          <p className="ln-doc">
            Lực là đại lượng vectơ, đặc trưng cho tác dụng của vật này lên vật khác. <mark>Trong hệ SI, đơn vị của lực là niutơn (N).</mark>
          </p>
          <p className="ln-doc-name">Trích từ tài liệu bạn tải lên</p>
        </div>
        <div className="ln-qcard">
          <b>Đơn vị của lực trong hệ SI là gì?</b>
          <ol>
            <li>A. Jun (J)</li>
            <li data-ok>B. Niutơn (N)</li>
            <li>C. Oát (W)</li>
            <li>D. Pascal (Pa)</li>
          </ol>
        </div>
      </div>
    </div>
  )
}

// Số minh họa.
const LEVELS = [
  { t: 'Toán', v: 82 },
  { t: 'Vật lí', v: 68 },
  { t: 'Hóa học', v: 41, low: true },
  { t: 'Sinh học', v: 74 },
  { t: 'Tiếng Anh', v: 90 },
]
function StatsDemo() {
  return (
    <div className="ln-demo">
      <dl className="ln-bars">
        {LEVELS.map((l) => (
          <div key={l.t} data-low={l.low || undefined}>
            <dt>{l.t}</dt>
            <dd>
              <span className="tr" aria-hidden="true">
                <i style={{ width: `${l.v}%` }} />
              </span>
              <span className="n">{l.v}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Đường quên dần và các lần nhắc lại: mỗi lần ôn đúng thì lần nhắc sau thưa hơn. */
function ReviewDemo() {
  return (
    <div className="ln-demo">
      <svg className="ln-rep" viewBox="0 0 400 190" role="img" aria-label="Sau mỗi lần ôn đúng, bạn quên chậm hơn nên lần nhắc sau cách xa hơn.">
        <path d="M10 150H390" stroke="var(--line-2)" strokeWidth="2" />
        <path d="M20 30Q36 92 62 104M62 30Q98 84 150 96M150 30Q226 76 282 86M282 30Q340 52 388 58" stroke="var(--brand)" strokeWidth="4" strokeLinecap="round" />
        <path d="M62 30V150M150 30V150M282 30V150" stroke="var(--line-2)" strokeWidth="2" strokeDasharray="4 5" />
        {[20, 62, 150, 282].map((x) => (
          <circle key={x} cx={x} cy="30" r="8" fill="var(--color-amber-300)" stroke="var(--ink)" strokeWidth="2.5" />
        ))}
        <text x="20" y="178" textAnchor="middle">Học</text>
        <text x="62" y="178" textAnchor="middle">Ôn</text>
        <text x="150" y="178" textAnchor="middle">Ôn</text>
        <text x="282" y="178" textAnchor="middle">Ôn</text>
      </svg>
    </div>
  )
}

function TutorDemo() {
  return (
    <div className="ln-demo">
      <div className="ln-chat">
        <p className="ln-msg u">Sao em chọn (−1; 1) lại sai ạ?</p>
        <p className="ln-msg a">
          Trên (−1; 0) đồ thị đi lên, nhưng từ 0 đến 1 thì đi xuống vì <i>y</i>′ = 3<i>x</i>(<i>x</i> − 2) âm. Đồng biến thì phải đi lên trên cả khoảng. Em thử xét dấu <i>y</i>′ trên (−∞; 0) xem sao?
        </p>
      </div>
    </div>
  )
}

function Tile({ cls, title, desc, children }: { cls: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <article className={`ln-tile ${cls}`}>
      <h3>{title}</h3>
      <p className="d">{desc}</p>
      {children}
    </article>
  )
}

export function Bento() {
  return (
    <section id="tinh-nang" className="ln-section" aria-labelledby="bento-title">
      <div className="ln-wrap">
        <h2 id="bento-title" className="ln-h2">
          Làm sai thì biết vì sao, và được nhắc lại
        </h2>
        <div className="ln-bento">
          <Tile cls="ln-b1" title="Hỏi lại gia sư AI" desc="Hỏi ngay dưới lời giải của câu vừa làm. AI có thể sai, nên hãy đối chiếu với sách giáo khoa.">
            <TutorDemo />
          </Tile>
          <Tile cls="ln-b2" title="Ôn đúng lúc sắp quên" desc="Câu làm sai quay lại theo lịch, mỗi lần đúng thì lần sau cách xa hơn.">
            <ReviewDemo />
          </Tile>
          <Tile cls="ln-b3" title="Biết môn nào cần ôn trước" desc="Tỉ lệ làm đúng theo môn và chuyên đề, tính từ bài bạn đã làm.">
            <StatsDemo />
          </Tile>
          <Tile cls="ln-b4" title="Biến tài liệu thành câu hỏi" desc="Tải lên PDF, Word, PowerPoint hoặc dán liên kết YouTube. Nên đọc lại bộ câu hỏi trước khi dùng.">
            <QuizDemo />
          </Tile>
        </div>
        <p className="ln-note">Nội dung và số liệu trong bốn khung trên là ví dụ minh họa.</p>
      </div>
    </section>
  )
}

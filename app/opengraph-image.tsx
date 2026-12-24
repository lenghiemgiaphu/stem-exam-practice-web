import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import LabGraph from '@/public/graph.js'

// Ảnh chia sẻ 1200×630 (Open Graph / Twitter). Tạo lúc build, không phụ thuộc dịch vụ ngoài:
// phông Podkova Bold (SIL OFL 1.1) đã cắt subset có đủ dấu tiếng Việt nằm trong app/fonts.
export const alt = 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Cùng đồ thị với màn đầu landing: y = x³ − 3x² + 2, chàm khi đi lên, cam khi đi xuống.
const m = LabGraph.model([2, 0, -3, 1])
const W = 520
const H = 470
const px = (x: number) => ((x - m.x0) / (m.x1 - m.x0)) * W
const py = (x: number) => H - ((LabGraph.evalAt(m.c, x) - m.y0) / (m.y1 - m.y0)) * H
const curve = (a: number, b: number) => Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40).map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(x).toFixed(1)}`).join('')

export default async function Image() {
  // Đọc trực tiếp từ đĩa (fetch tới URL file: không được Node hỗ trợ → làm `next build` thất bại).
  const font = await readFile(join(process.cwd(), 'app/fonts/Podkova-Bold-vi.ttf'))
  const axisY = H - ((0 - m.y0) / (m.y1 - m.y0)) * H

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '64px 72px', color: '#1c2320', fontFamily: 'Podkova', background: '#f5f6f3' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 540, height: '100%' }}>
          <div style={{ display: 'flex', fontSize: 52 }}>LabLuyen</div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 68, lineHeight: 1.08, whiteSpace: 'nowrap', letterSpacing: -1.5 }}><span>Tự tay thử, rồi</span><span>mới chọn đáp án</span></div>
          <div style={{ display: 'flex', fontSize: 32, lineHeight: 1.3, color: '#4a524d' }}>Luyện thi THPT: Toán, Vật lí, Hóa học, Sinh học, Tiếng Anh</div>
        </div>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} fill="none">
          <path d={`M0 ${axisY}H${W}M${px(0)} 0V${H}`} stroke="#c6cbc3" strokeWidth="3" />
          <path d={curve(m.lo, 0)} stroke="#3e5eab" strokeWidth="10" strokeLinecap="round" />
          <path d={curve(0, 2)} stroke="#c9562f" strokeWidth="10" strokeLinecap="round" />
          <path d={curve(2, m.hi)} stroke="#3e5eab" strokeWidth="10" strokeLinecap="round" />
          <circle cx={px(0)} cy={py(0)} r="17" fill="#ffd970" stroke="#1c2320" strokeWidth="5" />
        </svg>
      </div>
    ),
    { ...size, fonts: [{ name: 'Podkova', data: font, weight: 700, style: 'normal' }] },
  )
}

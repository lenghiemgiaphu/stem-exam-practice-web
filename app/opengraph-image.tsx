import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

// Ảnh chia sẻ 1200×630 (Open Graph / Twitter). Tạo lúc build, không phụ thuộc dịch vụ ngoài:
// phông Work Sans Bold (SIL OFL 1.1) đã cắt subset có đủ dấu tiếng Việt nằm trong app/fonts.
export const alt = 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const SUBJECTS = [
  { label: 'Toán', bg: '#E0E7FF', fg: '#3730A3' },
  { label: 'Vật lí', bg: '#E0F2FE', fg: '#075985' },
  { label: 'Hóa học', bg: '#FEF3C7', fg: '#92400E' },
  { label: 'Sinh học', bg: '#D1FAE5', fg: '#065F46' },
  { label: 'Tiếng Anh', bg: '#FFE4E6', fg: '#9F1239' },
]

export default async function Image() {
  // Đọc trực tiếp từ đĩa (fetch tới URL file: không được Node hỗ trợ → làm `next build` thất bại).
  const font = await readFile(join(process.cwd(), 'app/fonts/WorkSans-Bold-vi.ttf'))

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          color: '#fff',
          fontFamily: 'Work Sans',
          background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 55%, #0EA5E9 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div
            style={{
              display: 'flex',
              width: 76,
              height: 76,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 22,
              background: 'rgba(255,255,255,0.18)',
            }}
          >
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="12" cy="12" r="1.9" fill="#fff" stroke="none" />
              <ellipse cx="12" cy="12" rx="10" ry="4" />
              <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
              <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
            </svg>
          </div>
          <div style={{ display: 'flex', marginLeft: 22, fontSize: 52 }}>LabLuyen</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 78, lineHeight: 1.08, letterSpacing: -1.5 }}>Luyện thi THPT thông minh hơn mỗi ngày</div>
          <div style={{ display: 'flex', marginTop: 24, fontSize: 32, opacity: 0.92 }}>
            Đề thi thử có bấm giờ · Gia sư AI · Đấu trắc nghiệm trực tiếp
          </div>
        </div>

        <div style={{ display: 'flex' }}>
          {SUBJECTS.map((s) => (
            <div
              key={s.label}
              style={{
                display: 'flex',
                marginRight: 14,
                padding: '10px 24px',
                borderRadius: 999,
                fontSize: 28,
                background: s.bg,
                color: s.fg,
              }}
            >
              {s.label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Work Sans', data: font, weight: 700, style: 'normal' }] },
  )
}

// Header bảo mật áp cho mọi đường dẫn (kể cả SPA tĩnh trong public/).
// CSP: MẶC ĐỊNH ở chế độ Report-Only (không chặn gì) vì SPA dùng nhiều CDN và script inline (khởi tạo giao diện sáng/tối, Next inline).
// Đặt biến môi trường CSP_ENFORCE=1 để chuyển sang CHẶN THẬT (header "Content-Security-Policy" đầy đủ, bỏ Report-Only).
// KHÔNG bật mặc định: trước khi bật phải thử đăng nhập Google, KaTeX, Live, in PDF trên miền thật — xem docs/CSP.md.
// `frame-ancestors` không có tác dụng trong Report-Only nên ở chế độ mặc định được đặt riêng thành một header thực thi.
const FRAME_ANCESTORS = `frame-ancestors ${process.env.CSP_FRAME_ANCESTORS || "'self'"}`
const CSP_ENFORCE = process.env.CSP_ENFORCE === '1'

// Chỉ liệt kê nguồn ngoài THỰC SỰ có trong mã (đã quét public/, app/, components/ — xem docs/CSP.md).
const CSP_POLICY = [
  "default-src 'self'",
  // jsDelivr: KaTeX · gstatic: Firebase SDK · apis.google.com: Firebase Auth (gapi, đăng nhập popup) · va.vercel-scripts.com: Vercel Analytics (landing)
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://www.gstatic.com https://apis.google.com https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
  "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
  "img-src 'self' data: blob: https:",
  // *.googleapis.com: identitytoolkit/securetoken (Firebase Auth); *.firebaseapp.com: authDomain; vitals: Vercel Analytics. Trình duyệt KHÔNG gọi Supabase/Gemini/Upstash trực tiếp.
  "connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com https://vitals.vercel-insights.com https://va.vercel-scripts.com",
  // Firebase Auth mở khung ẩn tới authDomain và cửa sổ đăng nhập Google.
  "frame-src https://*.firebaseapp.com https://accounts.google.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  FRAME_ANCESTORS,
].join('; ')

const cspHeaders = CSP_ENFORCE
  ? [{ key: 'Content-Security-Policy', value: CSP_POLICY }]
  : [
      { key: 'Content-Security-Policy', value: FRAME_ANCESTORS },
      { key: 'Content-Security-Policy-Report-Only', value: CSP_POLICY },
    ]

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Tắt camera/micro/định vị; vẫn cho phép fullscreen của chính trang (chế độ máy chiếu của Arena) và Web Share
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)' },
  // Chống nhúng trang vào khung của site khác (clickjacking). X-Frame-Options là bản dự phòng cho trình duyệt cũ.
  ...cspHeaders,
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Service worker và manifest phải luôn được kiểm tra lại, nếu không bản mới sẽ không bao giờ tới người dùng
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, max-age=0, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
      { source: '/manifest.webmanifest', headers: [{ key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' }, { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
    ]
  },
}

export default nextConfig

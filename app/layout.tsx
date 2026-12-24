import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import './landing.css'
import { GlobalFooter } from '@/components/landing/global-footer'

const DESCRIPTION =
  'LabLuyen — nền tảng luyện thi THPT môn Toán, Vật lí, Hóa học, Sinh học, Tiếng Anh: ngân hàng câu hỏi theo chuyên đề, đề thi thử có bấm giờ, chấm điểm thang 10, gia sư AI và đấu trắc nghiệm trực tiếp.'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://labluyen.vercel.app'),
  title: {
    default: 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT',
    template: '%s | LabLuyen',
  },
  description: DESCRIPTION,
  applicationName: 'LabLuyen',
  manifest: '/manifest.webmanifest',
  alternates: { canonical: '/' },
  keywords: ['luyện thi THPT', 'đề thi thử', 'trắc nghiệm', 'Toán', 'Vật lí', 'Hóa học', 'Sinh học', 'Tiếng Anh'],
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'LabLuyen',
    title: 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT',
    description: DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT',
    description: DESCRIPTION,
  },
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#3e5eab' },
    { media: '(prefers-color-scheme: dark)', color: '#17201d' },
  ],
}

// Chạy NGAY trong <head>, trước khi paint:
// 1) Landing ở "/": nếu hash bắt đầu bằng "#/" (link mời Live cũ, ?ref=...#/bank) → chuyển sang SPA, giữ query + hash.
// 2) Đặt class dark/light theo khóa chung labluyen_theme (light | dark | system) với SPA.
const HEAD_SCRIPT = `(function(){try{
var l=location;
if(l.pathname==='/'&&l.hash.indexOf('#/')===0){l.replace('/index.html'+l.search+l.hash);return;}
var m=localStorage.getItem('labluyen_theme');
var d=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);
var h=document.documentElement;
h.classList.add(d?'dark':'light');
h.style.colorScheme=d?'dark':'light';
}catch(e){}})();`

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        {/* Phông tự lưu, khai báo @font-face trong public/tokens.css */}
        <link rel="preload" href="/fonts/podkova.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/onest.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
        {/* D2: tuỳ chọn "Giao diện & Cá nhân hóa" (public/prefs-boot.js, đồng bộ, cùng origin): đặt data-accent / data-fs / data-radius… lên <html> TRƯỚC khi vẽ.
            Tệp ngoài nên không đụng tới script inline ở trên; CSP (next.config.mjs) cho phép script-src 'self' nên không cần sửa. */}
        <script src="/prefs-boot.js" />
      </head>
      <body className="antialiased">
        {children}
        <GlobalFooter />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}

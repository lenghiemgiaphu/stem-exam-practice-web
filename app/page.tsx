import type { Metadata } from 'next'
import { Navbar } from '@/components/landing/navbar'
import { Hero } from '@/components/landing/hero'
import { Marquee } from '@/components/landing/marquee'
import { Bento } from '@/components/landing/bento'
import { Steps } from '@/components/landing/steps'
import { Subjects } from '@/components/landing/subjects'
import { Arena } from '@/components/landing/arena'
import { Audience } from '@/components/landing/audience'
import { Gamification } from '@/components/landing/gamification'
import { Faq } from '@/components/landing/faq'
import { CtaBand } from '@/components/landing/cta-band'
import { Footer } from '@/components/landing/footer'

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://labluyen.vercel.app'
const DESCRIPTION =
  'Nền tảng luyện thi THPT môn Toán, Vật lí, Hóa học, Sinh học, Tiếng Anh: ngân hàng câu hỏi theo chuyên đề, đề thi thử có bấm giờ, gia sư AI và đấu trắc nghiệm trực tiếp.'

// Dữ liệu có cấu trúc (schema.org): chỉ những gì có thật trên trang, không có điểm đánh giá hay số liệu người dùng.
const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE}/#website`,
      url: `${SITE}/`,
      name: 'LabLuyen',
      description: DESCRIPTION,
      inLanguage: 'vi-VN',
      publisher: { '@id': `${SITE}/#org` },
    },
    {
      '@type': 'EducationalOrganization',
      '@id': `${SITE}/#org`,
      name: 'LabLuyen',
      url: `${SITE}/`,
      logo: `${SITE}/icon-512.png`,
      description: DESCRIPTION,
      knowsAbout: ['Toán học', 'Vật lí', 'Hóa học', 'Sinh học', 'Tiếng Anh', 'Luyện thi THPT'],
    },
  ],
}

export const metadata: Metadata = {
  title: { absolute: 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT' },
}

export default function Page() {
  return (
    <div className="landing">
      <script
        type="application/ld+json"
        // Thoát '<' để chuỗi JSON không thể đóng thẻ script sớm
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }}
      />
      <a href="#noi-dung" className="ln-skip">Bỏ qua điều hướng</a>
      <Navbar />
      <main id="noi-dung">
        <Hero />
        <Marquee />
        <Bento />
        <Steps />
        <Subjects />
        <Arena />
        <Audience />
        <Gamification />
        <Faq />
        <CtaBand />
      </main>
      <Footer />
    </div>
  )
}

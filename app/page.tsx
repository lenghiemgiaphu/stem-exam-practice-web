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

export const metadata: Metadata = {
  title: { absolute: 'LabLuyen – Luyện thi Toán, Lý, Hóa, Sinh, Anh THPT' },
}

export default function Page() {
  return (
    <div className="landing">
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

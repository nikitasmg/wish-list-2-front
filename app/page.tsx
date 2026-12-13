import type { Metadata } from 'next'
import { JsonLd } from '@/components/json-ld'
import { FaqSection, Landing } from '@/app/(landing)/components/landing-ui'
import { HeroSection } from '@/app/(landing)/components/hero-section'
import { HowSection } from '@/app/(landing)/components/how-section'
import { ConstructorSection, InvitationSection } from '@/app/(landing)/components/constructor-section'

export const metadata: Metadata = {
  title: 'Просто намекни — Создай вишлист и отправь ссылку',
  description: 'Намекни на то, чего хочешь — создай красивый вишлист онлайн и отправь ссылку. Никаких неловких разговоров о подарках. Бесплатно.',
  openGraph: {
    title: 'Просто намекни — Создай вишлист онлайн',
    description: 'Создай вишлист за минуту и поделись с друзьями. Бесплатно.',
    url: 'https://prosto-namekni.ru',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
  alternates: {
    canonical: 'https://prosto-namekni.ru',
  },
}

export default function Home() {
  return (
    <Landing>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Просто намекни',
        url: 'https://prosto-namekni.ru',
      }} />
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Просто намекни',
        url: 'https://prosto-namekni.ru',
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
        description: 'Бесплатный сервис создания вишлистов онлайн',
      }} />
      <HeroSection />
      <HowSection />
      <ConstructorSection />
      <InvitationSection />
      <FaqSection />
    </Landing>
  )
}

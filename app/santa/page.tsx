import { HeroWave } from '@/app/(landing)/components/hero-section'
import { HowSection } from '@/app/(landing)/components/how-section'
import { FaqSection, Landing } from '@/app/(landing)/components/landing-ui'
import styles from '@/app/(landing)/components/landing.module.css'
import { JsonLd } from '@/components/json-ld'
import { MAIN_ORIGIN, SANTA_ORIGIN, santaHref } from '@/shared/santa-route'
import { ArrowDown, ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

const LANDING_URL = SANTA_ORIGIN ? `${SANTA_ORIGIN}/` : 'https://santa.prosto-namekni.ru/'
const description = 'Сыграйте в Тайного Санту с друзьями, семьёй или коллегами. Бесплатная жеребьёвка онлайн, приглашение по ссылке, вишлисты и анонимный чат.'

export const metadata: Metadata = {
  title: { absolute: 'Тайный Санта онлайн — бесплатная жеребьёвка | Просто намекни' },
  description,
  alternates: { canonical: LANDING_URL },
  openGraph: {
    type: 'website',
    url: LANDING_URL,
    title: 'Тайный Санта онлайн — чьим Сантой вы станете?',
    description,
    images: [`${LANDING_URL}landing/secret-santa.webp`],
    siteName: 'Просто намекни',
    locale: 'ru_RU',
  },
}

const steps = [
  {
    title: 'Создайте комнату',
    text: 'Придумайте название, договоритесь о бюджете и выберите день обмена подарками.',
  },
  {
    title: 'Позовите своих',
    text: 'Отправьте в общий чат ссылку или QR-код. Каждый напишет пожелания и подтвердит почту.',
  },
  {
    title: 'Проведите жеребьёвку',
    text: 'Запустите её сами или назначьте время. Каждому придёт письмо с именем получателя и его пожеланиями.',
  },
]

const questions = [
  {
    question: 'Сколько человек могут играть?',
    answer: 'От 3 до 100 человек. Можно играть и с нечётным числом участников. Каждый дарит один подарок и получает один в ответ. Себя вытянуть нельзя.',
  },
  {
    question: 'Нужно ли платить или регистрироваться?',
    answer: 'Игра бесплатная. Аккаунт нужен только организатору. Остальные входят по приглашению и подтверждают почту, чтобы попасть в жеребьёвку.',
  },
  {
    question: 'Может ли организатор тоже участвовать?',
    answer: 'Да. При создании комнаты укажите, что тоже хотите играть, или вступите по ссылке до жеребьёвки. Не забудьте подтвердить почту в своей карточке.',
  },
  {
    question: 'Кто узнает, кому я дарю?',
    answer: 'Только вы. После жеребьёвки откройте письмо или конверт в своей карточке. Даже организатору не видны пары. Он видит, кто готов к жеребьёвке и сколько подарков уже подготовили.',
  },
  {
    question: 'Как уточнить размер или любимый цвет?',
    answer: 'Откройте конверт и напишите получателю в анонимном чате. Ему не покажут ваше имя. Так можно уточнить детали и сохранить сюрприз.',
  },
  {
    question: 'Что делать, если кто-то опоздал?',
    answer: 'Пока жеребьёвка не прошла, отправьте человеку ссылку на комнату. После жеребьёвки вступить уже нельзя. Если участник успел вступить, но поздно подтвердил почту, организатор может провести жеребьёвку заново. Получатели могут измениться у всех.',
  },
]

function CreateRoomLink() {
  return (
    <Link className={styles.cta} href={santaHref('/rooms/new')} prefetch={false}>
      Создать комнату <ArrowRight aria-hidden />
    </Link>
  )
}

function SantaHero() {
  return (
    <section className={styles.top} aria-labelledby="santa-title">
      <div className={`${styles.hero} ${styles.wrap}`}>
        <div className={styles.heroCopy}>
          <h1 id="santa-title">
            <span className={styles.line}>Тайный Санта</span>{' '}
            <span className={styles.pen}>
              онлайн
              <svg className={styles.heartline} viewBox="0 0 360 110" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M2 79Q106 60 216 73Q273 81 298 64" strokeWidth="6.5" />
                <g transform="translate(330 42) rotate(15)" strokeWidth="4.5">
                  {[0, 60, 120].map(angle => (
                    <path key={angle} transform={`rotate(${angle})`} d="M0-39V39M-10-29 0-19 10-29M-10 29 0 19 10 29" />
                  ))}
                </g>
              </svg>
            </span>
          </h1>
          <p>Соберите друзей, семью или коллег для&nbsp;обмена подарками. Мы тайно распределим, кто кому дарит, и&nbsp;отправим каждому пожелания получателя.</p>
          <div className={styles.heroLinks}>
            <a className={styles.howLink} href="#how">Как это работает <ArrowDown aria-hidden /></a>
            <CreateRoomLink />
          </div>
          <ul className={styles.perks}>
            <li><Check aria-hidden /> Бесплатно</li>
            <li><Check aria-hidden /> От 3 до 100 участников</li>
          </ul>
        </div>
        <div className={styles.art} aria-hidden>
          <Image
            src="/landing/secret-santa.webp" alt="" width={1254} height={1254} preload
            sizes="(max-width: 560px) 85vw, (max-width: 850px) 460px, (max-width: 1440px) 44vw, 615px"
          />
          <svg className={styles.shine} viewBox="0 0 640 640" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M64 127 36 105M85 111Q74 80 75 73M115 113 128 90" />
            <path d="M529 39Q558 38 559 4Q562 39 589 39Q561 41 559 75Q556 40 529 39ZM588 101Q604 101 605 81Q606 99 622 101Q606 102 605 121Q603 102 588 101Z" strokeWidth="4" />
            <path d="M19 456Q42 454 43 426Q45 453 67 456Q46 457 43 485Q41 458 19 456Z" strokeWidth="4" />
          </svg>
        </div>
      </div>
      <HeroWave />
    </section>
  )
}

export default function SantaLanding() {
  return (
    <Landing santa cta={
      <>
        <h2>Чьим Сантой вы станете?</h2>
        <p>Создайте комнату и отправьте ссылку в общий чат.</p>
        <CreateRoomLink />
      </>
    }>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Тайный Санта — Просто намекни',
        url: LANDING_URL,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Any',
        inLanguage: 'ru',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
        publisher: { '@type': 'Organization', name: 'Просто намекни', url: MAIN_ORIGIN },
      }} />
      <SantaHero />
      <HowSection steps={steps} moreHref={null} />
      <section className={`${styles.invite} ${styles.wrap}`}>
        <span className={`${styles.charm} ${styles.envelope}`} aria-hidden />
        <div className={styles.inviteCopy}>
          <h2>Подскажите Санте, что вам подарить</h2>
          <p>Прикрепите вишлист к своей карточке. Ваш Санта увидит список, сможет тайно забронировать подарок и уточнить детали в анонимном чате.</p>
          <a className={styles.secondary} href={`${MAIN_ORIGIN}/wishlist`}>Мои вишлисты <ArrowUpRight aria-hidden /></a>
        </div>
      </section>
      <FaqSection items={questions} moreHref={`${MAIN_ORIGIN}/blog/secret-santa`} moreText="Правила игры" />
    </Landing>
  )
}

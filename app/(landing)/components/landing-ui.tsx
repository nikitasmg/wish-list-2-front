import { ArrowUpRight, Plus } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { SANTA_LANDING } from '@/shared/santa-route'
import { JsonLd } from '@/components/json-ld'
import { LandingHeader } from './landing-header'
import { CtaSection } from './cta-section'
import styles from './landing.module.css'

function Brand() {
  return (
    <Link className={styles.brand} href="/" aria-label="Просто намекни — на главную">
      <svg className={styles.bow} viewBox="0 0 48 46" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 18C19-2 5 1 6 10c.6 6 12 8 18 8Zm0 0C27-2 43 1 42 10c-.6 6-11 8-18 8Z" />
          <rect x="4" y="18" width="40" height="9" rx="3" />
          <path d="M8 28v9q0 5 5 5h22q5 0 5-5v-9M24 18v24" />
        </g>
      </svg>
      просто намекни<span className={styles.wink}>;)</span>
    </Link>
  )
}

export function Landing({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      <LandingHeader><Brand /></LandingHeader>
      <main>
        {children}
        <CtaSection />
      </main>
      <footer className={styles.footer}>
        <div className={`${styles.wrap} ${styles.footerGrid}`}>
          <div className={styles.footerBrand}>
            <Brand />
            <p>© {new Date().getFullYear()} Просто намекни</p>
          </div>
          <nav className={styles.footerLinks} aria-label="Сервис">
            <b>Сервис</b>
            <Link href="/how-it-works">Как это работает</Link>
            <Link href="/wishlist-for">Шаблоны</Link>
            <Link href="/blog">Блог</Link>
            <a href={SANTA_LANDING}>Тайный Санта</a>
          </nav>
          <nav className={styles.footerLinks} aria-label="Аккаунт">
            <b>Аккаунт</b>
            <Link href="/wishlist" prefetch={false}>Мои вишлисты</Link>
            <Link href="/wishlist/settings" prefetch={false}>Настройки профиля</Link>
            <Link href="/login">Войти</Link>
            <Link href="/registration">Регистрация</Link>
          </nav>
          <nav className={styles.footerLinks} aria-label="Информация">
            <b>Информация</b>
            <Link href="/terms-of-service">Пользовательское соглашение</Link>
            <Link href="/privacy-policy">Политика конфиденциальности</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

const questions = [
  {
    question: 'Это бесплатно?',
    answer: 'Да. Вы можете бесплатно создать вишлист, оформить приглашение и поделиться ссылкой. Гости тоже ничего не платят за бронирование.',
  },
  {
    question: 'Гостям нужно регистрироваться?',
    answer: 'Нет. Чтобы выбрать подарок или ответить на приглашение, достаточно открыть ссылку в браузере. Устанавливать приложение тоже не нужно.',
  },
  {
    question: 'Я узнаю, кто что подарит?',
    answer: 'Вы сами решаете, смотреть ли имена дарителей или оставить их в секрете до праздника. Если гость забронировал подарок анонимно, его имя останется скрытым.',
  },
  {
    question: 'Можно добавить идею без ссылки на магазин?',
    answer: 'Да, достаточно названия. Можно попросить урок танцев, домашний пирог или совместную поездку. В описании подскажите близким, что для вас важно.',
  },
  {
    question: 'Можно изменить список после отправки?',
    answer: 'Вы можете изменить список в любой момент. Ссылка останется прежней, и при следующем открытии друзья увидят обновлённый вишлист.',
  },
]

const guideQuestions = [
  {
    question: 'Можно собрать страницу с телефона?',
    answer: 'Да. Выберите шаблон, измените тексты, порядок блоков и тему, добавьте подарки. Чтобы собрать страницу с нуля, добавить новые блоки или поставить их в один ряд, откройте конструктор на компьютере.',
  },
  {
    question: 'Как спрятать блок до праздника?',
    answer: 'Включите «Секрет до даты» в настройках блока. Гости увидят замок и таймер. В назначенный день содержимое откроется само.',
  },
]

export function FaqSection({ guide = false }: { guide?: boolean }) {
  const items = guide ? [...guideQuestions, ...questions] : questions

  return (
    <section className={`${styles.faq} ${styles.wrap}`}>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: items.map(({ question, answer }) => ({
          '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      }} />
      <div>
        <h2>Частые вопросы</h2>
        <Link className={styles.more} href={guide ? '/blog' : '/how-it-works'}>
          <span>{guide ? 'Советы в блоге' : 'Подробнее о сервисе'}</span> <ArrowUpRight aria-hidden />
        </Link>
      </div>
      <div>
        {items.map(({ question, answer }) => (
          <details key={question}>
            <summary>{question} <Plus aria-hidden /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

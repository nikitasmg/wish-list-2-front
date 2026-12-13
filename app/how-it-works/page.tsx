import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { JsonLd } from '@/components/json-ld'
import { FaqSection, Landing } from '@/app/(landing)/components/landing-ui'
import { HeroSection } from '@/app/(landing)/components/hero-section'
import styles from '@/app/(landing)/components/landing.module.css'

export const metadata: Metadata = {
  title: 'Как это работает — от шаблона до ссылки за один вечер',
  description: 'Как собрать страницу праздника с вишлистом: выберите шаблон, впишите своё, добавьте подарки и отправьте ссылку. Гостям — без регистрации.',
  alternates: {
    canonical: 'https://prosto-namekni.ru/how-it-works',
  },
  openGraph: {
    type: 'article',
    title: 'Как это работает — Просто намекни',
    description: 'Шесть шагов от шаблона до ссылки: программа, место, ответ гостя и вишлист на одной странице',
    url: 'https://prosto-namekni.ru/how-it-works',
  },
}

const steps = [
  {
    id: 's1', short: 'Шаблон',
    title: 'Выберите шаблон под свой повод',
    text: 'Откройте шаблоны и выберите оформление для дня рождения, свадьбы или вечеринки. Укажите имя и дату праздника. На компьютере можно начать и с пустой страницы.',
  },
  {
    id: 's2', short: 'Текст и фото',
    title: 'Добавьте фото и пару слов от себя',
    text: 'Выберите блок с обложкой, загрузите любимое фото и напишите приветствие. Если собираете гостей, добавьте время и адрес встречи. Изменения сохраняются автоматически.',
  },
  {
    id: 's3', short: 'Оформление',
    title: 'Соберите страницу по-своему',
    text: 'На компьютере откройте конструктор. Нажмите «+» между блоками, чтобы добавить программу или дресс-код. Перетащите блок к краю соседнего, чтобы поставить их рядом. В «Оформлении» выберите фон, цвета и шрифты.',
  },
  {
    id: 's4', short: 'Подарки',
    title: 'Расскажите, о чём мечтаете',
    text: 'Для каждого подарка достаточно названия. Если важны детали, укажите размер, цвет, цену и ссылку на магазин. Отметьте главную мечту, чтобы друзья увидели её первой.',
  },
  {
    id: 's5', short: 'Ссылка',
    title: 'Отправьте ссылку близким',
    text: 'Посмотрите, как страница выглядит для гостя. Скопируйте ссылку в семейный чат или отправьте каждому лично. Если захотите что-то поменять, новую ссылку отправлять не придётся.',
  },
  {
    id: 's6', short: 'Ответы гостей',
    title: 'Узнайте, кто придёт',
    text: 'Если добавили приглашение, откройте ответы гостей. Там видно, кто планирует прийти, с кем и сколько будет детей. Можно заранее установить срок для ответа, чтобы успеть забронировать столик.',
  },
]

export default function HowItWorks() {
  return (
    <Landing>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: 'Как собрать страницу праздника с вишлистом',
        description: 'Шесть шагов от шаблона до ссылки на Просто намекни',
        step: steps.map(({ id, title, text }, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          name: title,
          text,
          url: `https://prosto-namekni.ru/how-it-works#${id}`,
        })),
      }} />
      <HeroSection guide />
      <div className={`${styles.guide} ${styles.wrap}`}>
        <nav className={styles.stepNav} aria-label="Шаги">
          {steps.map(({ id, short }, index) => (
            <a key={id} href={`#${id}`}><span>{index + 1}</span> {short}</a>
          ))}
        </nav>
        <ol className={styles.instructions}>
          {steps.map(({ id, title, text }, index) => (
            <li key={id} id={id}>
              <span aria-hidden>{index + 1}</span>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
                {id === 's1' && (
                  <Link className={styles.more} href="/wishlist-for">Посмотреть шаблоны <ArrowUpRight aria-hidden /></Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <section className={`${styles.invite} ${styles.wrap}`}>
        <span className={`${styles.charm} ${styles.envelope}`} aria-hidden />
        <div className={styles.inviteCopy}>
          <h2>А что увидят гости?</h2>
          <p>По вашей ссылке друзья смогут ответить на&nbsp;приглашение, добавить дату в&nbsp;календарь и&nbsp;открыть маршрут на&nbsp;карте.</p>
          <p>Как только кто-то забронирует подарок, остальные увидят, что он уже занят. Так друзья не&nbsp;повторятся, а&nbsp;вы сможете сохранить интригу до&nbsp;праздника.</p>
        </div>
      </section>
      <FaqSection guide />
    </Landing>
  )
}

import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import styles from './landing.module.css'

const steps = [
  {
    title: 'Составьте список',
    text: 'Добавьте то, о чём мечтаете. Укажите нужный цвет, размер или ссылку на ту самую вещь.',
    icon: '',
    trail: 'M6 48C31 51 84 63 120 33C169-7 98-5 109 40C118 75 188 63 235 9',
  },
  {
    title: 'Поделитесь ссылкой',
    text: 'Отправьте вишлист в семейный чат или личным сообщением. Он откроется прямо в браузере.',
    icon: styles.plane,
    trail: 'M6 31C75-6 144 15 152 43C166 90 91 61 133 30C175-1 214 27 234 43',
  },
  {
    title: 'Ждите сюрприза',
    text: 'Друзья бронируют подарки и видят, что уже занято. Вы сами решаете, смотреть ли имена дарителей.',
    icon: styles.bag,
  },
]

export function HowSection() {
  return (
    <section className={`${styles.steps} ${styles.wrap}`} id="how">
      <h2>
        Как это работает
        <svg className={styles.rays} viewBox="0 0 38 41" fill="none" aria-hidden="true"><path d="M3 19 8 3m5 21L29 9M19 33l16-3" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" /></svg>
      </h2>
      <ol>
        {steps.map(({ title, text, icon, trail }) => (
          <li key={title}>
            <span className={`${styles.charm} ${icon}`} aria-hidden />
            {trail && (
              <svg className={styles.trail} viewBox="0 0 240 72" fill="none" aria-hidden>
                <path d={trail} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="6 8" />
              </svg>
            )}
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <Link href="/how-it-works" className={styles.more}>Пошаговая инструкция <ArrowUpRight aria-hidden /></Link>
    </section>
  )
}

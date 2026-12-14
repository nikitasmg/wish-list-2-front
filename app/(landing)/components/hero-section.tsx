import { ArrowDown, ArrowUpRight, Check } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { CreateLink } from './cta-section'
import styles from './landing.module.css'

function Headphones() {
  return (
    <div className={styles.art} aria-hidden>
      <Image
        src="/landing/headphones.webp"
        alt=""
        width={1254}
        height={1254}
        sizes="(max-width: 560px) 85vw, (max-width: 850px) 460px, (max-width: 1440px) 44vw, 615px"
        preload
      />
      <svg className={styles.shine} viewBox="0 0 640 640" fill="none" stroke="currentColor" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g transform="translate(20 60) rotate(-12 35 45)">
          <path d="M22 78Q24 47 21 15L77 4Q81 38 79 66" />
          <path fill="currentColor" strokeWidth="2" d="M22 75C18 62-6 71-4 82S23 91 22 75ZM79 63C75 50 51 59 53 70S80 79 79 63Z" />
        </g>
        <path d="M514 51L526 21M541 67Q566 41 570 40M556 91L589 81" />
        <path strokeWidth="4.3" d="M558 238Q582 237 584 205Q587 237 609 237Q585 241 583 270Q580 240 558 238Z" />
      </svg>
    </div>
  )
}

function PaperPlane() {
  return (
    <div className={styles.flight} aria-hidden>
      <svg viewBox="0 0 550 415" fill="none">
        <path
          d="M23 271C46 399 199 407 181 304C167 227 61 296 162 334Q223 356 308 218"
          stroke="currentColor" strokeWidth="4" strokeDasharray="9 13" strokeLinecap="round"
        />
        <path
          d="M142 109l-12-36m43 22-5-48m38 50 12-29M443 287q0 35-31 35 31 0 31 35 0-35 31-35-31 0-31-35Z"
          stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
        />
      </svg>
      <span className={`${styles.charm} ${styles.plane}`} />
    </div>
  )
}

export function HeroWave() {
  return (
    <svg className={styles.wave} viewBox="0 0 1440 74" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 39C282-32 604 22 816 43S1220 84 1440 14V75H0Z" fill="currentColor" />
    </svg>
  )
}

export function HeroSection({ guide = false }: { guide?: boolean }) {
  return (
    <section className={styles.top} aria-labelledby="landing-title">
      <div className={`${styles.hero} ${styles.wrap}`}>
        <div className={styles.heroCopy}>
          <h1 id="landing-title" className={guide ? styles.guideTitle : undefined}>
            <span className={styles.line}>{guide ? 'Как это' : 'Пусть дарят то,'}</span>{' '}
            <span className={styles.line}>
              {!guide && 'что '}
              <span className={styles.pen}>
                {guide ? 'работает' : 'хочется'}
                <svg className={styles.heartline} viewBox="0 0 410 96" fill="none" aria-hidden="true">
                  <path d="M2 85C69 66 219 67 292 77S394 62 401 33C410-4 369 2 357 29C358 7 336 1 330 20C325 40 347 60 372 77" stroke="currentColor" strokeWidth="6.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </span>
          </h1>
          {guide ? (
            <p>От первого желания до&nbsp;ссылки для&nbsp;друзей. Покажем, как оформить вишлист, добавить приглашение и&nbsp;сохранить сюрприз.</p>
          ) : (
            <p>Вишлист — это список желанных подарков. Отправьте ссылку близким, чтобы они знали, чем&nbsp;вас порадовать, и&nbsp;не&nbsp;купили одно и&nbsp;то&nbsp;же.</p>
          )}
          <div className={styles.heroLinks}>
            {guide ? (
              <Link className={styles.howLink} href="/wishlist-for">Посмотреть примеры <ArrowUpRight aria-hidden /></Link>
            ) : (
              <a className={styles.howLink} href="#how">Как это работает <ArrowDown aria-hidden /></a>
            )}
            <CreateLink />
          </div>
          <ul className={styles.perks}>
            <li><Check aria-hidden /> Бесплатно</li>
            <li><Check aria-hidden /> Гостям не нужен аккаунт</li>
          </ul>
        </div>
        {guide ? <PaperPlane /> : <Headphones />}
      </div>
      <HeroWave />
    </section>
  )
}

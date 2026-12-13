import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { CreateLink } from './cta-section'
import styles from './landing.module.css'

export function ConstructorSection() {
  return (
    <section className={`${styles.builder} ${styles.wrap}`} id="constructor">
      <div>
        <h2>
          Такой вишлист<br />будет <span className={styles.pen}>
            только у&nbsp;вас
            <svg viewBox="0 0 300 22" fill="none" aria-hidden>
              <path d="M1 17C64 5 192-4 291 8Q305 10 292 13C261 14 223 15 190 20Q184 21 189 18Q215 12 250 10C165 6 80 13 3 21Q-2 21 1 17Z" fill="currentColor" />
            </svg>
          </span>
        </h2>
        <p className={styles.wideCopy}>Соберите вишлист с&nbsp;нуля в&nbsp;конструкторе. Добавьте любимые фото и&nbsp;пару слов для&nbsp;друзей, расставьте блоки по-своему, выберите цвета и&nbsp;шрифты.</p>
        <p className={styles.smallCopy}>Начните с&nbsp;шаблона на&nbsp;телефоне, а&nbsp;на&nbsp;компьютере откройте конструктор. Добавьте любимые фото, расставьте блоки по-своему и&nbsp;подберите цвета и&nbsp;шрифты.</p>
        <CreateLink>
          <span className={styles.wideCopy}>Создать вишлист</span>
          <span className={styles.smallCopy}>Начать с шаблона</span>
        </CreateLink>
      </div>
      <div className={styles.builderArt}>
        <Image src="/landing/builder.webp" width={1402} height={1122} sizes="(max-width: 850px) 330px, (max-width: 1440px) 32vw, 465px" alt="" />
      </div>
    </section>
  )
}

export function InvitationSection() {
  return (
    <section className={`${styles.invite} ${styles.wrap}`}>
      <span className={`${styles.charm} ${styles.envelope}`} aria-hidden />
      <div className={styles.inviteCopy}>
        <h2>Позовите гостей по&nbsp;той&nbsp;же ссылке</h2>
        <p>Планируете день рождения или&nbsp;свадьбу? Добавьте к&nbsp;вишлисту приглашение с&nbsp;датой и&nbsp;адресом. Гости смогут сразу ответить, придут&nbsp;ли они и&nbsp;с&nbsp;кем.</p>
        <Link className={styles.secondary} href="/wishlist-for">Смотреть шаблоны <ArrowUpRight aria-hidden /></Link>
      </div>
    </section>
  )
}

import type { Metadata } from 'next'
import { Landing } from '@/app/(landing)/components/landing-ui'
import { JsonLd } from '@/components/json-ld'
import { occasions } from '@/content/occasions'
import { TemplatesGallery } from './components/templates-gallery'
import { OccasionCard } from './components/occasion-card'
import styles from './occasions.module.css'

const title = 'Шаблоны и примеры вишлистов для разных праздников'
const description = 'Посмотрите примеры вишлистов на день рождения, свадьбу и Новый год без регистрации. Выберите шаблон, добавьте свои желания и поделитесь ссылкой с близкими.'
const url = 'https://prosto-namekni.ru/wishlist-for'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { type: 'website', title, description, url, images: ['/og-image.png'] },
}

export default function WishlistForPage() {
  return (
    <Landing>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: occasions.map(({ slug, h1 }, index) => ({
            '@type': 'ListItem', position: index + 1, name: h1, url: `${url}/${slug}`,
          })),
        },
      }} />
      <div className={styles.catalog}>
        <div className={styles.container}>
          <div className={styles.intro}>
            <h1>Шаблоны и <span>примеры
              <svg viewBox="0 0 300 22" fill="currentColor" aria-hidden>
                <path d="M1 17C64 5 192-4 291 8Q305 10 292 13C261 14 223 15 190 20Q184 21 189 18Q215 12 250 10C165 6 80 13 3 21Q-2 21 1 17Z" />
              </svg>
            </span></h1>
            <p>Выберите готовый шаблон для своего праздника или подсмотрите идеи подарков. Смотреть можно без регистрации.</p>
          </div>
          <TemplatesGallery groups={occasions.map(item => item.group)}>
            {occasions.map((item, index) => <OccasionCard key={item.slug} item={item} eager={index < 3} />)}
          </TemplatesGallery>
        </div>
      </div>
    </Landing>
  )
}

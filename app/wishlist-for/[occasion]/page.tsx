import { ArrowDown, ArrowLeft, Heart, Lightbulb } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CreateLink } from '@/app/(landing)/components/cta-section'
import { Landing } from '@/app/(landing)/components/landing-ui'
import landing from '@/app/(landing)/components/landing.module.css'
import { JsonLd } from '@/components/json-ld'
import { getOccasionBySlug, occasions } from '@/content/occasions'
import { SANTA_LANDING } from '@/shared/santa-route'
import { OccasionCard } from '../components/occasion-card'
import { TemplateContents } from '../components/template-contents'
import styles from '../occasions.module.css'

type Props = { params: Promise<{ occasion: string }> }
const catalog = 'https://prosto-namekni.ru/wishlist-for'

export function generateStaticParams() {
  return occasions.map(item => ({ occasion: item.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = getOccasionBySlug((await params).occasion)
  if (!item) notFound()
  const title = `${item.h1} — ${item.templateId ? 'шаблон и пример' : 'пример и идеи подарков'}`
  const url = `${catalog}/${item.slug}`
  const images = [`/occasions/${item.art}.webp`]
  return {
    title,
    description: item.lead,
    alternates: { canonical: url },
    openGraph: { type: 'website', title, description: item.lead, url, images },
    twitter: { card: 'summary', title, description: item.lead, images },
  }
}

export default async function OccasionPage({ params }: Props) {
  const item = getOccasionBySlug((await params).occasion)
  if (!item) notFound()
  const { h1, lead, templateId } = item
  const related = item.related.map(getOccasionBySlug).filter(item => item !== undefined)
  return (
    <Landing templateId={templateId}>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Главная', item: 'https://prosto-namekni.ru/' },
          { '@type': 'ListItem', position: 2, name: 'Шаблоны и примеры', item: catalog },
          { '@type': 'ListItem', position: 3, name: h1, item: `${catalog}/${item.slug}` },
        ],
      }} />
      <section className={styles.top}>
        <div className={styles.container}>
          <Link className={styles.back} href="/wishlist-for"><ArrowLeft size={18} aria-hidden /> Шаблоны и примеры</Link>
          <div className={styles.hero}>
            <div>
              <h1>{h1}</h1>
              <p>{lead}</p>
              <div className={styles.actions}>
                <a href="#example">К примеру <ArrowDown size={18} aria-hidden /></a>
                <CreateLink templateId={templateId}>{templateId ? 'Взять за основу' : 'Создать вишлист'}</CreateLink>
              </div>
            </div>
            <div className={styles.heroArt} aria-hidden>
              <Image src={`/occasions/${item.art}.webp`} width={362} height={362} alt="" unoptimized preload />
              <svg viewBox="0 0 430 360" fill="none" stroke="currentColor" strokeWidth="4.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M66 85 43 63m39 4-9-33M52 105l-34-4M380 252q0 26-21 26 21 0 21 26 0-26 21-26-21 0-21-26Z" />
                <path d="M327 36c9-29 28-23 27-9-1 16-21 29-34 34-10-12-19-33-10-41 7-6 15 1 17 16Z" />
              </svg>
            </div>
          </div>
        </div>
      </section>
      <div className={styles.container}>
        <section id="example" className={`${styles.example} ${item.scheme} look-font-${item.font}`} aria-labelledby="sample-title">
          <div className={styles.sampleIntro}>
            <span>Пример вишлиста</span>
            <h2 id="sample-title">{item.sample}</h2>
            <p>{item.invitation}</p>
          </div>
          <div className={styles.gifts}>
            <h3>Идеи подарков</h3>
            <ul>
              {item.gifts.map(([title, detail]) => (
                <li key={title}>
                  <Heart aria-hidden size={21} />
                  <div><strong>{title}</strong><p>{detail}</p></div>
                </li>
              ))}
            </ul>
          </div>
          {templateId && <TemplateContents id={templateId} />}
        </section>

        <div className={styles.tip}>
          <Lightbulb size={26} aria-hidden />
          <div>
            <h2>Как сделать по-своему</h2>
            <p>{item.tip}</p>
            {templateId && <p>Шаблон задаёт оформление и разделы страницы. Подарки из примера в ваш список не попадут.</p>}
            {item.slug === 'new-year' && <a className={landing.more} href={SANTA_LANDING}>Сыграть в Тайного Санту →</a>}
          </div>
        </div>

        <section className={styles.related}>
          <h2>Ещё по теме</h2>
          <div className={styles.grid}>
            {related.map(other => <OccasionCard key={other.slug} item={other} />)}
          </div>
        </section>
      </div>
    </Landing>
  )
}

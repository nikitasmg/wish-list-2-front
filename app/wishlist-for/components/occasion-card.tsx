import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { Occasion } from '@/content/occasions'
import { colorSchema } from '@/shared/constants'
import styles from '../occasions.module.css'

export function OccasionCard({ item, eager }: { item: Occasion; eager?: boolean }) {
  const palette = colorSchema.find(scheme => scheme.value === item.scheme)

  return (
    <Link href={`/wishlist-for/${item.slug}`} className={styles.card}>
      <div className={`${styles.poster} ${item.scheme} look-font-${item.font}`} aria-hidden>
        <span className={styles.sampleName} data-long={item.sample.length > 15}>{item.sample}</span>
        <Image src={`/occasions/${item.art}.webp`} width={362} height={362} alt="" unoptimized loading={eager ? 'eager' : 'lazy'} />
        <svg viewBox="0 0 400 235" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M34 58q0-15-13-15 13 0 13-15 0 15 13 15-13 0-13 15Zm24-28V18m-6 6h12" />
          <path d="M-5 218c43-66 78-14 129-19 53-5 40-45 21-33-20 12 14 59 59 48" />
          <path d="M366 177q0 17 14 17-14 0-14 17 0-17-14-17 14 0 14-17Z" />
        </svg>
      </div>
      <div className={styles.cardCaption}>
        <div>
          <strong>{item.name}</strong>
          <span>{item.templateId ? `Шаблон «${palette?.name}»` : 'Пример вишлиста'}</span>
        </div>
        <ArrowUpRight aria-hidden />
      </div>
    </Link>
  )
}

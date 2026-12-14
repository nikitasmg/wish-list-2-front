import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import styles from './landing.module.css'

export function CreateLink({ children = 'Создать вишлист', templateId }: { children?: ReactNode; templateId?: string }) {
  const href = templateId ? `/wishlist/create?template=${encodeURIComponent(templateId)}` : '/wishlist/create'
  return (
    <Link className={styles.cta} href={href} prefetch={false}>
      {children} <ArrowRight aria-hidden />
    </Link>
  )
}

export function CtaSection({ templateId, children }: { templateId?: string; children?: ReactNode }) {
  return (
    <section className={styles.end}>
      <svg className={styles.endArt} viewBox="0 0 1640 360" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-20 148C162 55 232 320 362 271C451 235 416 99 348 177C353 103 262 148 303 209C319 232 356 247 389 254" strokeWidth="6" />
          <path d="M1664 190C1472 302 1430 33 1327 97S1393 258 1371 152C1362 108 1290 88 1224 113" strokeWidth="6" />
          <path d="M1242 209q33 0 33-38 0 38 34 38-34 0-34 38 0-38-33-38ZM262 90q23 0 23-26 0 26 23 26-23 0-23 26 0-26-23-26Z" strokeWidth="5" />
        </g>
      </svg>
      {children ?? (
        <>
          <h2>«Что тебе подарить?»</h2>
          <p>В следующий раз просто отправьте ссылку.</p>
          <CreateLink templateId={templateId} />
        </>
      )}
    </section>
  )
}

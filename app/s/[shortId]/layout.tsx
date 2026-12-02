import type { Metadata } from 'next'
import { getShareWishlist } from '@/lib/wishlist-share'
import { SHARE_ORIGIN, sharePreview } from '@/shared/share-preview'

export async function generateMetadata({ params }: { params: Promise<{ shortId: string }> }): Promise<Metadata> {
  const { shortId } = await params
  const preview = sharePreview(await getShareWishlist(shortId))
  const url = `${SHARE_ORIGIN}/s/${encodeURIComponent(shortId)}`
  const image = { url: `${url}/preview`, width: 1200, height: 630, alt: preview.title }
  return {
    title: { absolute: `${preview.title} | Просто намекни` },
    description: preview.description,
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website', locale: 'ru_RU', siteName: 'Просто намекни',
      url, title: preview.title, description: preview.description, images: [image],
    },
    twitter: {
      card: 'summary_large_image', title: preview.title,
      description: preview.description, images: [image],
    },
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

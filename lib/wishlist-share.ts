import { cache } from 'react'
import type { Wishlist } from '@/shared/types'

/** Только публичная выдача: cookie и токены посетителя сюда не передаются. */
export const getShareWishlist = cache(async (shortId: string): Promise<Wishlist | null> => {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(shortId)) return null
  try {
    const base = process.env.NEXT_PUBLIC_API_URL || 'https://api.prosto-namekni.ru/api/v1/'
    const response = await fetch(`${base.replace(/\/$/, '')}/wishlists/s/${encodeURIComponent(shortId)}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return null
    const body = await response.json() as { data?: Wishlist }
    return body.data && typeof body.data.title === 'string' ? body.data : null
  } catch {
    return null
  }
})

import type { PercentCrop } from 'react-image-crop'
import { MAX_PRESENT_DESCRIPTION } from './types'

export type RecognizedGift = {
  title: string
  description: string
  price?: number
  marketplace: string
  article: string
  link: string
  photo?: number[]
}

type GiftFields = Partial<Record<'title' | 'price' | 'description' | 'link', string>>

export function giftSuggestions(gift: RecognizedGift, current: GiftFields): GiftFields {
  const fields: GiftFields = {}
  if (!current.title?.trim()) fields.title = gift.title
  if (!current.price && gift.price && gift.price > 0) fields.price = String(gift.price)
  if (!current.link?.trim() && /^https:\/\//i.test(gift.link)) fields.link = gift.link
  const shop = [gift.marketplace, gift.article && `Артикул ${gift.article}`].filter(Boolean).join(' · ')
  const description = [gift.description, shop].filter(Boolean).join('\n')
  if (!current.description?.trim() && description) fields.description = description.slice(0, MAX_PRESENT_DESCRIPTION)
  return fields
}

export function photoSelection(bounds?: number[]): PercentCrop | undefined {
  if (bounds?.length !== 4 || !bounds.every(n => Number.isInteger(n) && n >= 0 && n <= 1000)) return
  const [left, top, right, bottom] = bounds
  if (right <= left || bottom <= top) return
  return { unit: '%', x: left / 10, y: top / 10, width: (right - left) / 10, height: (bottom - top) / 10 }
}

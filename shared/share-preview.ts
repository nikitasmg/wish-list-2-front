import { colorSchema, CUSTOM_BASES, normalizeScheme, SHARE_TEXT_COLORS } from './constants'
import type { Wishlist } from './types'

export const SHARE_ORIGIN = 'https://prosto-namekni.ru'

/** Не даём генератору обращаться к произвольным адресам из пользовательских данных. */
export function trustedCoverUrl(value: string): string {
  if (!value.trim()) return ''
  try {
    const url = new URL(value, SHARE_ORIGIN)
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return ''
    const appImage = ['prosto-namekni.ru', 'files.prosto-namekni.ru'].includes(url.hostname)
    const storageImage = url.hostname === 'storage.yandexcloud.net' && url.pathname.startsWith('/prosto-namekni-prod/')
    if (!appImage && !storageImage) return ''
    return url.href
  } catch {
    return ''
  }
}

function plainText(value: unknown, limit: number): string {
  const text = typeof value === 'string'
    ? value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
    : ''
  const characters = Array.from(text)
  return characters.length > limit ? characters.slice(0, limit - 1).join('').trimEnd() + '…' : text
}

export function sharePreview(wishlist?: Wishlist | null) {
  const cover = wishlist?.blocks?.find(block => block.type === 'cover' && !block.hidden
    && (!block.revealAt || new Date(block.revealAt).getTime() <= Date.now())
    && !(block.secretMode && Object.keys(block.data ?? {}).length === 0))
  const scheme = normalizeScheme(wishlist?.settings?.colorScheme)
  const preset = colorSchema.find(item => item.value === scheme) ?? colorSchema[0]
  const custom = scheme === 'custom' ? wishlist?.settings?.customScheme : undefined
  const dark = custom ? custom.base !== 'light' : preset.kind === 'dark'
  return {
    title: plainText(cover?.title || wishlist?.title, 90) || 'Просто намекни',
    description: plainText(cover?.data?.subtitle || wishlist?.description, 160)
      || 'Откройте вишлист и выберите, чем порадовать',
    cover: trustedCoverUrl(String(cover?.data?.imageUrl || wishlist?.cover || '')),
    background: custom ? CUSTOM_BASES[dark ? 'dark' : 'light'] : preset.colors[0],
    accent: custom && /^#[\da-f]{6}$/i.test(custom.accent) ? custom.accent : preset.colors[1],
    ...SHARE_TEXT_COLORS[dark ? 'dark' : 'light'],
  }
}

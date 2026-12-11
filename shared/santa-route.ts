/**
 * Где живёт Тайный Санта. На проде — поддомен santa.prosto-namekni.ru и пути
 * без префикса (NEXT_PUBLIC_SANTA_BASE=''). В разработке — /santa на основном
 * адресе: кука входа с localhost не доходит до santa.localhost.
 */
export const SANTA_BASE = process.env.NEXT_PUBLIC_SANTA_BASE ?? '/santa'
export const SANTA_ORIGIN = process.env.NEXT_PUBLIC_SANTA_ORIGIN ?? ''
export const MAIN_ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'https://prosto-namekni.ru'

/** Путь страницы Санты с учётом того, где он живёт. */
export function santaHref(path: string, base: string = SANTA_BASE): string {
  if (!base) return path
  return path === '/' ? base : `${base}${path}`
}

/** Лендинг Санты — для ссылок с основного сайта (на проде это другой домен). */
export const SANTA_LANDING = `${SANTA_ORIGIN}${santaHref('/')}`

export type SantaRoute =
  | { type: 'next' }
  | { type: 'rewrite'; pathname: string }
  | { type: 'redirect'; url: string }

const PREFIX = '/santa'

function isSantaPath(pathname: string): boolean {
  return pathname === PREFIX || pathname.startsWith(`${PREFIX}/`)
}

/** Что сделать с запросом: переписать поддомен на /santa, увести на поддомен или пропустить. */
export function resolveSantaRoute(host: string, pathname: string, santaOrigin: string): SantaRoute {
  if (host.startsWith('santa.')) {
    // Старая ссылка с префиксом на поддомене — убрать префикс, а не удвоить.
    if (isSantaPath(pathname)) return { type: 'redirect', url: `${santaOrigin}${pathname.slice(PREFIX.length) || '/'}` }
    return { type: 'rewrite', pathname: pathname === '/' ? PREFIX : `${PREFIX}${pathname}` }
  }
  if (santaOrigin && isSantaPath(pathname)) {
    return { type: 'redirect', url: `${santaOrigin}${pathname.slice(PREFIX.length) || '/'}` }
  }
  return { type: 'next' }
}

export function needsLogin(pathname: string): boolean {
  return /^\/wishlist(?:\/|$)/.test(pathname) || /^\/santa\/rooms(?:\/|$)/.test(pathname)
}

/** Адрес возврата после входа — только свой: иначе ссылка на вход стала бы открытым редиректом. */
export function safeNext(raw: string | null | undefined, allowedOrigins: string[]): string | null {
  if (!raw) return null
  // «//evil.com» и «/\evil.com» браузер читает как адрес другого сайта.
  // Управляющие символы и обратный слэш: парсер URL выкидывает табы и переводы строк,
  // так что «/<TAB>/evil.com» превращается в «//evil.com».
  if (/[\u0000-\u001F\u007F\\]/.test(raw)) return null
  if (raw.startsWith('/')) {
    if (raw.startsWith('//')) return null
    const base = allowedOrigins[0] ?? MAIN_ORIGIN
    try {
      const url = new URL(raw, base)
      if (url.origin !== new URL(base).origin) return null
      // Точечные сегменты («/.//evil.com») схлопываются в «//evil.com» — это уже чужой адрес.
      if (url.pathname.startsWith('//')) return null
      return `${url.pathname}${url.search}${url.hash}`
    } catch {
      return null
    }
  }
  try {
    const url = new URL(raw)
    return allowedOrigins.includes(url.origin) ? url.toString() : null
  } catch {
    return null
  }
}

export function loginUrl(returnTo: string, mainOrigin: string = MAIN_ORIGIN, santaOrigin: string = SANTA_ORIGIN): string {
  return `${mainOrigin}/login?next=${encodeURIComponent(safeAuthNext(returnTo, [mainOrigin, santaOrigin].filter(Boolean)) || '/wishlist')}`
}

/** Допустимы только путь и известные безопасные параметры. */
export function safeAuthNext(raw: string | null | undefined, allowedOrigins: string[]): string | null {
  const safe = safeNext(raw, allowedOrigins)
  if (!safe) return null
  const url = new URL(safe, allowedOrigins[0] || MAIN_ORIGIN)
  const templates = url.searchParams.getAll('template')
  const template = url.pathname === '/wishlist/create' && templates.length === 1 && /^[a-zA-Z0-9_-]{1,80}$/.test(templates[0])
    ? `?template=${encodeURIComponent(templates[0])}` : ''
  return `${safe.startsWith('/') ? '' : url.origin}${url.pathname}${template}`
}

import { MAIN_ORIGIN, SANTA_ORIGIN, safeAuthNext } from './santa-route'

/** Only a gift on the main site may skip the general registration receipt. */
export function giftReturnPath(raw: string | null): string | null {
  const safe = safeAuthNext(raw, [MAIN_ORIGIN, SANTA_ORIGIN].filter(Boolean))
  if (!safe) return null
  const url = new URL(safe, MAIN_ORIGIN)
  return url.origin === new URL(MAIN_ORIGIN).origin && /^\/gifts\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.pathname) ? url.pathname : null
}

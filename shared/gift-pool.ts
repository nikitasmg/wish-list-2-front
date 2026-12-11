export const MAX_GIFT_AMOUNT = 10_000_000_000
/** API amounts are integer kopecks, never floats. */
export function giftAmount(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.')
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(normalized)) return null
  const [whole, fraction = ''] = normalized.split('.')
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return value <= MAX_GIFT_AMOUNT ? value : null
}
export function giftMoney(value: number): string {
  return (value / 100).toLocaleString('ru-RU', { style: 'currency', currency: 'RUB' })
}
export type GiftMember = { userId: string; name: string; canOrganize: boolean; pledged?: number; received?: number }
export type GiftRoom = { presentId: string; target: number; status: 'open' | 'completed' | 'cancelled'; organizer: string | null; offeredTo: string | null; chatUrl: string; total: number; members: GiftMember[] }
export type GiftAction = 'join' | 'leave' | 'claim' | 'pledge' | 'confirm' | 'offer' | 'accept' | 'chat' | 'complete' | 'cancel'

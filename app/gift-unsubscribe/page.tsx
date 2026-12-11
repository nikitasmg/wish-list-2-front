import type { Metadata } from 'next'
import { GiftUnsubscribe } from '@/components/Gifts/unsubscribe'
export const metadata: Metadata = { title: 'Отключить письма о сборах', robots: { index: false, follow: false }, referrer: 'no-referrer' }
export default function Page() { return <GiftUnsubscribe /> }

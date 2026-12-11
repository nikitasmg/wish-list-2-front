import type { Metadata } from 'next'
import { PoolRoom } from '@/components/Gifts/pool-room'
export const metadata: Metadata = { title: 'Подарок в складчину', robots: { index: false, follow: false }, referrer: 'no-referrer' }
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <main className="mx-auto max-w-2xl space-y-5 px-5 py-10"><h1 className="text-title">Подарок в складчину</h1><PoolRoom id={id} /></main>
}

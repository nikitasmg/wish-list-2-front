'use client'

import { useSelectedLayoutSegment } from 'next/navigation'
import { SantaHeader } from '@/app/santa/components/santa-header'
import { SessionGate } from './security-notice'

export function SantaSessionGate({ children }: { children: React.ReactNode }) {
  // Сегмент одинаковый и на поддомене, и под /santa. Лендинг использует тему сайта.
  const segment = useSelectedLayoutSegment()
  if (!segment) return children

  return (
    <div className="dark santa min-h-svh overflow-x-clip bg-background text-foreground">
      <SantaHeader />
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 md:px-16">
        <SessionGate enabled={segment === 'rooms'}>{children}</SessionGate>
      </main>
    </div>
  )
}

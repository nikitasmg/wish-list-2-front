import type { Metadata } from 'next'
import type * as React from 'react'
import { SantaSessionGate } from '@/components/Auth/santa-session-gate'

export const metadata: Metadata = {
  title: {
    default: 'Тайный Санта онлайн — жеребьёвка без бумажек',
    template: '%s | Тайный Санта',
  },
  description: 'Соберите друзей или коллег в комнату: каждый напишет пожелания, а мы тайно распределим, кто кому дарит.',
  applicationName: 'Тайный Санта — Просто намекни',
  openGraph: { siteName: 'Просто намекни', locale: 'ru_RU', type: 'website' },
}

export default function SantaLayout({ children }: { children: React.ReactNode }) {
  return <SantaSessionGate>{children}</SantaSessionGate>
}

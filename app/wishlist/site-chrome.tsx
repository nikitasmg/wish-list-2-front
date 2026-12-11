'use client'

import { Header } from '@/components/header'
import { usePathname } from 'next/navigation'
import * as React from 'react'
import { SecurityNotice, SessionGate } from '@/components/Auth/security-notice'

/**
 * Шапка сайта и поля вокруг страниц кабинета. Конструктор живёт во весь
 * экран со своей шапкой — сайтовая над ней только отнимала бы высоту и
 * просвечивала бы сквозь холст.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/wishlist/edit/')) return <SessionGate>{children}</SessionGate>
  return (
    <SessionGate>
      <Header />
      <div className="p-5 max-w-[90rem] mx-auto">
        <SecurityNotice />
        {children}
      </div>
    </SessionGate>
  )
}

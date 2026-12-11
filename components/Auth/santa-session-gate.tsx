'use client'

import { usePathname } from 'next/navigation'
import { SessionGate } from './security-notice'

export function SantaSessionGate({ children }: { children: React.ReactNode }) {
  const path = usePathname() || ''
  return <SessionGate enabled={/^\/(santa\/)?rooms(\/|$)/.test(path)}>{children}</SessionGate>
}

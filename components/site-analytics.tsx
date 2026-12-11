'use client'

import { usePathname } from 'next/navigation'
import { GoogleTagManager } from '@next/third-parties/google'
import { Metrika } from './metrica'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { SANTA_ORIGIN } from '@/shared/santa-route'

export function SiteAnalytics({ children }: { children: ReactNode }) {
  const path = usePathname()
  const [documentOrigin, setDocumentOrigin] = useState('')
  const [instrumented, setInstrumented] = useState(false)
  const privatePath = !!path && /^\/(login|registration|forgot-password|resend-confirmation|gifts|gift-unsubscribe|reset-password|verify-email|oauth|wishlist|santa|rooms|r)(\/|$)/.test(path)
  const isSantaHost = !!documentOrigin && (
    documentOrigin === SANTA_ORIGIN || new URL(documentOrigin).hostname.startsWith('santa.')
  )
  const privateDocument = privatePath || isSantaHost
  const isolate = privateDocument && instrumented

  useEffect(() => { setDocumentOrigin(window.location.origin) }, [])
  useEffect(() => {
    if (isolate) window.location.reload()
    else if (documentOrigin && path && !privateDocument) setInstrumented(true)
  }, [documentOrigin, isolate, path, privateDocument])

  // Scripts loaded by Next stay active for the lifetime of the document.
  // Keep the new page out of that document when crossing into a private area.
  if (isolate) return null
  return <>
    {instrumented && !privateDocument && <Suspense fallback={null}><Metrika /><GoogleTagManager gtmId="GTM-K4T9P9B5" /></Suspense>}
    {children}
  </>
}

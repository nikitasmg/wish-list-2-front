'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { authRequests } from '@/api/auth'
import { takeNext } from '@/shared/auth-next'
import { isAxiosError } from 'axios'
import { authError } from '@/shared/auth-validation'
import type { ReauthPurpose, TelegramResult } from '@/shared/auth-types'
import type { AuthProps } from '@/shared/types'
import { Button } from '@/components/ui/button'

type Props = { purpose?: 'login' | 'link' | 'reauth'; operation?: ReauthPurpose; reauthToken?: string; termsAccepted?: boolean; onComplete?: (result: TelegramResult) => void; onNeedReauth?: () => void }
export function TgAuthButton({ purpose = 'login', operation, reauthToken, termsAccepted = false, onComplete, onNeedReauth }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const callbackRef = useRef(onComplete)
  const reauthRef = useRef(onNeedReauth)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  useEffect(() => { callbackRef.current = onComplete; reauthRef.current = onNeedReauth }, [onComplete, onNeedReauth])
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let cancelled = false
    const callbackName = `telegramAuth${id}`
    const callbacks = window as unknown as Record<string, ((user: AuthProps) => void) | undefined>
    setBusy(true)
    setError('')
    const report = (reason: unknown) => {
      if (cancelled) return
      setError(authError(reason))
      if (isAxiosError(reason) && reason.response?.data?.code === 'reauth') reauthRef.current?.()
    }
    authRequests.startTelegram({ purpose, operation, reauthToken, termsAccepted }).then(({ state }) => {
      if (cancelled) return
      callbacks[callbackName] = async user => {
        setBusy(true)
        try {
          const result = await authRequests.telegram({ ...user, state })
          if (cancelled) return
          if (callbackRef.current) callbackRef.current(result)
          else if ('user' in result) window.location.replace(takeNext())
        } catch (reason) { report(reason) }
        finally { if (!cancelled) setBusy(false) }
      }
      const script = document.createElement('script')
      script.src = 'https://telegram.org/js/telegram-widget.js?22'
      script.async = true
      script.setAttribute('data-telegram-login', process.env.NEXT_PUBLIC_TELEGRAM_LOGIN_BOT || 'Getwishlist_bot')
      script.setAttribute('data-size', 'large')
      script.setAttribute('data-onauth', `${callbackName}(user)`)
      script.onload = () => { if (!cancelled) setBusy(false) }
      script.onerror = () => { if (!cancelled) { setBusy(false); setError('Не удалось загрузить Telegram. Попробуйте ещё раз или используйте другой способ входа') } }
      container.replaceChildren(script)
    }).catch(reason => { report(reason); if (!cancelled) setBusy(false) })
    return () => { cancelled = true; delete callbacks[callbackName]; container.replaceChildren() }
  }, [purpose, operation, reauthToken, termsAccepted, attempt, id])
  return <div className="space-y-2" aria-busy={busy}>
    <div ref={containerRef} className="flex min-h-[40px] justify-center" />
    {busy && <p role="status" className="text-caption text-muted-foreground">Подключаем Telegram…</p>}
    {error && (
      <div className="space-y-2">
        <p role="alert" className="text-caption text-destructive">{error}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Повторить подключение</Button>
      </div>
    )}
  </div>
}

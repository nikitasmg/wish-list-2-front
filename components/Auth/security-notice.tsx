'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { isAxiosError } from 'axios'
import { usePathname } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useSecurityAction, useSecuritySettings } from '@/api/auth'
import { loginUrl, needsLogin } from '@/shared/santa-route'
import api, { SESSION_EVENT, type SessionEvent } from '@/lib/api'
import { Button } from '@/components/ui/button'

export function SessionGate({ enabled = true, children }: { enabled?: boolean; children: ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>('checking')
  const queryClient = useQueryClient()
  const pathname = usePathname()
  useEffect(() => {
    if (!enabled) return
    let active = true
    let checking = false
    let needsRecheck = false
    const refresh = async () => {
      if (checking) { needsRecheck = true; return }
      checking = true
      try {
        await api.get('auth/me')
        if (active) setStatus('ready')
      } catch (error) {
        if (!active) return
        if (isAxiosError(error) && error.response?.status === 401) {
          queryClient.clear()
          window.location.replace(`${loginUrl(window.location.href)}&reason=session`)
        } else {
          // A transient background failure must not unmount an open form or editor.
          setStatus(current => current === 'ready' ? current : 'error')
        }
      } finally {
        checking = false
        if (active && needsRecheck) { needsRecheck = false; void refresh() }
      }
    }
    const onSession = (event: Event) => {
      if ((event as CustomEvent<SessionEvent>).detail === 'unauthenticated') void refresh()
    }
    const onVisibility = () => { if (document.visibilityState === 'visible') void refresh() }
    window.addEventListener(SESSION_EVENT, onSession)
    document.addEventListener('visibilitychange', onVisibility)
    void refresh()
    return () => {
      active = false
      window.removeEventListener(SESSION_EVENT, onSession)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, pathname, queryClient])

  if (!enabled || status === 'ready') return children
  if (status === 'error') return <div className="space-y-3 p-5"><p role="alert">Не удалось проверить вход</p><Button variant="outline" onClick={() => window.location.reload()}>Повторить</Button></div>
  return <p role="status" className="p-5 text-muted-foreground">Проверяем вход…</p>
}

export function SessionChanges() {
  const queryClient = useQueryClient()
  const path = usePathname()
  useEffect(() => {
    const protectedPage = !!path && (needsLogin(path) || /^\/rooms(?:\/|$)/.test(path))
    const onSession = (event: Event) => {
      const { detail } = event as CustomEvent<SessionEvent>
      if (detail === 'account_changed' || !protectedPage && detail === 'unauthenticated') {
        queryClient.clear()
        window.location.reload()
      }
    }
    window.addEventListener(SESSION_EVENT, onSession)
    return () => window.removeEventListener(SESSION_EVENT, onSession)
  }, [path, queryClient])
  return null
}

export function SecurityNotice() {
  const { data } = useSecuritySettings()
  const action = useSecurityAction()
  if (!data || data.emailVerified || data.securityNoticeVersion >= 1 && !data.registrationPending) return null
  if (data.registrationPending) return <aside aria-labelledby="registration-notice-title" className="mb-6 space-y-3 rounded-card border bg-card p-4">
    <h2 id="registration-notice-title" className="font-semibold">Подтвердите почту</h2>
    <p className="text-body-sm text-muted-foreground">Откройте письмо и задайте пароль по ссылке, чтобы завершить регистрацию.</p>
    <Link href="/wishlist/settings#security" className="text-body-sm underline underline-offset-4">Настройки почты</Link>
  </aside>
  const dismiss = () => action.mutate(() => api.post('users/me/security-notice', { version: 1 }))
  return <aside aria-labelledby="security-notice-title" className="mb-6 space-y-3 rounded-card border bg-card p-4">
    <h2 id="security-notice-title" className="font-semibold">Новые настройки безопасности</h2>
    <p className="text-body-sm text-muted-foreground">В профиле появились настройки безопасности. Добавьте почту, чтобы восстановить доступ к аккаунту.</p>
    <div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href="/wishlist/settings#security" onClick={dismiss}>Перейти в настройки</Link></Button><Button type="button" variant="ghost" size="sm" disabled={action.isPending} onClick={dismiss}>Позже</Button></div>
    {action.isError && <p role="alert" className="text-caption text-destructive">Не удалось скрыть сообщение. Повторите позже.</p>}
  </aside>
}

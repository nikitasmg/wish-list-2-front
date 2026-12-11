'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { authRequests } from '@/api/auth'
import api from '@/lib/api'
import { authError, NEW_PASSWORD_HINT, newPasswordError, normalizeEmail } from '@/shared/auth-validation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { peekNext, rememberNext } from '@/shared/auth-next'
import { takeAuthLink } from '@/shared/auth-link'

const EMAIL_SETTINGS = '/wishlist/settings#security'

export function EmailActionForm({ mode }: { mode: 'forgot' | 'reset' | 'confirm' | 'resend' }) {
  const [link, setLink] = useState<{ token: string; purpose: string | null } | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const initialized = useRef(false)
  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    const params = takeAuthLink()
    const purpose = params.get('purpose')
    if (purpose === 'registration' && params.has('next')) rememberNext(params.get('next'))
    setLink({ token: params.get('token') || '', purpose })
  }, [])
  const registration = mode === 'confirm' && link?.purpose === 'registration'
  const needsPassword = mode === 'reset' || registration
  const needsToken = mode === 'reset' || mode === 'confirm'
  const setupEmail = mode === 'confirm' && !registration
  const next = message ? peekNext() : null
  const loginUrl = next ? `/login?next=${encodeURIComponent(next)}` : '/login'
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (needsPassword) { const problem = newPasswordError(password); if (problem) { setError(problem); return } }
    setBusy(true); setError('')
    try {
      const response = mode === 'resend' ? await authRequests.resend(normalizeEmail(email)) : mode === 'forgot' ? await authRequests.forgot(normalizeEmail(email))
        : mode === 'reset' ? await authRequests.reset(link?.token || '', password)
          : await authRequests.confirm(link?.token || '', needsPassword ? password : undefined)
      setMessage(response.message)
      if (mode === 'reset' || registration) api.resetSecurityContext()
      setPassword('')
    } catch (reason) { setError(authError(reason)) }
    finally { setBusy(false) }
  }
  return <main className="mx-auto max-w-md space-y-5 px-5 py-12">
    <h1 className="text-title">{mode === 'resend' ? 'Повторить письмо подтверждения' : mode === 'forgot' ? 'Восстановить доступ' : mode === 'reset' ? 'Новый пароль' : 'Подтверждение почты'}</h1>
    {message ? <div className="space-y-4"><p role="status">{message}</p><Link className="underline" href={setupEmail ? EMAIL_SETTINGS : loginUrl}>{setupEmail ? 'Вернуться в настройки' : 'Войти в аккаунт'}</Link></div>
      : needsToken && !link ? <p role="status">Проверяем ссылку…</p>
        : needsToken && !link?.token ? <p role="alert">Ссылка неполная. Откройте её из письма или запросите новое.</p>
          : <form onSubmit={submit} className="space-y-4" aria-busy={busy}>
            {(mode === 'forgot' || mode === 'resend') && <><p className="text-body-sm text-muted-foreground">{mode === 'resend' ? 'Укажите адрес незавершённой регистрации. Если он ожидает подтверждения, мы отправим новое письмо.' : 'Укажите подтверждённую почту аккаунта с паролем. Для входа только через Telegram используйте Telegram.'}</p><label htmlFor="recovery-email" className="block text-body-sm font-medium">Почта</label><Input id="recovery-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></>}
            {mode === 'confirm' && <p className="text-body-sm text-muted-foreground">{registration ? 'Чтобы завершить регистрацию, задайте пароль для этого адреса. После подтверждения потребуется войти заново.' : 'Подтвердите, что хотите использовать этот адрес в своём аккаунте.'}</p>}
            {needsPassword && <><label htmlFor="recovery-password" className="block text-body-sm font-medium">Новый пароль</label><Input id="recovery-password" type="password" autoComplete="new-password" required aria-describedby="new-password-help" value={password} onChange={event => setPassword(event.target.value)} /><p id="new-password-help" className="text-caption text-muted-foreground">{NEW_PASSWORD_HINT}</p></>}
            {error && <p role="alert" className="text-body-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? 'Подождите…' : mode === 'forgot' || mode === 'resend' ? 'Отправить письмо' : mode === 'reset' ? 'Сохранить пароль' : 'Подтвердить почту'}</Button>
          </form>}
    <Link href="/login" className="block text-body-sm underline">К странице входа</Link>
    {!message && mode === 'reset' && <Link href="/forgot-password" className="block text-body-sm underline">Запросить новое письмо для восстановления</Link>}
    {!message && mode === 'confirm' && link && <>
      {link.purpose !== 'email_link' && <Link href="/resend-confirmation" className="block text-body-sm underline">Повторить письмо регистрации</Link>}
      {!registration && <Link href={EMAIL_SETTINGS} className="block text-body-sm underline">Запросить новое письмо в профиле</Link>}
    </>}
  </main>
}

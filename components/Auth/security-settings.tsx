'use client'

import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authRequests, useAuthSessions, useSecurityAction, useSecuritySettings } from '@/api/auth'
import api from '@/lib/api'
import { authError, NEW_PASSWORD_HINT, newPasswordError, normalizeEmail } from '@/shared/auth-validation'
import type { ReauthPurpose, SecuritySettings as Settings } from '@/shared/auth-types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ReauthControl } from './reauth-control'
import { TgAuthButton } from './components/tg-auth-button'

type SecurityOperation = ReauthPurpose | 'email_resend'

export function SecuritySettings() {
  const { data: settings, isPending, error, refetch } = useSecuritySettings()
  const sessions = useAuthSessions()
  const action = useSecurityAction()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [operation, setOperation] = useState<SecurityOperation | null>(null)
  const [grant, setGrant] = useState('')
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState('')
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!isPending && window.location.hash === '#security') sectionRef.current?.scrollIntoView()
  }, [isPending])

  const perform = async (label: string, fn: () => Promise<unknown>, usesGrant = false) => {
    setMessage(''); setFailure('')
    try { await action.mutateAsync(fn); setMessage(label); if (usesGrant) { setOperation(null); setPassword('') } }
    catch (reason) { setFailure(authError(reason)) }
    finally { if (usesGrant) setGrant('') }
  }
  const select = (value: SecurityOperation) => { setOperation(value); setGrant(''); setMessage(''); setFailure('') }
  if (isPending) return <p role="status">Загружаем настройки безопасности…</p>
  if (error || !settings) return <section ref={sectionRef} id="security" className="space-y-3 scroll-mt-24"><h2 className="text-title-sm">Вход и безопасность</h2><p role="alert">{authError(error)}</p><Button variant="outline" onClick={() => refetch()}>Повторить</Button></section>
  const verify = (purpose: ReauthPurpose, target: SecurityOperation = purpose) => operation === target && !grant
    ? <ReauthControl key={target} purpose={purpose} settings={settings} onGrant={setGrant} /> : null
  const pendingEmail = settings.pendingEmail

  return <section ref={sectionRef} id="security" className="space-y-6 border-t pt-8 scroll-mt-24" aria-labelledby="security-title">
    <h2 id="security-title" className="text-title-sm">Вход и безопасность</h2>
    <div role="status" aria-live="polite" className="text-body-sm">{message}</div>
    {failure && <p role="alert" className="text-body-sm text-destructive">{failure}</p>}
    <div className="space-y-3">
      <h3 className="font-semibold">Почта</h3>
      <p className="text-body-sm">{settings.email ? `${settings.email} · подтверждена` : 'Почта ещё не подтверждена'}</p>
      {pendingEmail && <p className="text-body-sm text-muted-foreground">Ожидает подтверждения: {pendingEmail}</p>}
      {settings.registrationPending && <p className="text-caption text-muted-foreground">Откройте письмо, подтвердите адрес и задайте пароль. После этого войдите заново.</p>}
      <p className="text-caption text-muted-foreground">Почта нужна для восстановления доступа и организации складчин.</p>
      {settings.registrationPending ? <form className="space-y-2" onSubmit={event => {
        event.preventDefault()
        const address = normalizeEmail(email || pendingEmail || '')
        if (address) void perform('Новое письмо подтверждения поставлено в очередь', () => authRequests.email(address))
      }}>
        <label htmlFor="pending-email" className="text-body-sm">Исправить адрес или отправить письмо повторно</label>
        <Input id="pending-email" type="email" autoComplete="email" value={email} placeholder={settings.pendingEmail || ''} onChange={event => setEmail(event.target.value)} />
        <Button type="submit" variant="outline" disabled={action.isPending || (!pendingEmail && !email.trim())}>Отправить письмо</Button>
      </form> : <>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={action.isPending} onClick={() => select('email')}>{settings.email ? 'Изменить почту' : 'Привязать почту'}</Button>
          {pendingEmail && <Button type="button" variant="outline" disabled={action.isPending} onClick={() => select('email_resend')}>Отправить письмо повторно</Button>}
        </div>
        {verify('email')}
        {pendingEmail && verify('email', 'email_resend')}
        {operation === 'email' && grant && <form className="space-y-2" onSubmit={event => {
          event.preventDefault()
          const label = settings.email
            ? 'Письмо подтверждения поставлено в очередь. Старый адрес действует до подтверждения нового'
            : 'Письмо подтверждения поставлено в очередь'
          void perform(label, () => authRequests.email(normalizeEmail(email), grant), true)
        }}><label htmlFor="security-email" className="text-body-sm">Новый адрес</label><Input id="security-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /><Button type="submit" disabled={action.isPending}>Отправить подтверждение</Button></form>}
        {operation === 'email_resend' && grant && pendingEmail && <div className="space-y-2">
          <p className="text-body-sm">Новое письмо будет отправлено на {pendingEmail}.</p>
          <Button type="button" disabled={action.isPending} onClick={() => perform(
            'Новое письмо подтверждения поставлено в очередь',
            () => authRequests.email(pendingEmail, grant),
            true,
          )}>Отправить подтверждение</Button>
        </div>}
      </>}
    </div>

    <div className="space-y-3">
      <h3 className="font-semibold">Пароль</h3>
      <p className="text-body-sm text-muted-foreground">{settings.hasPassword ? 'Пароль установлен' : 'Пароль не установлен — вы входите через Telegram'}</p>
      {!settings.emailVerified && <p className="text-caption text-muted-foreground">Для установки или изменения пароля сначала подтвердите почту.</p>}
      <Button type="button" variant="outline" disabled={!settings.emailVerified} onClick={() => select('password')}>{settings.hasPassword ? 'Изменить пароль' : 'Установить пароль'}</Button>
      {verify('password')}
      {operation === 'password' && grant && <form className="space-y-2" onSubmit={event => {
        event.preventDefault(); const problem = newPasswordError(password); if (problem) { setFailure(problem); return }
        void perform('Пароль изменён. Остальные устройства вышли из аккаунта', () => authRequests.password(password, grant), true)
      }}><label htmlFor="security-password" className="text-body-sm">Новый пароль</label><Input id="security-password" type="password" autoComplete="new-password" required aria-describedby="security-password-help" value={password} onChange={event => setPassword(event.target.value)} /><p id="security-password-help" className="text-caption text-muted-foreground">{NEW_PASSWORD_HINT}</p><Button type="submit" disabled={action.isPending}>Сохранить пароль</Button></form>}
    </div>

    <div className="space-y-3">
      <h3 className="font-semibold">Telegram</h3>
      <p className="text-body-sm text-muted-foreground">{settings.telegramLinked ? 'Telegram привязан' : 'Telegram не привязан'}</p>
      {settings.telegramLinked ? <>
        <Button type="button" variant="outline" disabled={!settings.hasPassword || !settings.emailVerified} onClick={() => select('telegram_unlink')}>Отвязать Telegram</Button>
        {(!settings.hasPassword || !settings.emailVerified) && <p className="text-caption text-muted-foreground">Сначала подтвердите почту и установите пароль, чтобы сохранить доступ.</p>}
        {verify('telegram_unlink')}
        {operation === 'telegram_unlink' && grant && <Button variant="destructive" disabled={action.isPending} onClick={() => perform('Telegram отвязан', () => authRequests.unlinkTelegram(grant), true)}>Подтвердить отвязку</Button>}
      </> : <>
        <Button type="button" variant="outline" disabled={settings.registrationPending} onClick={() => select('telegram_link')}>Привязать Telegram</Button>
        {verify('telegram_link')}
        {operation === 'telegram_link' && grant && <TgAuthButton purpose="link" reauthToken={grant} onNeedReauth={() => setGrant('')} onComplete={() => {
          setGrant(''); setOperation(null); setMessage('Telegram привязан')
          void queryClient.invalidateQueries({ queryKey: ['security'] })
        }} />}
      </>}
    </div>

    <div className="space-y-3">
      <h3 className="font-semibold">Уведомления</h3>
      <label className="flex items-start gap-3 text-body-sm">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={settings.giftEmailNotifications} disabled={!settings.emailVerified || action.isPending} aria-describedby="gift-notify-help" onChange={event => {
          const enabled = event.target.checked
          void perform('Настройка уведомлений сохранена', () => api.patch<Settings>('users/me/notifications', { giftEmailNotifications: enabled }))
        }} />
        <span>Уведомлять на почту о событиях в складчинах</span>
      </label>
      <p id="gift-notify-help" className="text-caption text-muted-foreground">{!settings.emailVerified ? 'Сначала подтвердите почту. ' : ''}Письма получают только текущие участники сборов с подтверждённой почтой и включённой подпиской. Подтверждение почты и восстановление доступа не зависят от этой настройки.</p>
    </div>

    <div className="space-y-3">
      <h3 className="font-semibold">Активные сессии</h3>
      <p className="text-caption text-muted-foreground">Название браузера приблизительное. Завершите незнакомые входы.</p>
      {sessions.isPending ? <p role="status">Загружаем сессии…</p> : sessions.error ? <p role="alert">{authError(sessions.error)}</p> : <ul className="space-y-3">
        {sessions.data?.sessions.map(session => <li key={session.id} className="space-y-2 rounded-control border p-3">
          <p className="break-words text-body-sm font-medium">{session.current ? 'Это устройство' : 'Другое устройство'}</p>
          <p className="break-all text-caption text-muted-foreground">{session.browser || 'Браузер неизвестен'}</p>
          <p className="text-caption text-muted-foreground">Последняя активность: {new Date(session.lastSeenAt).toLocaleString('ru-RU')}</p>
          <Button type="button" variant="outline" size="sm" disabled={action.isPending} onClick={() => perform('Сессия завершена', async () => {
            await api.delete(`auth/sessions/${session.id}`)
            if (session.current) { api.resetSecurityContext(); window.location.replace('/login') }
          })}>{session.current ? 'Выйти на этом устройстве' : 'Завершить сессию'}</Button>
        </li>)}
      </ul>}
      <Button type="button" variant="outline" disabled={action.isPending} onClick={() => perform('Остальные устройства вышли из аккаунта', () => api.post('auth/sessions/revoke-others', {}))}>Выйти на остальных устройствах</Button>
    </div>
  </section>
}

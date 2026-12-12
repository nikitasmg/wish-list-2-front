'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation } from '@tanstack/react-query'
import { giftRequests } from '@/api/gifts'
import api from '@/lib/api'
import { giftAmount, giftMoney, type GiftAction, type GiftMember } from '@/shared/gift-pool'
import { authError } from '@/shared/auth-validation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { User } from '@/shared/types'
import type { SecuritySettings } from '@/shared/auth-types'

export function PoolRoom({ id }: { id: string }) {
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.get<{ user: User }>('auth/me'), retry: false })
  const security = useQuery({ queryKey: ['security'], queryFn: () => api.get<SecuritySettings>('users/me/security'), enabled: !!me.data, retry: false })
  const room = useQuery({ queryKey: ['gift-room', id, me.data?.user.id], queryFn: () => giftRequests.room(id), enabled: !!me.data, retry: false, gcTime: 0, staleTime: 0, refetchInterval: 15000 })
  const [amount, setAmount] = useState('')
  const [chat, setChat] = useState('')
  const [left, setLeft] = useState(false)
  const [message, setMessage] = useState('')
  const mutation = useMutation({ mutationFn: ({ action, body }: { action: GiftAction; body?: { amount?: number; userId?: string; chatUrl?: string } }) => giftRequests.act(id, action, body), onSuccess: async (_, variables) => {
    setMessage('Сохранено'); setLeft(variables.action === 'leave'); await room.refetch()
  } })
  const act = (action: GiftAction, body?: { amount?: number; userId?: string; chatUrl?: string }) => { setMessage(''); mutation.mutate({ action, body }) }
  if (me.isPending) return <p role="status">Проверяем вход…</p>
  if (!me.data) return <p>Для участия нужен аккаунт. <Link className="underline" href={`/login?next=${encodeURIComponent(`/gifts/${id}`)}`}>Войти или зарегистрироваться</Link></p>
  const g = room.isError ? undefined : room.data?.data
  const user = me.data.user.id
  const organizer = g?.organizer === user
  const self = g?.members.find(m => m.userId === user)
  const open = g?.status === 'open'
  return <div className="space-y-5">
    {security.data?.registrationPending && <div role="status" className="space-y-2 rounded-card border bg-muted/30 p-4">
      <p>Аккаунт создан. Подтвердите почту по ссылке из письма и задайте пароль, чтобы сохранить доступ к этому подарку. Адрес подарка сохранён в письме.</p>
      <Link className="text-body-sm underline" href="/resend-confirmation">Не пришло письмо?</Link>
    </div>}
    <p>Переводите деньги вне сервиса по договорённости с организатором. Здесь учитываются обещания и подтверждённые им переводы.</p>
    {mutation.error && <p role="alert" className="text-destructive">{authError(mutation.error)}</p>}
    {message && <p role="status">{message}</p>}
    <fieldset disabled={mutation.isPending} className="space-y-5 disabled:opacity-70">
    {room.isPending ? <p role="status">Загрузка…</p> : !g || left ? <>
      <p>Комната доступна участникам, если владелец разрешил складчину. Получатель подарка в неё не входит.</p>
      <Button onClick={() => act('join')}>Вступить в складчину</Button>
    </> : <>
      <p className="text-title-sm">{g.status === 'completed' ? 'Подарок куплен' : g.status === 'cancelled' ? 'Сбор отменён' : 'Сбор открыт'}</p>
      {g.status === 'cancelled' && <p>Обсудите возврат переводов с организатором вне сервиса.</p>}
      <p>Цель: {giftMoney(g.target)} · Получено: {giftMoney(g.total)} · Участников: {g.members.length}</p>
      <p>Организатор: {g.members.find(m => m.userId === g.organizer)?.name ?? 'пока не назначен'}</p>
      <ul className="space-y-3">{g.members.map(m => <li key={m.userId} className="rounded-card border p-3">
        <p>{m.name}{m.userId === user ? ' (вы)' : ''}{m.userId === g.organizer ? ' · организатор' : ''}</p>
        {m.pledged !== undefined && <p>Обещано: {giftMoney(m.pledged)} · Получено: {giftMoney(m.received ?? 0)}</p>}
        {organizer && open && <Receipt member={m} confirm={value => act('confirm', { userId: m.userId, amount: value })} />}
        {organizer && open && m.canOrganize && m.userId !== user && <Button variant="outline" onClick={() => act('offer', { userId: m.userId })}>Предложить роль организатора</Button>}
      </li>)}</ul>
      {g.chatUrl && <a className="block underline" href={g.chatUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Чат участников в Telegram</a>}
      {open && <>
        <div className="space-y-2"><label>Мой обещанный взнос, ₽<Input aria-label="Мой обещанный взнос, ₽" inputMode="decimal" placeholder={String((self?.pledged ?? 0) / 100)} value={amount} onChange={e => setAmount(e.target.value)} /></label><Button disabled={giftAmount(amount) === null} onClick={() => act('pledge', { amount: giftAmount(amount)! })}>Сохранить мой взнос</Button></div>
        {!g.organizer && <><Button onClick={() => act('claim')}>Стать организатором</Button><p>Нужна подтверждённая почта. <Link className="underline" href="/wishlist/settings#security">Настройки почты</Link></p></>}
        {g.offeredTo === user && <Button onClick={() => act('accept')}>Принять роль организатора</Button>}
        {g.offeredTo && organizer && <p>Предложение отправлено: {g.members.find(m => m.userId === g.offeredTo)?.name}. До принятия вы остаётесь организатором.</p>}
        {organizer && <section className="space-y-3 rounded-card border p-4"><h2>Управление сбором</h2>
          <label>Ссылка на чат Telegram (https://t.me/…)<Input aria-label="Ссылка на чат Telegram" value={chat} onChange={e => setChat(e.target.value)} placeholder={g.chatUrl || 'https://t.me/+…'} /></label>
          <Button variant="outline" onClick={() => act('chat', { chatUrl: chat })}>{chat ? 'Сохранить ссылку' : 'Убрать ссылку'}</Button>
          <p>Завершение и отмена окончательны для этого подарка.</p>
          <Button onClick={() => { if (window.confirm('Подарок куплен? Завершить сбор?')) act('complete') }}>Подарок куплен</Button>{' '}
          <Button variant="outline" onClick={() => { if (window.confirm('Отменить сбор? Возвраты нужно согласовать вне сервиса.')) act('cancel') }}>Отменить сбор</Button>
        </section>}
        {!organizer && <><Button variant="outline" disabled={(self?.received ?? 0) > 0} onClick={() => act('leave')}>Выйти из складчины</Button><p className="text-body-sm">При полученном переводе сначала согласуйте возврат: организатор обнулит подтверждённую сумму. Организатор перед выходом передаёт роль.</p></>}
      </>}
    </>}
    </fieldset>
    <Link className="block underline" href="/wishlist/settings#security">Настроить добровольные письма о сборах</Link>
  </div>
}
function Receipt({ member, confirm }: { member: GiftMember; confirm: (value: number) => void }) {
  const [value, setValue] = useState('')
  const parsed = giftAmount(value)
  return <div className="my-2 flex flex-wrap gap-2"><Input className="max-w-48" aria-label={`Получено от ${member.name}, ₽`} inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} placeholder="Всего получено, ₽" /><Button variant="outline" disabled={parsed === null || parsed > (member.pledged ?? 0)} onClick={() => confirm(parsed!)}>Подтвердить итог переводов</Button></div>
}

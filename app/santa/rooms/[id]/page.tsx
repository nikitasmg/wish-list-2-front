'use client'

import {
  useApiDeleteSantaRoom, useApiRemoveSantaParticipant, useApiSantaDraw, useApiSantaRedraw, useApiSantaRemind, useApiSendSantaRecovery, useApiSantaRoom,
} from '@/api/santa'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import {
  MIN_PARTICIPANTS, apiErrorMessage, canRemind, formatDay, formatDrawAt, formatTime, giftsReadyLabel, isValidRoomId, participantsLabel, readyCount, remindAvailableAt,
  remindResultToast,
} from '@/shared/santa'
import { SANTA_ORIGIN, santaHref } from '@/shared/santa-route'
import { BellRing, CircleCheck, CircleDashed, Gift, Settings, Shuffle, Trash2, UserRound } from 'lucide-react'
import { isAxiosError } from 'axios'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ConfirmAction } from '../../components/confirm-action'
import { CopyField } from '../../components/copy-field'
import { RoomChips } from '../../components/room-chips'
import { InviteQr } from './components/invite-qr'

export default function SantaRoomPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data, isError, error, refetch } = useApiSantaRoom(id)
  const draw = useApiSantaDraw(id)
  const redraw = useApiSantaRedraw(id)
  const remove = useApiRemoveSantaParticipant(id)
  const recover = useApiSendSantaRecovery(id)
  const remind = useApiSantaRemind(id)
  const del = useApiDeleteSantaRoom(id)
  // На проде адрес известен из env; в разработке берём origin браузера после монтирования (без рассинхрона SSR).
  const [origin, setOrigin] = useState(SANTA_ORIGIN)
  useEffect(() => {
    if (!SANTA_ORIGIN) setOrigin(window.location.origin)
  }, [])

  const notFound = !isValidRoomId(id) || (isAxiosError(error) && error.response?.status === 404)
  if (isError || notFound) {
    return (
      <div className="space-y-4">
        <p className="text-body text-muted-foreground">{notFound ? 'Комната не найдена.' : 'Не удалось загрузить комнату'}</p>
        <div className="flex flex-wrap items-center gap-4">
          {!notFound && <Button variant="secondary" onClick={() => refetch()}>Повторить</Button>}
          <Link href={santaHref('/rooms')} className="text-body-sm text-muted-foreground hover:text-foreground">← Мои комнаты</Link>
        </div>
      </div>
    )
  }
  const details = data?.data
  if (!details) return null

  const { room, participants, giftsReady } = details
  const open = room.status === 'open'
  const ready = readyCount(participants)
  const enough = ready >= MIN_PARTICIPANTS
  const remindAt = remindAvailableAt(room.lastRemindedAt)
  const remindOpen = canRemind(room.lastRemindedAt)
  const owner = participants.find(p => p.isOwner)
  const ownerJoined = owner !== undefined
  const invitePath = santaHref(`/r/${room.slug}`)
  const inviteLink = `${origin}${invitePath}`
  const onError = (err: unknown) => toast({ variant: 'destructive', title: apiErrorMessage(err) })
  const drawAtLabel = open ? formatDrawAt(room.drawAt) : null

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-4">
          <Link href={santaHref('/rooms')} className="text-body-sm text-muted-foreground hover:text-foreground">← Мои комнаты</Link>
          <h1 className="text-title-lg md:text-display-sm">{room.title}</h1>
          <RoomChips budget={room.budget} exchangeDate={room.exchangeDate} drawAt={open ? room.drawAt : null} />
        </div>
        {open && (
          <Button asChild variant="secondary">
            <Link href={santaHref(`/rooms/${id}/edit`)}><Settings aria-hidden />Настройки</Link>
          </Button>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <section className="overflow-hidden rounded-card border border-border bg-card lg:col-span-2" aria-labelledby="people">
          <div className="flex items-center justify-between border-b border-border px-6 py-5">
            <h2 id="people" className="text-title-sm">Участники · {participants.length}</h2>
          </div>
          {participants.length === 0 && (
            <p className="px-6 py-5 text-body text-muted-foreground">Пока никого. Отправьте ссылку-приглашение.</p>
          )}
          <ul>
            {participants.map(p => (
              <li key={p.id} className="flex items-center gap-3 border-b border-border px-6 py-3.5 last:border-b-0">
                <span className="flex size-control-sm shrink-0 items-center justify-center rounded-full bg-accent text-label font-bold text-accent-foreground">
                  {p.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">
                    {p.name}
                    {p.isOwner && (
                      <>
                        {' · '}
                        <Link href={invitePath} className="font-normal text-primary underline-offset-4 hover:underline">вы, моя карточка</Link>
                      </>
                    )}
                  </span>
                  <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
                    {p.ready
                      ? <CircleCheck className="size-3.5 text-success" aria-hidden />
                      : <CircleDashed className="size-3.5" aria-hidden />}
                    {p.ready ? 'готов к жеребьёвке' : 'почта не подтверждена'}
                    {' · '}
                    {[p.hasWishes && 'пожелания', p.hasWishlist && 'вишлист'].filter(Boolean).join(' + ') || 'пожеланий нет'}
                  </span>
                  {p.canRecover && (
                    <ConfirmAction
                      trigger={
                        <Button
                          variant="link" size="sm" className="px-0"
                          disabled={recover.isPending}
                          loading={recover.isPending && recover.variables === p.id}
                          aria-label={`Восстановить доступ — ${p.name}`}
                        >
                          Восстановить доступ
                        </Button>
                      }
                      title={`Восстановить доступ — ${p.name}?`}
                      description="Отправим новую личную ссылку на подтверждённую почту участника. Старая ссылка перестанет работать. Пожелания, переписка и результаты жеребьёвки сохранятся."
                      confirmLabel="Отправить ссылку"
                      onConfirm={() => recover.mutate(p.id, {
                        onSuccess: () => toast({ title: 'Ссылка отправлена на почту участника' }),
                        onError,
                      })}
                    />
                  )}
                </span>
                {open && (
                  <ConfirmAction
                    trigger={<Button variant="ghost" size="icon-sm" loading={remove.isPending} aria-label={`Убрать ${p.name}`}><Trash2 aria-hidden /></Button>}
                    title={`Убрать ${p.name}?`}
                    description="Его имя и пожелания удалятся. Он сможет вступить снова по ссылке, пока не прошла жеребьёвка."
                    confirmLabel="Убрать"
                    onConfirm={() => remove.mutate(p.id, { onError })}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-4">
          {owner && (
            <section className="space-y-4 rounded-card border border-border bg-card p-6" aria-labelledby="me-title">
              <div className="flex items-center gap-2.5">
                <UserRound className="size-5 text-tone-violet" aria-hidden />
                <h2 id="me-title" className="text-title-xs">Вы участник</h2>
              </div>
              {!owner.ready && (
                <p role="status" className="rounded-control border border-destructive/40 bg-destructive/10 px-4 py-3 text-body-sm">
                  {open
                    ? 'Подключите почту — иначе вы не попадёте в жеребьёвку.'
                    : 'У вас не подтверждена почта, поэтому вы не попали в пары. Подтвердите почту и перезапустите жеребьёвку.'}
                </p>
              )}
              <p className="text-body-sm text-muted-foreground">
                {open
                  ? 'В своей карточке вы подключаете почту и пишете пожелания — как и остальные участники.'
                  : 'В своей карточке вы узнаете своего получателя и напишете ему в анонимный чат.'}
              </p>
              <Button asChild variant={owner.ready ? 'secondary' : 'festive'} className="w-full">
                <Link href={invitePath}>{owner.ready ? 'Моя карточка' : 'Подключить почту'}</Link>
              </Button>
            </section>
          )}

          <section className="space-y-4 rounded-card border border-border bg-card p-6">
            <h2 className="text-title-xs">Позвать людей</h2>
            {origin && <CopyField label="Ссылка-приглашение" value={inviteLink} />}
            {origin && open && <InviteQr link={inviteLink} title={room.title} />}
            {!ownerJoined && open && (
              <p className="text-body-sm text-muted-foreground">
                Вы не участвуете. Чтобы участвовать, откройте{' '}
                <Link href={invitePath} className="text-primary underline-offset-4 hover:underline">приглашение</Link>.
              </p>
            )}
          </section>

          <section className="space-y-4 rounded-card border border-border bg-card p-6">
            <div className="flex items-center gap-2.5">
              <Shuffle className="size-5 text-tone-pink" aria-hidden />
              <h2 className="text-title-xs">Жеребьёвка</h2>
            </div>
            {open ? (
              <>
                {room.drawFailedAt && (
                  <p role="alert" className="rounded-control border border-destructive/40 bg-destructive/10 px-4 py-3 text-body-sm">
                    Жеребьёвка по расписанию не прошла: мало готовых участников. Попросите остальных подключить почту
                    и проведите жеребьёвку вручную — или назначьте новое время в настройках.
                  </p>
                )}
                {drawAtLabel && (
                  <p className="text-body-sm">
                    Пройдёт автоматически {drawAtLabel}.
                    {!enough && ' Если к этому времени готовых будет меньше трёх, она не состоится.'}
                  </p>
                )}
                <p className="text-body-sm text-muted-foreground">
                  {enough
                    ? `Готовы ${ready} из ${participants.length}. Каждый готовый узнает, кому дарит; кто не подтвердил почту — в жеребьёвку не попадёт.`
                    : `Нужно минимум ${participantsLabel(MIN_PARTICIPANTS)} с подтверждённой почтой, сейчас готовы ${ready} из ${participants.length}.`}
                </p>
                <ConfirmAction
                  trigger={<Button variant="festive" size="lg" className="w-full" disabled={!enough} loading={draw.isPending}>Провести жеребьёвку</Button>}
                  title="Провести жеребьёвку?"
                  description="Пары сложатся в один круг. Состав комнаты после этого не меняется."
                  confirmLabel="Тянуть пары"
                  onConfirm={() => draw.mutate(undefined, { onError })}
                />
              </>
            ) : (
              <>
                <p className="text-body-sm text-muted-foreground">
                  Жеребьёвка прошла{room.drawnAt ? ` ${formatDay(room.drawnAt)}` : ''}. Каждый откроет своего
                  получателя по ссылке-приглашению.
                </p>
                <p className="flex items-center gap-2 text-body-sm">
                  <Gift className="size-4 text-success" aria-hidden />
                  {giftsReadyLabel(giftsReady, participants.filter(p => p.ready).length)}
                </p>
                <ConfirmAction
                  trigger={<Button variant="secondary" className="w-full" loading={redraw.isPending}>Перезапустить жеребьёвку</Button>}
                  title="Перезапустить жеребьёвку?"
                  description="У всех сменятся получатели, старые пары пропадут. Кто уже купил подарок — расстроится."
                  confirmLabel="Перезапустить"
                  onConfirm={() => redraw.mutate(undefined, { onError })}
                />
              </>
            )}
          </section>

          <section className="space-y-4 rounded-card border border-border bg-card p-6">
            <div className="flex items-center gap-2.5">
              <BellRing className="size-5 text-tone-gold" aria-hidden />
              <h2 className="text-title-xs">Напомнить</h2>
            </div>
            <p className="text-body-sm text-muted-foreground">
              Пришлём просьбу написать пожелания тем, у кого их нет. Участникам без подтверждённой почты
              напоминание не дойдёт — позовите их сами.
            </p>
            <Button
              variant="secondary" className="w-full" disabled={!remindOpen} loading={remind.isPending}
              onClick={() => remind.mutate(undefined, {
                onSuccess: res => toast(remindResultToast(res.data.sent, res.data.unreachable)),
                onError,
              })}
            >
              Напомнить
            </Button>
            {!remindOpen && remindAt && (
              <p className="text-caption text-muted-foreground">Следующее напоминание — {formatTime(remindAt)}.</p>
            )}
          </section>

          <ConfirmAction
            trigger={<Button variant="ghost" className="w-full text-destructive" loading={del.isPending}>Удалить комнату</Button>}
            title="Удалить комнату?"
            description="Участники, пожелания и пары удалятся навсегда."
            confirmLabel="Удалить"
            onConfirm={() => del.mutate(undefined, { onSuccess: () => router.push(santaHref('/rooms')), onError })}
          />
        </aside>
      </div>
    </div>
  )
}

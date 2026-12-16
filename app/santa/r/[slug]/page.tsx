'use client'

import { useApiSantaInvite, useApiSantaMe, useApiSantaRooms } from '@/api/santa'
import { useApiGetMyProfile } from '@/api/user'
import { Button } from '@/components/ui/button'
import { isValidRoomId, isValidSantaSlug } from '@/shared/santa'
import { santaHref } from '@/shared/santa-route'
import { setSantaToken } from '@/shared/santa-token'
import { useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { ChatCard } from './components/chat-card'
import { Envelope } from './components/envelope'
import { GiftReady } from './components/gift-ready'
import { InviteHeader } from './components/invite-header'
import { JoinForm } from './components/join-form'
import { ProfileAccess } from './components/profile-access'
import { MyCard } from './components/my-card'
import { NotifyCard } from './components/notify-card'

const TOKEN_RE = /^[A-Za-z0-9_-]{20,100}$/

function RoomBackLink({ slug }: { slug: string }) {
  const { data: profile } = useApiGetMyProfile()
  const signedIn = Boolean(profile?.user)
  // В приглашении нет приватного ID. Сверяемся со списком комнат текущего аккаунта.
  const rooms = useApiSantaRooms(signedIn && isValidSantaSlug(slug))
  if (!signedIn) return null
  const owned = rooms.data?.data.find(room => room.slug === slug && room.isOwner && isValidRoomId(room.id))
  return (
    <Link
      href={santaHref(owned ? `/rooms/${owned.id}` : '/rooms')}
      className="mb-4 inline-flex min-h-11 items-center gap-2 text-body-sm font-semibold text-primary hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {owned ? 'Вернуться в комнату' : 'Мои комнаты'}
    </Link>
  )
}

function InvitePage({ slug }: { slug: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const rawToken = useSearchParams().get('t')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Личная ссылка ?t=… — токен в хранилище, из адресной строки прочь:
    // иначе он уедет в историю браузера и в скриншоты.
    // В письмах секрет идёт после #, чтобы не попадать в журналы сервера.
    const fragment = new URLSearchParams(window.location.hash.slice(1)).get('t')
    const urlToken = (fragment ?? rawToken)?.trim()
    if (fragment !== null || rawToken !== null) {
      // Токен бэкенда — 32 случайных байта в base64url; остальное игнорируем.
      if (urlToken && TOKEN_RE.test(urlToken) && isValidSantaSlug(slug)) {
        setSantaToken(slug, urlToken)
        // Токен не входит в ключ запроса: закешированное «не участник» (null)
        // от прошлого визита иначе показало бы форму вступления настоящему участнику.
        // reset — сброс кеша и перезапрос, без мелькания старого значения.
        void queryClient.resetQueries({ queryKey: ['santa-me', slug] })
      }
      // Из адресной строки прочь: иначе токен уедет в историю браузера и в скриншоты.
      const params = new URLSearchParams(window.location.search)
      params.delete('t')
      const qs = params.toString()
      router.replace(pathname + (qs ? `?${qs}` : '') + (fragment === null ? window.location.hash : ''))
    }
    setReady(true)
  }, [rawToken, slug, pathname, router, queryClient])

  const invite = useApiSantaInvite(slug)
  const me = useApiSantaMe(slug, ready)

  const notFound = !isValidSantaSlug(slug) || (isAxiosError(invite.error) && invite.error.response?.status === 404)
  if (notFound) {
    return <p className="text-body text-muted-foreground">Комната не найдена. Проверьте ссылку у организатора.</p>
  }
  if (invite.isError) {
    return (
      <div className="space-y-4">
        <p className="text-body text-muted-foreground">Не удалось загрузить приглашение. Проверьте соединение и попробуйте ещё раз.</p>
        <Button variant="secondary" onClick={() => invite.refetch()}>Повторить</Button>
      </div>
    )
  }
  if (!invite.data || !ready || me.isPending) {
    return <p className="text-body text-muted-foreground">Загружаем приглашение…</p>
  }

  if (me.isError) {
    // Не 404 (404 — это null): участие неизвестно, вступление не показываем,
    // иначе участник по токену создал бы себе двойника.
    return (
      <div className="space-y-4">
        <p className="text-body text-muted-foreground">Не удалось загрузить ваше участие. Проверьте соединение и попробуйте ещё раз.</p>
        <Button variant="secondary" onClick={() => me.refetch()}>Повторить</Button>
      </div>
    )
  }

  const room = invite.data.data
  // null (404 по токену/аккаунту, в том числе устаревший токен) — «не участник».
  const mine = me.data?.data ?? null

  if (mine && mine.room.status === 'drawn') {
    return (
      <div className="space-y-8">
        <InviteHeader invite={mine.room} joined />
        <Envelope slug={slug} room={mine.room} receiver={mine.receiver} ready={mine.notify.ready}>
          {mine.receiver && <ChatCard slug={slug} receiverName={mine.receiver.name} unread={mine.chat} />}
          {mine.receiver && <GiftReady slug={slug} ready={mine.giftReady} />}
        </Envelope>
        <NotifyCard slug={slug} notify={mine.notify} drawn inDraw={mine.receiver !== null} />
        <MyCard slug={slug} me={mine} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <InviteHeader invite={room} joined={Boolean(mine)} />
      {mine && <NotifyCard slug={slug} notify={mine.notify} drawn={false} />}
      {mine && <MyCard slug={slug} me={mine} />}
      {!mine && <ProfileAccess slug={slug} />}
      {!mine && room.status === 'open' && <JoinForm slug={slug} />}
      {!mine && room.status === 'drawn' && (
        <p className="text-body text-muted-foreground">
          Жеребьёвка уже прошла — вступить нельзя. Если вы участник, откройте свою личную ссылку
          или войдите в аккаунт, с которым вступали.
        </p>
      )}
    </div>
  )
}

export default function SantaInvitePage() {
  const { slug } = useParams<{ slug: string }>()
  // useSearchParams требует границу Suspense.
  return (
    <div className="mx-auto max-w-xl">
      <RoomBackLink slug={slug} />
      <Suspense fallback={<p className="text-body text-muted-foreground">Загружаем приглашение…</p>}>
        <InvitePage slug={slug} />
      </Suspense>
    </div>
  )
}

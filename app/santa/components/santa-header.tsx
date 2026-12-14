'use client'

import { useApiGetMyProfile } from '@/api/user'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { UserAvatar } from '@/components/user-avatar'
import { MAIN_ORIGIN, loginUrl, santaHref } from '@/shared/santa-route'
import { ArrowLeft, Plus, Star } from 'lucide-react'
import Link from 'next/link'

export function SantaHeader() {
  const { data, isPending } = useApiGetMyProfile()
  const signedIn = Boolean(data?.user)

  const create = (
    <Button asChild variant="festive" className="max-sm:size-10 max-sm:p-0">
      <Link href={santaHref('/rooms/new')} aria-label="Создать комнату" prefetch={false}>
        <Plus className="sm:hidden" aria-hidden />
        <span className="hidden sm:inline">Создать комнату</span>
      </Link>
    </Button>
  )

  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-4 sm:gap-4 sm:px-4 md:px-16">
        <Link href={santaHref('/')} className="flex items-center gap-2 whitespace-nowrap text-foreground">
          <Star className="hidden size-6 text-tone-gold min-[390px]:block" fill="currentColor" aria-hidden />
          <span className="flex flex-col">
            <span className="text-micro text-muted-foreground">просто намекни</span>
            <span className="text-label sm:text-title-xs">тайный санта</span>
          </span>
        </Link>
        <a
          href={signedIn ? `${MAIN_ORIGIN}/wishlist` : `${MAIN_ORIGIN}/`}
          className="ml-auto inline-flex min-h-11 items-center gap-1 text-body-sm font-semibold text-primary hover:underline sm:mr-3"
        >
          <ArrowLeft className="size-4" aria-hidden /> Вишлисты
        </a>
        <div className="flex items-center gap-2 sm:gap-3">
          {isPending ? (
            // Пока неизвестно, вошёл ли человек, место занимают те же кнопка и
            // аватарка, только невидимые: шапка не прыгает, «Войти» не мигает.
            <div className="invisible flex items-center gap-2 sm:gap-3" aria-hidden>
              {create}
              <div className="size-10" />
            </div>
          ) : signedIn && data ? (
            <>
              {create}
              {/* Меню аккаунта то же, что на основном сайте; ссылки ведут туда. */}
              <UserAvatar
                user={data.user}
                origin={MAIN_ORIGIN}
                contentClassName="dark santa"
                menuStart={
                  <DropdownMenuItem asChild>
                    <Link href={santaHref('/rooms')}>Мои комнаты</Link>
                  </DropdownMenuItem>
                }
              />
            </>
          ) : (
            // Дойти сюда можно только на клиенте: на сервере запрос всегда в ожидании.
            <Button asChild variant="secondary">
              <a href={loginUrl(window.location.href)}>Войти</a>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}

'use client'

import { useApiSantaRooms } from '@/api/santa'
import { Button } from '@/components/ui/button'
import { formatBudget, formatDay, participantsLabel } from '@/shared/santa'
import { santaHref } from '@/shared/santa-route'
import { Plus } from 'lucide-react'
import Link from 'next/link'

export default function SantaRoomsPage() {
  const { data, isLoading, isError } = useApiSantaRooms()
  const rooms = data?.data ?? []

  const groups = [
    { title: 'Я организатор', owner: true, items: rooms.filter(room => room.isOwner) },
    { title: 'Я участвую', owner: false, items: rooms.filter(room => room.isParticipant ?? !room.isOwner) },
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-title-lg">Мои комнаты</h1>
        <Button asChild variant="festive" size="lg">
          <Link href={santaHref('/rooms/new')}><Plus aria-hidden />Новая комната</Link>
        </Button>
      </div>

      {isLoading && <p className="text-body text-muted-foreground">Загружаем комнаты…</p>}

      {isError && (
        <p className="text-body text-muted-foreground">
          Не удалось загрузить комнаты. Обновите страницу и попробуйте ещё раз.
        </p>
      )}

      {!isLoading && !isError && rooms.length === 0 && (
        <p className="text-body text-muted-foreground">
          Комнат пока нет. Создайте первую и отправьте ссылку друзьям.
        </p>
      )}

      {groups.map(({ title, owner, items }) => items.length > 0 && (
        <section key={title} className="space-y-4">
          <h2 className="text-title-sm">{title}</h2>
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {items.map(room => {
              const day = formatDay(room.exchangeDate)
              // Участнику — его карточка с конвертом, организатору — управление.
              const href = owner ? `/rooms/${room.id}` : `/r/${room.slug}`
              return (
                <li key={room.id}>
                  <Link
                    href={santaHref(href)}
                    className="flex h-full flex-col gap-3 rounded-card border border-border bg-card p-6 transition-colors duration-fast hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="text-label text-muted-foreground">
                      {owner ? 'Вы организатор' : 'Вы участник'} · {room.status === 'drawn' ? 'жеребьёвка прошла' : 'идёт сбор'}
                    </span>
                    <span className="text-title">{room.title}</span>
                    <span className="text-body-sm text-muted-foreground">
                      {participantsLabel(room.participantsCount)} · {formatBudget(room.budget)}{day ? ` · обмен ${day}` : ''}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

    </div>
  )
}

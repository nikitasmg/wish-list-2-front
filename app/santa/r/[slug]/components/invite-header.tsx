import type { SantaInvite } from '@/shared/types'
import { ChevronDown, Star } from 'lucide-react'
import { RoomChips } from '../../../components/room-chips'

export function InviteHeader({ invite, joined }: { invite: SantaInvite; joined: boolean }) {
  const details = (
    <>
      {invite.organizerName && (
        <p className="break-words text-body-sm text-muted-foreground">
          {joined ? `Организатор — ${invite.organizerName}` : `${invite.organizerName} зовёт вас в Тайного Санту`}
        </p>
      )}
      <RoomChips
        budget={invite.budget}
        exchangeDate={invite.exchangeDate}
        drawAt={invite.status === 'open' ? invite.drawAt : null}
        participantsCount={invite.participantsCount}
      />
      {invite.message && <p className="whitespace-pre-line break-words text-body text-muted-foreground">{invite.message}</p>}
    </>
  )

  if (joined && invite.status === 'drawn') {
    return (
      <details className="group rounded-card border border-border bg-card px-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-4 font-bold [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 break-words">Комната «{invite.title}»</span>
          <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-4 pb-5">{details}</div>
      </details>
    )
  }

  return (
    <header className="santa-snow space-y-4 rounded-sheet border border-border px-6 py-8">
      <Star className="size-8 text-tone-gold" fill="currentColor" aria-hidden />
      <h1 className="break-words text-title md:text-title-lg">{invite.title}</h1>
      {details}
    </header>
  )
}

'use client'

import { useState } from 'react'
import { useLinkSantaProfile, useSantaProfileCode } from '@/api/santa'
import { useApiGetMyProfile } from '@/api/user'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { apiErrorMessage } from '@/shared/santa'
import { loginUrl, santaHref, SANTA_ORIGIN } from '@/shared/santa-route'
import type { SantaMe } from '@/shared/types'
import { ConfirmAction } from '../../../components/confirm-action'

export function ProfileAccess({ slug, me }: { slug: string; me?: SantaMe }) {
  const profile = useApiGetMyProfile()
  const user = profile.data?.user
  const request = useSantaProfileCode(slug, user?.id ?? '')
  const link = useLinkSantaProfile(slug, user?.id ?? '')
  const [code, setCode] = useState('')
  const login = loginUrl(SANTA_ORIGIN + santaHref(`/r/${slug}`))

  if (profile.isPending) return null
  return (
    <aside className="space-y-3 rounded-control border border-border bg-muted/40 p-4 text-body-sm">
      <h3 className="font-semibold">{me ? 'Сохраните игру в профиле' : 'Уже участвуете?'}</h3>
      {!user ? (
        <>
          <p>{me ? 'Войдите или зарегистрируйтесь, затем привяжите карточку. Игра будет доступна на любом устройстве.'
            : 'Войдите в профиль или откройте личную ссылку участника.'}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary"><a href={login}>Войти</a></Button>
            {me && <Button asChild variant="outline"><a href={login.replace('/login?', '/registration?')}>Регистрация</a></Button>}
          </div>
        </>
      ) : me ? (
        <ConfirmAction
          trigger={<Button variant="secondary" loading={link.isPending}>Привязать к профилю</Button>}
          title="Сохранить игру в профиле?"
          description={`Карточка «${me.name}» будет доступна в профиле «${user.displayName || user.username}» на всех устройствах. Старая личная ссылка перестанет работать.`}
          confirmLabel="Привязать"
          onConfirm={() => link.mutate({ participantId: me.participantId })}
        />
      ) : (
        <>
          <p>Если в игре и профиле подтверждена одна и та же почта, на неё придёт код привязки.</p>
          <Button variant="secondary" loading={request.isPending} onClick={() => request.mutate()}>
            {request.isSuccess ? 'Запросить ещё раз' : 'Получить код на почту'}
          </Button>
          {request.isSuccess && (
            <form className="space-y-3" onSubmit={event => {
              event.preventDefault()
              link.mutate({ code: code.trim() })
            }}>
              <p>Код действует 15 минут. После привязки старая личная ссылка перестанет работать.</p>
              <Input aria-label="Код привязки" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
                placeholder="Код из письма" required value={code} onChange={event => setCode(event.target.value)} />
              <Button loading={link.isPending} disabled={code.trim().length !== 12} type="submit">Привязать к профилю</Button>
            </form>
          )}
        </>
      )}
      {request.error && <p role="alert">{apiErrorMessage(request.error)}</p>}
      {link.error && <p role="alert">{link.error.response?.status === 404
        ? 'Проверьте код или откройте актуальную личную ссылку.' : apiErrorMessage(link.error)}</p>}
    </aside>
  )
}

'use client'

import { useApiSantaRequestEmailCode, useApiSantaVerifyEmail } from '@/api/santa'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { toast } from '@/hooks/use-toast'
import { type CodeValues, type EmailValues, apiErrorMessage, channelLabel, codeSchema, emailSchema, emailActive } from '@/shared/santa'
import type { SantaNotifyView } from '@/shared/types'
import { zodResolver } from '@hookform/resolvers/zod'
import { BellRing, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

const RESEND_SECONDS = 60

export function NotifyCard({ slug, notify, drawn, inDraw = true }: { slug: string; notify: SantaNotifyView; drawn: boolean; inDraw?: boolean }) {
  const [editing, setEditing] = useState(false)
  const emailConnected = emailActive(notify)
  const showChooser = !emailConnected || editing

  return (
    <section className="space-y-5 rounded-card border border-border bg-card p-6" aria-labelledby="notify-title">
      <div className="flex items-center gap-2.5">
        <BellRing className="size-5 text-tone-gold" aria-hidden />
        <h2 id="notify-title" className="text-title-sm">Куда прислать результат</h2>
      </div>

      {emailConnected && !editing && (
        <div className="space-y-3">
          <p className="text-body">
            {drawn && !inDraw
              ? 'Почта подключена: '
              : drawn ? 'Новости о получателе придут ' : 'Имя получателя придёт '}
            <span className="font-semibold">{channelLabel(notify)}</span>.
            {drawn && !inDraw && ' Чтобы попасть в пары, попросите организатора перезапустить жеребьёвку.'}
          </p>
          {notify.emailPending && (
            <p className="text-body-sm text-muted-foreground">
              Новый адрес {notify.pendingEmail} ждёт кода из письма — до подтверждения пишем по-старому.
            </p>
          )}
          <Button variant="ghost" onClick={() => setEditing(true)}>{notify.emailPending ? 'Ввести код' : 'Сменить'}</Button>
        </div>
      )}

      {showChooser && (
        <>
          {emailConnected && (
            <p className="text-body-sm text-muted-foreground">
              Пока новый адрес не подтверждён, сообщения приходят {channelLabel(notify)}.
            </p>
          )}
          {!emailConnected && (
            <p className="text-body-sm text-muted-foreground">
              {drawn && !inDraw
                ? 'Подключите почту и попросите организатора перезапустить жеребьёвку — иначе вы не попадёте в пары.'
                : drawn
                ? 'Подключите почту — пришлём, если получатель поменяет пожелания.'
                : 'Без подтверждённой почты вы не попадёте в жеребьёвку: так мы точно сообщим вам имя получателя.'}
            </p>
          )}
          <EmailConnect slug={slug} notify={notify} onDone={() => setEditing(false)} />
          {editing && <Button variant="ghost" onClick={() => setEditing(false)}>Отмена</Button>}
        </>
      )}
    </section>
  )
}

function EmailConnect({ slug, notify, onDone }: { slug: string; notify: SantaNotifyView; onDone: () => void }) {
  const request = useApiSantaRequestEmailCode(slug)
  const verify = useApiSantaVerifyEmail(slug)
  const [sentTo, setSentTo] = useState<string | null>(notify.emailPending ? notify.pendingEmail : null)
  const [cooldown, setCooldown] = useState(0)
  // Ошибка отправки остаётся под полем: тост исчезает раньше, чем человек решит, что делать дальше.
  const [sendError, setSendError] = useState<string | null>(null)

  const emailForm = useForm<EmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: notify.pendingEmail || notify.email },
  })
  const codeForm = useForm<CodeValues>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })

  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setTimeout(() => setCooldown(s => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [cooldown])

  const onError = (err: unknown) => toast({ variant: 'destructive', title: apiErrorMessage(err) })

  const send = (email: string) => {
    setSendError(null)
    request.mutate(email, {
      onSuccess: () => {
        setSentTo(email)
        setCooldown(RESEND_SECONDS)
        codeForm.reset({ code: '' })
      },
      onError: err => setSendError(apiErrorMessage(err)),
    })
  }

  if (sentTo) {
    return (
      <Form {...codeForm}>
        {/* Разные key у форм почты и кода: иначе React переиспользует поле, а useController
            оставит обработчики прежней формы — ввод уйдёт в форму почты, а инпут кода замрёт. */}
        <form
          key="code"
          className="space-y-4"
          onSubmit={codeForm.handleSubmit(v => verify.mutate(v.code, {
            onSuccess: () => {
              toast({ title: 'Почта подтверждена' })
              setSentTo(null)
              onDone()
            },
            onError,
          }))}
        >
          <FormField control={codeForm.control} name="code" render={({ field }) => (
            <FormItem>
              <FormLabel>Код из письма на {sentTo}</FormLabel>
              <FormControl>
                <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" disabled={verify.isPending} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="festive" loading={verify.isPending}>Подтвердить</Button>
            <Button type="button" variant="ghost" disabled={cooldown > 0} loading={request.isPending} onClick={() => send(sentTo)}>
              {cooldown > 0 ? `Ещё раз через ${cooldown} с` : 'Прислать код ещё раз'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => { codeForm.reset({ code: '' }); setSentTo(null) }}>Другой адрес</Button>
          </div>
          {sendError && <p role="alert" className="text-body-sm text-destructive">{sendError}</p>}
          <p className="text-caption text-muted-foreground">Код действует 15 минут. Не пришло — проверьте «Спам».</p>
        </form>
      </Form>
    )
  }

  return (
    <Form {...emailForm}>
      <form key="email" className="space-y-4" onSubmit={emailForm.handleSubmit(v => send(v.email.trim().toLowerCase()))}>
        <FormField control={emailForm.control} name="email" render={({ field }) => (
          <FormItem>
            <FormLabel>Почта</FormLabel>
            <FormControl><Input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        {sendError && <p role="alert" className="text-body-sm text-destructive">{sendError}</p>}
        <Button type="submit" variant="secondary" size="lg" className="w-full" loading={request.isPending}>
          <Mail aria-hidden />Прислать код
        </Button>
      </form>
    </Form>
  )
}

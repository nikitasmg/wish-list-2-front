'use client'

import * as Select from '@radix-ui/react-select'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useApiLogin, useApiRegister } from '@/api/auth'
import { peekNext, takeNext } from '@/shared/auth-next'
import { giftReturnPath } from '@/shared/gift-navigation'
import { authError, NEW_PASSWORD_HINT, newPasswordError, normalizeEmail } from '@/shared/auth-validation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Check, ChevronDown, Eye, EyeOff } from 'lucide-react'
import Link from 'next/link'

type Fields = { displayName: string; identifier: string; password: string }
const LOGIN_METHODS = [
  ['email', 'По почте'],
  ['legacy', 'По старому логину', 'Для аккаунтов, созданных до появления входа по почте.'],
] as const
export type RegistrationConfirmation = { email: string; next: string | null }
type Props = { isLogin: true } | {
  isLogin?: false;
  canSubmit: () => boolean;
  beforeSubmit: React.ReactNode;
  onRegistered: (confirmation: RegistrationConfirmation) => void;
}
export function AuthForm(props: Props) {
  const { isLogin } = props
  const [method, setMethod] = useState<'email' | 'legacy'>('email')
  const [showPassword, setShowPassword] = useState(false)
  const [sessionEnded, setSessionEnded] = useState(false)
  useEffect(() => { setSessionEnded(new URLSearchParams(window.location.search).get('reason') === 'session') }, [])
  const login = useApiLogin()
  const registration = useApiRegister()
  const { register, handleSubmit, formState: { errors } } = useForm<Fields>({ defaultValues: { displayName: '', identifier: '', password: '' } })
  const pending = login.isPending || registration.isPending
  const error = login.error || registration.error
  const submit = (data: Fields) => {
    if (props.isLogin) {
      login.mutate({ method, identifier: method === 'email' ? normalizeEmail(data.identifier) : data.identifier, password: data.password }, {
        onSuccess: () => window.location.replace(takeNext()),
      })
    } else {
      if (!props.canSubmit()) return
      const email = normalizeEmail(data.identifier)
      const next = peekNext()
      registration.mutate({ displayName: data.displayName.trim(), email, password: data.password, next: next ?? undefined }, {
        onSuccess: () => {
          const gift = giftReturnPath(next)
          if (gift) window.location.replace(gift)
          else props.onRegistered({ email, next })
        },
      })
    }
  }
  return (
    <form onSubmit={handleSubmit(submit)} className="w-full space-y-4" aria-busy={pending}>
      {isLogin && sessionEnded && <p role="status" className="text-body-sm text-muted-foreground">Сессия завершилась или вход был обновлён. Войдите заново — ваши вишлисты сохранены.</p>}
      {isLogin && <div className="space-y-2">
        <label htmlFor="login-method" className="text-body-sm font-medium">Способ входа</label>
        <Select.Root value={method} onValueChange={value => setMethod(value as typeof method)}>
          <Select.Trigger
            id="login-method"
            className="group flex h-control-lg w-full items-center justify-between gap-2 rounded-control-lg border border-input bg-background px-3.5 text-lead text-foreground transition-colors duration-fast focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 md:text-body"
          >
            <Select.Value />
            <Select.Icon asChild>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground group-data-[state=open]:rotate-180" />
            </Select.Icon>
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              position="popper"
              align="start"
              sideOffset={4}
              collisionPadding={12}
              className="z-50 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-control-lg border border-border bg-popover text-popover-foreground shadow-float"
            >
              <Select.Viewport className="max-h-[var(--radix-select-content-available-height)] p-1">
                {LOGIN_METHODS.map(([value, label, description]) => (
                  <Select.Item
                    key={value}
                    value={value}
                    aria-describedby={description ? `login-method-${value}-description` : undefined}
                    className="flex min-h-control cursor-pointer select-none items-center justify-between gap-2 rounded-tag px-3 py-2 text-body-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground forced-colors:data-[highlighted]:outline forced-colors:data-[highlighted]:-outline-offset-2"
                  >
                    <div className="min-w-0">
                      <Select.ItemText>{label}</Select.ItemText>
                      {description && <p id={`login-method-${value}-description`} className="mt-0.5 text-caption opacity-80">{description}</p>}
                    </div>
                    <Select.ItemIndicator><Check className="size-4 shrink-0" /></Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>}
      {!isLogin && <div className="space-y-2">
        <label htmlFor="auth-name" className="text-body-sm font-medium">Как вас зовут</label>
        <Input id="auth-name" autoComplete="name" aria-invalid={!!errors.displayName} aria-describedby={errors.displayName ? 'auth-name-error' : undefined} {...register('displayName', { required: 'Укажите имя', maxLength: { value: 100, message: 'Не более 100 символов' }, validate: value => !!value.trim() || 'Укажите имя' })} />
        {errors.displayName && <p id="auth-name-error" role="alert" className="text-caption text-destructive">{errors.displayName.message}</p>}
      </div>}
      <div className="space-y-2">
        <label htmlFor="auth-identifier" className="text-body-sm font-medium">{isLogin && method === 'legacy' ? 'Старый логин' : 'Почта'}</label>
        <Input id="auth-identifier" type={isLogin && method === 'legacy' ? 'text' : 'email'} autoComplete={isLogin ? 'username' : 'email'} autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.identifier} aria-describedby={errors.identifier ? 'auth-identifier-error' : undefined} {...register('identifier', { required: 'Заполните это поле', validate: value => isLogin || !!value.trim() || 'Заполните это поле' })} />
        {errors.identifier && <p id="auth-identifier-error" role="alert" className="text-caption text-destructive">{errors.identifier.message}</p>}
      </div>
      <div className="space-y-2">
        <label htmlFor="auth-password" className="text-body-sm font-medium">Пароль</label>
        <div className="relative">
          <Input id="auth-password" type={showPassword ? 'text' : 'password'} autoComplete={isLogin ? 'current-password' : 'new-password'} className="pr-12 [&::-ms-reveal]:hidden" aria-invalid={!!errors.password} aria-describedby={errors.password ? 'auth-password-error' : !isLogin ? 'auth-password-hint' : undefined} {...register('password', { required: 'Укажите пароль', validate: value => isLogin || newPasswordError(value) || true })} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground focus-visible:ring-offset-0 [&_svg]:size-5"
            onClick={() => setShowPassword(value => !value)}
            aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            aria-controls="auth-password"
          >
            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
        {!isLogin && <p id="auth-password-hint" className="text-caption text-muted-foreground">{NEW_PASSWORD_HINT}</p>}
        {errors.password && <p id="auth-password-error" role="alert" className="text-caption text-destructive">{errors.password.message}</p>}
      </div>
      {error && <p role="alert" className="text-body-sm text-destructive">{authError(error)}</p>}
      {!props.isLogin && props.beforeSubmit}
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Подождите…' : isLogin ? 'Войти' : 'Создать аккаунт'}</Button>
      {isLogin && <Link href="/forgot-password" className="block text-center text-body-sm underline underline-offset-4">Не помню пароль</Link>}
    </form>
  )
}

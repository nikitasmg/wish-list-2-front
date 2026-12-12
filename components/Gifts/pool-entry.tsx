'use client'

import Link from 'next/link'
import { isAxiosError } from 'axios'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { rememberNext } from '@/shared/auth-next'
import type { User } from '@/shared/types'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export function PoolEntry({ id }: { id: string }) {
  const next = `/gifts/${id}`
  // The public page also observes this query. Retrying a guest's cached 401 on
  // mount would make its loading gate repeatedly unmount/remount every entry.
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.get<{ user: User }>('auth/me'), retry: false, retryOnMount: false, staleTime: 30000 })
  const guest = isAxiosError(me.error) && me.error.response?.status === 401
  if (me.data) return <Link className="block text-center text-body-sm underline" href={next}>Подарить в складчину</Link>
  return <Popover>
    <PopoverTrigger asChild><Button type="button" variant="link" className="h-auto w-full whitespace-normal p-0 text-body-sm underline">Подарить в складчину</Button></PopoverTrigger>
    <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] space-y-3" aria-label="Участие в складчине" collisionPadding={16}>
      {me.isPending ? <p role="status">Проверяем вход…</p> : guest ? <>
        <p className="font-semibold">Объединитесь ради подарка</p>
        <p className="text-body-sm text-muted-foreground">Для участия в складчине нужен аккаунт. После регистрации вы вернётесь к этому подарку. Подготовка останется сюрпризом для получателя.</p>
        <Button asChild className="w-full"><Link href={`/registration?next=${encodeURIComponent(next)}`} onClick={() => rememberNext(next)}>Зарегистрироваться</Link></Button>
        <Link className="block text-center text-body-sm underline" href={`/login?next=${encodeURIComponent(next)}`} onClick={() => rememberNext(next)}>Уже есть аккаунт? Войти</Link>
      </> : <>
        <p role="alert" className="text-body-sm">Не удалось проверить вход. Попробуйте ещё раз.</p>
        <Button variant="outline" disabled={me.isFetching} onClick={() => void me.refetch()}>Повторить</Button>
      </>}
    </PopoverContent>
  </Popover>
}

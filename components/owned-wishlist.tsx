'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { isAxiosError } from 'axios'
import { useApiGetMe } from '@/api/user'
import { useApiGetWishlistById } from '@/api/wishlist'
import { Button } from '@/components/ui/button'
import type { Wishlist } from '@/shared/types'

/** Do not mount editors or autosave hooks until a fresh owner request succeeds. */
export function OwnedWishlist({ id, children }: { id: string; children: (wishlist: Wishlist) => ReactNode }) {
  const me = useApiGetMe()
  const query = useApiGetWishlistById(id)
  const status = isAxiosError(query.error) ? query.error.response?.status : undefined
  let message: string | null = null
  if (me.isError) message = 'Не удалось проверить вход. Войдите в аккаунт или повторите попытку.'
  else if (query.isError) message = status === 403 || status === 404
    ? 'Вишлист недоступен для редактирования. Управлять им может только владелец.'
    : 'Не удалось проверить доступ к вишлисту. Повторите попытку.'
  else if (me.isPending || query.isPending || !query.isFetchedAfterMount) return <p role="status" className="p-6 text-muted-foreground">Проверяем доступ к вишлисту…</p>
  else if (query.data.data.userId !== me.data?.user.id) message = 'Вишлист недоступен для редактирования. Управлять им может только владелец.'
  if (message) return <section className="mx-auto max-w-lg space-y-4 p-6">
    <h1 className="text-title-sm">Нет доступа к редактору</h1>
    <p role="alert">{message}</p>
    <Link href="/wishlist" className="block underline">К моим вишлистам</Link>
    <Button variant="outline" onClick={() => { void me.refetch(); void query.refetch() }}>Проверить ещё раз</Button>
  </section>
  return children(query.data!.data)
}

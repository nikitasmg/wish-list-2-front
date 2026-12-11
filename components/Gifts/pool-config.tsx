'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { giftRequests } from '@/api/gifts'
import { giftAmount } from '@/shared/gift-pool'
import { authError } from '@/shared/auth-validation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function PoolConfig({ presentId }: { presentId: string }) {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['gift-config', presentId], queryFn: () => giftRequests.config(presentId), retry: false, gcTime: 0 })
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const save = useMutation({ mutationFn: async () => {
    const amount = giftAmount(target ?? String((query.data?.target ?? 0) / 100))
    if (!amount) throw new Error('Укажите цель от 0,01 до 100 000 000 ₽')
    return giftRequests.configure(presentId, enabled ?? query.data?.enabled ?? false, amount)
  }, onSuccess: () => { setMessage('Настройка сохранена'); void query.refetch(); void queryClient.invalidateQueries({ queryKey: ['presents'] }) } })
  return <section className="space-y-3 rounded-card border p-4" aria-label="Доступность складчины">
    <h2 className="font-semibold">Можно подарить в складчину</h2>
    <p className="text-body-sm text-muted-foreground">Вы выбираете доступность и цель. Участники, их взносы и подготовка подарка останутся для вас сюрпризом. Отключение остановит новые вступления, сохранив доступ уже вступившим. Этот подарок будет использовать комнату складчины вместо обычного бронирования.</p>
    {query.isPending ? <p role="status">Загрузка…</p> : query.error ? <p role="alert">{authError(query.error)}</p> : <>
      <label className="flex items-center gap-2"><input type="checkbox" checked={enabled ?? query.data.enabled} onChange={e => setEnabled(e.target.checked)} />Разрешить складчину</label>
      <label className="block">Цель, ₽<Input aria-label="Цель складчины, ₽" inputMode="decimal" value={target ?? String(query.data.target / 100)} onChange={e => setTarget(e.target.value)} /></label>
      <Button type="button" disabled={save.isPending} onClick={() => { setMessage(''); save.mutate() }}>Сохранить доступность и цель</Button>
      {save.error && <p role="alert">{save.error instanceof Error && !('response' in save.error) ? save.error.message : authError(save.error)}</p>}
      {message && <p role="status">{message}</p>}
    </>}
  </section>
}

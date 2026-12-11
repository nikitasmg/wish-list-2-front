'use client'
import { useEffect, useRef, useState } from 'react'
import { takeAuthLink } from '@/shared/auth-link'
import { giftRequests } from '@/api/gifts'
import { authError } from '@/shared/auth-validation'
import { Button } from '@/components/ui/button'
export function GiftUnsubscribe() {
  const [token, setToken] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const initialized = useRef(false)
  useEffect(() => { if (initialized.current) return; initialized.current = true; setToken(takeAuthLink().get('token') || '') }, [])
  return <main className="mx-auto max-w-md space-y-5 px-5 py-12"><h1 className="text-title">Отключить письма о складчинах</h1><p>Это отключит только добровольные письма о сборах во всём аккаунте.</p>{message ? <p role="status">{message}</p> : <Button disabled={!token || busy} onClick={async () => { setBusy(true); setError(''); try { await giftRequests.unsubscribe(token); setMessage('Письма о складчинах отключены') } catch (e) { setError(authError(e)) } finally { setBusy(false) } }}>Подтвердить отписку</Button>}{error && <p role="alert">{error}</p>}</main>
}

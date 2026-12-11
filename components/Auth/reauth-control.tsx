'use client'

import { useState } from 'react'
import { authRequests } from '@/api/auth'
import { authError } from '@/shared/auth-validation'
import type { ReauthPurpose, SecuritySettings } from '@/shared/auth-types'
import { TgAuthButton } from './components/tg-auth-button'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export function ReauthControl({ purpose, settings, onGrant }: { purpose: ReauthPurpose; settings: SecuritySettings; onGrant: (grant: string) => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <div className="space-y-3 rounded-control border p-4">
    <p className="text-body-sm">Подтвердите личность для этого изменения.</p>
    {settings.hasPassword && <form className="space-y-2" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError('')
      try { const result = await authRequests.reauth(password, purpose); setPassword(''); onGrant(result.reauthToken) }
      catch (reason) { setError(authError(reason)) } finally { setBusy(false) }
    }}>
      <label htmlFor={`reauth-${purpose}`} className="text-body-sm font-medium">Текущий пароль</label>
      <Input id={`reauth-${purpose}`} type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
      <Button type="submit" variant="outline" disabled={busy}>Подтвердить паролем</Button>
    </form>}
    {settings.telegramLinked && <TgAuthButton purpose="reauth" operation={purpose} onComplete={result => { if ('reauthToken' in result) onGrant(result.reauthToken) }} />}
    {error && <p role="alert" className="text-caption text-destructive">{error}</p>}
  </div>
}

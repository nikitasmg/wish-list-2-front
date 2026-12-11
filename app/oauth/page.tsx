import Link from 'next/link'
export default function OAuthPage() {
  return <main className="mx-auto max-w-md space-y-4 p-6"><h1 className="text-title">Войдите заново</h1><p>Способ входа обновился. Начните вход с новой страницы, чтобы безопасно подтвердить аккаунт.</p><Link href="/login" className="underline">Перейти ко входу</Link></main>
}

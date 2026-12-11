import { Logo } from '@/components/logo'
import { RememberNext } from '@/components/Auth/remember-next'

import { RegistrationForm } from '@/components/registration-form'

export default function LoginPage() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <RememberNext />
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Logo />
        <RegistrationForm />
      </div>
    </div>
  )
}

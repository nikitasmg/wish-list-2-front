import type { Metadata } from 'next'
import { EmailActionForm } from '@/components/Auth/email-action-form'
export const metadata: Metadata = { title: 'Подтверждение почты', robots: { index: false, follow: false }, referrer: 'no-referrer' }
export default function Page() { return <EmailActionForm mode="confirm" /> }

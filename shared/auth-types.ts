import type { User, AuthProps } from './types'

export type AuthResponse = { user: User; csrfToken: string; purpose?: 'login' | 'link' }
export type ReauthPurpose = 'email' | 'password' | 'telegram_link' | 'telegram_unlink'
export type SecuritySettings = {
  userId: string; legacyLogin?: string;
  email: string | null; pendingEmail: string | null; emailVerified: boolean;
  hasPassword: boolean; telegramLinked: boolean;
  giftEmailNotifications: boolean; securityNoticeVersion: number;
  registrationPending: boolean;
}
export type AuthSession = {
  id: string; current: boolean; browser: string;
  createdAt: string; lastSeenAt: string; expiresAt: string;
}
export type TelegramInput = AuthProps & { state: string }
export type TelegramResult = AuthResponse | { reauthToken: string; purpose: 'reauth' }

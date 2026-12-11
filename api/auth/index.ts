import api from '@/lib/api'
import type { AuthResponse, ReauthPurpose, SecuritySettings, AuthSession, TelegramInput, TelegramResult } from '@/shared/auth-types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const authRequests = {
  login: (data: { method: 'email' | 'legacy'; identifier: string; password: string }) => api.post<AuthResponse>('auth/login', data),
  register: (data: { displayName: string; email: string; password: string; next?: string }) => api.post<AuthResponse>('auth/register', { ...data, termsAccepted: true }),
  telegram: (data: TelegramInput) => api.post<TelegramResult>('auth/telegram', data),
  startTelegram: (data: { purpose: 'login' | 'link' | 'reauth'; operation?: ReauthPurpose; reauthToken?: string; termsAccepted?: boolean }) => api.post<{ state: string }>('auth/telegram/start', data),
  reauth: (password: string, purpose: ReauthPurpose) => api.post<{ reauthToken: string }>('auth/reauth/password', { password, purpose }),
  email: (email: string, reauthToken?: string) => api.post<{ message: string }>('users/me/email', { email, reauthToken }),
  resend: (email: string) => api.post<{ message: string }>('auth/email/resend', { email }),
  confirm: (token: string, password?: string) => api.post<{ message: string }>('auth/email/confirm', { token, password }),
  forgot: (email: string) => api.post<{ message: string }>('auth/password/forgot', { email }),
  reset: (token: string, password: string) => api.post<{ message: string }>('auth/password/reset', { token, password }),
  password: (password: string, reauthToken: string) => api.post<AuthResponse>('users/me/password', { password, reauthToken }),
  unlinkTelegram: (reauthToken: string) => api.post<{ message: string }>('auth/telegram/unlink', { reauthToken }),
}
export const useApiLogin = () => useMutation({ mutationFn: authRequests.login })
export const useApiRegister = () => useMutation({ mutationFn: authRequests.register })
export const useApiAuth = () => useMutation({ mutationFn: authRequests.telegram })
export const useSecuritySettings = () => useQuery({ queryKey: ['security'], queryFn: () => api.get<SecuritySettings>('users/me/security'), retry: false })
export const useAuthSessions = () => useQuery({ queryKey: ['auth-sessions'], queryFn: () => api.get<{ sessions: AuthSession[] }>('auth/sessions'), retry: false })
export function useSecurityAction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await Promise.all(['security', 'auth-sessions', 'me', 'my-profile'].map(key => queryClient.invalidateQueries({ queryKey: [key] })))
    },
  })
}

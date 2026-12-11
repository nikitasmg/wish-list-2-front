import api from '@/lib/api'
import type { GiftAction, GiftRoom } from '@/shared/gift-pool'
export const giftRequests = {
  room: (id: string) => api.get<{ data: GiftRoom }>(`gifts/${id}`),
  act: (id: string, action: GiftAction, body: { amount?: number; userId?: string; chatUrl?: string } = {}) => api.post<{ data: GiftRoom | null }>(`gifts/${id}/${action}`, body),
  config: (id: string) => api.get<{ enabled: boolean; target: number }>(`gifts/${id}/config`),
  configure: (id: string, enabled: boolean, target: number) => api.put(`gifts/${id}/config`, { enabled, target }),
  unsubscribe: (token: string) => api.post('auth/gift-unsubscribe', { token }),
}

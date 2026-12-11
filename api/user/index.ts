import api from '@/lib/api'
import { User } from '@/shared/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AxiosError } from 'axios'

export const useApiGetMe = (enabled = true) => {
  return useQuery<{user: User}>({
    queryKey: ['me'],
    enabled,
    // У гостя отсутствие сессии ожидаемо: публичная страница ждёт этот запрос.
    retry: false,
    queryFn: async () => api.get<{user: User}>('auth/me')
  })
}

export const useApiLogout = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => api.post('auth/logout', {}),
    onSuccess: () => { api.resetSecurityContext(); queryClient.clear() },
  })
}

export const useApiGetMyProfile = () => {
  return useQuery<{ user: User }>({
    queryKey: ['my-profile'],
    queryFn: async () => api.get<{ user: User }>('users/me'),
  })
}

export const useApiUpdateMe = () => {
  const queryClient = useQueryClient()
  return useMutation<{ user: User }, AxiosError, { data: FormData; userId: string }>({
    mutationFn: async ({ data, userId }) =>
      api.patch('users/me', data, {
        headers: { 'Content-Type': 'multipart/form-data', 'X-Expected-User-ID': userId },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-profile'] })
    },
  })
}

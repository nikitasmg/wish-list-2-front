import api from '@/lib/api'
import type { RecognizedGift } from '@/shared/gift-screenshot'
import { Present } from '@/shared/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AxiosError } from 'axios'

export const useGiftRecognitionStatus = () => useQuery({
  queryKey: ['features', 'gift-recognition'],
  queryFn: () => api.get<{ enabled: boolean }>('features/gift-recognition'),
  retry: false,
  staleTime: 30_000,
})

export const useRecognizeGift = () => useMutation({
  mutationFn: ({ image, signal }: { image: Blob; signal: AbortSignal }) =>
    api.post<{ data: RecognizedGift }>('presents/recognize', image, {
      headers: { 'Content-Type': 'image/jpeg' }, signal, timeout: 50000,
    }),
  gcTime: 0,
  retry: false,
  // Ошибка видна в окне распознавания. Отмена не должна вызывать общий тост.
  onError: () => undefined,
})

export const useApiGetAllPresents = (wishlistId: string) => {
  return useQuery({
    queryKey: [ 'presents', wishlistId ],
    queryFn: async () => api.get<{ data: Present[] }>(`wishlists/${wishlistId}/presents`),
    enabled: Boolean(wishlistId),
  })
}

/** Имена загружаются только после явного включения свитчера владельцем. */
export const useApiGetReservationNames = (wishlistId: string, enabled: boolean) => {
  return useQuery({
    queryKey: ['presents', wishlistId, 'reservation-names'],
    queryFn: () => api.get<{ data: Record<string, string> }>(`wishlists/${wishlistId}/reservations`),
    enabled: Boolean(wishlistId) && enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}

export const useApiGetPresentById = (id: string) => {
  return useQuery<{ data: Present }>({
    queryKey: [ 'present', id ],
    queryFn: async () => api.get<{ data: Present }>(`presents/${id}`),
  })
}

export const useApiCreatePresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<{ data: Present }, AxiosError, FormData>({
    mutationFn: async data => {
      // Older backends must fail with 404, never silently create an ordinary
      // gift when they do not understand the pool configuration yet.
      const suffix = data.has('pool_target') ? '/with-pool' : ''
      return api.post(`wishlists/${wishlistId}/presents${suffix}`, data, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

export const useApiEditPresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<{ data: Present }, AxiosError, { data: FormData, id: string }>({
    mutationFn: async ({ data, id }) => {
      return api.put(`presents/${id}`, data, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })
    },
    onSuccess: async (_, { id }) => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
      await queryClient.invalidateQueries({ queryKey: [ 'present', id ] })
    },
  })
}

export const useApiDeletePresent = (id: string, wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<{ data: Present }, AxiosError>({
    mutationFn: async () => {
      return api.delete(`wishlists/${wishlistId}/presents/${id}`)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

/**
 * Удаление по id подарка. Отличается от useApiDeletePresent тем, что id
 * приходит в вызов, а не в хук: в таблице строк много, а отменять только что
 * добавленный подарок нужно из тоста, где хук уже создан.
 */
export const useApiRemovePresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<{ data: boolean }, AxiosError, { presentId: string }>({
    mutationFn: async ({ presentId }) => {
      return api.delete(`wishlists/${wishlistId}/presents/${presentId}`)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

export const useApiReservePresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, AxiosError, { presentId: string; name?: string; anonymous?: boolean }>({
    mutationFn: async ({ presentId, name, anonymous }) => {
      return api.put(`presents/${presentId}/reserve`, { name: name ?? '', anonymous: Boolean(anonymous) })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

/**
 * Снять свою бронь. Бэк сверяет куку гостя и отвечает 403, если бронь чужая,
 * поэтому кнопку «Отменить» показываем только при present.reservedByMe.
 */
export const useApiReleasePresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, AxiosError, { presentId: string }>({
    mutationFn: async ({ presentId }) => {
      return api.put(`presents/${presentId}/release`, {})
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

export const useApiJoinGroupPresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, AxiosError, { presentId: string }>({
    mutationFn: async ({ presentId }) => {
      return api.put(`presents/${presentId}/join`, {})
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

export const useApiLeaveGroupPresent = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, AxiosError, { presentId: string }>({
    mutationFn: async ({ presentId }) => {
      return api.put(`presents/${presentId}/leave`, {})
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

/** Порядок подарков: ids — все подарки вишлиста сверху вниз. */
export const useApiReorderPresents = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, AxiosError, { ids: string[] }>({
    mutationFn: async ({ ids }) => api.put(`wishlists/${wishlistId}/presents/order`, { ids }),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

/** «Уже подарено» — ставит только владелец. */
export const useApiSetGifted = (wishlistId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, AxiosError, { presentId: string; gifted: boolean }>({
    mutationFn: async ({ presentId, gifted }) => api.put(`presents/${presentId}/gifted`, { gifted }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [ 'presents', wishlistId ] })
    },
  })
}

import axios, { AxiosRequestConfig, AxiosInstance } from 'axios'

export const SESSION_EVENT = 'wishlist:session'
export type SessionEvent = 'unauthenticated' | 'account_changed'

export class ApiHelper {
  private axiosInstance: AxiosInstance
  private csrfToken: string | null = null
  private csrfRequest: Promise<string> | null = null
  private viewerId: string | null = null
  private viewerChanged = false

  constructor(options: { baseURL: string }) {
    this.axiosInstance = axios.create({ ...options, withCredentials: true })
  }
  resetSecurityContext() { this.csrfToken = null }

  private signalSession(event: SessionEvent) {
    if (event === 'account_changed') this.viewerChanged = true
    this.resetSecurityContext()
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: event }))
  }

  private handleSessionError(error: unknown, url: string) {
    if (!axios.isAxiosError(error)) return
    const code = error.response?.data?.code
    if (code === 'account_changed') this.signalSession(code)
    if (code === 'unauthenticated' && this.viewerId && url !== 'auth/me') this.signalSession(code)
    if (error.response?.status === 401 || code === 'csrf') this.resetSecurityContext()
  }

  private observeViewer(id: unknown) {
    if (typeof id !== 'string' || !id) return
    if (this.viewerId && this.viewerId !== id) {
      this.signalSession('account_changed')
      throw new Error('В браузере открыт другой аккаунт')
    }
    this.viewerId = id
  }
  private async csrf(): Promise<string> {
    if (this.csrfToken) return this.csrfToken
    if (!this.csrfRequest) {
      this.csrfRequest = this.axiosInstance.get<{ csrfToken: string }>('auth/csrf')
        .then(({ data }) => {
          if (!data.csrfToken) throw new Error('Не удалось подготовить безопасный запрос')
          this.csrfToken = data.csrfToken
          return data.csrfToken
        }).finally(() => { this.csrfRequest = null })
    }
    return this.csrfRequest
  }
  private async mutate<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const expected = this.viewerId
    const csrfToken = await this.csrf()
    if (this.viewerChanged) throw new Error('В браузере открыт другой аккаунт')
    const expectedUser = expected ? { 'X-Expected-User-ID': expected } : undefined
    try {
      const response = await this.axiosInstance.request<T>({
        ...config, method, url, data,
        headers: { ...expectedUser, ...config?.headers, 'X-CSRF-Token': csrfToken },
      })
      const body = response.data as { csrfToken?: unknown } | null
      if (body && typeof body.csrfToken === 'string') this.csrfToken = body.csrfToken
      return response.data
    } catch (error) {
      this.handleSessionError(error, url)
      // Не повторяем POST автоматически: сервер мог уже выполнить действие.
      throw error
    }
  }
  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    try {
      const { data } = await this.axiosInstance.get<T>(url, config)
      const body = data as { user?: { id?: unknown }; userId?: unknown } | null
      if (url === 'auth/me' || url === 'users/me') this.observeViewer(body?.user?.id)
      if (url === 'users/me/security') this.observeViewer(body?.userId)
      return data
    } catch (error) {
      this.handleSessionError(error, url)
      throw error
    }
  }
  public post<T, K = unknown>(url: string, data?: K, config?: AxiosRequestConfig): Promise<T> { return this.mutate('POST', url, data, config) }
  public put<T, K = unknown>(url: string, data?: K, config?: AxiosRequestConfig): Promise<T> { return this.mutate('PUT', url, data, config) }
  public patch<T, K = unknown>(url: string, data?: K, config?: AxiosRequestConfig): Promise<T> { return this.mutate('PATCH', url, data, config) }
  public delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> { return this.mutate('DELETE', url, undefined, config) }
}
const api = new ApiHelper({ baseURL: process.env.NEXT_PUBLIC_API_URL || 'https://api.prosto-namekni.ru/api/v1/' })
export default api

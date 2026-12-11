import { isAxiosError } from 'axios'

const MIN_PASSWORD_LENGTH = 8
const LATIN_CASE_HINT = 'Добавьте хотя бы одну заглавную и одну строчную латинскую букву.'
export const NEW_PASSWORD_HINT = `От ${MIN_PASSWORD_LENGTH} символов. ${LATIN_CASE_HINT}`

export function normalizeEmail(value: string) { return value.trim().toLowerCase() }
export function newPasswordError(value: string): string | null {
  if (Array.from(value).length < MIN_PASSWORD_LENGTH) return `Используйте не менее ${MIN_PASSWORD_LENGTH} символов`
  if (new TextEncoder().encode(value).length > 72) return 'Пароль слишком длинный: максимум 72 байта UTF-8'
  if (!/[A-Z]/.test(value) || !/[a-z]/.test(value)) return LATIN_CASE_HINT
  return null
}
export function loginError(identifier: string, password: string): string | null {
  return identifier.trim() && password ? null : 'Укажите данные для входа'
}
export function authError(error: unknown): string {
  if (isAxiosError(error)) {
    if (error.response?.data?.code === 'csrf') return 'Страница обновила защиту. Повторите действие'
    if (typeof error.response?.data?.error === 'string') return error.response.data.error
    if (!error.response) return 'Нет связи с сервером. Проверьте подключение и повторите'
  }
  return 'Не удалось выполнить действие. Повторите позже'
}

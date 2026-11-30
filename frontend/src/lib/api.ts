import { ApiError, mensajeDe } from './api-error'
import { handleMock } from './mock'
import type {
  ApiEnvelope,
  BirthdaysData,
  ConfigData,
  HistoryData,
  LoginData,
  PreviewData,
  StatusData,
} from './types'

export { ApiError }

const API_URL = (import.meta.env.VITE_API_URL ?? '').trim()
const MOCK_FLAG = import.meta.env.VITE_MOCK

/** Modo demostración: sin URL de API o con VITE_MOCK=true. */
export const MOCK_MODE = MOCK_FLAG === 'true' || !API_URL

/**
 * Llamada a la API de Apps Script.
 *
 * Detalles que importan:
 * - Siempre POST con `text/plain` para evitar el preflight CORS que Apps Script no atiende.
 * - Apps Script siempre responde 200; el resultado se decide por `ok`.
 * - Si la plataforma devuelve HTML (error de despliegue), se detecta y se informa.
 */
export async function call<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (MOCK_MODE) {
    return handleMock<T>(action, payload)
  }

  let response: Response
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...payload }),
      redirect: 'follow',
      cache: 'no-store',
    })
  } catch {
    throw new ApiError('ERROR_INTERNO', 'No se pudo conectar con el servidor. Revisa tu conexión.')
  }

  const texto = await response.text()
  let envelope: ApiEnvelope<T>
  try {
    envelope = JSON.parse(texto) as ApiEnvelope<T>
  } catch {
    throw new ApiError(
      'ERROR_INTERNO',
      'El servidor devolvió una respuesta inesperada. Verifica el despliegue de Apps Script.',
    )
  }

  if (!envelope.ok) {
    const code = envelope.error?.code ?? 'ERROR_INTERNO'
    throw new ApiError(code, mensajeDe(code, envelope.error?.message))
  }

  return envelope.data as T
}

export const api = {
  login: (u: string, p: string) => call<LoginData>('login', { u, p }),
  logout: (token: string) => call<Record<string, never>>('logout', { token }),
  birthdays: (token: string) => call<BirthdaysData>('birthdays', { token }),
  config: (token: string) => call<ConfigData>('config', { token }),
  /** Invalida la caché del backend para que la próxima lectura vea la hoja actual. */
  refresh: (token: string) => call<{ actualizado: boolean }>('refresh', { token }),
  history: (token: string, filtros: Record<string, unknown> = {}) =>
    call<HistoryData>('history', { token, ...filtros }),
  preview: (token: string) => call<PreviewData>('preview', { token }),
  sendTest: (token: string) => call<{ enviadoA: string[]; notificationId: string }>('sendTest', { token }),
  status: (token: string) => call<StatusData>('status', { token }),
}

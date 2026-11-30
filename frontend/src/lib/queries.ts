import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './api'
import { useAuth } from './auth'

function useSesionGuardia() {
  const { sesion, cerrarPorExpiracion } = useAuth()
  return { token: sesion?.token ?? null, cerrarPorExpiracion }
}

/** Cierra la sesión si el backend dice que el token ya no sirve. */
function tratarError(error: unknown, cerrar: () => void) {
  if (error instanceof ApiError && error.esDeSesion) cerrar()
}

/**
 * Fuerza al backend a releer la hoja y recarga todo lo que hay en pantalla.
 *
 * Sin esto habría que esperar hasta 5 minutos a que caduque la caché del
 * script después de editar la hoja de cálculo.
 */
export function useRefrescar() {
  const { token } = useSesionGuardia()
  const queryClient = useQueryClient()

  return useCallback(async () => {
    if (token) {
      try {
        await api.refresh(token)
      } catch {
        // Si el token caducó, las consultas de abajo lo detectarán.
      }
    }
    await queryClient.invalidateQueries()
  }, [token, queryClient])
}

export function useBirthdays() {
  const { token, cerrarPorExpiracion } = useSesionGuardia()
  return useQuery({
    queryKey: ['birthdays'],
    enabled: Boolean(token),
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      try {
        return await api.birthdays(token as string)
      } catch (error) {
        tratarError(error, cerrarPorExpiracion)
        throw error
      }
    },
  })
}

export function useConfig() {
  const { token, cerrarPorExpiracion } = useSesionGuardia()
  return useQuery({
    queryKey: ['config'],
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      try {
        return await api.config(token as string)
      } catch (error) {
        tratarError(error, cerrarPorExpiracion)
        throw error
      }
    },
  })
}

export function useStatus() {
  const { token, cerrarPorExpiracion } = useSesionGuardia()
  return useQuery({
    queryKey: ['status'],
    enabled: Boolean(token),
    staleTime: 60_000,
    queryFn: async () => {
      try {
        return await api.status(token as string)
      } catch (error) {
        tratarError(error, cerrarPorExpiracion)
        throw error
      }
    },
  })
}

export function useHistory(resultado: string) {
  const { token, cerrarPorExpiracion } = useSesionGuardia()
  return useQuery({
    queryKey: ['history', resultado],
    enabled: Boolean(token),
    staleTime: 30_000,
    queryFn: async () => {
      try {
        return await api.history(token as string, resultado ? { resultado } : {})
      } catch (error) {
        tratarError(error, cerrarPorExpiracion)
        throw error
      }
    },
  })
}

export function usePreview(habilitado: boolean) {
  const { token, cerrarPorExpiracion } = useSesionGuardia()
  return useQuery({
    queryKey: ['preview'],
    enabled: Boolean(token) && habilitado,
    staleTime: 0,
    queryFn: async () => {
      try {
        return await api.preview(token as string)
      } catch (error) {
        tratarError(error, cerrarPorExpiracion)
        throw error
      }
    },
  })
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, ApiError } from './api'
import type { LoginData } from './types'

const CLAVE = 'cumple.sesion'

export interface Sesion {
  token: string
  expiraEn: number
  usuario: { nombre: string; rol: string }
}

function leerSesion(): Sesion | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE)
    if (!crudo) return null
    const sesion = JSON.parse(crudo) as Sesion
    if (!sesion?.token || typeof sesion.expiraEn !== 'number') return null
    if (sesion.expiraEn <= Date.now()) {
      sessionStorage.removeItem(CLAVE)
      return null
    }
    return sesion
  } catch {
    return null
  }
}

function guardarSesion(datos: LoginData): Sesion {
  const sesion: Sesion = { token: datos.token, expiraEn: datos.expiraEn, usuario: datos.usuario }
  sessionStorage.setItem(CLAVE, JSON.stringify(sesion))
  return sesion
}

interface AuthContexto {
  sesion: Sesion | null
  iniciando: boolean
  login: (u: string, p: string) => Promise<void>
  logout: () => Promise<void>
  cerrarPorExpiracion: () => void
}

const Ctx = createContext<AuthContexto | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(() => leerSesion())
  const [iniciando, setIniciando] = useState(false)
  const temporizador = useRef<number | null>(null)

  const cerrarPorExpiracion = useCallback(() => {
    sessionStorage.removeItem(CLAVE)
    setSesion(null)
  }, [])

  // Auto-logout al vencer la sesión.
  useEffect(() => {
    if (temporizador.current) window.clearTimeout(temporizador.current)
    if (!sesion) return
    const restante = sesion.expiraEn - Date.now()
    if (restante <= 0) {
      cerrarPorExpiracion()
      return
    }
    temporizador.current = window.setTimeout(cerrarPorExpiracion, Math.min(restante, 2 ** 31 - 1))
    return () => {
      if (temporizador.current) window.clearTimeout(temporizador.current)
    }
  }, [sesion, cerrarPorExpiracion])

  const login = useCallback(async (u: string, p: string) => {
    setIniciando(true)
    try {
      const datos = await api.login(u.trim(), p)
      setSesion(guardarSesion(datos))
    } finally {
      setIniciando(false)
    }
  }, [])

  const logout = useCallback(async () => {
    const actual = leerSesion()
    if (actual) {
      try {
        await api.logout(actual.token)
      } catch (error) {
        // El cierre local es prioritario: si el servidor falla, igual se sale.
        if (!(error instanceof ApiError)) throw error
      }
    }
    cerrarPorExpiracion()
  }, [cerrarPorExpiracion])

  const valor = useMemo(
    () => ({ sesion, iniciando, login, logout, cerrarPorExpiracion }),
    [sesion, iniciando, login, logout, cerrarPorExpiracion],
  )

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useAuth(): AuthContexto {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}

/** Token obligatorio para las consultas; lanza si no hay sesión. */
export function useToken(): string {
  const { sesion } = useAuth()
  if (!sesion) throw new ApiError('NO_AUTORIZADO', 'Sin sesión')
  return sesion.token
}

export function RutaPrivada({ children }: { children: ReactNode }) {
  const { sesion } = useAuth()
  const ubicacion = useLocation()
  if (!sesion) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />
  return <>{children}</>
}

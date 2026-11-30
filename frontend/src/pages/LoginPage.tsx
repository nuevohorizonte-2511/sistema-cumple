import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Cake, Eye, EyeOff, Loader2, LogIn } from 'lucide-react'
import { MOCK_MODE } from '../lib/api'
import { ApiError } from '../lib/api-error'
import { useAuth } from '../lib/auth'

export function LoginPage() {
  const { sesion, login, iniciando } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const destino = (location.state as { desde?: string } | null)?.desde ?? '/'

  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [verPassword, setVerPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (sesion) return <Navigate to={destino} replace />

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setError(null)
    try {
      await login(usuario, password)
      navigate(destino, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión. Inténtalo de nuevo.')
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary text-gold shadow-[var(--shadow-lift)]">
            <Cake className="size-7" aria-hidden />
          </span>
          <h1 className="text-xl font-semibold text-ink">Cumpleaños</h1>
          <p className="mt-1 text-sm text-ink-muted">IASD Nuevo Horizonte</p>
        </div>

        <form
          onSubmit={enviar}
          className="rounded-2xl border border-line/70 bg-surface p-6 shadow-[var(--shadow-soft)]"
          noValidate
        >
          <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">Acceso administrativo</h2>
          <p className="mt-1 text-xs text-ink-muted">Solo para los responsables autorizados.</p>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="usuario" className="mb-1.5 block text-sm font-medium text-ink-soft">
                Usuario
              </label>
              <input
                id="usuario"
                name="usuario"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                className="w-full rounded-xl border border-line bg-cream/50 px-3.5 py-2.5 text-sm text-ink transition placeholder:text-ink-muted/70 focus:border-primary/50 focus:bg-surface focus:ring-4 focus:ring-primary-tint/70 focus:outline-none"
                placeholder="admin"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink-soft">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={verPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-line bg-cream/50 px-3.5 py-2.5 pr-11 text-sm text-ink transition placeholder:text-ink-muted/70 focus:border-primary/50 focus:bg-surface focus:ring-4 focus:ring-primary-tint/70 focus:outline-none"
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setVerPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-muted transition hover:text-primary"
                  aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {verPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-danger-tint px-3 py-2.5 text-xs text-danger">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={iniciando || !usuario || !password}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {iniciando ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Entrando…
              </>
            ) : (
              <>
                <LogIn className="size-4" aria-hidden />
                Entrar
              </>
            )}
          </button>

          {MOCK_MODE && (
            <p className="mt-4 rounded-xl bg-gold-tint/70 px-3 py-2 text-center text-[11px] leading-relaxed text-[#7a6010]">
              Modo demostración · usuario <strong>admin</strong> · contraseña <strong>nuevohorizonte</strong>
            </p>
          )}
        </form>

        <p className="mt-6 text-center text-[11px] text-ink-muted">
          Acceso restringido. Si olvidaste tu contraseña, contacta al administrador del sistema.
        </p>
      </div>
    </div>
  )
}

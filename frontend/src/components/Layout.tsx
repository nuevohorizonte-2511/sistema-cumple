import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { CalendarDays, Cake, History, LayoutDashboard, LogOut, Users } from 'lucide-react'
import { MOCK_MODE } from '../lib/api'
import { useAuth } from '../lib/auth'
import { iniciales } from '../lib/format'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays, end: false },
  { to: '/directorio', label: 'Directorio', icon: Users, end: false },
  { to: '/historial', label: 'Historial', icon: History, end: false },
] as const

function Marca({ compacto = false }: { compacto?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-gold">
        <Cake className="size-5" aria-hidden />
      </span>
      {!compacto && (
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-ink">Cumpleaños</span>
          <span className="block text-[11px] tracking-wide text-ink-muted uppercase">Nuevo Horizonte</span>
        </span>
      )}
    </div>
  )
}

export function Layout() {
  const { sesion, logout } = useAuth()
  const navigate = useNavigate()

  async function salir() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh bg-cream">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      {MOCK_MODE && (
        <div className="bg-gold-tint px-4 py-1.5 text-center text-xs font-medium text-[#7a6010]">
          Datos de demostración · no se envían correos reales
        </div>
      )}

      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line/70 bg-surface/70 px-4 py-5 lg:flex">
        <Marca />
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Navegación principal">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-primary text-white shadow-[var(--shadow-soft)]'
                    : 'text-ink-soft hover:bg-primary-tint/60 hover:text-primary',
                )
              }
            >
              <Icon className="size-4.5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line/70 pt-4">
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold text-primary">
              {sesion ? iniciales(sesion.usuario.nombre, '') : '?'}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{sesion?.usuario.nombre ?? 'Invitado'}</p>
              <p className="text-[11px] text-ink-muted">Sesión activa</p>
            </div>
          </div>
          <button
            type="button"
            onClick={salir}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-danger-tint hover:text-danger"
          >
            <LogOut className="size-4" aria-hidden />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Header móvil */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line/70 bg-cream/90 px-4 py-3 backdrop-blur lg:hidden">
        <Marca />
        <button
          type="button"
          onClick={salir}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-ink-muted"
          aria-label="Cerrar sesión"
        >
          <LogOut className="size-4" aria-hidden />
          Salir
        </button>
      </header>

      <main id="contenido" className="px-4 pt-5 pb-24 sm:px-6 lg:ml-64 lg:px-10 lg:pt-8 lg:pb-10">
        <div className="mx-auto w-full max-w-6xl">
          <Outlet />
        </div>
      </main>

      {/* Bottom nav móvil */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line/70 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        aria-label="Navegación principal"
      >
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              clsx(
                'flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition',
                isActive ? 'text-primary' : 'text-ink-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={clsx('size-5', isActive && 'scale-110')} aria-hidden />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

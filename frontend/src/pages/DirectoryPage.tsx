import { useMemo, useState } from 'react'
import { Search, Users, X } from 'lucide-react'
import clsx from 'clsx'
import { Avatar, Badge, Card, EmptyState, ErrorState, SkeletonLista } from '../components/ui'
import { ApiError } from '../lib/api-error'
import { coincideBusqueda, compararPersonas, etiquetaProximidad } from '../lib/birthdays'
import { formatearDiaMes, MESES, nombreMes } from '../lib/format'
import { useCumples } from '../lib/useCumples'

type Orden = 'cronologico' | 'alfabetico'

export function DirectoryPage() {
  const { cumples, cargando, error, refrescar } = useCumples()
  const [q, setQ] = useState('')
  const [mes, setMes] = useState(0)
  const [orden, setOrden] = useState<Orden>('cronologico')

  const filtrados = useMemo(() => {
    const base = cumples.filter((c) => coincideBusqueda(c.persona, q) && (mes === 0 || c.persona.mes === mes))
    return base.sort((a, b) => {
      if (orden === 'alfabetico') return compararPersonas(a.persona, b.persona)
      return a.persona.mes - b.persona.mes || a.persona.dia - b.persona.dia || compararPersonas(a.persona, b.persona)
    })
  }, [cumples, q, mes, orden])

  if (error) {
    return (
      <Card>
        <ErrorState
          mensaje={error instanceof ApiError ? error.message : 'No se pudieron cargar los datos.'}
          onRetry={refrescar}
        />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Directorio</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {cargando ? 'Cargando…' : `${filtrados.length} ${filtrados.length === 1 ? 'persona' : 'personas'}`}
          {q || mes ? ' con los filtros aplicados' : ' registradas'}
        </p>
      </header>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line/60 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <label htmlFor="buscar" className="sr-only">
              Buscar por nombre o apellido
            </label>
            <input
              id="buscar"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por nombre o apellido…"
              className="w-full rounded-xl border border-line bg-cream/50 py-2.5 pr-9 pl-9 text-sm text-ink transition placeholder:text-ink-muted/70 focus:border-primary/50 focus:bg-surface focus:ring-4 focus:ring-primary-tint/70 focus:outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:text-primary"
                aria-label="Limpiar búsqueda"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>

          <label htmlFor="mes" className="sr-only">
            Filtrar por mes
          </label>
          <select
            id="mes"
            value={mes}
            onChange={(e) => setMes(Number(e.target.value))}
            className="rounded-xl border border-line bg-cream/50 px-3 py-2.5 text-sm text-ink focus:border-primary/50 focus:bg-surface focus:outline-none"
          >
            <option value={0}>Todos los meses</option>
            {MESES.map((nombre, i) => (
              <option key={nombre} value={i + 1}>
                {nombre.charAt(0).toUpperCase() + nombre.slice(1)}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-line bg-cream/50 p-1" role="group" aria-label="Ordenar por">
            {(
              [
                { id: 'cronologico', label: 'Por fecha' },
                { id: 'alfabetico', label: 'A-Z' },
              ] as const
            ).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setOrden(id)}
                aria-pressed={orden === id}
                className={clsx(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition',
                  orden === id ? 'bg-primary text-white' : 'text-ink-soft hover:text-primary',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {cargando ? (
          <SkeletonLista filas={8} />
        ) : filtrados.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Sin resultados"
            description={
              cumples.length === 0
                ? 'Todavía no hay personas registradas en la hoja de cumpleaños.'
                : 'Ninguna persona coincide con la búsqueda o el filtro seleccionado.'
            }
            action={
              (q || mes > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setQ('')
                    setMes(0)
                  }}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Limpiar filtros
                </button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-line/60">
            {filtrados.map((c) => (
              <li key={c.persona.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Avatar id={c.persona.id} nombres={c.persona.nombres} apellidos={c.persona.apellidos} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {c.persona.nombres} {c.persona.apellidos}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {formatearDiaMes(c.persona.dia, c.persona.mes)}
                    {mes === 0 && <span className="text-ink-muted/70"> · {nombreMes(c.persona.mes)}</span>}
                  </p>
                </div>
                <Badge tone={c.diasRestantes === 0 ? 'gold' : c.diasRestantes <= 7 ? 'primary' : 'neutral'}>
                  {etiquetaProximidad(c.diasRestantes)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-center text-[11px] text-ink-muted">
        Por privacidad no se muestra el año de nacimiento. Los datos se editan en la hoja de Google.
      </p>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { CalendarDays, List } from 'lucide-react'
import clsx from 'clsx'
import { Avatar, Badge, Card, EmptyState, ErrorState, Skeleton } from '../components/ui'
import { MonthCalendar } from '../components/MonthCalendar'
import { ApiError } from '../lib/api-error'
import { compararPersonas, etiquetaProximidad, type Cumple } from '../lib/birthdays'
import { formatearDiaMes, nombreMes } from '../lib/format'
import { useCumples } from '../lib/useCumples'

type Vista = 'calendario' | 'lista'

export function CalendarPage() {
  const { cumples, hoy, cargando, error, refrescar } = useCumples()
  const [vista, setVista] = useState<Vista>('calendario')
  const [mes, setMes] = useState<{ anio: number; mes: number } | null>(null)
  const [diaSel, setDiaSel] = useState<number | null>(null)

  const actual = mes ?? (hoy ? { anio: hoy.y, mes: hoy.m } : null)

  const porDia = useMemo(() => {
    const mapa = new Map<number, Cumple[]>()
    if (!actual) return mapa
    for (const c of cumples) {
      if (c.persona.mes !== actual.mes) continue
      const lista = mapa.get(c.persona.dia) ?? []
      lista.push(c)
      mapa.set(c.persona.dia, lista)
    }
    return mapa
  }, [cumples, actual])

  const delMes = useMemo(() => {
    if (!actual) return []
    return cumples
      .filter((c) => c.persona.mes === actual.mes)
      .sort((a, b) => a.persona.dia - b.persona.dia || compararPersonas(a.persona, b.persona))
  }, [cumples, actual])

  const delDia = diaSel && actual ? (porDia.get(diaSel) ?? []) : []
  const esMesActual = Boolean(hoy && actual && hoy.y === actual.anio && hoy.m === actual.mes)

  function cambiarMes(delta: number) {
    if (!actual) return
    const base = new Date(Date.UTC(actual.anio, actual.mes - 1 + delta, 1))
    setMes({ anio: base.getUTCFullYear(), mes: base.getUTCMonth() + 1 })
    setDiaSel(null)
  }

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
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Calendario</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {actual ? `${nombreMes(actual.mes)} ${actual.anio}` : 'Cargando…'}
          </p>
        </div>
        <div
          className="inline-flex rounded-xl border border-line bg-surface p-1"
          role="group"
          aria-label="Tipo de vista"
        >
          {(
            [
              { id: 'calendario', label: 'Calendario', icon: CalendarDays },
              { id: 'lista', label: 'Lista', icon: List },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setVista(id)}
              aria-pressed={vista === id}
              className={clsx(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition',
                vista === id ? 'bg-primary text-white' : 'text-ink-soft hover:text-primary',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </header>

      {cargando || !actual ? (
        <Card>
          <div className="p-5">
            <Skeleton className="h-80 w-full" />
          </div>
        </Card>
      ) : vista === 'calendario' ? (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <MonthCalendar
              anio={actual.anio}
              mes={actual.mes}
              porDia={porDia}
              diaSeleccionado={diaSel}
              diaHoy={esMesActual ? (hoy?.d ?? null) : null}
              onSeleccionar={(d) => setDiaSel(d === diaSel ? null : d)}
              onCambiarMes={cambiarMes}
            />
          </Card>

          <Card>
            <div className="border-b border-line/60 px-5 py-4">
              <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">
                {diaSel ? formatearDiaMes(diaSel, actual.mes) : 'Selecciona un día'}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {diaSel ? `${delDia.length} cumpleaños` : `${delMes.length} cumpleaños en el mes`}
              </p>
            </div>
            {diaSel === null ? (
              <div className="p-5">
                {delMes.length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="Sin cumpleaños este mes"
                    description={`No hay cumpleaños registrados en ${nombreMes(actual.mes)}.`}
                  />
                ) : (
                  <ul className="space-y-2">
                    {delMes.slice(0, 8).map((c) => (
                      <li key={c.persona.id} className="flex items-center gap-3">
                        <Avatar id={c.persona.id} nombres={c.persona.nombres} apellidos={c.persona.apellidos} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-ink">
                            {c.persona.nombres} {c.persona.apellidos}
                          </p>
                          <p className="text-xs text-ink-muted">{formatearDiaMes(c.persona.dia, c.persona.mes)}</p>
                        </div>
                        <Badge tone={c.diasRestantes === 0 ? 'gold' : 'neutral'}>
                          {etiquetaProximidad(c.diasRestantes)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : delDia.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Sin cumpleaños"
                description={`Nadie cumple años el ${formatearDiaMes(diaSel, actual.mes)}.`}
              />
            ) : (
              <ul className="space-y-2 p-5">
                {delDia.map((c) => (
                  <li key={c.persona.id} className="flex items-center gap-3">
                    <Avatar id={c.persona.id} nombres={c.persona.nombres} apellidos={c.persona.apellidos} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {c.persona.nombres} {c.persona.apellidos}
                      </p>
                      <p className="text-xs text-ink-muted">{formatearDiaMes(c.persona.dia, c.persona.mes)}</p>
                    </div>
                    <Badge tone={c.diasRestantes === 0 ? 'gold' : 'neutral'}>
                      {etiquetaProximidad(c.diasRestantes)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : (
        <Card>
          <div className="flex items-center justify-between border-b border-line/60 px-5 py-3">
            <button
              type="button"
              onClick={() => cambiarMes(-1)}
              className="text-xs font-medium text-ink-soft hover:text-primary"
            >
              ← {nombreMes(actual.mes === 1 ? 12 : actual.mes - 1)}
            </button>
            <span className="text-sm font-semibold text-ink capitalize">
              {nombreMes(actual.mes)} {actual.anio}
            </span>
            <button
              type="button"
              onClick={() => cambiarMes(1)}
              className="text-xs font-medium text-ink-soft hover:text-primary"
            >
              {nombreMes(actual.mes === 12 ? 1 : actual.mes + 1)} →
            </button>
          </div>
          {delMes.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Sin cumpleaños este mes"
              description={`No hay cumpleaños registrados en ${nombreMes(actual.mes)}.`}
            />
          ) : (
            <ul className="divide-y divide-line/60">
              {delMes.map((c) => (
                <li key={c.persona.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-14 shrink-0 text-sm font-semibold tabular-nums text-primary">
                    {String(c.persona.dia).padStart(2, '0')}
                  </span>
                  <Avatar id={c.persona.id} nombres={c.persona.nombres} apellidos={c.persona.apellidos} size="sm" />
                  <p className="min-w-0 flex-1 truncate text-sm text-ink">
                    {c.persona.nombres} {c.persona.apellidos}
                  </p>
                  <Badge tone={c.diasRestantes === 0 ? 'gold' : 'neutral'}>
                    {etiquetaProximidad(c.diasRestantes)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Cake, CalendarDays, Clock3, Mail, PartyPopper, RefreshCw, Send, TriangleAlert } from 'lucide-react'
import { BirthdayRow } from '../components/BirthdayRow'
import { MonthCalendar } from '../components/MonthCalendar'
import { StatCard, ICONOS_METRICA } from '../components/StatCard'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, Skeleton, SkeletonLista } from '../components/ui'
import { ApiError } from '../lib/api-error'
import { calcularMetricas, etiquetaProximidad, parseFechaCivil, proximos } from '../lib/birthdays'
import { capitalizarDia, formatearDiaMes, formatearFechaLargaCivil, formatearFechaHora, nombreMes } from '../lib/format'
import { useStatus } from '../lib/queries'
import { useCumples } from '../lib/useCumples'

function mensajeError(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudieron cargar los datos.'
}

export function DashboardPage() {
  const { cumples, hoy, config, cargando, error, refrescar, actualizadoEn, filasIgnoradas } = useCumples()
  const status = useStatus()

  const [rango, setRango] = useState<number | null>(null)
  const [diaSel, setDiaSel] = useState<number | null>(null)
  const [vista, setVista] = useState<{ anio: number; mes: number } | null>(null)

  const metricas = useMemo(() => (hoy ? calcularMetricas(cumples, hoy) : null), [cumples, hoy])
  const deHoy = cumples.filter((c) => c.diasRestantes === 0)
  const diasRango = rango ?? config?.diasRangoLista ?? 60
  const listaProximos = proximos(cumples, diasRango)

  const vistaActual = vista ?? (hoy ? { anio: hoy.y, mes: hoy.m } : null)

  const porDia = useMemo(() => {
    const mapa = new Map<number, typeof cumples>()
    if (!vistaActual) return mapa
    for (const c of cumples) {
      if (c.persona.mes !== vistaActual.mes) continue
      const actual = mapa.get(c.persona.dia) ?? []
      actual.push(c)
      mapa.set(c.persona.dia, actual)
    }
    return mapa
  }, [cumples, vistaActual])

  const delDia = diaSel && vistaActual ? (porDia.get(diaSel) ?? []) : []
  const esMesActual = Boolean(hoy && vistaActual && hoy.y === vistaActual.anio && hoy.m === vistaActual.mes)
  const proximoEnvio = status.data ? parseFechaCivil(status.data.proximoEnvio) : null

  function cambiarMes(delta: number) {
    if (!vistaActual) return
    const base = new Date(Date.UTC(vistaActual.anio, vistaActual.mes - 1 + delta, 1))
    setVista({ anio: base.getUTCFullYear(), mes: base.getUTCMonth() + 1 })
    setDiaSel(null)
  }

  if (error) {
    return (
      <Card>
        <ErrorState mensaje={mensajeError(error)} onRetry={refrescar} />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Cumpleaños</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {hoy ? formatearFechaLargaCivil(hoy) : 'Cargando fecha…'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Clock3 className="size-3.5" aria-hidden />
            {actualizadoEn
              ? `Actualizado ${formatearFechaHora(new Date(actualizadoEn).toISOString())}`
              : 'Sin sincronizar'}
          </p>
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={refrescar} disabled={cargando}>
            Actualizar
          </Button>
        </div>
      </header>

      {/* Aviso: filas de la hoja que no se pueden mostrar */}
      {!cargando && filasIgnoradas > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-gold/40 bg-gold-tint/70 p-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
          <p className="text-xs leading-relaxed text-ink-soft">
            <strong className="font-semibold text-ink">
              {filasIgnoradas} {filasIgnoradas === 1 ? 'fila no se muestra' : 'filas no se muestran'}
            </strong>{' '}
            por fecha inválida, estado distinto de «Activo» o porque no tienen ni nombre ni
            apellido. En la hoja de cálculo, abre el menú{' '}
            <span className="font-medium text-ink">Cumpleaños → Validar hoja</span> para ver
            exactamente cuáles son.
          </p>
        </div>
      )}

      {/* Métricas */}
      <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cargando || !metricas ? (
          Array.from({ length: 4 }, (_, i) => (
            <Card key={i}>
              <div className="space-y-3 p-5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-8 w-14" />
              </div>
            </Card>
          ))
        ) : (
          <>
            <StatCard
              titulo="Cumpleaños de hoy"
              valor={metricas.hoy}
              icono={ICONOS_METRICA.hoy}
              detalle={metricas.hoy === 0 ? 'Sin cumpleaños hoy' : 'Para felicitar'}
              destacado={metricas.hoy > 0}
            />
            <StatCard
              titulo="Próximos 7 días"
              valor={metricas.proximos7}
              icono={ICONOS_METRICA.semana}
              detalle="Incluye hoy"
            />
            <StatCard
              titulo={`Cumpleaños de ${nombreMes(hoy?.m ?? 1)}`}
              valor={metricas.esteMes}
              icono={ICONOS_METRICA.mes}
              detalle="En el mes actual"
            />
            <StatCard
              titulo="Personas registradas"
              valor={metricas.registradas}
              icono={ICONOS_METRICA.total}
              detalle="Registros activos"
            />
          </>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          {/* Hoy */}
          <Card>
            <CardHeader
              title="Cumpleaños de hoy"
              subtitle={hoy ? formatearFechaLargaCivil(hoy) : undefined}
              action={<Badge tone={deHoy.length > 0 ? 'gold' : 'neutral'}>{deHoy.length}</Badge>}
            />
            {cargando ? (
              <SkeletonLista filas={2} />
            ) : deHoy.length === 0 ? (
              <EmptyState
                icon={PartyPopper}
                title="Hoy no hay cumpleaños"
                description="No hay nadie registrado que cumpla años hoy. El próximo aparece en la lista de abajo."
              />
            ) : (
              <ul className="space-y-1 p-3">
                {deHoy.map((c) => (
                  <BirthdayRow key={c.persona.id} cumple={c} />
                ))}
              </ul>
            )}
          </Card>

          {/* Próximos */}
          <Card>
            <CardHeader
              title="Próximos cumpleaños"
              subtitle={`Siguientes ${diasRango} días`}
              action={
                <Link
                  to="/calendario"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Calendario <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            {cargando ? (
              <SkeletonLista filas={5} />
            ) : listaProximos.length === 0 ? (
              <EmptyState
                icon={Cake}
                title="Sin cumpleaños en el rango"
                description={`No hay cumpleaños en los próximos ${diasRango} días. Puedes ampliar el rango.`}
                action={
                  <Button variant="outline" onClick={() => setRango(diasRango + 60)}>
                    Ampliar a {diasRango + 60} días
                  </Button>
                }
              />
            ) : (
              <>
                <ul className="space-y-1 p-3">
                  {listaProximos.map((c) => (
                    <BirthdayRow key={c.persona.id} cumple={c} mostrarAnio={c.proximaOcurrencia.y !== hoy?.y} />
                  ))}
                </ul>
                <div className="border-t border-line/60 px-5 py-3">
                  <Button variant="ghost" size="sm" onClick={() => setRango(diasRango + 60)}>
                    Ver más días
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {/* Mini calendario */}
          <Card>
            {hoy && vistaActual ? (
              <>
                <MonthCalendar
                  anio={vistaActual.anio}
                  mes={vistaActual.mes}
                  porDia={porDia}
                  diaSeleccionado={diaSel}
                  diaHoy={esMesActual ? hoy.d : null}
                  onSeleccionar={(d) => setDiaSel(d === diaSel ? null : d)}
                  onCambiarMes={cambiarMes}
                />
                <div className="border-t border-line/60 px-4 py-3">
                  {diaSel === null ? (
                    <p className="text-xs text-ink-muted">Selecciona un día para ver los cumpleaños.</p>
                  ) : delDia.length === 0 ? (
                    <p className="text-xs text-ink-muted">
                      Sin cumpleaños el {formatearDiaMes(diaSel, vistaActual.mes)}.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {delDia.map((c) => (
                        <li key={c.persona.id} className="flex items-center justify-between gap-2 text-sm">
                          <span className="truncate text-ink">
                            {c.persona.nombres} {c.persona.apellidos}
                          </span>
                          <span className="shrink-0 text-xs text-ink-muted">{etiquetaProximidad(c.diasRestantes)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="border-t border-line/60 px-4 py-2.5">
                  <Link
                    to="/calendario"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <CalendarDays className="size-3.5" aria-hidden /> Ver calendario completo
                  </Link>
                </div>
              </>
            ) : (
              <div className="p-5">
                <Skeleton className="h-64 w-full" />
              </div>
            )}
          </Card>

          {/* Próximo envío */}
          <Card>
            <CardHeader title="Próximo envío" subtitle="Resumen por correo" />
            <div className="space-y-3 p-5">
              {status.isPending ? (
                <Skeleton className="h-16 w-full" />
              ) : status.data ? (
                <>
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
                      <Send className="size-4.5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {capitalizarDia(config?.diaEnvio ?? 'lunes')} ·{' '}
                        {proximoEnvio ? formatearDiaMes(proximoEnvio.d, proximoEnvio.m) : '—'}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Frecuencia {config?.frecuencia.toLowerCase() ?? 'semanal'} · ventana{' '}
                        {config?.diasAnticipacion ?? 14} días
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-cream/70 p-3">
                    <p className="flex items-center gap-1.5 text-xs text-ink-soft">
                      <Mail className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{config?.destinatarios.join(', ') ?? '—'}</span>
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Último envío: {status.data.ultimoEnvio ?? 'sin registros'}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-ink-muted">No se pudo obtener el estado del envío.</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

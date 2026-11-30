import { useRef, type KeyboardEvent } from 'react'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DIAS_SEMANA, nombreMes } from '../lib/format'
import type { Cumple } from '../lib/birthdays'

interface Props {
  anio: number
  mes: number
  porDia: Map<number, Cumple[]>
  diaSeleccionado: number | null
  diaHoy: number | null
  onSeleccionar: (dia: number) => void
  onCambiarMes: (delta: number) => void
}

function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate()
}

function primerDiaSemana(anio: number, mes: number): number {
  // 0 = lunes … 6 = domingo
  return (new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() + 6) % 7
}

export function MonthCalendar({
  anio,
  mes,
  porDia,
  diaSeleccionado,
  diaHoy,
  onSeleccionar,
  onCambiarMes,
}: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const total = diasDelMes(anio, mes)
  const offset = primerDiaSemana(anio, mes)

  function moverFoco(dia: number, delta: number) {
    const destino = Math.min(total, Math.max(1, dia + delta))
    const boton = contenedor.current?.querySelector<HTMLButtonElement>(`[data-dia="${destino}"]`)
    boton?.focus()
  }

  function alPulsarTecla(evento: KeyboardEvent, dia: number) {
    const mapa: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }
    const delta = mapa[evento.key]
    if (delta === undefined) return
    evento.preventDefault()
    moverFoco(dia, delta)
  }

  return (
    <div>
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={() => onCambiarMes(-1)}
          className="flex size-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-primary-tint hover:text-primary"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <p className="text-sm font-semibold text-ink capitalize">
          {nombreMes(mes)} <span className="font-normal text-ink-muted">{anio}</span>
        </p>
        <button
          type="button"
          onClick={() => onCambiarMes(1)}
          className="flex size-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-primary-tint hover:text-primary"
          aria-label="Mes siguiente"
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>

      <div className="grid grid-cols-7 px-2 pb-1">
        {DIAS_SEMANA.map((d) => (
          <span key={d} className="py-1 text-center text-[11px] font-medium tracking-wide text-ink-muted uppercase">
            {d}
          </span>
        ))}
      </div>

      <div ref={contenedor} className="grid grid-cols-7 gap-1 px-2 pb-4">
        {Array.from({ length: offset }, (_, i) => (
          <span key={`v-${i}`} aria-hidden />
        ))}

        {Array.from({ length: total }, (_, i) => i + 1).map((dia) => {
          const cumples = porDia.get(dia) ?? []
          const esHoy = dia === diaHoy
          const seleccionado = dia === diaSeleccionado
          const tiene = cumples.length > 0

          return (
            <button
              key={dia}
              type="button"
              data-dia={dia}
              onClick={() => onSeleccionar(dia)}
              onKeyDown={(e) => alPulsarTecla(e, dia)}
              aria-pressed={seleccionado}
              aria-label={`${dia} de ${nombreMes(mes)}${
                tiene ? `, ${cumples.length} cumpleaños` : ''
              }${esHoy ? ', hoy' : ''}`}
              className={clsx(
                'relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition',
                seleccionado && 'bg-primary text-white',
                !seleccionado && esHoy && 'bg-gold-tint font-semibold text-[#7a6010] ring-1 ring-gold/40',
                !seleccionado && !esHoy && tiene && 'bg-primary-tint/60 font-medium text-primary hover:bg-primary-tint',
                !seleccionado && !esHoy && !tiene && 'text-ink-soft hover:bg-cream-dark',
              )}
            >
              {dia}
              {tiene && (
                <span
                  aria-hidden
                  className={clsx(
                    'mt-0.5 flex gap-0.5',
                    seleccionado ? 'text-white' : esHoy ? 'text-gold' : 'text-primary',
                  )}
                >
                  {Array.from({ length: Math.min(cumples.length, 3) }, (_, k) => (
                    <span key={k} className="size-1 rounded-full bg-current" />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

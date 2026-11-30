import { Badge, Avatar } from './ui'
import { formatearDiaMes } from '../lib/format'
import type { Cumple } from '../lib/birthdays'

export function BirthdayRow({ cumple, mostrarAnio = false }: { cumple: Cumple; mostrarAnio?: boolean }) {
  const { persona, diasRestantes, proximaOcurrencia } = cumple
  const esHoy = diasRestantes === 0
  const esProximo = diasRestantes === 1

  const tono = esHoy ? 'gold' : esProximo ? 'primary' : 'neutral'
  const etiqueta = esHoy ? 'Hoy' : esProximo ? 'Mañana' : `En ${diasRestantes} días`

  return (
    <li
      className={
        esHoy
          ? 'flex items-center gap-3 rounded-xl border border-gold/30 bg-gold-tint/40 px-3 py-2.5'
          : 'flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-cream/80'
      }
    >
      <Avatar id={persona.id} nombres={persona.nombres} apellidos={persona.apellidos} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">
          {persona.nombres} {persona.apellidos}
        </p>
        <p className="text-xs text-ink-muted">
          {formatearDiaMes(persona.dia, persona.mes)}
          {mostrarAnio && ` · ${proximaOcurrencia.y}`}
        </p>
      </div>
      <Badge tone={tono}>{etiqueta}</Badge>
    </li>
  )
}

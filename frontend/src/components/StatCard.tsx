import { Cake, CalendarClock, PartyPopper, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Card } from './ui'

interface Props {
  titulo: string
  valor: number
  icono: LucideIcon
  detalle?: string
  destacado?: boolean
}

export function StatCard({ titulo, valor, icono: Icon, detalle, destacado = false }: Props) {
  return (
    <Card className={destacado ? 'border-primary/20 bg-primary-tint/40' : undefined}>
      <div className="flex items-start justify-between gap-3 p-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-ink-muted uppercase">{titulo}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-ink">{valor}</p>
          {detalle && <p className="mt-1 text-xs text-ink-muted">{detalle}</p>}
        </div>
        <span
          className={
            destacado
              ? 'flex size-10 items-center justify-center rounded-xl bg-primary text-white'
              : 'flex size-10 items-center justify-center rounded-xl bg-cream-dark text-primary'
          }
        >
          <Icon className="size-5" aria-hidden />
        </span>
      </div>
    </Card>
  )
}

export const ICONOS_METRICA = { hoy: PartyPopper, semana: CalendarClock, mes: Cake, total: Users } as const

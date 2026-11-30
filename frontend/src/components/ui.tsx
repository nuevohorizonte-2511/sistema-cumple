import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { AlertTriangle, Inbox, RefreshCw, type LucideIcon } from 'lucide-react'
import { colorAvatar, iniciales } from '../lib/format'

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article'
}) {
  return (
    <Tag className={clsx('rounded-2xl border border-line/70 bg-surface shadow-[var(--shadow-soft)]', className)}>
      {children}
    </Tag>
  )
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type Variante = 'primary' | 'outline' | 'ghost' | 'danger'

const VARIANTES: Record<Variante, string> = {
  primary: 'bg-primary text-white hover:bg-primary-soft active:scale-[0.99]',
  outline: 'border border-line bg-surface text-ink hover:border-primary/40 hover:bg-primary-tint/40',
  ghost: 'text-ink-soft hover:bg-primary-tint/50 hover:text-primary',
  danger: 'border border-danger/30 bg-danger-tint text-danger hover:bg-danger/10',
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variante
  size?: 'sm' | 'md'
  icon?: LucideIcon
}) {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm',
        VARIANTES[variant],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden />}
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

type Tono = 'neutral' | 'primary' | 'gold' | 'success' | 'danger'

const TONOS: Record<Tono, string> = {
  neutral: 'bg-cream-dark text-ink-soft',
  primary: 'bg-primary-tint text-primary',
  gold: 'bg-gold-tint text-[#8a6d12]',
  success: 'bg-success-tint text-success',
  danger: 'bg-danger-tint text-danger',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tono; children: ReactNode }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        TONOS[tone],
      )}
    >
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

export function Avatar({
  id,
  nombres,
  apellidos,
  size = 'md',
}: {
  id: string
  nombres: string
  apellidos: string
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <span
      aria-hidden
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        colorAvatar(id),
        size === 'sm' && 'size-8 text-xs',
        size === 'md' && 'size-10 text-sm',
        size === 'lg' && 'size-14 text-lg',
      )}
    >
      {iniciales(nombres, apellidos)}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Estados                                                             */
/* ------------------------------------------------------------------ */

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-lg bg-cream-dark', className)} aria-hidden />
}

export function SkeletonLista({ filas = 4 }: { filas?: number }) {
  return (
    <div className="space-y-3 p-5" aria-label="Cargando" role="status">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/5" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
}: {
  title: string
  description: string
  icon?: LucideIcon
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-primary-tint text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-ink-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ mensaje, onRetry }: { mensaje: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-danger-tint text-danger">
        <AlertTriangle className="size-6" aria-hidden />
      </span>
      <h3 className="text-base font-semibold text-ink">No se pudieron cargar los datos</h3>
      <p className="mt-1.5 max-w-sm text-sm text-ink-muted">{mensaje}</p>
      {onRetry && (
        <Button variant="outline" icon={RefreshCw} className="mt-5" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}

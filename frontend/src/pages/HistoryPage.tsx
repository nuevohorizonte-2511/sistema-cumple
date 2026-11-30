import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import clsx from 'clsx'
import { CheckCircle2, Eye, History, Loader2, Mail, Send, X, XCircle } from 'lucide-react'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatearFechaHora } from '../lib/format'
import { useHistory, usePreview } from '../lib/queries'
import type { ResultadoEnvio } from '../lib/types'

const FILTROS: Array<{ id: '' | ResultadoEnvio; label: string }> = [
  { id: '', label: 'Todos' },
  { id: 'ENVIADO', label: 'Enviados' },
  { id: 'ERROR', label: 'Errores' },
  { id: 'OMITIDO_DUPLICADO', label: 'Omitidos' },
]

function tonoResultado(r: ResultadoEnvio) {
  if (r === 'ENVIADO') return 'success' as const
  if (r === 'ERROR') return 'danger' as const
  return 'neutral' as const
}

function etiquetaResultado(r: ResultadoEnvio): string {
  switch (r) {
    case 'ENVIADO':
      return 'Enviado'
    case 'ERROR':
      return 'Error'
    case 'OMITIDO_DUPLICADO':
      return 'Omitido (duplicado)'
    case 'OMITIDO_SIN_CONTENIDO':
      return 'Omitido (sin contenido)'
  }
}

export function HistoryPage() {
  const { sesion } = useAuth()
  const [filtro, setFiltro] = useState<'' | ResultadoEnvio>('')
  const [previewAbierto, setPreviewAbierto] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  const historial = useHistory(filtro)
  const preview = usePreview(previewAbierto)

  const prueba = useMutation({
    mutationFn: () => api.sendTest(sesion?.token ?? ''),
    onSuccess: (datos) => {
      setAviso({ tipo: 'ok', texto: `Correo de prueba enviado a ${datos.enviadoA.join(', ')}` })
      void historial.refetch()
    },
    onError: (error) => {
      setAviso({
        tipo: 'error',
        texto: error instanceof ApiError ? error.message : 'No se pudo enviar el correo de prueba.',
      })
    },
  })

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Historial de notificaciones</h1>
          <p className="mt-1 text-sm text-ink-muted">Registro de los resúmenes enviados por correo.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" icon={Eye} onClick={() => setPreviewAbierto(true)}>
            Vista previa
          </Button>
          <Button icon={Send} onClick={() => prueba.mutate()} disabled={prueba.isPending}>
            {prueba.isPending ? 'Enviando…' : 'Enviar prueba'}
          </Button>
        </div>
      </header>

      {aviso && (
        <div
          role="status"
          className={clsx(
            'flex items-start gap-2 rounded-xl px-4 py-3 text-sm',
            aviso.tipo === 'ok' ? 'bg-success-tint text-success' : 'bg-danger-tint text-danger',
          )}
        >
          {aviso.tipo === 'ok' ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          <span className="flex-1">{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap gap-1.5 border-b border-line/60 p-4">
          {FILTROS.map(({ id, label }) => (
            <button
              key={id || 'todos'}
              type="button"
              onClick={() => setFiltro(id)}
              aria-pressed={filtro === id}
              className={clsx(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition',
                filtro === id ? 'bg-primary text-white' : 'bg-cream-dark/60 text-ink-soft hover:text-primary',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {historial.isPending ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : historial.isError ? (
          <ErrorState
            mensaje={
              historial.error instanceof ApiError ? historial.error.message : 'No se pudo cargar el historial.'
            }
            onRetry={() => void historial.refetch()}
          />
        ) : historial.data.registros.length === 0 ? (
          <EmptyState
            icon={History}
            title="Sin registros"
            description="Todavía no se ha enviado ningún resumen con estos filtros."
          />
        ) : (
          <ul className="divide-y divide-line/60">
            {historial.data.registros.map((r) => (
              <li key={`${r.notificationId}-${r.fechaHoraUTC}`} className="flex flex-col gap-2 px-4 py-3.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone={tonoResultado(r.resultado)}>{etiquetaResultado(r.resultado)}</Badge>
                    <Badge tone="neutral">{r.tipo === 'PRUEBA' ? 'Prueba' : 'Resumen'}</Badge>
                  </div>
                  <span className="text-xs tabular-nums text-ink-muted">{formatearFechaHora(r.fechaHoraUTC)}</span>
                </div>
                <p className="text-sm text-ink">
                  Período {r.periodoDesde} → {r.periodoHasta}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <Mail className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{r.destinatarios}</span>
                </p>
                {r.detalle && <p className="text-xs text-ink-muted">{r.detalle}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-center text-[11px] text-ink-muted">
        El historial es de solo lectura y se conserva para auditoría.
      </p>

      {/* Vista previa del correo */}
      {previewAbierto && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewAbierto(false)
          }}
        >
          <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-surface shadow-[var(--shadow-lift)]">
            <div className="flex items-center justify-between border-b border-line/60 px-5 py-3">
              <div className="min-w-0">
                <h2 id="titulo-preview" className="text-sm font-semibold text-ink">
                  Vista previa del correo
                </h2>
                {preview.data && (
                  <p className="truncate text-xs text-ink-muted">
                    {preview.data.periodo.desde} → {preview.data.periodo.hasta}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewAbierto(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-dark hover:text-ink"
                aria-label="Cerrar vista previa"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-cream p-4">
              {preview.isPending ? (
                <div className="flex items-center justify-center py-20 text-ink-muted">
                  <Loader2 className="size-5 animate-spin" aria-hidden />
                </div>
              ) : preview.isError ? (
                <p className="py-10 text-center text-sm text-danger">
                  {preview.error instanceof ApiError ? preview.error.message : 'No se pudo generar la vista previa.'}
                </p>
              ) : (
                <iframe
                  title="Contenido del correo"
                  srcDoc={preview.data.html}
                  sandbox=""
                  className="h-[60dvh] w-full rounded-xl border border-line bg-white"
                />
              )}
            </div>

            {preview.data && (
              <div className="border-t border-line/60 px-5 py-3">
                <p className="text-xs text-ink-muted">
                  <strong className="font-medium text-ink-soft">Asunto:</strong> {preview.data.asunto}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  <strong className="font-medium text-ink-soft">Destinatarios:</strong>{' '}
                  {preview.data.destinatarios.join(', ')}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

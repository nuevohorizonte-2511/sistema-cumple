import { useMemo } from 'react'
import { calcularCumples, parseFechaCivil, type Cumple, type FechaCivil } from './birthdays'
import { useBirthdays, useConfig } from './queries'

/**
 * Datos de cumpleaños ya calculados y ordenados.
 * La fecha "hoy" viene del servidor (America/Lima), no del reloj del navegador.
 */
export function useCumples() {
  const birthdays = useBirthdays()
  const config = useConfig()

  const serverToday = birthdays.data?.serverToday
  const regla = config.data?.regla29Febrero ?? '28_FEB'

  const hoy: FechaCivil | null = useMemo(
    () => (serverToday ? parseFechaCivil(serverToday) : null),
    [serverToday],
  )

  const cumples: Cumple[] = useMemo(() => {
    if (!birthdays.data || !hoy) return []
    return calcularCumples(birthdays.data.personas, hoy, regla)
  }, [birthdays.data, hoy, regla])

  return {
    cumples,
    hoy,
    config: config.data,
    filasIgnoradas: birthdays.data?.filasIgnoradas ?? 0,
    actualizadoEn: birthdays.dataUpdatedAt,
    cargando: birthdays.isPending || config.isPending,
    error: birthdays.error ?? config.error,
    refrescar: () => {
      void birthdays.refetch()
      void config.refetch()
    },
  }
}

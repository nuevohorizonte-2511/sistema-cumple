/**
 * Lógica pura de cumpleaños.
 *
 * Reglas de diseño:
 * - No se usa el reloj del sistema: todas las funciones reciben `hoy` explícito.
 *   Así el cálculo es determinista y coincide con la fecha de Lima que envía el backend.
 * - Las fechas se manejan como componentes civiles (año, mes, día) y se comparan
 *   mediante números de día en UTC. Nunca se usan timestamps locales, por lo que
 *   no hay desplazamientos por zona horaria ni por horario de verano.
 */

export type Regla29Febrero = '28_FEB' | '01_MAR'

export interface FechaCivil {
  y: number
  m: number
  d: number
}

export interface Persona {
  id: string
  nombres: string
  apellidos: string
  /** Día de nacimiento (1-31) */
  dia: number
  /** Mes de nacimiento (1-12) */
  mes: number
}

export interface Cumple {
  persona: Persona
  proximaOcurrencia: FechaCivil
  diasRestantes: number
}

export interface Metricas {
  hoy: number
  proximos7: number
  esteMes: number
  registradas: number
}

const MS_POR_DIA = 86_400_000

/* ------------------------------------------------------------------ */
/* Utilidades de fecha civil                                           */
/* ------------------------------------------------------------------ */

export function esBisiesto(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function diasEnMes(y: number, m: number): number {
  const dias = [31, esBisiesto(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return dias[m - 1] ?? 0
}

/** Convierte una fecha civil en un número de día absoluto (epoch UTC). */
export function toDayNumber(f: FechaCivil): number {
  return Math.floor(Date.UTC(f.y, f.m - 1, f.d) / MS_POR_DIA)
}

export function fromDayNumber(n: number): FechaCivil {
  const date = new Date(n * MS_POR_DIA)
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() }
}

/** Parsea `yyyy-MM-dd` sin pasar por `new Date(string)` (que interpreta UTC). */
export function parseFechaCivil(iso: string): FechaCivil {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!match) throw new Error(`Fecha inválida: ${iso}`)
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) }
}

export function formatFechaCivil(f: FechaCivil): string {
  return `${String(f.y).padStart(4, '0')}-${String(f.m).padStart(2, '0')}-${String(f.d).padStart(2, '0')}`
}

export function sumarDias(f: FechaCivil, dias: number): FechaCivil {
  return fromDayNumber(toDayNumber(f) + dias)
}

export function diferenciaEnDias(desde: FechaCivil, hasta: FechaCivil): number {
  return toDayNumber(hasta) - toDayNumber(desde)
}

export function compararFechas(a: FechaCivil, b: FechaCivil): number {
  return toDayNumber(a) - toDayNumber(b)
}

/* ------------------------------------------------------------------ */
/* Regla del 29 de febrero                                             */
/* ------------------------------------------------------------------ */

/**
 * Construye la fecha de cumpleaños de un año concreto, aplicando la regla
 * del 29 de febrero cuando el año no es bisiesto.
 */
export function ajustarFecha(
  y: number,
  mes: number,
  dia: number,
  regla: Regla29Febrero = '28_FEB',
): FechaCivil {
  if (mes === 2 && dia === 29 && !esBisiesto(y)) {
    return regla === '01_MAR' ? { y, m: 3, d: 1 } : { y, m: 2, d: 28 }
  }
  return { y, m: mes, d: dia }
}

/* ------------------------------------------------------------------ */
/* Cálculo principal                                                   */
/* ------------------------------------------------------------------ */

/**
 * Próxima ocurrencia del cumpleaños a partir de `hoy`.
 * Si la fecha de este año ya pasó, se usa la del año siguiente.
 * Si la fecha coincide con hoy, devuelve hoy (0 días), no el año siguiente.
 */
export function proximaOcurrencia(
  persona: Pick<Persona, 'dia' | 'mes'>,
  hoy: FechaCivil,
  regla: Regla29Febrero = '28_FEB',
): FechaCivil {
  const candidata = ajustarFecha(hoy.y, persona.mes, persona.dia, regla)
  if (toDayNumber(candidata) < toDayNumber(hoy)) {
    return ajustarFecha(hoy.y + 1, persona.mes, persona.dia, regla)
  }
  return candidata
}

export function compararPersonas(a: Persona, b: Persona): number {
  const apellidos = a.apellidos.localeCompare(b.apellidos, 'es', { sensitivity: 'base' })
  if (apellidos !== 0) return apellidos
  return a.nombres.localeCompare(b.nombres, 'es', { sensitivity: 'base' })
}

/** Calcula y ordena los cumpleaños por próxima ocurrencia ascendente. */
export function calcularCumples(
  personas: Persona[],
  hoy: FechaCivil,
  regla: Regla29Febrero = '28_FEB',
): Cumple[] {
  return personas
    .map<Cumple>((persona) => {
      const ocurrencia = proximaOcurrencia(persona, hoy, regla)
      return {
        persona,
        proximaOcurrencia: ocurrencia,
        diasRestantes: diferenciaEnDias(hoy, ocurrencia),
      }
    })
    .sort((a, b) => {
      if (a.diasRestantes !== b.diasRestantes) return a.diasRestantes - b.diasRestantes
      return compararPersonas(a.persona, b.persona)
    })
}

/* ------------------------------------------------------------------ */
/* Validación                                                          */
/* ------------------------------------------------------------------ */

export function esCumpleValido(dia: number, mes: number): boolean {
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return false
  if (!Number.isInteger(dia) || dia < 1) return false
  // Febrero admite 29 siempre: es una fecha de nacimiento legítima.
  const maximo = mes === 2 ? 29 : diasEnMes(2001, mes)
  return dia <= maximo
}

export interface PersonaInvalida {
  id: string
  motivo: string
}

/**
 * Filtra registros utilizables y devuelve los descartados con su motivo.
 * No expone datos personales en el motivo.
 */
export function filtrarPersonasValidas(
  registros: Array<Persona & { estado?: string }>,
  anioActual: number,
): { validas: Persona[]; invalidas: PersonaInvalida[] } {
  const validas: Persona[] = []
  const invalidas: PersonaInvalida[] = []

  for (const r of registros) {
    if (r.estado !== undefined && r.estado.trim().toLowerCase() !== 'activo') {
      invalidas.push({ id: r.id, motivo: 'Estado no activo' })
      continue
    }
    if (!r.nombres?.trim() || !r.apellidos?.trim()) {
      invalidas.push({ id: r.id, motivo: 'Nombre o apellido vacío' })
      continue
    }
    if (!esCumpleValido(r.dia, r.mes)) {
      invalidas.push({ id: r.id, motivo: 'Fecha de nacimiento inválida' })
      continue
    }
    if (r.dia === 29 && r.mes === 2) {
      // Válido: la regla de año no bisiesto se aplica al calcular la ocurrencia.
      void anioActual
    }
    validas.push({ id: r.id, nombres: r.nombres.trim(), apellidos: r.apellidos.trim(), dia: r.dia, mes: r.mes })
  }

  return { validas, invalidas }
}

/* ------------------------------------------------------------------ */
/* Métricas y etiquetas                                                */
/* ------------------------------------------------------------------ */

export function calcularMetricas(cumples: Cumple[], hoy: FechaCivil): Metricas {
  return {
    hoy: cumples.filter((c) => c.diasRestantes === 0).length,
    proximos7: cumples.filter((c) => c.diasRestantes >= 0 && c.diasRestantes <= 7).length,
    esteMes: cumples.filter((c) => c.persona.mes === hoy.m).length,
    registradas: cumples.length,
  }
}

export function etiquetaProximidad(dias: number): string {
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Mañana'
  return `En ${dias} días`
}

export function proximos(cumples: Cumple[], dias: number): Cumple[] {
  return cumples.filter((c) => c.diasRestantes >= 0 && c.diasRestantes <= dias)
}

/* ------------------------------------------------------------------ */
/* Búsqueda                                                            */
/* ------------------------------------------------------------------ */

/** Normaliza para búsqueda: sin tildes, sin mayúsculas, sin espacios extra. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function coincideBusqueda(persona: Persona, consulta: string): boolean {
  const q = normalizarTexto(consulta)
  if (!q) return true
  const nombreCompleto = normalizarTexto(`${persona.nombres} ${persona.apellidos}`)
  return q.split(' ').every((parte) => nombreCompleto.includes(parte))
}

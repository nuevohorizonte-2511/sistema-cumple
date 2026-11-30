export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const

export const DIAS_SEMANA = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'] as const

export function nombreMes(mes: number): string {
  return MESES[mes - 1] ?? ''
}

/** "12 de marzo" */
export function formatearDiaMes(dia: number, mes: number): string {
  return `${dia} de ${nombreMes(mes)}`
}

/** "12 mar" */
export function formatearDiaMesCorto(dia: number, mes: number): string {
  return `${dia} ${MESES_CORTOS[mes - 1] ?? ''}`
}

/** "domingo, 30 de noviembre de 2026" */
export function formatearFechaLarga(fecha: Date, timeZone = 'America/Lima'): string {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(fecha)
}

/** Igual que `formatearFechaLarga` pero desde componentes civiles, sin zona horaria. */
export function formatearFechaLargaCivil(f: { y: number; m: number; d: number }): string {
  const fecha = new Date(Date.UTC(f.y, f.m - 1, f.d, 12))
  const texto = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(fecha)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** "Lunes" a partir de un nombre de día en mayúsculas. */
export function capitalizarDia(dia: string): string {
  const limpio = dia.trim().toLowerCase()
  return limpio.charAt(0).toUpperCase() + limpio.slice(1)
}

/** "30/11/2026, 08:05" en la zona indicada */
export function formatearFechaHora(iso: string, timeZone = 'America/Lima'): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('es-PE', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/** Fecha de hoy (yyyy-MM-dd) en la zona indicada. */
export function hoyISO(timeZone = 'America/Lima'): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  return partes
}

export function iniciales(nombres: string, apellidos: string): string {
  const a = nombres.trim().charAt(0)
  const b = apellidos.trim().charAt(0)
  return `${a}${b}`.toUpperCase() || '?'
}

const PALETA_AVATAR = [
  'bg-primary-tint text-primary',
  'bg-gold-tint text-[#8a6d12]',
  'bg-success-tint text-success',
  'bg-[#f2e8f7] text-[#6b3f8f]',
  'bg-[#fdeee4] text-[#9a5223]',
  'bg-[#e6f0fa] text-[#2b5a85]',
] as const

/** Color de avatar estable a partir del id. */
export function colorAvatar(id: string): string {
  let suma = 0
  for (let i = 0; i < id.length; i += 1) suma += id.charCodeAt(i)
  return PALETA_AVATAR[suma % PALETA_AVATAR.length] ?? PALETA_AVATAR[0]
}

export interface PersonaDTO {
  id: string
  nombres: string
  apellidos: string
  dia: number
  mes: number
}

export interface BirthdaysData {
  personas: PersonaDTO[]
  totalActivos: number
  filasIgnoradas: number
  /** Fecha de hoy en America/Lima según el servidor (yyyy-MM-dd). */
  serverToday: string
}

export type Frecuencia = 'SEMANAL' | 'QUINCENAL' | 'MENSUAL'

export interface ConfigData {
  nombreIglesia: string
  destinatarios: string[]
  frecuencia: Frecuencia
  diaEnvio: string
  diasAnticipacion: number
  diasRangoLista: number
  regla29Febrero: '28_FEB' | '01_MAR'
  enviarSiSinCumpleanos: boolean
}

export type ResultadoEnvio = 'ENVIADO' | 'ERROR' | 'OMITIDO_DUPLICADO' | 'OMITIDO_SIN_CONTENIDO'

export interface HistorialDTO {
  notificationId: string
  fechaHoraUTC: string
  fechaLocal: string
  tipo: 'RESUMEN' | 'PRUEBA'
  periodoDesde: string
  periodoHasta: string
  destinatarios: string
  resultado: ResultadoEnvio
  detalle: string
}

export interface HistoryData {
  registros: HistorialDTO[]
  total: number
}

export interface PreviewData {
  asunto: string
  html: string
  periodo: { desde: string; hasta: string }
  destinatarios: string[]
  cumpleanos: PersonaDTO[]
}

export interface StatusData {
  ultimaEjecucion: { fechaHora: string; resultado: string } | null
  ultimoEnvio: string | null
  proximoEnvio: string
  erroresRecientes: Array<{ fechaHora: string; detalle: string }>
  filasIgnoradas: number
}

export interface LoginData {
  token: string
  expiraEn: number
  usuario: { nombre: string; rol: string }
}

export interface Meta {
  serverTime: string
  serverToday: string
}

export interface ApiEnvelope<T> {
  ok: boolean
  data?: T
  error?: { code: string; message: string }
  meta?: Meta
}

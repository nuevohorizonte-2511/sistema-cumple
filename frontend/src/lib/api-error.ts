/** Error de aplicación devuelto por la API o por el backend simulado. */
export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }

  /** Sesión ausente, inválida o caducada: la UI debe volver al login. */
  get esDeSesion(): boolean {
    return this.code === 'NO_AUTORIZADO' || this.code === 'SESION_EXPIRADA'
  }
}

const MENSAJES: Record<string, string> = {
  PARAMETRO_INVALIDO: 'La solicitud no es válida. Recarga la página e inténtalo de nuevo.',
  CREDENCIALES_INVALIDAS: 'Usuario o contraseña incorrectos.',
  BLOQUEADO_TEMPORALMENTE: 'Demasiados intentos fallidos. Espera 15 minutos.',
  NO_AUTORIZADO: 'Tu sesión no es válida. Vuelve a iniciar sesión.',
  SESION_EXPIRADA: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  ERROR_LECTURA_HOJA: 'No se pudo leer la hoja de cumpleaños. Inténtalo de nuevo.',
  ERROR_ENVIO_CORREO: 'No se pudo enviar el correo.',
  CUOTA_EXCEDIDA: 'Se alcanzó el límite de correos del día. Se reintentará mañana.',
  ERROR_INTERNO: 'Ocurrió un error en el servidor. Inténtalo de nuevo.',
}

/** Mensaje entendible para el usuario, sin filtrar detalles técnicos. */
export function mensajeDe(codigo: string, original?: string): string {
  return MENSAJES[codigo] ?? original ?? 'Ocurrió un error inesperado.'
}

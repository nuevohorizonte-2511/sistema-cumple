import { formatFechaCivil, parseFechaCivil, sumarDias } from './birthdays'
import { hoyISO } from './format'
import { ApiError } from './api-error'
import type {
  BirthdaysData,
  ConfigData,
  HistoryData,
  LoginData,
  PersonaDTO,
  PreviewData,
  StatusData,
} from './types'

/**
 * Backend simulado para desarrollo y demostración.
 * No envía correos ni escribe nada. La UI muestra el aviso "Datos de demostración".
 */

const DEMO_USUARIO = 'admin'
const DEMO_PASSWORD = 'nuevohorizonte'
const DEMO_TOKEN = 'demo-token'
const TTL_MS = 12 * 60 * 60 * 1000

const NOMBRES: ReadonlyArray<readonly [string, string]> = [
  ['María Elena', 'Quispe Huamán'],
  ['José Antonio', 'Álvarez Ríos'],
  ['Rosa', 'Mendoza Ccahuana'],
  ['Daniel', 'Flores Paredes'],
  ['Ana Lucía', 'Torres Vilca'],
  ['Samuel', 'Huanca Apaza'],
  ['Rebeca', 'Cárdenas Loayza'],
  ['Esteban', 'Rojas Medina'],
  ['Ester', 'Chávez Salazar'],
  ['Luis Fernando', 'Gutiérrez Peña'],
  ['Débora', 'Ortiz Campos'],
  ['Josué', 'Ramos Ticona'],
  ['Ruth', 'Vargas Espinoza'],
  ['Pedro Pablo', 'Castillo Núñez'],
  ['Miriam', 'Soto Aguilar'],
  ['Elías', 'Palomino Vera'],
  ['Noemí', 'Cabrera Lazo'],
  ['Abraham', 'Zapata Cáceres'],
  ['Sara', 'Ibáñez Fuentes'],
  ['Isaac', 'Mamani Choque'],
  ['Lidia', 'Ríos Beltrán'],
  ['Caleb', 'Aguirre Montoya'],
  ['Abigail', 'Navarro Solís'],
  ['Felipe', 'Cruz Andrade'],
  ['Graciela', 'Bautista León'],
  ['Timoteo', 'Reyes Villalba'],
]

const FIJOS: ReadonlyArray<readonly [number, number]> = [
  [5, 1],
  [18, 2],
  [9, 3],
  [23, 4],
  [14, 5],
  [2, 6],
  [27, 7],
  [11, 8],
  [30, 9],
  [7, 10],
  [21, 12],
]

function hoyLima() {
  return parseFechaCivil(hoyISO())
}

function personasDemo(): PersonaDTO[] {
  const hoy = hoyLima()
  const relativos = [0, 0, 1, 3, 5, 6, 9, 13]

  return NOMBRES.map(([nombres, apellidos], i) => {
    const id = `BDAY-${String(i + 1).padStart(4, '0')}`
    const offset = relativos[i]
    if (offset !== undefined) {
      const f = sumarDias(hoy, offset)
      return { id, nombres, apellidos, dia: f.d, mes: f.m }
    }
    const fijo = FIJOS[(i - relativos.length) % FIJOS.length]
    if (!fijo) return { id, nombres, apellidos, dia: 1, mes: 1 }
    return { id, nombres, apellidos, dia: fijo[0], mes: fijo[1] }
  })
}

function configDemo(): ConfigData {
  return {
    nombreIglesia: 'IASD Nuevo Horizonte',
    destinatarios: ['responsable1@example.com', 'responsable2@example.com'],
    frecuencia: 'SEMANAL',
    diaEnvio: 'LUNES',
    diasAnticipacion: 14,
    diasRangoLista: 60,
    regla29Febrero: '28_FEB',
    enviarSiSinCumpleanos: false,
  }
}

function proximoLunes(desdeISO: string): string {
  const desde = parseFechaCivil(desdeISO)
  const dow = new Date(Date.UTC(desde.y, desde.m - 1, desde.d)).getUTCDay() // 0=dom
  const delta = dow === 1 ? 7 : (8 - dow) % 7 || 7
  return formatFechaCivil(sumarDias(desde, delta))
}

function historialDemo(): HistoryData {
  const hoy = hoyISO()
  const hoyCivil = parseFechaCivil(hoy)
  const registros = [0, 7, 14, 21, 28].map((semana, i) => {
    const fecha = formatFechaCivil(sumarDias(hoyCivil, -semana))
    const error = i === 3
    return {
      notificationId: `RESUMEN-${fecha}`,
      fechaHoraUTC: `${fecha}T13:05:12.000Z`,
      fechaLocal: fecha,
      tipo: 'RESUMEN' as const,
      periodoDesde: fecha,
      periodoHasta: formatFechaCivil(sumarDias(parseFechaCivil(fecha), 14)),
      destinatarios: 'responsable1@example.com, responsable2@example.com',
      resultado: error ? ('ERROR' as const) : ('ENVIADO' as const),
      detalle: error
        ? 'No se pudo completar el envío: servicio de correo no disponible.'
        : `${6 - i} cumpleaños incluidos.`,
    }
  })

  return { registros, total: registros.length }
}

function previewDemo(): PreviewData {
  const config = configDemo()
  const personas = personasDemo()
  const hoy = hoyISO()
  const hasta = formatFechaCivil(sumarDias(parseFechaCivil(hoy), config.diasAnticipacion))
  const filas = personas
    .slice(0, 6)
    .map(
      (p) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #e6ded2">${p.nombres} ${p.apellidos}</td><td style="padding:8px 12px;border-bottom:1px solid #e6ded2;text-align:right">${p.dia}/${p.mes}</td></tr>`,
    )
    .join('')

  return {
    asunto: `🎂 Cumpleaños próximos | ${config.nombreIglesia}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#faf7f2;padding:24px">
      <div style="background:#1f4e5f;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
        <h1 style="margin:0;font-size:20px">${config.nombreIglesia}</h1>
        <p style="margin:6px 0 0;font-size:13px;opacity:.85">Resumen de cumpleaños · ${hoy} al ${hasta}</p>
      </div>
      <div style="background:#fff;padding:20px 24px;border-radius:0 0 12px 12px">
        <table style="width:100%;border-collapse:collapse;font-size:14px;color:#12212b">${filas}</table>
        <p style="font-size:12px;color:#6b7c86;margin-top:20px">Correo automático. No respondas a este mensaje.</p>
      </div>
    </div>`,
    periodo: { desde: hoy, hasta },
    destinatarios: config.destinatarios,
    cumpleanos: personas.slice(0, 6),
  }
}

function statusDemo(): StatusData {
  const hoy = hoyISO()
  return {
    ultimaEjecucion: { fechaHora: `${hoy}T13:05:00.000Z`, resultado: 'OMITIDO (no es día de envío)' },
    ultimoEnvio: formatFechaCivil(sumarDias(parseFechaCivil(hoy), -7)),
    proximoEnvio: proximoLunes(hoy),
    erroresRecientes: [],
    filasIgnoradas: 0,
  }
}

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function requireToken(payload: Record<string, unknown>) {
  if (payload.token !== DEMO_TOKEN) {
    throw new ApiError('NO_AUTORIZADO', 'Sesión inválida o expirada')
  }
}

export async function handleMock<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  await esperar(220)

  switch (action) {
    case 'login': {
      if (payload.u !== DEMO_USUARIO || payload.p !== DEMO_PASSWORD) {
        throw new ApiError('CREDENCIALES_INVALIDAS', 'Usuario o contraseña incorrectos.')
      }
      const data: LoginData = {
        token: DEMO_TOKEN,
        expiraEn: Date.now() + TTL_MS,
        usuario: { nombre: 'Administrador (demo)', rol: 'admin' },
      }
      return data as T
    }

    case 'logout':
      return {} as T

    case 'refresh':
      requireToken(payload)
      return { actualizado: true } as T

    case 'birthdays': {
      requireToken(payload)
      const personas = personasDemo()
      const data: BirthdaysData = {
        personas,
        totalActivos: personas.length,
        filasIgnoradas: 0,
        serverToday: hoyISO(),
      }
      return data as T
    }

    case 'config': {
      requireToken(payload)
      return configDemo() as T
    }

    case 'history': {
      requireToken(payload)
      const data = historialDemo()
      const resultado = typeof payload.resultado === 'string' ? payload.resultado : ''
      const registros = resultado ? data.registros.filter((r) => r.resultado === resultado) : data.registros
      return { registros, total: registros.length } as T
    }

    case 'preview': {
      requireToken(payload)
      return previewDemo() as T
    }

    case 'sendTest': {
      requireToken(payload)
      throw new ApiError(
        'ERROR_ENVIO_CORREO',
        'Modo demostración: no se envían correos reales. Configura VITE_API_URL para probar el envío.',
      )
    }

    case 'status': {
      requireToken(payload)
      return statusDemo() as T
    }

    default:
      throw new ApiError('PARAMETRO_INVALIDO', `Acción desconocida: ${action}`)
  }
}

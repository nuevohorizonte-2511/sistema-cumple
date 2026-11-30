import { describe, expect, it } from 'vitest'
import {
  calcularCumples,
  calcularMetricas,
  compararPersonas,
  diasEnMes,
  diferenciaEnDias,
  esBisiesto,
  esCumpleValido,
  etiquetaProximidad,
  filtrarPersonasValidas,
  formatFechaCivil,
  fromDayNumber,
  normalizarTexto,
  parseFechaCivil,
  proximaOcurrencia,
  sumarDias,
  toDayNumber,
  type Persona,
} from './birthdays'

const p = (id: string, nombres: string, apellidos: string, dia: number, mes: number): Persona => ({
  id,
  nombres,
  apellidos,
  dia,
  mes,
})

const hoy = (iso: string) => parseFechaCivil(iso)

describe('utilidades de fecha civil', () => {
  it('detecta años bisiestos correctamente', () => {
    expect(esBisiesto(2024)).toBe(true)
    expect(esBisiesto(2025)).toBe(false)
    expect(esBisiesto(1900)).toBe(false) // divisible por 100 pero no por 400
    expect(esBisiesto(2000)).toBe(true) // divisible por 400
    expect(esBisiesto(2028)).toBe(true)
  })

  it('conoce los días de cada mes', () => {
    expect(diasEnMes(2024, 2)).toBe(29)
    expect(diasEnMes(2025, 2)).toBe(28)
    expect(diasEnMes(2025, 4)).toBe(30)
    expect(diasEnMes(2025, 12)).toBe(31)
  })

  it('convierte entre fecha civil y número de día sin pérdidas', () => {
    const f = { y: 2026, m: 11, d: 30 }
    expect(fromDayNumber(toDayNumber(f))).toEqual(f)
  })

  it('parsea y formatea yyyy-MM-dd', () => {
    expect(parseFechaCivil('2026-03-07')).toEqual({ y: 2026, m: 3, d: 7 })
    expect(formatFechaCivil({ y: 2026, m: 3, d: 7 })).toBe('2026-03-07')
    expect(() => parseFechaCivil('07/03/2026')).toThrow()
  })

  it('suma días cruzando fin de año', () => {
    expect(sumarDias({ y: 2026, m: 12, d: 31 }, 1)).toEqual({ y: 2027, m: 1, d: 1 })
    expect(diferenciaEnDias({ y: 2026, m: 12, d: 31 }, { y: 2027, m: 1, d: 1 })).toBe(1)
  })
})

describe('casos de aceptación de la especificación (§4.5)', () => {
  it('1. cumpleaños hoy => 0 días', () => {
    const [c] = calcularCumples([p('1', 'Ana', 'Pérez', 30, 11)], hoy('2026-11-30'))
    expect(c?.diasRestantes).toBe(0)
    expect(etiquetaProximidad(c!.diasRestantes)).toBe('Hoy')
  })

  it('2. cumpleaños mañana => 1 día', () => {
    const [c] = calcularCumples([p('1', 'Ana', 'Pérez', 1, 12)], hoy('2026-11-30'))
    expect(c?.diasRestantes).toBe(1)
    expect(etiquetaProximidad(c!.diasRestantes)).toBe('Mañana')
  })

  it('3. hoy 31/12 y cumpleaños 01/01 => 1 día (cruza el año)', () => {
    const [c] = calcularCumples([p('1', 'Ana', 'Pérez', 1, 1)], hoy('2026-12-31'))
    expect(c?.diasRestantes).toBe(1)
    expect(c?.proximaOcurrencia).toEqual({ y: 2027, m: 1, d: 1 })
  })

  it('4. hoy 01/01 y cumpleaños 31/12 => 364 días', () => {
    const [c] = calcularCumples([p('1', 'Ana', 'Pérez', 31, 12)], hoy('2026-01-01'))
    expect(c?.diasRestantes).toBe(364)
    expect(c?.proximaOcurrencia).toEqual({ y: 2026, m: 12, d: 31 })
  })

  it('5. dos personas el mismo día se ordenan por apellido', () => {
    const cumples = calcularCumples(
      [p('1', 'Zoe', 'Zamora', 5, 12), p('2', 'Ana', 'Álvarez', 5, 12), p('3', 'Beto', 'Bravo', 5, 12)],
      hoy('2026-11-30'),
    )
    expect(cumples.map((c) => c.persona.apellidos)).toEqual(['Álvarez', 'Bravo', 'Zamora'])
  })

  it('5b. con el mismo apellido se ordena por nombre', () => {
    const cumples = calcularCumples(
      [p('1', 'Zulema', 'Pérez', 5, 12), p('2', 'Ana', 'Pérez', 5, 12)],
      hoy('2026-11-30'),
    )
    expect(cumples.map((c) => c.persona.nombres)).toEqual(['Ana', 'Zulema'])
  })

  it('6. registro inactivo queda excluido', () => {
    const { validas, invalidas } = filtrarPersonasValidas(
      [
        { ...p('1', 'Ana', 'Pérez', 5, 12), estado: 'Activo' },
        { ...p('2', 'Luis', 'Gómez', 6, 12), estado: 'Inactivo' },
        { ...p('3', 'Eva', 'Ruiz', 7, 12), estado: '  activo  ' },
      ],
      2026,
    )
    expect(validas.map((v) => v.id)).toEqual(['1', '3'])
    expect(invalidas).toEqual([{ id: '2', motivo: 'Estado no activo' }])
  })

  it('7. fecha inválida o vacía queda excluida', () => {
    const { validas, invalidas } = filtrarPersonasValidas(
      [
        { ...p('1', 'Ana', 'Pérez', 32, 1), estado: 'Activo' },
        { ...p('2', 'Luis', 'Gómez', 0, 5), estado: 'Activo' },
        { ...p('3', 'Eva', 'Ruiz', 15, 13), estado: 'Activo' },
        { ...p('4', 'Sol', 'Díaz', 10, 6), estado: 'Activo' },
      ],
      2026,
    )
    expect(validas.map((v) => v.id)).toEqual(['4'])
    expect(invalidas).toHaveLength(3)
  })

  it('8. 29 de febrero en año bisiesto se celebra el 29', () => {
    const [c] = calcularCumples([p('1', 'Bisi', 'Esto', 29, 2)], hoy('2028-02-10'))
    expect(c?.proximaOcurrencia).toEqual({ y: 2028, m: 2, d: 29 })
    expect(c?.diasRestantes).toBe(19)
  })

  it('9. 29 de febrero en año no bisiesto se celebra el 28 (regla por defecto)', () => {
    const [c] = calcularCumples([p('1', 'Bisi', 'Esto', 29, 2)], hoy('2026-02-10'))
    expect(c?.proximaOcurrencia).toEqual({ y: 2026, m: 2, d: 28 })
    expect(c?.diasRestantes).toBe(18)
  })

  it('9b. 29 de febrero con regla 01_MAR', () => {
    const [c] = calcularCumples([p('1', 'Bisi', 'Esto', 29, 2)], hoy('2026-02-10'), '01_MAR')
    expect(c?.proximaOcurrencia).toEqual({ y: 2026, m: 3, d: 1 })
    expect(c?.diasRestantes).toBe(19)
  })

  it('9c. 29 de febrero ya pasado en año no bisiesto salta al año siguiente', () => {
    const [c] = calcularCumples([p('1', 'Bisi', 'Esto', 29, 2)], hoy('2026-03-01'))
    // 2026 no es bisiesto: la ocurrencia de 2026 fue el 28/02 (ya pasó).
    expect(c?.proximaOcurrencia).toEqual({ y: 2027, m: 2, d: 28 })
  })

  it('10. el cálculo usa la fecha de Lima recibida, no el reloj del sistema', () => {
    // Trigger a las 23:50 del 31/12 en Lima = 04:50 UTC del 01/01.
    // El backend envía serverToday=2026-12-31 y el resultado debe ser 1 día, no 0.
    const [c] = calcularCumples([p('1', 'Ana', 'Pérez', 1, 1)], hoy('2026-12-31'))
    expect(c?.diasRestantes).toBe(1)
  })

  it('11. en un año completo nadie queda fuera de 366 días', () => {
    const personas = Array.from({ length: 60 }, (_, i) =>
      p(String(i), `Persona${i}`, `Apellido${i}`, (i % 28) + 1, (i % 12) + 1),
    )
    const cumples = calcularCumples(personas, hoy('2028-01-01'))
    expect(cumples).toHaveLength(60)
    expect(Math.max(...cumples.map((c) => c.diasRestantes))).toBeLessThanOrEqual(366)
    expect(Math.min(...cumples.map((c) => c.diasRestantes))).toBeGreaterThanOrEqual(0)
  })
})

describe('proximaOcurrencia', () => {
  it('devuelve hoy mismo cuando el cumpleaños es hoy', () => {
    expect(proximaOcurrencia({ dia: 30, mes: 11 }, hoy('2026-11-30'))).toEqual({ y: 2026, m: 11, d: 30 })
  })

  it('avanza al año siguiente cuando la fecha ya pasó', () => {
    expect(proximaOcurrencia({ dia: 29, mes: 11 }, hoy('2026-11-30'))).toEqual({ y: 2027, m: 11, d: 29 })
  })
})

describe('validación de cumpleaños', () => {
  it('acepta el 29 de febrero siempre', () => {
    expect(esCumpleValido(29, 2)).toBe(true)
  })

  it('rechaza el 30 de febrero y el 31 de abril', () => {
    expect(esCumpleValido(30, 2)).toBe(false)
    expect(esCumpleValido(31, 4)).toBe(false)
  })

  it('rechaza meses fuera de rango', () => {
    expect(esCumpleValido(1, 0)).toBe(false)
    expect(esCumpleValido(1, 13)).toBe(false)
  })
})

describe('métricas del dashboard', () => {
  const cumples = calcularCumples(
    [
      p('1', 'Ana', 'Pérez', 30, 11), // hoy
      p('2', 'Luis', 'Gómez', 3, 12), // +3
      p('3', 'Eva', 'Ruiz', 7, 12), // +7
      p('4', 'Sol', 'Díaz', 8, 12), // +8
      p('5', 'Iris', 'Mora', 20, 11), // el mes ya pasó -> +355
    ],
    hoy('2026-11-30'),
  )

  it('cuenta correctamente las cuatro tarjetas', () => {
    const m = calcularMetricas(cumples, hoy('2026-11-30'))
    expect(m.hoy).toBe(1)
    expect(m.proximos7).toBe(3) // 0, +3 y +7
    expect(m.esteMes).toBe(2) // 30/11 y 20/11 (el de hoy sí cuenta)
    expect(m.registradas).toBe(5)
  })

  it('las tarjetas no son mutuamente excluyentes', () => {
    const m = calcularMetricas(cumples, hoy('2026-11-30'))
    expect(m.hoy + m.proximos7).toBeGreaterThan(m.proximos7)
  })
})

describe('etiquetas y orden', () => {
  it('genera etiquetas de proximidad', () => {
    expect(etiquetaProximidad(0)).toBe('Hoy')
    expect(etiquetaProximidad(1)).toBe('Mañana')
    expect(etiquetaProximidad(2)).toBe('En 2 días')
    expect(etiquetaProximidad(30)).toBe('En 30 días')
  })

  it('ordena por apellido y luego nombre', () => {
    const lista = [p('1', 'Beto', 'Ruiz', 1, 1), p('2', 'Ana', 'Ruiz', 1, 1), p('3', 'Zoe', 'Arias', 1, 1)]
    expect(lista.sort(compararPersonas).map((x) => x.nombres)).toEqual(['Zoe', 'Ana', 'Beto'])
  })
})

describe('búsqueda', () => {
  it('ignora tildes y mayúsculas', () => {
    expect(normalizarTexto('  José   ÁLVAREZ ')).toBe('jose alvarez')
    expect(normalizarTexto('Peña')).toBe('pena')
  })

  it('encuentra por nombre parcial y por apellido', () => {
    const persona = p('1', 'José', 'Álvarez', 1, 1)
    expect(normalizarTexto(`${persona.nombres} ${persona.apellidos}`).includes('jose')).toBe(true)
    expect(normalizarTexto(`${persona.nombres} ${persona.apellidos}`).includes('alvarez')).toBe(true)
  })
})

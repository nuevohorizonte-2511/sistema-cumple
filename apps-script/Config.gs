/**
 * Config.gs — Lectura de la pestaña "Configuración".
 *
 * La configuración es de solo lectura desde la web: se edita en la hoja.
 * Se cachea 5 minutos para no golpear la hoja en cada petición.
 */

var CACHE_CONFIG = 'config_v1';
var CACHE_CUMPLEANOS = 'cumpleanos_v1';
var CACHE_TTL_SEG = 300;

var DIAS_SEMANA = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];

function leerConfiguracion_() {
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(CACHE_CONFIG);
  if (guardado) {
    try {
      return JSON.parse(guardado);
    } catch (e) {
      // Caché corrupta: se recalcula.
    }
  }

  var hoja = hojaObligatoria_('Configuración');
  var valores = hoja.getDataRange().getValues();
  var mapa = {};

  for (var i = 1; i < valores.length; i++) {
    var clave = String(valores[i][0] || '').trim();
    if (!clave) continue;
    mapa[clave.toUpperCase()] = valores[i][1];
  }

  var nombreIglesia = String(mapa.NOMBRE_IGLESIA || 'IASD Nuevo Horizonte').trim();

  var config = {
    nombreIglesia: nombreIglesia,
    destinatarios: dedupeEmails_([mapa.EMAIL_RESPONSABLE_1, mapa.EMAIL_RESPONSABLE_2]),
    frecuencia: normalizarFrecuencia_(mapa.FRECUENCIA_ENVIO),
    diaEnvio: normalizarDiaSemana_(mapa.DIA_ENVIO),
    diaMesEnvio: acotar_(Number(mapa.DIA_MES_ENVIO || 1), 1, 28),
    diasAnticipacion: acotar_(Number(mapa.DIAS_ANTICIPACION || 14), 0, 120),
    diasRangoLista: acotar_(Number(mapa.DIAS_RANGO_LISTA || 60), 7, 366),
    avisoDiaCumpleanos: boolConfig_(mapa.AVISO_DIA_CUMPLEANOS, true),
    avisoAnticipado: boolConfig_(mapa.AVISO_ANTICIPADO, true),
    enviarSiSinCumpleanos: boolConfig_(mapa.ENVIAR_SI_SIN_CUMPLEANOS, false),
    asuntoCorreo: String(mapa.ASUNTO_CORREO || '').trim() || '🎂 Cumpleaños próximos | ' + nombreIglesia,
    regla29Febrero: String(mapa.REGLA_29_FEBRERO || '').trim().toUpperCase() === '01_MAR' ? '01_MAR' : '28_FEB',
  };

  try {
    cache.put(CACHE_CONFIG, JSON.stringify(config), CACHE_TTL_SEG);
  } catch (e) {
    // Si la caché falla, no es crítico.
  }

  return config;
}

function acotar_(valor, minimo, maximo) {
  if (!isFinite(valor)) return minimo;
  return Math.min(maximo, Math.max(minimo, valor));
}

function normalizarFrecuencia_(valor) {
  var v = normalizar_(valor).toUpperCase();
  if (v === 'QUINCENAL') return 'QUINCENAL';
  if (v === 'MENSUAL') return 'MENSUAL';
  return 'SEMANAL';
}

function normalizarDiaSemana_(valor) {
  var v = normalizar_(valor).toUpperCase().replace(/[^A-Z]/g, '');
  for (var i = 0; i < DIAS_SEMANA.length; i++) {
    if (normalizar_(DIAS_SEMANA[i]).toUpperCase().replace(/[^A-Z]/g, '') === v) {
      return DIAS_SEMANA[i];
    }
  }
  return 'LUNES';
}

/** Subconjunto de la configuración que puede ver el frontend. */
function configPublica_() {
  var c = leerConfiguracion_();
  return {
    nombreIglesia: c.nombreIglesia,
    destinatarios: c.destinatarios,
    frecuencia: c.frecuencia,
    diaEnvio: c.diaEnvio,
    diasAnticipacion: c.diasAnticipacion,
    diasRangoLista: c.diasRangoLista,
    regla29Febrero: c.regla29Febrero,
    enviarSiSinCumpleanos: c.enviarSiSinCumpleanos,
  };
}

function invalidarCache_() {
  var cache = CacheService.getScriptCache();
  cache.remove(CACHE_CONFIG);
  cache.remove(CACHE_CUMPLEANOS);
}

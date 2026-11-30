/**
 * Utils.gs — Utilidades comunes.
 *
 * Principio de diseño: todas las fechas se manejan como componentes civiles
 * (año, mes, día) y se comparan con números de día en UTC. Así el resultado no
 * depende de la zona horaria del script ni del navegador.
 */

var TZ = 'America/Lima';
var MS_DIA = 86400000;

/* ------------------------------------------------------------------ */
/* Errores de aplicación                                               */
/* ------------------------------------------------------------------ */

/**
 * Crea un error con código de aplicación. Apps Script siempre responde 200,
 * así que el código viaja en el cuerpo de la respuesta.
 */
function apiError_(code, message) {
  var e = new Error(message || code);
  e.apiCode = code;
  return e;
}

function jsonOk_(data) {
  var hoy = hoyCivilLima_();
  var salida = ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      data: data,
      meta: {
        serverTime: new Date().toISOString(),
        serverToday: formatFechaCivil_(hoy),
      },
    }),
  );
  salida.setMimeType(ContentService.MimeType.JSON);
  return salida;
}

function jsonError_(code, message) {
  var hoy = hoyCivilLima_();
  var salida = ContentService.createTextOutput(
    JSON.stringify({
      ok: false,
      error: { code: code, message: message || code },
      meta: {
        serverTime: new Date().toISOString(),
        serverToday: formatFechaCivil_(hoy),
      },
    }),
  );
  salida.setMimeType(ContentService.MimeType.JSON);
  return salida;
}

/* ------------------------------------------------------------------ */
/* Fechas civiles                                                      */
/* ------------------------------------------------------------------ */

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

/** Fecha de hoy en America/Lima, como componentes civiles. */
function hoyCivilLima_() {
  return parseFechaCivil_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'));
}

function parseFechaCivil_(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
  if (!m) throw apiError_('ERROR_INTERNO', 'Fecha inválida: ' + iso);
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

function formatFechaCivil_(f) {
  return f.y + '-' + pad2_(f.m) + '-' + pad2_(f.d);
}

function toDayNumber_(f) {
  return Math.floor(Date.UTC(f.y, f.m - 1, f.d) / MS_DIA);
}

function sumarDias_(f, dias) {
  var d = new Date((toDayNumber_(f) + dias) * MS_DIA);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

function esBisiesto_(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function diasEnMes_(y, m) {
  var dias = [31, esBisiesto_(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return dias[m - 1] || 0;
}

/** Aplica la regla del 29 de febrero cuando el año no es bisiesto. */
function ajustarFecha_(y, mes, dia, regla) {
  if (mes === 2 && dia === 29 && !esBisiesto_(y)) {
    return regla === '01_MAR' ? { y: y, m: 3, d: 1 } : { y: y, m: 2, d: 28 };
  }
  return { y: y, m: mes, d: dia };
}

function proximaOcurrencia_(persona, hoy, regla) {
  var candidata = ajustarFecha_(hoy.y, persona.mes, persona.dia, regla);
  if (toDayNumber_(candidata) < toDayNumber_(hoy)) {
    candidata = ajustarFecha_(hoy.y + 1, persona.mes, persona.dia, regla);
  }
  return candidata;
}

function diasHasta_(hoy, fecha) {
  return toDayNumber_(fecha) - toDayNumber_(hoy);
}

function esCumpleValido_(dia, mes) {
  if (!isFinite(mes) || mes < 1 || mes > 12) return false;
  if (!isFinite(dia) || dia < 1) return false;
  var maximo = mes === 2 ? 29 : diasEnMes_(2001, mes);
  return dia <= maximo;
}

/* ------------------------------------------------------------------ */
/* Texto y validación                                                  */
/* ------------------------------------------------------------------ */

function normalizar_(texto) {
  return String(texto === null || texto === undefined ? '' : texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function esEmailValido_(valor) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(valor || '').trim());
}

function dedupeEmails_(lista) {
  var vistos = {};
  var salida = [];
  for (var i = 0; i < lista.length; i++) {
    var email = String(lista[i] || '').trim();
    if (!email) continue;
    if (!esEmailValido_(email)) continue;
    var clave = email.toLowerCase();
    if (vistos[clave]) continue;
    vistos[clave] = true;
    salida.push(email);
  }
  return salida;
}

function boolConfig_(valor, porDefecto) {
  var v = normalizar_(valor);
  if (v === 'true' || v === 'si' || v === '1' || v === 'verdadero') return true;
  if (v === 'false' || v === 'no' || v === '0' || v === 'falso') return false;
  return porDefecto;
}

/**
 * Evita inyección de fórmulas al escribir en Sheets: un valor que empieza por
 * = + - @ se interpretaría como fórmula.
 */
function sanitizarHoja_(valor) {
  var s = valor === null || valor === undefined ? '' : String(valor);
  if (/^[=+\-@]/.test(s)) return "'" + s;
  return s;
}

function escaparHtml_(texto) {
  return String(texto === null || texto === undefined ? '' : texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ------------------------------------------------------------------ */
/* Propiedades del script                                              */
/* ------------------------------------------------------------------ */

function prop_(clave) {
  return PropertiesService.getScriptProperties().getProperty(clave);
}

function setProp_(clave, valor) {
  PropertiesService.getScriptProperties().setProperty(clave, String(valor));
}

function borrarProp_(clave) {
  PropertiesService.getScriptProperties().deleteProperty(clave);
}

/* ------------------------------------------------------------------ */
/* Hoja de cálculo                                                     */
/* ------------------------------------------------------------------ */

/**
 * Devuelve el spreadsheet.
 *
 * 1. Si existe SPREADSHEET_ID en las propiedades, se usa `openById`. Es la vía
 *    fiable, porque los triggers y el Web App se ejecutan sin una hoja abierta
 *    y `getActiveSpreadsheet()` devuelve null en ese contexto.
 * 2. Si no hay ID pero sí una hoja activa (editor o menú de la hoja), se toma
 *    esa y se guarda su ID para las ejecuciones futuras.
 *
 * Por eso basta con ejecutar `setupSheet()` una vez desde el editor: a partir
 * de ahí el envío automático funciona aunque no haya nadie mirando la hoja.
 */
function obtenerSpreadsheet_() {
  var id = prop_('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);

  var activo = null;
  try {
    activo = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {
    activo = null;
  }

  if (activo) {
    try {
      setProp_('SPREADSHEET_ID', activo.getId());
    } catch (e) {
      // Si no se puede guardar, la llamada actual sigue funcionando.
    }
    return activo;
  }

  throw apiError_(
    'ERROR_INTERNO',
    'No se encontró la hoja. Ejecuta setupSheet() o configurarSpreadsheetId() una vez desde el editor de Apps Script.',
  );
}

function hojaObligatoria_(nombre) {
  var hoja = obtenerSpreadsheet_().getSheetByName(nombre);
  if (!hoja) throw apiError_('ERROR_INTERNO', 'Falta la pestaña "' + nombre + '".');
  return hoja;
}

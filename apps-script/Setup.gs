/**
 * Setup.gs — Inicialización y tareas administrativas.
 *
 * Estas funciones se ejecutan a mano desde el editor de Apps Script
 * (o desde el menú "Cumpleaños" de la hoja). Nunca se exponen por la API.
 */

var CABECERAS_CUMPLEANOS = ['ID', 'Nombres', 'Apellidos', 'FechaNacimiento', 'Estado', 'Observaciones'];
var CABECERAS_CONFIG = ['Clave', 'Valor', 'Descripción'];
var CABECERAS_HISTORIAL = [
  'NotificationID',
  'FechaHoraUTC',
  'FechaLocal',
  'Tipo',
  'PeriodoDesde',
  'PeriodoHasta',
  'IDsCumpleaneros',
  'Destinatarios',
  'Resultado',
  'Detalle',
];

var CONFIG_DEFECTO = [
  ['NOMBRE_IGLESIA', 'IASD Nuevo Horizonte', 'Nombre que aparece en la web y en el correo'],
  ['EMAIL_RESPONSABLE_1', '', 'Destinatario 1 (obligatorio)'],
  ['EMAIL_RESPONSABLE_2', '', 'Destinatario 2 (obligatorio)'],
  ['TIMEZONE', 'America/Lima', 'Zona horaria de referencia'],
  ['FRECUENCIA_ENVIO', 'SEMANAL', 'SEMANAL | QUINCENAL | MENSUAL (nunca diario)'],
  ['DIA_ENVIO', 'LUNES', 'Día de la semana del envío (SEMANAL y QUINCENAL)'],
  ['DIA_MES_ENVIO', '1', 'Día del mes (solo si FRECUENCIA_ENVIO = MENSUAL)'],
  ['DIAS_ANTICIPACION', '14', 'Ventana del resumen: desde hoy hasta hoy + N días'],
  ['DIAS_RANGO_LISTA', '60', 'Días por defecto en "Próximos cumpleaños"'],
  ['AVISO_DIA_CUMPLEANOS', 'TRUE', 'Incluir cumpleaños de hoy en el correo'],
  ['AVISO_ANTICIPADO', 'TRUE', 'Incluir próximos cumpleaños en el correo'],
  ['ENVIAR_SI_SIN_CUMPLEANOS', 'FALSE', 'Enviar el correo aunque no haya cumpleaños'],
  ['ASUNTO_CORREO', '🎂 Cumpleaños próximos | IASD Nuevo Horizonte', 'Asunto del correo'],
  ['REGLA_29_FEBRERO', '28_FEB', '28_FEB | 01_MAR (años no bisiestos)'],
];

/* ------------------------------------------------------------------ */
/* Estructura de la hoja                                               */
/* ------------------------------------------------------------------ */

function obtenerOCrearHoja_(ss, nombre, cabeceras) {
  var hoja = ss.getSheetByName(nombre);
  var creada = false;

  if (!hoja) {
    hoja = ss.insertSheet(nombre);
    creada = true;
  }

  if (hoja.getLastRow() === 0) {
    hoja.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]);
    creada = true;
  }

  hoja.getRange(1, 1, 1, cabeceras.length).setFontWeight('bold').setBackground('#e8f0f2');
  hoja.setFrozenRows(1);

  return { hoja: hoja, creada: creada };
}

/**
 * Crea las pestañas, encabezados, validaciones y configuración por defecto.
 * Es idempotente: se puede ejecutar varias veces sin perder datos.
 */
function setupSheet() {
  var ss = obtenerSpreadsheet_();

  // Guarda el ID: los triggers se ejecutan sin hoja activa y necesitan openById.
  try {
    setProp_('SPREADSHEET_ID', ss.getId());
  } catch (e) {
    // No es bloqueante.
  }

  // Cumpleaños
  var cumple = obtenerOCrearHoja_(ss, 'Cumpleaños', CABECERAS_CUMPLEANOS);
  var hojaC = cumple.hoja;
  hojaC.setColumnWidth(1, 110);
  hojaC.setColumnWidth(2, 170);
  hojaC.setColumnWidth(3, 190);
  hojaC.setColumnWidth(4, 130);
  hojaC.setColumnWidth(5, 100);
  hojaC.setColumnWidth(6, 260);

  hojaC.getRange(2, 4, Math.max(hojaC.getMaxRows() - 1, 1), 1).setNumberFormat('dd/MM/yyyy');

  var validacionEstado = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Activo', 'Inactivo'], true)
    .setAllowInvalid(false)
    .setHelpText('Selecciona Activo o Inactivo')
    .build();
  hojaC
    .getRange(2, 5, Math.max(hojaC.getMaxRows() - 1, 1), 1)
    .setDataValidation(validacionEstado);

  var validacionFecha = SpreadsheetApp.newDataValidation()
    .requireDateBetween(new Date(1900, 0, 1), new Date())
    .setAllowInvalid(false)
    .setHelpText('Introduce una fecha de nacimiento válida')
    .build();
  hojaC
    .getRange(2, 4, Math.max(hojaC.getMaxRows() - 1, 1), 1)
    .setDataValidation(validacionFecha);

  try {
    var proteccion = hojaC.getRange(1, 1, 1, CABECERAS_CUMPLEANOS.length).protect();
    proteccion.setDescription('Cabecera protegida — no editar');
  } catch (e) {
    // La protección puede fallar si el usuario no es propietario.
  }

  // Configuración
  var config = obtenerOCrearHoja_(ss, 'Configuración', CABECERAS_CONFIG);
  var hojaCfg = config.hoja;
  hojaCfg.setColumnWidth(1, 210);
  hojaCfg.setColumnWidth(2, 340);
  hojaCfg.setColumnWidth(3, 420);

  if (config.creada && hojaCfg.getLastRow() < 2) {
    hojaCfg.getRange(2, 1, CONFIG_DEFECTO.length, 3).setValues(CONFIG_DEFECTO);
  }

  // Historial
  var hist = obtenerOCrearHoja_(ss, 'Historial', CABECERAS_HISTORIAL);
  var hojaH = hist.hoja;
  hojaH.setColumnWidth(1, 190);
  hojaH.setColumnWidth(2, 190);
  hojaH.setColumnWidth(3, 110);
  hojaH.setColumnWidth(4, 100);
  hojaH.setColumnWidth(7, 200);
  hojaH.setColumnWidth(8, 300);
  hojaH.setColumnWidth(9, 150);
  hojaH.setColumnWidth(10, 320);
  hojaH.getRange(2, 2, Math.max(hojaH.getMaxRows() - 1, 1), 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');

  // Elimina la hoja por defecto vacía, si existe.
  var porDefecto = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (porDefecto && ss.getSheets().length > 3 && porDefecto.getLastRow() === 0) {
    try {
      ss.deleteSheet(porDefecto);
    } catch (e) {
      // Si es la única hoja no se puede borrar.
    }
  }

  invalidarCache_();

  var mensaje =
    'Hoja preparada.\n\n' +
    'Siguiente paso: rellena EMAIL_RESPONSABLE_1 y EMAIL_RESPONSABLE_2 en la pestaña Configuración.\n' +
    'Recuerda: Archivo → Configuración → Zona horaria = America/Lima.';

  Logger.log(mensaje);
  toast_('Hoja preparada correctamente.', 'Configuración');
  return mensaje;
}

/* ------------------------------------------------------------------ */
/* Autenticación                                                       */
/* ------------------------------------------------------------------ */

/**
 * Fija el ID de la hoja en las propiedades del script.
 *
 * Normalmente no hace falta (un script vinculado la detecta sola), pero
 * elimina cualquier duda cuando el Web App se ejecuta fuera del contexto
 * de la hoja. Ejecutar una vez desde el editor.
 */
function configurarSpreadsheetId() {
  var id = '';
  try {
    var activo = SpreadsheetApp.getActiveSpreadsheet();
    if (activo) id = activo.getId();
  } catch (e) {
    id = '';
  }

  if (!id) {
    throw new Error(
      'No se pudo detectar la hoja. Abre el script desde la hoja (Extensiones → Apps Script) ' +
        'o escribe el ID manualmente en la propiedad SPREADSHEET_ID.',
    );
  }

  setProp_('SPREADSHEET_ID', id);
  Logger.log('SPREADSHEET_ID configurado: ' + id);
  toast_('ID de la hoja guardado.', 'Configuración');
  return id;
}

function setupAuth() {
  if (!prop_('AUTH_SALT')) {
    setProp_('AUTH_SALT', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  if (!prop_('AUTH_USERS')) setProp_('AUTH_USERS', '[]');
  if (!prop_('SESSION_TTL_H')) setProp_('SESSION_TTL_H', '12');

  Logger.log('Autenticación inicializada.');
  Logger.log('Ahora ejecuta: addAdminUser("admin", "una-contraseña-de-12-o-mas", "Tu Nombre")');
}

/**
 * Crea o actualiza un usuario administrador.
 * Ejecutar desde el editor: addAdminUser('admin', 'contraseña-larga', 'María')
 */
function addAdminUser(usuario, password, nombre) {
  if (!usuario || !password) {
    throw new Error('Uso: addAdminUser("usuario", "contraseña", "Nombre visible")');
  }
  if (String(password).length < 12) {
    throw new Error('La contraseña debe tener al menos 12 caracteres.');
  }

  if (!prop_('AUTH_SALT')) setupAuth();

  var clave = String(usuario).trim().toLowerCase();
  var usuarios = leerUsuarios_();
  var hash = hashPassword_(String(password));
  var encontrado = false;

  for (var i = 0; i < usuarios.length; i++) {
    if (String(usuarios[i].u).toLowerCase() === clave) {
      usuarios[i].h = hash;
      usuarios[i].n = nombre || usuarios[i].n || clave;
      encontrado = true;
      break;
    }
  }

  if (!encontrado) {
    usuarios.push({ u: clave, h: hash, n: nombre || clave, rol: 'admin' });
  }

  guardarUsuarios_(usuarios);
  Logger.log('Usuario "' + clave + '" guardado correctamente.');
  return 'ok';
}

function removeAdminUser(usuario) {
  var clave = String(usuario || '').trim().toLowerCase();
  var usuarios = leerUsuarios_();
  var restantes = [];

  for (var i = 0; i < usuarios.length; i++) {
    if (String(usuarios[i].u).toLowerCase() !== clave) restantes.push(usuarios[i]);
  }

  guardarUsuarios_(restantes);

  // Revoca las sesiones abiertas de ese usuario.
  var props = PropertiesService.getScriptProperties();
  var todo = props.getProperties();
  for (var k in todo) {
    if (k.indexOf(PREFIJO_SESION) !== 0) continue;
    try {
      var sesion = JSON.parse(todo[k]);
      if (String(sesion.u).toLowerCase() === clave) props.deleteProperty(k);
    } catch (e) {
      // Ignorar sesiones corruptas.
    }
  }

  Logger.log('Usuario "' + clave + '" eliminado.');
  return 'ok';
}

function listAdminUsers() {
  var usuarios = leerUsuarios_();
  var lineas = ['Usuarios configurados: ' + usuarios.length, ''];
  for (var i = 0; i < usuarios.length; i++) {
    lineas.push('· ' + usuarios[i].u + ' — ' + (usuarios[i].n || 'sin nombre'));
  }
  Logger.log(lineas.join('\n'));
  return usuarios.map(function (u) {
    return { usuario: u.u, nombre: u.n };
  });
}

/* ------------------------------------------------------------------ */
/* Trigger diario                                                      */
/* ------------------------------------------------------------------ */

function tieneTrigger_() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'dailyCheck') return true;
  }
  return false;
}

/**
 * Instala un único trigger diario a las 08:00 de America/Lima.
 * Es idempotente: elimina los anteriores antes de crear uno nuevo.
 */
function installDailyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'dailyCheck') ScriptApp.deleteTrigger(triggers[i]);
  }

  ScriptApp.newTrigger('dailyCheck')
    .timeBased()
    .atHour(8)
    .everyDays(1)
    .inTimezone('America/Lima')
    .create();

  Logger.log('Trigger diario instalado (08:00 America/Lima).');
  toast_('Trigger diario instalado.', 'Cumpleaños');
  return 'ok';
}

function removeDailyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  var eliminados = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'dailyCheck') {
      ScriptApp.deleteTrigger(triggers[i]);
      eliminados++;
    }
  }
  Logger.log('Triggers eliminados: ' + eliminados);
  return eliminados;
}

/* ------------------------------------------------------------------ */
/* Diagnóstico                                                         */
/* ------------------------------------------------------------------ */

function verEstado() {
  var lineas = [];

  try {
    var config = leerConfiguracion_();
    var hoy = hoyCivilLima_();
    var validacion = validarHoja_();

    lineas.push('Iglesia: ' + config.nombreIglesia);
    lineas.push('ID de la hoja: ' + (prop_('SPREADSHEET_ID') || 'NO GUARDADO — ejecuta setupSheet()'));
    lineas.push('Frecuencia: ' + config.frecuencia + ' · ' + config.diaEnvio);
    lineas.push('Ventana del resumen: ' + config.diasAnticipacion + ' días');
    lineas.push('Destinatarios: ' + (config.destinatarios.join(', ') || 'NINGUNO (revisar Configuración)'));
    lineas.push('Próximo envío: ' + proximoEnvio_(hoy, config));
    lineas.push('');
    lineas.push('Registros activos: ' + validacion.activos);
    lineas.push('Filas por revisar: ' + validacion.problemas.length);
    lineas.push('Usuarios configurados: ' + leerUsuarios_().length);
    lineas.push('Trigger diario: ' + (tieneTrigger_() ? 'instalado' : 'FALTA — ejecuta installDailyTrigger()'));
    lineas.push('Última ejecución: ' + (prop_('ULTIMA_EJECUCION') || 'sin registros'));
  } catch (e) {
    lineas.push('Error al obtener el estado: ' + String((e && e.message) || e));
  }

  var texto = lineas.join('\n');
  Logger.log(texto);
  return texto;
}

/**
 * Versión para el menú de la hoja: muestra el estado en un diálogo.
 *
 * El diálogo NO va dentro de `verEstado` a propósito: al ejecutar esa función
 * desde el editor, `SpreadsheetApp.getUi()` se queda esperando una ventana que
 * no llega a mostrarse y la ejecución termina en timeout a los 6 minutos.
 *
 * Usa `showModalDialog` (el mismo mecanismo que la vista previa) en lugar de
 * `alert`, que en algunas cuentas no llega a mostrarse.
 */
function menuVerEstado() {
  var texto = verEstado();

  var html =
    '<!doctype html><html><head><meta charset="utf-8"><base target="_top">' +
    '<style>' +
    'body{margin:0;padding:16px 18px;background:#fff;color:#12212b;' +
    'font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6}' +
    'h2{margin:0 0 10px;font-size:15px}' +
    'pre{margin:0;white-space:pre-wrap;word-break:break-word;' +
    'font-family:Consolas,Menlo,monospace;font-size:12.5px;line-height:1.55}' +
    '</style></head><body><h2>Estado del sistema</h2><pre>' +
    escaparHtml_(texto) +
    '</pre></body></html>';

  try {
    SpreadsheetApp.getUi().showModalDialog(
      HtmlService.createHtmlOutput(html).setWidth(640).setHeight(560),
      'Estado del sistema',
    );
  } catch (e) {
    Logger.log('No se pudo abrir el estado: ' + e);
  }
}


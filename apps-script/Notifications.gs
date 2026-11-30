/**
 * Notifications.gs — Resumen por correo, idempotencia y ejecución programada.
 *
 * Cadencia: SEMANAL (por defecto), QUINCENAL o MENSUAL. Nunca diaria.
 * El trigger se ejecuta a diario y esta función decide si toca enviar.
 */

var MESES_ES = [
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
];

/* ------------------------------------------------------------------ */
/* Calendario de envío                                                 */
/* ------------------------------------------------------------------ */

function esDiaDeEnvio_(fecha, config) {
  if (config.frecuencia === 'MENSUAL') {
    return fecha.d === config.diaMesEnvio;
  }

  var d = new Date(Date.UTC(fecha.y, fecha.m - 1, fecha.d));
  var nombreDia = DIAS_SEMANA[d.getUTCDay()];

  if (normalizar_(nombreDia) !== normalizar_(config.diaEnvio)) return false;

  if (config.frecuencia === 'QUINCENAL') {
    var semana = Number(Utilities.formatDate(d, 'UTC', 'w'));
    return semana % 2 === 0;
  }

  return true;
}

function proximoEnvio_(hoy, config) {
  var f = sumarDias_(hoy, 1);
  for (var i = 0; i < 400; i++) {
    if (esDiaDeEnvio_(f, config)) return formatFechaCivil_(f);
    f = sumarDias_(f, 1);
  }
  return formatFechaCivil_(hoy);
}

/* ------------------------------------------------------------------ */
/* Construcción del resumen                                            */
/* ------------------------------------------------------------------ */

function compararPersonas_(a, b) {
  var ap = String(a.apellidos || '').localeCompare(String(b.apellidos || ''), 'es', { sensitivity: 'base' });
  if (ap !== 0) return ap;
  return String(a.nombres || '').localeCompare(String(b.nombres || ''), 'es', { sensitivity: 'base' });
}

function formatearFechaHumana_(f) {
  return f.d + ' de ' + (MESES_ES[f.m - 1] || '');
}

function etiquetaDias_(dias) {
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return 'En ' + dias + ' días';
}

function construirResumen_() {
  var config = leerConfiguracion_();
  var hoy = hoyCivilLima_();
  var datos = leerCumpleanos_();
  var incluidos = [];

  for (var i = 0; i < datos.personas.length; i++) {
    var p = datos.personas[i];
    var ocurrencia = proximaOcurrencia_(p, hoy, config.regla29Febrero);
    var dias = diasHasta_(hoy, ocurrencia);

    if (dias < 0 || dias > config.diasAnticipacion) continue;
    if (dias === 0 && !config.avisoDiaCumpleanos) continue;
    if (dias > 0 && !config.avisoAnticipado) continue;

    incluidos.push({ persona: p, ocurrencia: ocurrencia, dias: dias });
  }

  incluidos.sort(function (a, b) {
    if (a.dias !== b.dias) return a.dias - b.dias;
    return compararPersonas_(a.persona, b.persona);
  });

  return {
    config: config,
    hoy: hoy,
    desde: hoy,
    hasta: sumarDias_(hoy, config.diasAnticipacion),
    incluidos: incluidos,
    destinatarios: config.destinatarios,
  };
}

/* ------------------------------------------------------------------ */
/* Plantillas                                                          */
/* ------------------------------------------------------------------ */

function construirHtml_(resumen) {
  var c = resumen.config;

  var grupos = {};
  var orden = [];
  for (var i = 0; i < resumen.incluidos.length; i++) {
    var item = resumen.incluidos[i];
    var clave = formatFechaCivil_(item.ocurrencia);
    if (!grupos[clave]) {
      grupos[clave] = [];
      orden.push(clave);
    }
    grupos[clave].push(item);
  }

  var filas = '';
  if (orden.length === 0) {
    filas =
      '<tr><td style="padding:24px 18px;text-align:center;font-size:14px;color:#6b7c86;">' +
      'No hay cumpleaños en este período.</td></tr>';
  } else {
    for (var k = 0; k < orden.length; k++) {
      var grupo = grupos[orden[k]];
      var primero = grupo[0];
      var esHoy = primero.dias === 0;
      var nombres = [];
      for (var j = 0; j < grupo.length; j++) {
        nombres.push(escaparHtml_(grupo[j].persona.nombres + ' ' + grupo[j].persona.apellidos));
      }

      filas +=
        '<tr>' +
        '<td style="padding:14px 18px;border-bottom:1px solid #ece4d8;vertical-align:top;width:42%;">' +
        '<div style="font-size:15px;font-weight:600;color:#12212b;">' +
        escaparHtml_(formatearFechaHumana_(primero.ocurrencia)) +
        '</div>' +
        '<div style="font-size:12px;margin-top:2px;color:' +
        (esHoy ? '#8a6d12' : '#6b7c86') +
        ';">' +
        escaparHtml_(etiquetaDias_(primero.dias)) +
        '</div>' +
        '</td>' +
        '<td style="padding:14px 18px;border-bottom:1px solid #ece4d8;font-size:14px;color:#12212b;line-height:1.6;">' +
        nombres.join('<br>') +
        '</td>' +
        '</tr>';
    }
  }

  return (
    '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + escaparHtml_(c.asuntoCorreo) + '</title></head>' +
    '<body style="margin:0;padding:0;background-color:#f4efe6;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4efe6;padding:24px 12px;">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">' +

    // Cabecera
    '<tr><td style="background-color:#1f4e5f;padding:22px 24px;">' +
    '<div style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:.2px;">' +
    escaparHtml_(c.nombreIglesia) +
    '</div>' +
    '<div style="font-size:12px;color:#cfe0e5;margin-top:5px;">' +
    'Resumen de cumpleaños · ' +
    escaparHtml_(formatearFechaHumana_(resumen.desde)) +
    ' al ' +
    escaparHtml_(formatearFechaHumana_(resumen.hasta)) +
    '</div>' +
    '</td></tr>' +

    // Cuerpo
    '<tr><td style="padding:22px 24px 8px;">' +
    '<div style="font-size:13px;color:#3d4f5a;line-height:1.6;">' +
    'Hola. Este es el resumen de cumpleaños de la iglesia. ' +
    'A continuación encontrarás a las personas que cumplen años en los próximos días.' +
    '</div>' +
    '</td></tr>' +

    '<tr><td style="padding:12px 24px 24px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ece4d8;border-radius:10px;overflow:hidden;">' +
    filas +
    '</table>' +
    '</td></tr>' +

    // Pie
    '<tr><td style="background-color:#faf7f2;padding:16px 24px;border-top:1px solid #ece4d8;">' +
    '<div style="font-size:11px;color:#6b7c86;line-height:1.6;">' +
    'Correo automático del Sistema de Cumpleaños. No respondas a este mensaje.' +
    '<br>Enviado el ' +
    escaparHtml_(formatearFechaHumana_(resumen.hoy)) +
    '.' +
    '</div>' +
    '</td></tr>' +

    '</table></td></tr></table></body></html>'
  );
}

function construirTextoPlano_(resumen) {
  var lineas = [];
  lineas.push(resumen.config.nombreIglesia);
  lineas.push(
    'Resumen de cumpleaños · ' +
      formatearFechaHumana_(resumen.desde) +
      ' al ' +
      formatearFechaHumana_(resumen.hasta),
  );
  lineas.push('');

  if (resumen.incluidos.length === 0) {
    lineas.push('No hay cumpleaños en este período.');
  } else {
    for (var i = 0; i < resumen.incluidos.length; i++) {
      var x = resumen.incluidos[i];
      lineas.push(
        '- ' +
          formatearFechaHumana_(x.ocurrencia) +
          ' (' +
          etiquetaDias_(x.dias) +
          '): ' +
          x.persona.nombres +
          ' ' +
          x.persona.apellidos,
      );
    }
  }

  lineas.push('');
  lineas.push('Correo automático. No respondas a este mensaje.');
  return lineas.join('\n');
}

/* ------------------------------------------------------------------ */
/* Historial                                                           */
/* ------------------------------------------------------------------ */

function aISO_(valor) {
  if (valor instanceof Date) return valor.toISOString();
  return String(valor === null || valor === undefined ? '' : valor);
}

function aFechaISO_(valor) {
  if (valor instanceof Date) return Utilities.formatDate(valor, TZ, 'yyyy-MM-dd');
  return String(valor === null || valor === undefined ? '' : valor);
}

function registrarHistorial_(notificationId, tipo, resumen, resultado, detalle) {
  var hoja = hojaObligatoria_('Historial');
  var ids = [];
  for (var i = 0; i < resumen.incluidos.length; i++) ids.push(resumen.incluidos[i].persona.id);

  hoja.appendRow([
    sanitizarHoja_(notificationId),
    sanitizarHoja_(new Date().toISOString()),
    sanitizarHoja_(formatFechaCivil_(resumen.hoy)),
    sanitizarHoja_(tipo),
    sanitizarHoja_(formatFechaCivil_(resumen.desde)),
    sanitizarHoja_(formatFechaCivil_(resumen.hasta)),
    sanitizarHoja_(ids.join(',') || '-'),
    sanitizarHoja_(resumen.destinatarios.join(', ')),
    sanitizarHoja_(resultado),
    sanitizarHoja_(detalle || ''),
  ]);
}

function leerHistorial_(limite) {
  var hoja = hojaObligatoria_('Historial');
  var ultima = hoja.getLastRow();
  if (ultima < 2) return [];

  var valores = hoja.getRange(2, 1, ultima - 1, 10).getValues();
  var salida = [];

  for (var i = valores.length - 1; i >= 0 && salida.length < limite; i--) {
    var v = valores[i];
    if (!String(v[0] || '').trim()) continue;
    salida.push({
      notificationId: String(v[0]),
      fechaHoraUTC: aISO_(v[1]),
      fechaLocal: aFechaISO_(v[2]),
      tipo: String(v[3]),
      periodoDesde: aFechaISO_(v[4]),
      periodoHasta: aFechaISO_(v[5]),
      destinatarios: String(v[7]),
      resultado: String(v[8]),
      detalle: String(v[9]),
    });
  }

  return salida;
}

function yaEnviado_(notificationId) {
  var hoja = hojaObligatoria_('Historial');
  var ultima = hoja.getLastRow();
  if (ultima < 2) return false;

  var valores = hoja.getRange(2, 1, ultima - 1, 9).getValues();
  for (var i = 0; i < valores.length; i++) {
    if (String(valores[i][0]) === notificationId && String(valores[i][8]) === 'ENVIADO') return true;
  }
  return false;
}

function obtenerHistorial_(payload) {
  var limite = Number(payload.limit || 50);
  if (!isFinite(limite) || limite < 1) limite = 50;
  limite = Math.min(200, limite);

  var filtro = String(payload.resultado || '').trim();
  var registros = leerHistorial_(200);

  if (filtro) {
    var filtrados = [];
    for (var i = 0; i < registros.length; i++) {
      if (registros[i].resultado === filtro) filtrados.push(registros[i]);
    }
    registros = filtrados;
  }

  return { registros: registros.slice(0, limite), total: registros.length };
}

/* ------------------------------------------------------------------ */
/* Envío                                                               */
/* ------------------------------------------------------------------ */

function describirErrorCorreo_(err) {
  var mensaje = String((err && err.message) || err || 'Error desconocido');
  if (/quota|too many|limit|exceeded/i.test(mensaje)) {
    return 'Se alcanzó el límite de envíos de correo del día.';
  }
  if (/invalid|recipient|address/i.test(mensaje)) {
    return 'Dirección de correo no válida en la configuración.';
  }
  return 'No se pudo enviar el correo. Revisa la configuración y los permisos de Gmail.';
}

/**
 * Envía el resumen (real o de prueba).
 * Idempotente: el mismo día no envía dos veces el resumen real.
 */
function enviarResumen_(esPrueba) {
  var resumen = construirResumen_();
  var hoyISO = formatFechaCivil_(resumen.hoy);

  var notificationId = (esPrueba ? 'PRUEBA-' : 'RESUMEN-') + hoyISO;
  if (esPrueba) {
    notificationId += '-' + Utilities.getUuid().slice(0, 8);
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw apiError_('ERROR_INTERNO', 'Hay otro envío en curso. Inténtalo de nuevo en unos segundos.');
  }

  try {
    if (!esPrueba) {
      if (resumen.destinatarios.length === 0) {
        registrarHistorial_(notificationId, 'RESUMEN', resumen, 'ERROR', 'No hay destinatarios válidos en Configuración.');
        throw apiError_('ERROR_ENVIO_CORREO', 'No hay destinatarios válidos configurados.');
      }

      if (yaEnviado_(notificationId)) {
        registrarHistorial_(notificationId, 'RESUMEN', resumen, 'OMITIDO_DUPLICADO', 'Ya se envió el resumen de este período.');
        return { enviado: false, motivo: 'DUPLICADO', notificationId: notificationId, enviadoA: [] };
      }

      if (resumen.incluidos.length === 0 && !resumen.config.enviarSiSinCumpleanos) {
        registrarHistorial_(notificationId, 'RESUMEN', resumen, 'OMITIDO_SIN_CONTENIDO', 'No hay cumpleaños en la ventana configurada.');
        return { enviado: false, motivo: 'SIN_CONTENIDO', notificationId: notificationId, enviadoA: [] };
      }
    } else if (resumen.destinatarios.length === 0) {
      throw apiError_('ERROR_ENVIO_CORREO', 'No hay destinatarios válidos configurados.');
    }

    var html = construirHtml_(resumen);
    var texto = construirTextoPlano_(resumen);
    var tipo = esPrueba ? 'PRUEBA' : 'RESUMEN';

    try {
      GmailApp.sendEmail(resumen.destinatarios.join(','), resumen.config.asuntoCorreo, texto, {
        htmlBody: html,
        name: resumen.config.nombreIglesia,
      });
    } catch (err) {
      var detalle = describirErrorCorreo_(err);
      registrarHistorial_(notificationId, tipo, resumen, 'ERROR', detalle);
      var code = /quota|too many|limit|exceeded/i.test(String(err && err.message)) ? 'CUOTA_EXCEDIDA' : 'ERROR_ENVIO_CORREO';
      throw apiError_(code, detalle);
    }

    registrarHistorial_(
      notificationId,
      tipo,
      resumen,
      'ENVIADO',
      resumen.incluidos.length + ' cumpleaños incluidos.',
    );

    return {
      enviado: true,
      notificationId: notificationId,
      enviadoA: resumen.destinatarios,
    };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Acciones de la API                                                  */
/* ------------------------------------------------------------------ */

function previsualizar_() {
  var resumen = construirResumen_();
  var personas = [];
  for (var i = 0; i < resumen.incluidos.length; i++) personas.push(resumen.incluidos[i].persona);

  return {
    asunto: resumen.config.asuntoCorreo,
    html: construirHtml_(resumen),
    periodo: {
      desde: formatFechaCivil_(resumen.desde),
      hasta: formatFechaCivil_(resumen.hasta),
    },
    destinatarios: resumen.destinatarios,
    cumpleanos: personas,
  };
}

function enviarPrueba_() {
  var resultado = enviarResumen_(true);
  return { enviadoA: resultado.enviadoA || [], notificationId: resultado.notificationId };
}

function obtenerEstado_() {
  var config = leerConfiguracion_();
  var hoy = hoyCivilLima_();

  var ultimaEjecucion = null;
  var crudo = prop_('ULTIMA_EJECUCION');
  if (crudo) {
    try {
      ultimaEjecucion = JSON.parse(crudo);
    } catch (e) {
      ultimaEjecucion = null;
    }
  }

  var historial = leerHistorial_(50);
  var ultimoEnvio = null;
  var errores = [];
  for (var i = 0; i < historial.length; i++) {
    var r = historial[i];
    if (!ultimoEnvio && r.resultado === 'ENVIADO') ultimoEnvio = r.fechaLocal;
    if (r.resultado === 'ERROR' && errores.length < 5) {
      errores.push({ fechaHora: r.fechaHoraUTC, detalle: r.detalle });
    }
  }

  var validacion = validarHoja_();

  return {
    ultimaEjecucion: ultimaEjecucion,
    ultimoEnvio: ultimoEnvio,
    proximoEnvio: proximoEnvio_(hoy, config),
    erroresRecientes: errores,
    filasIgnoradas: validacion.problemas.length,
  };
}

/* ------------------------------------------------------------------ */
/* Ejecución programada                                                */
/* ------------------------------------------------------------------ */

/**
 * Se ejecuta a diario (trigger). Solo envía si hoy toca según la cadencia.
 */
function dailyCheck() {
  var inicio = Date.now();
  var resultado = 'OK';

  try {
    var config = leerConfiguracion_();
    var hoy = hoyCivilLima_();

    if (!esDiaDeEnvio_(hoy, config)) {
      resultado = 'OMITIDO_NO_ES_DIA';
      return;
    }

    var envio = enviarResumen_(false);
    resultado = envio.enviado ? 'ENVIADO' : String(envio.motivo || 'OMITIDO');
  } catch (err) {
    resultado = 'ERROR: ' + String((err && err.message) || err);
    Logger.log('dailyCheck: ' + resultado);
  } finally {
    setProp_('ULTIMA_EJECUCION', JSON.stringify({ fechaHora: new Date().toISOString(), resultado: resultado }));
    Logger.log(JSON.stringify({ fn: 'dailyCheck', resultado: resultado, ms: Date.now() - inicio }));
  }
}

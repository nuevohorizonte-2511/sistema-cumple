/**
 * Main.gs — Punto de entrada de la Web App.
 *
 * Una sola URL, siempre POST, con despacho por el campo `action`.
 * El cuerpo llega como texto JSON porque el frontend usa
 * Content-Type: text/plain (evita el preflight CORS que Apps Script no atiende).
 */

var MAX_BODY_BYTES = 8192;

function doPost(e) {
  var inicio = Date.now();
  var accion = '';

  try {
    var cuerpo = e && e.postData && e.postData.contents ? e.postData.contents : '';

    // Algunos clientes (PowerShell, Postman) añaden un BOM al principio.
    cuerpo = String(cuerpo).replace(/^\uFEFF/, '').trim();

    if (!cuerpo) throw apiError_('PARAMETRO_INVALIDO', 'Cuerpo de la solicitud vacío.');
    if (cuerpo.length > MAX_BODY_BYTES) throw apiError_('PARAMETRO_INVALIDO', 'Solicitud demasiado grande.');

    var payload;
    try {
      payload = JSON.parse(cuerpo);
    } catch (err) {
      throw apiError_('PARAMETRO_INVALIDO', 'JSON inválido.');
    }

    if (!payload || typeof payload !== 'object') {
      throw apiError_('PARAMETRO_INVALIDO', 'Solicitud inválida.');
    }

    accion = String(payload.action || '');
    var datos;

    switch (accion) {
      case 'login':
        datos = login_(payload);
        break;

      case 'logout':
        requireAuth_(payload.token);
        datos = logout_(payload.token);
        break;

      case 'birthdays':
        requireAuth_(payload.token);
        datos = obtenerCumpleanos_();
        break;

      case 'config':
        requireAuth_(payload.token);
        datos = configPublica_();
        break;

      // Fuerza a releer la hoja: el panel deja de esperar los 5 minutos de caché.
      case 'refresh':
        requireAuth_(payload.token);
        invalidarCache_();
        datos = { actualizado: true };
        break;

      case 'history':
        requireAuth_(payload.token);
        datos = obtenerHistorial_(payload);
        break;

      case 'preview':
        requireAuth_(payload.token);
        datos = previsualizar_();
        break;

      case 'sendTest':
        requireAuth_(payload.token);
        datos = enviarPrueba_();
        break;

      case 'status':
        requireAuth_(payload.token);
        datos = obtenerEstado_();
        break;

      default:
        throw apiError_('PARAMETRO_INVALIDO', 'Acción desconocida.');
    }

    return jsonOk_(datos);
  } catch (err) {
    var codigo = err && err.apiCode ? err.apiCode : 'ERROR_INTERNO';

    // Nunca se devuelven detalles internos en errores no clasificados.
    var mensaje =
      codigo === 'ERROR_INTERNO'
        ? 'Ocurrió un error en el servidor.'
        : String((err && err.message) || codigo);

    // Log sin datos personales: solo acción, código y duración.
    Logger.log(JSON.stringify({ accion: accion, codigo: codigo, ms: Date.now() - inicio }));

    return jsonError_(codigo, mensaje);
  }
}

/** Un GET solo informa que el servicio está activo; no devuelve datos. */
function doGet() {
  return jsonOk_({ servicio: 'Sistema de Cumpleaños', estado: 'activo' });
}

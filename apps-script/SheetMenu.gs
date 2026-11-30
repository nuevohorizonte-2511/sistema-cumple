/**
 * SheetMenu.gs — Menú "Cumpleaños" dentro de la hoja.
 *
 * Pensado para que un administrador no técnico pueda validar datos, generar
 * IDs, previsualizar el correo y probar el envío sin tocar código.
 */

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Cumpleaños')
      .addItem('Validar hoja', 'menuValidarHoja')
      .addItem('Generar IDs faltantes', 'generarIdsFaltantes')
      .addSeparator()
      .addItem('Vista previa del correo', 'menuVistaPrevia')
      .addItem('Enviar correo de prueba', 'menuEnviarPrueba')
      .addSeparator()
      .addItem('Refrescar caché', 'menuRefrescarCache')
      .addItem('Instalar trigger diario', 'installDailyTrigger')
      .addItem('Ver estado', 'menuVerEstado')
      .addToUi();
  } catch (e) {
    // En un script no vinculado a una hoja no hay UI. Se ignora.
  }
}

function toast_(mensaje, titulo) {
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(mensaje, titulo || 'Cumpleaños', 6);
  } catch (e) {
    Logger.log(mensaje);
  }
}

function menuValidarHoja() {
  var v = validarHoja_();
  var lineas = ['Registros activos: ' + v.activos, 'Filas revisadas: ' + v.total, ''];

  if (v.problemas.length === 0) {
    lineas.push('No se encontraron problemas.');
  } else {
    lineas.push('Filas por revisar (' + v.problemas.length + '):');
    for (var i = 0; i < Math.min(v.problemas.length, 40); i++) lineas.push('· ' + v.problemas[i]);
    if (v.problemas.length > 40) lineas.push('… y ' + (v.problemas.length - 40) + ' más.');
  }

  try {
    SpreadsheetApp.getUi().alert(lineas.join('\n'));
  } catch (e) {
    Logger.log(lineas.join('\n'));
  }
}

function generarIdsFaltantes() {
  var hoja = hojaObligatoria_('Cumpleaños');
  var ultima = hoja.getLastRow();
  if (ultima < 2) {
    toast_('La hoja no tiene datos.');
    return;
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var datos = hoja.getRange(2, 1, ultima - 1, 5).getValues();
    var maximo = 0;

    for (var i = 0; i < datos.length; i++) {
      var m = /^BDAY-(\d+)$/.exec(String(datos[i][0] || '').trim());
      if (m) maximo = Math.max(maximo, Number(m[1]));
    }

    var ids = [];
    var cambios = 0;

    for (var j = 0; j < datos.length; j++) {
      var id = String(datos[j][0] || '').trim();
      if (id) {
        ids.push(id);
        continue;
      }

      var tieneDatos = String(datos[j][1] || '').trim() !== '' || String(datos[j][2] || '').trim() !== '';
      if (!tieneDatos) {
        ids.push('');
        continue;
      }

      maximo++;
      ids.push('BDAY-' + ('0000' + maximo).slice(-4));
      cambios++;
    }

    if (cambios === 0) {
      toast_('Todos los registros ya tienen ID.');
      return;
    }

    var valores = [];
    for (var k = 0; k < ids.length; k++) valores.push([ids[k]]);
    hoja.getRange(2, 1, valores.length, 1).setValues(valores);
    invalidarCache_();

    toast_(cambios + ' IDs generados.');
  } finally {
    lock.releaseLock();
  }
}

function menuVistaPrevia() {
  var html = construirHtml_(construirResumen_());
  try {
    SpreadsheetApp.getUi().showModalDialog(
      HtmlService.createHtmlOutput(html).setWidth(760).setHeight(820),
      'Vista previa del correo',
    );
  } catch (e) {
    Logger.log('No se pudo abrir la vista previa: ' + e);
  }
}

function menuEnviarPrueba() {
  var ui = null;
  try {
    ui = SpreadsheetApp.getUi();
  } catch (e) {
    ui = null;
  }

  if (ui) {
    var respuesta = ui.alert(
      'Enviar correo de prueba',
      'Se enviará un correo real a los destinatarios configurados. ¿Continuar?',
      ui.ButtonSet.YES_NO,
    );
    if (respuesta !== ui.Button.YES) return;
  }

  try {
    var r = enviarPrueba_();
    var mensaje = 'Correo de prueba enviado a: ' + r.enviadoA.join(', ');
    if (ui) ui.alert(mensaje);
    else Logger.log(mensaje);
  } catch (err) {
    var error = 'No se pudo enviar: ' + String((err && err.message) || err);
    if (ui) ui.alert(error);
    else Logger.log(error);
  }
}

function menuRefrescarCache() {
  invalidarCache_();
  toast_('Caché actualizada. La web verá los cambios en la próxima consulta.');
}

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
      .addSeparator()
      .addItem('Crear o cambiar usuario…', 'menuUsuarios')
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

/* ------------------------------------------------------------------ */
/* Usuarios                                                            */
/* ------------------------------------------------------------------ */

/**
 * Diálogo para crear o cambiar un usuario administrador.
 *
 * Existe para que nunca haya que escribir una contraseña en un archivo del
 * proyecto: se teclea en el formulario y viaja directamente al servidor.
 */
function menuUsuarios() {
  var html =
    '<!doctype html><html><head><meta charset="utf-8"><base target="_top">' +
    '<style>' +
    'body{margin:0;padding:18px 20px;background:#fff;color:#12212b;' +
    'font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5}' +
    'h2{margin:0 0 4px;font-size:15px}' +
    'p.hint{margin:0 0 14px;color:#6b7c86;font-size:12px}' +
    'label{display:block;margin:0 0 12px;font-weight:600}' +
    'input{display:block;width:100%;box-sizing:border-box;margin-top:5px;' +
    'padding:8px 10px;border:1px solid #cfd8dc;border-radius:6px;font-size:13px;font-weight:400}' +
    'button{margin-top:4px;padding:9px 16px;border:0;border-radius:6px;' +
    'background:#1f4e5f;color:#fff;font-size:13px;font-weight:600;cursor:pointer}' +
    'button[disabled]{opacity:.6;cursor:default}' +
    '#msg{margin:12px 0 0;font-size:12.5px}' +
    '#msg.ok{color:#1b6b3a}#msg.err{color:#a4302a}' +
    '</style></head><body>' +
    '<h2>Crear o cambiar usuario</h2>' +
    '<p class="hint">Si el usuario ya existe, se actualiza su contraseña.</p>' +
    '<label>Usuario<input id="u" autocomplete="off" spellcheck="false"></label>' +
    '<label>Nombre visible<input id="n" autocomplete="off" placeholder="Opcional"></label>' +
    '<label>Contraseña<input id="p" type="password" autocomplete="new-password"></label>' +
    '<p class="hint">Mínimo 12 caracteres. No se guarda en ningún archivo.</p>' +
    '<button id="b">Guardar</button>' +
    '<p id="msg"></p>' +
    '<script>' +
    'var b=document.getElementById("b"),m=document.getElementById("msg");' +
    'function decir(t,esError){m.textContent=t;m.className=esError?"err":"ok";}' +
    'b.onclick=function(){' +
    'var u=document.getElementById("u").value.trim();' +
    'var p=document.getElementById("p").value;' +
    'var n=document.getElementById("n").value.trim();' +
    'if(!u||!p){decir("Usuario y contraseña son obligatorios.",true);return;}' +
    'b.disabled=true;decir("Guardando…",false);' +
    'google.script.run' +
    '.withSuccessHandler(function(r){document.getElementById("p").value="";' +
    'decir(r,false);b.disabled=false;})' +
    '.withFailureHandler(function(e){decir(e.message,true);b.disabled=false;})' +
    '.crearUsuarioDesdeDialogo({u:u,p:p,n:n});' +
    '};' +
    '</script></body></html>';

  try {
    SpreadsheetApp.getUi().showModalDialog(
      HtmlService.createHtmlOutput(html).setWidth(420).setHeight(400),
      'Usuarios',
    );
  } catch (e) {
    Logger.log('No se pudo abrir el formulario de usuarios: ' + e);
  }
}

/** Llamada desde el diálogo. Debe ser global para que `google.script.run` la vea. */
function crearUsuarioDesdeDialogo(datos) {
  var usuario = String((datos && datos.u) || '').trim();
  var password = String((datos && datos.p) || '');
  var nombre = String((datos && datos.n) || '').trim();

  if (!usuario || !password) throw new Error('Usuario y contraseña son obligatorios.');
  if (!/^[a-z0-9._-]{3,32}$/i.test(usuario)) {
    throw new Error('El usuario debe tener entre 3 y 32 caracteres: letras, números, punto, guion o guion bajo.');
  }

  addAdminUser(usuario, password, nombre || usuario);
  return 'Usuario "' + usuario + '" guardado. Ya puedes iniciar sesión con él.';
}

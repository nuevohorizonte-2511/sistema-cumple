/**
 * Birthdays.gs — Lectura y validación de la pestaña "Cumpleaños".
 *
 * Solo se devuelven los campos que el frontend necesita: nunca el año de
 * nacimiento ni las observaciones.
 */

/**
 * ¿La fila está activa?
 *
 * Una celda vacía cuenta como activa: al añadir filas nuevas el desplegable de
 * estado aún no tiene valor, y ocultar a esa persona sería peor que mostrarla.
 * "Inactivo" (o cualquier otro valor) sí excluye.
 */
function esActivo_(valor) {
  var estado = normalizar_(valor);
  return estado === '' || estado === 'activo';
}

function extraerDiaMes_(crudo, texto) {
  // 1) Se prefiere el texto mostrado en la hoja: es inmune a desajustes de
  //    zona horaria entre el spreadsheet y el script.
  var s = String(texto || '').trim();
  if (s) {
    var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
    if (m) return { dia: Number(m[1]), mes: Number(m[2]) };

    m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return { dia: Number(m[3]), mes: Number(m[2]) };
  }

  // 2) Respaldo: la celda contiene un objeto Date.
  if (crudo instanceof Date && !isNaN(crudo.getTime())) {
    return {
      dia: Number(Utilities.formatDate(crudo, TZ, 'd')),
      mes: Number(Utilities.formatDate(crudo, TZ, 'M')),
    };
  }

  return null;
}

function leerCumpleanos_() {
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(CACHE_CUMPLEANOS);
  if (guardado) {
    try {
      return JSON.parse(guardado);
    } catch (e) {
      // Caché corrupta: se recalcula.
    }
  }

  var hoja = hojaObligatoria_('Cumpleaños');
  var ultima = hoja.getLastRow();
  var personas = [];
  var invalidas = 0;
  var sinId = 0;
  var vistos = {};

  if (ultima >= 2) {
    var rango = hoja.getRange(2, 1, ultima - 1, 6);
    var valores = rango.getValues();
    var textos = rango.getDisplayValues();

    for (var i = 0; i < valores.length; i++) {
      var fila = i + 2;
      var id = String(valores[i][0] || textos[i][0] || '').trim();
      var nombres = String(valores[i][1] || '').trim();
      var apellidos = String(valores[i][2] || '').trim();
      var textoFecha = textos[i][3];

      // Fila totalmente vacía: se ignora en silencio.
      if (!id && !nombres && !apellidos && !String(textoFecha || '').trim()) continue;

      if (!esActivo_(valores[i][4])) {
        invalidas++;
        continue;
      }
      // Basta con uno de los dos: es habitual registrar solo el nombre.
      // El menú "Validar hoja" sigue avisando de los apellidos que falten,
      // pero la persona nunca desaparece del panel en silencio.
      if (!nombres && !apellidos) {
        invalidas++;
        continue;
      }

      var dm = extraerDiaMes_(valores[i][3], textoFecha);
      if (!dm || !esCumpleValido_(dm.dia, dm.mes)) {
        invalidas++;
        continue;
      }

      if (!id) {
        // Sin ID se usa uno estable por fila para no ocultar a la persona.
        // El menú del Sheet permite generar los IDs definitivos.
        id = 'AUTO-' + fila;
        sinId++;
      } else if (vistos[id]) {
        invalidas++;
        continue;
      }

      vistos[id] = true;
      personas.push({
        id: id,
        nombres: nombres,
        apellidos: apellidos,
        dia: dm.dia,
        mes: dm.mes,
      });
    }
  }

  var salida = {
    personas: personas,
    totalActivos: personas.length,
    filasIgnoradas: invalidas,
    sinId: sinId,
  };

  try {
    cache.put(CACHE_CUMPLEANOS, JSON.stringify(salida), CACHE_TTL_SEG);
  } catch (e) {
    // La caché es opcional.
  }

  return salida;
}

/** Acción `birthdays` de la API. */
function obtenerCumpleanos_() {
  var datos = leerCumpleanos_();
  var hoy = hoyCivilLima_();
  return {
    personas: datos.personas,
    totalActivos: datos.totalActivos,
    filasIgnoradas: datos.filasIgnoradas,
    serverToday: formatFechaCivil_(hoy),
  };
}

/**
 * Revisión de integridad para el menú del Sheet y el panel de salud.
 * No devuelve nombres ni fechas, solo conteos y números de fila.
 */
function validarHoja_() {
  var hoja = hojaObligatoria_('Cumpleaños');
  var ultima = hoja.getLastRow();
  var problemas = [];
  var activos = 0;

  if (ultima < 2) return { activos: 0, problemas: problemas, total: 0 };

  var rango = hoja.getRange(2, 1, ultima - 1, 6);
  var valores = rango.getValues();
  var textos = rango.getDisplayValues();

  for (var i = 0; i < valores.length; i++) {
    var fila = i + 2;
    var id = String(valores[i][0] || '').trim();
    var nombres = String(valores[i][1] || '').trim();
    var apellidos = String(valores[i][2] || '').trim();

    if (!id && !nombres && !apellidos && !String(textos[i][3] || '').trim()) continue;

    if (!id) problemas.push('Fila ' + fila + ': falta el ID');
    if (!nombres || !apellidos) problemas.push('Fila ' + fila + ': falta nombre o apellido');

    var dm = extraerDiaMes_(valores[i][3], textos[i][3]);
    var fechaOk = Boolean(dm) && esCumpleValido_(dm.dia, dm.mes);
    if (!fechaOk) problemas.push('Fila ' + fila + ': fecha inválida');

    // "Activos" cuenta exactamente las filas que el panel muestra, para que
    // el número del menú y el de la web coincidan.
    if (esActivo_(valores[i][4]) && (nombres || apellidos) && fechaOk) activos++;
  }

  return { activos: activos, problemas: problemas, total: valores.length };
}

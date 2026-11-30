/**
 * Auth.gs — Autenticación con usuario y contraseña.
 *
 * - Los hashes viven en Script Properties, nunca en la hoja ni en el repositorio.
 * - La contraseña en claro no se almacena ni se registra en logs.
 * - El token de sesión es aleatorio, caduca y se revoca al cerrar sesión.
 * - Los usuarios se gestionan solo desde el editor (ver Setup.gs).
 */

var PREFIJO_SESION = 'SESS_';
var MAX_INTENTOS = 5;
var VENTANA_BLOQUEO_SEG = 900; // 15 minutos

/* ------------------------------------------------------------------ */
/* Hash                                                                */
/* ------------------------------------------------------------------ */

function hashPassword_(password) {
  var salt = prop_('AUTH_SALT');
  if (!salt) {
    throw apiError_('ERROR_INTERNO', 'Falta AUTH_SALT. Ejecuta setupAuth() antes de crear usuarios.');
  }
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + password,
    Utilities.Charset.UTF_8,
  );
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] & 0xff;
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

/** Comparación en tiempo constante para no filtrar información por temporización. */
function compararSeguro_(a, b) {
  var x = String(a || '');
  var y = String(b || '');
  if (x.length !== y.length) return false;
  var diff = 0;
  for (var i = 0; i < x.length; i++) {
    diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  }
  return diff === 0;
}

/* ------------------------------------------------------------------ */
/* Usuarios                                                            */
/* ------------------------------------------------------------------ */

function leerUsuarios_() {
  var crudo = prop_('AUTH_USERS');
  if (!crudo) return [];
  try {
    var lista = JSON.parse(crudo);
    return Object.prototype.toString.call(lista) === '[object Array]' ? lista : [];
  } catch (e) {
    return [];
  }
}

function guardarUsuarios_(lista) {
  setProp_('AUTH_USERS', JSON.stringify(lista));
}

/* ------------------------------------------------------------------ */
/* Rate limit                                                          */
/* ------------------------------------------------------------------ */

function claveFallo_(usuario) {
  return 'FAIL_' + usuario;
}

function comprobarBloqueo_(usuario) {
  var n = Number(CacheService.getScriptCache().get(claveFallo_(usuario)) || 0);
  if (n >= MAX_INTENTOS) {
    throw apiError_('BLOQUEADO_TEMPORALMENTE', 'Demasiados intentos fallidos. Espera 15 minutos.');
  }
}

function registrarFallo_(usuario) {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get(claveFallo_(usuario)) || 0) + 1;
  cache.put(claveFallo_(usuario), String(n), VENTANA_BLOQUEO_SEG);
  if (n >= MAX_INTENTOS) {
    throw apiError_('BLOQUEADO_TEMPORALMENTE', 'Demasiados intentos fallidos. Espera 15 minutos.');
  }
}

function limpiarFallos_(usuario) {
  CacheService.getScriptCache().remove(claveFallo_(usuario));
}

/* ------------------------------------------------------------------ */
/* Sesiones                                                            */
/* ------------------------------------------------------------------ */

function limpiarSesionesExpiradas_() {
  var props = PropertiesService.getScriptProperties();
  var todo = props.getProperties();
  var ahora = Date.now();
  for (var clave in todo) {
    if (clave.indexOf(PREFIJO_SESION) !== 0) continue;
    try {
      var sesion = JSON.parse(todo[clave]);
      if (!sesion || !sesion.exp || sesion.exp <= ahora) props.deleteProperty(clave);
    } catch (e) {
      props.deleteProperty(clave);
    }
  }
}

/**
 * Valida el token y devuelve la sesión.
 * Lanza NO_AUTORIZADO o SESION_EXPIRADA.
 */
function requireAuth_(token) {
  var t = String(token || '').trim();
  if (!t) throw apiError_('NO_AUTORIZADO', 'Falta el token de sesión.');

  var crudo = prop_(PREFIJO_SESION + t);
  if (!crudo) throw apiError_('NO_AUTORIZADO', 'Sesión inválida.');

  var sesion;
  try {
    sesion = JSON.parse(crudo);
  } catch (e) {
    borrarProp_(PREFIJO_SESION + t);
    throw apiError_('NO_AUTORIZADO', 'Sesión inválida.');
  }

  if (!sesion.exp || sesion.exp <= Date.now()) {
    borrarProp_(PREFIJO_SESION + t);
    throw apiError_('SESION_EXPIRADA', 'La sesión ha caducado.');
  }

  return sesion;
}

/* ------------------------------------------------------------------ */
/* Login / logout                                                      */
/* ------------------------------------------------------------------ */

function login_(payload) {
  var usuario = String(payload.u || '').trim();
  var password = String(payload.p || '');

  if (!usuario || !password) {
    throw apiError_('PARAMETRO_INVALIDO', 'Faltan usuario y contraseña.');
  }

  var clave = usuario.toLowerCase();
  comprobarBloqueo_(clave);

  var usuarios = leerUsuarios_();
  var encontrado = null;
  for (var i = 0; i < usuarios.length; i++) {
    if (String(usuarios[i].u || '').toLowerCase() === clave) {
      encontrado = usuarios[i];
      break;
    }
  }

  // Se calcula el hash siempre para no revelar por tiempo si el usuario existe.
  var hashCalculado = hashPassword_(password);
  var coincide = encontrado ? compararSeguro_(hashCalculado, encontrado.h) : false;

  if (!coincide) {
    registrarFallo_(clave);
    throw apiError_('CREDENCIALES_INVALIDAS', 'Usuario o contraseña incorrectos.');
  }

  limpiarFallos_(clave);

  var ttlHoras = Number(prop_('SESSION_TTL_H') || 12);
  if (!isFinite(ttlHoras) || ttlHoras <= 0) ttlHoras = 12;
  var expiraEn = Date.now() + ttlHoras * 3600 * 1000;

  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');

  setProp_(
    PREFIJO_SESION + token,
    JSON.stringify({
      u: encontrado.u,
      n: encontrado.n || encontrado.u,
      rol: encontrado.rol || 'admin',
      exp: expiraEn,
    }),
  );

  limpiarSesionesExpiradas_();

  return {
    token: token,
    expiraEn: expiraEn,
    usuario: { nombre: encontrado.n || encontrado.u, rol: encontrado.rol || 'admin' },
  };
}

function logout_(token) {
  borrarProp_(PREFIJO_SESION + String(token || '').trim());
  return {};
}

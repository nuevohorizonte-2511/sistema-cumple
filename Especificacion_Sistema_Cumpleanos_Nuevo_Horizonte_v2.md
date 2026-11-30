# Especificación funcional y técnica — Sistema de Cumpleaños IASD Nuevo Horizonte

**Versión:** 2.0 — Documento de construcción del MVP
**Reemplaza a:** `Especificacion_Sistema_Cumpleanos_Nuevo_Horizonte.md` (v1.0)
**Objetivo:** Construir una aplicación web visual y responsive que consulte cumpleaños desde Google Sheets, muestre próximos cumpleaños y calendario mensual, y envíe un resumen automático por correo a dos responsables **con cadencia semanal configurable** (nunca diaria por defecto).

---

## 0. Control de cambios respecto a v1

Esta versión corrige errores de hecho y cierra decisiones que la v1 dejaba abiertas.

| # | Cambio | Motivo |
|---|---|---|
| 1 | **Autenticación definida**: usuario + contraseña, hash en Script Properties, token de sesión | La v1 delegaba la decisión; era el mayor riesgo del proyecto |
| 2 | **Contrato de API completo** con envelope `{ok, data}` / `{ok, error}` | La v1 usaba rutas tipo REST que Apps Script no soporta |
| 3 | **Eliminado "responder con códigos HTTP"** | `ContentService` de Apps Script siempre devuelve 200. Es imposible |
| 4 | **Envío semanal configurable**, no diario | Requisito del cliente: no saturar de correos |
| 5 | **Trigger diario + guardia de cadencia** | Los triggers semanales de Apps Script son menos fiables; un chequeo diario que decide si enviar es más robusto |
| 6 | **CORS resuelto**: `POST` con `Content-Type: text/plain` | Con `application/json` salta preflight `OPTIONS`, que Apps Script no maneja |
| 7 | **Timezone del spreadsheet obligatorio** = `America/Lima` | Si difiere, `getValues()` desplaza un día y los cumpleaños salen mal |
| 8 | **`Observaciones` y año de nacimiento excluidos de la API** | Minimización de datos |
| 9 | **Eliminado endpoint `/api/dashboard` y `/api/month`** | Se derivan en frontend desde `/birthdays`; evita lógica duplicada |
| 10 | **Añadido `noindex`** | Es un directorio de datos personales |
| 11 | **Añadido `MOCK_MODE` + Vitest** | Permite desarrollar sin Google y probar las 10 reglas de fecha |
| 12 | **Fase 0 (spike técnico)** añadida antes de Fase 1 | Validar Netlify→Apps Script antes de construir |
| 13 | **Alcance reducido a 4 pantallas + login** | "Próximos" se integra en el Dashboard; se solapaba con el Calendario |
| 14 | **`HORA_REFERENCIAL` eliminada** | No controlaba nada; inducía a error |
| 15 | **Menú personalizado en el Sheet** | El administrador no técnico necesita validar y generar IDs sin tocar código |

---

## 1. Visión del producto

Sistema sencillo, profesional y mantenible para que la iglesia consulte los cumpleaños de sus miembros y dos encargados reciban **un resumen semanal** que les permita coordinar felicitaciones, publicaciones o actividades.

### Objetivos
- Google Sheets es la fuente de datos principal.
- Dashboard, calendario mensual y directorio con búsqueda.
- Cumpleaños ordenados por próxima ocurrencia, incluso cruzando el año.
- Resumen por correo a dos responsables con **cadencia configurable (semanal por defecto)**.
- Registro de notificaciones para auditoría y prevención de duplicados.
- Frontend desplegado en Netlify; backend en Google Apps Script.
- Acceso restringido a administradores mediante login.

### No objetivos del MVP
- Envío a WhatsApp o redes sociales.
- Gestión de eventos, reservas o asistencia.
- Almacenamiento de fotografías.
- Aplicación móvil nativa.
- Edición de la hoja desde la web.
- Envío diario de correos.
- Multi-iglesia o multi-tenant.

---

## 2. Arquitectura

### 2.1 Decisión

**Netlify (solo frontend estático) + Google Apps Script (backend/API/scheduler/correo) + Google Sheets (datos).**

No se usan Netlify Functions, ni proveedor de correo externo, ni cuenta de servicio, ni base de datos adicional.

```
flowchart TD
    A[Administrador en navegador] -->|HTTPS| B[Frontend estático en Netlify]
    B -->|POST text/plain JSON| C[Web App de Google Apps Script]
    C -->|requireAuth token| C
    C --> D[Google Sheets]
    D --> E[Hoja Cumpleaños]
    D --> F[Hoja Configuración]
    D --> G[Hoja Historial]
    C --> H[Script Properties<br/>hashes + sesiones]
    I[Trigger diario 08:00 Lima] --> C
    C --> J[GmailApp]
    J --> K[Dos responsables]
```

### 2.2 Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + TypeScript + Vite |
| Estilos | Tailwind CSS + Lucide (iconos) |
| Routing | React Router (SPA) |
| Estado/datos | TanStack Query (cache, reintentos, estados de carga) |
| Fechas | `date-fns` con locale `es` |
| Tests | Vitest (lógica de fechas y API client) |
| Backend | Google Apps Script (`.gs` + `clasp`) |
| Datos | Google Sheets |
| Correo | `GmailApp` |
| Hosting | Netlify (estático) |

### 2.3 Comunicación frontend ↔ Apps Script

Este es el punto que más falla en proyectos así. Reglas obligatorias:

1. **Una sola URL** de Web App. Sin rutas REST; se despacha por `action` en el body.
2. **Siempre `POST`.** Nunca `GET` con parámetros (el token quedaría en logs e historial).
3. **`Content-Type: text/plain;charset=utf-8`.** Con `application/json` el navegador dispara un preflight `OPTIONS` que Apps Script **no** responde, y la petición falla. El body es `JSON.stringify(payload)`.
4. **Despliegue del Web App con acceso "Cualquier usuario"** (ejecutar como el propietario). La autorización la hace el token, no Google. Si se elige "Cualquier usuario con cuenta de Google", el navegador recibe una redirección a `accounts.google.com` y el `fetch` falla por CORS.
5. **Toda respuesta se envuelve** con `ContentService.createTextOutput(...).setMimeType(ContentService.MimeType.JSON)`.
6. **El cliente debe tolerar respuestas no-JSON.** Si Apps Script falla a nivel de plataforma devuelve HTML. El cliente detecta `Content-Type` inesperado y muestra error de servicio, nunca un crash.

### 2.4 Fase 0 — Spike técnico obligatorio (≈1 hora)

Antes de construir UI:

1. Crear el proyecto Apps Script con un `doPost` que devuelva `{ok:true, data:{echo: payload}}`.
2. Desplegar como Web App (acceso "Cualquier usuario").
3. Consumirlo desde un `index.html` abierto desde `localhost` y desde Netlify Deploy Preview.
4. Confirmar: JSON de ida y vuelta, sin error CORS, con `text/plain`.
5. Confirmar que una petición con token inválido devuelve `{ok:false, error:{code:"NO_AUTORIZADO"}}`.

**Criterio de salida:** si esto no funciona, se detiene el proyecto y se replantea la arquitectura. No se escribe UI antes de superar la Fase 0.

### 2.5 Seguridad esencial

- Netlify solo sirve archivos estáticos. Cero credenciales, cero lógica privilegiada.
- La hoja permanece privada; se comparte únicamente con las cuentas administrativas que la necesiten.
- La API **no** permite crear, editar ni borrar registros de la hoja. Solo lectura de `Cumpleaños` y `Configuración`, y escritura *append-only* en `Historial`.
- El frontend nunca se considera protegido por ocultar rutas: cada `action` valida el token en el backend.
- Ningún secreto en Git ni en variables `VITE_*` (que son públicas por definición).
- No se exponen año de nacimiento, `Observaciones`, correos ni teléfonos de miembros.
- El Sheet no se publica ni se comparte como "cualquiera con el enlace".

### 2.6 Cabeceras y rastreo

- `public/robots.txt` con `Disallow: /`.
- `<meta name="robots" content="noindex, nofollow">` en `index.html`.
- `netlify.toml` con cabeceras: `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, y `Content-Security-Policy` acorde (permitir solo `self`, la URL de Apps Script y Google Fonts si se usan).

---

## 3. Estructura del Google Sheet

Archivo: `Registro de Cumpleaños — Nuevo Horizonte`.

**Requisito previo:** en *Archivo → Configuración* del Sheet, la zona horaria debe ser **`America/Lima`**. Si no lo es, la lectura de fechas desplaza un día.

### 3.1 Hoja `Cumpleaños`

| Col | Campo | Requerido | Descripción |
|---|---|---:|---|
| A | `ID` | Sí | Único y estable. Formato `BDAY-0001`. **Nunca** el número de fila |
| B | `Nombres` | Sí | Nombres de pila |
| C | `Apellidos` | Sí | Apellidos |
| D | `FechaNacimiento` | Sí | Fecha real. Se guarda el año pero **nunca** se expone |
| E | `Estado` | Sí | `Activo` o `Inactivo` |
| F | `Observaciones` | No | Notas administrativas. **No se envían a la API** |

**Reglas**
- Fila 1 es cabecera y está protegida.
- Validación de datos en `Estado`: lista desplegable `Activo,Inactivo`.
- Validación de datos en `FechaNacimiento`: tipo fecha, entre 1900-01-01 y hoy.
- Formato de fecha en columna D: `dd/MM/yyyy`.
- Registros con `Estado` distinto de `Activo` (comparación sin distinguir mayúsculas ni espacios) se ignoran.
- Registros con fecha vacía o inválida se ignoran y se reportan en `meta.filasIgnoradas`.
- Fechas futuras se consideran inválidas.

**Generación de IDs**
Función `generarIdsFaltantes()` accesible desde el menú del Sheet. Toma el máximo `BDAY-nnnn` existente, rellena los huecos y escribe en las filas sin ID. Es idempotente: ejecutarla dos veces no cambia nada.

### 3.2 Hoja `Configuración`

Formato clave/valor en dos columnas (`Clave`, `Valor`).

| Clave | Ejemplo | Descripción |
|---|---|---|
| `NOMBRE_IGLESIA` | `IASD Nuevo Horizonte` | Encabezado y correo |
| `EMAIL_RESPONSABLE_1` | `r1@example.com` | Destinatario 1 |
| `EMAIL_RESPONSABLE_2` | `r2@example.com` | Destinatario 2 |
| `TIMEZONE` | `America/Lima` | Zona horaria de referencia |
| `FRECUENCIA_ENVIO` | `SEMANAL` | `SEMANAL` \| `QUINCENAL` \| `MENSUAL`. **Nunca diario** |
| `DIA_ENVIO` | `LUNES` | Día de la semana del envío (solo `SEMANAL`/`QUINCENAL`) |
| `DIA_MES_ENVIO` | `1` | Día del mes (solo `MENSUAL`) |
| `HORA_ENVIO` | `08:00` | **Informativa.** La hora real la fija el trigger en Apps Script |
| `DIAS_ANTICIPACION` | `14` | Ventana del resumen: `[hoy, hoy + N]` inclusive |
| `DIAS_RANGO_LISTA` | `60` | Días por defecto en "Próximos cumpleaños" del Dashboard |
| `AVISO_DIA_CUMPLEANOS` | `TRUE` | Incluir cumpleaños de hoy en el correo |
| `AVISO_ANTICIPADO` | `TRUE` | Incluir próximos cumpleaños en el correo |
| `ENVIAR_SI_SIN_CUMPLEANOS` | `FALSE` | Enviar aunque no haya nadie en la ventana |
| `ASUNTO_CORREO` | `🎂 Cumpleaños próximos \| IASD Nuevo Horizonte` | Asunto del correo |
| `REGLA_29_FEBRERO` | `28_FEB` | `28_FEB` \| `01_MAR` |

**Reglas**
- Si `FRECUENCIA_ENVIO` es inválida o falta, se asume `SEMANAL`.
- Si `ENVIAR_SI_SIN_CUMPLEANOS=FALSE` y no hay cumpleaños en la ventana, no se envía correo y se registra `OMITIDO_SIN_CONTENIDO` en el historial (una sola vez por período).
- Si `DIAS_ANTICIPACION` es mayor que la cadencia, el resumen puede repetir personas en dos envíos. Es aceptable y esperado; se documenta.
- Los valores booleanos aceptan `TRUE/FALSE` y `SI/NO`.
- La configuración es de **solo lectura** desde la web. Se modifica en el Sheet.

### 3.3 Hoja `Historial`

| Campo | Descripción |
|---|---|
| `NotificationID` | Clave de idempotencia. Ej.: `RESUMEN-2026-11-30` |
| `FechaHoraUTC` | Timestamp ISO 8601 en UTC |
| `FechaLocal` | Fecha `yyyy-MM-dd` en `America/Lima` de la ejecución |
| `Tipo` | `RESUMEN` \| `PRUEBA` |
| `PeriodoDesde` | Inicio de la ventana incluida |
| `PeriodoHasta` | Fin de la ventana incluida |
| `IDsCumpleaneros` | IDs separados por coma (o `-` si ninguno) |
| `Destinatarios` | Correos separados por coma, deduplicados |
| `Resultado` | `ENVIADO` \| `ERROR` \| `OMITIDO_DUPLICADO` \| `OMITIDO_SIN_CONTENIDO` |
| `Detalle` | Mensaje breve, sin secretos ni datos personales innecesarios |

**Reglas**
- Append-only. No se borra ni se modifica desde la aplicación.
- Toda escritura pasa por `LockService.getScriptLock()`.
- Todo valor se sanitiza antes de escribirse: si empieza por `=`, `+`, `-` o `@`, se prefija con `'` para evitar inyección de fórmulas.
- Retención recomendada: archivar a los 12 meses (manual o con una función de mantenimiento). Se documenta; no se implementa borrado automático en el MVP.

---

## 4. Cálculo y reglas de cumpleaños

### 4.1 Reglas generales

- Zona horaria de referencia: `America/Lima` (UTC-5, sin horario de verano).
- Se comparan **día y mes**. El año de nacimiento se ignora por completo.
- Orden: por próxima ocurrencia ascendente; empate → apellidos, luego nombres, con `localeCompare('es')`.
- El cumpleaños de hoy es `0 días`.
- Se excluyen registros no activos o con fecha inválida.
- **29 de febrero:** si el año no es bisiesto, se celebra el `28_FEB` por defecto (configurable a `01_MAR`). La regla se aplica al calcular la ocurrencia, no al dato guardado.

### 4.2 Próxima ocurrencia

```
hoy = fecha actual en America/Lima, normalizada a medianoche
candidata = (año de hoy, mes, dia)  // ajustando 29/02 según regla
si candidata < hoy:
    candidata = (año de hoy + 1, mes, dia)  // ajustando 29/02 según regla
diasRestantes = diferencia en días calendario entre hoy y candidata
```

**Importante:** la comparación se hace entre fechas normalizadas a medianoche, nunca entre timestamps. Si `candidata == hoy`, `diasRestantes = 0` (no se adelanta al año siguiente).

### 4.3 Dónde se calcula

El backend devuelve `dia`, `mes` y `serverToday` (fecha Lima). **El frontend calcula** `proximaOcurrencia` y `diasRestantes` con un módulo TypeScript puro y testeado (`src/lib/birthdays.ts`).

Razones:
- Evita duplicar la lógica en `.gs` y `.ts`.
- Permite testear con Vitest sin tocar Google.
- El caché del backend no se invalida al cambiar de día.
- `serverToday` garantiza que el cálculo no depende del reloj del usuario.

### 4.4 Métricas del Dashboard

| Métrica | Definición |
|---|---|
| `Cumpleaños de hoy` | `diasRestantes === 0` |
| `Próximos 7 días` | `0 <= diasRestantes <= 7` |
| `Cumpleaños este mes` | `mes === mes actual`. **Incluye** el de hoy; las tarjetas no son mutuamente excluyentes |
| `Personas registradas` | Registros activos y con fecha válida |

### 4.5 Casos de prueba obligatorios

1. Cumpleaños hoy → 0 días.
2. Cumpleaños mañana → 1 día.
3. Hoy 31/12, cumpleaños 01/01 → 1 día.
4. Hoy 01/01, cumpleaños 31/12 → 364/365 días.
5. Dos personas el mismo día → orden por apellidos.
6. Registro inactivo → excluido.
7. Fecha inválida o vacía → excluida y reportada.
8. 29/02 en año bisiesto → se celebra el 29.
9. 29/02 en año no bisiesto → 28/02 (o 01/03 si se configura).
10. Trigger a las 23:50 hora Lima, 04:50 UTC del día siguiente → usa la fecha de Lima, no la UTC.
11. Año nuevo completo: todas las personas aparecen en los siguientes 366 días.

---

## 5. Autenticación y sesión

### 5.1 Modelo

Login de aplicación con **usuario y contraseña por persona** (no cuenta compartida), verificado íntegramente en el backend.

**Un usuario por responsable** (`admin1`, `admin2`, …) para que el historial registre quién ejecutó un envío manual.

### 5.2 Almacenamiento

Todo en **Script Properties** de Apps Script. Nunca en el Sheet, nunca en Git, nunca en el bundle.

| Propiedad | Contenido |
|---|---|
| `AUTH_SALT` | Salt aleatorio de 32 bytes en hex. Se genera una vez |
| `AUTH_USERS` | JSON: `[{"u":"admin1","h":"<sha256 hex>","n":"Nombre visible","rol":"admin"}]` |
| `SESS_<token>` | JSON: `{"u":"admin1","exp":1735689600000}` |
| `SESSION_TTL_H` | Duración de sesión en horas (12 por defecto) |

**Hash:** `Utilities.computeDigest(SHA_256, AUTH_SALT + password)` en hex. La contraseña en claro nunca se almacena ni se registra en logs.

### 5.3 Flujo

```
POST { action:"login", u:"admin1", p:"..." }
  → rate limit: 5 fallos en 15 min ⇒ BLOQUEADO_TEMPORALMENTE
  → compara hash con comparación de tiempo constante
  → genera token = Utilities.getUuid()
  → guarda SESS_<token> = {u, exp}
  → limpia sesiones expiradas
  ← { ok:true, data:{ token, expiraEn, usuario:{ nombre, rol } } }
```

Toda petición posterior incluye `token`. `requireAuth(token)` valida existencia y `exp > ahora`; si falla devuelve `NO_AUTORIZADO` o `SESION_EXPIRADA`.

```
POST { action:"logout", token } → elimina SESS_<token> → { ok:true }
```

### 5.4 Reglas de seguridad

- Error de login **siempre genérico**: "Usuario o contraseña incorrectos". Nunca revelar si el usuario existe.
- Contraseña mínima: 12 caracteres.
- Comparación de hash en tiempo constante (recorrer todos los caracteres con XOR acumulado).
- Rate limit por usuario en `CacheService` (`FAIL_<usuario>`), protegido con `LockService`.
- El token se guarda en `sessionStorage`. Cerrar la pestaña cierra la sesión.
- La contraseña nunca se guarda en el navegador.
- Auto-logout en el frontend cuando vence `expiraEn`, más botón explícito "Cerrar sesión".
- Cualquier respuesta con `error.code` de autenticación limpia el token y redirige a `/login`.

### 5.5 Gestión de usuarios

Funciones que **solo se ejecutan desde el editor de Apps Script**, nunca desde la web:

- `setupAuth()` — genera `AUTH_SALT` si no existe.
- `addAdminUser(usuario, password, nombre)` — crea o actualiza.
- `removeAdminUser(usuario)` — elimina y revoca sus sesiones.
- `listAdminUsers()` — lista usuarios sin hashes.

### 5.6 Limitación declarada

Esto es un login de aplicación, no identidad federada. No hay 2FA ni SSO. Es adecuado para 2–3 responsables de una iglesia con datos de baja criticidad (nombres y día/mes de nacimiento). Se documenta explícitamente para que nadie asuma garantías mayores.

**Ruta de migración:** el contrato `login → token` se mantiene si en el futuro se adopta Google Sign-In. Solo cambia el mecanismo que emite el token.

---

## 6. Requerimientos funcionales

### RF-01 — Login
- Formulario usuario + contraseña.
- Mensaje de error genérico.
- Estado de carga en el botón, deshabilitado durante la petición.
- Redirección a `/` si ya hay sesión válida.
- Indicador de bloqueo cuando se superan los intentos.

### RF-02 — Dashboard
- Encabezado `Cumpleaños | IASD Nuevo Horizonte`.
- Fecha actual en `America/Lima` (desde `serverToday`, no del reloj local).
- Cuatro tarjetas: hoy, próximos 7 días, este mes, personas registradas.
- Bloque `Cumpleaños de hoy` con destacado discreto.
- Bloque `Próximos cumpleaños` (rango `DIAS_RANGO_LISTA`, con opción de ampliar).
- Mini calendario del mes actual.
- Indicador de sincronización: hora de última consulta exitosa.
- Acceso a vista completa de calendario y directorio.

### RF-03 — Próximos cumpleaños
- Nombre completo, día/mes, etiqueta de proximidad.
- Orden por próxima ocurrencia ascendente.
- Etiquetas: `Hoy`, `Mañana`, `En N días`. A partir de 30 días, mostrar la fecha en lugar de "En N días".
- Estado vacío ilustrado con mensaje claro.
- Botón "Ver más" que amplía el rango sin recargar.

### RF-04 — Calendario mensual
- Vista de mes con marcadores por día.
- Selector de mes y año (navegación, no formulario libre).
- Al seleccionar un día, panel con las personas de esa fecha.
- Responsive: en móvil, lista debajo del calendario.
- Navegable con teclado (flechas entre días, `Enter` para seleccionar).
- El año solo afecta al calendario; nunca se muestra el año de nacimiento.

### RF-05 — Directorio
- Listado de registros activos.
- Búsqueda por nombres y apellidos, sin distinguir tildes ni mayúsculas.
- Filtro por mes de cumpleaños.
- Orden seleccionable: alfabético o cronológico.
- No muestra año de nacimiento ni `Observaciones`.
- Sin edición en el MVP.

### RF-06 — Notificaciones por correo
- **Cadencia configurable: `SEMANAL` (por defecto), `QUINCENAL` o `MENSUAL`. Nunca diaria.**
- Un único correo por período a ambos destinatarios (deduplicados si coinciden).
- Contenido: cumpleaños de hoy (si aplica) + próximos dentro de `DIAS_ANTICIPACION`.
- Si no hay nadie en la ventana y `ENVIAR_SI_SIN_CUMPLEANOS=FALSE`, no se envía.
- Registrar el resultado siempre.
- Nunca duplicar un envío del mismo período.
- En caso de error, registrar `ERROR` sin marcar éxito.
- Ejecución manual disponible para el administrador.

### RF-07 — Correo
HTML responsive, legible también sin CSS avanzado (tablas, estilos inline).

Contenido:
- Nombre de la iglesia.
- Período cubierto y fecha de generación.
- Cumpleaños de hoy, destacados.
- Próximos cumpleaños agrupados por fecha.
- Nombre completo y día/mes.
- Indicador de días restantes.
- Mensaje breve de cordialidad.
- Aviso de correo automático.

Asunto por defecto: `🎂 Cumpleaños próximos | IASD Nuevo Horizonte`.

### RF-08 — Historial
- Envíos recientes, más nuevo primero.
- Filtros por fecha (rango) y resultado.
- Columnas: período, fecha/hora, tipo, destinatarios, resultado.
- Los errores se muestran con mensaje entendible, sin detalles técnicos ni secretos.
- Solo lectura.

### RF-09 — Configuración
- Muestra destinatarios, cadencia, día de envío, ventana de anticipación y nombre de la iglesia.
- Explica claramente que se modifica en el Google Sheet.
- No muestra secretos ni hashes.
- No permite cambiar destinatarios desde la web.

### RF-10 — Panel de salud (nuevo)
- Última ejecución del trigger (fecha/hora y resultado).
- Último envío exitoso.
- Próximo envío calculado según cadencia.
- Errores de las últimas 5 ejecuciones.
- Filas ignoradas por datos inválidos (cantidad y motivo, sin nombres).

### RF-11 — Estados y errores
- Skeleton de carga en cada vista.
- Error de lectura con botón "Reintentar".
- Estado vacío cuando no hay registros.
- Hora de última actualización visible.
- Nunca presentar datos cacheados como actuales sin indicarlo.
- Nunca reemplazar datos válidos por una lista vacía ante un error: mostrar el error.

---

## 7. Diseño de interfaz

### 7.1 Dirección visual

Moderna, profesional, cálida y comunitaria. Sin aspecto de plantilla genérica.

**Paleta**
- Fondo: marfil/crema suave (`#FAF7F2`).
- Superficies: blanco.
- Texto principal: azul petróleo muy oscuro (`#12212B`).
- Primario: azul petróleo (`#1F4E5F`).
- Acento: dorado suave (`#C9A227`) y pasteles para estados.
- Contraste mínimo AA. Los estados nunca dependen solo del color (siempre icono o texto).

**Tipografía:** Inter o Manrope, con fallback a system-ui. Escala 12/14/16/20/24/32.

**Estilo:** cards con bordes suaves, espaciado generoso, iconos Lucide, sombras sutiles, animaciones de 150–200 ms. Sin decoración gratuita.

### 7.2 Navegación

Cuatro secciones más login:

- Dashboard (`/`)
- Calendario (`/calendario`)
- Directorio (`/directorio`)
- Historial (`/historial`)

Barra lateral en desktop, barra inferior en móvil. Cabecera con nombre de la iglesia y menú de usuario (nombre + cerrar sesión).

### 7.3 Accesibilidad

- `lang="es"` en `<html>`.
- Skip link "Saltar al contenido".
- Foco visible en todos los interactivos.
- Modales con foco atrapado y cierre con `Esc`.
- Calendario navegable con teclado.
- `aria-label` en iconos sin texto.
- Respeta `prefers-reduced-motion`.

### 7.4 Responsive

- Móvil (<640): una columna, barra inferior, calendario simplificado.
- Tablet (640–1024): dos columnas en dashboard.
- Desktop (>1024): layout con sidebar.

---

## 8. Contrato de API

### 8.1 Forma general

**URL única** (la del Web App desplegado). Siempre `POST`.

```http
POST <WEB_APP_URL>
Content-Type: text/plain;charset=utf-8

{"action":"birthdays","token":"..."}
```

**Éxito**
```json
{ "ok": true, "data": { }, "meta": { "serverTime": "2026-11-30T13:05:00Z", "serverToday": "2026-11-30" } }
```

**Error**
```json
{ "ok": false, "error": { "code": "NO_AUTORIZADO", "message": "Sesión inválida o expirada" } }
```

`meta` se incluye en todas las respuestas.

### 8.2 Códigos de error

| Código | Significado |
|---|---|
| `PARAMETRO_INVALIDO` | Body malformado, `action` desconocida o parámetros incorrectos |
| `CREDENCIALES_INVALIDAS` | Usuario o contraseña incorrectos (genérico) |
| `BLOQUEADO_TEMPORALMENTE` | Demasiados intentos fallidos |
| `NO_AUTORIZADO` | Token ausente o inválido |
| `SESION_EXPIRADA` | Token vencido |
| `ERROR_LECTURA_HOJA` | No se pudo leer el Sheet |
| `ERROR_ENVIO_CORREO` | Falló el envío |
| `CUOTA_EXCEDIDA` | Cuota de Gmail o de Apps Script agotada |
| `ERROR_INTERNO` | Fallo no clasificado |

El frontend decide por `ok` y `error.code`. **Nunca** por el status HTTP (siempre 200).

### 8.3 Acciones

| `action` | Auth | Payload | Devuelve |
|---|---|---|---|
| `login` | No | `{u, p}` | `{token, expiraEn, usuario:{nombre, rol}}` |
| `logout` | Sí | `{token}` | `{}` |
| `birthdays` | Sí | `{token}` | `{personas:[{id, nombres, apellidos, dia, mes}], totalActivos, filasIgnoradas, serverToday}` |
| `config` | Sí | `{token}` | `{nombreIglesia, destinatarios[], frecuencia, diaEnvio, diasAnticipacion, diasRangoLista, regla29Febrero}` |
| `history` | Sí | `{token, desde?, hasta?, resultado?, limit?}` | `{registros:[...], total}` |
| `preview` | Sí | `{token}` | `{asunto, html, periodo:{desde,hasta}, destinatarios[], cumpleanos[]}` |
| `sendTest` | Sí | `{token}` | `{enviadoA[], notificationId}` |
| `status` | Sí | `{token}` | `{ultimaEjecucion, ultimoEnvio, proximoEnvio, erroresRecientes[], filasIgnoradas}` |

**Notas**
- `birthdays` **no** incluye año de nacimiento ni `Observaciones`.
- `sendTest` envía solo a las direcciones ya configuradas; no acepta un destinatario arbitrario del cliente.
- `preview` no envía correo ni escribe en el historial.
- `limit` en `history` se acota entre 1 y 200 (por defecto 50).

### 8.4 Validaciones del backend

- Tamaño máximo del body: 8 KB. Se rechaza lo mayor con `PARAMETRO_INVALIDO`.
- `action` debe pertenecer a la lista; cualquier otra cosa se rechaza.
- Todos los valores que se escriban en el Sheet se sanitizan contra inyección de fórmulas.
- No existe ningún endpoint que acepte rangos de celdas ni consultas arbitrarias.
- Logs sin datos personales: solo `action`, código de resultado y duración.

---

## 9. Notificaciones: cadencia, idempotencia y trigger

### 9.1 Trigger diario con guardia de cadencia

Un **único trigger diario** a las 08:00 (`America/Lima`) ejecuta `dailyCheck()`.

```
dailyCheck():
  1. hoy = fecha en America/Lima
  2. config = leer Configuración
  3. si !esDiaDeEnvio(hoy, config) → registrar salida silenciosa y terminar
  4. periodo = calcularPeriodo(hoy, config)
  5. personas = cumpleaños en [hoy, hoy + DIAS_ANTICIPACION]
  6. si personas está vacío y ENVIAR_SI_SIN_CUMPLEANOS=FALSE:
        registrar OMITIDO_SIN_CONTENIDO y terminar
  7. notificationId = "RESUMEN-" + hoy (yyyy-MM-dd)
  8. si existe NotificationID con Resultado=ENVIADO → registrar OMITIDO_DUPLICADO y terminar
  9. LockService.getScriptLock() con timeout 30 s
 10. construir HTML, enviar con GmailApp a destinatarios deduplicados
 11. registrar ENVIADO (o ERROR con detalle)
 12. liberar lock
```

**Por qué trigger diario y no semanal:** los triggers de Apps Script pueden retrasarse hasta ~1 hora y los semanales son menos fiables. Un chequeo diario que decide si enviar es más robusto y permite reintentos el mismo día si hubo error.

**Retraso esperado:** si el trigger se ejecuta a las 23:50 hora Lima, `hoy` sigue siendo la fecha de Lima. El cálculo nunca usa UTC.

### 9.2 Idempotencia

- Clave: `RESUMEN-<yyyy-MM-dd>` con la fecha de Lima.
- Se omite si ya existe un registro con esa clave y `Resultado=ENVIADO`.
- Si el último intento del mismo día terminó en `ERROR`, **se permite reintentar** (no se marca como duplicado).
- `LockService` evita que el trigger y una ejecución manual simultánea envíen dos veces.

### 9.3 Ejecución manual

Dos modos, ambos desde el menú del Sheet o desde el panel de salud:

| Modo | Envía correo | Escribe historial |
|---|---|---|
| **Vista previa** | No | No |
| **Enviar prueba** | Sí, a los destinatarios configurados | Sí, con `Tipo=PRUEBA` |

La prueba usa `Tipo=PRUEBA`, por lo que **no** bloquea el envío real del período.

### 9.4 Cuotas

- `GmailApp` en cuenta Workspace: 1.500 destinatarios/día. En Gmail personal: 100/día. Con 2 destinatarios y cadencia semanal, el margen es enorme.
- Se recomienda una cuenta **Workspace** para el script.
- Si se alcanza la cuota, registrar `CUOTA_EXCEDIDA` y no reintentar hasta el día siguiente.
- Tiempo máximo de ejecución de Apps Script: 6 min. El proceso completo debe quedar muy por debajo (objetivo < 20 s con 500 registros).

### 9.5 Caché

- `CacheService.getScriptCache()` para `birthdays` y `config`, TTL 300 s.
- Se invalida manualmente desde el menú del Sheet ("Refrescar caché") tras editar datos.
- `meta.serverTime` indica siempre el momento real del cálculo.

---

## 10. Gestión de datos y sincronización

- El navegador nunca accede a Google Sheets directamente.
- Apps Script accede mediante los permisos del propietario del script.
- No se almacenan copias de datos personales fuera de Google.
- La UI consulta al cargar y al refrescar manualmente.
- Caché máximo 5 minutos, siempre con indicación de última actualización.
- Si el Sheet falla, se muestra el error y se conserva el último dato válido en pantalla, marcado como desactualizado. Nunca se sustituye por una lista vacía silenciosa.
- `MOCK_MODE` (`VITE_MOCK=true`) permite trabajar con `src/mocks/birthdays.json` sin backend. Los datos de demostración llevan nombres ficticios y el aviso "Datos de demostración" visible en la UI.

---

## 11. Despliegue

### 11.1 Repositorio

```
/
├─ frontend/
│  ├─ src/
│  │  ├─ components/
│  │  ├─ pages/
│  │  ├─ lib/
│  │  │  ├─ birthdays.ts      # lógica pura de fechas (testeada)
│  │  │  ├─ api.ts            # cliente de la API
│  │  │  └─ auth.ts           # token, sesión, guardas
│  │  ├─ mocks/birthdays.json
│  │  └─ main.tsx
│  ├─ netlify.toml
│  └─ public/robots.txt
├─ apps-script/
│  ├─ appsscript.json
│  ├─ Code.gs
│  ├─ Auth.gs
│  ├─ Birthdays.gs
│  ├─ Notifications.gs
│  ├─ SheetMenu.gs
│  └─ Setup.gs
└─ docs/
   ├─ CONFIGURACION.md
   ├─ DESPLIEGUE.md
   └─ PRUEBAS.md
```

### 11.2 Netlify

- Build: `npm run build`. Publish: `dist`.
- Redirección SPA: `/* /index.html 200`.
- Variables `VITE_*` solo para valores públicos: `VITE_API_URL`, `VITE_MOCK`.
- `netlify.toml` con cabeceras de seguridad y `X-Robots-Tag: noindex`.

### 11.3 Apps Script

- Proyecto independiente del Sheet (o asociado, pero con el Sheet ID en Script Properties).
- Zona horaria del proyecto: `America/Lima`.
- Desplegar como Web App: *Ejecutar como: yo* / *Quién tiene acceso: cualquier usuario*.
- Documentar la URL y el ID del despliegue.
- Scopes mínimos: `spreadsheets`, `gmail.send`, `script.external_request` (si se usa), `script.scriptapp` (triggers).
- `installDailyTrigger()` crea el trigger de forma idempotente (borra los existentes antes de crear).

### 11.4 Pruebas de despliegue

- Login correcto e incorrecto.
- Bloqueo tras 5 intentos.
- Token expirado → redirección a login.
- CORS desde el dominio de Netlify.
- Recarga de rutas SPA.
- Lectura de datos reales del Sheet.
- Vista previa del correo.
- Envío de prueba.
- Ejecución manual del trigger.
- Zona horaria en el cambio de día.
- Error simulado de Sheet y de correo.
- Móvil y teclado.

---

## 12. Pruebas de aceptación

El MVP está listo cuando:

1. La Fase 0 (spike CORS) está superada y documentada.
2. Solo se muestran registros activos y con fecha válida.
3. Los 11 casos de §4.5 pasan en Vitest.
4. Los cumpleaños se ordenan correctamente cruzando el año.
5. Calendario y directorio coinciden con la lista.
6. La búsqueda funciona sin tildes y sin distinguir mayúsculas.
7. Sin token, ninguna `action` devuelve datos.
8. Tras 5 intentos fallidos, la cuenta se bloquea 15 minutos.
9. El envío de prueba llega solo a los destinatarios configurados.
10. El resumen semanal se envía el día configurado y no otros días.
11. Un segundo intento el mismo día no duplica el correo.
12. Tras un `ERROR`, se permite reintentar el mismo día.
13. El historial refleja cada intento con su resultado.
14. `noindex` está activo y el sitio no aparece en buscadores.
15. Funciona en desktop, tablet, móvil y con teclado.
16. El build de producción compila sin errores ni warnings de TypeScript.

---

## 13. Fases de desarrollo

### Fase 0 — Spike técnico (≈1 h)
Proyecto Apps Script mínimo, despliegue, `POST` con `text/plain`, JSON de ida y vuelta desde Netlify Deploy Preview.

### Fase 1 — Base visual y datos (2–3 días)
Estructura, Tailwind, layout, `lib/birthdays.ts` + tests, `MOCK_MODE`, Dashboard, Calendario, Directorio, estados de carga/error/vacío, responsive.

### Fase 2 — Backend y autenticación (1–2 días)
`doPost` con despacho por `action`, envelope de errores, `Auth.gs`, login/logout/sesiones, rate limit, menú del Sheet, lectura de `Cumpleaños` y `Configuración`, caché.

### Fase 3 — Correo y trigger (1–2 días)
Plantilla HTML, `preview`, `sendTest`, `dailyCheck` con guardia de cadencia, idempotencia, `LockService`, historial, panel de salud.

### Fase 4 — Refinamiento y despliegue (1 día)
Accesibilidad, pruebas end-to-end, documentación (`CONFIGURACION.md`, `DESPLIEGUE.md`, `PRUEBAS.md`), despliegue en Netlify.

**Total estimado: 5–8 días de trabajo efectivo.**

---

## 14. Anexo A — Script Properties

| Propiedad | Obligatoria | Descripción |
|---|---|---|
| `SPREADSHEET_ID` | Sí | ID del Sheet de cumpleaños |
| `AUTH_SALT` | Sí | Generada por `setupAuth()` |
| `AUTH_USERS` | Sí | Gestionada por `addAdminUser()` / `removeAdminUser()` |
| `SESSION_TTL_H` | No | Por defecto `12` |

## 15. Anexo B — Funciones de administración (editor de Apps Script)

| Función | Propósito |
|---|---|
| `setupAuth()` | Genera el salt e inicializa `AUTH_USERS` vacío |
| `addAdminUser(u, p, n)` | Crea o actualiza un usuario |
| `removeAdminUser(u)` | Elimina el usuario y revoca sus sesiones |
| `listAdminUsers()` | Lista usuarios sin hashes |
| `installDailyTrigger()` | Crea el trigger diario a las 08:00 Lima (idempotente) |
| `removeDailyTrigger()` | Elimina los triggers existentes |
| `generarIdsFaltantes()` | Rellena IDs vacíos en la hoja |
| `validarHoja()` | Reporta filas inválidas sin exponer datos personales |
| `refrescarCache()` | Invalida el caché de lectura |
| `verEstado()` | Muestra última ejecución, próximo envío y errores recientes |

## 16. Anexo C — Variables de entorno del frontend

| Variable | Ejemplo | Pública |
|---|---|---|
| `VITE_API_URL` | `https://script.google.com/macros/s/AKfy.../exec` | Sí |
| `VITE_MOCK` | `false` | Sí |

Ninguna variable `VITE_*` contiene secretos. La URL del Web App es pública por diseño; la seguridad depende del token, no de ocultar la URL.

---

## 17. Prompt inicial para OpenCode

Construye el MVP de `Sistema de Cumpleaños — IASD Nuevo Horizonte` siguiendo esta especificación v2.

Antes de programar:
1. Inspecciona el repositorio y el estado actual. No sobrescribas ni elimines trabajo existente.
2. Ejecuta la **Fase 0** y reporta el resultado antes de escribir UI.
3. Identifica qué credenciales, datos o configuración se necesitan; nunca inventes credenciales ni las guardes en el repositorio.
4. Implementa por fases, verificando `npm run build` y `npm test` después de cada una.

Requisitos:
- Frontend React + TypeScript + Vite, responsive y accesible, con Login, Dashboard, Calendario, Directorio e Historial.
- Google Sheets como fuente de datos, consultado exclusivamente desde Google Apps Script.
- Netlify solo como hosting del frontend estático. Sin Netlify Functions.
- Autenticación usuario/contraseña con token de sesión verificado en el backend.
- Envío **semanal configurable** (nunca diario), con trigger diario y guardia de cadencia.
- Zona horaria `America/Lima` en script, spreadsheet y cálculo.
- Registro de envíos append-only con idempotencia y `LockService`.
- `noindex` y cabeceras de seguridad.
- `MOCK_MODE` con datos de demostración claramente identificados.
- Tests de Vitest para las 11 reglas de fecha.
- Documentación de configuración, desarrollo local, despliegue y pruebas.
- Si falta configuración, construir de forma que se pueda probar con datos de demostración, sin simular un envío real.

No declares una integración como funcional hasta probarla. Prioriza una solución simple, mantenible, segura y de bajo costo.

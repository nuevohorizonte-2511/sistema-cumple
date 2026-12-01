# Instalación del backend (Google Apps Script)

Tiempo estimado: **15–20 minutos**. No necesitas instalar nada.

---

## Antes de empezar

- Una cuenta de Google **con Gmail** (idealmente de Workspace).
- La hoja de cálculo creada (o créala vacía; el script le pone las pestañas).

> **No hace falta configurar `SPREADSHEET_ID`.** Si abres Apps Script desde la hoja,
> el script queda vinculado y encuentra la hoja automáticamente.

---

## Paso 1 — Crear la hoja y abrir Apps Script

1. Crea un Google Sheet llamado `Registro de Cumpleaños — Nuevo Horizonte`.
2. **Archivo → Configuración → Zona horaria: `America/Lima`.** ⚠️ Obligatorio.
3. En la hoja: **Extensiones → Apps Script**.

---

## Paso 2 — Pegar los archivos

En el editor verás un archivo llamado `Code.gs`. **Renómbralo a `Utils`** (clic en los
tres puntos → Cambiar nombre) y pega el contenido de `Utils.gs`.

Después, para cada archivo restante: **+ → Secuencia de comandos** y pega el contenido.

| Nombre en el editor | Archivo de esta carpeta |
|---|---|
| `Utils` | `Utils.gs` |
| `Config` | `Config.gs` |
| `Auth` | `Auth.gs` |
| `Birthdays` | `Birthdays.gs` |
| `Notifications` | `Notifications.gs` |
| `SheetMenu` | `SheetMenu.gs` |
| `Setup` | `Setup.gs` |
| `Main` | `Main.gs` |

Los nombres deben ser exactos (sin `.gs`). El orden no importa.

### Paso 2b — (Opcional) El manifiesto

Si quieres que el proyecto declare la zona horaria y los permisos desde el inicio:

1. **Configuración del proyecto** (⚙️) → marca **"Mostrar el archivo de manifiesto
   `appsscript.json` en el editor"**.
2. Vuelve al editor, abre `appsscript.json` y reemplaza todo por el contenido de
   `appsscript.json` de esta carpeta.

Si no lo haces, no pasa nada: la zona horaria la configuras en el paso 3 y los permisos
Google los pide solos la primera vez.

> ⚠️ **`oauthScopes` es una lista blanca.** Si lo declaras, todo lo que no aparezca ahí
> queda denegado, aunque el código lo use. Debe incluir
> `script.container.ui`, que es el permiso de los diálogos del menú (vista previa y
> avisos). Sin él verás:
>
> ```
> Los permisos especificados no son suficientes para llamar a Ui.showModalDialog.
> Permisos necesarios: https://www.googleapis.com/auth/script.container.ui
> ```
>
> Si prefieres no mantener la lista, **borra el bloque `oauthScopes` entero**: Apps
> Script deduce los permisos del código y se evita este tipo de error.

---

## Paso 3 — Zona horaria del proyecto

**Configuración del proyecto** (⚙️) → **Zona horaria: `America/Lima`** → Guardar.

Debe coincidir con la de la hoja. Si no coinciden, los cumpleaños pueden aparecer
corridos un día.

---

## Paso 4 — Preparar la hoja

1. En el editor, selecciona la función **`setupSheet`** en el desplegable de arriba.
2. Pulsa **Ejecutar**.
3. Google pedirá autorización:
   - *Revisar permisos* → elige tu cuenta.
   - *Avanzado* → **Ir a (nombre del proyecto) (no seguro)**.
     Esto es normal: es tu propio script, no una app de terceros.
   - Acepta los permisos.

Esto crea las pestañas `Cumpleaños`, `Configuración` e `Historial`, con encabezados,
validaciones y los valores por defecto.

> **Importante:** además guarda el ID de la hoja en las propiedades del script. Sin eso,
> el envío automático de los lunes fallaría con "No se encontró la hoja", porque un
> trigger se ejecuta sin ninguna hoja abierta. Si alguna vez ves ese error, ejecuta
> `setupSheet()` o `configurarSpreadsheetId()` de nuevo desde el editor.

---

## Paso 5 — Configurar destinatarios

Vuelve a la hoja. En la pestaña **`Configuración`**, rellena:

| Clave | Qué poner |
|---|---|
| `EMAIL_RESPONSABLE_1` | correo del primer responsable |
| `EMAIL_RESPONSABLE_2` | correo del segundo responsable |

Revisa también:

| Clave | Por defecto | Nota |
|---|---|---|
| `FRECUENCIA_ENVIO` | `SEMANAL` | `SEMANAL`, `QUINCENAL` o `MENSUAL` |
| `DIA_ENVIO` | `LUNES` | Día de la semana del envío |
| `DIAS_ANTICIPACION` | `14` | Cuántos días hacia adelante incluye el correo |

> `HORA_ENVIO` **no existe** a propósito: la hora real la fija el trigger (paso 8).

---

## Paso 6 — Crear tu usuario

1. En el editor de Apps Script, ejecuta **`setupAuth`** (una sola vez).
2. Ve a la **hoja de cálculo**, recarga (F5) y abre **Cumpleaños → Crear o cambiar
   usuario…**
3. Rellena usuario, nombre visible y contraseña, y pulsa **Guardar**.

La contraseña debe tener **12 caracteres o más**. Se guarda como hash en las
propiedades del script: **no se escribe en ningún archivo**.

> ⚠️ **Nunca pongas una contraseña en un archivo del proyecto** (ni en `Setup.gs` ni en
> un `crearMiUsuario()` temporal). Si lo haces, acaba en el historial de Git y, si el
> repositorio es público, en Internet. Para cambiar una contraseña, usa el mismo menú:
> si el usuario ya existe, se actualiza.

Para crear un segundo usuario, repite el paso 2 con otro nombre de usuario.

---

## Paso 7 — Desplegar la Web App

1. **Implementar → Nueva implementación**.
2. Tipo: **Aplicación web**.
3. Configuración:

   | Campo | Valor |
   |---|---|
   | Descripción | `Cumpleaños v1` |
   | Ejecutar como | **Yo** |
   | Quién tiene acceso | **Cualquier usuario** |

4. **Implementar** → copia la **URL de la aplicación web** (termina en `/exec`).

> ⚠️ **El error más común:** cada vez que cambies el código tienes que ir a
> **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar**.
> Si no, la URL `/exec` sigue sirviendo el código viejo.

> No elijas "Cualquier usuario con cuenta de Google": el navegador recibiría una
> redirección a `accounts.google.com` y la web fallaría por CORS.

---

## Paso 8 — Instalar el trigger diario

1. Selecciona la función **`installDailyTrigger`** y ejecuta.

Crea un trigger diario a las 08:00 (hora de Lima). La función decide cada día si toca
enviar según `FRECUENCIA_ENVIO`, así que no hay que crear triggers semanales.

---

## Paso 9 — Conectar el frontend

En Netlify → **Site configuration → Environment variables**:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | la URL `/exec` del paso 7 |
| `VITE_MOCK` | `false` |

Vuelve a desplegar el sitio. Ya puedes entrar con tu usuario y contraseña.

---

## Paso 10 — Probar

En la hoja, menú **Cumpleaños**:

| Opción | Qué hace |
|---|---|
| Validar hoja | Lista filas con problemas (sin mostrar nombres) |
| Generar IDs faltantes | Rellena la columna ID |
| Vista previa del correo | Muestra exactamente lo que se enviará |
| Enviar correo de prueba | Envía un correo real a los destinatarios |
| Refrescar caché | Fuerza a releer la hoja |
| Ver estado | Frecuencia, próximo envío, usuarios, trigger |
| Crear o cambiar usuario… | Crea un usuario o cambia su contraseña sin tocar código |

Si el menú no aparece, recarga la hoja.

> **`verEstado` desde el editor:** solo escribe el resultado en el registro de
> ejecución. El diálogo lo abre el menú (**Cumpleaños → Ver estado**). Si lo ejecutas
> desde el desplegable del editor, el diálogo no se muestra y la ejecución se queda
> esperando hasta el límite de 6 minutos.

### Caché: cuánto tarda en verse un cambio

El script guarda la lectura de la hoja **5 minutos** para no golpear la hoja en cada
petición. Por eso, si editas la hoja y recargas la web, puede que aún veas los datos
anteriores. Tres formas de forzarlo:

| Forma | Alcance |
|---|---|
| Botón **Actualizar** en el panel | Invalida la caché del script y recarga los datos |
| Menú **Cumpleaños → Refrescar caché** | Invalida la caché para todos |
| Esperar 5 minutos | Se renueva sola |

---

## Problemas frecuentes

| Síntoma | Causa | Solución |
|---|---|---|
| La web dice "respuesta inesperada" | El despliegue no es "cualquier usuario" o la URL no termina en `/exec` | Revisa el paso 7 |
| "Sesión inválida" al entrar | `AUTH_SALT` no existe | Ejecuta `setupAuth` y vuelve a crear el usuario |
| Los cambios de código no se aplican | Falta una **nueva versión** del despliegue | Implementar → Gestionar implementaciones → Nueva versión |
| Los cumpleaños salen un día corrido | Zona horaria distinta entre hoja y proyecto | Pon `America/Lima` en ambos |
| No llega el correo | Destinatarios vacíos o sin permiso de Gmail | Revisa `Configuración` y los permisos del paso 4 |
| "No se encontró la hoja" | Falta el ID guardado (los triggers no tienen hoja activa) | Ejecuta `setupSheet()` o `configurarSpreadsheetId()` desde el editor |
| Solo aparecen algunas personas | Falta nombre y apellido, fecha inválida o estado distinto de «Activo» | El panel muestra un aviso con el número de filas; menú Cumpleaños → Validar hoja |
| Edito la hoja y el panel no cambia | Caché de 5 minutos del script | Botón Actualizar en el panel, o menú Cumpleaños → Refrescar caché |
| `verEstado` se queda 6 minutos y da timeout | El diálogo no se puede abrir desde el editor | Usa el menú Cumpleaños → Ver estado; desde el editor el texto está en el registro |
| "Los permisos especificados no son suficientes para llamar a Ui.showModalDialog" | Falta `script.container.ui` en `appsscript.json` | Pega el manifiesto actualizado, guarda y vuelve a autorizar |

---

## Seguridad

- La contraseña se guarda como hash SHA-256 con salt en las **Propiedades del script**.
  Nunca en la hoja, nunca en el repositorio.
- Las sesiones caducan a las 12 horas y se revocan al cerrar sesión.
- Tras 5 intentos fallidos, la cuenta se bloquea 15 minutos.
- La hoja debe seguir siendo privada: solo compártela con quien deba editarla.
- **El repositorio de GitHub debe ser privado.** Contiene el código del sistema y la
  documentación; no hay contraseñas, pero tampoco hay motivo para publicarlo.
- Nunca escribas una contraseña en un archivo del proyecto. Usa el menú
  **Cumpleaños → Crear o cambiar usuario…**

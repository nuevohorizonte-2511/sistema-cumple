# Especificación funcional y técnica — Sistema de Cumpleaños IASD Nuevo Horizonte

**Versión:** 1.0 — Documento inicial para MVP  
**Objetivo:** Construir una aplicación web visual y responsive que consulte cumpleaños desde Google Sheets, muestre próximos cumpleaños y calendario mensual, y envíe un resumen automático por correo a dos responsables.

---

## 1. Visión del producto

Crear un sistema sencillo, profesional y mantenible para que la iglesia pueda consultar cumpleaños de sus miembros y que dos encargados reciban avisos oportunos para coordinar felicitaciones, publicaciones o actividades.

### Objetivos
- Google Sheets será la fuente de datos principal.
- El sitio ofrecerá un dashboard y vistas de calendario/listado.
- Los cumpleaños próximos se ordenarán por distancia temporal (próximo primero), incluso cuando el próximo cumpleaños sea en el siguiente año.
- Se enviarán correos automáticos a dos responsables.
- El sistema registrará las notificaciones para evitar duplicados y permitir auditoría.
- La aplicación deberá poder desplegar su frontend en Netlify.

### No objetivos del MVP
- Envío automático a WhatsApp.
- Publicación automática en redes sociales.
- Gestión de eventos, reservas o asistencia.
- Almacenamiento de fotografías, salvo que se agregue posteriormente.
- Aplicación móvil nativa.

---

## 2. Arquitectura recomendada

### Arquitectura elegida: Netlify (solo frontend) + Google Apps Script (backend) + Google Sheets

Netlify se utilizará exclusivamente para alojar el frontend estático. Google Apps Script será el backend: leerá Google Sheets, procesará los cumpleaños, administrará las consultas de la aplicación y enviará los correos mediante GmailApp/MailApp. No se utilizarán Netlify Functions en este MVP.

**Componentes**
1. **Frontend:** React + TypeScript + Vite (o stack equivalente si el desarrollador justifica la elección). Responsive, moderno y accesible.
2. **Hosting frontend:** Netlify para el sitio estático y despliegue desde Git. Netlify no alojará lógica backend ni funciones serverless en este proyecto.
3. **Backend:** Google Apps Script, publicado como web app y utilizado como API para el frontend. Implementará las consultas, validaciones, cálculos, lógica de notificaciones y acceso a Sheets.
4. **Fuente de datos:** Google Sheets.
5. **Correo:** GmailApp o MailApp desde Apps Script, sujeto a cuotas de Google.
6. **Tareas programadas:** trigger temporal (time-driven) de Apps Script, configurado para ejecutarse diariamente alrededor de las 08:00 en `America/Lima`. Los triggers pueden ejecutarse en una ventana horaria, no necesariamente en un minuto exacto.
7. **Registro de notificaciones:** pestaña `Historial` de Google Sheets en el MVP. Si las necesidades de concurrencia o volumen aumentan, evaluar otra base de datos.

### Diagrama

```mermaid
flowchart TD
    A[Administrador en navegador] --> B[Frontend estático alojado en Netlify]
    B --> C[Web App/API de Google Apps Script]
    C --> D[Google Sheets]
    D --> E[Hoja Cumpleaños]
    D --> F[Hoja Configuración]
    D --> G[Hoja Historial]
    H[Trigger diario de Apps Script] --> C
    C --> I[GmailApp / MailApp]
    I --> J[Dos encargados]
```

### Seguridad esencial
- Netlify servirá solamente los archivos frontend; no debe contener credenciales ni lógica privilegiada.
- Apps Script se desplegará como web app y será responsable de validar solicitudes y aplicar autorización.
- La hoja debe mantenerse privada y compartirse únicamente con las cuentas administrativas que realmente necesiten acceso y, según el modo de ejecución escogido, con el propietario del script. No se requiere cuenta de servicio para esta arquitectura.
- La API no debe permitir editar, borrar o agregar datos a la hoja desde el sitio en el MVP; solo lectura de cumpleaños/configuración y escritura del historial, excepto que se implemente explícitamente un módulo de edición.
- **El frontend administrativo no debe considerarse protegido solo porque tenga una URL poco conocida.** Diseñar y probar una estrategia de autenticación/autorización que Apps Script pueda verificar. La configuración de despliegue de Apps Script (ejecutar como propietario o usuario que accede y quién puede acceder) afecta el acceso y los permisos; documentar la decisión y probarla desde Netlify.
- No confiar en una clave o contraseña embebida en JavaScript del navegador como único mecanismo de seguridad.
- Evitar exponer año de nacimiento, correo, teléfono u otros datos innecesarios en el frontend.
- No publicar el Sheet ni permitir acceso público a sus datos.
- **Compatibilidad frontend/API:** probar desde el inicio cómo Netlify (dominio externo) consumirá el Web App de Apps Script. Apps Script tiene particularidades de redirección y CORS; no asumir que un `fetch` convencional funcionará sin ajustes. Evaluar una estrategia viable (por ejemplo, respuesta JSONP únicamente para datos de lectura que se hayan decidido hacer públicos, o un mecanismo autenticado y probado para solicitudes) y no usar JSONP para información privada ni para operaciones privilegiadas.

**Decisión del MVP:** Netlify solo para frontend estático; Google Apps Script como backend/API, scheduler y correo; Google Sheets como fuente de datos. No utilizar Netlify Functions ni proveedor de correo externo.

---

## 3. Estructura del Google Sheet

Crear un archivo llamado `Registro de Cumpleaños — Nuevo Horizonte` con las siguientes pestañas.

### 3.1 `Cumpleaños`

| Columna | Campo | Requerido | Descripción |
|---|---|---:|---|
| A | ID | Sí | Identificador único, estable; no usar el número de fila como ID |
| B | Nombres | Sí | Nombres |
| C | Apellidos | Sí | Apellidos |
| D | FechaNacimiento | Sí | Fecha de nacimiento; almacenar como fecha |
| E | Estado | Sí | `Activo` o `Inactivo` |
| F | Observaciones | No | Notas administrativas no sensibles; evitar información sensible |

Reglas:
- El frontend no necesita mostrar el año de nacimiento. Presentar fecha y mes.
- Validar fechas, campos obligatorios e IDs duplicados.
- Ignorar registros inactivos.
- El orden original de la hoja no determina el orden de la UI.
- Evitar almacenar campos innecesarios. No agregar teléfono, correo o dirección en el MVP.

### 3.2 `Configuración`

| Clave | Valor de ejemplo | Descripción |
|---|---|---|
| `EMAIL_RESPONSABLE_1` | responsable1@example.com | Destinatario 1 |
| `EMAIL_RESPONSABLE_2` | responsable2@example.com | Destinatario 2 |
| `HORA_REFERENCIAL` | 08:00 | Hora de envío local de referencia |
| `DIAS_ANTICIPACION` | 7 | Ventana de aviso anticipado |
| `AVISO_DIA_CUMPLEANOS` | TRUE | Incluir cumpleaños del día |
| `AVISO_ANTICIPADO` | TRUE | Incluir próximos cumpleaños |
| `TIMEZONE` | America/Lima | Zona horaria de referencia |
| `NOMBRE_IGLESIA` | IASD Nuevo Horizonte | Texto de encabezado y correo |

Configuración adicional (opcional): rango de días del resumen, asunto, remitente, plantilla de correo y parámetros visuales.

### 3.3 `Historial`

| Campo | Descripción |
|---|---|
| `NotificationID` | Identificador único del envío o lote |
| `FechaHoraUTC` | Timestamp en UTC |
| `FechaLocal` | Fecha en Lima usada para determinar el contenido |
| `Tipo` | `RESUMEN`, `CUMPLEANOS_HOY` o `ANTICIPADO` |
| `IDsCumpleaneros` | IDs incluidos en el correo |
| `Destinatarios` | Destinatarios del envío |
| `Resultado` | `ENVIADO`, `ERROR` o `OMITIDO_DUPLICADO` |
| `Detalle` | Mensaje breve de resultado/error |

El registro debe ser append-only en el MVP: no borrar historial automáticamente.

---

## 4. Cálculo y reglas de cumpleaños

### 4.1 Reglas generales
- Usar la zona horaria `America/Lima`.
- Comparar día y mes, no el año de nacimiento.
- Los cumpleaños se ordenan por la próxima ocurrencia, no por fecha histórica.
- Incluir el cumpleaños de hoy como `0 días`.
- Excluir registros con estado `Inactivo`.
- No considerar una fecha inválida o vacía.
- En el caso de 29 de febrero, aplicar una regla explícita y configurable o documentada. Propuesta inicial: celebrar el 28 de febrero en años no bisiestos; mostrar esta regla en la configuración o documentación.

### 4.2 Próxima ocurrencia
Para cada persona:
1. Crear una fecha candidata usando día y mes en el año actual.
2. Si esa fecha ya pasó, calcularla en el año siguiente.
3. Calcular la diferencia en días entre la fecha local actual y la candidata, normalizando fechas a medianoche para evitar errores por horas.
4. Ordenar ascendentemente por diferencia de días.
5. Si hay empate, ordenar por apellidos y luego nombres.

El cálculo debe probar casos de fin de año, año bisiesto, cumpleaños hoy y cumpleaños de enero cuando la fecha actual es diciembre.

### 4.3 Dashboard: cantidades
- `Cumpleaños de hoy`: personas que cumplen hoy.
- `Próximos 7 días`: cantidad de cumpleaños dentro de los próximos 7 días, incluyendo hoy.
- `Cumpleaños este mes`: cantidad de personas cuyo cumpleaños corresponde al mes actual. No duplicar el cumpleaños de hoy.
- `Personas registradas`: número de registros activos y válidos.

Las métricas deben usar los mismos datos y reglas que la lista.

---

## 5. Requerimientos funcionales

### RF-01 — Dashboard
Mostrar:
- Cumpleaños de hoy.
- Próximos 7 días.
- Cumpleaños del mes.
- Total de personas activas.
- Lista de próximos cumpleaños.
- Estado de actualización de los datos (última consulta exitosa).

### RF-02 — Próximos cumpleaños
- Mostrar nombre completo, día/mes, etiqueta de proximidad y estado visual.
- Ordenar desde el cumpleaños más cercano al más lejano.
- Mostrar por defecto los próximos 30 cumpleaños (o un rango de 60 días configurable), con opción de ampliar.
- Etiquetas: `Hoy`, `Mañana`, `En N días`.
- Si hay un cumpleaños hoy, destacar discretamente.
- Si no hay cumpleaños en el rango, mostrar estado vacío ilustrado y mensaje claro.

### RF-03 — Cumpleaños del mes
- Vista lista y vista calendario.
- Selector de mes y año de consulta (el año sirve para el calendario, no se muestra el año de nacimiento).
- En lista, ordenar cronológicamente.
- Mostrar el nombre en el día correspondiente del calendario.
- Permitir navegar entre meses.
- El calendario debe responder a pantallas pequeñas.

### RF-04 — Directorio
- Listado de registros activos.
- Búsqueda por nombres y apellidos.
- Filtro por mes de cumpleaños.
- Orden ascendente por mes/día.
- No mostrar el año de nacimiento en el directorio.
- No ofrecer edición de los datos en la web en el MVP.

### RF-05 — Notificaciones
- Generar resumen diario para dos destinatarios.
- Incluir cumpleaños de hoy y próximos cumpleaños dentro de la ventana configurada (7 días por defecto).
- Si no hay cumpleaños relevantes, por defecto no enviar correo; permitir cambiar este comportamiento en configuración.
- Enviar un único correo por día a ambos destinatarios, con contenido agrupado por fecha, salvo que se acuerde lo contrario.
- Registrar el resultado.
- No enviar duplicados en el mismo día local.
- En caso de error, registrar el error sin guardar un resultado falso de éxito.
- El proceso debe poder ejecutarse manualmente por un administrador para pruebas, con protección para evitar que una prueba genere notificaciones reales duplicadas.

### RF-06 — Correo
Correo HTML responsive, que también se lea bien en clientes de correo sin CSS avanzado.

Contenido sugerido:
- Nombre de la iglesia.
- Fecha de generación del resumen.
- Cumpleaños de hoy, destacados.
- Próximos cumpleaños, agrupados por fecha.
- Nombre completo y día/mes.
- Indicador de días restantes.
- Mensaje breve de cordialidad.
- Aviso de que es un correo automático.

Asunto sugerido:
`🎂 Cumpleaños próximos | IASD Nuevo Horizonte`

### RF-07 — Historial
- Mostrar envíos recientes.
- Filtrar por fecha y resultado.
- Mostrar destinatarios, fecha, tipo y resultado.
- No permitir modificar registros desde el frontend.
- Mostrar errores de forma entendible, sin revelar secretos o detalles sensibles.

### RF-08 — Configuración
- Mostrar los destinatarios y parámetros configurados.
- Si el MVP no contempla escritura desde la web, explicar que la configuración se modifica en el Google Sheet.
- No exponer credenciales ni secretos.
- No permitir que la UI cambie destinatarios sin autorización.

### RF-09 — Estados y manejo de errores
- Loading skeleton al cargar.
- Error de lectura con botón de reintento.
- Estado vacío cuando no haya registros.
- Informar cuándo se actualizaron los datos.
- No presentar datos cacheados como si fueran actuales.
- Cachear datos de lectura brevemente si se justifica, con indicación de última actualización.

---

## 6. Diseño de interfaz

### 6.1 Dirección visual
Diseño moderno, profesional, cálido y amigable, con identidad comunitaria discreta. Evitar exceso de elementos decorativos o aspecto de plantilla genérica.

**Paleta sugerida**
- Fondo: marfil/crema suave.
- Superficies: blanco.
- Texto principal: azul petróleo o gris muy oscuro.
- Color primario: azul petróleo, verde profundo o vino.
- Acentos: dorado suave y tonos pastel para estados.
- Contraste suficiente y estados accesibles; no depender exclusivamente del color.

**Tipografía:** Inter, Manrope o una fuente sans-serif equivalente.

**Estilo**
- Cards con bordes suaves.
- Espaciado generoso.
- Iconografía consistente (Lucide).
- Sombras sutiles.
- Animaciones discretas.
- Calendario, listas y gráficos solo si aportan.
- Responsive: desktop, tablet y móvil.

### 6.2 Navegación
- Dashboard
- Calendario
- Directorio
- Próximos cumpleaños
- Historial de notificaciones
- Configuración (si está autorizada)

### 6.3 Dashboard
- Encabezado: `Cumpleaños | IASD Nuevo Horizonte`
- Fecha actual en zona horaria Lima.
- Tarjetas de indicadores.
- Bloque `Cumpleaños de hoy`.
- Bloque `Próximos cumpleaños`.
- Mini calendario o calendario mensual.
- Indicador de sincronización.
- Acceso a vista completa de lista y calendario.

### 6.4 Directorio
- Buscador.
- Filtro por mes.
- Lista o tabla adaptada a móvil.
- Nombre y día/mes.
- Orden alfabético o cronológico seleccionable.

### 6.5 Calendario
- Vista mensual.
- Marcadores por día.
- Panel/lista de personas al seleccionar una fecha.
- Navegación entre meses.
- Responsive.

### 6.6 Acceso administrativo
- Login o acceso restringido.
- Cerrar sesión.
- Estado de sesión.
- Verificar autorización en backend, no solo en UI.
- Si se decide que la web es solo para administradores, no publicar un directorio público.

---

## 7. API / funciones backend sugeridas (Google Apps Script)

Las funciones deben ser pequeñas, validarse y documentarse. Apps Script se desplegará como web app con `doGet` y/o `doPost` según la estrategia de comunicación acordada y probada entre Netlify y Apps Script.

| Endpoint / función | Método | Propósito |
|---|---|---|
| `/api/birthdays` | GET | Obtener registros válidos y activos |
| `/api/dashboard` | GET | Obtener métricas y próximos cumpleaños (o derivarlos en frontend si la lógica compartida está bien implementada) |
| `/api/month` | GET | Datos del mes seleccionado |
| `/api/history` | GET | Historial (requiere autorización) |
| `/api/send-preview` | POST | Enviar correo de prueba a destinatario autorizado, o mostrar preview sin envío |
| `daily-birthday-notifications` | Scheduled | Procesar y enviar resumen diario |

No implementar endpoints de escritura general en Sheets en el MVP. Evitar una API genérica que permita elegir libremente el rango de celdas.

### Validación
- Limitar respuestas y validar parámetros.
- Evitar inyección de fórmulas al escribir historial (sanitizar valores que comiencen con `=`, `+`, `-` o `@` cuando se escriban en Sheets).
- Verificar permisos para endpoints administrativos.
- Responder con códigos HTTP y mensajes adecuados.
- Mantener logs sin información personal innecesaria.

---

## 8. Gestión de datos y sincronización

- Consultar Sheets desde backend, no desde el navegador con credenciales expuestas.
- Apps Script accederá a la hoja mediante los servicios de Google autorizados por el propietario del script.
- Configurar permisos de acceso y despliegue del Web App de Apps Script de manera segura.
- El frontend de Netlify no contendrá credenciales privadas ni tokens privilegiados.
- No almacenar copias innecesarias de datos personales.
- La UI puede consultar datos al cargar y refrescar manualmente.
- Si se aplica cache, definir una duración corta y mostrar fecha de actualización.
- Cuando Sheets no responda, mostrar error y no reemplazar datos válidos por una lista vacía sin explicación.

---

## 9. Despliegue

### 9.1 Repositorio y Netlify (frontend únicamente)
- Mantener un repositorio Git.
- Netlify alojará el frontend estático, sin funciones serverless.
- Build command acorde al stack (`npm run build`).
- Publish directory (por ejemplo `dist` para Vite).
- Configurar rutas SPA para que los enlaces internos funcionen al recargar.
- No guardar secretos en variables frontend ni en archivos que se publiquen.

### 9.2 Google Apps Script (backend)
- Crear un proyecto Apps Script asociado o independiente del Sheet.
- Configurar zona horaria `America/Lima` en el proyecto.
- Implementar la API de consulta, lógica de correo y registro.
- Desplegar como Web App y documentar quién puede acceder y bajo qué identidad se ejecuta.
- Configurar permisos de Google Sheets y Gmail con privilegios mínimos.
- Definir y probar el mecanismo de comunicación Netlify–Apps Script, incluidas limitaciones CORS/redirecciones y autorización.
- No devolver secretos ni datos privados innecesarios.

### 9.3 Programación diaria
- Trigger temporal (time-driven) de Apps Script para ejecutar la función diaria.
- Configurar el proyecto en `America/Lima` y verificar la ventana horaria real de ejecución.
- La función debe calcular la fecha local en `America/Lima`, no confiar únicamente en UTC.
- Registrar la ejecución, comprobar duplicados y usar un proceso idempotente.
- Revisar cuotas vigentes de Apps Script y Gmail antes del despliegue definitivo.

### 9.4 Pruebas de despliegue
- Acceso autorizado y no autorizado.
- Recarga de rutas.
- Datos de Google Sheets.
- Configuración de Apps Script y permisos.
- Comunicación frontend/API (CORS, redirects y autenticación).
- Envío de prueba.
- Ejecución programada.
- Zona horaria.
- Error de Sheets o correo.
- Historial.
- Móvil.

---

## 10. Pruebas de aceptación

El MVP se considerará listo cuando:

1. Se conecte a la hoja correcta sin exponer credenciales.
2. Solo muestre registros activos y válidos.
3. Calcule correctamente próximos cumpleaños y días restantes.
4. Ordene correctamente fechas que cruzan el año.
5. Muestre cumpleaños del mes en calendario y lista.
6. Permita buscar por nombre/apellido.
7. Envíe un correo de prueba autorizado.
8. Envíe el resumen automático a los dos responsables.
9. Registre los envíos y no duplique el correo del mismo día.
10. Maneje errores de lectura y envío.
11. Funcione en desktop y móvil.
12. Mantenga protegidas las funciones administrativas y los datos.

### Casos de prueba de fechas
- Cumpleaños hoy: 0 días.
- Cumpleaños mañana: 1 día.
- Fecha actual en diciembre y cumpleaños en enero.
- Fecha actual en enero y cumpleaños en diciembre.
- Dos o más personas en la misma fecha.
- Registro inactivo.
- Fecha inválida.
- 29 de febrero en año bisiesto y no bisiesto.
- Cambio de día local respecto a UTC.

---

## 11. Fases de desarrollo

### Fase 1 — Base visual y datos
- Crear proyecto y estructura.
- Diseñar dashboard.
- Integrar Sheets de lectura.
- Implementar cálculo de fechas.
- Próximos cumpleaños.
- Calendario y directorio.
- Responsive y estados.

### Fase 2 — Seguridad y acceso
- Implementar autenticación.
- Restricción de endpoints.
- Validación de permisos.
- Revisión de exposición de datos.

### Fase 3 — Correo
- Plantilla HTML.
- Integración de proveedor.
- Correo de prueba.
- Resumen diario.
- Trigger.
- Historial e idempotencia.

### Fase 4 — Refinamiento
- Pruebas.
- Manejo de errores.
- Mejoras visuales.
- Despliegue y documentación.

---

## 12. Prompt inicial para OpenCode

Construye el MVP de `Sistema de Cumpleaños — IASD Nuevo Horizonte` siguiendo esta especificación.

Antes de programar:
1. Inspecciona el repositorio y el estado actual. No sobrescribas ni elimines trabajo existente.
2. Propón una arquitectura breve y un plan de implementación.
3. Identifica qué credenciales, datos o configuración necesitará el proyecto; nunca inventes credenciales ni las guardes en el repositorio.
4. Implementa por fases, verificando el build y las pruebas después de cada fase.

Requisitos:
- Frontend moderno y responsive, con Dashboard, próximos cumpleaños, calendario mensual y directorio.
- Google Sheets como fuente de datos, consultado desde Google Apps Script.
- Netlify exclusivamente como plataforma de alojamiento del frontend estático.
- Google Apps Script como backend/API y trigger diario.
- GmailApp/MailApp para correo a dos responsables.
- Autenticación real para el área administrativa y verificación de permisos en backend.
- Zona horaria `America/Lima`.
- Registro de envíos y prevención de duplicados.
- No exponer credenciales en frontend ni en Git.
- No utilizar Netlify Functions.
- No implementar envío a WhatsApp.
- No agregar funciones innecesarias ni crear una arquitectura excesivamente compleja.
- Crear documentación de configuración, desarrollo local, despliegue y pruebas.
- Si falta alguna configuración o credencial, construir el sistema de forma que pueda probarse con datos de demostración claramente identificados, sin simular un envío real.

No declares una integración como funcional hasta probarla. Prioriza una solución simple, mantenible, segura y de bajo costo.

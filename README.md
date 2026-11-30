# Sistema de Cumpleaños — IASD Nuevo Horizonte

Aplicación web para consultar los cumpleaños de los miembros de la iglesia y enviar un
resumen periódico por correo a los responsables.

- **Frontend:** React + TypeScript + Vite (desplegable en Netlify)
- **Backend:** Google Apps Script (Web App)
- **Datos:** Google Sheets
- **Correo:** Gmail desde Apps Script
- **Zona horaria:** `America/Lima`

La especificación completa está en
[`Especificacion_Sistema_Cumpleanos_Nuevo_Horizonte_v2.md`](./Especificacion_Sistema_Cumpleanos_Nuevo_Horizonte_v2.md).

---

## Arranque rápido

```bash
cd frontend
npm install
npm run dev
```

Abre http://localhost:5173.

Sin `VITE_API_URL` configurada, la aplicación arranca en **modo demostración** con datos
ficticios y credenciales de prueba:

| Usuario | Contraseña |
|---|---|
| `admin` | `nuevohorizonte` |

El modo demostración **no envía correos reales** y muestra un aviso permanente en la interfaz.

---

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Typecheck + build de producción a `dist/` |
| `npm test` | Tests de lógica de fechas y renderizado |
| `npm run test:watch` | Tests en modo vigilancia |
| `npm run typecheck` | Solo verificación de tipos |
| `npm run preview` | Sirve el build de producción |

---

## Estructura

```
frontend/
  src/
    components/     Componentes de interfaz reutilizables
    pages/          Login, Dashboard, Calendario, Directorio, Historial
    lib/
      birthdays.ts       Lógica pura de fechas (sin reloj del sistema)
      birthdays.test.ts  30 casos, incluidas las 11 reglas de la spec
      api.ts             Cliente de la API (POST text/plain, envelope {ok,data})
      api-error.ts       Errores de aplicación y mensajes para el usuario
      auth.tsx           Sesión, token y ruta privada
      mock.ts            Backend simulado para desarrollo
      queries.ts         Hooks de datos (TanStack Query)
      useCumples.ts      Datos ya calculados y ordenados
      format.ts          Formateo de fechas en español
  public/
    robots.txt       Bloquea indexación
    _headers         Cabeceras de seguridad (las aplica Netlify en cualquier despliegue)
    _redirects       Rutas SPA

netlify.toml         Build de Netlify (base = frontend)
```

---

## Decisiones clave

**Las fechas se calculan sin `Date` del sistema.** `lib/birthdays.ts` recibe siempre
`hoy` explícito (la fecha de Lima que envía el backend) y opera con componentes civiles
y números de día en UTC. Esto elimina los errores por zona horaria y hace el cálculo
determinista y testeable.

**La API siempre responde 200.** Apps Script no puede devolver códigos HTTP. El resultado
se decide por el campo `ok` del envelope. El cliente nunca mira `response.status`.

**Las peticiones son `POST` con `Content-Type: text/plain`.** Con `application/json` el
navegador dispara un preflight `OPTIONS` que Apps Script no atiende y la petición falla
por CORS.

**El correo es semanal por defecto, nunca diario.** La cadencia se configura en la hoja
(`FRECUENCIA_ENVIO`: `SEMANAL`, `QUINCENAL` o `MENSUAL`).

**La sesión vive en `sessionStorage`.** Cerrar la pestaña cierra la sesión. La contraseña
nunca se guarda en el navegador.

---

## Estado del proyecto

| Fase | Estado |
|---|---|
| 0 — Spike CORS Netlify → Apps Script | Pendiente (requiere cuenta de Google) |
| 1 — Frontend, lógica de fechas y tests | ✅ Completada |
| 2 — Backend Apps Script y autenticación | ✅ Código escrito · pendiente de desplegar |
| 3 — Correo, trigger e historial | ✅ Código escrito · pendiente de desplegar |
| 4 — Refinamiento y despliegue | Pendiente |

**Siguiente paso:** [`apps-script/LEEME.md`](./apps-script/LEEME.md) — instalación del backend paso a paso (15–20 min).

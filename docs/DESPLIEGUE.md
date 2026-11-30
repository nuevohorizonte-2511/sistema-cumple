# Despliegue

## 1. Frontend en Netlify

### 1.1 Requisitos
- Repositorio en Git (GitHub, GitLab o Bitbucket).
- Cuenta de Netlify.
- Node 20 o superior en el entorno de build.

### 1.2 Configuración del sitio

El `netlify.toml` de la **raíz del repositorio** ya define todo:

```toml
[build]
  base = "frontend"
  command = "npm run build"
  publish = "dist"
```

Por eso, en la UI de Netlify, deja **Base directory vacío**. Si escribes `frontend`
ahí, Netlify buscará el `.toml` dentro de `frontend/` y descartará el de la raíz.

Las cabeceras de seguridad y la redirección SPA están duplicadas a propósito en
`frontend/public/_headers` y `frontend/public/_redirects`: Netlify aplica esos dos
archivos en cualquier forma de despliegue, incluso al arrastrar `dist` a mano, donde
`netlify.toml` no se lee.

### 1.3 Variables de entorno

| Variable | Valor | Pública |
|---|---|---|
| `VITE_API_URL` | URL del Web App de Apps Script (`…/exec`) | Sí |
| `VITE_MOCK` | `false` en producción | Sí |

Ninguna variable `VITE_*` es secreta: se compilan dentro del JavaScript publicado.
La seguridad depende del token de sesión, no de ocultar la URL.

### 1.4 Comprobaciones tras el despliegue
1. `https://tu-sitio.netlify.app/` redirige a `/login`.
2. Recargar `/calendario` no da 404 (redirección SPA).
3. `https://tu-sitio.netlify.app/robots.txt` devuelve `Disallow: /`.
4. Las cabeceras incluyen `X-Robots-Tag: noindex`.
5. El login funciona contra el Web App real.

---

## 2. Google Apps Script

El código del backend está en [`apps-script/`](./apps-script) y la instalación paso a
paso en [`apps-script/LEEME.md`](./apps-script/LEEME.md).

Resumen del procedimiento:

1. Abrir la hoja → **Extensiones → Apps Script** (script vinculado: no hace falta `SPREADSHEET_ID`).
2. Pegar los 8 archivos `.gs` con sus nombres exactos.
3. Zona horaria del proyecto: `America/Lima`.
4. Ejecutar `setupSheet()` para crear pestañas, encabezados y validaciones.
5. Rellenar los correos en la pestaña `Configuración`.
6. Ejecutar `setupAuth()` y crear el usuario con `addAdminUser(...)`.
7. Desplegar como Web App: *ejecutar como yo* / *cualquier usuario*.
8. Ejecutar `installDailyTrigger()`.
9. Copiar la URL `/exec` a `VITE_API_URL` en Netlify.

---

## 3. Verificación de la Fase 0 (spike CORS)

Antes de construir el backend completo:

1. `doPost` que devuelve `{ ok: true, data: { echo: payload } }`.
2. Desplegar como Web App con acceso "cualquier usuario".
3. Abrir la consola del navegador desde el dominio de Netlify y ejecutar:

```js
await fetch('https://script.google.com/macros/s/XXXX/exec', {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({ action: 'ping' }),
}).then((r) => r.text())
```

**Criterio de éxito:** devuelve el JSON sin errores de CORS.

**Si falla:** comprobar el tipo de contenido (`text/plain`, no `application/json`),
que el despliegue sea "cualquier usuario" y que la URL termine en `/exec`.

---

## 4. Checklist final

- [ ] Fase 0 superada y documentada.
- [ ] Spreadsheet en `America/Lima`.
- [ ] Proyecto Apps Script en `America/Lima`.
- [ ] Trigger diario instalado y verificado.
- [ ] Usuarios creados y contraseñas de 12+ caracteres.
- [ ] `VITE_API_URL` configurada en Netlify.
- [ ] Login correcto e incorrecto probados.
- [ ] Vista previa del correo revisada.
- [ ] Envío de prueba recibido por ambos responsables.
- [ ] `noindex` verificado.
- [ ] Probado en móvil y con teclado.

# Ajustes de seguridad en la consola de Firebase y Google Cloud

Lo que el repositorio no puede fijar: se hace a mano en cada proyecto. Columnas: **Pruebas** =
proyecto de desarrollo del equipo (hoy `pia-dev-6ffaa`); **Producción** = proyecto nuevo bajo una
cuenta institucional del CNC. Contexto y hallazgos: [owasp-top10.md](owasp-top10.md).

Ninguno de estos ajustes se aplicó en esta auditoría (no hubo acceso a la consola). Marcar cada uno
al hacerlo y anotar fecha y quién.

## Propiedad y accesos (IAM)

| Ajuste | Pruebas | Producción |
|---|---|---|
| Dueño del proyecto: cuenta institucional del CNC, no Gmail personal | Opcional | **Obligatorio** |
| Al menos dos dueños (evita quedarse sin acceso), con verificación en dos pasos en sus cuentas de Google | Recomendado | **Obligatorio** |
| Resto del equipo con roles mínimos (`Firebase Viewer`, `Firebase Hosting Admin`, `Cloud Datastore User`), no `Owner`/`Editor` | Recomendado | **Obligatorio** |
| Despliegue desde CI con una cuenta de servicio propia (o Workload Identity Federation) con solo `Firebase Hosting Admin` + `Firebase Rules Admin`; sin claves JSON de larga vida si se puede | Según `docs/pipeline.md` | Igual |
| Revisar cada trimestre IAM y la lista de usuarios de Authentication con rol | — | **Obligatorio** |
| El proyecto del contacto del CNC `pia-portal-integridad` no se toca; se retira después del cambio | — | — |

## Authentication

| Ajuste | Dónde | Pruebas | Producción |
|---|---|---|---|
| Solo el proveedor «Correo electrónico/contraseña» activo; sin anónimo, sin Google, sin enlace por correo | Authentication → Método de acceso | Sí | Sí |
| **Política de contraseñas**: mínimo 12 caracteres, mayúsculas, minúsculas, números y símbolos, «exigir» (no solo «notificar») | Authentication → Configuración → Política de contraseñas | Sí | Sí |
| **Protección contra la enumeración de correos** activada (A07) | Authentication → Configuración → Acciones del usuario | Sí | Sí |
| Registro de cuentas (A02-07). Hoy el panel crea cuentas con el SDK de cliente y **necesita** que «Habilitar la creación (registro)» esté activo. Una cuenta creada por un extraño no tiene acceso (sin documento de rol), pero consume cuota. Desactivarlo exige crear cuentas con `firebase-admin` (cambio de código pendiente) | Authentication → Configuración → Acciones del usuario | Dejar activo | Decidir; preferible desactivar tras el cambio de código |
| «Habilitar la eliminación» por el propio usuario: desactivado | Igual | Sí | Sí |
| Dominios autorizados: solo los del sitio (`<proyecto>.web.app`, `<proyecto>-admin.web.app`, el dominio propio). Quitar `localhost` en producción | Authentication → Configuración → Dominios autorizados | Dejar `localhost` | Quitar `localhost` |
| Plantillas de correo (restablecer contraseña) en español, remitente institucional y URL de acción del dominio propio | Authentication → Plantillas | Opcional | Sí |
| MFA para administradores: requiere pasar a «Firebase Authentication with Identity Platform» (gratis hasta un volumen alto de usuarios activos; revisar precios al activarlo) y cambio de código en el panel | Authentication → Configuración | No | Recomendado |
| Duración de la sesión: el panel ya cierra a los 30 min de inactividad. Si hay Identity Platform, se puede limitar además la vida del token de actualización | — | — | Opcional |

## Firestore

| Ajuste | Pruebas | Producción |
|---|---|---|
| Base `(default)`, edición Standard, `us-east1` (CLAUDE.md del proyecto) | Sí | Sí |
| Reglas desplegadas solo desde el repositorio (`firestore.rules`), nunca editadas en la consola | Sí | Sí |
| **Recuperación de un momento determinado (PITR)** y copias de seguridad programadas (diaria, retención 7–14 días). Requieren plan Blaze | No | **Sí** |
| Exportación previa a cada carga masiva de vehículos (`gcloud firestore export`) | Opcional | Sí |
| Eliminar los índices que no use `firestore.indexes.json` | Sí | Sí |

## App Check (A10-01)

| Ajuste | Pruebas | Producción |
|---|---|---|
| Registrar la app web con el proveedor reCAPTCHA Enterprise (sin facturación: nivel Essentials, 10 000 evaluaciones al mes gratis por organización; al superarlas devuelve error) | Probar | Sí |
| Primero en modo «sin aplicar» y revisar métricas una o dos semanas; luego **aplicar** en Firestore y Authentication | — | Sí |
| Requiere cambio de código (inicializar App Check en `apps/publico` y `apps/admin` y agregar el dominio de reCAPTCHA a `connect-src`/`script-src`/`frame-src` de la CSP) | Pendiente | Pendiente |

App Check reduce el abuso por scripts, no por navegadores reales automatizados. La defensa real
contra el agotamiento de cuota es la alerta y, en producción, un presupuesto.

## Clave de API web

| Ajuste | Pruebas | Producción |
|---|---|---|
| Restringir la clave «Browser key» por referer HTTP: `https://<proyecto>.web.app/*`, `https://<proyecto>-admin.web.app/*`, el dominio propio (y `http://localhost:*/*` solo en pruebas) | Sí | Sí |
| Restringir por API: Cloud Firestore API, Identity Toolkit API, Token Service API (y Firebase App Check / reCAPTCHA Enterprise si se activa) | Sí | Sí |

Ruta: Google Cloud Console → APIs y servicios → Credenciales. La clave sigue siendo pública; esto
solo evita que la usen otros sitios.

## Cuota, presupuesto y alertas (A09-02, A10-01)

| Ajuste | Pruebas | Producción |
|---|---|---|
| Plan Spark (gratis): 50 000 lecturas/día de Firestore; al agotarse el sitio deja de responder hasta el reinicio diario | Sí | Solo si el CNC acepta ese riesgo |
| Plan Blaze con **presupuesto y alertas** al 50/90/100 % (Facturación → Presupuestos y alertas). Una alerta no corta el gasto: si se quiere tope duro, una función que desactive la facturación (documentado por Google) | — | Recomendado |
| Alerta de Cloud Monitoring sobre lecturas de Firestore por hora (umbral: varias veces el uso normal) | Opcional | Sí |
| Contacto de seguridad y de facturación con correo institucional (Configuración del proyecto → Contactos esenciales) | Opcional | **Sí** |

## Registros de auditoría (A09-01)

| Ajuste | Pruebas | Producción |
|---|---|---|
| Cloud Audit Logs → Cloud Firestore API → **Data Write** (y Data Read si el volumen lo permite; cuesta) | Opcional | Sí |
| Admin Activity (siempre activo) revisado: cambios de reglas, IAM, despliegues | — | Sí |
| Retención o exportación de los registros más allá de 30 días (sink a un bucket) | — | Recomendado |

No se verificó si los registros de Data Access de Firestore incluyen la identidad del usuario final de
Firebase Authentication o solo la del servicio; comprobarlo al activarlos. La bitácora del panel
(`pia_audit_logs`) sigue siendo la referencia legible, con las limitaciones de A09-01.

## Hosting

| Ajuste | Pruebas | Producción |
|---|---|---|
| Dominio propio institucional (resuelve F313 del DAST: certificado comodín `*.web.app`) | No | Sí |
| Desactivar los canales de vista previa que no se usen y fijar su vencimiento corto | Sí | Sí |
| Desplegar solo desde CI con `firebase.json` del repositorio (los encabezados de seguridad viven ahí) | Sí | Sí |

## Después de cada despliegue

1. `curl -sI https://<sitio>/es/vehiculos/` muestra `Content-Security-Policy` con `object-src 'none'`
   y `upgrade-insecure-requests`, `Cross-Origin-Resource-Policy: same-origin` y `Cache-Control:
   public, max-age=0, must-revalidate`.
2. `curl -sI https://<sitio>/vendor/tesseract/worker.min.js` muestra su propia CSP.
3. En el sitio público, `/admin/` y `/firestore.rules` responden 404 (el panel solo se sirve en su propio
   sitio; el antiguo `/js/firebase/model.js` ya no existe en el repositorio).
4. Correr el DAST (`workflow_dispatch` con «dast») solo contra pruebas.

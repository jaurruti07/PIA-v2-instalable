# Auditoría de seguridad: OWASP Top 10:2025

Rama `firebase` del portal PIA (sitio público `apps/publico` y panel `apps/admin`, estáticos en
Firebase Hosting, con datos en Firestore y cuentas en Firebase Authentication). Auditoría del
2026-12-18 contra la edición vigente, **OWASP Top 10:2025** (<https://top10.owasp.org/2025/>).

Documentos relacionados:

- [fluid-attacks.md](fluid-attacks.md): cómo correr los escáneres gratuitos de Fluid Attacks, su
  configuración y el triaje de sus resultados.
- [configuracion-firebase.md](configuracion-firebase.md): ajustes que se hacen a mano en la consola de
  Firebase y Google Cloud, para el proyecto de pruebas y el de producción.

## Alcance y método

| Qué | Cómo |
|---|---|
| `firestore.rules` (la única barrera real: el panel escribe directo a Firestore) | Lectura completa y una batería de ataques nueva, `tests/rules/auditoria-seguridad.test.mjs` (23 pruebas), contra el emulador |
| Código de `apps/*` y `packages/datos` | Revisión manual de sumideros (HTML, URL, CSV/Excel/PDF, prototipos), SAST de Fluid Attacks, ESLint |
| Navegador | Pruebas e2e nuevas `tests/e2e/seguridad.spec.ts`: datos con XSS y URL maliciosas sembrados en los paquetes públicos; se verifica que no se ejecuta nada ni se viola la CSP |
| Encabezados y TLS de los sitios desplegados (`pia-dev-6ffaa.web.app`, `pia-dev-6ffaa-admin.web.app`) | `curl` y DAST de Fluid Attacks (solo comprobaciones pasivas, pocas solicitudes) |
| Dependencias | `npm audit` y SCA de Fluid Attacks |
| Secretos | Búsqueda en el árbol y en las 37 confirmaciones del historial de git |
| Sitio heredado en la raíz (`index.html`, `js/`, `admin/`, …), hoy borrado | SAST informativo en su momento; ver «Retiro del sitio heredado» (sección final) |

No se probó: la consola de Firebase de los proyectos reales (no hay acceso; ver
[configuracion-firebase.md](configuracion-firebase.md)), ni ataques de volumen contra los sitios
desplegados (la cuota gratuita de Firestore es pequeña).

## Resumen de hallazgos

Severidad según el impacto en este sistema (datos públicos por naturaleza, sin pagos ni datos
personales de ciudadanos). «Corregido» = cambio en este repositorio con prueba que falla antes y pasa
después. Los cambios de encabezados de `firebase.json` se aplican al desplegar.

| Id | Categoría | Hallazgo | Severidad | Estado |
|---|---|---|---|---|
| A01-01 | A01 | Un operador podía firmar entradas de la bitácora con `user_role: 'admin'` | Media | **Corregido** (`firestore.rules` + prueba) |
| A01-02 | A01 / A09 | `timestamp_iso` de la bitácora era texto libre: se podía antedatar o posdatar (y ordenar la bitácora a conveniencia) | Media | **Corregido** (`firestore.rules` + prueba) |
| A01-03 | A01 | Un operador con `modules: []` administra todos los módulos, incluida la lectura de la bitácora | Info | Por diseño; documentado |
| A01-04 | A01 / A06 | Los paquetes compartidos `ui_config` y `multilingual` los puede sobrescribir cualquier operador de uno de sus módulos (p. ej. uno de `directorio` reescribe la configuración de `vehiculos`); el payload del paquete es opaco para las reglas | Media | Abierto (riesgo residual) para esos dos. **No aplica** a los paquetes nuevos de textos (`i18n_*`): un módulo escritor por paquete |
| A01-05 | A01 / A05 | Textos e idiomas (`pia_textos_i18n`, paquetes `i18n_*`): edición de todos los textos del sitio en 8 idiomas e importación de Excel | — | **Diseñado con controles** (reglas por módulo, forma exacta, texto plano, autor amarrado; Excel validado antes de escribir; pruebas de ataque) |
| A02-01 | A02 | El HTML de URL de carpeta (`/es/vehiculos/`) se cacheaba 1 h: un despliegue urgente (p. ej. ocultar datos) tardaba hasta una hora en verse | Baja | **Corregido** (`firebase.json`) |
| A02-02 | A02 | El worker de Tesseract (`/vendor/tesseract/**`) no tenía CSP propia (un worker no hereda la de la página) | Baja | **Corregido** (`firebase.json` + prueba e2e con mutación) |
| A02-03 | A02 | Faltaba `Cross-Origin-Resource-Policy` | Baja | **Corregido** (`firebase.json`) |
| A02-04 | A02 | La CSP completa va en `<meta>` (con hashes por página); el encabezado HTTP solo tenía `frame-ancestors`, y los escáneres (DAST de Fluid) reportan `object-src`, `upgrade-insecure-requests` y `script-src` ausentes | Baja | **Corregido** en parte: el encabezado ahora lleva `object-src 'none'`, `base-uri`, `form-action` y `upgrade-insecure-requests`. `script-src` sigue solo en la `<meta>` (falso positivo; ver fluid-attacks.md) |
| A02-05 | A02 | `img-src https:` en el sitio público y `safeImageUrl` admiten cualquier imagen https (píxeles de rastreo puestos por un operador) | Baja | Abierto |
| A02-06 | A02 | Suites TLS 1.2 CBC y certificado comodín `*.web.app` | Info | Aceptado: los administra Google; con dominio propio el certificado es propio |
| A02-07 | A02 | Registro abierto de cuentas en Authentication (necesario hoy porque el panel crea cuentas con el SDK de cliente) | Media | Abierto; mitigado: una cuenta sin documento de rol no tiene ningún acceso (probado) |
| A03-01 | A03 | Dependencias vulnerables: 3 en producción (websocket-driver crítica, protobufjs moderada, minimatch baja) y 18 en total | Alta (en papel) | **Corregido** en producción (`npm audit fix`, 0 restantes). Quedan 16 en herramientas de desarrollo bajo `firebase-tools` 15 |
| A03-02 | A03 | 222 entradas de `package-lock.json` sin `resolved`/`integrity` | Media | Abierto |
| A03-03 | A03 | Sin actualizaciones automáticas ni escaneo continuo de dependencias | Media | **Corregido**: `.github/dependabot.yml` y `.github/workflows/seguridad.yml` |
| A03-04 | A03 | Sitio heredado: recursos de CDN sin SRI (40 casos) | Media (solo heredado) | **Cerrado**: el sitio heredado se borró del repositorio (ver «Retiro del sitio heredado») |
| A04-01 | A04 | Clave de API web de Firebase en el historial | Info | Pública por diseño; restringirla por referer (consola) |
| A05-01 | A05 | Fórmulas CSV: `protegerCelda` no cubre un `=` precedido de espacios | Baja | Abierto |
| A07-01 | A07 | Política de contraseñas, protección contra enumeración de correos y MFA dependen de la consola | Media | Abierto (consola) |
| A08-01 | A08 | Integridad de paquetes publicados: cualquier operador del módulo puede publicar cualquier contenido en su paquete | Baja | Mitigado: el sitio trata los paquetes como no confiables (probado con XSS) |
| A09-01 | A09 | La bitácora la escribe el navegador después de cada operación: no es atómica y un operador que use el SDK directo puede omitirla | Media | Abierto; recomendado: Cloud Audit Logs (Data Access) de Firestore |
| A09-02 | A09 | Sin alertas de presupuesto ni de cuota | Media | Abierto (consola) |
| A10-01 | A10 | Agotamiento de la cuota gratuita: ~50 000 lecturas anónimas al día detienen el sitio | Media | Abierto; App Check + alertas (consola) |
| INF-01 | — | Datos públicos con correos de contacto con nombre de persona o de webmail (`@gmail.com`) en directorio y canales | Baja | Abierto (decisión del CNC) |
| INF-02 | — | Mapas y listas anidados sin límite de profundidad en algunas reglas (`ribbon_stats`, `metricas`, `features`, payload) | Baja | Abierto (el tamaño total sí está limitado) |

Totales: 0 críticos, 0 altos abiertos en lo que llega al navegador; 2 medios corregidos en reglas;
4 bajos corregidos en encabezados; 1 alto en papel corregido en dependencias de producción.

## Cambios en `firestore.rules`

Cada cambio tiene una prueba en `tests/rules/auditoria-seguridad.test.mjs` que falló antes del cambio
y pasa después. Las suites anteriores siguen pasando (`npm run test:rules:local`: 47/47).

1. **A01-01, rol de la bitácora.** Nueva función `isOwnAuditRole(val)`: un administrador solo puede
   escribir `user_role == 'admin'`; un operador, `data_operator` o `data_operator_<n>` (la forma que
   escribe el panel, `rolBitacora`). Prueba: «un operador no puede firmar como administrador».
2. **A01-02, fecha de la bitácora.** `timestamp_iso` deja de ser texto libre opcional: ahora es
   obligatorio, ISO 8601 en UTC (`AAAA-MM-DDTHH:MM:SS(.mmm)Z`) y su fecha debe ser la del servidor
   (`request.time`) ±1 día (margen para relojes desajustados y medianoche). Funciones `pad2`,
   `isoDate`, `isRecentIsoTimestamp`. Prueba: «timestamp_iso no se puede antedatar ni posdatar».

El autor (`user_oid == request.auth.uid`, `user_email == token.email`) ya estaba amarrado.

## Por categoría

### A01:2025 Broken Access Control

**Aplica de lleno:** no hay servidor; el panel escribe directo a Firestore y las reglas son la única
barrera.

Verificado (todo con pruebas contra el emulador):

- Anónimo: solo `get` de `published_data/{clave}` (lista blanca) y de un vehículo por placa
  (`pia_vehiculos/veh_<PLACA>`). Rechazados: `list`, consultas con `where`/`in`/`orderBy`,
  `collectionGroup`, `runQuery` y listado por REST, IDs inválidos y subcolecciones.
- Cuenta registrada sin documento de rol, o con `status: inactive`: ningún acceso.
- Operador: no puede crear ni editar su propio rol, ni el de otros; no escribe fuera de sus módulos.
- Administrador: no puede degradarse, desactivarse ni borrarse a sí mismo (evita quedarse sin
  administradores); no puede escribir roles con campos extra, roles inventados ni `modules` como texto.
- Vehículos: `hasOnly` impide guardar `chasis`, `motor`, `responsable` u otros campos no públicos.
- Paquetes públicos: forma exacta, `schemaVersion == 2`, `updatedAt == request.time`, payload
  ≤ 900 000 caracteres (también por REST: 403).
- Bitácora: inmutable (sin `update`/`delete`), autor amarrado a la sesión, rol y fecha corregidos
  (A01-01, A01-02).
- **Textos e idiomas (A01-05).** `pia_textos_i18n/<idioma>.<espacio>.<clave>`: lectura solo de
  operadores activos (listas ≤ 500); escritura y borrado solo del módulo dueño (`multilingual-guide`
  para idiomas distintos del español; el módulo de la página para el español). Forma exacta (`docId` =
  id, idioma de la lista, clave con caracteres seguros y sin `__proto__`/`constructor`/`..`, estado de
  la lista, huella `hash_es`, texto ≤ 4000 sin `<`/`>` salvo `<b>…</b>` y etiquetas simples, sin
  caracteres de control), `updated_by` = correo de la sesión, `updated_at_iso` reciente y `updatedAt`
  del servidor. Paquetes `i18n_<idioma>` e `i18n_es_<grupo>`: lectura pública, escritura solo del
  módulo dueño de **ese** paquete (sin paquetes compartidos: A01-04 no se repite), campos exactos,
  payload ≤ 900 000, sin borrado; las claves `i18n_*` fuera de la lista se niegan. 11 pruebas de ataque
  en `tests/rules/textos-i18n.test.mjs`. El sitio valida además cada sobrescritura (ICU válido, mismos
  marcadores que el español, sin HTML) y descarta las que no cumplen.

Residual:

- **A01-04.** `ui_config` lo regeneran 6 módulos y `multilingual` 4. Un operador de `directorio`
  puede reescribir el paquete entero, incluida la parte de `vehiculos`. Las reglas no pueden validar
  el contenido (es un JSON serializado) sin partir el paquete por módulo. Recomendación: un documento
  por módulo (`ui_config_<módulo>`) o restringir esos paquetes a administradores. Hoy la prueba
  «A01-04 (riesgo residual)» lo documenta con `assertSucceeds`, para que el día que se corrija se
  cambie a `assertFails`.
- **A01-03.** `modules: []` significa «todos los módulos», también `audit`. Es la semántica del
  sistema anterior; conviene que el formulario de usuarios lo diga claramente.

### A02:2025 Security Misconfiguration

Verificado en los sitios desplegados y en `firebase.json`:

- Ambos sitios: HSTS (Google: `max-age=31556926; includeSubDomains; preload`), `X-Frame-Options:
  DENY`, `nosniff`, COOP `same-origin`, `Permissions-Policy` (cámara y micrófono solo donde se usan:
  escáner de placas y búsqueda por voz), `Referrer-Policy`. HTTP redirige con 301; `TRACE` responde
  405; `PUT` 404; archivos internos (`/firestore.rules`, `/package.json`, `/.firebaserc`) 404.
- CSP por página en `<meta>` con hashes SHA-256 de los scripts en línea, sin `unsafe-inline` ni
  `unsafe-eval` (solo `wasm-unsafe-eval` en el público, para el OCR). El panel es más estricto: sin
  wasm, `img-src 'self' data:`, `worker-src 'none'`, `base-uri 'none'`. El postbuild del panel falla
  si encuentra `on…=`, `style=`, falta de `noindex` o URL de emuladores en un build que no es de
  emuladores.
- El panel lleva `noindex` en `<meta>` y en `X-Robots-Tag`.

Cambios (en `firebase.json`; también los usan los servidores de las pruebas e2e, que ahora leen
`firebase.json` en vez de tener copias):

- A02-01: la regla de `Cache-Control: max-age=0, must-revalidate` pasó de `**/*.html` a la regex
  `^(?:.*/|.*\.html)$`, que también cubre las URL de carpeta.
- A02-02: `/vendor/tesseract/**` lleva su propia CSP (`default-src 'none'; script-src 'self'
  'wasm-unsafe-eval'; connect-src 'self'; …`). La prueba e2e de OCR la comprueba; con una CSP más
  estrecha la prueba falla (verificado).
- A02-03: `Cross-Origin-Resource-Policy: same-origin` en ambos sitios.
- A02-04: CSP de encabezado ampliada. Público: `object-src 'none'; base-uri 'self'; form-action
  'self'; frame-ancestors 'none'; upgrade-insecure-requests`. Panel: igual con `base-uri 'none'`.
  Varias CSP se intersecan, así que esto solo puede restringir más que la `<meta>`. `script-src` no se
  puede poner en el encabezado sin `unsafe-inline` (los hashes cambian por página); con
  `unsafe-inline` el DAST lo marca igual (probado).

Abierto: A02-05 (imágenes https arbitrarias), A02-06 (TLS/certificado de Google), A02-07 (registro
abierto de cuentas; ver [configuracion-firebase.md](configuracion-firebase.md)).

### A03:2025 Software Supply Chain Failures

- `npm audit fix` (sin `--force`): minimatch 11.0.18, protobufjs 7.6.6, qs 6.15.5, re2 1.27.2,
  websocket-driver 0.8.3 y dependencias. Producción: de 3 a **0** vulnerabilidades. Las 3 venían por
  rutas solo de Node (`firebase` → `@firebase/database`/`@firebase/firestore` en Node,
  `write-excel-file` → minimatch); se comprobó que no aparecen en los paquetes del navegador.
- Total: de 18 a 16 (15 moderadas, 1 alta), todas bajo `firebase-tools` 15 (tar, glob, minimatch,
  qs, uuid, @opentelemetry/core). Su corrección exige `firebase-tools` 16, que pide Java 25 para los
  emuladores (README); queda como tarea aparte. Son herramientas de desarrollo que no se despliegan.
- `re2` 1.27.2 (dependencia opcional de desarrollo) pide Node ≥ 22.22.2; con Node 22.21.1 no se
  instala y `firebase-tools` funciona sin ella.
- SCA de Fluid: 54 → 39 hallazgos (22 medios, 17 bajos; ninguno alto), todos en herramientas de
  desarrollo. Detalle en fluid-attacks.md.
- **A03-02.** 222 entradas del lockfile sin `resolved`/`integrity` (eran 273 al inicio de la rama):
  `npm ci` no puede verificar su hash. `npm install --package-lock-only` no lo resolvió (probado en
  copia). Recomendación: regenerar el lockfile desde cero en una rama aparte (`rm -rf node_modules
  package-lock.json && npm install`) y revisar el diff; o activar `npm ci --audit` en CI.
- Paquetes con scripts de instalación: `@firebase/util`, `@parcel/watcher`, `@swc/core`, `core-js`,
  `fsevents`, `protobufjs`, `re2`, `tesseract.js`. Todos conocidos.
- Nuevo: `.github/dependabot.yml` (npm y acciones, semanal, agrupado) y
  `.github/workflows/seguridad.yml` (SAST, SCA, secretos, npm audit y DAST programado; acciones
  fijadas por SHA, imágenes por digest, permisos mínimos).
- Tesseract y sus modelos se sirven desde el propio sitio (`/vendor/tesseract/`), sin CDN.

### A04:2025 Cryptographic Failures

- Todo el tráfico es HTTPS con HSTS (Google). Contraseñas: las guarda Firebase Authentication; el
  panel no las ve ni las guarda.
- Sesión del panel en `browserSessionPersistence` (se pierde al cerrar la pestaña), cierre a los
  30 minutos de inactividad.
- No hay criptografía propia en el código nuevo (SAST: 0 hallazgos; una prueba canaria con `md5`
  confirmó que el escáner sí lo detecta).
- La clave de API web de Firebase (`AIza…`) aparece en `scripts/firebase/entornos/dev.config.js` y en
  el historial (`firebase-applet-config.json` del proyecto del CNC, quitado el 2026-11-10). Es pública
  por diseño: identifica al proyecto, no autoriza nada; la autorización la dan las reglas. Aun así,
  conviene restringirla por referer HTTP y por API (consola).

### A05:2025 Injection

- Firestore no tiene lenguaje de consultas inyectable desde la búsqueda: la placa se normaliza y se
  lee un documento por ID (`veh_<PLACA>`), validado también en las reglas (`isValidId`).
- XSS: ni `dangerouslySetInnerHTML`, ni `innerHTML`, ni `eval`/`new Function` en `apps/*/src` ni
  `packages/*/src`. URL de datos: `safeHref` (solo rutas propias y http/https; rechaza `//`, `/\`,
  espacios, comillas, barra invertida), `safeImageUrl`, `sanitizeIconClass` (lista blanca),
  `hrefCorreo`/`hrefTelefono` estrictos. Probado en navegador con `javascript:` en sus variantes
  (mayúsculas, tabulador, NUL, controles), `data:`, `vbscript:`, `//`, `/\`, inyección de comillas,
  caracteres de ancho completo y HTML con `onerror`/`<script>` en directorio, tableros, canales,
  portada y textos: nada se ejecuta, ningún `href` peligroso, ninguna violación de CSP.
- Contaminación de prototipos: las claves `__proto__`, `constructor` y `prototype` se descartan al
  leer paquetes y en el panel; probado en e2e con `ui_config` envenenado.
- Exportaciones: CSV y Excel pasan por `protegerCelda` (prefija `'` a `= + - @ \t \r`); Excel escribe
  todo como texto. **A05-01:** una celda que empieza con espacios y luego `=` no se protege. Si una hoja
  de cálculo la evalúa depende del programa y su configuración (no se verificó). Corrección sugerida:
  aplicar la regex al texto sin espacios iniciales.
- **Importación de Excel (textos):** solo `.xlsx` (firma ZIP), ≤ 5 MB y ≤ 60 MB descomprimido (bomba
  zip), sin `vbaProject.bin` (macros), ≤ 20 hojas, 10 000 filas y 40 columnas; `read-excel-file` no
  evalúa fórmulas y además se rechaza todo texto que empieza con `= + - @`, tabulador o retorno (salvo
  que el español empiece así); celdas que no son texto, claves desconocidas o de prototipo, duplicados,
  HTML, controles, > 4000 caracteres y marcadores ICU distintos del español se rechazan con un informe
  CSV. Todo se valida antes de escribir y se muestra una vista previa; mapas sin prototipo. La
  exportación escribe todas las celdas como texto. Pruebas: `packages/datos/test/admin/traducciones.test.ts`
  y `tests/e2e/admin/textos.spec.ts`. Las bibliotecas (`read-excel-file`, `write-excel-file`, `fflate`)
  no tienen avisos en `npm audit --omit=dev`.
- Redirección de idioma (`redireccion-idioma.js`): ruta de lista blanca, siempre `/<idioma>/…`; no hay
  redirección abierta.

### A06:2025 Insecure Design

- Bien resuelto: la flota no se puede listar ni descargar (una lectura por búsqueda exacta), chasis y
  motor no son públicos y las reglas lo impiden, no se guardan nombres de personas, dev y producción
  son proyectos separados, sin servicios de pago (OCR en el navegador).
- A01-04 (paquetes compartidos entre módulos) es un problema de diseño: el permiso es por módulo pero
  el dato publicado no.
- A09-01 (bitácora del lado del cliente) también: sin servidor no hay forma de que la bitácora sea
  atómica con el cambio. Opciones: escribir cambio y bitácora en un `batch` y exigir en las reglas
  (`existsAfter`/`getAfter`) que exista la entrada de bitácora del mismo lote; o Cloud Functions (no
  está en el plan gratuito).

### A07:2025 Authentication Failures

- Correo y contraseña de Firebase Authentication. Mensajes de error genéricos; el restablecimiento
  responde igual exista o no la cuenta; se obliga a cambiar la contraseña inicial
  (`passwordUpdatedAt` ≈ `createdAt`).
- Las cuentas las crea un administrador (`cuentas.ts`) con una app secundaria del SDK. Si el correo
  ya existe, falla (no hay toma de cuentas). Esto **exige** que el registro público esté activo
  (A02-07): cualquiera puede crear una cuenta llamando a la API, aunque esa cuenta no obtiene ningún
  permiso. Recomendación: desactivar el registro y crear cuentas con `firebase-admin` desde un
  script de operador, o aceptar el riesgo (solo consume cuota de Authentication).
- Abierto en consola (A07-01): política de contraseñas, protección contra enumeración de correos,
  MFA para administradores (requiere pasar a Firebase Authentication con Identity Platform),
  dominios autorizados.

### A08:2025 Software or Data Integrity Failures

- Los paquetes publicados se generan en el navegador del operador. Las reglas validan forma y tamaño,
  no contenido; por eso el sitio público trata todo paquete como no confiable (sanitización probada
  en e2e). Con esto, un operador malicioso puede publicar datos falsos en su módulo, pero no código.
- Despliegues: lo hace el flujo de CI (otro agente); `seguridad.yml` no despliega. Imágenes de
  escáneres fijadas por digest y acciones por SHA.
- Bitácora (A01-02, A09-01).
- **Service worker del sitio público** (`/sw.js`, alcance `/`, agregado al portar la PWA del sitio de
  la CNC, diciembre de 2026). Superficie nueva y cómo se acota (código en
  `apps/publico/scripts/pwa.mjs`, pruebas en `tests/unit/pwa-publico.test.mjs` y
  `tests/e2e/recorrido-pwa.spec.ts`):
  - Lo genera la compilación (no se edita a mano) y se sirve desde el propio origen con
    `Cache-Control: no-cache` (`firebase.json`); el navegador busca versiones nuevas en cada
    navegación (`updateViaCache: 'none'`) y al volver a la pestaña. Se registra desde un archivo del
    paquete de Next, sin script en línea; `worker-src 'self'` y `manifest-src 'self'` ya estaban en la
    CSP, así que no cambió.
  - No intercepta otros orígenes (Firestore, Identity Toolkit, Google APIs), ni peticiones que no sean
    `GET`, ni direcciones con consulta, ni JSON: los datos siempre van a la red y siguen la caché propia
    de `@pia/datos` (60 s). El HTML de las páginas nunca se guarda (red primero; sin red, la página
    estática «Sin conexión»), así que no puede quedar una página vieja ni un texto editado sin
    actualizar. Solo guarda `/_next/static/**` (nombres con huella), íconos, manifiesto y la página
    «Sin conexión»; la caché lleva la versión de la compilación y las demás se borran al activarse.
  - El panel es otro sitio de Hosting (otro origen): el worker no lo alcanza y el panel no registra
    ninguno. Diferencia con el original de la CNC: aquel guardaba con «red primero» cualquier `.css`,
    `.js` o imagen del sitio y fuentes de CDN (opacas), y su página sin conexión tenía estilos y un
    manejador `onclick` en línea.
  - Riesgo residual: un worker comprometido persistiría en los navegadores hasta su próxima
    actualización (como cualquier archivo publicado, depende de la integridad del despliegue: A08).
    Para retirarlo, publicar un `sw.js` que llame a `self.registration.unregister()`.

### A09:2025 Security Logging and Alerting Failures

- `pia_audit_logs` es solo de alta, inmutable y ahora con autor, rol y fecha verificados. Pero no es
  completa (A09-01): un operador con conocimientos puede escribir con el SDK sin pasar por el panel.
- Recomendado (consola): Cloud Audit Logs «Data Access» de Firestore (lecturas y escrituras de
  datos; aún sin verificar si registra la identidad del usuario final o solo la del servicio),
  alertas de presupuesto y de uso de cuota, exportar los registros de Authentication.

### A10:2025 Mishandling of Exceptional Conditions

- El panel muestra errores genéricos; el sitio público muestra «sin resultados» y no detalles de
  Firestore. La prueba e2e de OCR verifica que no aparezca «Error al analizar imagen».
- **A10-01.** En el plan gratuito, Firestore permite 50 000 lecturas al día. Un script que pida placas
  al azar agota la cuota y el sitio deja de responder hasta el día siguiente. Enumerar la flota no es
  viable (≈17,5 millones de combinaciones por tipo de placa), pero agotar la cuota sí. Mitigaciones:
  App Check con reCAPTCHA (el nivel gratuito da 10 000 evaluaciones al mes; no detiene navegadores
  reales automatizados), alertas de uso y, en producción, un plan de pago con presupuesto y tope.
  Paquetes públicos: una lectura por página, también cuentan.

## Retiro del sitio heredado

En la fecha de la auditoría, el sitio heredado de la raíz (`index.html`, `directorio/`,
`canales-por-la-integridad/`, `gobierno_en_numeros/`, `riesgo/`, `vehiculos/`, `admin/`, `js/`) ya no se
desplegaba, pero seguía en el repositorio: era superficie de ataque si alguien lo volvía a publicar y
ruido en los escáneres (43 hallazgos SAST: 40 de CDN sin SRI, 2 de campos sensibles en caché y 1
sumidero HTML, todos en el heredado). Después se **borró del repositorio**, junto con lo que dependía
de él:

| Antes | Ahora |
|---|---|
| `packages/datos/src/admin/heredado.ts` (puente a `js/firebase/model.js` en el panel) | Borrado: el panel usa solo las conversiones en TypeScript de `@pia/datos/admin` (`conjuntos.ts` y vecinos) |
| Pruebas de paridad de `packages/datos/test` que importaban `js/firebase/model.js` (y `js/pia-data.js`) | `test/oraculo-heredado.ts` devuelve las salidas congeladas del modelo heredado (`test/fixtures/modelo-heredado.json`). Para volver a grabarlas: `git show 374cfe3:js/firebase/model.js > js/firebase/model.js`, Vitest con `PIA_GRABAR_HEREDADO=1` y borrar el archivo otra vez |
| `tests/unit/placa.test.mjs` | Borrado (la paridad de placas queda en Vitest) |
| `tests/rules/*.test.mjs`, `scripts/firebase/seed.mjs`, `verificar-semilla.mjs`, `cargar-vehiculos.mjs` con `js/firebase/model.js` | Usan `@pia/datos/admin` (`conjuntosADocs`, `paquetesDeConjuntos`, `deduplicarVehiculos`, `vehiculoADoc`, `usuarioADoc`…) a través de `tsx`; se comprobó con volcados del emulador idénticos byte a byte antes y después |
| `scripts/firebase/build.mjs` (`npm run build`) y `scripts/lint.mjs` | Borrados; no hay `npm run build` ni `npm run deploy`. `npm run lint` es `eslint .` (un solo `eslint.config.mjs`) + `npm run typecheck` |
| `img/` y `favicon.ico` de la raíz | Movidos a `apps/publico/recursos/` |
| `.fluidattacks/sast-heredado.yaml` y el trabajo `sast-heredado` de `seguridad.yml` | Borrados |

Muchos archivos de `packages/datos/src` y `apps/*/src` citan `model.js` o `pia-ui-runtime.js` solo en
comentarios (procedencia del port); no son dependencias.

## Pruebas nuevas o cambiadas

- `tests/unit/pwa-publico.test.mjs` y `tests/e2e/recorrido-pwa.spec.ts` (service worker: no
  intercepta Firestore ni otros orígenes, no guarda HTML, página «Sin conexión» sin scripts ni estilos
  en línea).

- `tests/rules/auditoria-seguridad.test.mjs` (23 pruebas de ataque). Usa el proyecto
  `PIA_REGLAS_PROYECTO` (por defecto `demo-auditoria`) y se niega a correr contra `demo-pia`, para no
  borrar los datos del emulador de desarrollo.
- `tests/rules/firestore.rules.test.mjs`: acepta `PIA_REGLAS_PROYECTO`.
- `npm run test:rules:local`: las dos suites contra los emuladores ya abiertos, en un proyecto aparte.
- `tests/e2e/seguridad.spec.ts` (5 pruebas): XSS, URL maliciosas y prototipos en los paquetes
  públicos (incluidos `i18n_es_portal` e `i18n_en` con HTML y `__proto__`); OCR con la CSP real del
  worker (`tests/e2e/recursos/placa-prueba.png`).
- `tests/rules/textos-i18n.test.mjs` (11 pruebas de ataque de Textos e idiomas).
- `tests/e2e/servidor-estatico.mjs` y `tests/e2e/admin/servidor-admin.mjs` leen los encabezados de
  `firebase.json`, así las pruebas e2e corren con la CSP de encabezado real.

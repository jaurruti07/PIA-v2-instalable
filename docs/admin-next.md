# Panel de administración nuevo (`apps/admin`)

Aplicación Next.js aparte del sitio público, exportada como archivos estáticos a `dist-admin/` (destino
`admin` de Firebase Hosting). Reemplazó al panel heredado (`admin/`, HTML + JavaScript), que ya se borró
del repositorio; las menciones al «heredado» de este documento son referencias históricas.

Estado (2026-12-18): **todos los módulos del panel heredado están migrados**: inicio de sesión,
tablero, vehículos, instituciones vehiculares, visibilidad de páginas, usuarios, bitácora, directorio,
canales y su configuración, tableros, riesgo, métricas del portal, guía técnica, textos del sitio,
apariencia (KPIs e imágenes de fondo) y guía multilingüe (ver «Diferencias con el panel heredado»).

## Ejecutar

| Comando | Qué hace |
|---|---|
| `npm run dev:admin` | `next dev` en http://127.0.0.1:3300 contra los emuladores (Firestore 8085, Auth 9099). |
| `npm run build:admin -- --entorno emulador` | Compila para los emuladores (la CSP admite 127.0.0.1:8085 y :9099). |
| `npm run build:admin -- --entorno dev` | Compila para el proyecto de `scripts/firebase/entornos/dev.config.js`. |
| `npm run build:admin` | Sin entorno: configuración ficticia `demo-pia`, CSP de producción (no inicia sesión). |
| `npm run test:e2e:admin` | Compila con `--entorno emulador` y corre `tests/e2e/admin/` (servidor propio en :3400); guardia antes y después. |
| `npm run test:emulador` | Las 4 pruebas de integración de `AdminData` contra los emuladores (Vitest, en serie); guardia antes y después. |
| `npm run verificar:semilla` | Guardia: compara el emulador con la semilla y falla listando las diferencias (ver abajo). |
| `npm run lint`, `npm run test:unit` | Incluyen el panel (ESLint de la raíz, TypeScript, CSP) y `@pia/datos/admin`. |

Los emuladores deben estar en marcha con datos (`npm run emulators`, `npm run seed`, `npm run
cargar:vehiculos`). Las pruebas crean **cuentas desechables** en el emulador de Auth y dejan todo como
estaba; nunca usan `scripts/firebase/seed.config.json`.

### Pruebas contra emuladores

Todas las suites (integración de Vitest, e2e del sitio público y del panel) comparten **un solo emulador**
cargado con la semilla y la flota real; las pruebas del sitio público cuentan registros de la semilla
(66 canales, 68 instituciones de riesgo…), así que cualquier resto de otra prueba las rompe.

- Integración (`packages/datos/test/admin/*integracion*`): con `PIA_PRUEBAS_EMULADOR=1`,
  `vitest.config.ts` corre los archivos **en serie** (`fileParallelism: false`). Cada archivo respalda en
  `beforeAll`, antes de escribir, las colecciones completas que toca y **todo** `published_data`, y las
  restaura en `afterAll` (que corre aunque falle una prueba) con `test/admin/respaldo-emulador.ts`:
  borra lo que sobra y reescribe solo lo distinto, con su `updatedAt` original.
- Playwright: un solo proceso (`workers: 1`); cada archivo de `tests/e2e/admin/` respalda en `beforeAll` y
  restaura en `afterAll` (comprobado provocando un fallo a mitad de una prueba).
- **Guardia** `npm run verificar:semilla` (`scripts/firebase/verificar-semilla.mjs`, solo lee): compara
  cada colección de la semilla (IDs y contenido, sin `updatedAt`) y los 15 paquetes `published_data`
  (payload e `itemCount`) con `datos-iniciales/` convertido por las conversiones de `@pia/datos/admin`
  (`conjuntosADocs`, `paquetesDeConjuntos`…, ejecutadas con `tsx`); los vehículos deben ser o los
  de demostración de la semilla o exactamente las placas canónicas de `../../salida/vehiculos_publicos.json`
  (otra ruta con `-- --vehiculos <ruta>`), con los totales del paquete `vehiculos_instituciones` recontados;
  la página `vehiculos` puede estar visible u oculta. También señala cuentas `@pruebas.invalid` (Auth,
  roles, bitácora). `test:emulador`, `test:e2e` y `test:e2e:admin` la corren **antes** (un emulador sucio
  falla de inmediato con un mensaje claro) y **después** (una prueba que deja restos hace fallar el
  comando aunque haya pasado). Para volver al estado inicial: `npm run seed -- --reset` y
  `npm run cargar:vehiculos -- ../../salida/vehiculos_publicos.json --reemplazar`.

La salida va a `dist-admin/` y **no** dentro de `dist/`: `dist/publico` es el sitio público, que se
publica en otro sitio de Hosting. Así el panel nuevo no se publica por accidente junto al sitio público.

## Arquitectura

```
apps/admin/
  scripts/compilar.mjs, entorno.mjs   entorno elegido al compilar (como apps/publico; sin .env)
  scripts/csp.mjs, postbuild.mjs      CSP por página con hashes, verificaciones, copia a dist-admin/
  src/config/firebase.ts              configuración web de Firebase de la compilación
  src/lib/datos.ts                    ÚNICO archivo que crea el motor: sesion() y datos()
  src/components/                     Marco (guardia + menú), Sesion, Avisos, Confirmar, Dialogo, Campo…
  src/app/ingresar/                   ingreso y restablecimiento
  src/app/(panel)/…                   pantallas con sesión: tablero, vehiculos, vehiculos/instituciones,
                                      paginas, usuarios, bitacora, cuenta/contrasena
packages/datos/src/admin/             lado de escritura, sin Firebase: tipos, permisos, validación,
                                      conversión a documentos (port del antiguo js/firebase/model.js), conteo
packages/datos/src/admin/firebase/    implementación Firebase: sesión (Auth) y AdminData (Firestore lite)
```

- Las pantallas importan `sesion()`/`datos()` de `@/lib/datos` y tipos/validación de `@pia/datos/admin`.
  ESLint prohíbe importar `firebase/*`, `@pia/datos/admin/firebase` o `@/config/firebase` fuera de
  `src/lib/datos.ts` y `src/config/firebase.ts`. La rama autoalojada reemplaza esos dos archivos por un
  cliente de su API.
- Firestore **lite** (REST, sin canal en tiempo real): suficiente para leer, transacciones, lotes y
  conteos de agregación; más liviano y sin conexiones largas.
- Ya no hay puente al modelo heredado: `heredado.ts` y `js/firebase/model.js` se borraron. Regenerar y
  exportar paquetes, la semilla, la carga de vehículos y la guardia usan las conversiones en TypeScript
  (`packages/datos/src/admin/conjuntos.ts` y vecinos). Las pruebas de paridad comparan con salidas
  congeladas del modelo heredado (`packages/datos/test/oraculo-heredado.ts`,
  `test/fixtures/modelo-heredado.json`); para volver a grabarlas, restaurar el archivo con
  `git show 374cfe3:js/firebase/model.js > js/firebase/model.js`, correr Vitest con
  `PIA_GRABAR_HEREDADO=1` y volver a borrarlo.

## API `AdminData` (`@pia/datos/admin`)

Todas las escrituras validan con las mismas reglas que `firestore.rules`, devuelven
`ResultadoEscritura<T> = { valor, publicacionPendiente, bitacoraFallida }` y lanzan `ErrorDatos`
(`codigo`: `validacion`, `permiso`, `sesion`, `conflicto`, `duplicado`, `no-encontrado`, `sin-conexion`,
`cuota`, `interno`; `campos` con el error por campo). Los mensajes de Firebase nunca llegan a la interfaz.

| Grupo | Métodos |
|---|---|
| Tablero | `resumen()` — conteos de los paquetes públicos, vehículos (conteo exacto), usuarios activos (admin), actividad reciente (módulo audit) |
| Vehículos | `buscarVehiculos({ prefijoPlaca, institucionDocId, despuesDe, tamano })`, `obtenerVehiculo(placa)`, `crearVehiculo(e)`, `actualizarVehiculo(placaActual, e, version)`, `eliminarVehiculo(placa, version)` |
| Instituciones vehiculares | `listarInstituciones()`, `crearInstitucion(e)`, `actualizarInstitucion(id, e, version)`, `eliminarInstitucion(id, version)` |
| Visibilidad | `leerVisibilidad()`, `cambiarVisibilidad(pagina, visible)` |
| Usuarios (admin) | `listarUsuarios()`, `crearUsuario(e)`, `actualizarUsuario(uid, cambios, version)`, `enviarRestablecimiento(uid)`, `eliminarUsuario(uid, version)` |
| Bitácora | `listarBitacora({ tamano, antesDe })` (más reciente primero, cursor) |
| Directorio de Acceso (módulo `directorio`) | `listarDirectorio()`, `crearRegistroDirectorio(e)`, `actualizarRegistroDirectorio(id, e, version)`, `eliminarRegistroDirectorio(id, version)` |
| Canales por la Integridad (módulo `canales`) | `listarCanales()`, `crearCanal(e)`, `actualizarCanal(id, e, version)`, `eliminarCanal(id, version)`, `leerConfigCanales()`, `cambiarConfigCanales({ showProtocolos?, showDashboardCnc? })` |
| Tu Gobierno en Números (módulo `tableros`) | `listarTableros()`, `crearTablero(e)`, `actualizarTablero(id, e, version)`, `eliminarTablero(id, version)` |
| Riesgo en la Mira (módulo `riesgo`) | `listarCiclosRiesgo()`, `crearCicloRiesgo(anio, estado)`, `actualizarCicloRiesgo(anio, estado, version)`, `listarInstitucionesRiesgo(anio)`, `crearInstitucionRiesgo(anio, e)`, `actualizarInstitucionRiesgo(anio, id, e, version)`, `eliminarInstitucionRiesgo(anio, id, version)`, `listarRiesgosFrecuentes()` |
| Métricas del portal (módulo `portal`) | `leerMetricasPortal()`, `crearMetricaPortal(e, version)`, `actualizarMetricaPortal(id, e, version)`, `cambiarVisibilidadMetricaPortal(id, activo, version)`, `reordenarMetricasPortal(ids, version)`, `eliminarMetricaPortal(id, version)` |
| Publicación | `publicar(claves)`, `republicarTodo()` (admin), `exportarTodo()`, `pendientes()`, `alCambiarPendientes(fn)` |
| Textos e idiomas (`traducciones.ts`; módulo de la página para el español, `multilingual-guide` para los demás idiomas) | `leerTextosIdioma(idioma)` (vista con filas, totales, idiomas/páginas editables), `guardarTexto(cambio)` (concurrencia por texto: escribe sobrescritura + paquete + resumen en una transacción, más bitácora), `aplicarCambiosTextos(cambios, descripcion, progreso)` (lotes de 100, una bitácora `IMPORTACIÓN`), `republicarTextos(claves)`. Excel: `hojasExportacion`, `escribirExcelTextos`, `leerExcelTextos`, `analizarImportacion`, `informeRechazos` (`traducciones-excel.ts`) |

Sesión (`SesionAdmin`, de `@pia/datos/admin/firebase` vía `@/lib/datos`): `estado()`, `suscribir(fn)`,
`iniciar(correo, contrasena)`, `cerrar(motivo?)`, `restablecer(correo)`, `cambiarContrasena(actual, nueva)`,
`recargarPerfil()`, `perfil()`.

Comportamiento clave:

- **Placas**: una sola fuente (`normalizePlate` de `@pia/datos`). Acepta `O-123ABC`, `o123abc`, la forma
  SAT `O0-123ABC` o `123ABC` + tipo. El tipo de placa sale del prefijo de la placa canónica; si el
  operador elige otro, es un error (no se corrige en silencio). Año vacío = 0 («no indicado»).
- **Concurrencia por registro**: cada lectura trae `version` (huella del contenido + `updatedAt`). La
  escritura va en una transacción que relee el documento y rechaza con `conflicto` si cambió. En
  instituciones, el documento padre se reescribe siempre: su `updatedAt` es la marca de toda la
  institución (criterios y documentos incluidos).
- **Nunca se descarga la flota**: búsqueda por prefijo de placa (rango de `documentId`) en páginas de
  25; el total exacto se obtiene con consultas de agregación `count()` partidas por rangos de 500
  (`conteo.ts`), porque las reglas exigen `limit <= 500` también en los conteos.
- **Paquetes públicos**: tras cada escritura se regenera el paquete afectado. En
  `vehiculos_instituciones` solo se recuentan las instituciones tocadas (las demás conservan su total);
  «Republicar» recuenta todas. Los paquetes nunca llevan `updatedBy`/`updated_by` (probado). Si la
  publicación falla, la clave queda pendiente (memoria + `sessionStorage`, solo nombres de paquete) y el
  marco ofrece «Reintentar publicación».
- **Bitácora**: una entrada por escritura con `user_oid`/`user_email` de la cuenta autenticada (las
  reglas lo exigen). Si falla, la escritura ya está hecha y se avisa.

## Sesión y autenticación

- Solo correo y contraseña (Firebase Authentication). Sin Google ni registro en la interfaz. Auth se
  inicializa **sin** el resolvedor de ventanas emergentes: no se cargan gapi ni reCAPTCHA.
- **Persistencia por pestaña** (`browserSessionPersistence`): la sesión vive en `sessionStorage` y se
  pierde al cerrar la pestaña. Se eligió por los equipos compartidos de oficina; nada de la sesión va a
  `localStorage` (probado en e2e).
- **Cierre por inactividad**: 30 minutos sin teclado ni puntero, con aviso 2 minutos antes.
- Mensajes genéricos («Correo o contraseña incorrectos.»): no revelan si el correo existe. El
  restablecimiento responde igual exista o no la cuenta.
- Autorización desde `pia_users_roles/{uid}`: sin documento o con `status != 'active'` se cierra la
  sesión con un motivo («no tiene acceso activo»). Las reglas aplican lo mismo en cada operación, así
  que desactivar a alguien corta su acceso a los datos al instante aunque tenga la pestaña abierta.
- **Cambio de contraseña obligatorio**: si la cuenta conserva la contraseña inicial que puso un
  administrador (Identity Toolkit `accounts:lookup`: `passwordUpdatedAt` ≈ `createdAt`), el marco solo
  permite la pantalla de cambio. Si la consulta falla, no bloquea (es higiene, no la barrera).
- Cambio voluntario: con la contraseña actual (reautenticación). Política de la interfaz: 12+
  caracteres, letras y números, sin el usuario del correo. **La política real debe configurarse en
  Firebase Authentication** (Password policy); la de la interfaz es solo ayuda.

### Alta de usuarios: compromiso aceptado

Como no hay servidor, el panel crea la cuenta con una instancia secundaria de Firebase
(`createUserWithEmailAndPassword`, persistencia en memoria, para no tocar la sesión del administrador)
y luego escribe `pia_users_roles/{uid}`. Eso **requiere el registro con correo/contraseña habilitado**
en el proyecto: cualquiera con la configuración web podría crear una cuenta por la API REST. Esa cuenta
no tiene documento de roles y las reglas le niegan todo, pero consume cuota y ensucia la lista de
cuentas. Alternativa más estricta: deshabilitar el registro («User actions → Enable create (sign-up)»)
y crear las cuentas con la consola de Firebase o un script local con `firebase-admin`; el panel solo
asignaría el rol. «Quitar» borra el documento de roles pero no la cuenta de Auth (eso requiere Admin SDK).

## Modelo de seguridad

1. **`firestore.rules` es la barrera real.** El menú, la guardia de rutas y las comprobaciones de
   `puedeGestionar` son interfaz. Las pruebas e2e verifican que un operador sin el módulo recibe 403 al
   escribir directo por REST con su propio token.
2. **CSP por página** (meta insertada por `postbuild.mjs`):
   `default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self'; img-src 'self' data:;
   font-src 'self'; connect-src 'self' https://firestore.googleapis.com
   https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; worker-src 'none';
   media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-src 'none';
   manifest-src 'self'`. Sin `unsafe-inline`, `unsafe-eval` ni `wasm-unsafe-eval`. Los emuladores
   solo entran con `--entorno emulador`. El postbuild falla si hay `on…=` o `style=` en el HTML, si
   falta `noindex`, o si el JavaScript apunta a los emuladores en una compilación sin emulador.
3. Sin `dangerouslySetInnerHTML` (ESLint `react/no-danger`), sin `style={…}` (ESLint), sin `eval`.
4. URLs de datos (documentos de criterios) solo se muestran como enlace si `safeHref` las acepta
   (http/https) y con `rel="noopener noreferrer"`; la validación rechaza `javascript:`/`data:` al guardar.
5. Sin secretos en el paquete: la configuración web de Firebase es pública por diseño. No se registran
   en consola correos, contraseñas ni tokens (ESLint `no-console` salvo warn/error).
6. CSV exportados con protección contra fórmulas (`protegerCelda`).
7. Sin recursos de terceros (ni fuentes, ni iconos, ni analítica). `robots.txt` y `noindex, nofollow`.

## Despliegue

Un **segundo sitio de Firebase Hosting**, ya configurado: `firebase.json` define el destino `admin`
(`public: dist-admin`, `trailingSlash: true`, cabeceras CSP `frame-ancestors 'none'`, `X-Frame-Options:
DENY`, `Referrer-Policy: no-referrer`, COOP/CORP, `Permissions-Policy` sin cámara ni micrófono, HSTS,
`X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store` y caché inmutable para `/_next/static/**`)
junto al destino `publico` (`dist/publico`). `.firebaserc` asocia los destinos a los sitios de cada
proyecto (en dev, `pia-dev-6ffaa` y `pia-dev-6ffaa-admin`). `npm run deploy:dev` compila ambas
aplicaciones con `--entorno dev` y despliega Hosting y Firestore en pia-dev-6ffaa. En producción se
recomienda además servir el panel en la red interna de la institución si TI lo permite.

Para un proyecto nuevo: `firebase hosting:sites:create <proyecto>-admin`, `firebase target:apply hosting
admin <proyecto>-admin`, `npm run build:admin -- --entorno <nombre>`, `firebase deploy --only hosting:admin`.
Agregar el dominio del panel a «Authorized domains» de Authentication (para el enlace de
restablecimiento). `frame-ancestors` solo funciona como encabezado HTTP (no en `<meta>`). Las rutas son
absolutas desde la raíz: el panel debe servirse en la raíz de su sitio, no bajo `/admin/`.

## Receta: agregar la pantalla de un módulo

1. **Datos** (`packages/datos/src/admin/`): conversión JSON↔documento del módulo en `modelo.ts` /
   `conjuntos.ts` (o un archivo propio), con pruebas en `test/admin/`. Si el módulo existía en el
   modelo heredado, las pruebas de paridad usan sus salidas congeladas (`test/oraculo-heredado.ts`).
2. **Validación** en `validacion.ts` con los mismos límites que `firestore.rules` (errores por campo).
3. **Interfaz** `AdminData` (`admin-data.ts`) y su implementación en `firebase/datos.ts`: escrituras en
   transacción con `version`, regenerar el paquete (`regenerar([clave], …)`), `bitacora(…)`.
4. **Permiso**: agregar la `Pantalla` en `permisos.ts` (`puedeVerPantalla`) y la ruta en
   `apps/admin/src/lib/rutas.ts`.
5. **Pantalla** en `apps/admin/src/app/(panel)/<ruta>/`: `page.tsx` (metadatos) + componente cliente
   que usa `useCarga`, `Campo`, `Dialogo`, `useConfirmar`, `useAvisos` y `avisoResultado`. El formulario
   de alta/edición dentro del `Dialogo` usa `FormularioDialogo` + `SeccionFormulario` (ver «Aspecto de
   los formularios en diálogo»); agregue el subtítulo del módulo en `SUBTITULOS_MODULO`.
6. **Pruebas**: unitarias en `packages/datos/test/admin/`, integración contra emuladores y un caso e2e
   en `tests/e2e/admin/`.

## Aspecto de los formularios en diálogo (port del commit c5c9a61)

La CNC rediseñó el modal CRUD del panel heredado en el commit `c5c9a61` de `origin/main` («unified
institutional CRUD modal and risk validation»). Se portó su aspecto, no su código, a los formularios de
directorio, canales, tableros, riesgo (institución y ciclo), vehículos e instituciones vehiculares:

- `apps/admin/src/components/FormularioDialogo.tsx`: encabezado con título y **subtítulo por módulo**
  (mismos textos que el heredado, p. ej. «Módulo Riesgo en la Mira · Vigilancia y Gestión de Riesgos»),
  aviso informativo breve, cuerpo desplazable, **pie fijo** con Cancelar/Guardar y botón «Cerrar
  ventana». `SeccionFormulario` dibuja los encabezados de sección con ícono; `Icono.tsx` son íconos SVG
  propios dentro del HTML (el panel no carga Font Awesome: CSP sin terceros). Estilos en
  `src/styles/admin.css` (`.formulario-dialogo`, `.rejilla-2`, `.rejilla-2-1`, `.tarjeta-casillas`,
  `.casillas-2`…), con una sola columna por debajo de 640 px.
- Accesibilidad conservada: `<dialog>` nativo, etiquetas asociadas, errores por campo, error general con
  `role="alert"` (el cuerpo vuelve arriba al aparecer). El botón «Cerrar ventana» está al final del DOM y
  se dibuja arriba a la derecha, para que el foco inicial siga en el primer campo.
- Diferencias deliberadas: textos en mayúscula de oración (no «Title Case»); etiquetas de los campos sin
  cambios (las usan las pruebas e2e); se conservan las listas cerradas y reglas propias (sector, nivel,
  estado y verificación de la CGC en riesgo; el heredado tiene «Verificación CGC / Observaciones» como
  texto libre); no hay «Datos Sombra» en canales (ver abajo) ni campo «Canales habilitados» editable (se
  calcula); sin tema oscuro (el panel no lo tiene).
- Validación nueva de riesgo, como `schema-validator.js` del heredado: el nombre de la institución es
  obligatorio y debe tener **al menos 3 caracteres** tras recortar (`validarInstitucionRiesgo`, error por
  campo). `firestore.rules` exige lo mismo (`nombre.trim().size() >= 3` en `pia_riesgo_instituciones`),
  con su prueba de ataque en `tests/rules/auditoria-seguridad.test.mjs`. La semilla cumple (mínimo 22).

## Diferencias con el panel heredado (notas históricas)

El panel heredado ya no existe en el repositorio; esta sección conserva, como referencia, en qué se
apartó el panel nuevo de su comportamiento.

Diferencias deliberadas: el conteo de vehículos del tablero es exacto (el heredado sumaba los totales
del catálogo y omitía vehículos sin institución vinculada); la flota no se descarga; la concurrencia es
por registro (no por módulo completo); los tipos de placa del formulario son los prefijos de SAT; año
vacío queda «no indicado» (el heredado ponía el año actual); el tablero no muestra «Total registros».

No quedó nada solo en el panel heredado: directorio, canales, configuración de canales, tableros,
riesgo, métricas del portal, guía técnica, textos del sitio, apariencia (KPIs e imágenes de fondo) y guía
multilingüe están migrados (detalle abajo). «Exportar JSON» por módulo existe en directorio, canales,
tableros, riesgo, métricas y bitácora.

**Directorio de Acceso y Canales por la Integridad ya están migrados** (pantallas `/directorio/` y
`/canales/`; conversión en `packages/datos/src/admin/{directorio,canales}.ts` con paridad probada contra
model.js sobre la semilla (hoy, contra sus salidas congeladas); Firestore en `src/admin/firebase/directorio-canales.ts`; las claves
`directorio`, `canales` y `canales_settings` salieron entonces del puente heredado). Ambas pantallas tienen
«Exportar JSON» (mismo nombre y forma que el heredado: `data_acceso.json`, `data_directorio.json`) y CSV.
Diferencias deliberadas con el heredado:

- Directorio: un registro nuevo se crea en dos pasos (documento y luego enlaces), porque las reglas de
  `pia_directorio_enlaces` exigen que el padre ya exista; si fallan los enlaces, se avisa y se publica
  el registro sin ellos. Correo, teléfono, sitio web y enlaces se validan (el heredado no los validaba)
  y un texto más largo que el límite es un error, no se recorta.
- Canales: el número de canales siempre se calcula (como el heredado al guardar) y se muestra de solo
  lectura. Formulario web: una sola dirección http(s) o «No disponible» (el registro 27 de la semilla,
  con dos direcciones, pide corrección al editarlo). El horario vacío queda vacío (el heredado ponía el
  horario por defecto al guardar; aquí solo se propone en registros nuevos).
- No se portó el catálogo «Datos Sombra» de autocompletado (17 instituciones con contactos sin fuente
  verificada): se publicarían datos no revisados con un clic.
- La auditoría de calidad de datos es la misma regla del heredado (incluido que cuenta «verbal»,
  «escrita» y «unidad» como atención presencial, a diferencia del conteo al guardar), así que puede
  señalar registros cuyo conteo guardado es correcto según el cálculo; no cambia ningún dato.

**Tu Gobierno en Números, Riesgo en la Mira, Métricas del portal y la Guía técnica ya están migrados**
(pantallas `/tableros/`, `/riesgo/`, `/metricas/`, `/guia-tecnica/`; conversión en
`packages/datos/src/admin/{tableros,riesgo,metricas}.ts` con paridad probada contra model.js y paquetes
idénticos a `buildBundlePayload` sobre la semilla en `test/admin/tableros-riesgo-metricas.test.ts`;
Firestore en `src/admin/firebase/tableros-riesgo-metricas.ts`; integración contra emuladores en
`test/admin/integracion-tableros-riesgo-metricas.test.ts`; las claves `tableros`, `riesgo` y `portal` salieron
entonces del puente heredado). Permisos de pantalla iguales al heredado: módulos `tableros`, `riesgo`,
`portal` (métricas) y `guide` (guía técnica). «Exportar JSON» con los nombres del heredado
(`data_tableros.json`, `riesgo_instituciones.json`, `data_portal.json`) y CSV. Diferencias deliberadas:

- Riesgo: el heredado solo editaba el ciclo 2025 con un formulario genérico; aquí se elige el ciclo, se
  crean ciclos nuevos y se cambia su estado de recolección, y los campos son listas cerradas (estado,
  nivel, sector, verificación CGC) con los valores que entiende la página pública. Cada cambio de una
  institución recalcula la cinta de cifras del ciclo con la misma fórmula del heredado (en «En proceso»
  cuentan `no_cumple` y «En proceso», no `parcial`): el primer guardado en 2025 cambia las cifras
  escritas a mano en la semilla (79 % → 69 % en proceso, 25 % → 24 % buenas prácticas). El documento del
  ciclo funciona como cerrojo: si cambió entre la lectura y la transacción, se recalcula y se reintenta.
  Los riesgos frecuentes son solo de consulta (el heredado tampoco los editaba).
- Métricas: todas viven en `pia_portal_metricas/portal_1`, así que la versión es la del documento (como
  el ETag del heredado); un conflicto recarga la lista. El panel no carga Font Awesome (CSP sin
  terceros): el ícono se elige por nombre de clase en la galería, sin vista del dibujo.
- Tableros: se conserva el catálogo de autocompletado del heredado (17 instituciones con su enlace); solo
  rellena el formulario y el operador revisa antes de guardar.

**Textos del sitio, KPIs e imágenes de fondo y la Guía multilingüe ya están migrados** (pantallas
`/textos/`, `/apariencia/`, `/guia-multilingue/`; conversión en
`packages/datos/src/admin/{textos,ui-config,multilingue}.ts` con paridad probada contra model.js y paquetes
idénticos a `buildBundlePayload` sobre la semilla en `test/admin/textos-ui-multilingue.test.ts`; Firestore
en `src/admin/firebase/{textos,ui-config,multilingue}.ts`, cargados bajo demanda; integración contra
emuladores en `test/admin/textos-ui-multilingue.integracion.test.ts`; e2e en
`tests/e2e/admin/{textos,ui-config,multilingue}.spec.ts`; con ellos el puente heredado quedó vacío, y `heredado.ts` ya se borró).

- **«Textos e idiomas» reemplaza a «Textos del sitio»** (misma ruta `/textos/`): todos los textos de los
  8 idiomas, estados de revisión, Excel, enlace «Ver en el sitio público». Modelo, permisos, Excel,
  apóstrofos ICU y migración en **`docs/traducciones.md`**; e2e en `tests/e2e/admin/textos.spec.ts`. El
  código de `pia_site_texts`/`texts_*` de abajo (`textos.ts`, `firebase/textos.ts`) se conserva con sus
  pruebas pero ninguna pantalla lo usa; el sitio público ya no lee `texts_*`. La pantalla es visible para
  los módulos `portal`, `directorio`, `tableros`, `canales`, `riesgo`, `vehiculos` y `multilingual-guide`.
  Tras cada guardado el panel dice cuándo lo verá el visitante (`CUANDO_SE_VE` en `src/lib/sitioPublico.ts`).
  El generador de catálogos escribe además `packages/datos/src/admin/i18n/<idioma>.generado.ts` (todos
  los mensajes, contexto en español), que el panel carga bajo demanda al abrir un idioma.
- **Catálogo de textos editables** (pantalla anterior): sale de los catálogos del sitio público nuevo
  (`apps/publico/messages/<idioma>/<espacio>.json`, nodo `editables`, más `comun` para encabezado y pie).
  El panel no importa archivos de `apps/publico`: `node scripts/admin/generar-catalogos-admin.mjs` escribe
  `packages/datos/src/admin/*.generado.ts` (catálogo de textos con su texto original, límite y
  traducciones; imágenes publicadas y valores predeterminados de KPIs/fondos; guía y diccionario
  predeterminados). **Después de cambiar un catálogo público, vuelva a ejecutarlo**; con `--revisar` solo
  comprueba, y una prueba Vitest falla si los archivos generados quedaron desactualizados.
- Textos: solo texto plano (se rechaza cualquier marca HTML con un mensaje, no se limpia en silencio);
  límite por texto según el catálogo (y 4000 de las reglas); guardar un texto igual al original borra la
  personalización. La concurrencia es por texto: si otro operador lo cambió, se muestra el texto vigente
  y se conservan los borradores. Permiso por página (`portal`, `directorio`, `tableros`, `canales`,
  `riesgo`). Los textos guardados que el sitio nuevo ya no usa se listan como «sin uso» y se pueden
  restaurar (borrar).
- KPIs e imágenes: sin carga de archivos. Se elige una imagen que publica el sitio público (la lista
  permitida del optimizador) o una dirección `https://`. Las imágenes que el sitio no puede mostrar
  (por ejemplo `/img/gestion-de-riesgo.png` de la semilla, archivo dañado) se marcan «No disponible»;
  se conservan mientras no se cambien, pero no se puede guardar una nueva así. El panel no muestra la
  imagen (su CSP es `img-src 'self' data:`).
- Guía multilingüe: guía de la portada por idioma, guía de Canales (el sitio nuevo no la muestra; se
  conserva por compatibilidad) y diccionario por idioma con la vista «lo que falta», que calcula para
  cada texto editable si se traduce por diccionario, por catálogo o no tiene traducción. Restaurar
  escribe los valores predeterminados (las reglas solo permiten borrar `guide`).
- Diferencias y límites: las reglas limitan el diccionario a **80 términos por idioma**
  (`payload.size() <= 80`; la semilla usa 45) y los términos se limitan a 64 caracteres (`MAX_LARGO_TERMINO`,
  como recortaba el modelo heredado), así que los
  textos más largos no se pueden traducir con el diccionario; el heredado solo aceptaba 45 términos fijos. Los textos
  `footer.security_title/text` de Canales del heredado no se migran como textos editables del panel (la
nota del pie de Canales está en el catálogo, `comun.pie.seguridadTitulo/Texto`, y se edita en «Textos e
idiomas»). El ícono del KPI no
  se dibuja en la cinta del sitio nuevo. Los gestores heredados de estos módulos no tenían exportación
  propia; entran en la exportación global (`conjuntosExportacion`).

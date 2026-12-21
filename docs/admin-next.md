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
  scripts/miniaturas.mjs              miniaturas WebP de las imágenes elegibles → public/miniaturas/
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
| Usuarios (admin) | `listarUsuarios()`, `actualizarUsuario(uid, cambios, version)`, `enviarRestablecimiento(uid)`, `eliminarUsuario(uid, version)`. `altaUsuariosDisponible()`, `crearUsuario(entrada)` (función `crearUsuario`; ver «Alta de usuarios») |
| Bitácora | `listarBitacora({ tamano, antesDe, filtro })` (por `updatedAt` del servidor, más reciente primero, cursor), `contarBitacora(filtro, grupos)`, `exportarBitacora(filtro, formato)` (rango completo, tope 5 000, anotada), `registrarAccion(pantalla, accion, detalle)` |
| Directorio de Acceso (módulo `directorio`) | `listarDirectorio()`, `crearRegistroDirectorio(e)`, `actualizarRegistroDirectorio(id, e, version)`, `eliminarRegistroDirectorio(id, version)` |
| Canales por la Integridad (módulo `canales`) | `listarCanales()`, `crearCanal(e)`, `actualizarCanal(id, e, version)`, `eliminarCanal(id, version)`, `leerConfigCanales()`, `cambiarConfigCanales({ showProtocolos?, showDashboardCnc? })` |
| Tu Gobierno en Números (módulo `tableros`) | `listarTableros()`, `crearTablero(e)`, `actualizarTablero(id, e, version)`, `eliminarTablero(id, version)` |
| Riesgo en la Mira (módulo `riesgo`) | `listarCiclosRiesgo()`, `crearCicloRiesgo(anio, estado)`, `actualizarCicloRiesgo(anio, estado, version)`, `listarInstitucionesRiesgo(anio)`, `crearInstitucionRiesgo(anio, e)`, `actualizarInstitucionRiesgo(anio, id, e, version)`, `eliminarInstitucionRiesgo(anio, id, version)`, `listarRiesgosFrecuentes()` |
| Métricas de portada (módulo `portal`) | `leerMetricasPortal()`, `crearMetricaPortal(e, version)`, `actualizarMetricaPortal(id, e, version)`, `cambiarVisibilidadMetricaPortal(id, activo, version)`, `reordenarMetricasPortal(ids, version)`, `eliminarMetricaPortal(id, version)` |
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
  25. Búsqueda tolerante (`admin/busqueda-placa.ts`): un número sin tipo (`123ABC`, `80296`) se busca
  con una consulta `in` sobre los 12 tipos del formulario (cobra los documentos encontrados, mínimo 1;
  un tipo fuera de esa lista, como los heredados `B`, `E`, `T`, solo se encuentra escribiéndolo), y una
  placa completa `M`/`MO` lee además la otra lectura con un `get` (igual que la consulta pública). Nunca
  se reescribe una placa. El total exacto se obtiene con consultas de agregación `count()` partidas por rangos de 500
  (`conteo.ts`), porque las reglas exigen `limit <= 500` también en los conteos.
- **Paquetes públicos**: tras cada escritura se regenera el paquete afectado. En
  `vehiculos_instituciones` solo se recuentan las instituciones tocadas (las demás conservan su total);
  «Republicar» recuenta todas. Los paquetes nunca llevan `updatedBy`/`updated_by` (probado). Si la
  publicación falla, la clave queda pendiente: en esta pestaña y además en Firestore
  (`pia_publicacion_pendiente/{clave}`, quién y desde cuándo), así la ve **todo** el panel (cada cuenta,
  las de sus módulos; administración, todas) hasta que una publicación exitosa la borra (las reglas solo
  dejan borrarla junto con el paquete). El marco ofrece «Reintentar publicación».
- **Carreras al publicar**: cada paquete se regenera leyendo sus fuentes y se escribe en una transacción
  que comprueba que el paquete no cambió desde que se leyó (`updatedAt`); si otro lo publicó en medio,
  se vuelve a generar (hasta 3 veces) y si no, queda pendiente. Queda: dos guardados simultáneos de
  colecciones distintas que alimentan el mismo paquete pueden publicar en orden inverso; el siguiente
  guardado o «Republicar» lo corrige (el paquete siempre se arma de lo guardado, nunca se pierde un dato).
- **Bitácora**: cada cambio se escribe en una transacción junto con su entrada (con el antes y el
  después de cada campo) y el sello de la cuenta; las reglas rechazan un cambio sin su entrada (ver
  «Bitácora obligatoria» en [base-de-datos-firebase.md](base-de-datos-firebase.md)). Altas con hijos
  (registro + enlaces, institución + criterios) son una sola transacción.
- **Cuota agotada**: si Firestore responde `resource-exhausted`, el marco muestra un aviso fijo
  (`components/AvisoCuota.tsx`) con la hora de renovación (medianoche del Pacífico = 01:00 o 02:00 en
  Guatemala) y qué sigue funcionando; desaparece con la primera operación que vuelva a funcionar.
  `ResumenTablero.conError` distingue «sin dato» de «error» en los conteos de Inicio.

## Sesión y autenticación

- Solo correo y contraseña (Firebase Authentication). Sin Google ni registro en la interfaz. Auth se
  inicializa **sin** el resolvedor de ventanas emergentes: no se cargan gapi ni reCAPTCHA.
- **Persistencia por pestaña** (`browserSessionPersistence`): la sesión vive en `sessionStorage` y se
  pierde al cerrar la pestaña. Se eligió por los equipos compartidos de oficina; nada de la sesión va a
  `localStorage` (probado en e2e).
- **Cierre por inactividad**: 30 minutos sin teclado ni puntero, con aviso 2 minutos antes.
- **Límite absoluto de 12 horas** (`HORAS_SESION` en `components/Sesion.tsx`): se cuenta desde el
  ingreso (`auth_time` del token, vía `sesion().inicioDeSesion()` de `@pia/datos`; cambia al
  reautenticarse) aunque haya actividad. Se revisa cada 15 s y al volver a la pestaña. La pantalla de
  ingreso explica el motivo del cierre (12 horas o inactividad). Probado en e2e con reloj simulado.
- La pantalla de ingreso avisa «Uso exclusivo de personal autorizado. Los ingresos y cierres de sesión quedan registrados.»:
  la bitácora anota `INICIO DE SESIÓN`, `CIERRE DE SESIÓN`, `CIERRE POR INACTIVIDAD` y `CIERRE POR 12
  HORAS` (módulo `sesion`). Los intentos **fallidos** no quedan en la bitácora (no hay sesión que
  escriba): solo en los registros de Identity Platform / Cloud Logging del proyecto. Cerrar la pestaña
  termina la sesión sin entrada.
- **Reautenticación** (`components/Reautenticar.tsx`, `useReautenticar()`): antes de cambiar, desactivar o
  quitar una cuenta (y, en las pantallas que lo usan, «Republicar datos públicos» e importar textos de
  Excel) se pide de nuevo la contraseña si pasaron más de 4 minutos desde la última vez. Las reglas exigen
  `auth_time` ≤ 5 minutos para escribir `pia_users_roles`. El límite de 12 horas se sigue contando desde
  el primer ingreso de la pestaña, no desde la reautenticación.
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

### Alta de usuarios (registro cerrado)

El registro público de Firebase Authentication está **cerrado** (OWASP A02-07): nadie puede crearse una
cuenta desde el navegador ni por la API REST. Desde el 2026-12-20, la administración crea las cuentas en
el panel (Usuarios → «Nuevo usuario») a través de la Cloud Function `crearUsuario`, que usa el Admin SDK
y comprueba quién la llama: ver [`alta-de-usuarios.md`](alta-de-usuarios.md). Requiere el plan Blaze y
desplegar la función (`npm run deploy:funciones:dev`); en un entorno sin la función, el panel no muestra
el botón y explica el procedimiento de abajo.

El script de abajo usa **la misma lógica** (`@pia/datos/admin/servidor`) y sigue siendo el camino para la
**primera cuenta de administración**, para dar acceso de nuevo a una cuenta sin rol
(`--cuenta-existente`) y para proyectos sin la función. Lo corre un administrador técnico desde una
máquina de confianza con el Admin SDK:

```bash
# Emulador (por defecto)
npm run usuarios:crear -- --correo persona@cnc.gob.gt --nombre "Unidad de Transparencia" \
  --rol data_operator --modulos vehiculos,audit
npm run usuarios:crear -- --correo jefatura@cnc.gob.gt --nombre "Administración CNC" --rol admin

# Proyecto real: credenciales de Google (gcloud auth application-default login) con permiso para crear
# usuarios de Authentication y escribir en Firestore; sin variables de emulador en el entorno
npx tsx scripts/firebase/crear-usuario.mjs --project <id> --produccion \
  --correo persona@cnc.gob.gt --nombre "Unidad de Transparencia" --rol data_operator --modulos vehiculos \
  --continuar https://<panel>/ingresar/ --responsable quien-ejecuta@cnc.gob.gt
```

El script (`scripts/firebase/crear-usuario.mjs`):

1. Valida con las reglas de `@pia/datos` (`validarUsuarioNuevo`): correo, nombre o dependencia (2 a 200
   caracteres), rol `admin` o `data_operator` y módulos conocidos. Un `data_operator` exige `--modulos`
   explícitos (`--modulos todos` = todos los módulos de datos), para no dar acceso total por olvido.
2. Se niega si el correo ya es usuario del panel (ya tiene documento de rol). Si ya tiene **cuenta de
   acceso sin rol** (p. ej. alguien a quien se quitó del panel con «Quitar»), se niega salvo que se pase
   `--cuenta-existente`: entonces reutiliza esa cuenta, le pone una contraseña aleatoria nueva, la
   habilita y cierra sus sesiones abiertas (`revokeRefreshTokens`), y sigue con los pasos 4 a 6 (nuevo
   enlace de un solo uso). Con `--cuenta-existente` y un correo que ya tiene rol, se niega igual.
3. Si no existía, crea la cuenta con una contraseña aleatoria que no se muestra ni se guarda.
4. Escribe `pia_users_roles/{uid}` con `usuarioADoc` y el siguiente N.º de operador, como lo hacía el
   panel. Si esa escritura falla, borra la cuenta recién creada.
5. Registra «CREACIÓN DE USUARIO» en la bitácora. El actor es el script, no una persona: `user_oid`
   `script-crear-usuario`, `user_email` «Script de administración (crear-usuario)», `user_role` `script`
   (se muestra «Script de administración»), pantalla `usuarios`, registro = correo de la cuenta. El
   detalle dice nombre, rol y módulos en palabras, si se creó o se habilitó con su cuenta existente, y
   `Responsable: <--responsable>` cuando se indica.
6. Imprime un **enlace de un solo uso** (`generatePasswordResetLink`) para que la persona defina su
   contraseña. Entréguelo por un canal seguro y solo a esa persona: quien tenga el enlace puede fijar la
   contraseña. Si no se pudo generar, desde el panel «Restablecer contraseña» envía el correo.

Como la persona elige su contraseña con el enlace, el panel no le pide cambiarla al primer ingreso (eso
solo ocurre con contraseñas iniciales puestas por un administrador, como la de la semilla).

Cerrar el registro, una vez por proyecto (el emulador guarda el ajuste pero no lo aplica). Verificado el
2026-12-20 en el proyecto de desarrollo `pia-dev-6ffaa` (Firebase Authentication simple, sin actualizar a
Identity Platform): cerrado, `--verificar` con salida 0 y un `accounts:signUp` anónimo rechazado con HTTP
400 `ADMIN_ONLY_OPERATION`. El proyecto de producción, cuando exista, debe cerrarse y comprobarse igual:

```bash
npx tsx scripts/firebase/configurar-auth.mjs --project <id> --produccion --verificar   # 0 = cerrado, 3 = abierto
npx tsx scripts/firebase/configurar-auth.mjs --project <id> --produccion               # cierra
npx tsx scripts/firebase/configurar-auth.mjs --project <id> --produccion --abrir       # deshace
```

Para dar acceso de nuevo a una cuenta que se quitó del panel (tiene cuenta de acceso pero no rol):

```bash
npm run usuarios:crear -- --correo persona@cnc.gob.gt --nombre "Unidad de Transparencia" \
  --rol data_operator --modulos vehiculos --cuenta-existente
```

**Módulos de un operador.** En el panel, «Todos los módulos de datos» es una opción explícita y pide
confirmación con el nombre de la persona; desmarcar todos los módulos es un error de validación
(«Marque al menos un módulo o elija «Todos los módulos».»), ya no concede todo en silencio. En la base,
`modules: []` sigue significando «todos» (convención de las reglas).

Equivale a Authentication → Configuración → Acciones del usuario → desmarcar «Habilitar la creación
(registro)». Detalles y lo que dice la documentación oficial en
[seguridad/configuracion-firebase.md](seguridad/configuracion-firebase.md).

«Quitar» borra el documento de roles pero no la cuenta de Auth (eso requiere Admin SDK o la consola).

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
   que usa `EncabezadoPagina`, `Tabla`, `useCarga`, `Campo`, `Dialogo`, `useConfirmar` y
   `useAvisarResultado` (ver «Aspecto institucional y componentes comunes»). El formulario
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
  propios dentro del HTML (Font Awesome solo se carga en Métricas, ver abajo). Estilos en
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

## Aspecto institucional y componentes comunes

**Marca.** Tokens en `src/styles/admin.css` (`:root`): marino `#05111F`/`#0C2033` (barra lateral,
panel izquierdo del ingreso), azul institucional `#1A5C8F` (botón primario, títulos), azul vivo
`#2B82C9` solo en bordes y hover, cian `#00C2E0` solo sobre marino (elemento activo del menú), fondo
`#F0F5FB`, tarjetas blancas, texto `#0C1F30`, texto atenuado `#4A6378`, bordes `#C9D3DF` (controles
`#7B8EA2` para cumplir 3:1). **Foco** ámbar `#F5A623`, 3 px, separado 2 px, con sombra marina para
que se vea sobre fondos claros y oscuros. Radios 8/12 px. Tipografías **Sora** 600/700 (títulos) y
**DM Sans** 400/500/600 (texto), autoalojadas con `@fontsource/*` (licencia OFL-1.1; la CSP no admite
fuentes de terceros). Logotipos `public/img/L1.webp` (Gobierno) y `logoPIA.webp`, copiados del sitio
público. Contraste AA verificado para cada par (p. ej. texto atenuado sobre fondo 5,72:1; verde de
estado 4,57:1; grupo del menú sobre marino 7,81:1; borde de control 3,37:1).

**Marco** (`components/Marco.tsx`): barra lateral marina de 260 px con logotipo, «Panel PIA» y una
pastilla del entorno (`ETIQUETA_ENTORNO` de `lib/datos.ts`: DESARROLLO, PRUEBAS LOCALES…; nada en
producción); menú agrupado (Inicio · Contenido del portal · Sitio · Administración · Ayuda) filtrado
por rol y módulo, definido en `lib/rutas.ts` (`grupo`, `icono`, `padre` para migas, `publica` para el
enlace al sitio, `pagina` para la franja de visibilidad); al pie, «Ver portal público». Barra superior
con título o migas («Vehículos › Instituciones»), nombre, rol y menú «Mi cuenta» (Cambiar contraseña,
Cerrar sesión). **Por debajo de 1024 px** el menú se abre con el botón «Menú» como `<dialog>` nativo
(cajón): foco atrapado, Esc y clic fuera lo cierran, y se cierra al navegar.

**Componentes** (`src/components/`):

- `Pagina.tsx`: `EncabezadoPagina` (h1, descripción, «Ver en el sitio público» si la ruta tiene página
  pública, una acción principal, secundarias y «Más acciones» en un `Desplegable`), `FranjaVisibilidad`
  («Visible en el portal» / «Oculta (en preparación)» con enlace a Visibilidad de páginas; lee el
  paquete público una vez por pantalla con `datos().visibilidadPublicada()`), `Pastilla` (estado
  siempre con texto) y `BotonesExportar` (CSV/JSON).
- `Tabla.tsx`: tabla con encabezado fijo, primera columna como encabezado de fila, acciones a la
  derecha con ícono y texto (`BotonEditar`, `BotonEliminar` contorneado en rojo, `BotonFila`), contador
  «N de M», estado vacío con ícono, frase y acción, y filas esqueleto mientras carga.
- `Desplegable.tsx`: `<details>` que se cierra con Esc, clic fuera o al elegir una opción.
- `Avisos.tsx`: avisos abajo a la derecha con borde de color y etiqueta (Aviso/Listo/Error); los
  errores no se cierran solos. `useAvisarResultado()` (`lib/resultado.ts`) agrega «Ver en el sitio
  público» al aviso de guardado cuando la pantalla tiene página pública.
- `Dialogo.tsx`: **los formularios no pierden trabajo**. Toma una huella de los campos al abrir; si
  cambió, Esc, Cancelar o «Cerrar ventana» preguntan «Hay cambios sin guardar» (Seguir editando /
  Descartar cambios) con la confirmación global de `Confirmar.tsx` (nunca un `<dialog>` dentro de otro:
  los eventos `close`/`cancel` de React suben por el árbol de componentes y el Esc de la confirmación
  cerraba el formulario). Solo atiende los eventos de su propio `<dialog>` e ignora un `close` atrasado
  si el diálogo ya se volvió a abrir. Mientras se guarda no se puede cerrar (`useOcupadoDialogo`). Foco:
  al abrir, el primer campo (o el que tenga `autoFocus`); si el guardado falla, el primer campo con
  `aria-invalid` (o el mensaje de error), nunca el `<body>`. Los formularios muestran «Sin guardar» y
  usan `PieFormulario`.
- `CambiosPendientes.tsx`: **un solo mecanismo de cambios sin guardar** para diálogos y editores en línea.
  Quien tiene cambios lo declara con `useCambiosSinGuardar(sucio)` (Dialogo lo hace por todos los
  formularios; además Textos e idiomas, Diccionario, guías de la portada y de Canales, estado de
  recolección de Riesgo, imagen de sección de KPIs e imágenes, Cambiar contraseña y la vista previa de
  importación de Excel). Antes de salir pregunta al seguir un enlace interno (menú, migas), al cerrar la
  sesión desde «Mi cuenta», con Atrás/Adelante del navegador (entrada centinela en el historial) y al
  recargar o cerrar la pestaña (`beforeunload`). Dentro de una pantalla, `useConfirmarDescarte()` pregunta
  antes de cambiar de pestaña, idioma, módulo o página de la lista. La inactividad y el límite de 12 horas
  cierran sin preguntar.
- **Tablas** (`Tabla.tsx` + `admin.css`): con contenedor de 48 rem o más, tabla con la primera columna y
  las acciones fijas a los lados, encabezados que se parten en dos líneas y correos que se parten donde
  haga falta, para que a 1024 px o más ninguna lista se desplace a lo ancho. Más angosta: cada fila es
  una tarjeta (nombre arriba, «etiqueta: valor» y las acciones juntas abajo). Con puntero grueso los
  botones miden al menos 44 px. Los botones de fila muestran «Editar»/«Eliminar» y completan el nombre
  accesible con texto solo para lectores de pantalla (empieza por el texto visible, WCAG 2.5.3).
- **Búsqueda de las listas** (`coincideBusqueda` de `@pia/datos/admin`): sin distinguir tildes ni
  mayúsculas y con varias palabras en cualquier orden, en Directorio, Canales, Tableros, Riesgo,
  Instituciones, Usuarios y Bitácora.
- **Mensajes**: los de validación salen de `mensajes-campo.ts` con concordancia («Las siglas son
  obligatorias»); vacío siempre dice «obligatorio». Sin conexión, el formulario dice que no se guardó y
  que lo escrito se conserva (`mensajeErrorFormulario`). Los avisos de guardado son una frase más el
  enlace «Ver en el sitio público»; cuándo lo ve la ciudadanía lo dice la franja de visibilidad.
- **Exportaciones**: archivos con el nombre del menú y la fecha (`nombreArchivoPantalla`, p. ej.
  `directorio_2026-12-20.csv`); Inicio ofrece «Exportar todo (.json)» (administración) o «Exportar mis
  módulos (.json)» y antes de descargar lista lo que incluye (`conjuntosExportables`). «Exportar todo» **no
  lleva la flota** (lleva el catálogo de instituciones vehiculares); la flota completa es
  `exportarFlota()`, solo administración, con aviso de costo (~4 700 lecturas). Las exportaciones quedan
  en la bitácora («EXPORTACIÓN»).
- **Bitácora**: filtros que consultan Firestore (pantalla, tipo de acción, cuenta, fechas), «Contar
  entradas por tipo», «Ver cambios» (antes → después por campo), exportar el rango filtrado e imprimir.
  Costo en lecturas en [base-de-datos-firebase.md](base-de-datos-firebase.md).

**Visibilidad de páginas**: contadores de visibles/ocultas, «Abrir página pública» e «Ir al módulo» por
página; ocultar pide confirmación, mostrar no.

**Impresión**: la hoja `@media print` oculta el marco (Bitácora y Guía técnica tienen «Imprimir»).

**Ayuda**: una sola fuente, `src/lib/ayuda.ts` (solo datos), alimenta el **recorrido guiado** de cada
pantalla (`components/Recorrido.tsx`: cada paso señala un control real, `ancla`, y abre su pestaña si
hace falta; un paso sin `ancla` es una explicación centrada; filtrado por rol y módulos con
`recorridoVisible`). Hay dos recorridos por pantalla: el **esencial** (como máximo 8 pasos, regla en
`tests/unit/manual-usuario.test.mjs`), que se abre solo la primera vez por cuenta y pantalla y se repite con
«Cómo funciona esta pantalla» (o `?recorrido=1` desde la Ayuda), y **«Todas las opciones»** (pasos con
`avanzado` y las notas: cada configuración; botón al lado o `?recorrido=completo`). No se abre solo con
cambios sin guardar, sobre un diálogo ni si la persona ya empezó a trabajar (tecla, clic o foco en un campo):
entonces el botón lleva la marca «Nuevo». Ubicación con `ubicarRecorrido`/`desplazamientoRecorrido` de
`@pia/datos` (control entero a la vista bajo la barra fija, globo nunca encima); foco atrapado y devuelto;
Atrás del navegador solo lo cierra (`useCerrarConAtras`); `tests/e2e/admin/recorridos.spec.ts`),
la página `/ayuda/` (todas las cuentas; índice, «Imprimir», filtro «Mostrar solo las pantallas de mi
cuenta») y `docs/manual-de-usuario.md`, que genera `npm run manual:generar` (`-- --revisar` falla si está
desactualizado; `tests/unit/manual-usuario.test.mjs` también). Si cambia una etiqueta de una pantalla,
cambie `ayuda.ts` y regenere el manual. La **Guía técnica** es solo para administración (el módulo
`guide` ya no la abre; sigue dando acceso a la Guía multilingüe).
**Movimiento reducido**: sin animaciones con `prefers-reduced-motion`.

### Experiencia de trabajo (ola 2)

**Cada módulo es un espacio de trabajo.** Canales, Directorio, Tableros, Riesgo y Vehículos tienen
pestañas «Registros | Textos de la página | KPIs | Imágenes de fondo» (`components/EspacioModulo.tsx`,
barra accesible `components/Pestanas.tsx`: patrón de pestañas de WAI-ARIA, flechas, Inicio y Fin). No se
duplica código: las pestañas montan `Textos` con los espacios de esa página fijos (`GRUPOS_ES[modulo]`,
sin selector de página) y `Apariencia` con el módulo fijo (`parte="kpis"` o `"imagenes"`); las pantallas
globales «Textos e idiomas» y «KPIs e imágenes» siguen igual. La pestaña va en la dirección
(`/directorio/?pestana=textos`, compatible con la exportación estática: se lee con `useSearchParams`
dentro de `<Suspense>`); «Registros» no lleva parámetro. Cambiar de pestaña pasa por
`confirmarDescarte()` (cambios sin guardar). Los permisos no cambian: cada pestaña aplica los de su
pantalla. Cada pantalla envuelve su contenido de registros en `<PanelRegistros principal>`.

**Inicio «Mi trabajo»** (`app/(panel)/Tablero.tsx`, lógica pura en `lib/miTrabajo.ts`): una tarjeta por
módulo de la cuenta (total, «actualizado hace N días», «Abrir», «Nuevo» —abre el formulario con
`?nuevo=1`, que `lib/useNuevoDesdeUrl.ts` lee una vez y quita de la dirección— y «Ver en el sitio»);
«Pendientes»: publicación pendiente (con «Reintentar publicación»), páginas ocultas, observaciones de
calidad de Canales, instituciones vehiculares con 0 vehículos o sin cambios en 6 meses, borradores de
traducción por idioma (del `resumen` del paquete `i18n_<idioma>`), y para administración cuentas
inactivas; administración ve además el estado del portal (páginas ocultas, último «Exportar todo» si
está entre las 7 entradas recientes de la bitácora). Lecturas: antes, cada apertura leía los 5 paquetes
completos, el conteo exacto de vehículos (50–80 consultas de agregación) y los usuarios. Ahora la
primera apertura de la sesión lee solo los paquetes de los módulos de la cuenta + `pages_visibility`
(+7 paquetes de traducción si administra o tiene la Guía multilingüe), 1 consulta de instituciones sin
cambios (si tiene Vehículos), los usuarios (administración) y 7 entradas de bitácora (si la tiene); el
total de vehículos sale de la suma del paquete `vehiculos_instituciones`. Las visitas siguientes de la
misma sesión leen **0 documentos** (caché en `sessionStorage`, `lib/cacheMiTrabajo.ts`) hasta pulsar
«Actualizar» o guardar cualquier cosa (`useAvisarResultado` invalida la caché). Ejemplo: un operador
solo de Vehículos pasa de 55–85 lecturas en cada apertura a unas 3 en la primera. Las lecturas que no
son de `AdminData` están en una interfaz aparte, solo de lectura: `LecturasPanel`
(`packages/datos/src/admin/lecturas-panel.ts`, implementación Firebase en `admin/firebase/lecturas-panel.ts`:
paquetes publicados, instituciones sin cambios desde una fecha, conteo de vehículos por prefijo).

**Ver lo que se elige**: miniaturas en el selector de imágenes (`apps/admin/scripts/miniaturas.mjs`,
WebP ≤ 240×160 generadas al compilar) y vista previa del ícono de Font Awesome en el formulario de
métricas (la hoja completa de Font Awesome solo se carga en `/metricas/`).

**Detalles de las rondas con usuarios**:
- Exportar en «Más acciones» distingue «Exportar N registros filtrados (CSV/JSON)» (solo si hay filtro)
  de «Exportar los N registros» (`BotonesExportar` con `filtrados`/`total`/`unidad`).
- Títulos y mensajes con el nombre del registro («Editar: …», «Corregir «…»», «… creado (registro N.º 12)»),
  no solo «#12». Textos muestra la descripción humana y la clave técnica en segundo plano.
- Correos largos se parten en `@` y `.` (`components/Correo.tsx`), no a mitad de palabra.
- Directorio: «Horario de atención» nuevo empieza vacío con un ejemplo como marcador.
- Vehículos: total de la búsqueda (conteo exacto por rangos si hay placa; total del catálogo si solo hay
  institución; sin filtro no se cuenta), sugerencia pulsable `0-…` → `O-…` (nunca se corrige sola),
  aviso al registrar una placa M cuando existe la MO del mismo número (o al revés) «¿Es el mismo
  vehículo?» con opción de seguir, y aviso cuando la placa existe pero en otra institución.
- Guardado lento: tras 4 s el pie del formulario dice «Sigue guardando… no cierre la ventana.»
  (`role="status"`).
- Inactividad: mover el puntero también cuenta (como mucho una vez cada 5 s).
- «Republicar datos públicos» y aplicar una importación de Excel de textos piden la contraseña otra
  vez si no se escribió en los últimos 4 minutos (`useReautenticar`).
- `scripts/firebase/crear-usuario.mjs` entrega el enlace para definir la contraseña con `lang=es`.

**Ronda 2 (correcciones de la prueba con usuarios)**:
- Inicio: «Actualizar» dice «Datos actualizados el …»; el costo en lecturas solo lo ve administración
  («Esta consulta usó N lecturas de la cuota diaria…»); las tarjetas dicen «sitio público actualizado
  hoy». Un paquete, la bitácora o la consulta de instituciones que no se pudo leer se muestra como error
  («No se pudo leer…»), nunca como «sin datos», «Sin actividad registrada» ni «Nada pendiente»
  (`incompleto`). Tras «Reintentar publicación» el inicio vuelve a leer. Caché `pia_admin_mi_trabajo_v3`.
- Formularios nuevos sin valores publicables inventados: Canales empieza con horario y modalidad vacíos y
  protocolo sin marcar (el heredado proponía «Lunes a viernes, de 08:00 a 16:30 horas», «Verbal y
  escrita» y protocolo sí); el horario de ejemplo queda como marcador. La ayuda del campo dice lo que
  muestra el sitio con el campo vacío, con los textos del catálogo público (`lib/textosPublicosVacios.ts`,
  comprobado por `tests/unit/textos-publicos-vacios.test.mjs`).
- Plurales correctos en todo el panel (`plural()` de `lib/formato.ts`; nada de «cambio(s)»).
- Textos: la clave técnica va plegada en «Clave técnica» y solo la ven administración y quien tiene la
  Guía multilingüe.
- Exportar lo filtrado nombra el archivo `<pantalla>_filtrado_<N>_<fecha>.csv|json`.
- Placas de SAT: `M0-` obliga a elegir M o MO; `O0-`/`P0-` dicen «Se guardará como …»
  (`lecturaSat` en `packages/datos/src/placa.ts`; el validador rechaza `M0` sin elegir).
- Teléfono (emulación móvil real): tablas de KPIs e imágenes como tarjetas, diálogos dentro de la
  pantalla visible, pestañas en 2×2, foco devuelto tras cerrar diálogos, avisos que no tapan botones
  (`tests/e2e/admin/movil.spec.ts`).
- Ayuda por rol y verificada contra las pantallas (`tests/e2e/admin/ayuda.spec.ts`).
- Sitio público: el recorrido guiado se marca como visto al abrirse solo (antes, quien no lo cerraba lo
  volvía a ver en cada visita a esa página).

**Ronda 3 (pruebas con usuarios, tanda 4):**

- Atrás con cambios sin guardar (`components/CambiosPendientes.tsx`, rehecho). Mientras algo está sin
  guardar, la entrada de arriba del historial es una centinela de la pantalla, puesta en cuanto aparece
  el primer cambio. `popstate` se atiende en fase de captura y se detiene antes que el enrutador de
  Next, y la salida autorizada al descartar sirve una sola vez. El cambio de pestaña de un módulo usa
  `cambiarUrlSinHistorial` (no `router.replace`, que borraba las marcas del historial y dejaba una
  entrada vieja de la misma pantalla: «Descartar» se quedaba en la pantalla y el siguiente Atrás salía
  sin preguntar). `tests/e2e/admin/cambios-sin-guardar.spec.ts` prueba el recorrido que falló (teléfono,
  cuenta solo de Vehículos) y la matriz formas de llegar × pantallas, más Adelante y un Excel importado
  pendiente.
- Avisos (toasts), en un solo lugar a cualquier ancho (`components/Avisos.tsx`):
  - una franja dentro del flujo, bajo la barra superior fija, en la columna del contenido;
  - con un diálogo abierto, arriba dentro del diálogo.
  Nunca flotan encima de filas, pestañas ni botones. El documento no usa anclaje de desplazamiento
  (`html { overflow-anchor: none }`), así el contenido baja con la franja en vez de quedar tapado. La
  región viva es un solo nodo que se mueve entre zonas (`ZonaAvisos` en `Marco.tsx` y en `Dialogo.tsx`),
  y duran 5 s (7 s con enlace). En la ronda anterior iban sobre el menú lateral en escritorio y quedaban
  DEBAJO de él: no se veían. `tests/e2e/admin/avisos.spec.ts` lo comprueba a 390, 768, 1024, 1366 y
  1920 px.
- Atrás con un diálogo abierto solo cierra el diálogo, con su propia pregunta si tiene cambios
  (`useCerrarConAtras`). Antes cerraba el diálogo y además salía de la pantalla.
- Directorio: con enlaces, la casilla queda marcada y deshabilitada, con el motivo visible. Marcada y
  solo con sitio web, el formulario dice que el sitio público usará el sitio web como enlace.
- Textos largos: dirección y ubicación 250, otros canales 200, horario 120. Son los mismos límites en la
  validación (`LARGOS_CANAL`, `LARGOS_DIRECTORIO`), más cortos que las reglas. `Campo` muestra
  «N de M caracteres» desde el 80 % del límite.
- Canales: un registro sin ningún dato de contacto cuenta «1 canal», como el sitio original
  (`chCount = 1`). Queda para que la CNC decida.
- Canales: al editar, «(sin especificar)» siempre está entre las modalidades. Antes faltaba si el
  registro ya tenía una, y el guardado volvía a «Verbal y escrita». Vaciar un campo opcional guarda
  vacío en todos los formularios (`packages/datos/test/admin/campos-vacios.test.ts`). El sitio público
  sigue mostrando «Atención presencial en UAIP» si hay dirección y no hay modalidad, como el original.
- Directorio: «Solicitud en línea» / «Información de oficio» marcadas sin enlaces se aceptan solo con
  «Sitio web institucional» (el sitio público abre ese sitio, como el original). Sin enlaces ni sitio
  web no se guarda, y «Pendientes» de Inicio lista los registros que ya estén así (`directorioSinEnlace`;
  la semilla tiene 0).
- Vehículos: al editar y contestar M/MO, «Tipo de placa» sigue la elección. El mensaje muestra la placa
  normalizada («M0-555QXW»). La ayuda dice que cambiar la placa mueve el registro.
- Ayuda de una cuenta: las listas de botones de alta y de pantallas con «Buscar por…» se arman con sus
  módulos (`textosVisibles`). El manual, sin cuenta, las nombra todas.
- Textos: la búsqueda se llama «Buscar texto» (sigue encontrando por clave técnica). El contexto de cada
  texto ya no dice «sección «ficha»», sino un nombre legible: «Ficha de la institución (ventana de
  detalle)» (`PARTES_LEGIBLES` en `scripts/admin/generar-catalogos-admin.mjs`).
- Importar Excel de textos: un borrador automático sigue en borrador, salvo que la columna Estado diga
  «Revisado». Marcarlo «Revisado» sin cambiar el texto también cuenta como cambio.
- Inicio: cuando baja la lista de publicaciones pendientes (por ejemplo, tras «Reintentar publicación»
  en el aviso del marco), vuelve a leer y se borra «No se pudieron revisar todos sus módulos».
- Sitio público: a 390 px las flechas del carrusel van en el margen y no tapan el texto de las tarjetas.

**Accesibilidad automática**: `tests/e2e/admin/accesibilidad.spec.ts` (todas las pantallas del panel, las
pestañas de los cinco módulos, un formulario abierto y el ingreso) y `tests/e2e/accesibilidad.spec.ts`
(las seis páginas públicas en español y un resultado de placa) pasan axe-core
(`@axe-core/playwright`, MPL-2.0, solo en desarrollo) con las reglas WCAG 2.0/2.1/2.2 A y AA:
**cero hallazgos graves o críticos, sin excepciones** (la lista `EXCEPCIONES` de cada archivo está
vacía; si se agrega una, va con su motivo aquí). No cubre: otros idiomas, el tema oscuro del sitio
público ni ventanas abiertas del sitio público. Cobertura e2e de la ola en
`tests/e2e/admin/espacios.spec.ts`.

## Diferencias con el panel heredado (notas históricas)

El panel heredado ya no existe en el repositorio; esta sección conserva, como referencia, en qué se
apartó el panel nuevo de su comportamiento.

Diferencias deliberadas: el conteo de vehículos del tablero es exacto (el heredado sumaba los totales
del catálogo y omitía vehículos sin institución vinculada); la flota no se descarga; la concurrencia es
por registro (no por módulo completo); los tipos de placa del formulario son los prefijos de SAT más los que existen en la flota cargada
sin nombre confirmado (`E`, `PO`, rotulados «tipo no catalogado»; lista única en
`packages/datos/src/placa.ts`, que también usa la búsqueda del panel por número sin tipo); año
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
  el ETag del heredado); un conflicto recarga la lista. El ícono se elige **viéndolo**: la galería es un
  grupo de botones de opción con el dibujo y el nombre de cada ícono sugerido, y junto a la clase escrita
  a mano hay una vista previa (la clase pasa por `sanitizeIconClass`, igual que al guardar; si no es
  válida dice «Clase no válida»). Font Awesome Free **6.7.2** (`@fortawesome/fontawesome-free`, la
  misma versión y hoja `css/all.min.css` que el sitio público; la 7 sigue retenida) se empaqueta con el
  panel y se sirve desde su propio origen (CSP `style-src`/`font-src 'self'`; las fuentes quedan en
  `/_next/static/media/`). Solo lo importa `metricas/FormularioMetrica.tsx`, así que la hoja solo se
  carga en `/metricas/`. Peso medido en `dist-admin`: hoja de 70 KB (22 KB con gzip) y fuentes por
  1,0 MB (woff2 307 KB, que es lo que descargan los navegadores, y solo la familia que se dibuja: la
  sólida, 158 KB; más los .ttf de respaldo, 716 KB, que los navegadores actuales no piden). Licencia
  de Font Awesome Free: íconos CC BY 4.0, fuentes SIL OFL 1.1, código MIT (el aviso está en
  `node_modules/@fortawesome/fontawesome-free/LICENSE.txt`; la compilación quita el comentario de la hoja,
  igual que en el sitio público).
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
  se conservan mientras no se cambien, pero no se puede guardar una nueva así. Las imágenes del sitio se
  eligen **viendo su miniatura** (grupo de botones de opción con miniatura y nombre de archivo, operable
  con el teclado) y la lista de fondos muestra la miniatura junto a su estado. Como la CSP del panel es
  `img-src 'self' data:`, las miniaturas son del propio panel: `apps/admin/scripts/miniaturas.mjs`
  (lo llama `compilar.mjs` antes de `next build` y de `next dev`) las genera con `sharp` desde los mismos
  originales y la misma lista que el optimizador del sitio público (`apps/publico/recursos/img/`,
  `IMAGENES` de `optimizar-imagenes.mjs`), WebP dentro de 240 × 160 px, en `public/miniaturas/` (no se
  versiona; 31 archivos, 144 KB). Las imágenes «No disponible», no válidas o sin miniatura muestran un
  recuadro con el motivo en lugar de una imagen rota. Una dirección externa (`https://`) no se puede
  previsualizar (la CSP no admite imágenes de otros orígenes): el panel lo dice y pide revisarla en el
  sitio público.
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

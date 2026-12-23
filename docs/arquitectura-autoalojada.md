# Arquitectura de la versión autoalojada

Contrato técnico de la rama `autoalojada`: un servidor Node.js (Express) y **una** base PostgreSQL, sin
Firebase ni otra nube. Las páginas públicas, el panel, las reglas de negocio y el modelo de vehículos son
los mismos de la rama `firebase`; cambian el acceso a datos, el inicio de sesión y la instalación.

## 1. Piezas

| Pieza | Dónde | Qué hace |
|---|---|---|
| Sitio público | `apps/publico` → `dist/publico` | Estático. Lee `/api/publico/...` del mismo origen. |
| Panel | `apps/admin` → `dist-admin` | Estático. Usa `/api/admin/...` del mismo origen. |
| Servidor | `apps/servidor` → `dist-servidor/` | Un proceso con **dos puertos**: público y panel. |
| Reglas de negocio | `packages/datos` (`@pia/datos`) | Validación, paquetes públicos, bitácora. Las usa el servidor. |
| Base | PostgreSQL 17 | Única fuente de datos. |

Dos puertos, no uno: la aplicación pública **no tiene montada ninguna ruta de administración** (RNF-02) y
el puerto del panel solo se publica en la red interna. Cada puerto usa su propio usuario de base:

- `PIA_BD_PUBLICO_URL` (grupo `pia_lectura_publica`): SELECT en los paquetes publicados y en los campos
  públicos de vehículos, INSERT en visitas. Nada más.
- `PIA_BD_ADMIN_URL` (grupo `pia_panel`): lo que usa el panel. En la bitácora y en las depuraciones de
  visitas solo SELECT e INSERT: no se pueden modificar ni borrar.
- `PIA_BD_MIGRACIONES_URL`: dueño del esquema; solo la usan los comandos de instalación y carga.

TLS lo pone el proxy inverso (nginx, Caddy o IIS). El servidor no confía en `X-Forwarded-*` salvo
`PIA_PROXIES=<n>`.

## 2. Carpetas del servidor

```
apps/servidor/
  src/index.ts            arranque, dos puertos, apagado ordenado
  src/config.ts           lee y valida las variables de entorno
  src/bd/                 conexión, migraciones, catálogo de tablas, almacén de documentos, cargas, visitas
  src/publico/            aplicación pública
  src/admin/              aplicación del panel
  src/seguridad/          contraseñas, sesiones, enlaces, límites, encabezados, correo, registro, errores
  src/cli/                un archivo por comando
  migraciones/NNN_*.sql   se aplican en orden, una transacción por archivo
  bd/roles.sql            lo corre TI una vez: crea los dos grupos
  scripts/compilar.mjs    esbuild → dist-servidor/ (un archivo por entrada, sin node_modules)
  test/
```

`dist-servidor/` se ejecuta con Node 22 y nada más (`node dist-servidor/servidor.mjs`).

## 3. Almacén de documentos

El motor del panel (`packages/datos/src/admin/motor/`, antes `admin/firebase/`) conserva su código: solo
cambia el origen de estas funciones, que ahora salen de `packages/datos/src/admin/almacen.ts`. Así los
arreglos de una rama se llevan a la otra con un `git merge`.

```ts
export type DocumentData = Record<string, unknown>;
export class Timestamp { static fromMillis(ms: number): Timestamp; static fromDate(d: Date): Timestamp; toMillis(): number; toDate(): Date }
export interface DocumentReference { readonly db: BaseDocumentos; readonly coleccion: string; readonly id: string; readonly path: string } // path = "coleccion/id"
export interface DocumentSnapshot { readonly id: string; readonly ref: DocumentReference; exists(): this is QueryDocumentSnapshot; data(): DocumentData | undefined } // undefined si no existe, como en Firestore: el motor lo usa
export interface QueryDocumentSnapshot extends DocumentSnapshot { data(): DocumentData }
export interface QuerySnapshot { readonly docs: QueryDocumentSnapshot[]; readonly size: number; readonly empty: boolean }
export type QueryConstraint = /* unión discriminada: where (==, in, <, >=), orderBy, limit, startAt, startAfter, endBefore */;
export interface Consulta { readonly db: BaseDocumentos; readonly coleccion: string; readonly restricciones: readonly QueryConstraint[] }
export interface Transaccion { get(ref: DocumentReference): Promise<DocumentSnapshot>; set(ref: DocumentReference, datos: DocumentData): Transaccion; delete(ref: DocumentReference): Transaccion }

/** Lo que implementa el servidor sobre PostgreSQL (apps/servidor/src/bd/documentos.ts). */
export interface BaseDocumentos {
  leer(coleccion: string, id: string): Promise<DocumentData | null>;
  consultar(c: Consulta): Promise<{ id: string; datos: DocumentData }[]>;
  contar(c: Consulta): Promise<number>;
  escribir(coleccion: string, id: string, datos: DocumentData): Promise<void>;
  transaccion<R>(fn: (t: OperacionesTransaccion) => Promise<R>): Promise<R>;
}
export interface OperacionesTransaccion { leer(coleccion: string, id: string): Promise<DocumentData | null>; escribir(coleccion: string, id: string, datos: DocumentData): void; borrar(coleccion: string, id: string): void }

export function doc(db: BaseDocumentos, coleccion: string, id: string): DocumentReference;
export function doc(c: Consulta, id: string): DocumentReference; // doc(collection(db, coleccion), id)
export function collection(db: BaseDocumentos, coleccion: string): Consulta;
export function query(c: Consulta, ...r: QueryConstraint[]): Consulta;
// where, orderBy, limit, startAt, startAfter, endBefore, documentId, getDoc, getDocs, getCount, setDoc,
// runTransaction(db, fn: (t: Transaccion) => Promise<R>), serverTimestamp
```

Garantías de `documentos.ts`:

- Transacciones `SERIALIZABLE`; ante 40001/40P01 se reintenta hasta 5 veces. Las escrituras se aplican al
  terminar `fn`, en el orden en que se pidieron. Un error de `fn` no se reintenta y deshace todo.
- `serverTimestamp()` = `date_trunc('milliseconds', now())`: el mismo valor en toda la transacción.
- `set` reemplaza el documento completo. Un documento leído es **igual** al escrito (mismos campos, tipos y
  ausencias): lo prueba la ida y vuelta de toda la semilla y toda la flota.
- El orden por identificador es por bytes (`COLLATE "C"`), como en Firestore.
- Colección o campo fuera del catálogo → error; nunca se arma SQL con texto recibido.
- Errores de restricción de PostgreSQL → `ErrorDatos('validacion' | 'duplicado' | 'conflicto')`; sin base → `'sin-conexion'`.

### Tablas

Una tabla por colección usada, con el nombre de la colección, **columnas con tipo** y restricciones, no un
JSON por documento. Listas y mapas van en `jsonb`. `docId` → `doc_id text primary key`; `updatedAt` →
`updated_at timestamptz(3)`. Los límites de largo, los valores permitidos, las llaves foráneas y el
rechazo de caracteres invisibles de `firestore.rules` pasan a `CHECK`/`FOREIGN KEY` (diferidas): segunda
barrera después de la validación de `@pia/datos`. `published_data` → `pia_paquetes_publicados`.

No se crean: `pia_audit_sellos`, `pia_altas_en_curso`, `pia_chatbot_*`, `pia_page_visits`,
`pia_page_visit_events`, `pia_storage_migrations`, `pia_ui_media_assets`.

Tablas propias del servidor:

| Tabla | Columnas |
|---|---|
| `pia_cuentas` | `uid` PK → `pia_users_roles` ON DELETE CASCADE, `correo` único en minúsculas, `hash` (nulo hasta definir contraseña), `creada`, `contrasena_cambiada`, `intentos_fallidos`, `bloqueada_hasta` |
| `pia_sesiones` | `token_hash bytea` PK (SHA-256), `uid` → `pia_cuentas` CASCADE, `creada`, `autenticada`, `ultima_actividad`, `vence`, `ip inet`, `agente` |
| `pia_enlaces_contrasena` | `token_hash bytea` PK, `uid` → `pia_cuentas` CASCADE, `creado`, `vence`, `usado` |
| `pia_visitas` | `dia int`, `id text`, PK (`dia`,`id`), `ts timestamptz(3)`, `ip inet` nulo, una columna por campo del evento de `visitas/esquema.ts` |
| `pia_visitas_depuraciones` | `dia int` PK, `por` uid, `ts` |
| `pia_migraciones` | `nombre` PK, `sha256`, `aplicada` |

## 4. API pública (puerto público)

| Ruta | Respuesta |
|---|---|
| `GET /api/salud` | `200 {"estado":"ok"}` o `503 {"estado":"sin-base"}`. Sin versiones ni detalles. También en el puerto del panel. |
| `GET /api/publico/paquetes/:clave` | El contenido del paquete (lo que devuelve `parseBundleDoc`). Sin publicar (nadie ha editado esos textos): 200 con `null`. Clave fuera de la lista: 404. ETag; `Cache-Control: no-cache`. |
| `GET /api/publico/vehiculos/:placa` | El vehículo como lo devuelve `vehicleDocToJson`. El servidor aplica `plateCandidates` (formas SAT, M↔MO) y toma el primero que exista. 404 si no hay. `Cache-Control: no-store`. |
| `POST /api/publico/visitas` | 204. Cuerpo `text/plain` o JSON ≤ 8 KB con un evento; se valida con `esEventoValido`. El servidor pone `ts`, `dia` (hora de Guatemala), `id` e `ip`. |

No existe ninguna ruta que liste vehículos. Límites por IP y minuto: placas 120, visitas 240, resto 600
(`PIA_LIMITE_PLACAS`, `PIA_LIMITE_VISITAS`, `PIA_LIMITE_GENERAL`): muchas personas pueden compartir una
misma salida a internet (una oficina, el público de un evento).

## 5. API del panel (puerto del panel)

Errores: `{"error":{"codigo","mensaje","campos"}}` con los códigos de `ErrorDatos`. Estado HTTP:
`validacion` y `sin-cambios` 422, `sesion` 401, `reautenticar` 403, `permiso` 403, `no-encontrado` 404,
`conflicto` y `duplicado` 409, `limite` 429, `ocupado` 503, el resto 500. Un error interno nunca lleva
detalles; se registra con un identificador que sí se devuelve.

| Ruta | Uso |
|---|---|
| `GET /api/admin/sesion` | `{"sesion": null \| SesionServidor, "correoDisponible": boolean}`; no renueva la inactividad |
| `POST /api/admin/sesion` `{correo, contrasena}` | Inicia sesión → `{"sesion": SesionServidor}` |
| `DELETE /api/admin/sesion` `{causa}` | 204; cierra (aunque ya hubiera vencido); `causa` = manual, inactividad o duracion; lo demás se ignora |
| `POST /api/admin/sesion/actividad` | 204; renueva la inactividad |
| `POST /api/admin/sesion/reautenticar` `{contrasena}` | Renueva `autenticada` → `{"sesion": …}` |
| `POST /api/admin/contrasena` `{actual, nueva}` | Cambia la propia; cierra las demás sesiones de la cuenta → `{"sesion": …}` |
| `POST /api/admin/contrasena/restablecer` `{correo}` | Siempre 204, exista o no la cuenta |
| `POST /api/admin/contrasena/definir` `{token, nueva}` | 204; usa un enlace de un solo uso; cierra todas las sesiones |
| `POST /api/admin/operaciones/:metodo` `{args: []}` | Un método de `AdminData` o `LecturasPanel` → `{"resultado", "pendientes"}` |
| `GET /api/admin/visitas/eventos?desde=&hasta=[&tras=]` | `{"eventos": EventoLeido[], "siguiente": "<día>.<id>" \| null}` (cada evento con `id`, `dia` y, si se guardó, `ip`); hasta 92 días y 20,000 eventos por respuesta, por día y clave (no por hora). Se repite con `tras` = `siguiente` hasta recibir `null` |
| `GET /api/admin/visitas/dias` | `{"dias": ["d20500", …]}` |
| `GET /api/admin/visitas/depuraciones` | `{"depuraciones": [{dia, por, ts}]}` |
| `POST /api/admin/visitas/depurar` `{antesDe}` | `{"dias": […borrados]}`; nunca los últimos 30 días; anota «DEPURACIÓN DE VISITAS» en la misma transacción |

```ts
// Fechas en ISO; `ahora` es la hora del servidor al responder (el panel mide el tiempo con ella).
interface SesionServidor { perfil: PerfilOperador; correo: string; inicio: string; autenticada: string; ahora: string }
```

Reglas comunes a las dos partes:

- **Cuenta de la pestaña:** con sesión abierta, el panel manda `X-PIA-Cuenta: <uid>`. Si no es la cuenta de la
  cookie (en otra pestaña entró otra persona), el servidor responde 401 en vez de actuar con ella.
- **401** siempre es `{"error":{"codigo":"sesion",…}}` y cierra la sesión en la interfaz con ese mensaje:
  vencida o inexistente → `MENSAJES.sesion`; cuenta desactivada o quitada con la sesión abierta →
  `MENSAJES_SESION.accesoRetirado`. El ingreso fallido (también cuenta inactiva, bloqueada o inexistente)
  es 401 con `MENSAJES_SESION.credenciales`; el exceso de intentos, 429 `limite`.
- **Contraseña incorrecta con sesión abierta** no es 401: `reautenticar` → 422 en `campos.contrasena`;
  `contrasena` → 422 en `campos.actual`; política → 422 en `campos.nueva`. `contrasena/definir`: enlace
  inválido, usado o vencido → 404; política → 422 sin gastar el enlace.
- **403 `reautenticar`** (más de 5 minutos desde la contraseña): `crearUsuario`, `actualizarUsuario`,
  `eliminarUsuario` y `enviarRestablecimiento`.
- **Otros rechazos:** sin `X-PIA-Panel` o con otro `Origin`, 403 `permiso`; cuerpo de otro tipo, 415;
  JSON mal formado, 400; demasiado grande, 413 (10 MB en `operaciones/*`, 16 KB en el resto); los tres con
  código `validacion`. `args` que no es una lista, o un argumento de otra clase que la que pide el método
  (`apps/servidor/src/admin/argumentos.ts`), 422.
- **Cuerpo lento:** la sesión, el módulo y la contraseña reciente se comprueban antes de leer el cuerpo y otra
  vez al terminar de leerlo: una solicitud a medias no conserva un acceso ya retirado.
- **Descargas:** `exportarBitacora`, `exportarTodo` y `exportarFlota` se anotan antes de responder; si no se
  pudo anotar, no se entregan los datos.
- **Argumentos:** viajan sin funciones ni `undefined` al final; un resultado `undefined` llega como `null`.
- **`pendientes`:** `PublicacionPendiente[]` que la cuenta puede publicar. `publicar([])` no escribe nada: el
  panel lo usa para releerlos.
- **`enviarRestablecimiento` y `crearUsuario`** devuelven `{enlace, correoEnviado}`. Alta: el enlace siempre
  (y por correo el mismo, si hay SMTP). Restablecimiento: enviado el correo, `enlace` es `null`; sin SMTP o si
  falló, el enlace se muestra a quien administra.
- **Actividad:** cada `operaciones/*` renueva la inactividad; el panel avisa además con `sesion/actividad`, a lo
  sumo cada 5 minutos, mientras la persona trabaja sin guardar nada.
- **Cierre sin red:** la cookie no se puede borrar desde el navegador, así que el panel guarda una marca y repite
  el `DELETE` antes de volver a abrirse.

`:metodo` sale de una lista cerrada, `packages/datos/src/admin/operaciones.ts` (`OPERACIONES_ADMIN`,
`OPERACIONES_LECTURAS`), y el compilador comprueba que cada método de `AdminData` esté ahí o en
`OPERACIONES_LOCALES` (los que resuelve el navegador: avisos de pendientes y de cuota,
`altaUsuariosDisponible`). El servidor crea el motor con el perfil de la sesión en cada solicitud; los
permisos los decide el servidor, el panel solo oculta.

## 6. Seguridad

- **Contraseñas:** `scrypt` de `node:crypto` con N=2^17, r=8, p=1, sal de 16 bytes (parámetros de OWASP), sin
  dependencias nativas. A lo sumo 4 cálculos a la vez. Con un correo inexistente se calcula igual.
- **Sesión:** 32 bytes al azar en la cookie `__Host-pia_sesion` (`HttpOnly`, `Secure`, `SameSite=Strict`, sin
  `Max-Age`); en la base solo su SHA-256. Vence a los 30 min sin actividad y a las 12 h. Cada solicitud
  relee rol, módulos y estado: desactivar una cuenta surte efecto de inmediato. Se cambia el identificador
  al iniciar sesión y al reautenticar.
- **Pruebas locales sin TLS:** `PIA_COOKIE_INSEGURA=1` usa `pia_sesion` sin `Secure`; el servidor se niega a
  arrancar con ella si `NODE_ENV=production`.
- **Cuentas de la base:** al arrancar, el servidor comprueba que las dos cuentas solo pueden lo que les toca; si
  una puede más (el dueño de la base, un superusuario), no arranca (en pruebas locales solo avisa). Si la base
  aún no responde, arranca y lo vuelve a comprobar cada hora.
- **CSRF:** `SameSite=Strict`, `Content-Type: application/json` obligatorio, encabezado `X-PIA-Panel: 1` y
  `Origin` igual al del panel (`PIA_ORIGEN_PANEL`) en todo lo que no sea GET.
- **Intentos:** 10 por minuto y por IP; 5 fallos seguidos bloquean la cuenta 15 min (mismo mensaje que una
  contraseña incorrecta). El fallo sobre una cuenta existente queda en la bitácora; los intentos sobre una
  cuenta ya bloqueada, solo en el registro del servidor.
- **IP del visitante:** la de `X-Forwarded-For` solo si `PIA_PROXIES` dice cuántos proxies hay; se le quita el
  puerto que agregan algunos (IIS). Si no es una IP, todos comparten un límite y el registro lo avisa una vez
  (`limite-mal-configurado`).
- **Reautenticación:** crear, cambiar o quitar cuentas y restablecer contraseñas exige `autenticada` de hace
  ≤ 5 min.
- **Enlaces de contraseña:** 32 bytes, 1 h (alta: 72 h), un solo uso; el nuevo anula los anteriores. El token
  va en el fragmento (`/definir-contrasena/#token=…`), que no llega a los registros del proxy.
- **Correo:** SMTP de la institución (`PIA_SMTP_URL`, `PIA_CORREO_REMITENTE`). Sin SMTP, el alta muestra el
  enlace a quien administra y el restablecimiento lo hace un administrador.
- **Encabezados:** los mismos de `firebase.json`; `connect-src 'self'` (más Google Analytics si se compila
  con su ID).
- **Registros:** una línea JSON por evento en la salida estándar. Nunca contraseñas, tokens, cookies,
  cuerpos ni placas consultadas.

## 7. Variables de entorno

`PIA_BD_PUBLICO_URL`, `PIA_BD_ADMIN_URL`, `PIA_BD_MIGRACIONES_URL`, `PIA_PUERTO_PUBLICO` (8080),
`PIA_PUERTO_PANEL` (8081), `PIA_ESCUCHAR` (127.0.0.1), `PIA_PROXIES` (0), `PIA_ORIGEN_PANEL`, `PIA_SMTP_URL`,
`PIA_CORREO_REMITENTE`, `PIA_VISITAS_GUARDAR_IP` (`no`; `si` solo si la CNC aprueba guardar la IP), `PIA_COOKIE_INSEGURA`, `PIA_CARPETA_PUBLICO`,
`PIA_CARPETA_PANEL` y los límites por IP y minuto (`PIA_LIMITE_PLACAS` 120, `PIA_LIMITE_VISITAS` 240, `PIA_LIMITE_GENERAL` 600, `PIA_LIMITE_INGRESOS` 10). Al compilar los sitios (no al arrancar): `PIA_URL_PUBLICA`,
`PIA_ENTORNO`, `PIA_GA_ID`. Para pruebas, `npm run build:publico -- --entorno local` (y `build:admin`): sitio en
`http://127.0.0.1:8080` salvo que se dé `PIA_URL_PUBLICA`, y Google Analytics solo con `PIA_GA_PRUEBA`. En
desarrollo, `dev:publico` (3100) y `dev:admin` (3300) pasan `/api` al servidor local; el panel necesita
`PIA_ORIGEN_PANEL=http://127.0.0.1:3300`.
Ejemplo: `instalacion/pia.env.ejemplo`; se carga con `node --env-file=/etc/pia/pia.env`.

## 8. Comandos

`node dist-servidor/<comando>.mjs`; en desarrollo `npm run <comando> -- …`. `dist-servidor/` se puede copiar a
cualquier carpeta: lleva dentro sus dependencias, `migraciones/`, `semilla/` y `roles.sql`. Los cuatro primeros
usan `PIA_BD_MIGRACIONES_URL`; los otros dos, `PIA_BD_ADMIN_URL`.

| Comando | Qué hace |
|---|---|
| `migrar` | Aplica las migraciones pendientes. Rechaza una ya aplicada cuyo contenido cambió. |
| `cargar-semilla` | Contenido inicial. Se niega si ya hay contenido, salvo `--reemplazar`. |
| `cargar-vehiculos <json> [--reemplazar]` | Flota en una transacción, con las validaciones del cargador de Firebase. Sin `--reemplazar` agrega y actualiza; con él quita antes toda la flota. Respalda lo anterior en `flota-anterior-<fecha>.json`, junto al archivo de entrada. |
| `importar-respaldo <respaldo.json> [<flota.json>] [--reemplazar]` | Trae lo que descargan «Exportar todo» y «Exportar flota» del panel, de esta versión o de la de Firebase (RF-11), o un `flota-anterior-….json`. Se niega si ya hay contenido, salvo `--reemplazar`. Las cuentas que ya existen no se tocan; las nuevas quedan sin contraseña. |
| `crear-usuario` | Crea un administrador u operador, o con `--restablecer` repone el acceso de una cuenta. Imprime el enlace de un solo uso. |
| `depurar` | Borra sesiones y enlaces vencidos (también lo hace el servidor cada hora). |

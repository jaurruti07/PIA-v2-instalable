# Alta de usuarios del panel (función `crearUsuario`)

Desde el 2026-12-20, una cuenta de **administración** crea las cuentas de operador o de administración
**desde el panel** (Usuarios → «Nuevo usuario»). El registro público de Firebase Authentication sigue
**cerrado** (OWASP A02-07): el navegador nunca crea cuentas. Las crea una Cloud Function con el Admin
SDK, que comprueba quién la llama. El script `npm run usuarios:crear` sigue existiendo para el **primer
administrador**, para dar acceso de nuevo a una cuenta sin rol (`--cuenta-existente`) y como respaldo
cuando la función no está desplegada (ver `docs/admin-next.md`, «Alta de usuarios»).

## Cómo se usa (panel)

1. Usuarios → **Nuevo usuario** (solo lo ve la administración; sin la función desplegada en el
   entorno, en su lugar aparece la explicación del procedimiento de respaldo).
2. Mismo formulario que «Editar»: correo institucional, nombre o dependencia, rol y módulos, con la
   misma validación (`validarUsuarioNuevo` de `@pia/datos`). Dar la administración o «todos los
   módulos» pide confirmación.
3. El panel pide la contraseña de quien crea la cuenta si la escribió hace más de 5 minutos
   (`Reautenticar`).
4. Resultado: «Usuario creado», con el **enlace de un solo uso** para definir la contraseña y el botón
   **«Copiar enlace»**, y además se envía el correo estándar de restablecimiento de Firebase (en
   español). El enlace se muestra **una sola vez**: no se guarda en ningún lado ni se anota en la
   bitácora ni en los registros de la función. Hay que entregarlo solo a esa persona por un medio
   seguro; quien lo tenga puede definir la contraseña. Si caduca, «Restablecer contraseña» en la lista.
5. La Bitácora muestra «CREACIÓN DE USUARIO» (pantalla Usuarios) con autor = la cuenta de
   administración que la creó y los valores del documento de rol; y «RESTABLECIMIENTO DE CONTRASEÑA» si
   se envió el correo. En «Ver cambios», sus campos se titulan «Campos escritos por la función del
   servidor» (los comprobó el código de la función, no las reglas; la exportación CSV lo dice en la
   columna «Comprobado por»).
6. **Hay dos enlaces válidos a la vez** para definir la contraseña: el que muestra el diálogo y el del
   correo. Cualquiera de los dos sirve, una sola vez cada uno; el diálogo lo dice. Si el correo llega,
   no hace falta entregar el del diálogo.

Mensajes de error (en español): el correo ya es usuario del panel; ya existe una cuenta de acceso sin
rol (respaldo con `--cuenta-existente`); solo una administración activa puede crear usuarios; hace falta
escribir de nuevo la contraseña; límite de 10 altas por hora por cuenta; ya hay un alta en curso para ese
correo (espere un momento); servicio de altas ocupado (no se creó nada; intente de nuevo); sin respuesta
del servidor (actualice la lista: si la cuenta aparece, se creó; use «Restablecer contraseña»; si no,
intente de nuevo; si se repite siempre, la función puede no estar desplegada y se indica el respaldo).
Tras cualquier error que no sea de validación, la lista de usuarios se actualiza sola.

## Diseño

| Pieza | Archivo |
| --- | --- |
| Lógica del alta (una sola, compartida) | `packages/datos/src/admin/servidor/alta-usuario.ts` (`atenderAlta`, `altaDeUsuario`, `baseAltaAdmin`) |
| Función callable (2.ª generación) | `functions/src/index.ts`; región y CORS por proyecto: `functions/src/opciones.ts` |
| Compilación (un archivo, `@pia/datos` incluido) | `functions/scripts/compilar.mjs` → `functions/dist/` (lo que se despliega) |
| Configuración por entorno | `scripts/firebase/entornos/<entorno>.config.js`, bloque `funciones: { region, origenesPanel }` |
| Capa de datos del panel | `packages/datos/src/admin/firebase/alta-usuario.ts` (`httpsCallable`, errores en español) |
| Pantalla | `apps/admin/src/app/(panel)/usuarios/Usuarios.tsx`, `FormularioUsuario.tsx` |
| Script de respaldo (misma lógica) | `scripts/firebase/crear-usuario.mjs` |

Lo que hace la función, en orden (`atenderAlta`):

1. Sin sesión → `unauthenticated`. El SDK del panel manda el token; Firebase lo verifica antes de llamar
   al código (`request.auth`; https://firebase.google.com/docs/functions/callable).
2. Lee con el Admin SDK `pia_users_roles/{uid de quien llama}`: si no es `role: 'admin'` y
   `status: 'active'` → `permission-denied` (lo anota en el registro de la función, sin datos del
   formulario).
3. `auth_time` del token a más de 300 s → `failed-precondition` (el mismo criterio que
   `autenticacionReciente()` de las reglas).
4. **Rechazo temprano** (lecturas simples, milisegundos, sin crear nada ni tomar turno; 8.ª ronda): la
   solicitud se valida (paso 5) y se mira el correo (pasos 6 y 7, en lecturas simples: ya es usuario,
   alta en curso, cuenta sin rol); si la cuenta ya tiene 10 altas en la última hora contando las que
   tiene en curso → `resource-exhausted`. Así un formulario inválido (400) o un correo repetido (409) no
   ocupan ninguno de los turnos. La decisión que vale es la de la reserva (paso 7). Después toma un **turno**:
   hay 5 en todo el panel (`pia_contadores/turno_alta_0` … `_4`), tomados con escrituras condicionadas
   (crear si no existe; reemplazar uno vencido de más de 90 s solo si nadie lo cambió desde que se leyó),
   sin transacción ni fila. Sin turno → `unavailable` («El servicio de altas está ocupado… intente de
   nuevo»). Así una ráfaga recibe 429/503 enseguida en lugar de hacer fila hasta el tiempo límite: con
   decenas de transacciones sobre el mismo documento, Firestore las ordena una tras otra. El turno se
   suelta al terminar (bien o mal); si la ejecución se corta, vence solo. La comprobación del límite que
   vale es la de las transacciones (pasos 7 y 8).
5. Solicitud con claves y tipos exactos; contenido validado con `validarUsuarioNuevo` (correos con letras
   de otro alfabeto o invisibles rechazados con el motivo) → `invalid-argument` con los errores por campo.
6. Correo que ya es usuario del panel → `already-exists` («ya es usuario del panel»; el mensaje no da el
   uid ni otros datos de la cuenta).
7. **Reserva** (una transacción, antes de crear nada en Authentication): escribe la **marca de alta en
   curso** `pia_altas_en_curso/<SHA-256 del correo>` (uid previsto, autor, hora) y anota la reserva en
   la ventana de quien llama; vuelve a comprobar el límite por hora (altas hechas + reservas vigentes).
   Según lo que encuentre para ese correo (la marca y el rol de la cuenta vista se leen **dentro** de
   la transacción):
   - la cuenta vista **ya tiene rol** (otra llamada con el mismo correo terminó entre la consulta y la
     reserva) → `already-exists` «ya es usuario del panel»;
   - marca de **menos de 90 s**, sea del uid que sea → `already-exists` «Ya hay un alta en curso para
     ese correo; espere un momento…» (otra llamada la está haciendo de verdad);
   - cuenta de acceso **sin rol con marca vencida de su mismo uid** → es un **alta inconclusa** (la
     ejecución se cortó entre crear la cuenta y confirmar): se **borra** esa cuenta y el alta sigue
     (en el registro de la función, `cuentaInconclusaReemplazada: true`; el script lo imprime);
   - cuenta sin rol **sin marca**, o con una marca vencida de otro uid (creada por otro camino, p. ej.
     la consola) → `already-exists` «cuenta sin rol» (respaldo con `--cuenta-existente`), como antes.

   Con varias llamadas simultáneas para el mismo correo, una crea la cuenta y las demás reciben «alta
   en curso» mientras la primera trabaja, o «ya es usuario del panel» si ya terminó; nunca «cuenta sin
   rol» (8.ª ronda, R8-B1: antes la cuenta se miraba fuera de la transacción y, si la primera llamada
   confirmaba y borraba su marca en medio, la siguiente veía una cuenta sin marca y decía «sin rol»;
   probado 10 × 3 llamadas en el emulador). Si `createUser` encuentra el correo ya tomado, se vuelve a
   mirar: con rol, «ya es usuario»; sin rol, «sin rol».

   **Números de operador.** `operator_index` va de 1 a 999 999 (mismo tope en `firestore.rules`,
   `isValidPiaUsersRoles`, y en `modelo.ts`); no se reutilizan, porque la bitácora firma
   `data_operator_<N>` y esa firma debe seguir siendo de una sola cuenta. Antes el tope era 1000. Si se
   llegara a agotar, el alta responde `out-of-range` «Se agotaron los números de operador… avise a TI»
   (no un error interno) y no deja ninguna cuenta creada; TI decide (subir el tope en los tres lugares
   o renumerar con una migración revisada).
8. Crea la cuenta **deshabilitada**, con el uid previsto y una contraseña aleatoria que nadie conoce
   (`randomBytes`, no se guarda); la habilita y **confirma** en **una transacción** (hasta 10 intentos)
   que:
   - lee el contador `pia_contadores/usuarios`, la ventana `pia_contadores/altas_<uid>` (`marcas`: horas
     de sus altas, en ms; `reservas`: altas en curso), la marca del correo y los N.º
     de operador existentes;
   - rechaza si la marca ya no es la suya (`unavailable`) o si con esta pasaría de 10 por hora
     (`resource-exhausted`);
   - toma como N.º de operador el **mayor** entre el contador y (N.º más alto existente + 1);
   - escribe el documento de rol, la entrada «CREACIÓN DE USUARIO», el sello
     `pia_audit_sellos/{uid de quien llama}`, el contador (+1), la ventana (marca nueva, reserva fuera)
     y **borra la marca**.

   **Plazo.** Toda el alta tiene **20 s** (`PLAZO_ALTA_MS`); el límite de la plataforma es **60 s**
   (`timeoutSeconds`). Si se vence el plazo, o Firestore no responde, la función **deshace** lo hecho
   (borra la cuenta si no llegó a tener rol, suelta la reserva y la marca) y responde `unavailable`
   «ocupado»: nunca llega al tiempo límite de la plataforma con trabajo a medias.

   **Por qué no puede quedar una cuenta que bloquee el correo.** La marca se escribe **antes** de crear
   la cuenta y se borra en la **misma** transacción que escribe el rol. Si la plataforma mata la ejecución
   entre esos dos momentos (lo único que la limpieza del paso anterior no cubre), queda una cuenta sin
   rol **con marca**: por definición, un alta inconclusa. La siguiente alta de ese correo (panel o
   script), pasados 90 s, la borra y sigue (paso 7). Una cuenta sin rol **sin** marca solo puede venir de
   fuera del panel y conserva el mensaje «cuenta sin rol». La cuenta se crea deshabilitada y se habilita
   justo antes de confirmar: así un alta cortada antes de ese punto deja una cuenta que no puede iniciar
   sesión, y un alta confirmada nunca queda deshabilitada (si se habilitara después de confirmar, un corte
   ahí dejaría una cuenta con rol que no puede entrar y en la que «Restablecer contraseña» no sirve).

   **Confirmada pero sin respuesta.** Si el alta se confirma y la respuesta se pierde (conexión cortada,
   500), quien llamó no vio el enlace. El panel lo dice («Actualice la lista de usuarios: si la cuenta
   aparece, se creó; use «Restablecer contraseña»…») y actualiza la lista solo. La cuenta está
   **habilitada** y con rol: «Restablecer contraseña» le envía un enlace nuevo (probado en el emulador:
   `tests/emulador/alta-funcion.test.mjs`).

   Las transacciones del servidor bloquean lo que leen: dos altas simultáneas se ordenan sobre el
   contador y la ventana, así que **no se repiten números y no pasan más de 10 por hora**. Probado contra
   el emulador (`R7-B1`): ráfagas de 50 llamadas de una administración + 5 de otra y luego 30 de una
   tercera (85 llamadas), cuatro corridas el 2026-12-21 → 10 a 13 altas confirmadas (≤ 10 por
   administración), el resto 503 «ocupado»; **ningún 500**, ninguna cuenta sin rol, ningún turno ni marca
   sin soltar; la respuesta más lenta tardó entre 6,5 y 14,6 s (antes: 500 a los ~32 s y 41 + 23 cuentas
   sin rol). Puede haber **huecos** en la numeración (un alta que falla después de
   reservar no devuelve el número); huecos sí, repetidos no. Si al reservar ya había N.º repetidos de
   antes, el alta sigue y el registro de la función anota `indices-duplicados` (el script lo imprime como
   aviso): no se corrigen solos; se informan para revisarlos en Usuarios.
9. Genera el enlace (`generatePasswordResetLink`, con `lang=es`; el Admin SDK solo lo genera, no envía
   nada: https://firebase.google.com/docs/auth/admin/email-action-links) y lo devuelve **solo** en la
   respuesta. El panel envía además el correo estándar con `sendPasswordResetEmail`
   (https://firebase.google.com/docs/auth/web/manage-users), en español (`auth.languageCode = 'es'`).

**El mismo asignador en los tres caminos.** La función, el script `crear-usuario.mjs` (sin límite por
hora ni plazo: lo corre quien tiene acceso al proyecto) y cualquier alta futura usan `altaDeUsuario` de
`servidor/alta-usuario.ts` (reserva con marca, cuenta deshabilitada, confirmación en una transacción). Desde el navegador **nadie** crea documentos de rol (`allow create: if false`
en `pia_users_roles`) y al editar un usuario las reglas exigen que `operator_index` no cambie; la
colecciones `pia_contadores` y `pia_altas_en_curso` no se pueden leer ni escribir desde el navegador
(`allow read, write: if false`). Así el N.º de operador solo lo asigna el servidor.

Opciones de la función: región del entorno (`us-east1` en desarrollo, junto a Firestore, como recomienda
https://firebase.google.com/docs/functions/locations), Node.js 22 (`"runtime": "nodejs22"` en
`firebase.json`; https://firebase.google.com/docs/functions/manage-functions), `maxInstances: 2`,
`concurrency: 1`, 256 MiB, 60 s (el alta se da por vencida a los 20 s y deshace lo hecho). CORS: solo los orígenes del panel del entorno (`origenesPanel`); en
los emuladores (`demo-*`), solo `http://127.0.0.1` / `localhost`. Un proyecto sin bloque `funciones` no
se puede desplegar (falla al analizar el código), para no desplegar con CORS abierto.

**El emulador de funciones NO aplica CORS:** responde a cualquier origen (incluso `null`) reflejándolo
en `Access-Control-Allow-Origin` (`firebase-functions`, `lib/v2/providers/https.js`: con el emulador
activa `enableCors` y deja pasar todo). Por eso la prueba de CORS del emulador solo comprueba que el
panel local llega; la lista de orígenes se comprueba **después de desplegar**, con `curl` (abajo). En
cualquier caso, CORS solo limita a los navegadores: **la autorización real es el token** (pasos 1 a 3).
Verificado por `curl` el 2026-12-21 tras desplegar en `pia-dev-6ffaa`: el origen del panel
(`https://pia-dev-6ffaa-admin.web.app`) recibe `Access-Control-Allow-Origin`; otro origen no recibe la
cabecera.

**Cuerpo mal formado.** Si la solicitud no es JSON válido, el marco la rechaza **antes** de llegar al
código de la función (la analiza el servidor HTTP de `firebase-functions`), así que el manejador no
puede atraparla. En el emulador la respuesta es una página HTML con la traza y rutas locales; eso es del
emulador. En producción se espera una respuesta 400 sin traza (el manejador de errores de Express oculta
la traza cuando `NODE_ENV=production`), pero **no está verificado desde aquí**: compruébelo después de
desplegar con la prueba 3 de abajo (400, sin traza ni rutas). Si mostrara la traza, se anota como
hallazgo en `docs/seguridad/owasp-top10.md` (A05) y se envuelve la función en un manejador HTTP propio. Todo lo que sí llega al código se valida con claves y tipos exactos (paso 5) y los
errores salen con un código y un mensaje en español, sin detalles internos.

El panel abre en su CSP (`connect-src`) **exactamente** el origen
`https://<región>-<proyecto>.cloudfunctions.net` (desarrollo:
`https://us-east1-pia-dev-6ffaa.cloudfunctions.net`; es el que arma el SDK, verificado en
`node_modules/@firebase/functions`), y solo si el entorno tiene el bloque `funciones`. Pruebas:
`tests/unit/csp-admin.test.mjs`. El sitio público nunca referencia la función
(`tests/unit/funciones.test.mjs`).

## Modelo de amenazas

**Límite de confianza nuevo.** Hasta ahora toda escritura del panel pasaba por `firestore.rules`. La
función usa el Admin SDK, que **no pasa por las reglas**: lo que las reglas exigen a un navegador lo
exige aquí el código (pasos 1 a 8). Por eso ese código está en un solo lugar
(`servidor/alta-usuario.ts`), con pruebas de la matriz de autorización, y la función no acepta nada que
no sea el alta.

| Amenaza | OWASP | Control |
| --- | --- | --- |
| Alguien sin cuenta o con cuenta de operador crea cuentas | A01 | Token verificado por Firebase; rol `admin` activo leído en el servidor (no del token ni del cliente); pruebas: anónimo, operador, administración inactiva, cuenta sin rol |
| Sesión robada o pestaña abierta crea una cuenta de administración | A01 / A07 | Contraseña escrita hace ≤ 5 min (`auth_time`); confirmación explícita al dar administración |
| Crear muchas cuentas o gastar cuota | A04 | 10 altas por hora por administración, comprobadas **dentro de la transacción** (también con llamadas simultáneas); rechazo temprano y a lo sumo 5 altas en curso en todo el panel; `maxInstances: 2`; presupuesto con alerta (ver abajo) |
| Ocupar los 5 turnos con solicitudes que se rechazan (correo repetido, formulario inválido) | A04 | Validación y consulta del correo **antes** de tomar turno (8.ª ronda). **Riesgo residual aceptado:** una administración autenticada, con contraseña escrita hace ≤ 5 min y altas por hora disponibles, puede retrasar las altas de otras administraciones con altas válidas simultáneas (cada una ocupa un turno hasta 20 s y cuenta para su límite de 10 por hora; todo queda en la bitácora con su autor) |
| N.º de operador agotado | A04 | Tope 999 999 sin reutilizar; al llegar, `out-of-range` con «avise a TI», sin cuenta creada (probado) |
| Ráfaga de llamadas que deja cuentas sin rol y bloquea correos (R7-B1) | A04 | Marca de alta en curso escrita antes de crear la cuenta y borrada al confirmar; cuenta deshabilitada hasta confirmar; plazo interno de 20 s con limpieza (límite de la plataforma 60 s); un alta inconclusa se reemplaza en el siguiente intento |
| N.º de operador repetido (altas simultáneas o escritura desde el navegador) | A04 / A08 | Contador en `pia_contadores/usuarios` reservado en la misma transacción; reglas: sin `create` desde el navegador y `operator_index` inmutable al editar; `pia_contadores` cerrado al cliente |
| Suplantación con correos de apariencia idéntica (`nuеva@` con «е» cirílica) | A04 / A07 | Correo solo ASCII, con el motivo; misma validación que el formulario |
| Enumerar cuentas por los mensajes de error | A01 | El duplicado dice solo «ya es usuario del panel» o «tiene cuenta sin rol»; sin uid ni datos |
| Robo del enlace para definir la contraseña | A07 | Un solo uso, caduca; solo en la respuesta a quien lo pidió; nunca en registros ni bitácora (probado); advertencia en pantalla |
| Cuenta creada sin rastro o con rastro falso | A09 | Rol, entrada y sello en un solo lote; autor = el uid verificado; si el lote falla, la cuenta se borra; si la ejecución se corta, la cuenta queda deshabilitada y marcada como inconclusa |
| Llamadas desde otros sitios | A05 | CORS con los orígenes del panel del entorno (el emulador no lo aplica; verificado con `curl` en el proyecto); la autorización real es el token |
| Abuso de la función sin el panel (curl con un token válido de administración) | A01 | Es la misma autorización: solo una administración activa con contraseña reciente puede |

Riesgo residual: un administrador legítimo puede crear cuentas (es su función; queda en la bitácora con
su nombre); App Check no está activado (recomendado: `enforceAppCheck: true` cuando el panel use App
Check, https://firebase.google.com/docs/app-check/cloud-functions); quien sea propietario del proyecto
puede crear cuentas desde la consola sin pasar por aquí (no queda en la bitácora del panel; sí en Cloud
Audit Logs si están activados).

## Despliegue

Requiere el **plan Blaze** (Cloud Functions no está disponible en Spark:
https://firebase.google.com/pricing). El costo esperado es **≈ 0**: la cuota sin costo de Cloud Functions
(2 millones de invocaciones al mes, 400 000 GB-s, 200 000 CPU-s, 5 GB de salida) más 120 min/día de Cloud
Build y 500 MB de Artifact Registry sin costo; un alta tarda segundos y se hacen decenas al año. Aun así,
**cree una alerta de presupuesto** (abajo).

`npm run deploy:dev` **no** despliega la función. Se despliega aparte:

```bash
npm run deploy:funciones:dev
# = firebase deploy --only functions:crearUsuario --project pia-dev-6ffaa
#   (predeploy de firebase.json: npm run build --workspace @pia/funciones → functions/dist/)
```

Después, compile y despliegue el panel con `npm run deploy:dev` para que su CSP abra el origen de la
función (el entorno `dev` ya tiene el bloque `funciones`).

En el primer despliegue el CLI de Firebase habilita las API que necesita (verificado en
`firebase-tools` 15: `lib/deploy/functions/prepare.js`): **Cloud Functions** (`cloudfunctions`), **Cloud
Build** (`cloudbuild`: construye la imagen), **Artifact Registry** (`artifactregistry`: guarda la imagen)
y, por ser de 2.ª generación, **Cloud Run** (`run`: donde corre), **Eventarc** (`eventarc`), **Pub/Sub**
(`pubsub`) y **Cloud Storage** (`storage`: sube el código). Al terminar pregunta cuántos días guardar las
imágenes viejas (política de limpieza de Artifact Registry); sin terminal interactiva hay que pasar
`--force` para aceptar el valor por defecto, o configurarla luego.

**Cuentas e IAM.**

- Quien despliega necesita en el proyecto: *Firebase Admin* (o, como mínimo, *Cloud Functions Admin*
  `roles/cloudfunctions.admin`, *Service Account User* `roles/iam.serviceAccountUser` sobre la cuenta de
  servicio de ejecución y *Service Usage Admin* la primera vez para habilitar las API).
- La función corre con la cuenta de servicio por defecto de Compute Engine
  (`<número-de-proyecto>-compute@developer.gserviceaccount.com`). Necesita crear usuarios de
  Authentication y escribir en Firestore. En proyectos donde esa cuenta tiene *Editor* funciona tal
  cual; **para producción se recomienda** una cuenta de servicio propia con solo *Firebase
  Authentication Admin* (`roles/firebaseauth.admin`) y *Cloud Datastore User* (`roles/datastore.user`),
  asignada con la opción `serviceAccount` de la función.
- La función debe poder recibir llamadas sin IAM (`invoker` público, el valor por defecto de las
  callables): la autorización la hace el código con el token.

**Alerta de presupuesto.** Google Cloud Console → Facturación → Presupuestos y alertas → Crear
presupuesto: alcance = el proyecto, monto = p. ej. 5 USD/mes, alertas al 50 %, 90 % y 100 % por correo a
los responsables de facturación. Una alerta **avisa, no corta** el gasto.

**Comprobación después de desplegar** (sin iniciar sesión como propietario):

```bash
URL=https://us-east1-pia-dev-6ffaa.cloudfunctions.net/crearUsuario
# 1. Sin token: rechazada (HTTP 401, status UNAUTHENTICATED)
curl -s -X POST "$URL" -H 'Content-Type: application/json' -d '{"data":{}}'
# 2. CORS: el panel sí, otro origen no (sin Access-Control-Allow-Origin para él)
curl -s -i -X OPTIONS "$URL" -H 'Origin: https://pia-dev-6ffaa-admin.web.app' -H 'Access-Control-Request-Method: POST' | grep -i '^access-control-allow-origin'
curl -s -i -X OPTIONS "$URL" -H 'Origin: https://ejemplo.invalid' -H 'Access-Control-Request-Method: POST' | grep -i '^access-control-allow-origin' || echo 'sin permiso: bien'
# 3. JSON mal formado: 400, sin traza ni rutas del servidor en el cuerpo
curl -s -i -X POST "$URL" -H 'Content-Type: application/json' -d '{'
```

Y en el panel: Usuarios → «Nuevo usuario» con una cuenta de administración, y revisar la Bitácora.

## Pruebas

- Unitarias de la lógica con dobles (`packages/datos/test/admin/alta-usuario-servidor.test.ts`): matriz
  de autorización, validación (con correos de apariencia engañosa), duplicados, límite, transacción
  atómica con entrada, sello, contador y ventana, deshacer la cuenta si falla, el enlace nunca en el
  registro; con una transacción simulada que se ordena como la real: 20 altas simultáneas (N.º únicos,
  solo las que caben en el límite, sin cuentas huérfanas), contador ausente con N.º repetidos de antes,
  contador atrasado y adelantado. 7.ª ronda: una ejecución cortada entre crear la cuenta y confirmar deja
  la cuenta deshabilitada y marcada, «alta en curso» mientras la marca es reciente y reemplazo cuando
  vence; una cuenta sin rol sin marca conserva «cuenta sin rol»; plazo vencido → «ocupado» con todo
  deshecho; rechazo temprano por cupo y por turnos; el script usa la misma regla.
- Configuración (`tests/unit/funciones.test.mjs`, `tests/unit/csp-admin.test.mjs`).
- Emulador de funciones (`tests/emulador/alta-funcion.test.mjs`, con `PIA_FUNCIONES_EMULADOR`): incluye
  20 llamadas simultáneas de una administración con 4 altas en la hora → pasan 6, el resto
  `RESOURCE_EXHAUSTED` o `UNAVAILABLE`; N.º únicos en toda la colección; cada correo con cuenta tiene rol
  y al revés; una entrada por alta. 7.ª ronda (R7-B1): ráfagas de 50 + 5 y luego 30 (solo
  200/409/429/503, ≤ 10 por administración, respuesta más lenta < 30 s, ninguna cuenta sin rol, ningún
  turno ni marca sin soltar, un correo rechazado se crea después, «Restablecer contraseña» funciona en
  una cuenta recién creada) y un alta cortada inyectada (cuenta deshabilitada sin rol con marca: «alta
  en curso» y luego reemplazo).
- Reglas (`tests/rules/`): sin `create` de roles desde el navegador, `operator_index` inmutable,
  `pia_contadores` y `pia_altas_en_curso` cerrados.
- De extremo a extremo (`tests/e2e/admin/alta-usuarios.spec.ts`; se omiten sin el emulador de funciones).
- El script de respaldo con la misma lógica: `tests/emulador/alta-usuarios.test.mjs`.

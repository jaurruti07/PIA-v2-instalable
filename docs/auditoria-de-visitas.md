# Auditoría de visitas del sitio público — rama `firebase`

Qué registra el portal sobre el uso del sitio ciudadano, dónde lo guarda, quién lo puede leer, cuánto
cuesta y qué no puede saber. Está escrito para el equipo de TI del CNC y para quien lea los datos en el
panel (pantalla **Administración → Visitas**).

Junto a esta auditoría, el sitio envía a **Google Analytics 4** (solo de quien lo acepta en el aviso de
consentimiento, y nunca la placa) las mismas páginas y acciones: ver [`google-analytics.md`](google-analytics.md).
Esta auditoría no depende de esa decisión: con «Rechazar» se sigue registrando igual (no usa cookies) y
sigue siendo el registro de referencia; las cifras de Google Analytics serán menores.

Fuentes (si este documento y el código no coinciden, manda el código):

| Qué                                        | Dónde                                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Esquema del evento y validación            | `packages/datos/src/visitas/esquema.ts`                                            |
| Datos del navegador (sin huella digital)   | `packages/datos/src/visitas/contexto.ts`                                           |
| Envío desde el sitio público               | `packages/datos/src/visitas/registro.ts`, `apps/publico/src/features/visitas/`     |
| Lectura, depuración y lista de lectores    | `packages/datos/src/visitas/lectura.ts`, `packages/datos/src/visitas/acceso.ts`    |
| Resúmenes del panel                        | `packages/datos/src/visitas/agregacion.ts`, `apps/admin/src/app/(panel)/visitas/`  |
| Reglas de seguridad                        | `database.rules.json` (pruebas de ataque: `tests/rules/visitas.test.mjs`)          |
| Lista de lectores desde una terminal       | `scripts/firebase/visitas-acceso.mjs` (`npm run visitas:acceso`)                   |
| Aviso de privacidad del sitio              | `apps/publico/messages/{es,en}/comun.json` → `privacidad`                          |
| Reenvío a Google Analytics (con permiso)   | `apps/publico/src/features/analitica/`, `packages/datos/src/visitas/analitica.ts`  |

## Por qué Realtime Database y no Firestore

Las visitas van a **Firebase Realtime Database** (RTDB) y solo las visitas; el contenido del portal
sigue en Firestore. Motivos:

- En RTDB las escrituras no se cobran por operación: se cobra lo **descargado** y lo **guardado**
  ([facturación de RTDB](https://firebase.google.com/docs/database/usage/billing)). En Firestore cada
  evento sería una escritura contra el tope diario del plan gratuito, el mismo que usan las lecturas de
  las páginas: un pico de visitas dejaría el sitio sin datos.
- Un evento es un `POST` por REST, sin SDK ni conexión permanente: el sitio público no carga más código
  de Firebase y las peticiones REST **no cuentan** como conexiones simultáneas
  ([límites](https://firebase.google.com/docs/database/usage/limits)).
- Las reglas de RTDB validan cada campo y la hora del servidor (`now`), lo necesario para que un
  visitante anónimo solo pueda **agregar** eventos bien formados del día en curso.

Las antiguas colecciones `pia_page_visits` y `pia_page_visit_events` de Firestore (con `masked_ip` y
`user_agent` completo) siguen cerradas y no se usan.

## Qué se registra

Cada evento es un objeto pequeño (unos 300–500 bytes). Campos (`CAMPOS_EVENTO` en `esquema.ts`; las
reglas rechazan cualquier otro):

| Campo                                    | Contenido                                                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `tipo`                                   | `vista`, `salida`, `busqueda`, `denuncia`, `canal`, `enlace_denuncia`, `recorrido`, `instalar`, `descarga`, `idioma` |
| `ts`                                     | Hora **del servidor** (`{".sv":"timestamp"}`); las reglas exigen `ts === now`                                   |
| `visitante`                              | 22 caracteres al azar guardados en `localStorage` (`pia_visitante_v1`): distingue visitas nuevas y recurrentes   |
| `sesion`                                 | 22 caracteres al azar en `sessionStorage`: agrupa las páginas de una pestaña                                    |
| `n`                                      | Número de orden del evento en la sesión                                                                         |
| `ruta`, `idioma`                         | Página (ruta sin parámetros) e idioma del sitio (`es`, `en`, `quc`, …)                                          |
| `nuevo`                                  | `true` en la primera sesión de ese navegador                                                                    |
| `referente`                              | Solo el **nombre del servidor** de procedencia (`www.facebook.com`), nunca la URL; nada si es el propio sitio   |
| `utm_fuente`, `utm_medio`, `utm_campana` | Parámetros de campaña de la URL de llegada, en minúsculas y recortados a 80 caracteres                          |
| `dispositivo`                            | `movil`, `tableta`, `escritorio` o `desconocido`                                                                |
| `navegador`, `sistema`                   | Familia sin versión (`chrome`, `safari`…; `android`, `ios`, `windows`…)                                         |
| `pantalla`, `ventana`                    | Tamaño en píxeles CSS (`412x915`)                                                                               |
| `zona_horaria`, `lengua`                 | Zona horaria del equipo y primer idioma del navegador                                                           |
| `ms_anterior`                            | Tiempo en la página anterior de la sesión                                                                       |
| `placa`, `resultado`, `origen`           | En búsquedas: placa **normalizada**, `encontrada`/`no_encontrada`/`error`, y si se escribió, fue un ejemplo, voz o escáner |
| `detalle`                                | Dato corto según el tipo: canal (`telefono`, `correo`, `formulario`), formato descargado (`pdf`), idiomas (`es:en`), resultado de instalar o del recorrido |
| `ms`                                     | En `salida`: tiempo en la página                                                                                |

`referente` y la campaña van solo en el primer evento de la sesión. `salida` se envía al cambiar de
página dentro del sitio (con `fetch`) y, al salir de la página (`pagehide`: navegación completa, cierre
de la pestaña), con `navigator.sendBeacon`. Además el tiempo medido se guarda en la pestaña y la vista
siguiente de la sesión lo lleva en `ms_anterior`.

**La salida por `sendBeacon` no es confiable.** Verificado con Chrome 159 sin interfaz contra el
emulador (2026-12-20): en una navegación completa `pagehide` se dispara y `sendBeacon` devuelve `true`
(la petición quedó en cola), pero el registro de red del navegador muestra que casi nunca sale (0 de 11
en una corrida, alguna sí en otras); un `fetch` con `keepalive` desde `pagehide` se pierde igual. La
misma petición enviada con la página abierta sí se guarda, así que no la frenan la CSP, el tipo de
contenido ni las reglas: la pierde el navegador al descargar la página, y la página no puede evitarlo.
Por eso el tiempo en una página **no depende de la salida**: sale de la `salida` si llegó o, si no, del
`ms_anterior` de la vista siguiente (ver «Cómo se calcula cada cifra»). La única pérdida que queda es el
tiempo de la **última** página de una sesión.

Momentos que generan un evento:

| Evento            | Cuándo                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `vista`           | Se abre una página o se cambia de página o de idioma                                           |
| `busqueda`        | Termina una búsqueda de placa válida (Transparencia Vehicular)                                 |
| `denuncia`        | Clic en «Reportar» del resultado de una búsqueda                                               |
| `canal`           | Clic en un teléfono, correo o formulario de denuncia (Canales por la Integridad)              |
| `enlace_denuncia` | Clic en un enlace a la plataforma Vigilando la Integridad                                      |
| `recorrido`       | El recorrido guiado se abre solo en la primera visita a una página (`automatico`), lo abre la persona con el botón (`abierto`) o se termina (`terminado`) |
| `instalar`        | Respuesta al aviso de instalar la aplicación (`aceptada`, `rechazada`, `guia`, `en-aplicacion`)|
| `descarga`        | Descarga de un PDF, Excel o CSV generado en el sitio                                           |
| `idioma`          | Cambio de idioma con el selector                                                               |

### Qué **no** se registra

- Ninguna dirección IP, ningún nombre, correo, teléfono ni ubicación. El portal no consulta servicios
  de geolocalización por IP.
- Ningún texto escrito por la persona salvo la placa consultada (ya normalizada; las reglas rechazan
  cualquier otra cosa en `placa`).
- Ninguna huella digital del navegador (canvas, fuentes, audio, lista de complementos, versión exacta).
- Ninguna cookie. Los dos identificadores al azar viven en el almacenamiento del navegador; si la
  persona lo borra o usa una ventana privada, cuenta como visitante nuevo.
- Lo que se envía por un canal de denuncia (llamada, correo, formulario externo) no pasa por el portal.

El aviso de privacidad del pie del sitio («Privacidad y registro de visitas») dice exactamente esto;
está en español e inglés, y los idiomas mayas lo muestran en español hasta que se traduzca. **Si se
cambia lo que se registra, se debe cambiar ese aviso** (`comun.privacidad` en los catálogos).

## «Placas con intención de denuncia»: qué mide y qué no

Cadena registrada en una misma sesión:

1. `busqueda`: la persona busca una placa y el portal responde si está o no en la base.
2. `denuncia`: pulsa **«Reportar»** en ese resultado. El botón solo lleva a la sección de canales de
   denuncia; el evento guarda la placa y el resultado de la búsqueda.
3. `canal` o `enlace_denuncia`: en los 30 minutos siguientes, en la misma pestaña, abre un teléfono,
   correo o formulario de denuncia, o la plataforma Vigilando la Integridad. Estos eventos llevan la
   placa del último «Reportar».

En el panel, la tabla muestra por placa: clics en «Reportar», sesiones distintas, canales abiertos
después, aperturas de Vigilando, si la placa estaba en la base y la última vez.

**Lo que no prueba:** que se haya presentado una denuncia, ni que fuera sobre esa placa. Una llamada
puede no hacerse, un correo puede no enviarse y un formulario externo no avisa al portal. Es un
indicador de **interés ciudadano en denunciar un vehículo**, útil para priorizar revisiones (por
ejemplo, placas buscadas y reportadas que no están en la base). Para contar denuncias reales hay que
cruzarlo con los registros de quien las recibe.

## Dónde y cómo se guarda

```text
/visitas/eventos/{día}/{id}      evento (id = identificador de inserción de Firebase, 20 caracteres)
/visitas/depuraciones/{día}      { por: uid de quien lo borró, ts } (marca de cada día depurado)
/visitas_acceso/{uid}            { rol: 'admin' | 'lector', por: uid de quien la puso, ts }
```

`{día}` es `d` + días desde el 1-1-1970 **en hora de Guatemala** (UTC−6, sin horario de verano), por
ejemplo `d20807` = 2026-12-20. Un nodo por día permite leer un rango día por día y borrar meses
completos en una sola escritura.

## Reglas (`database.rules.json`)

- Raíz: nadie lee ni escribe.
- **Visitante anónimo:** solo puede **crear** un evento nuevo (`!data.exists()`) en el nodo del **día
  de hoy** calculado con la hora del servidor; no puede sobrescribir ni borrar. Cada campo se valida
  (lista cerrada de tipos y valores, expresiones regulares, rangos numéricos enteros, longitud
  máxima); `ts` debe ser **igual** a la hora del servidor al evaluar la escritura (`ts === now`, en
  milisegundos, sin margen): un valor del cliente solo pasa si coincide exactamente con esa hora, o sea,
  si no es falso (el sitio envía `{".sv":"timestamp"}` y lo pone el servidor); cualquier campo extra se rechaza (`$otro: false`); la
  clave debe ser un identificador de inserción.
- **Lectura** de `/visitas/eventos`: solo si `auth.uid` tiene entrada en `/visitas_acceso`.
- **Depuración:** solo con rol `admin` en la lista, solo días completos y nunca los últimos 30 días, y
  **solo junto con su marca**: el borrado de `/visitas/eventos/{día}` exige que la misma escritura de
  varias rutas cree `/visitas/depuraciones/{día}` con `por === auth.uid` y `ts === now`. La marca solo
  se crea si el día existía y se borra en esa escritura, no se puede cambiar ni borrar después y solo la
  lee la administración. Así un borrado hecho a mano por la API REST, fuera del panel, también deja
  quién y cuándo (la pantalla los muestra en «Conservación»).
- **Lista de lectores:** la escribe solo un `admin` de la lista, nunca su propia entrada (no puede
  darse ni quitarse acceso a sí mismo), con `por === auth.uid` y `ts === now`. Lectura: cada cuenta
  lee su propia entrada (para saber si tiene acceso); la lista completa la lee **solo un `admin`** de
  la lista, porque la necesita para reconciliarla con los usuarios del panel. Un `lector` no ve quién
  más tiene acceso.

Pruebas de ataque (29, contra el emulador): `tests/rules/visitas.test.mjs`. Corren con
`npm run test:rules` (emuladores efímeros) o `npm run test:rules:local`.

### Quién lee: la lista `/visitas_acceso`

Las reglas de RTDB no pueden leer Firestore, donde viven los roles del panel (`pia_users_roles`). Por
eso la base de visitas tiene su propia lista, derivada de los roles con una sola función
(`rolVisitasEsperado` en `acceso.ts`):

| Perfil en el panel                                            | Entrada en `/visitas_acceso` |
| ------------------------------------------------------------- | ---------------------------- |
| Administrador activo                                          | `admin`                      |
| Operador activo con el módulo **«Visitas»** marcado           | `lector`                     |
| Operador con «todos los módulos», sin «Visitas» marcado       | ninguna                      |
| Inactivo o quitado del panel                                  | ninguna                      |

«Todos los módulos» **no** incluye las visitas: son datos de comportamiento de la ciudadanía y se dan
solo a quien se le asignen a propósito (casilla «Visitas (auditoría del sitio público)» en Usuarios).

Cómo se mantiene:

1. **Usuarios del panel:** al editar, activar, desactivar o quitar una cuenta, el panel actualiza su
   entrada en la misma acción.
2. **Pantalla «Visitas»:** cada vez que la abre un administrador, compara la lista con los usuarios del
   panel y corrige lo que falte o sobre (por ejemplo, si falló el paso 1).
3. **Terminal:** `npm run visitas:acceso` (Admin SDK) hace la misma reconciliación. Es la única forma de
   dar acceso al **primer** administrador de un proyecto nuevo, porque nadie está aún en la lista.

**Revocación inmediata:** las reglas consultan la lista en cada lectura; al quitar la entrada, la
siguiente lectura de esa cuenta se rechaza aunque tenga la sesión abierta.

**Riesgo residual de la depuración:** la marca deja rastro de todo borrado hecho con una cuenta, pero no
de lo que se haga con privilegios de propietario, que no pasan por las reglas: la consola de Firebase,
el Admin SDK o una cuenta de servicio pueden borrar días y marcas sin dejar nada en la base. Controlarlo
es tarea de quien administra el proyecto de Google (pocos propietarios, registros de auditoría de Cloud
para la consola). La bitácora del panel (Firestore) también anota cada depuración hecha desde la pantalla.

**Límite conocido:** si una cuenta se desactiva en Firestore desde fuera del panel (consola de Firebase)
mantiene su entrada hasta que un administrador abra «Visitas» o se ejecute `npm run visitas:acceso`.

## Pantalla «Visitas» del panel

- Rango de fechas (hora de Guatemala), de 7 días por omisión, máximo **92 días**; sobre 31 días pide
  confirmar. Muestra el avance, los días leídos y los bytes descargados.
- Totales: páginas vistas, sesiones, visitantes, visitantes nuevos, visitantes que volvieron, páginas
  vistas hoy, búsquedas de placa (con cuántas fueron de una placa de ejemplo) y clics en «Reportar».
- Pestañas: **Resumen** (por día, páginas con tiempo promedio, otras acciones), **Placas** (más
  consultadas, con cómo se consultó y sin las de ejemplo salvo que se marque la casilla; con intención
  de denuncia; filtro por placa), **Procedencia y equipos** (sitio de origen, campaña, equipo,
  navegador, sistema, idioma), **Sesiones** (lista filtrable por placa, procedencia, campaña, equipo o
  identificador, y recorrido paso a paso de una sesión) y, solo administración, **Conservación**
  (depurar y lista de días depurados con quién y cuándo).
- Exportar CSV o JSON del rango (queda en la bitácora). El CSV trae la columna `ruta_evento`
  (`visitas/eventos/d20807/-Nx…`) en lugar de la clave sola: las claves de Firebase empiezan con «-», que
  Excel interpreta como fórmula, y la protección contra fórmulas (que se mantiene para todas las celdas
  de texto) les anteponía un apóstrofo. Los identificadores de visitante y sesión empiezan con «-» una vez
  en 64 y en ese caso conservan el apóstrofo: es la protección funcionando.
- Depurar: borra los días anteriores a 2, 3, 6, 12 o 24 meses; nunca los últimos 30 días; pide escribir
  `DEPURAR`; deja la marca de cada día en la base y queda en la bitácora con el número de días y las fechas.

### Cómo se calcula cada cifra

| Cifra                          | Definición                                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Páginas vistas                 | Eventos `vista` (abrir una página, cambiar de página o de idioma)                                             |
| Sesiones                       | Identificadores de sesión distintos (una pestaña)                                                             |
| Visitantes                     | Identificadores de visitante distintos en todos los eventos (un navegador, no una persona; si el identificador cambia a mitad de una sesión porque se borró el almacenamiento, cuenta como otro, igual que los datos crudos) |
| Visitantes nuevos              | Visitantes con una sesión marcada como su primera visita en ese navegador (`nuevo: true`)                     |
| Visitantes que volvieron       | Visitantes con al menos una sesión que no es su primera visita (ya habían venido, dentro o antes del rango). Quien llega por primera vez y vuelve dentro del rango cuenta en los dos: nuevos + volvieron no suma el total |
| Procedencia, campaña, equipo, navegador, sistema | Son de la **sesión** (los da su primera vista). «Sesiones»: las que llegaron así; «Páginas vistas»: todas las vistas de esas sesiones |
| Idioma del sitio               | Es de cada **vista**. «Páginas vistas»: vistas en ese idioma; «Sesiones»: sesiones con al menos una vista en ese idioma |
| Tiempo promedio de una página  | Promedio entre las vistas con tiempo medido: la `salida` que cierra la vista o, si no llegó, el `ms_anterior` de la vista siguiente de la sesión (es el mismo valor; cada vista cuenta una vez). La última página de una sesión puede quedar sin tiempo; la columna «Vistas con tiempo» dice cuántas se midieron |
| Otras acciones                 | «Veces»: cuántas veces ocurrió; «Sesiones»: en cuántas sesiones ocurrió al menos una vez                      |
| Placas más consultadas         | Búsquedas por placa, sin las de placas de ejemplo salvo que se marque la casilla; «Cómo se consultó»: escrita, ejemplo, voz o escáner |

Las definiciones están en `packages/datos/src/visitas/agregacion.ts` y se prueban con un juego de
eventos escrito a mano y cifras calculadas a mano (`packages/datos/test/visitas-metricas.test.ts`).

## Costos y límites

Cifras de Google (verifíquelas en la página de precios antes de decidir):

| Límite del plan gratuito (Spark)          | Valor          | Fuente                                                                  |
| ----------------------------------------- | -------------- | ----------------------------------------------------------------------- |
| Datos guardados                           | 1 GB           | [Precios](https://firebase.google.com/pricing)                          |
| Datos descargados por mes                 | 10 GB          | [Precios](https://firebase.google.com/pricing)                          |
| Conexiones simultáneas                    | 100            | [Límites](https://firebase.google.com/docs/database/usage/limits)       |

- **Qué se cobra:** lo descargado, incluida la sobrecarga del protocolo y del cifrado de cada conexión
  (Google indica unos 3,5 KB por negociación TLS), y también las peticiones **rechazadas** por las
  reglas. Google advierte que muchas peticiones REST pequeñas pueden costar más que una conexión
  persistente ([facturación](https://firebase.google.com/docs/database/usage/billing)).
- **Estimación:** con ~400 bytes por evento y ~4 KB de sobrecarga por petición, 1 GB guardado son unos
  2,5 millones de eventos. Una sesión típica (3 páginas, 1 búsqueda) son ~7 eventos: unas 350 000
  sesiones antes de llenar el plan gratuito, si nunca se depura. Cada evento enviado también descarga
  una respuesta corta (el identificador del evento) más la sobrecarga de la conexión, que cuenta como
  descarga: con ~4 KB por evento, 10 GB al mes alcanzan para unos 2,5 millones de eventos al mes,
  **antes** de las consultas del panel. Vigile el uso en la consola (Realtime Database → Uso) y depure
  con regularidad.
- **Lectura en el panel:** cada día del rango es **una** lectura del nodo completo de ese día. 30 días
  con 2 000 eventos diarios son ~24 MB descargados por consulta. Por eso el máximo de 92 días.
- **Qué pasa al llegar al límite del plan gratuito:** la documentación no lo detalla para RTDB. Debe
  suponerse que la base deja de aceptar escrituras o lecturas hasta el mes siguiente: **el sitio
  sigue funcionando** (el registro falla en silencio), pero se pierden visitas.
- Otros límites técnicos ([límites](https://firebase.google.com/docs/database/usage/limits)): unas 1 000
  escrituras por segundo por base (límite blando), 256 MB por lectura.

## Qué no se puede saber sin un servidor propio

- **La IP y el país o ciudad.** El navegador no conoce su IP pública y el portal no la consulta a
  terceros. Google sí la recibe al servir la petición (como cualquier sitio web), pero no la entrega a
  las reglas ni la guarda en la base.
- **Visitas sin JavaScript** y bots que no ejecutan el sitio: no se registran.
- **Bloqueadores** de rastreo pueden bloquear las peticiones a `*.firebaseio.com`: esas visitas no se
  cuentan.
- **Visitantes únicos reales:** el identificador vive en el navegador; otra pestaña privada, otro
  navegador u otro equipo es otro visitante.

## Visitas falsas y App Check

Cualquiera puede escribir eventos falsos con `curl`: la base es de escritura anónima por diseño (el
sitio es estático y no hay servidor que firme). Las reglas limitan el **daño** (solo eventos bien
formados, del día de hoy, sin sobrescribir ni borrar, tamaño acotado) pero no la **cantidad**. Un ataque
puede inflar los números o gastar la cuota.

Qué hacer:

- **Leer los datos con criterio:** picos de un mismo visitante o sesión, sesiones con cientos de
  eventos o placas inexistentes repetidas son señales de manipulación. El CSV permite revisarlo.
- **Firebase App Check** con reCAPTCHA Enterprise está soportado para Realtime Database
  ([App Check](https://firebase.google.com/docs/app-check/enable-enforcement)); el plan sin costo de
  reCAPTCHA Enterprise incluye 10 000 evaluaciones al mes
  ([proveedor reCAPTCHA](https://firebase.google.com/docs/app-check/web/recaptcha-provider)). **No está
  implementado**: el envío usa REST y la documentación de Google no describe cómo adjuntar el token de
  App Check a una petición REST sin el SDK. Activarlo requeriría cargar el SDK de App Check en el sitio
  público (más código y una conexión a Google en cada visita) y probar el encabezado. Queda como
  decisión del CNC si el abuso aparece.
- **Presupuesto y alertas:** si el proyecto pasa al plan Blaze, configure alertas de presupuesto.

## Cómo lo hará mejor la versión autoalojada

Si el CNC elige alojar el portal en su propio servidor (opción descrita en la propuesta de entrega; esa
versión **todavía no existe**), el registro pasaría por el servidor propio:

- El servidor ve la IP: puede guardar una versión **anonimizada** (por ejemplo, sin el último octeto) o
  el país, según la política que decida el CNC, sin consultar a terceros.
- Puede limitar la frecuencia por IP y descartar bots conocidos antes de guardar.
- Los eventos irían a PostgreSQL, con consultas por rango del lado del servidor (sin descargar días
  completos al navegador) y retención automática programada.

## Configuración en un proyecto real (NO ejecutado en este trabajo)

Requisitos: Firebase CLI con sesión de una cuenta con permiso en el proyecto (nunca una cuenta
personal en producción). RTDB solo existe en `us-central1`, `europe-west1` y `asia-southeast1`
([ubicaciones](https://firebase.google.com/docs/database/locations)); **no hay `us-east1`**, donde está
Firestore. Se recomienda `us-central1`.

```bash
# 1. Crear la base (una vez por proyecto). En us-central1 la URL es https://<nombre>.firebaseio.com
firebase database:instances:create <proyecto>-default-rtdb --location us-central1 --project <proyecto>

# 2. Agregar la URL a scripts/firebase/entornos/<entorno>.config.js, dentro de firebaseConfig:
#      databaseURL: 'https://<proyecto>-default-rtdb.firebaseio.com'
#    (los scripts de compilación solo aceptan https://*.firebaseio.com o *.firebasedatabase.app;
#    la CSP de ambas aplicaciones agrega exactamente ese origen a connect-src)

# 3. Publicar las reglas (y nunca dejar la base con las reglas abiertas de prueba)
firebase deploy --only database --project <proyecto>

# 4. Dar acceso al primer administrador (Admin SDK; revise primero con --listar)
GOOGLE_CLOUD_QUOTA_PROJECT=<proyecto> npx tsx scripts/firebase/visitas-acceso.mjs \
  --project <proyecto> --produccion --base https://<proyecto>-default-rtdb.firebaseio.com --listar
GOOGLE_CLOUD_QUOTA_PROJECT=<proyecto> npx tsx scripts/firebase/visitas-acceso.mjs \
  --project <proyecto> --produccion --base https://<proyecto>-default-rtdb.firebaseio.com

# 5. Compilar y publicar los dos sitios con ese entorno (npm run deploy:<entorno> o el flujo del equipo)
```

Sin el paso 2, todo funciona igual y **no se registran visitas**: el sitio público no envía nada y la
pantalla «Visitas» explica que falta la configuración.

Estado del entorno `dev` (proyecto `pia-dev-6ffaa`, 2026-12-20): la base de Realtime Database existe y
`scripts/firebase/entornos/dev.config.js` trae su `databaseURL`
(`https://pia-dev-6ffaa-default-rtdb.firebaseio.com`); `npm run deploy:dev` publica también las reglas
(`database`). Falta, si no se ha hecho, dar acceso al primer administrador (paso 4).

## Emulador y pruebas

- `firebase.json` declara el emulador de Realtime Database en `127.0.0.1:9000`; `npm run emulators` lo
  arranca con los demás. El espacio de nombres del proyecto demo es `demo-pia-default-rtdb`.
- Unitarias: `packages/datos/test/visitas.test.ts` (esquema, contexto, envío con un navegador simulado,
  resúmenes, CSV, lista de lectores, lector REST), `packages/datos/test/visitas-metricas.test.ts` (cada
  cifra de la pantalla con un juego de eventos y valores calculados a mano) y
  `tests/unit/csp-visitas.test.mjs` (CSP y configuración por entorno: `dev` con su base, un entorno de
  muestra sin base).
- e2e: `tests/e2e/visitas.spec.ts` (registro en el sitio público), `tests/e2e/admin/visitas.spec.ts`
  (pantalla y permisos) y `tests/e2e/admin/visitas-guion.spec.ts` (un guion de visitas reales al sitio:
  dos visitantes, uno vuelve, campaña, búsquedas encontrada / no encontrada / de ejemplo, «Reportar» →
  canal, cambio de idioma; compara cada cifra de la pantalla).
- Reglas: `tests/rules/visitas.test.mjs`.
- Extremo a extremo: `tests/e2e/visitas.spec.ts` (una vista, una búsqueda y «Reportar» llegan al
  emulador; aviso de privacidad) y `tests/e2e/admin/visitas.spec.ts` (la pantalla muestra los eventos;
  un operador sin el módulo no la ve). Borran lo que escriben y restauran la lista de lectores.

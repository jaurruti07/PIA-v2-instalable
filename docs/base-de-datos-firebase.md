# Base de datos en Firebase (Cloud Firestore) — rama `firebase`

Descripción de la base de datos del portal PIA **tal como está en el repositorio**: qué colecciones
hay, qué guarda cada una, quién puede leer y escribir, y cómo entran los datos. Está escrita para el
equipo de TI del CNC.

La **auditoría de visitas** del sitio público no está en Firestore: usa una base aparte de Firebase
Realtime Database, con sus propias reglas (`database.rules.json`) y su propia lista de lectores. Está
descrita en [`auditoria-de-visitas.md`](auditoria-de-visitas.md). Los datos de **Google Analytics 4** no
están en ninguna base del proyecto: los guarda Google en la propiedad enlazada
([`google-analytics.md`](google-analytics.md)).

Fuentes (si este documento y el código no coinciden, manda el código):

| Qué                                          | Dónde                                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Control de acceso y validación de cada campo | `firestore.rules`                                                                                            |
| Índices                                      | `firestore.indexes.json`                                                                                     |
| Nombres de colecciones, módulos y paquetes   | `packages/datos/src/admin/constantes.ts`, `packages/datos/src/tipos.ts`, `packages/datos/src/textos-i18n.ts` |
| Conversión de datos a documentos             | `packages/datos/src/admin/*.ts` (`modelo.ts`, `conjuntos.ts` y uno por módulo)                               |
| Lectura del sitio público                    | `packages/datos/src/firebase/index.ts`, `packages/datos/src/cache.ts`                                        |
| Escritura del panel                          | `packages/datos/src/admin/firebase/`                                                                         |
| Carga de datos                               | `scripts/firebase/seed.mjs`, `scripts/firebase/cargar-vehiculos.mjs`, `scripts/firebase/datos-iniciales/`    |

## Términos

| Término         | Significado                                                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firestore       | Base de datos de documentos de Google. Un **documento** es un conjunto de campos con un identificador; los documentos se agrupan en **colecciones**.  |
| `(default)`     | Nombre de la única base de datos que usa el portal en cada proyecto.                                                                                  |
| Regla           | Condición de `firestore.rules` que Firestore evalúa en cada lectura o escritura. Como no hay servidor, las reglas son el único control de acceso.     |
| `get` / `list`  | Leer **un** documento por su identificador / pedir **varios** documentos de una colección (consulta). Las reglas los permiten por separado.           |
| Paquete público | Documento `published_data/{clave}` con todo lo que necesita una página, ya armado. Es lo único que lee el visitante, además de un vehículo por placa. |
| Operador        | Persona con cuenta en el panel y un documento de rol activo en `pia_users_roles`.                                                                     |
| Módulo          | Área del panel (`vehiculos`, `directorio`, `canales`…). Los permisos se dan por módulo.                                                               |

## Resumen del modelo de acceso

```mermaid
flowchart LR
  V[Visitante anónimo] -- "get (uno por clave)" --> PD[(published_data/clave<br/>28 paquetes)]
  V -- "get por placa exacta" --> VH[(pia_vehiculos/veh_PLACA)]
  V -. "list: denegado" .-x VH
  O[Operador con sesión] -- "lee y escribe según su rol y módulos" --> PIA[(Colecciones pia_*<br/>fuente de verdad)]
  O -- "regenera el paquete de su módulo" --> PD
  O -- "crea entradas (inmutables)" --> AL[(pia_audit_logs)]
  R[pia_users_roles/uid] -. "define rol, estado y módulos" .-> O
```

- **Todo está denegado por defecto** (`match /{document=**} { allow read, write: if false; }`).
- **Visitante anónimo**, solo dos cosas:
  1. `get` de `published_data/{clave}` si la clave está en la lista blanca (28 claves; ver «Paquetes
     públicos»). `list` está cerrado: no se pueden enumerar los paquetes.
  2. `get` de `pia_vehiculos/veh_{PLACA}`: un vehículo por su placa exacta. **`list` está cerrado** para
     el público: nadie puede descargar la flota ni hacer consultas (`where`, `orderBy`, `in`,
     `collectionGroup`). Así una búsqueda cuesta una lectura (dos para las placas `M`/`MO`, ver abajo).
- **Ninguna colección `pia_*` se lee de forma anónima**, salvo ese `get` de vehículos.
- **Operadores**: leen y escriben las colecciones de sus módulos y regeneran los paquetes públicos de
  esos módulos. La autorización sale de `pia_users_roles/{uid}`, nunca de correos escritos en las reglas
  (`firestore.rules` no contiene correos).
- **Una cuenta de Authentication sin documento de rol, o con `status: 'inactive'`, no tiene ningún
  acceso** (probado en `tests/rules/`).

## Roles y módulos (`pia_users_roles`)

Un documento por persona; su identificador es el `uid` de Firebase Authentication.

| Campo            | Tipo y límite (reglas)        | Significado                                                      |
| ---------------- | ----------------------------- | ---------------------------------------------------------------- |
| `email`          | texto 1–160                   | correo de la cuenta (informativo; no se usa para autorizar)      |
| `display_name`   | texto 1–200                   | nombre visible en el panel                                       |
| `role`           | `'admin'` o `'data_operator'` | rol                                                              |
| `modules`        | lista, ≤ 30 elementos         | módulos que puede gestionar; **lista vacía = todos los módulos** |
| `status`         | `'active'` o `'inactive'`     | una cuenta inactiva no tiene acceso                              |
| `operator_index` | entero 1–1000                 | número de operador (firma de la bitácora); lo asigna **solo el servidor** y no cambia al editar |
| `updated_at_iso` | texto ≤ 50                    | fecha de la última edición                                       |

Funciones de las reglas:

- `isOperator()`: sesión iniciada, documento de rol existente, `status == 'active'` y rol `admin` o
  `data_operator`.
- `isAdmin()`: operador con rol `admin`. Puede todo lo que permiten las reglas en cualquier módulo.
- `canManage(módulo)`: administrador, u operador cuya lista `modules` está vacía o incluye el módulo.

Módulos que existen (`MODULOS` en `constantes.ts`): `canales`, `directorio`, `tableros`, `riesgo`,
`vehiculos`, `page-visibility`, `portal`, `visits`, `chatbot`, `users`, `audit`, `database`,
`multilingual-guide`, `guide`. El formulario de usuarios del panel ofrece once (`MODULOS_ASIGNABLES`);
`chatbot`, `users` y `database` no se ofrecen (`chatbot` corresponde a una función apagada en esta rama).
`visits` («Visitas (auditoría del sitio público)») da acceso de lectura a la auditoría de visitas en
Realtime Database; a diferencia de los demás, **«todos los módulos» no lo incluye**: se marca a propósito.
En Firestore no abre ninguna colección (ver [`auditoria-de-visitas.md`](auditoria-de-visitas.md)).

Quién puede tocar `pia_users_roles`:

- Cada persona con sesión lee **solo su propio** documento (para cargar su perfil al entrar).
- Listar, leer otros y editar: solo administradores. **Crear: nadie desde el navegador** (`allow create:
  if false`, desde la 6.ª ronda); al editar, `operator_index` debe quedar igual.
- Un administrador no puede borrarse, desactivarse ni quitarse el rol de administrador a sí mismo
  (evita quedarse sin administradores).
- No hay hashes de contraseñas en Firestore: las contraseñas las guarda Firebase Authentication.

Las cuentas del panel no se crean desde el navegador: el registro público de Firebase Authentication
está cerrado. Las crea la Cloud Function `crearUsuario` (Usuarios → «Nuevo usuario», solo una
administración activa con contraseña reciente; plan Blaze) o, sin ella, un administrador técnico con
`npm run usuarios:crear`. Las dos usan el Admin SDK, que **no pasa por estas reglas**: escriben en una
sola transacción el documento de rol, la entrada «CREACIÓN DE USUARIO», el sello, el contador de N.º de
operador y (la función) la ventana de altas por hora (`pia_contadores`), y comprueban en código lo que
las reglas exigen al navegador. Ver [`alta-de-usuarios.md`](alta-de-usuarios.md) y
[`docs/admin-next.md`](admin-next.md), «Alta de usuarios».

**Atención (hallazgo A01-03 de la auditoría):** `modules: []` significa «todos los módulos», incluida
la lectura de la bitácora. Asigne módulos explícitos a los operadores que no deben verlo todo.

## Paquetes públicos (`published_data/{clave}`)

Cada paquete es un documento con exactamente estos campos (`isValidBundle` en las reglas):

| Campo           | Tipo y límite                                          |
| --------------- | ------------------------------------------------------ |
| `docId`         | igual a la clave                                       |
| `payload`       | texto (JSON serializado) de 2 a **900 000 caracteres** |
| `itemCount`     | entero 0–100 000 (cantidad de elementos, informativo)  |
| `schemaVersion` | entero, exactamente `2`                                |
| `updatedAt`     | marca de tiempo del servidor (`request.time`)          |

El `payload` es opaco para las reglas: validan forma y tamaño, no contenido. Por eso el sitio público
trata cada paquete como no confiable (valida y limpia todo al leerlo; probado con XSS en
`tests/e2e/seguridad.spec.ts`). Ningún cliente puede borrar un paquete (`delete: false`); la consola de Firebase y
el Admin SDK no pasan por las reglas.

Lectura: anónima, solo `get`. Escritura: un operador que pueda gestionar **alguno** de los módulos de
la tabla, y **sellada** como los datos (segunda ronda de pruebas, desde 2026-12-20): en la misma
operación va una entrada de bitácora que nombra el paquete en `rutas`, bajo la pantalla dueña del
paquete (`selladoPaquete()` / `pantallaDePaquete()`: `canales` y `canales_settings` → Canales,
`portal` → Métricas, `ui_config` → KPIs e imágenes, `pages_visibility` → Visibilidad, `multilingual` →
Guía multilingüe, `vehiculos_instituciones` → Instituciones vehiculares, `texts_*` e `i18n_*` → Textos).
El panel regenera el paquete después de cada cambio en su módulo y anota una entrada `PUBLICACIÓN` por
paquete (también los reintentos de publicaciones pendientes, «Republicar» de Textos y «Republicar datos
públicos»); los paquetes `i18n_*` que se escriben junto con los textos van en la misma entrada del
cambio. Un paquete escrito a mano con un solo `set` se rechaza.

**Lo que el sello NO garantiza (A01-04):** el **contenido** del paquete lo arma el navegador del
operador; las reglas validan forma y tamaño, no pueden recalcularlo. Un operador de Canales puede
publicar, con su entrada `PUBLICACIÓN`, un paquete `canales` con un correo distinto del de la colección;
el sitio lo muestra hasta la siguiente publicación de ese paquete (cualquier cambio en Canales o
«Republicar datos públicos» lo vuelve a generar desde la colección). Queda rastro de quién publicó y
cuándo, y lo detecta **«Verificar publicación»** (Inicio → Más acciones, solo administración): recalcula
los paquetes desde las colecciones SIN escribirlos y dice cuáles no coinciden con lo publicado y en
qué, hasta el campo: «1 diferencia: «MAGA» (#1) › Correo: publicado «falso@…», datos del panel
«info@…»» (las primeras 5 diferencias y cuántas más; un elemento de más o de menos se nombra). Se
puede verificar **todo el sitio o una sola parte** (Canales, Directorio…): todo cuesta lo que una
republicación sin escribir, cada colección fuente completa más los conteos de vehículos por institución
(medido con los datos de prueba: **1 680 lecturas**; la pantalla lo dice antes de empezar); una parte
lee solo sus colecciones. La pantalla dice cuántas lecturas usó y queda una entrada
`VERIFICACIÓN DE PUBLICACIÓN` que nombra las partes verificadas. No verifica los paquetes `i18n_*` (se
regeneran con «Republicar» en Textos).

**Lo que resolverán los paquetes por módulo (ola 3) y lo que no:** partir `ui_config` y `multilingual`
por módulo cierra la parte de A01-04 en que un operador de un módulo reescribe la parte de OTRO módulo
(cada paquete tendría un solo módulo escritor). No resuelve que el operador de un módulo publique un
contenido distinto de su propia colección: eso solo lo cierra generar los paquetes en un servidor (rama
autoalojada, o una Cloud Function, que requiere el plan Blaze); en Firebase gratuito queda la
detección con «Verificar publicación».

| Clave                                                                                                                                                                                     | Contenido                                                                                                            | Módulos que lo escriben                                              | Lo lee el sitio público                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `canales`                                                                                                                                                                                 | Canales por la Integridad                                                                                            | `canales`                                                            | sí                                                                         |
| `directorio`                                                                                                                                                                              | Directorio: Acceso al Ejecutivo (con enlaces)                                                                        | `directorio`                                                         | sí                                                                         |
| `tableros`                                                                                                                                                                                | Tu Gobierno en Números                                                                                               | `tableros`                                                           | sí                                                                         |
| `riesgo`                                                                                                                                                                                  | Riesgo en la Mira (ciclos, instituciones, temas frecuentes)                                                          | `riesgo`                                                             | sí                                                                         |
| `portal`                                                                                                                                                                                  | Métricas y gráficas de la portada                                                                                    | `portal`                                                             | sí                                                                         |
| `vehiculos_instituciones`                                                                                                                                                                 | Catálogo de instituciones vehiculares, criterios, documentos y **total de vehículos por institución** (sin la flota) | `vehiculos`                                                          | sí                                                                         |
| `ui_config`                                                                                                                                                                               | KPIs, fondos e imágenes de sección de todas las páginas                                                              | `portal`, `canales`, `directorio`, `tableros`, `riesgo`, `vehiculos` | sí                                                                         |
| `canales_settings`                                                                                                                                                                        | Opciones de la página de Canales                                                                                     | `canales`                                                            | sí                                                                         |
| `pages_visibility`                                                                                                                                                                        | Qué páginas están visibles                                                                                           | `portal`, `page-visibility`                                          | sí                                                                         |
| `multilingual`                                                                                                                                                                            | Guía multilingüe (portada y Canales)                                                                                 | `guide`, `multilingual-guide`, `portal`, `canales`                   | sí                                                                         |
| `texts_portal`, `texts_directorio`, `texts_tableros`, `texts_canales`, `texts_riesgo`                                                                                                     | Textos editables del modelo anterior                                                                                 | el módulo de su nombre (`texts_portal`: `portal`)                    | **no**: los reemplazaron los paquetes `i18n_*`; se conservan como respaldo |
| `i18n_en`, `i18n_quc`, `i18n_kek`, `i18n_cak`, `i18n_mam`, `i18n_tzj`, `i18n_poh`                                                                                                         | Traducciones editadas en el panel para cada idioma, con su resumen de avance                                         | `multilingual-guide`                                                 | sí, en ese idioma                                                          |
| `i18n_es_portal` (espacios `comun` + `inicio`), `i18n_es_vehiculos` (`vehiculos` + `escaner` + `exportar`), `i18n_es_directorio`, `i18n_es_tableros`, `i18n_es_canales`, `i18n_es_riesgo` | Textos en español editados en el panel                                                                               | el módulo de la página (`portal`, `vehiculos`, …)                    | sí                                                                         |

Son 15 claves del modelo original más 13 de textos e idiomas: **28 claves**. Cualquier otra clave se
niega. Los paquetes `i18n_*` solo existen cuando alguien edita textos en el panel (o se corre
`npm run migrar:textos`); mientras no existan, el sitio muestra los textos de los catálogos compilados
(`apps/publico/messages/`). Detalle en [`docs/traducciones.md`](traducciones.md).

**Hallazgo A01-04 (abierto, mitigado):** el contenido del paquete lo arma el panel; `ui_config` y
`multilingual` los escriben varios módulos (un operador de un módulo puede reescribir la parte de otro).
Desde la segunda ronda cada escritura queda en la bitácora y «Verificar publicación» detecta las
diferencias. Ver [`docs/seguridad/owasp-top10.md`](seguridad/owasp-top10.md).

## Vehículos (`pia_vehiculos`)

Un documento por placa. **Identificador: `veh_` + placa canónica** (por ejemplo `veh_O-648BCB`).

### Placa canónica

Regla única en `packages/datos/src/placa.ts` (`normalizePlate`), la misma para el sitio, el panel, la
semilla y el cargador:

- Mayúsculas, sin espacios ni signos; luego uno de dos formatos:
  - estándar: `TIPO-123ABC` (tipo de 1 a 3 letras, 3 dígitos, 3 letras);
  - antiguo numérico: `TIPO-1234` (3 a 6 dígitos).
- La forma de SAT, que escribe el tipo con un cero detrás (`O0-648BCB`, `P0648BCB`), se convierte a la
  estándar quitando ese cero (`O-648BCB`). En el formato antiguo el cero no se quita (`M0-80296` queda
  `M-080296`), porque no hay forma segura de saber si es de SAT o del número.
- Las reglas exigen la misma forma (`isCanonicalPlate`: `^[A-Z]{1,3}-[0-9]{3}[A-Z]{3}$` o
  `^[A-Z]{1,3}-[0-9]{3,6}$`) y que el identificador sea exactamente `'veh_' + plate`.

**Motos `M` y `MO`:** las fuentes confunden moto (`M`, que SAT escribe `M0`) con moto oficial (`MO`).
La búsqueda pública (`plateCandidates`) prueba primero la placa escrita y, si no existe, la del otro
tipo con el mismo número. Es la única búsqueda que puede costar dos lecturas.

### Campos

| Campo                   | Tipo y límite (reglas)                                                      | Significado                          |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------ |
| `plate`                 | placa canónica                                                              | número de placa                      |
| `plate_type`            | texto ≤ 40                                                                  | tipo de placa (`O`, `P`, `M`, `MO`…) |
| `fk_institucion_doc_id` | `''` o identificador válido de `pia_vehiculos_instituciones` (debe existir) | institución en el catálogo           |
| `department`            | texto 1–300                                                                 | institución (texto)                  |
| `tipo_inst`             | texto ≤ 160                                                                 | tipo de institución                  |
| `brand`                 | texto ≤ 120                                                                 | marca                                |
| `model`                 | texto ≤ 120                                                                 | línea                                |
| `year`                  | entero: `0` (desconocido) o 1900–2100                                       | modelo (año)                         |
| `color`                 | texto ≤ 80                                                                  | color                                |
| `authorized_use`        | texto ≤ 300                                                                 | uso autorizado                       |
| `vehicle_type`          | texto ≤ 120, **campo opcional**                                             | tipo de vehículo                     |
| `unidad_ejecutora`      | texto ≤ 300, **campo opcional**                                             | unidad ejecutora                     |
| `last_update`           | texto ≤ 60                                                                  | fecha de actualización del dato      |

Las reglas usan `hasOnly`: **no se puede guardar ningún otro campo**. En particular, los números de
chasis y de motor, los nombres de personas (responsables, pilotos), multas, estado o historial **nunca
se guardan** en Firestore; un intento de escribirlos se rechaza (probado en `tests/rules/`). La
exportación que alimenta al cargador ya los excluye en origen, y las banderas de revisión de la base de
vehículos solo se cuentan en la salida del cargador, no se escriben.

Lectura: `get` anónimo por identificador. `list`: solo operadores del módulo `vehiculos`, en páginas de
como máximo 500. Escritura y borrado: operadores del módulo `vehiculos`.

## Colecciones `pia_*`

En todas las colecciones, salvo que se diga otra cosa:

- el identificador debe tener 1 a 128 caracteres de `[a-zA-Z0-9_-]` (`isValidId`) y el campo `docId` debe
  ser igual al identificador;
- `updatedAt` debe ser la marca de tiempo del servidor de esa escritura;
- todos los campos listados son obligatorios (`hasAll`) y no se admiten otros (`hasOnly`). «Texto ≤ N»
  admite la cadena vacía; «texto 1–N» no;
- `list` solo para quien puede leer, y siempre con `limit` ≤ 500;
- los identificadores los genera `toSafeDocId(prefijo, valor)`: prefijo + valor sin acentos, con todo lo
  que no sea letra, número, `_` o `-` reemplazado por `_`, cortado a 120 caracteres.

La lista de 29 colecciones sale de los bloques `match` de `firestore.rules`. Las 25 que usa el panel
están en `COLECCIONES` de `constantes.ts`; `pia_textos_i18n` la usa la pantalla «Textos e idiomas»; las
otras 3 (`pia_chatbot_conversations`, `pia_page_visits`, `pia_page_visit_events`) solo existen en las
reglas, heredadas del sistema anterior, y nada en este repositorio las escribe.

**Colecciones cerradas.** Ocho colecciones no tienen escritura desde el navegador para nadie, ni siquiera
un administrador: `pia_chatbot_knowledge`, `pia_chatbot_settings`, `pia_chatbot_conversations`,
`pia_page_visits`, `pia_page_visit_events`, `pia_storage_migrations`, `pia_ui_media_assets` y
`pia_site_texts`. Se verificó (búsqueda en `packages/`, `apps/` y `scripts/`) que ninguna pantalla ni
script las escribe con el SDK de cliente; la carga inicial escribe `pia_chatbot_*` y `pia_site_texts` con
el Admin SDK, que no pasa por las reglas. Lectura: `pia_site_texts` la lee cualquier operador (la usan la
guía multilingüe, «Republicar todo» y «Exportar todo»); las demás, solo administradores. Antes cualquier
operador con los módulos `chatbot`, `visits`, `database` o `portal` (o con «todos los módulos») podía
escribirlas sin que el panel lo necesitara. Las pruebas de ataque están en
`tests/rules/auditoria-seguridad.test.mjs` («Colecciones cerradas»). El contador de visitas heredado
(`pia_page_visits`, `pia_page_visit_events`) queda cerrado; el registro nuevo está en Realtime Database
([`auditoria-de-visitas.md`](auditoria-de-visitas.md)). Sus bloques de reglas se conservan.

### Contenido de las páginas

| Colección                              | Qué guarda                                                      | Identificador                    | Campos (tipo y límite)                                                                                                                                                                                                                                                                                                                              | Lee y escribe                             |
| -------------------------------------- | --------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `pia_canales_integridad`               | Canales de denuncia por institución                             | `canal_<id>`                     | `id` entero 0–1 000 000 (inmutable); `institucion` texto 1–300; `tipo` sector homologado¹; `canales` entero 0–500; `correo` ≤ 300; `telefono` ≤ 200; `formulario` ≤ 700; `tipocom` ≤ 250; `otro` ≤ 600; `direccion` ≤ 600; `ubicacion` ≤ 600; `horario` ≤ 300; `protocolo_actuacion` booleano                                                       | módulo `canales`                          |
| `pia_canales_config`                   | Opciones de la página de Canales                                | `config_1`                       | `id` = 1; `show_protocolos` y `show_dashboard_cnc` booleanos; `updated_at_iso` ≤ 50; `updated_by` ≤ 150                                                                                                                                                                                                                                             | `canales`; no se borra                    |
| `pia_directorio_acceso`                | Unidades de acceso a la información pública                     | `dir_<id>`                       | `id` entero (inmutable); `nombre_institucion` 1–300; `siglas` ≤ 100; `sector` sector homologado¹; `correo` ≤ 300; `telefono` ≤ 200; `direccion` ≤ 600; `horario_atencion` ≤ 300; `solicitud_en_linea` y `informacion_publica_oficio` booleanos; `sitio_web` ≤ 600; `latitud` número −90–90; `longitud` número −180–180; `ultima_actualizacion` ≤ 50 | `directorio`                              |
| `pia_directorio_enlaces`               | Enlaces de solicitud u oficio de una unidad                     | `enlace_<id>_<tipo>_<n>`         | `fk_directorio_doc_id` (debe existir en `pia_directorio_acceso`; inmutable); `directorio_id` entero; `tipo_enlace` `'solicitud'` u `'oficio'`; `url` 1–800; `orden` entero 0–500                                                                                                                                                                    | `directorio`                              |
| `pia_tableros_gobierno`                | Tableros de Tu Gobierno en Números                              | `tab_<id>`                       | `id` entero (inmutable); `nombre_institucion` 1–300; `siglas` ≤ 100; `tipo_dependencia` sector homologado¹; `dependencia` ≤ 350; `link_tablero` ≤ 700; `descripcion` ≤ 2000; `fecha_actualizacion` ≤ 50; `estado` ≤ 80                                                                                                                              | `tableros`                                |
| `pia_riesgo_ciclos`                    | Ciclos anuales de Riesgo en la Mira                             | `ciclo_<año>`                    | `anio` 1–12 (inmutable); `estado_recoleccion` 1–80; `fecha_actualizacion` ≤ 50; `ribbon_stats` lista ≤ 20                                                                                                                                                                                                                                           | `riesgo`                                  |
| `pia_riesgo_instituciones`             | Estado de cada institución en un ciclo                          | `rinst_<año>_<id>`               | `fk_ciclo_doc_id` (debe existir; inmutable); `id` entero; `anio` 1–12 (inmutable); `siglas` ≤ 100; `nombre` 3–300; `sector` ≤ 160; `estado` ≤ 80; `nivel` ≤ 100; `check_identificacion`, `check_analisis`, `check_presentacion`, `buenas_practicas` booleanos; `verificacion_cgc` ≤ 300; `fecha_actualizacion` ≤ 50                                 | `riesgo`                                  |
| `pia_riesgo_frecuentes`                | Temas frecuentes de Riesgo                                      | `rfrec_<n>`                      | `orden` entero 0–500; `icono` ≤ 100; `texto` 1–350; `descripcion_breve` ≤ 600; `detalle_completo` ≤ 3000; `fuente` ≤ 250; `categoria` ≤ 160                                                                                                                                                                                                         | `riesgo`                                  |
| `pia_vehiculos_instituciones`          | Catálogo de instituciones de Transparencia Vehicular            | `vinst_<id>`                     | `id` texto 1–191 (inmutable); `nombre` 1–300; `siglas` ≤ 100; `sector` ≤ 160                                                                                                                                                                                                                                                                        | `vehiculos`                               |
| `pia_vehiculos_institucion_criterios`  | Cumplimiento de los 7 criterios del lineamiento por institución | `vcrit_<institución>_<criterio>` | `fk_institucion_doc_id` (debe existir; inmutable); `institucion_id` 1–191; `clave_criterio` 1–120; `label` 1–350; `cumple` booleano; `estado` `''`, `'cumple'`, `'proceso'` o `'nocumple'`; `doc_url` ≤ 700; `doc_nombre` ≤ 350                                                                                                                     | `vehiculos`                               |
| `pia_vehiculos_institucion_documentos` | Documentos publicados por institución                           | `vdoc_<institución>_<n>`         | `fk_institucion_doc_id` (debe existir; inmutable); `institucion_id` 1–191; `tipo` ≤ 180; `titulo` 1–350; `url` ≤ 700; `orden` entero 0–500                                                                                                                                                                                                          | `vehiculos`                               |
| `pia_vehiculos`                        | Un vehículo por placa                                           | `veh_<PLACA>`                    | ver «Vehículos»                                                                                                                                                                                                                                                                                                                                     | `get` público; resto `vehiculos`          |
| `pia_portal_metricas`                  | Cifras de la portada                                            | `portal_1`                       | `id` = 1; `oficinas_probidad`, `canales_denuncia`, `denuncias_penales` enteros 0–100 000; `plataformas_activas` 0–1000; `metricas` lista ≤ 30                                                                                                                                                                                                       | `portal`                                  |
| `pia_pages_visibility`                 | Visibilidad de cada página                                      | `page_<página>`                  | `page_key` uno de `directorio`, `vehiculos`, `tableros`, `riesgo`, `canales`; `visible` booleano; `updated_at_iso` ≤ 50; `updated_by` ≤ 150                                                                                                                                                                                                         | `portal` o `page-visibility`; no se borra |

¹ Sector homologado: `Ministerios`, `Secretarías`, `Gobernaciones Departamentales` u `Otras dependencias`.

Las reglas comprueban con `exists()` que el documento padre exista (instituciones, ciclos, directorio)
y ven el estado **anterior** al lote. Por eso la semilla y el panel escriben los padres en un lote previo
al de sus hijos.

### Apariencia y textos

| Colección                       | Qué guarda                                                                     | Identificador                                                                             | Campos (tipo y límite)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Lee / escribe                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `pia_modules_ui_kpis`           | Indicadores (KPI) de cada página                                               | `kpi_<módulo>_<n>`                                                                        | `module_key` 1–40 (inmutable); `kpi_id` entero 0–100 000; `clave` ≤ 80; `modo_valor` `'auto'` o `'manual'`; `auto_key` ≤ 80; `valor` ≤ 60; `sufijo` ≤ 20; `titulo` 1–160; `descripcion` ≤ 300; `icono` ≤ 100; `requires_config_flag` ≤ 60; `activo` booleano; `orden` 0–500                                                                                                                                                                                                                                                                       | lee cualquier operador; escribe el módulo de `module_key` (si no es un módulo de datos, `portal`)                            |
| `pia_modules_ui_backgrounds`    | Fondos de cada página                                                          | `bg_<módulo>_<n>`                                                                         | `module_key` (inmutable); `bg_id` entero; `url` 1–600; `titulo` ≤ 150; `activo` booleano; `orden` 0–500                                                                                                                                                                                                                                                                                                                                                                                                                                           | igual                                                                                                                        |
| `pia_modules_ui_section_images` | Imagen de cada sección                                                         | `secimg_<módulo>_<sección>`                                                               | `module_key` (inmutable); `section_key` 1–80; `image_url` ≤ 600; `updated_by` ≤ 150                                                                                                                                                                                                                                                                                                                                                                                                                                                               | igual                                                                                                                        |
| `pia_ui_media_assets`           | Referencia de archivos de imagen (no hay Cloud Storage en esta rama)           | — (sin uso en el panel)                                                                   | `filename` 1–200; `mime_type` 1–80; `size_bytes` 0–25 000 000; `public_url` 1–600; `uploaded_by` ≤ 150 (forma heredada; las reglas ya no la validan)                                                                                                                                                                                                                                                                                                                                                                                              | cerrada: lee solo un administrador; nadie escribe                                                                            |
| `pia_site_texts`                | Textos editables del modelo anterior                                           | `txt_<módulo>_<clave>`                                                                    | `module_key` `portal`, `directorio`, `tableros`, `canales` o `riesgo` (inmutable); `text_key` 1–150 (inmutable); `text_value` ≤ 4000; `updated_by` ≤ 150; `updated_at_iso` ≤ 50                                                                                                                                                                                                                                                                                                                                                                   | solo lectura: lee cualquier operador; nadie escribe (la reemplazó `pia_textos_i18n`)                                         |
| `pia_multilingual_guide`        | Guía multilingüe                                                               | `mg_<sección>_<idioma>`                                                                   | `section_key` `portal`, `canales` o `i18n`; `lang_key` 1–32; `payload` mapa ≤ 80 claves; `updated_by` ≤ 150; `updated_at_iso` ≤ 50                                                                                                                                                                                                                                                                                                                                                                                                                | `guide`, `multilingual-guide`, `portal` o `canales`; borran `guide` o `multilingual-guide`                                   |
| `pia_textos_i18n`               | Una edición de texto por idioma, espacio y clave (pantalla «Textos e idiomas») | `<idioma>.<espacio>.<clave>` (≤ 200 caracteres; lleva puntos, por eso no usa `isValidId`) | `idioma` uno de `es`, `en`, `quc`, `kek`, `cak`, `mam`, `tzj`, `poh`; `espacio` uno de `comun`, `vehiculos`, `escaner`, `exportar`, `tableros`, `riesgo`, `directorio`, `canales`, `inicio`; `clave` segmentos seguros, sin `__proto__`/`constructor`/`prototype`; `valor` 1–4000 sin `<`/`>` salvo `<b>`, `<strong>`, `<em>`, `<i>`, `<span>`, `<anio>`, sin caracteres de control; `estado` `'revisado'`, `'borrador'` o `'no_traducir'`; `hash_es` huella del español; `updated_by` = correo de la sesión; `updated_at_iso` fecha ISO reciente | lee cualquier operador; escribe y borra el módulo dueño: en español, el de la página; en otros idiomas, `multilingual-guide` |

### Administración

| Colección                | Qué guarda                                            | Identificador           | Campos                                                                                                                                                                                    | Lee / escribe                                                               |
| ------------------------ | ----------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `pia_users_roles`        | Rol de cada cuenta                                    | `uid` de Authentication | ver «Roles y módulos»                                                                                                                                                                     | ver «Roles y módulos»                                                       |
| `pia_audit_logs`         | Bitácora de cambios del panel                         | `audit_<id aleatorio>`  | ver «Bitácora»                                                                                                                                                                            | crea cualquier operador activo; lee el módulo `audit`; nadie edita ni borra |
| `pia_audit_sellos`       | Sello técnico: última entrada de bitácora de cada cuenta (ver «Bitácora obligatoria») | `uid` de Authentication | `docId` = uid; `bitacora_doc_id` id válido; `updatedAt` = hora del servidor; nada más | escribe solo la propia cuenta (operador activo); nadie lee ni borra con el SDK de cliente |
| `pia_publicacion_pendiente` | Paquete público que no se pudo regenerar después de un cambio guardado | clave del paquete (`directorio`, `i18n_quc`…) | `docId` = clave; `marcado_por` = correo de la sesión; `updatedAt` = hora del servidor | lee cualquier operador activo (listado ≤ 500); crea el módulo del paquete; se borra **solo** en la misma operación que escribe el paquete (`getAfter`) |
| `pia_contadores`         | Contadores del servidor: `usuarios` (`siguiente_operador`: próximo N.º de operador), `altas_<uid>` (`marcas`: horas en ms de las altas de esa administración, para el límite de 10 por hora; `reservas`: sus altas en curso) y `turno_alta_0` … `turno_alta_4` (turnos de alta de todo el panel: a lo sumo 5 altas a la vez) | `usuarios`, `altas_<uid>`, `turno_alta_<k>` | `docId`; `siguiente_operador` entero, `marcas` lista de enteros, `reservas` lista de `{id, ms}` (vencen a los 90 s); turnos `{id, ms}` (vencen a los 90 s; normalmente no existen); `updatedAt` | **cerrada al navegador** (`allow read, write: if false`); solo el Admin SDK (función `crearUsuario` y script `crear-usuario.mjs`) en la misma transacción que el alta. Si falta `usuarios`, el servidor usa el N.º más alto existente + 1 |
| `pia_altas_en_curso`     | Marca de alta en curso (función `crearUsuario` y script): se escribe ANTES de crear la cuenta de acceso y se borra en la misma transacción que escribe el rol. Una cuenta sin rol con marca vencida (> 90 s) de su mismo uid es un alta inconclusa: la siguiente alta de ese correo la borra y sigue | SHA-256 (hex) del correo | `docId`, `email`, `uid` previsto, `autor_uid`, `inicio_ms`, `reserva`; `updatedAt` | **cerrada al navegador** (`allow read, write: if false`); solo el Admin SDK. Normalmente vacía |
| `pia_storage_migrations` | Registro de migraciones de datos del sistema anterior | — (sin uso en el panel) | `direction` 1–40; `module_name` 1–100; `conflict_mode` 1–50; `inserted_count`, `updated_count`, `skipped_count`, `error_count` enteros 0–1 000 000; `executed_by` 1–160; `details` ≤ 1500 | cerrada: lee solo un administrador; nadie escribe                           |

### Funciones apagadas en esta rama

| Colección                                  | Qué guardaba                                                                                                                                            | Estado                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pia_chatbot_knowledge`                    | Base de conocimiento del asistente Lupita (`id` 1–100, `title` 1–250, `category` ≤ 100, `content` 1–4000, `keywords` lista ≤ 50, `link` ≤ 400)          | La semilla la carga (identificadores `kb_<id>`) para conservar el contenido; nada la lee. Cerrada (solo lee un admin). |
| `pia_chatbot_settings`                     | Configuración del asistente (`settings_1`: `model`, `temperature` 0–2, `max_tokens` 64–32 768, `system_prompt` ≤ 5000, `enabled`, `features` mapa ≤ 20) | La semilla la carga con `enabled: false`. Lupita usaba Gemini (API de pago): **no funciona en esta rama**. Cerrada.    |
| `pia_chatbot_conversations`                | Conversaciones del asistente                                                                                                                            | Solo en las reglas; nada la escribe. Cerrada.                                                                         |
| `pia_page_visits`, `pia_page_visit_events` | Contador de visitas por página y eventos de visita (`masked_ip`, `user_agent`)                                                                          | Cerradas: nada las escribe. Las visitas se registran ahora en Realtime Database ([detalle](auditoria-de-visitas.md)).  |

## Bitácora (`pia_audit_logs`)

Cada cambio guardado desde el panel agrega una entrada:

| Campo           | Tipo y regla                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `log_id`        | texto 1–64                                                                                                                |
| `user_oid`      | debe ser el `uid` de la sesión                                                                                            |
| `user_email`    | debe ser el correo de la sesión                                                                                           |
| `user_role`     | 1–60 y debe corresponder al rol real: `admin` para administradores, `data_operator` o `data_operator_<n>` para operadores |
| `action`        | 1–150                                                                                                                     |
| `module`        | 1–80                                                                                                                      |
| `target`        | ≤ 250                                                                                                                     |
| `record_id`     | ≤ 150                                                                                                                     |
| `details`       | ≤ 1500                                                                                                                    |
| `timestamp_iso` | fecha ISO 8601 en UTC cuyo día es el del servidor ± 1 día (no se puede antedatar)                                         |
| `cambios`       | mapa `{ campo: [antes, después] }` con a lo sumo 61 claves (desde 2026-12-20; antes no existía). Es **texto para leer**, no el dato crudo: puede llevar notas al final (` ⟦…⟧`: caracteres invisibles o de otro alfabeto, avisos de apariencia) y «(vacío)». Los valores crudos están en `valores` |
| `rutas`         | lista ≤ 500 de `coleccion/docId` escritos en la misma operación que la entrada; `rutas[0]` es el documento principal      |
| `valores`       | `{ antes, despues }`: valores CRUDOS de cada campo de primer nivel que cambió en `rutas[0]`; las reglas los comparan con el documento (vacíos sin datos y en paquetes) |
| `updatedAt`     | hora del servidor (`request.time`): **es la fecha que usa la pantalla Bitácora para ordenar y filtrar**                   |

Qué guarda el panel en cada campo (las reglas no cambiaron):

- `module`: la clave de la **pantalla** del menú (`vehiculos`, `vehiculos-instituciones`, `directorio`,
  `canales`, `tableros`, `riesgo`, `metricas`, `paginas`, `textos`, `apariencia`, `guia-multilingue`,
  `usuarios`, `bitacora`, `tablero` para publicar y exportar). La pantalla Bitácora la muestra con el
  nombre del menú (`NOMBRES_PANTALLA`); las entradas anteriores (`users`, `audit`, `portal`, destinos
  técnicos como `pages_visibility`) se traducen al mostrarlas, no se reescriben.
- `target`: el **nombre** del registro afectado (institución, placa · institución, título del tablero,
  métrica, página, correo de la cuenta…), para que la entrada se entienda sin buscar el identificador.
- `record_id`: el id del documento principal (`rutas[0]`); las reglas lo exigen. El nombre en palabras
  va en `target`, que es texto libre: por eso la pantalla y la exportación muestran al lado el
  «Documento escrito» (`rutas[0]`), que sí está comprobado.
- `details`: una frase en español sin jerga de almacenamiento (ya no «en FIREBASE»).
- `user_role`: además de `admin` y `data_operator_<n>`, las entradas del script de alta usan `script`
  (`user_oid` `script-crear-usuario`); se muestra «Script de administración». Las altas desde el panel
  (función `crearUsuario`) llevan como autor a la administración que la pidió (uid verificado por el
  servidor) y su sello; el enlace para definir la contraseña nunca se anota.
- `action` `EXPORTACIÓN`: «Exportar todo»/«Exportar mis módulos», «Exportar flota» y la exportación de
  la bitácora.
- Sesiones (`module` `sesion`): `INICIO DE SESIÓN`, `CIERRE DE SESIÓN`, `CIERRE POR INACTIVIDAD`,
  `CIERRE POR 12 HORAS`. Las escribe el navegador mientras el token sigue vigente. **No quedan**: los
  intentos de ingreso fallidos (solo en los registros de Identity Platform / Cloud Logging del proyecto,
  si están activos) ni las sesiones que terminan al cerrar la pestaña (no hay evento confiable).
- `cambios`: el antes y el después de **cada campo que cambió** (paquete `src/admin/auditoria.ts`):
  - solo campos que cambiaron; se ignoran marcas técnicas (`updatedAt`, `docId`, `updated_at_iso`,
    `updated_by`, `last_update`, `ultima_actualizacion`, `hash_es`);
  - alta: `[null, valor]`; **borrado: el registro completo** `[valor, null]`;
  - cuentas (`pia_users_roles`): todos sus campos, también correo y «Nombre o dependencia» (los ve la
    administración en Usuarios; su cambio debe quedar trazado);
  - varios documentos en una operación (registro + enlaces, institución + criterios): el primero sin
    prefijo, los demás `<docId> › campo`; los paquetes públicos no se detallan;
  - listas de registros dentro de un documento (las métricas de portada) se comparan elemento por
    elemento por su id: «metricas «Denuncias» (#m3) › valor: 7 → 8»; un elemento agregado o quitado se
    anota completo; el contenedor lleva un resumen («2 elementos → 3 elementos»);
  - mapas, campo por campo (`payload.titulo`), con su contenedor (`payload`: «4 campos»); hasta 3
    niveles; cada valor se recorta a 300 caracteres con la marca `…[recortado]`; más de 60 campos: los
    primeros 60 y una línea `(más campos)` con cuántos faltan (61 claves).
  - **Un texto largo que cambia después del recorte** (una dirección de 600 caracteres, enlaces,
    descripciones) se muestra por el tramo que difiere, con contexto y largos: «[260 caracteres
    iguales]…contexto TRAMO contexto…[80 caracteres iguales] (640 caracteres en total)». Dos valores que se
    escriben igual pero son de otro tipo (1 y «1») dicen su tipo. Así **el antes y el después de un
    cambio real nunca se ven iguales**, ni en la pantalla ni en el CSV (`parVisible`, con prueba sobre
    cientos de pares).
  - La pantalla («Ver cambios») y el CSV separan **lo comprobado** —el antes/después del documento
    principal, calculado de `valores`— de **lo declarado por el panel, no comprobado** (otros documentos
    del mismo cambio, la línea `(más campos)` y cualquier clave del documento principal que `valores` no
    respalde): van en otra tabla y en otra columna del CSV («Otros cambios declarados por el panel (no
    comprobados)»). Una clave inventada nunca sale como campo que cambió.
  La pantalla muestra cada campo con su nombre en palabras (`ETIQUETAS_CAMPO`; también los subcampos y
  los elementos de una lista: «Métricas de portada «Denuncias» (#3) › Valor», «Nombre o dependencia»).
  Una prueba exige nombre en palabras para cada campo de cada colección del panel.

Desde el panel (o cualquier cliente sujeto a las reglas) nadie puede editar ni borrar entradas, ni siquiera un
administrador. La consola de Firebase y el Admin SDK no pasan por las reglas: quien administre el proyecto en
Google Cloud puede editarlas o borrarlas, y eso no deja rastro en la bitácora (ver `docs/checklist-cnc-ti.md`).

### Bitácora obligatoria (hallazgo A09-01)

Desde 2026-12-20 **ningún cambio de datos se guarda sin su entrada**, también fuera del panel (SDK o
REST directos). Cada escritura en una colección de datos `pia_*` (todas las del panel salvo
`published_data`, `pia_publicacion_pendiente`, la bitácora y el sello) exige en `firestore.rules`
(función `sellado()`) que **en la misma operación** (lote o transacción):

1. la cuenta escriba su sello `pia_audit_sellos/{uid}` con `updatedAt == request.time` y
   `bitacora_doc_id` apuntando a una entrada;
2. esa entrada de `pia_audit_logs` se cree en la misma operación (`updatedAt == request.time`; la
   bitácora es inmutable, así que una entrada vieja no lo cumple), sea de la misma cuenta y nombre el
   documento en `rutas`.

Las reglas lo comprueban con `getAfter()` (estado al terminar la operación). El panel lo hace con
`auditoria.transaccion()` (`packages/datos/src/admin/firebase/auditoria.ts`): registra cada lectura y
escritura de la transacción, calcula `cambios` y agrega entrada y sello. Pruebas de ataque:
`tests/rules/bitacora-obligatoria.test.mjs` (sin entrada, entrada que no nombra el documento, sello que
apunta a una entrada vieja, sello o entrada de otra cuenta, entrada sin sello).

#### Coherencia de la entrada con lo escrito (desde la prueba de aceptación de la ola 2)

Un operador con su propio token puede escribir por REST lo que quiera dentro de sus permisos. Además
de lo anterior, `firestore.rules` exige ahora (`entradaCoherente()`, `sellado()`, `cambiosDeclarados()`):

| Qué | Cómo lo comprueban las reglas | Pruebas |
|-----|-------------------------------|---------|
| La pantalla (`module`) corresponde al documento | `pantallaDeColeccion()`: cada colección tiene su pantalla (`pia_canales_*` → `canales`, `pia_vehiculos` → `vehiculos`, `pia_vehiculos_institucion*` → `vehiculos-instituciones`, `pia_users_roles` → `usuarios`, `pia_textos_i18n` y los paquetes `i18n_*` escritos con ellos → `textos`, …). Se exige para `rutas[0]` en la entrada y para **cada** documento escrito en su propia regla: un cambio de Canales no puede anotarse como «Vehículos» ni colarse en una entrada de otra pantalla | «la pantalla de la entrada es la dueña de la colección», «un documento secundario de otra pantalla…» |
| La cuenta puede usar esa pantalla | `puedePantalla()` repite `puedeVerPantalla()` de `permisos.ts` (Usuarios y Republicar: administración; Bitácora: `audit`; Visitas: administración o `visits` explícito) | «entradas sin datos…» |
| Una acción de datos cambió datos de verdad | La entrada con `rutas` lleva una acción de la lista cerrada y su documento principal `rutas[0]` se tocó en ESTA solicitud: `CREACIÓN` → no existía y existe con `updatedAt == request.time`; `ELIMINACIÓN` → existía y ya no existe; actualizaciones, restauraciones, importaciones, cambios de cuenta y de visibilidad → escrito o borrado ahora. Excepción: las métricas de portada son elementos de UN documento (crear o quitar una métrica lo actualiza) | «ELIMINACIÓN forjada…», «CREACIÓN de un registro que ya existía…» |
| Entradas sin datos | Sin `rutas` solo se admite la lista cerrada, sin `cambios` ni `valores`: `INICIO DE SESIÓN` (con contraseña escrita hace ≤ 5 min, `auth_time`), `CIERRE DE SESIÓN`, `CIERRE POR INACTIVIDAD`, `CIERRE POR 12 HORAS` (pantalla `sesion`); `EXPORTACIÓN` (en una pantalla que la cuenta puede abrir); `PUBLICACIÓN` (resumen de «Republicar datos públicos») y `VERIFICACIÓN DE PUBLICACIÓN` (Inicio, solo administración); `RESTABLECIMIENTO DE CONTRASEÑA` (Usuarios); `DEPURACIÓN DE VISITAS` (Visitas, solo administración). Una acción nueva sin datos debe agregarse a `accionSinDatosValida()` y a `GRUPOS_ACCION_BITACORA` | «entradas sin datos: solo la lista cerrada…» |
| Ningún campo cambiado queda fuera | En la ACTUALIZACIÓN del documento principal (`rutas[0]`), todo campo que cambió (`diff().affectedKeys()`, sin marcas técnicas) debe ser una clave de `cambios`; la marca `(más campos)` solo vale con el tope lleno (61 claves). Cuentas incluidas (correo y «Nombre o dependencia» también) | «una actualización no esconde campos…», «I/M: la marca…», «N3…» |
| Los valores son ciertos | `valores` = `{ antes, despues }` crudos del documento principal. Al crear: `despues` = todos los campos escritos, iguales. Al actualizar: exactamente los campos que cambiaron (ni uno de más ni de menos) con su valor anterior y nuevo reales. Al borrar: `antes` = el registro borrado **completo** (todas sus claves salvo las marcas técnicas), igual al que había; un borrado con el registro a medias se niega. Se compara con `MapDiff.unchangedKeys()`, a costo fijo: recorrer los campos uno por uno (hasta 16) no cabe en las 1000 expresiones (medido: con un registro del directorio, 10 campos cabían y 12 ya no) | «valores: el antes/después…», «valores: al crear…» (incluye el borrado a medias) |
| Rutas | `record_id` = id de `rutas[0]`. `rutas[1]` también debe haberse escrito o borrado en ESTA solicitud. Con más de 2 rutas, todas deben ser de colecciones de la pantalla de la entrada (seguidas a lo sumo de paquetes públicos y marcas de publicación pendiente): una expresión regular sobre la lista unida. Verificar más rutas una por una no cabe (cada una cuesta hasta 3 llamadas de acceso; una institución con criterios y documentos ya agota las 20 de una transacción: medido) | «G: no se cuelgan rutas ajenas…» |
| Paquetes públicos | Sellados como los datos (ver «Paquetes públicos»): `PUBLICACIÓN` con el paquete en `rutas[0]`, bajo su pantalla | «N1…» |
| Autor | `user_role` = exactamente `admin` o `data_operator_N` con N = `operator_index` de su documento de roles | «un operador no puede firmar como administrador» |
| Hora | `timestamp_iso` a ±2 horas del servidor (antes: ±1 día). Es informativo: pantalla, orden y exportaciones usan `updatedAt`, la hora del servidor | «timestamp_iso no se puede antedatar ni posdatar» |

**Lo que sigue siendo forjable (riesgo residual, dicho con exactitud):**

- **Contenido de los paquetes públicos** (A01-04): ver «Paquetes públicos»; se detecta con «Verificar
  publicación», no se impide.
- **Valores de los documentos secundarios** (de `rutas[1]` en adelante: enlaces de un registro, criterios
  de una institución, el registro reemplazado en un cambio de placa): sus claves y valores en `cambios`
  los declara el panel. Del documento principal, en cambio, la pantalla muestra solo lo comprobado
  (`valores`). En un cambio de placa, el «antes» del registro nuevo es el del registro reemplazado y no
  se compara (es una creación).
- **Rutas de la 3.ª en adelante**: solo se comprueba que sean de la misma pantalla, no que se hayan
  escrito; una entrada de Canales puede nombrar un canal ajeno a partir de la tercera ruta, y también
  **paquetes públicos (`published_data/…`) o marcas de publicación pendiente que no se escribieron** (la
  expresión regular las admite al final de la lista; comprobar cada una no cabe en el presupuesto de la
  regla). La pantalla muestra `rutas[0]` (comprobado) junto al nombre.
- **Declarado no comprobado**: lo que la entrada dice de los documentos secundarios y la cuenta de la
  línea `(más campos)` («N campos más») los escribe el navegador; la pantalla y el CSV los muestran
  aparte, como «declarado por el panel, no comprobado». Un operador puede poner ahí claves y valores
  inventados (no puede hacerlos pasar por comprobados).
- **`target` y `details`** son texto libre (por eso «Documento escrito» va al lado).
- **Cierres de sesión, exportaciones y verificaciones** no dejan rastro que las reglas puedan verificar:
  una cuenta puede anotar un cierre o una exportación que no hizo (no puede anotar un ingreso sin haber
  escrito su contraseña en los últimos 5 minutos).
- **Depuración de visitas por la API REST** (Realtime Database): deja la marca permanente por día
  (`visitas/depuraciones/{día}`, quién y cuándo, que las reglas exigen) pero **no** una entrada en la
  Bitácora, que está en otra base (Firestore) y no se puede exigir desde las reglas de Realtime
  Database. La marca es el rastro; la pantalla Visitas la lista («Días depurados»).
- **Hora**: la pantalla, el orden y la exportación usan solo la hora del servidor (`updatedAt`);
  `timestamp_iso` (del navegador, ±2 h) no se muestra.
- Los ingresos fallidos solo quedan en los registros de Identity Platform; cerrar la pestaña no se anota.
- **Reordenar KPI** (subir o bajar uno) escribe dos documentos: el principal queda comprobado y el otro
  (el que cambia de lugar con él) va como «declarado por el panel, no comprobado». Comprobarlo exigiría
  una segunda comparación MapDiff y no cabe en el margen de la regla.
- **Actualización de varios documentos sin cambio en el principal**: una ACTUALIZACIÓN debe cambiar algún
  campo de `rutas[0]` (además de las marcas técnicas), salvo que escriba también otros documentos (por
  ejemplo, editar solo un enlace reescribe el registro igual). En ese caso lo que cambió está en los
  secundarios, que son declarados.

**Caracteres engañosos (4.ª ronda de pruebas).** Una «о» cirílica en una dirección web se ve igual que una
«o» y lleva a otro sitio. Tres capas:

1. **Validación** (`packages/datos/src/caracteres.ts`): direcciones web y correos solo con ASCII visible
   (las direcciones `.gob.gt` no usan nombres de dominio con tildes, IDN); teléfonos: texto corto con
   exactamente lo que admiten las reglas (ASCII visible, vocales con tilde, ñ y «–»), porque las
   instituciones los escriben de muchas formas («2230-5000 ext. 123 al 125», «Tel. 2411-1111»,
   «5555-1234 WhatsApp»); sin ningún número es solo una sugerencia (`avisoTelefono`), no un error. Todo
   texto libre: sin caracteres invisibles ni de control (un BEL o un BOM se rechazan, no se convierten
   en espacio), en NFC, con los separadores de espacio (de no separación, estrecho, ideográfico)
   convertidos en espacios, sin letras o números de ancho completo ni de estilo matemático (Ａ, ０, 𝐀) y
   sin palabras que mezclen latín con cirílico, griego u otro alfabeto parecido, sin palabras enteras en
   otro alfabeto («ЅАТ»: el sitio se escribe con letras latinas) y, si dentro del texto hay algo que parece
   una dirección web (una «Ubicación» con un enlace de mapas), esa dirección solo con ASCII. Los textos en
   español y en idiomas mayas (apóstrofos ' ’ ʼ) pasan; los catálogos de traducción están en la prueba.
2. **Reglas**: los campos de dirección web, correo y teléfono de lo que se publica (canales, directorio y
   sus enlaces, tableros, criterios y documentos de vehículos, fondos, imágenes de sección) exigen
   ASCII visible (`matches('[ -~]*')`; teléfonos con «áéíóúñ–» además); TODO texto (`isOptString`,
   `isReqString` → `sinInvisibles`) se niega con caracteres de control (salvo tabulador y saltos de línea)
   o de formato invisibles (`\p{Cf}` más rangos explícitos: el motor de reglas no clasificaba los
   aislamientos bidi U+2066-2069); los largos de canales, directorio
   y tableros son los del formulario. Medido: un alta del directorio en el peor caso (5 + 5 enlaces de 600
   caracteres, todos los campos llenos) cabe (`bitacora-obligatoria.test.mjs`, «presupuesto»).
3. **Pantalla**: «Ver cambios» y el CSV marcan lo que engaña a la vista: «о [U+043E cirílica]»,
   «[U+200B espacio de ancho cero]», un espacio al principio o al final como «␠». Si antes y después se
   ven iguales, se marca todo carácter fuera de ASCII y se añade «Diferencia en caracteres de apariencia
   idéntica o invisibles». **Y siempre** (5.ª ronda: ninguna lista de parecidos está completa: «꞉» U+A789,
   «ʼ» U+02BC, «‑» U+2011, «I» por «l»), cada lado de un texto que cambió lleva su nota con la posición
   del primer carácter distinto y los caracteres del tramo que cambió con su código
   (`8:00 ⟦posición 2: «:» U+003A dos puntos⟧` → `8꞉00 ⟦posición 2: «꞉» U+A789 · 1 carácter cambiado⟧`;
   un tramo de más de 8 caracteres da su largo y el primero). En pantalla lo distinto va resaltado con
   `<del>`/`<ins>`, subrayado y entre corchetes, en una letra monoespaciada que distingue I/l/1 y O/0. La
   garantía se prueba como propiedad sobre el texto que se lee (pantalla y CSV) con 3 000 pares al azar
   (`test/admin/diferencia-siempre-visible.test.ts`): dos textos distintos nunca se leen igual.

Datos de la semilla (informados, **no corregidos**): 31 espacios estrechos de no separación (U+202F) en
dirección, ubicación y horario de 16 canales y 59 guiones de no separación (U+2011) en `canales.json`
(al guardar un registro, un campo que el formulario solo normalizó —espacios especiales, espacio al
final— se escribe exactamente como estaba: `conservarSinTocar`, así no hay correcciones silenciosas y
re-guardar sin tocar nada da «sin cambios»; para cambiar esos espacios hay que cambiar el texto del
campo); los 98 teléfonos de la semilla pasan la validación
(la prueba los usa como corpus); el teléfono `2207-9400v ext. 1005` del directorio tiene una «v» de
más: es un dato de la CNC, se informa y no se corrige ni se rechaza.

**Guardar sin cambios.** Si lo que se va a guardar es igual a lo guardado (mismo criterio que la
bitácora: `difiereDelGuardado`, sin las marcas técnicas), la capa de datos no escribe nada y responde
con el código `sin-cambios` («No había cambios que guardar…»). Las reglas también rechazan una
actualización de un solo documento sin cambio real. Cuando las reglas rechazan algo, el panel ya no
afirma una causa: dice que la base de datos lo rechazó sin indicar el motivo y cuáles pueden ser.

**Sin conexión.** Un cambio se guarda en una transacción, que no se pone en cola sin red. Si el
navegador sabe que no hay red, no se intenta (`sin-conexion`); como los reintentos de la transacción
vuelven a comprobarlo, un cambio que el panel informó como no guardado no se escribe después al volver
la conexión. Queda un caso que ningún cliente puede resolver: la red se corta justo después de enviar
la confirmación; entonces el panel no sabe si llegó (recargar y revisar).

Valores largos: la pantalla y el CSV muestran 300 caracteres con «…[recortado; N caracteres en total]»;
en «Ver cambios», «Ver el valor completo» despliega el valor entero del documento principal, y la
exportación JSON lleva `valores` completos.

Límites de las reglas (medidos en el emulador, mismo motor): un lote de 100 textos con una sola entrada
pasa; el presupuesto de 1000 expresiones es por solicitud y ese lote está cerca del tope (el panel
guarda los textos en lotes de 100: no subirlo). Concatenar con `+` los trozos de una expresión regular
larga fallaba en la evaluación; va como un solo texto. La regla de la entrada de bitácora tiene un
margen de unas 25–50 expresiones en un alta del directorio (medido añadiendo comparaciones vacías): por
eso lee el documento de roles una vez (`roleDoc()` como parámetro, sin repetir `isAdmin()`/`canManageAny()`),
la pantalla se resuelve con una cadena de condiciones (un mapa literal costaba ~50 expresiones), las
rutas de documento se arman una vez (`let`) y la forma interna de `valores` la exige la regla del
documento, no la de la entrada. Cualquier condición nueva en esa regla debe medirse con
`directorio-canales.integracion.test.ts` antes de darla por buena. Los límites de llamadas en producción (20 por
operación) no se probaron en un proyecto real.

### Altas atómicas

Las llaves foráneas de los hijos (enlaces del directorio, instituciones de riesgo, criterios y documentos
de instituciones vehiculares, institución de un vehículo) usan `existsAfter()`: el padre debe existir
**al terminar** la operación, así que el registro y sus hijos se crean en una sola transacción y nunca
queda un registro a medio crear (antes eran dos fases).

### Reautenticación (cuentas del panel)

Crear, cambiar o quitar documentos de `pia_users_roles` exige además que el token tenga `auth_time` de
hace 5 minutos o menos (`autenticacionReciente()`): la contraseña se escribió hace poco (ingreso o
diálogo «Confirme su contraseña», `apps/admin/src/components/Reautenticar.tsx`). Un token robado o una
pestaña olvidada abierta no basta para cambiar roles.

### Pantalla Bitácora: consultas y costo

Orden por `updatedAt` (hora del servidor) descendente y `__name__`; filtros por `module` (`in`, ≤ 3 claves
por pantalla, la actual y la anterior), `action` (`in`, ≤ 10 por tipo), `user_email` (exacto) y rango de
fechas (días de Guatemala, UTC-6). Costo en lecturas:

| Operación | Lecturas |
| --- | --- |
| Abrir la pantalla / «Cargar entradas anteriores» | 100 por página (1 por entrada) |
| «Contar entradas por tipo» (5 tarjetas) | por tarjeta, 1 por cada 1 000 entradas contadas (mínimo 1); conteos de hasta 500 por consulta (límite de las reglas), el rango se parte si llega al tope; más de ~10 000 entradas por tarjeta muestra «Más de 10 000» |
| Exportar el rango filtrado | 1 por entrada exportada, hasta 5 000 (tope; el aviso dice que hay más) |

La exportación también queda en la bitácora.

## Índices

`firestore.indexes.json` define 7 índices compuestos, todos de `pia_audit_logs` para los filtros de la
pantalla Bitácora: cada combinación no vacía de `module`, `action` y `user_email` (ascendente) seguida de
`updatedAt` y `__name__` descendentes. El resto de consultas del panel usa los índices de un solo campo
que Firestore crea solo; el sitio público no hace consultas (solo `get`). **El emulador no exige
índices**: los 7 no se han verificado en un proyecto real; despliéguelos (`firebase deploy --only
firestore:indexes`) antes de usar los filtros. Si falta uno, Firestore devuelve un error con el enlace
para crearlo: agréguelo al archivo, no lo cree solo en la consola.

## Cómo entran los datos

| Vía                     | Qué escribe                                                                                                                                                                  | Cuándo                                                              | Comando                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Carga inicial (semilla) | Todas las colecciones de contenido a partir de `scripts/firebase/datos-iniciales/*.json`, los 15 paquetes públicos del modelo original y la primera cuenta de administración | Una vez por proyecto; en los emuladores, cuando se quiera reiniciar | `npm run seed -- --reset` (emuladores)                            |
| Cargador de vehículos   | `pia_vehiculos` (un documento por placa) y el paquete `vehiculos_instituciones` con los totales por institución                                                              | Cada vez que la base de vehículos revisada cambie                   | `npm run cargar:vehiculos -- <archivo> --reemplazar` (emuladores) |
| Panel de administración | La colección del módulo, el paquete público correspondiente y una entrada de bitácora                                                                                        | Uso diario                                                          | —                                                                 |
| Migración de textos     | `pia_textos_i18n` y los paquetes `i18n_*` desde las ediciones del modelo anterior                                                                                            | Una vez, si hay ediciones previas                                   | `npm run migrar:textos -- --simular` y luego sin `--simular`      |

Detalles importantes:

- Los scripts **solo escriben en los emuladores** salvo que se les pida a propósito: en la semilla y el
  cargador, con `--project <id> --produccion`; en la migración de textos, con
  `--project <id> --proyecto-real`. Nunca se usan contra `pia-portal-integridad`.
- La semilla escribe primero las colecciones padre y después las hijas, por la regla `exists()`.
- `datos-iniciales/vehiculos-demo.json` **no es la flota real** (150 filas que quedan en 30 placas
  únicas): antes de abrir el sitio hay que reemplazarla con la base revisada usando el cargador con
  `--reemplazar`.
- El cargador recibe la exportación pública de la base de vehículos (un objeto JSON con `generado`,
  `instituciones`, `vehiculos` y `excluidos`), escribe solo los campos públicos y **no recorta nada**: un
  valor más largo de lo que permiten las reglas deja la fila fuera y se cuenta en el resumen.
- Volver a correr la semilla o el cargador sobrescribe los mismos documentos (son idempotentes).

### Cargar datos en un proyecto real

1. Haga una exportación previa si el proyecto ya tiene datos (ver «Copias de seguridad»).
2. Obtenga credenciales con una cuenta autorizada, guardadas **fuera del repositorio** (por ejemplo
   `gcloud auth application-default login`), y quite las variables de emulador
   (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`).
3. Contenido y primera cuenta de administración:
   `npx tsx scripts/firebase/seed.mjs --project <id> --produccion`. El encabezado del script describe lo
   que necesita; la creación de la primera cuenta está documentada en [`docs/admin-next.md`](admin-next.md).
4. Flota:

   ```bash
   npx tsx scripts/firebase/cargar-vehiculos.mjs <vehiculos_publicos.json> --project <id> --produccion --reemplazar
   ```

5. Revise el sitio: una placa conocida, una placa `M`/`MO` y una placa inexistente.

## Tamaños y cuotas (plan gratuito Spark)

| Límite                                                                    | Valor                                                                                                             | Efecto en el portal                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lecturas de Firestore por día                                             | 50 000 (plan gratuito, según Google; verifíquelo en la página de precios)                                         | Cada página pública lee unos pocos paquetes (con caché de 60 s en el navegador) y cada búsqueda de placa 1 lectura (2 para `M`/`MO`). Al agotarse, **el sitio deja de mostrar datos hasta el reinicio diario** (hallazgo A10-01). Peor caso por pestaña en [`docs/traducciones.md`](traducciones.md). |
| Escrituras y borrados por día                                             | Tienen su propio tope diario en el plan gratuito (verifique el valor vigente en la página de precios de Firebase) | Una carga completa de la flota con `--reemplazar` borra y vuelve a escribir un documento por vehículo (la flota real de la base revisada tiene 4 612 vehículos publicables); no la repita varias veces el mismo día.                                                                                  |
| Tamaño de un documento                                                    | 1 MiB (límite de Firestore)                                                                                       | Por eso el `payload` de un paquete está limitado a 900 000 caracteres en las reglas.                                                                                                                                                                                                                  |
| Elementos por listado                                                     | 500 (reglas)                                                                                                      | El panel pagina.                                                                                                                                                                                                                                                                                      |
| Copias de seguridad, recuperación a un momento determinado, exportaciones | Requieren plan de pago (Blaze)                                                                                    | Ver abajo.                                                                                                                                                                                                                                                                                            |

## Copias de seguridad

- **Recomendado en producción** (requiere plan Blaze): recuperación a un momento determinado (PITR) y
  copias programadas diarias con retención de 7 a 14 días (consola → Firestore → Recuperación ante
  desastres).
- Antes de cada carga masiva de vehículos o de una migración:

  ```bash
  gcloud firestore export gs://<bucket-de-respaldos>/$(date +%Y%m%d-%H%M) --project <id>
  ```

  y, para restaurar: `gcloud firestore import gs://<bucket-de-respaldos>/<carpeta> --project <id>`.

- Sin plan de pago: el contenido inicial está en `scripts/firebase/datos-iniciales/` y la flota en la
  exportación de la base de vehículos, pero **los cambios hechos en el panel no tienen respaldo**. El
  tablero del panel tiene el botón «Exportar todo (.json)»; úselo con regularidad
  si el proyecto queda en el plan gratuito. Es una copia de consulta: este repositorio no incluye un
  procedimiento probado para restaurar desde ese archivo.
- Qué lleva «Exportar todo» (`CONJUNTOS_EXPORTACION` en `packages/datos/src/admin/conjuntos.ts`): cada
  conjunto que la cuenta puede leer — contenido de las páginas, vehículos e instituciones, visibilidad,
  KPIs e imágenes, guía multilingüe, textos heredados (`pia_site_texts`), **todas las ediciones de
  «Textos e idiomas» (`pia_textos_i18n`)** y, solo si exporta un administrador, **las cuentas del panel**
  (`pia_users_roles`: correo, rol, módulos, estado). Quedan fuera a propósito los paquetes públicos
  (`published_data`, se regeneran con «Republicar todo») y la bitácora (`pia_audit_logs`). La prueba
  `packages/datos/test/admin/respaldo-completo.test.ts` falla si se abre la escritura de una colección
  en `firestore.rules` y no se agrega al respaldo (o a la lista de exclusiones con su motivo).

Las visitas (Realtime Database) tienen límites y costos propios: 1 GB guardado y 10 GB descargados al mes
en el plan gratuito. Ver [`auditoria-de-visitas.md`](auditoria-de-visitas.md#costos-y-límites).

## Qué no hay en esta base

- Ningún número de chasis ni de motor, ningún nombre de persona de las fuentes de vehículos
  (responsables, pilotos), ninguna contraseña.
- Ningún archivo binario: no se usa Cloud Storage. Las imágenes se eligen por ruta del sitio o URL
  `https://`.
- Ninguna Cloud Function: toda la lógica vive en el navegador y en las reglas.

# Portal de Integridad Activa (PIA) — rama Firebase

Portal público de la Comisión Nacional contra la Corrupción (CNC) de Guatemala y su panel de
administración. Esta rama funciona **sin servidor propio**: es un sitio estático publicado en
Firebase Hosting que lee y escribe en Cloud Firestore, con acceso al panel por Firebase
Authentication (correo y contraseña).

Existe otra rama, autoalojada (Express + PostgreSQL en un servidor del CNC), con las mismas páginas
públicas y el mismo modelo de datos; solo cambian la capa de acceso a datos, el inicio de sesión y el
despliegue.

## Qué es y qué módulos tiene

| Página | Ruta | Contenido |
|---|---|---|
| Portada | `/` | Presentación del PIA, métricas y accesos a los módulos |
| Canales por la Integridad | `/canales-por-la-integridad/` | Canales de denuncia por institución |
| Directorio: Acceso al Ejecutivo | `/directorio/` | Autoridades y enlaces de información pública |
| Tu Gobierno en Números | `/gobierno_en_numeros/` | Tableros de datos de gobierno |
| Riesgo en la Mira | `/riesgo/` | Evaluación de riesgos por ciclo e institución |
| Transparencia Vehicular | `/vehiculos/` | Consulta de un vehículo del Organismo Ejecutivo por placa exacta |
| Panel de administración | `/admin/` | Edición de los módulos, textos, visibilidad de páginas, usuarios y bitácora |

Cada página puede ocultarse desde el panel (*Visibilidad de páginas*). En los datos iniciales,
Transparencia Vehicular está **oculta** (`pages_visibility.json`): quien entra a `/vehiculos/` vuelve a
la portada hasta que un administrador la active.

## Arquitectura de esta rama

```mermaid
flowchart LR
  V[Visitante] -->|HTML, JS, imágenes| H[Firebase Hosting<br/>dist/]
  V -->|get published_data/clave<br/>get pia_vehiculos/veh_PLACA| F[(Cloud Firestore<br/>default)]
  O[Operador] -->|/admin/| H
  O -->|correo y contraseña| A[Firebase Authentication]
  O -->|lecturas y escrituras<br/>según pia_users_roles/uid| F
  R[firestore.rules] -.protege.- F
```

- **Sin servidor:** no hay Cloud Functions, Storage ni APIs de pago; todo cabe en el plan gratuito.
- **Páginas públicas:** usan solo `js/pia-data.js` (`window.PIA_DATA`). Ese script carga bajo
  demanda `js/firebase/app.js`, el único archivo que importa el SDK de Firebase (desde la CDN de
  gstatic). Los paquetes leídos se guardan 5 minutos en memoria y en `sessionStorage`.
- **Panel de administración:** conserva sus pantallas originales, que llaman a rutas `/api/...`. Esas
  llamadas no salen a la red: las atiende un adaptador dentro del navegador
  (`admin/js/api-local/`) que lee y escribe Firestore con la sesión del operador.
- **Emuladores:** cuando la página se sirve desde `localhost`, `127.0.0.1` o `[::1]`, el SDK se
  conecta a los emuladores locales en lugar del proyecto real.

## Estructura del repositorio

```
index.html, 404.html, favicon.ico     Portada y página de error
canales-por-la-integridad/, directorio/, gobierno_en_numeros/, riesgo/, vehiculos/
                                      Una página (index.html) por módulo
admin/                                Panel de administración (index.html, css/, js/)
  js/api-local/                       Adaptador que responde las llamadas /api/... contra Firestore
  js/catalogs/                        Catálogos de textos originales de las páginas
js/
  pia-data.js                         Acceso a datos de las páginas públicas (script clásico)
  firebase/config.js                  Configuración web de Firebase (la única que hay que cambiar)
  firebase/app.js                     Inicialización del SDK, emuladores, lecturas públicas
  firebase/model.js                   Colecciones, conversión JSON <-> documentos, paquetes públicos
  pia-*.js                            Textos, idiomas y configuración visual de las páginas
img/                                  Imágenes del sitio
firestore.rules, firestore.indexes.json
firebase.json, .firebaserc            Hosting (carpeta dist/), emuladores, proyecto por defecto demo-pia
scripts/
  firebase/build.mjs                  Copia a dist/ solo los archivos permitidos
  firebase/seed.mjs                   Carga inicial de Firestore y primera cuenta de administración
  firebase/seed.config.example.json   Ejemplo de la cuenta de administración (solo emuladores)
  firebase/datos-iniciales/           JSON de la carga inicial (no se publican; ver su README)
  lint.mjs                            Revisión de sintaxis de todo el JavaScript
tests/
  unit/                               Pruebas unitarias (node:test)
  rules/                              Pruebas de firestore.rules contra el emulador
.github/workflows/                    CI, despliegue a pruebas, vista previa y producción (docs/pipeline.md)
```

## Modelo de datos

Hay dos capas en la misma base `(default)`:

1. **28 colecciones `pia_*`** (instituciones, enlaces, criterios, documentos, vehículos, métricas,
   textos, KPIs, fondos, guía multilingüe, roles, bitácora, etc.; la lista está en
   `COLLECTIONS` de `js/firebase/model.js`). Son la fuente de verdad y solo las usa el panel de
   administración. Ninguna se puede leer de forma anónima.
2. **Paquetes públicos `published_data/{clave}`** (15 documentos: `portal`, `canales`, `directorio`,
   `tableros`, `riesgo`, `vehiculos_instituciones`, `ui_config`, `canales_settings`,
   `pages_visibility`, `texts_*` y `multilingual`). Cada uno es el contenido completo que necesita
   una página, ya armado. El panel lo regenera después de cada cambio; si falla, muestra
   *Reintentar publicación*, y el Dashboard tiene *Republicar datos públicos*.

Los vehículos son la excepción: **un documento por placa** en `pia_vehiculos/veh_{PLACA}` (placa
canónica, p. ej. `veh_O-123ABC`), y el público solo puede pedir ese documento por su identificador
exacto (`get`), nunca listar la colección.

Por qué así:

- **Costo:** Firestore cobra (y limita en el plan gratuito) por documento leído. Una página lee 1
  documento por módulo en lugar de cientos de filas relacionales, y una búsqueda de placa es 1 lectura.
- **Protección de la flota:** como no se puede listar `pia_vehiculos` sin permiso, nadie puede
  descargar la flota completa ni agotar la cuota recorriéndola. Chasis y motor no forman parte de los
  datos públicos.

## Seguridad

- `firestore.rules` es la barrera real; lo que el panel oculte es solo comodidad. Deniega todo por
  defecto y valida forma, tipos y tamaño de cada documento.
- **Roles:** el documento `pia_users_roles/{uid}` de cada cuenta define `role` (`admin` o
  `data_operator`), `status` (`active`/`inactive`) y `modules` (lista vacía = todos). Una cuenta sin
  ese documento, o desactivada, no tiene acceso aunque exista en Authentication. Las reglas no
  contienen correos.
- **Módulos:** un `data_operator` solo escribe en los módulos de su lista; usuarios y bitácora son de
  administradores.
- **Bitácora:** cada cambio del panel agrega una entrada en `pia_audit_logs` con el correo de quien lo
  hizo. Las reglas solo permiten crear entradas: nadie puede editarlas ni borrarlas.
- **Sesión:** dura mientras la pestaña esté abierta y se cierra tras 30 minutos de inactividad.
- La configuración web de `js/firebase/config.js` es pública por diseño (viaja a todo visitante); la
  seguridad no depende de ocultarla.
- Las pruebas de `tests/rules/` comprueban estas reglas contra el emulador
  (`npm run test:rules:local` con los emuladores ya abiertos).
- Auditoría OWASP Top 10:2025, escáneres de Fluid Attacks y lista de ajustes de consola de Firebase:
  `docs/seguridad/`.

## Desarrollo local

Requisitos: **Node.js 20 o superior** y **Java 21** (los emuladores de `firebase-tools` 15 lo
necesitan; la versión 16 exige Java 25, por eso está fijada la 15). No hace falta cuenta de Google:
el proyecto `demo-pia` solo existe en los emuladores.

```bash
npm install
npm run emulators            # compila dist/ y arranca Hosting, Firestore y Authentication locales
# en otra terminal:
npm run seed                 # carga datos-iniciales/ y crea la cuenta de administración de prueba
npm run seed -- --reset      # igual, vaciando antes Firestore y Authentication del emulador
```

| Servicio | URL |
|---|---|
| Sitio | http://127.0.0.1:5050/ |
| Panel | http://127.0.0.1:5050/admin/ |
| Interfaz de los emuladores | http://127.0.0.1:4000/ |
| Firestore / Authentication | 127.0.0.1:8085 / 127.0.0.1:9099 |

**Cuenta de prueba:** la primera vez, `npm run seed` copia `scripts/firebase/seed.config.example.json`
a `scripts/firebase/seed.config.json` (ignorado por git); el correo y la contraseña de la cuenta de
administración de los emuladores están en ese archivo. Esos valores solo sirven en los emuladores.

Los emuladores sirven `dist/`: después de cambiar una página hay que volver a correr
`npm run build` (o reiniciar `npm run emulators`).

Pruebas y revisión:

```bash
npm run lint         # sintaxis de todo el JavaScript + ESLint sobre firestore.rules
npm run test:unit    # pruebas unitarias (normalización de placas)
npm run test:rules   # pruebas de las reglas (arranca y detiene sus propios emuladores)
npm test             # test:unit + test:rules
npm run build        # genera dist/
```

`.github/workflows/ci.yml` corre lint y tipos, pruebas unitarias, la compilación de publicación de
ambas aplicaciones (con su revisión de CSP y sin emuladores), las pruebas de reglas y, contra
emuladores limpios, la integración y Playwright (`npm run test:ci:emulador`, con los vehículos de
prueba de `tests/fixtures/`). El despliegue automático a pruebas (`pia-dev-6ffaa`) y el de producción
(preparado, inactivo) están descritos en [docs/pipeline.md](docs/pipeline.md).

## Despliegue a un proyecto real

1. **Crear el proyecto** en https://console.firebase.google.com con una **cuenta institucional del
   CNC** (no una cuenta personal). Desarrollo y producción son proyectos separados.
2. **Authentication:** *Comenzar* → *Método de acceso* → habilitar **Correo electrónico/contraseña**
   (sin el enlace por correo). **No** desactive la creación de cuentas (*Configuración* → *Acciones
   del usuario*): el panel crea las cuentas de los operadores desde el navegador con esa misma
   función. Una cuenta que alguien registre por su cuenta no obtiene ningún acceso, porque no tiene
   documento en `pia_users_roles`.
3. **Firestore:** crear la base `(default)` en edición **Standard**, en modo producción, en la región
   elegida (p. ej. `us-east1`). La región no se puede cambiar después.
4. **App web:** *Configuración del proyecto* → *Tus apps* → registrar una app web y copiar su
   configuración (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`,
   `appId`) en `js/firebase/config.js`, reemplazando los valores `demo-`.
5. **Seleccionar el proyecto** en la CLI:
   ```bash
   npx firebase login
   npx firebase use --add        # elegir el proyecto y darle un alias, p. ej. produccion
   ```
6. **Compilar y desplegar** reglas, índices y sitio:
   ```bash
   npm run deploy -- --project <id>     # = npm run build && firebase deploy --only hosting,firestore
   ```
7. **Carga inicial y primer administrador.** Escriba en `scripts/firebase/seed.config.json` el correo
   institucional y una contraseña inicial de la primera cuenta de administración (el script rechaza la
   cuenta de ejemplo y correos `.test`). La carga usa el SDK de administración, que necesita una
   credencial de cuenta de servicio:
   - Consola → *Configuración del proyecto* → *Cuentas de servicio* → *Generar nueva clave privada*.
   - Guarde el archivo **fuera del repositorio**. Nunca lo suba a git ni lo comparta; bórrelo (y
     revoque la clave en la consola de Google Cloud) cuando termine.
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=/ruta/fuera/del/repo/clave.json \
     node scripts/firebase/seed.mjs --project <id> --produccion
   ```
   (`npm run seed` no sirve aquí: apunta siempre a los emuladores.) El script carga
   `scripts/firebase/datos-iniciales/`, crea la cuenta en Authentication y su documento de rol
   `admin`. Volver a correrlo sobrescribe los mismos documentos, incluidos los cambios hechos desde
   el panel.
   **Antes de abrir el sitio al público, sustituya los vehículos de demostración** por la base
   revisada (ver `scripts/firebase/datos-iniciales/README.md`).
8. Entre a `https://<id>.web.app/admin/` con esa cuenta y **cambie la contraseña** desde la barra
   superior. Después borre la contraseña de `seed.config.json`.

## Administración de usuarios

Desde *Usuarios y Permisos* un administrador puede:

- **Crear** una cuenta: correo, nombre, contraseña inicial (6 caracteres o más), rol y módulos.
- **Desactivar / activar**: impide entrar y escribir sin perder la configuración.
- **Restablecer contraseña**: envía el correo de restablecimiento de Firebase (el administrador no
  fija contraseñas ajenas). Cada persona también puede pedirlo en la pantalla de acceso o cambiar su
  contraseña desde la barra superior.
- **Quitar del panel**: borra el documento de rol; la cuenta pierde todo acceso.

**Eliminar la cuenta de acceso** (el usuario de Authentication) solo se puede hacer en la consola de
Firebase: *Authentication* → *Usuarios*. Si se quita a alguien del panel y luego se quiere volver a
crear con el mismo correo, primero hay que borrar su usuario en la consola.

## Límites de esta versión

- Sin contador de visitas.
- Sin carga de imágenes: los fondos se eligen por ruta (`/img/...`) o URL `https://`.
- Sin lectura de placas por IA (Gemini) ni asistente virtual Lupita. El lector de placas de
  Transparencia Vehicular usa solo reconocimiento local en el navegador (Tesseract.js). Las
  colecciones `pia_chatbot_*` se conservan con `enabled: false`.
- Sin listado de la flota por institución: la consulta pública es solo por placa exacta.
- La desactivación de un usuario que tiene la sesión abierta surte efecto en su siguiente escritura
  (las reglas revisan el rol en cada operación), no al instante en su pantalla.
- Sin editor de JSON crudo ni herramientas de migración: los datos se editan registro por registro;
  el Dashboard permite exportar un respaldo `.json`.

## Cuota gratuita

El plan gratuito de Firestore permite **50,000 lecturas y 20,000 escrituras por día**. Lecturas
aproximadas:

- Una página abierta en frío: **3 a 6 lecturas** (sus paquetes `published_data`); al navegar entre
  páginas en los 5 minutos siguientes se reutiliza la caché.
- Una búsqueda de placa: **1 lectura** (repetir la misma placa en la misma página no vuelve a leer).
- El panel de administración lee bastante más (listados de hasta 500 documentos por página).

Si se agota la cuota, Firestore rechaza las operaciones y el sitio deja de mostrar datos hasta el
reinicio diario de la cuota. En el plan gratuito no se cobra nada.

## Pendientes conocidos

- Definir con el CNC si los datos de gobierno pueden alojarse en Google, quién es dueño de la
  facturación y si Firebase es la solución final o un puente hasta tener servidor.
- Reemplazar los vehículos de demostración por la base revisada.
- `npm run seed` define variables de entorno con sintaxis de shell Unix; en Windows hay que usar
  WSL o Git Bash.
- Las imágenes de `img/` pesan unos 40 MB en total (varias de 2–3 MB); conviene optimizarlas.

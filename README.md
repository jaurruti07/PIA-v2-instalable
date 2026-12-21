# Portal de Integridad Activa (PIA) — rama Firebase

Portal público de la Comisión Nacional contra la Corrupción (CNC) de Guatemala y su panel de
administración. Esta rama funciona **sin servidor propio**: dos sitios estáticos (Next.js con
exportación estática) publicados en Firebase Hosting, que leen y escriben en Cloud Firestore; el
panel se usa con Firebase Authentication (correo y contraseña).

Está prevista otra rama, autoalojada (Express + PostgreSQL en un servidor del CNC), con las mismas
páginas públicas y el mismo modelo de datos; solo cambiarán la capa de acceso a datos, el inicio de
sesión y el despliegue. **Esa rama todavía no está construida** (ver
[`docs/despliegue-autoalojado.md`](docs/despliegue-autoalojado.md)).

Reglas de código y cómo se hacen cumplir: [`docs/convenciones.md`](docs/convenciones.md). Resumen para
agentes de programación: [`AGENTS.md`](AGENTS.md).

## Documentación

| Documento | Para quién | Contenido |
|---|---|---|
| [`docs/opciones-de-hospedaje.md`](docs/opciones-de-hospedaje.md) | Dirección y TI del CNC | Firebase o servidor propio: costo, operación, seguridad, residencia de datos y recomendación |
| [`docs/checklist-cnc-ti.md`](docs/checklist-cnc-ti.md) | TI del CNC | Tareas para poner el portal en producción, por fases |
| [`docs/pipeline.md`](docs/pipeline.md) | TI del CNC | Despliegue manual en Firebase y guía para montar el pipeline de CI/CD |
| [`docs/ejemplos/github-actions/`](docs/ejemplos/github-actions/LEEME.md) | TI del CNC | Flujos de GitHub Actions de ejemplo (inactivos) |
| [`docs/despliegue-autoalojado.md`](docs/despliegue-autoalojado.md) | TI del CNC | Arquitectura objetivo y preparación del servidor propio (rama pendiente) |
| [`docs/base-de-datos-firebase.md`](docs/base-de-datos-firebase.md) | TI y desarrollo | Colecciones de Firestore, paquetes públicos, roles, cuotas, carga de datos y respaldos |
| [`docs/auditoria-de-visitas.md`](docs/auditoria-de-visitas.md) | CNC, TI y desarrollo | Auditoría de visitas del sitio público (Realtime Database): qué se registra, placas con intención de denuncia, quién lo lee, costos y configuración |
| [`docs/google-analytics.md`](docs/google-analytics.md) | CNC, TI y desarrollo | Google Analytics 4 del sitio público (con consentimiento, sin placas): qué mide, CSP, ID por entorno, cómo crear la propiedad de producción, dar acceso, leerlo y por qué no coincide con «Visitas» |
| [`docs/checklist-entrega.md`](docs/checklist-entrega.md) | CNC y equipo desarrollador | Entregables del proyecto y su estado |
| [`docs/alta-de-usuarios.md`](docs/alta-de-usuarios.md) | Administración, TI y seguridad | Alta de usuarios desde el panel (función `crearUsuario`): uso, diseño, modelo de amenazas, despliegue y costo |
| [`docs/admin-next.md`](docs/admin-next.md) | Desarrollo y administración | Panel de administración: sesión, cuentas, permisos, despliegue |
| [`docs/migracion-next.md`](docs/migracion-next.md) | Desarrollo | Sitio público: estructura, entornos, acceso a datos, idiomas |
| [`docs/traducciones.md`](docs/traducciones.md) | Personal de contenido | Textos e idiomas: edición en el panel, Excel, estados |
| [`docs/convenciones.md`](docs/convenciones.md) | Desarrollo | Reglas de código y cómo se revisan |
| [`docs/seguridad/`](docs/seguridad/owasp-top10.md) | TI y seguridad | Auditoría OWASP Top 10, escáneres de Fluid Attacks, ajustes de consola |

## Qué contiene

| Sitio | Rutas | Contenido |
|---|---|---|
| Público (`apps/publico`) | `/<idioma>/` (es, en y seis idiomas mayas) | Portada, Canales por la Integridad, Directorio: Acceso al Ejecutivo, Tu Gobierno en Números, Riesgo en la Mira y Transparencia Vehicular (consulta por placa exacta) |
| Panel (`apps/admin`) | sitio aparte, solo en español | Edición de los módulos, textos e idiomas, visibilidad de páginas, usuarios y bitácora |

Cada página pública puede ocultarse desde el panel (*Visibilidad de páginas*). En los datos iniciales
Transparencia Vehicular está **visible** (como en el sitio de la CNC desde el 18 de diciembre de 2026).

El sitio público incluye además, como el sitio de la CNC: un **recorrido guiado** por página (botón
flotante abajo a la izquierda; se abre solo en la primera visita) y la **aplicación instalable** (PWA:
botón «Instalar aplicación PIA» en la portada y el pie, manifiesto, íconos, service worker y página «Sin
conexión»). Detalle en `docs/migracion-next.md` («Recorrido guiado» y «Aplicación instalable»).

## Arquitectura

```mermaid
flowchart LR
  V[Visitante] -->|HTML, JS, imágenes| HP[Hosting: dist/publico]
  V -->|get published_data/clave<br/>get pia_vehiculos/veh_PLACA| F[(Cloud Firestore<br/>default)]
  O[Operador] --> HA[Hosting: dist-admin]
  O -->|correo y contraseña| A[Firebase Authentication]
  O -->|lecturas y escrituras<br/>según pia_users_roles/uid| F
  R[firestore.rules] -.protege.- F
```

- **Sin servidor:** no hay Cloud Functions, Storage ni APIs de pago; todo cabe en el plan gratuito.
- **Acceso a datos en un solo lugar:** las pantallas solo llaman a `datos()` de `src/lib/datos.ts` de
  cada app; ese archivo es el único que conoce Firebase (`@pia/datos/firebase`). La rama autoalojada
  reemplaza esa capa.
- **Emuladores:** con `--entorno emulador` las apps se conectan a los emuladores locales.

## Estructura del repositorio

```
apps/publico/               Sitio público (Next.js, exportación estática → dist/publico)
  messages/<idioma>/        Catálogos de textos (next-intl)
  recursos/                 Imágenes originales y favicon (se optimizan y copian al compilar)
  scripts/                  compilar.mjs, entorno.mjs, csp.mjs, postbuild.mjs…
apps/admin/                 Panel de administración (Next.js, exportación estática → dist-admin)
packages/datos/             @pia/datos: tipos, reglas de placa, validación, caché, PortalData (lectura)
                            y AdminData (escritura, @pia/datos/admin) con su implementación Firebase
firestore.rules, firestore.indexes.json
firebase.json, .firebaserc  Hosting (destinos publico y admin), emuladores, proyectos
scripts/firebase/           seed.mjs, cargar-vehiculos.mjs, verificar-semilla.mjs, entornos/<entorno>.config.js,
                            datos-iniciales/ (JSON de la carga inicial; ver su README)
scripts/ci/, scripts/admin/ Revisión de la compilación, pruebas de CI, catálogos generados del panel
tests/unit/                 Pruebas de la CSP compilada (node:test)
tests/rules/                Pruebas de firestore.rules contra el emulador
tests/e2e/                  Playwright contra los emuladores y la compilación
docs/                       Guías (ver «Documentación»); docs/ejemplos/github-actions/: flujos de CI/CD de ejemplo
```

## Modelo de datos

Una base `(default)` con dos capas:

1. **Colecciones `pia_*`** (instituciones, enlaces, criterios, documentos, vehículos, métricas,
   textos, KPIs, fondos, guía multilingüe, roles, bitácora…; lista en `COLECCIONES` de
   `packages/datos/src/admin/constantes.ts`). Son la fuente de verdad, solo las usa el panel y ninguna
   se lee de forma anónima. `firestore.rules` declara 29: 25 en `COLECCIONES`, `pia_textos_i18n`
   (pantalla «Textos e idiomas») y 3 que solo existen en las reglas y nada escribe
   (`pia_chatbot_conversations`, `pia_page_visits`, `pia_page_visit_events`).
   La auditoría de visitas no está en Firestore: usa Realtime Database, aparte
   ([`docs/auditoria-de-visitas.md`](docs/auditoria-de-visitas.md)).
2. **Paquetes públicos `published_data/{clave}`**: el contenido completo que necesita una página, ya
   armado. El panel los regenera después de cada cambio.

Los vehículos son la excepción: **un documento por placa** (`pia_vehiculos/veh_{PLACA}`), que el
público solo puede pedir por su identificador exacto (`get`), nunca listar. Así una búsqueda es una
lectura y nadie puede descargar la flota. Chasis y motor nunca son públicos.

## Seguridad

- `firestore.rules` es la barrera real: deniega todo por defecto y valida forma, tipos y tamaño.
- **Roles:** `pia_users_roles/{uid}` define `role` (`admin` o `data_operator`), `status` y `modules`.
  Una cuenta sin ese documento, o desactivada, no tiene acceso. Las reglas no contienen correos.
- **Bitácora:** cada cambio del panel agrega una entrada en `pia_audit_logs`; nadie puede editarlas
  ni borrarlas.
- **CSP estricta** por página (calculada al compilar), sin estilos ni scripts en línea.
- **Service worker** del sitio público solo para el cascarón estático: nunca guarda HTML, ni respuestas
  de Firestore u otros orígenes; el panel no lo lleva (ver `docs/seguridad/owasp-top10.md`, A08).
- Auditoría OWASP Top 10, escáneres de Fluid Attacks y ajustes de consola: `docs/seguridad/`.

## Desarrollo local

Requisitos: **Node.js 22** (`.nvmrc`; `engines` admite también 24, sin probar) y **Java 21** para los
emuladores de `firebase-tools` 15. No hace falta cuenta de Google: el proyecto `demo-pia` solo existe en
los emuladores.

```bash
npm install
npm run emulators                    # compila ambas apps (--entorno emulador) y arranca los emuladores
# en otra terminal:
npm run seed -- --reset              # carga datos-iniciales/ y la cuenta de administración de prueba
npm run cargar:vehiculos -- <vehiculos_publicos.json> --reemplazar   # flota (opcional)
npm run dev:publico                  # http://127.0.0.1:3100
npm run dev:admin                    # http://127.0.0.1:3300
```

| Servicio | Dirección |
|---|---|
| Sitio público compilado (Hosting) | http://127.0.0.1:5050/ |
| Interfaz de los emuladores | http://127.0.0.1:4000/ |
| Firestore / Authentication | 127.0.0.1:8085 / 127.0.0.1:9099 |

**Cuenta de prueba:** la primera vez, `npm run seed` copia `scripts/firebase/seed.config.example.json`
a `scripts/firebase/seed.config.json` (ignorado por git). Esos valores solo sirven en los emuladores.

### Revisión y pruebas

```bash
npm run lint                 # ESLint (configuración única) + tsc en cada espacio de trabajo
npm run knip                 # archivos, exportaciones y dependencias sin uso (debe dar 0)
npm run format:check         # Prettier (informativo: el código aún no se reformateó en bloque)
npm run test:unit            # CSP compilada + Vitest de @pia/datos
npm run test:rules           # reglas (arranca sus propios emuladores; no correr con los emuladores arriba)
npm run test:rules:local     # reglas contra los emuladores ya abiertos
npm run test:emulador        # integración de AdminData contra los emuladores
npm run test:e2e             # compila ambas apps y corre Playwright
npm run verificar:semilla    # el emulador debe ser igual a la semilla
```

No corra dos compilaciones o dos `test:e2e` a la vez: comparten `dist/publico`, `dist-admin` y el
emulador.

El repositorio no ejecuta flujos de CI/CD: el pipeline lo monta y opera el equipo de TI del CNC. Qué
debe correr y en qué orden (lint, knip, `npm audit --omit=dev`, unitarias, compilación de publicación
con su revisión de CSP, reglas y, contra emuladores limpios, integración y Playwright) está en
[`docs/pipeline.md`](docs/pipeline.md), con ejemplos para GitHub Actions en
[`docs/ejemplos/github-actions/`](docs/ejemplos/github-actions/LEEME.md).

## Despliegue

- Pruebas del equipo desarrollador (`pia-dev-6ffaa`): `npm run deploy:dev` compila ambas apps con
  `--entorno dev` y despliega Hosting (destinos `publico` y `admin`) y Firestore (reglas e índices).
- Cualquier otro proyecto: despliegue manual paso a paso en [`docs/pipeline.md`](docs/pipeline.md).
  Producción debe ser un proyecto nuevo bajo una **cuenta institucional del CNC**, con su
  `scripts/firebase/entornos/<entorno>.config.js` y sus destinos en `.firebaserc`. Ajustes de consola:
  [`docs/seguridad/configuracion-firebase.md`](docs/seguridad/configuracion-firebase.md); lista de
  tareas: [`docs/checklist-cnc-ti.md`](docs/checklist-cnc-ti.md).
- La carga inicial de un proyecto real usa `npx tsx scripts/firebase/seed.mjs --project <id> --produccion`
  con una credencial de cuenta de servicio guardada **fuera del repositorio** (ver el encabezado del
  script). Antes de abrir el sitio, reemplace los vehículos de demostración por la base revisada.

## Límites de esta versión

- Sin carga de imágenes: los fondos se eligen por ruta o URL `https://`.
- Sin lectura de placas por IA (Gemini) ni asistente Lupita: el lector de placas usa solo Tesseract.js
  en el navegador.
- Sin listado de la flota: la consulta pública es solo por placa exacta.
- Desactivar a un usuario con la sesión abierta surte efecto en su siguiente escritura.
- `npm run seed` y otros scripts usan variables de entorno con sintaxis de shell Unix (en Windows,
  WSL o Git Bash).

## Pendientes conocidos

- Definir con el CNC si los datos de gobierno pueden alojarse en Google, quién es dueño de la
  facturación y si Firebase es la solución final o un puente hasta tener servidor.
- Reemplazar los vehículos de demostración por la base revisada.
- Las imágenes originales de `apps/publico/recursos/img/` pesan unos 37 MB (la compilación publica
  versiones WebP optimizadas).

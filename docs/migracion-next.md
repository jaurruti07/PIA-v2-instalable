# Migración del sitio público a Next.js

Estado al 18 de diciembre de 2026: las **seis** páginas públicas están migradas (portada, vehículos,
directorio, gobierno en números, riesgo y canales; `migrada: true` en `src/lib/rutas.ts`). El sitio
heredado (`index.html`, `directorio/`…, `js/`, `admin/`) ya se borró del repositorio: Firebase Hosting
publica `dist/publico` (este sitio) y `dist-admin` (el panel nuevo, que se construye aparte en
`apps/admin`). Las menciones al «heredado» que quedan abajo son referencias históricas.

Este documento es la guía de convenciones del sitio nuevo (y de cómo migrar o agregar una página).

## Estructura

```
packages/datos/            @pia/datos: tipos, reglas de placa, validación, caché y acceso a datos
  src/tipos.ts             claves de paquetes, páginas, tipos de Vehiculo / institución / ui_config
  src/placa.ts             normalizePlate, plateCandidates, vehicleDocId (única fuente en TS)
  src/vehiculos.ts         criterios, semáforo, filtros / orden / paginación del catálogo
  src/validacion.ts        coerce* : todo dato de Firestore pasa por aquí antes de llegar a la UI
  src/seguridad.ts         safeHref, safeImageUrl, isExternalHref, sanitizeIconClass
  src/ocr-placa.ts         candidatos de placa a partir del texto del OCR
  src/portal-data.ts       interfaz PortalData (la única que usan las páginas)
  src/portal.ts            métricas de la portada (paquete `portal`) y distancia del carrusel circular
  src/guia-multilingue.ts  guía por voz del portal (`multilingual.portal`) sobre los textos por defecto
  src/textos-editables.ts  reglas de texts_* + diccionario multilingüe (resolverTexto)
  src/cache.ts             createPortalData: caché por TTL, deduplicación, tiempo límite
  src/firebase/            PortalBackend de Firestore (lite) + port del antiguo js/firebase/model.js
  src/admin/               escritura del panel y conversiones a documentos (semilla, carga de vehículos)
  test/                    Vitest (paridad con salidas congeladas del modelo heredado: oraculo-heredado.ts)
apps/publico/              sitio público Next (exportación estática)
  messages/<idioma>/<espacio>.json   catálogos de textos
  scripts/                 compilar.mjs (entorno + next), entorno.mjs, csp.mjs, postbuild.mjs (CSP,
                           puentes), sincronizar-recursos.mjs y optimizar-imagenes.mjs (WebP, tesseract)
  recursos/                img/ y favicon.ico de origen (se copian u optimizan al compilar)
  src/app/[locale]/        rutas; layout.tsx = encabezado, pie, proveedor de textos
  src/components/          piezas compartidas (encabezado, pie, panel de accesibilidad, cinta de
                           indicadores, diálogo, avisos, enlace externo…)
  src/features/<página>/   componentes, hooks y CSS propios de cada página
  src/i18n/                idiomas, enrutamiento, carga de catálogos
  src/lib/                 datos(), useBundle, visibilidad de páginas, rutas, formato, useCarrusel,
                           useBusquedaPorVoz, useTextosSitio, imagenes (urlImagen), exportar/ (PDF,
                           Excel, CSV y descarga, comunes a todas las páginas)
  src/styles/base.css      estilos compartidos (variables, encabezado, pie, botones, utilidades)
apps/admin/                panel nuevo (ver docs/admin-next.md)
tests/e2e/                 Playwright contra los emuladores y la exportación ya compilada
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev:publico` | servidor de desarrollo en http://127.0.0.1:3100 contra los emuladores (el 3000 lo usa Docker) |
| `npm run build:publico -- --entorno <nombre>` | exportación estática en `apps/publico/out` y copia a `dist/publico` (ver «Entornos») |
| `npm run test:unit` | pruebas de CSP (`node --test tests/unit/*.test.mjs`) + Vitest de `@pia/datos` |
| `npm run test:e2e` | compila con `--entorno emulador` y corre Playwright (servidor estático en el puerto 3200) |
| `npm run test:e2e:solo` | corre Playwright sin recompilar |
| `npm run lint` | `eslint .` (un solo `eslint.config.mjs` en la raíz, incluye `firestore.rules`) + `npm run typecheck` (`tsc` de cada espacio de trabajo, de `tests/e2e` y del `tsconfig.json` raíz); reglas en `docs/convenciones.md` |
| `npm run knip` | archivos, exportaciones y dependencias sin uso (`knip.jsonc`) |

Las pruebas e2e requieren los emuladores en marcha y cargados (`npm run emulators`, `npm run seed`,
`npm run cargar:vehiculos`). Usan el Google Chrome instalado; en CI se define `CI=1` y se instala Chromium
con `npm run test:e2e:instalar`. No correr `npm run test:rules` con los emuladores arriba (choque de puertos).

No hay `npm run build` ni `npm run deploy` generales: el sitio público se compila con `build:publico`, el
panel con `build:admin`, y `npm run deploy:dev` compila ambos y los publica en pia-dev-6ffaa.

## Entornos

El entorno de Firebase se elige **al compilar** (`scripts/compilar.mjs`, `scripts/entorno.mjs`); no hay
archivos `.env`. `next.config.ts` pasa `PIA_ENTORNO`, `PIA_EMULADOR` y `PIA_FIREBASE_CONFIG_JSON` al
código (`src/config/firebase.ts`).

| Compilación | Configuración | Emuladores | CSP `connect-src` |
|---|---|---|---|
| `npm run build:publico` (sin `--entorno`) | ficticia `demo-pia` | no | `'self' https://firestore.googleapis.com` (no lee datos: segura por defecto) |
| `npm run build:publico -- --entorno emulador` / `npm run dev:publico` | `demo-pia` | sí (127.0.0.1:8085) | `'self' http://127.0.0.1:8085` |
| `npm run build:publico -- --entorno dev` | `scripts/firebase/entornos/dev.config.js` (pia-dev-6ffaa) | no | `'self' https://firestore.googleapis.com` |

- Cualquier otro nombre lee `scripts/firebase/entornos/<nombre>.config.js`. Se rechaza el proyecto
  `pia-portal-integridad`.
- El origen público del entorno (`urlSitioPublico` del mismo archivo; `http://127.0.0.1:5050` con
  `--entorno emulador`; ninguno sin entorno) llega como `PIA_URL_PUBLICA` y fija `metadataBase` en
  `generateMetadata` del diseño. Las páginas emiten alternativas `hreflang` por idioma más `x-default`
  (español) con `src/i18n/metadatos.ts`.
- Solo la compilación `emulador` conecta con los emuladores y solo ella pone `127.0.0.1:8085` en la CSP.
  La variable antigua `PIA_CSP_EMULADOR` ya no existe: si está definida, la compilación falla.
- El SDK de Firebase (lite, ~100 KB) se carga bajo demanda en la primera lectura (`src/lib/datos.ts`); el
  tiempo límite de 12 s incluye esa carga.

## Rutas e idiomas

- Toda página vive bajo un prefijo de idioma: `/es/vehiculos/`, `/en/vehiculos/`, `/quc/vehiculos/`…
  Idiomas: `es` (por defecto), `en`, `quc` (K'iche'), `kek` (Q'eqchi'), `cak` (Kaqchikel), `mam`,
  `tzj` (Tz'utujil), `poh` (Poqomchi'). La lista está en `src/i18n/idiomas.ts`, con la clave heredada del
  antiguo `js/pia-i18n.js` de cada uno (`kiche`, `qeqchi`…).
- Barra final obligatoria (`trailingSlash: true`), igual que el sitio heredado.
- La URL heredada (`/vehiculos/`) es una página puente estática generada por `postbuild.mjs`
  (`RUTAS_PUENTE`): redirige a `/<idioma>/vehiculos/` con el idioma guardado en `localStorage`
  (`pia_idioma`) o a `/es/` si no hay. Sin JavaScript, un `<meta http-equiv="refresh">` lleva a `/es/`.
- La portada vive en `/<idioma>/` (`src/app/[locale]/page.tsx`). La raíz `/` es otra página puente
  (`RUTA_PORTADA_PUENTE` en `postbuild.mjs`, `data-ruta=""` en `redireccion-idioma.js`) hacia `/<idioma>/`.
  En el servidor de desarrollo `/` no existe (solo en la exportación).
- El selector de idioma guarda la elección en `pia_idioma` y cambia el prefijo de la URL. No hay cookies
  ni detección por el navegador (`localeCookie: false`, `localeDetection: false`).
- `firebase.json` no define redirecciones 301: las URL heredadas las resuelven las páginas puente (ver
  «Firebase Hosting»).

## Acceso a datos: `PortalData`

Las páginas **solo** usan `datos()` de `src/lib/datos.ts` (o los hooks construidos encima). Ningún
componente importa `firebase` ni `@pia/datos/firebase`: ESLint lo impide (`no-restricted-imports`) salvo
en `src/lib/datos.ts` y `src/config/firebase.ts`.

```ts
interface PortalData {
  readonly backend: string;                       // 'firebase' aquí, 'rest' en la rama autoalojada
  getBundle(key, { fresh? }): Promise<payload | null>;   // published_data/{key}
  peekBundle(key): payload | null | undefined;            // copia en caché, sin red
  subscribe(key, fn): () => void;                         // avisa cuando el valor cambia
  revalidate(): void;                                     // relee las claves en uso con copia vencida
  invalidate(): void;                                     // descarta la caché (?actualizar=1)
  getVehicleByPlate(raw, { catalogInstituciones? }): Promise<Vehiculo | null>;
}
```

- `getBundle`: «stale-while-revalidate» (memoria + `sessionStorage`, prefijo `pia_data_v1:`): copia
  fresca 60 s sin red; después se entrega la copia y se relee en segundo plano, avisando a los suscriptores
  si cambió (`useBundle` vuelve a pintar). Copias de más de 24 h no se usan. Peticiones simultáneas
  deduplicadas, 12 s de tiempo límite, payload validado con `coerceBundle`; devuelve copias.
  `src/lib/datos.ts` revalida al volver a la pestaña (`visibilitychange`) y con `?actualizar=1` invalida
  la caché y quita el parámetro. Sin temporizadores: una pestaña inactiva no lee nada. Detalle y peor
  caso de lecturas en `docs/traducciones.md`.
- `getVehicleByPlate`: normaliza la placa (incluye la forma de SAT `O0-…`); si no es una placa válida
  devuelve `null` **sin red**; lee `pia_vehiculos/veh_<PLACA>` (dos lecturas solo para M/MO). Nunca lista
  la colección; las reglas de Firestore tampoco lo permiten.
- En componentes React use `useBundle('clave')` (`src/lib/useBundle.ts`): estado `cargando | listo |
  error`, compartido entre componentes y compatible con el prerenderizado.
- Rama autoalojada: implementar un `PortalBackend` REST (`fetchBundle`, `fetchVehicle`) y pasarlo a
  `createPortalData`. Ninguna página cambia; solo `src/lib/datos.ts` y `src/config/firebase.ts`.
- Paquetes disponibles: `BUNDLE_KEYS` en `packages/datos/src/tipos.ts`. Si una página necesita un
  paquete nuevo hay que tocar las reglas de Firestore: eso no se hace sin decisión explícita.

## Cómo migrar una página

1. **Ruta:** `src/app/[locale]/<ruta>/page.tsx` (componente de servidor). Copie el patrón de
   `vehiculos/page.tsx`: `setRequestLocale(locale)`, `generateMetadata` con `alternates`, envoltura
   `<PaginaControlada clave="…">` si la página está en `pages_visibility`, y `<main id="contenido">`.
2. **Mapa de páginas:** en `src/lib/rutas.ts` cambie `migrada: true`. El menú y el pie empiezan a
   enlazar a `/<idioma>/<ruta>/`.
3. **Puente:** agregue la ruta heredada a `RUTAS_PUENTE` en `scripts/postbuild.mjs`.
4. **Componentes interactivos** en `src/features/<pagina>/` con `'use client'`. Lógica pura (filtros,
   cálculos, validación) va en `packages/datos` con su prueba de Vitest, no en el componente.
5. **CSS:** `src/features/<pagina>/<pagina>.css`, importado desde `page.tsx`. Lo compartido va en
   `src/styles/base.css`; no duplique reglas del encabezado o el pie. Sin frameworks de CSS.
6. **Textos:** `messages/es/<espacio>.json` y agregue el espacio a `ESPACIOS` en `src/i18n/catalogos.ts`.
   Las claves quedan tipadas: un `t('clave')` inexistente no compila.
7. **Pruebas:** `tests/e2e/<pagina>.spec.ts` con el patrón de `vehiculos.spec.ts` (ver «Pruebas»).
8. **Verificar:** `npm run lint`, `npm run knip`, `npm run test:unit`, `npm run test:e2e`. (La
   comparación lado a lado con la página heredada ya no es posible: el sitio heredado se borró del
   repositorio.)

## Textos e idiomas

- Un archivo por idioma y espacio: `messages/<idioma>/<espacio>.json`. Así dos personas que migran páginas
  distintas no editan el mismo JSON.
- El español es la base; cada idioma se mezcla encima clave por clave. Lo que falta o está vacío se
  muestra en español (`mezclarMensajes`). Un catálogo puede ser parcial.
- **Agregar un texto:** añadirlo en `messages/es/<espacio>.json` (obligatorio) y en los idiomas que se
  tengan. Variables con ICU: `{total}`; negrita con `<b>…</b>` y `t.rich`. Nunca HTML crudo.
- **Agregar un idioma:** código en `IDIOMAS` e `INFO_IDIOMAS` (`src/i18n/idiomas.ts`, con nombre propio y
  atributo `lang`) y la carpeta `messages/<código>/`. `generateStaticParams` genera sus páginas.
- **Todo texto de cualquier idioma se puede cambiar desde el panel** («Textos e idiomas», o Excel): las
  sobrescrituras se publican en `i18n_<idioma>` e `i18n_es_<grupo>` y `ProveedorTextosCliente`
  (`src/i18n/`) las aplica encima de los catálogos. Por eso los cuerpos de página que usan textos son
  componentes de cliente (`src/features/*/Cuerpo*.tsx`); `page.tsx` conserva `generateMetadata`. Modelo,
  orden de resolución, estados, Excel y migración: **`docs/traducciones.md`**. `texts_*` ya no se lee
  (se migra con `npm run migrar:textos`); el diccionario `multilingual.i18n` sigue traduciendo solo
  **datos** de paquetes (`te.dato`).
- Los títulos de KPI de `ui_config` también están en español: en otros idiomas, los KPI automáticos
  (`kpiCumple`, `kpiProceso`, `kpiNoCumple`) usan el texto del catálogo.

Estado de las traducciones:

| Idioma | comun | inicio | vehiculos, escaner, exportar, directorio, tableros, riesgo, canales |
|---|---|---|---|
| es | completo | completo | completo |
| en | completo | completo | completo |
| quc, kek, cak, mam, tzj, poh | borrador automático (cobertura parcial, ver `_estado.json` y el panel) | borrador automático | borrador automático parcial |

Al navegador solo viajan los catálogos de la página: `<ProveedorTextos espacios={[…]}>`
(`src/i18n/ProveedorTextos.tsx`) en cada `page.tsx`; el diseño raíz envía solo `comun`. Un componente de
cliente que use otro espacio debe agregarlo a la lista de su página.

Los catálogos mayas son **borradores de traducción automática** sin revisar por hablantes
(`messages/<código>/_estado.json`: `avisoPublico: true`). Lo que falta se muestra en español; el selector
muestra el porcentaje real traducido (`idioma.avisoParcial`, calculado al compilar y actualizado con el
`resumen` del paquete publicado) y la página muestra un aviso bilingüe que se puede cerrar
(`AvisoTraduccion`). `idioma.avisoMaya` quedó sin uso.

### Textos editables y diccionario del panel (modelo anterior; ver `docs/traducciones.md`)

> Desde «Textos e idiomas», `te(clave)` es simplemente `t(clave)` (las sobrescrituras ya vienen
> aplicadas por el proveedor) y `useTextosSitio()` lee solo `comun.editables`: el encabezado/pie propio de
> cada página (`texts_<página>`) ya no existe. Lo que sigue describe el modelo anterior y `te.dato`, que
> sigue vigente.

```ts
const t = useTranslations('inicio.editables');
const te = useTextosEditables(t, { espacio: 'inicio', prefijo: 'editables', paquete: 'texts_portal' });
te('hero.title_prefix');               // catálogo + edición del panel
te.dato(metrica.titulo, 'metricas.x'); // dato en español de un paquete, traducido si es el valor por defecto
```

- Los textos editables de una página van en su catálogo bajo un objeto propio (`editables`) con **las
  mismas claves que usa el panel** (las de `data-pia-text` del HTML heredado; el catálogo del panel, antes
  `admin/js/catalogs/*TextsCatalog.js`, hoy se genera en `packages/datos/src/admin/textos-catalogo.generado.ts`
  con `npm run catalogos:admin`). Así la clave de `texts_<módulo>` es la clave del catálogo.
  Tipar las claves: `ClavesDe<typeof catalogo.editables>` (exportado por el mismo archivo).
- Reglas (`resolverTexto` en `@pia/datos`, `textos-editables.ts`, con pruebas):
  - Español: la edición del panel si existe; si no, el catálogo.
  - Otros idiomas: la traducción del diccionario del panel del texto editado (o del texto español por
    defecto); si no hay, el catálogo del idioma; si el catálogo tampoco traduce, el texto editado en
    español. Consecuencia: si el panel cambia un texto y el diccionario no lo tiene, en inglés sigue el
    texto del catálogo inglés (puede quedar desactualizado respecto del español editado).
- Encabezado y pie: textos en `comun.editables.header.*` / `footer.*` (claves de `texts_portal`), leídos
  con `useTextosSitio()` (`src/lib/useTextosSitio.ts`). En directorio, tableros, canales y riesgo se aplica
  además el paquete de la página (`texts_directorio`…) si el panel cambió ahí el pie. El pie no enlaza al
  panel (el heredado tenía «AdminPIA»).
- Fuera del español, el hook carga además el catálogo español del espacio (import dinámico, una vez) para
  saber cuál es el texto por defecto. `useBundle(clave, activo)` admite `activo = false` para no leer un
  paquete que no se necesita (p. ej. `multilingual` en español).

Funciones multilingües y de audio del sitio heredado (pendientes de migrar con sus páginas):

| Función | Dónde | Estado |
|---|---|---|
| Traducción por diccionario del DOM (`pia-i18n.js`, `EXACT_DICTIONARY`, 45 términos × 8 idiomas) | todas las páginas salvo vehículos (que fuerza español) | reemplazada por catálogos; solo el menú está sembrado en idiomas mayas |
| Guía multilingüe (`multilingual_guide.json`: `portal.<idioma>.{langName, ttsLang, modules}`, `canales`, `i18n`), editable en el panel | portada y Canales | `portal`: migrada en la portada (`features/inicio/GuiaInclusion.tsx`; textos por defecto en `guia-portal.json`, mezcla con `mezclarGuiaPortal`); `i18n`: aplicado por `useTextosEditables`; `canales`: pendiente |
| Lectura en voz alta (`speechSynthesis`) | portada, Canales, `pia-i18n.js` | compartida: `useLecturaVoz` + `BotonLeerEnVoz`; en la guía de la portada y en el panel de accesibilidad del encabezado (todas las páginas) |
| Alto contraste y tamaño de texto | portada (guía), barra superior heredada sin uso | compartida: `HerramientasAccesibilidad`, en el panel de accesibilidad del encabezado (todas las páginas); preferencia en `pia_accesibilidad` |
| Búsqueda por voz (`SpeechRecognition`) | vehículos, directorio, tableros, Canales | migrada en las cuatro (`src/lib/useBusquedaPorVoz.ts`, `es-ES`/`en`) |
| Guía oculta de Canales (lectura de la página) | Canales | no migrada; la lectura de la página está en el panel de accesibilidad |

## Recorrido guiado y aplicación instalable (port de origin/main, diciembre de 2026)

El equipo de la CNC agregó al sitio heredado, después del commit del que se portó este sitio
(`1fb2a85`), un recorrido guiado (`7a2d6a8`, `js/pia-tour.js`) y la aplicación instalable (`94fd931`,
`js/pia-pwa.js`, `sw.js`, `manifest.json`, `offline.html`, `icons/`). Ambos están portados:

**Recorrido guiado** (`src/features/recorrido/`, en el diseño raíz: todas las páginas):

- Botón flotante «Recorrido guiado» abajo a la izquierda (mismo aspecto y posición); se abre solo la
  primera vez que se visita cada página, a los 900 ms, si no hay otro diálogo abierto, y se recuerda
  en `localStorage` con las claves del heredado (`pia_tour_seen_v1_<página>`, `portal` = portada).
  Sale con Salir, ×, clic fuera o Esc; las flechas cambian de paso; «Finalizar» en el último.
- Pasos por página en `pasos.ts` (los del heredado con los selectores de este sitio); los que no tienen
  un elemento visible se omiten. Textos en `comun.recorrido` (español del original; inglés traducido;
  en los idiomas mayas se ve el español hasta que se traduzca desde el panel).
- Posición del foco y del globo: `posicionRecorrido` (`@pia/datos`, con pruebas), mismo algoritmo del
  heredado; los valores se aplican por CSSOM (la CSP no admite estilos en línea).
- Diferencias deliberadas: es un `<dialog>` modal nativo (foco atrapado, resto de la página inerte, el
  foco vuelve al botón), con el paso anunciado (`aria-live`) y sin animaciones con
  `prefers-reduced-motion`; la portada no tiene el paso «Asistente virtual PIA» (Lupita no se usa en
  esta rama) y en su lugar presenta el panel de accesibilidad e idioma.

**Aplicación instalable** (`src/features/pwa/`, `public/manifest.webmanifest`, `public/icons/` copiados de
`origin/main:icons/`, `public/sin-conexion/`, `scripts/pwa.mjs`):

- Botón «Instalar aplicación PIA» en la portada (acciones del encabezado) y en la franja inferior del
  pie, como el original. Usa el diálogo nativo del navegador si lo ofreció (`beforeinstallprompt`); si
  no, la guía por plataforma (iPhone/iPad, Android, Edge, Chrome/Windows; `detectarPlataforma` en
  `@pia/datos`). Ya instalada: «Aplicación PIA instalada» / «PIA instalada»; dentro de la aplicación, el
  de la portada se oculta y el del pie queda deshabilitado. Aviso «Sin conexión» mientras no hay red.
- Manifiesto único para el sitio (`start_url` `/`: la página puente lleva al idioma guardado; atajos a
  las páginas puente de Directorio, Canales, Tableros y Riesgo, como el original). En español.
- `postbuild.mjs` genera `/sw.js` (versión de caché = huella de la compilación) y una página «Sin
  conexión» por idioma (`/sin-conexion/<idioma>.html`, textos de `comun.pwa.sinConexion`, CSP propia,
  sin scripts ni estilos en línea). Política del worker: red primero para la navegación sin guardar HTML
  (sin red, la página «Sin conexión» del idioma), caché para `/_next/static/**`, nada de otros orígenes
  (Firestore) ni de JSON. El registro solo ocurre en la exportación (`next dev` no lo tiene). Detalle y
  análisis de seguridad en `docs/seguridad/owasp-top10.md` (A08).
- Diferencias deliberadas: sin aviso «Hay una nueva versión… Actualizar» (el HTML nunca sale de la
  caché, así que la versión nueva se activa sola sin dejar páginas viejas); el original guardaba CSS,
  JS e imágenes de cualquier ruta y fuentes de CDN; aquí solo el cascarón con huella. El panel no lleva
  manifiesto ni worker (el original enlazaba el manifiesto también en el panel).
- Pruebas: `tests/unit/pwa-publico.test.mjs` (worker en un entorno simulado), `tests/e2e/recorrido-pwa.spec.ts`.
  Las demás pruebas e2e del sitio corren con el recorrido marcado como visto y con los service workers
  bloqueados (`playwright.config.ts`).

**Pie:** como en el original, el logotipo de la franja inferior es el de cada página (portada: PIA;
vehículos: Transparencia Vehicular; directorio, tableros, canales y riesgo: el suyo), el logotipo de
Transparencia Vehicular junto a la frase solo está en vehículos, y Canales muestra la nota
«Confidencialidad y Seguridad» (`comun.pie.seguridadTitulo/Texto`). El enlace «AdminPIA» se omite a
propósito (el panel es un sitio aparte).

## Seguridad

- **CSP** sin `unsafe-inline` ni `unsafe-eval`, en `<meta http-equiv="Content-Security-Policy">` de cada
  página. Next mete scripts en línea al exportar; `postbuild.mjs` calcula el `sha256` de cada uno por
  página y los pone en `script-src`. Política:
  `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'sha256-…'; style-src 'self';
  img-src 'self' blob: data: https:; font-src 'self'; connect-src 'self' <origen de Firestore>;
  worker-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self';
  form-action 'self'; frame-src 'none'; manifest-src 'self'`.
  - `'wasm-unsafe-eval'` lo necesita el OCR (tesseract, WebAssembly). No habilita `eval`.
  - `<origen de Firestore>` es `https://firestore.googleapis.com`, salvo en la compilación
    `--entorno emulador`, que usa `http://127.0.0.1:8085` (ver «Entornos»; política en `scripts/csp.mjs`).
  - `style-src 'self'` impide atributos `style=""` en el HTML prerenderizado. Use clases; para anchos
    dinámicos, `ref.current.style` (CSSOM) en un efecto. `postbuild.mjs` falla si encuentra manejadores
    `on…=` en línea y avisa si encuentra `style=`.
  - Lo que una `<meta>` no puede hacer va en cabeceras HTTP de Firebase Hosting (`firebase.json`):
    `frame-ancestors 'none'` y la CSP del *worker* de tesseract (un worker dedicado no hereda la `<meta>`
    del documento). `report-to` no está configurado.
- Prohibido: `dangerouslySetInnerHTML`, manejadores en línea, `eval`/`new Function`, scripts de CDN
  (ESLint: `react/no-danger`, `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`).
- Toda URL que venga de Firestore pasa por `safeHref` / `safeImageUrl` (solo `http(s)` o rutas del sitio).
  Los enlaces externos se hacen con `<EnlaceExterno>` (`target="_blank" rel="noopener noreferrer"` y aviso
  para lectores de pantalla). Clases de iconos desde datos: `sanitizeIconClass`.
- Exportaciones: CSV con protección contra inyección de fórmulas (`protegerCelda`); Excel con
  `write-excel-file` (se reemplazó `xlsx` 0.18.5 por sus vulnerabilidades conocidas).
- Todo dato pasa por `coerce*` (`validacion.ts`), que descarta claves `__proto__`/`constructor`/`prototype`
  y tipos inesperados. Chasis y motor nunca llegan al navegador.

## Accesibilidad

Puntos de referencia (`header`, `nav`, `main`, `footer`), enlace «Saltar al contenido principal»,
`:focus-visible` visible, etiquetas en todos los campos, regiones `aria-live` para resultados y avisos,
diálogo nativo `<dialog>` (Esc cierra y el foco vuelve al botón), pestañas con flechas, botones de orden
con `aria-sort`, paginación con `aria-current`, FAQ con `<details>`, respeto de `prefers-reduced-motion`.

Piezas compartidas de accesibilidad y voz:

- `useLecturaVoz()` (`src/lib/useLecturaVoz.ts`): `{ soportada, leyendo, leer(texto, { lang, velocidad }),
  detener() }`. Una lectura a la vez en todo el sitio; se detiene al desmontar. `vozPara(idioma)` da
  `en-US` para inglés y `es-GT` para el resto (no hay voces mayas: igual que el heredado).
- `<BotonLeerEnVoz texto=… lang=… etiqueta=… />` (`src/components/`): Escuchar / Detener; si el navegador no
  tiene síntesis de voz, avisa con `useAvisos`.
- `<HerramientasAccesibilidad />`: Alto contraste, A+, A-, Normal. La preferencia es del sitio entero
  (`src/lib/preferenciasAccesibilidad.ts`): clase `alto-contraste` y atributo `data-tamano-texto` (90–140)
  en `<html>`, guardados en `localStorage` (`pia_accesibilidad`) y aplicados por
  `<AplicarPreferenciasAccesibilidad />` del diseño raíz. Estilos en `base.css`.
- **Panel de accesibilidad** (`<PanelAccesibilidad />`, en el encabezado de todas las páginas): botón con
  `aria-expanded`; contiene `HerramientasAccesibilidad` y «Leer esta página» (lee el texto de
  `#contenido`). Esc lo cierra y devuelve el foco al botón.
- Carruseles: `useCarrusel` (`src/lib/useCarrusel.ts`) con avance automático, botón de pausa, detenido con
  puntero o foco dentro y con `prefers-reduced-motion`. Lo usan la portada y la cinta de indicadores.
- **Cinta de indicadores** (`<CintaIndicadores modulo etiqueta valores banderas? porDefecto traducciones?
  etiquetaAyuda? />`, `src/components/`): KPI de `ui_config.kpis[modulo]`; con más de 4 visibles pasa a
  carrusel (3,6 s, anterior/siguiente, puntos, pausa), como el Swiper heredado. Textos de los controles en
  `comun.cinta`.
- Sin transición entre documentos (`@view-transition`): Chrome la abortaba con `InvalidStateError` en este
  sitio. El heredado tenía un fundido de 220 ms.

## Pruebas

- Lógica en `packages/datos/test/*.test.ts` (Vitest). Las pruebas de paridad (placas, modelo, panel)
  ya no importan el antiguo `js/firebase/model.js` (borrado): `test/oraculo-heredado.ts` devuelve sus
  salidas congeladas en `test/fixtures/modelo-heredado.json`, así que un cambio de regla en el port hace
  fallar la prueba. Para volver a grabarlas (solo si hiciera falta): restaurar el archivo con
  `git show 374cfe3:js/firebase/model.js > js/firebase/model.js`, correr Vitest con
  `PIA_GRABAR_HEREDADO=1` y volver a borrarlo.
- Flujos en `tests/e2e/*.spec.ts` (Playwright, un solo proceso):
  - `apoyo.ts`: `fijarVisibilidad({...})` cambia `pages_visibility` con firebase-admin y devuelve la
    función que lo restaura (llamarla siempre en `finally`/`afterAll`); `registrarFirestore(page)`
    registra las peticiones a Firestore; `listaVehiculos` y `lecturasDeVehiculos` para afirmar que nunca se
    lista `pia_vehiculos` y cuántas lecturas hubo.
  - `vehiculos.spec.ts` además falla si la consola reporta violaciones de CSP.
  - Selectores por rol y nombre accesible (`getByRole`), no por clases, salvo lo que no tiene rol.

## Qué hacer y qué no

- Imágenes: `public/img` se genera con `scripts/optimizar-imagenes.mjs` (sharp) a partir de
  `recursos/img/`: solo las listadas en `IMAGENES`, en WebP (logos ≤ 640 px, fotos ≤ 1920 px). En el código se escribe la ruta original
  (`/img/x.png`, también la que guarda el panel) y se pasa por `urlImagen()` (`src/lib/imagenes.ts`).
  Una imagen nueva se agrega a `IMAGENES`. Los PDF usan `logo-gobierno-pdf.png` sin convertir (jsPDF no lee
  WebP). OCR: solo se publican los núcleos `tesseract-core-lstm` y `-simd-lstm`; `ocr.ts` elige uno.
- Sí: lógica en `@pia/datos` con pruebas; textos en catálogos; clases CSS; componentes de servidor por
  defecto y `'use client'` solo donde hay interacción; imports dinámicos para lo pesado (OCR, PDF, Excel).
- No: importar Firebase en componentes; leer colecciones completas; `style=""` o HTML crudo; nuevas
  dependencias de CDN; tocar las conversiones de `@pia/datos`, las reglas o el modelo de datos sin decisión
  explícita; `next/image` (necesita optimizador y escribe estilos en línea; se usa `<img>`).
- Exportación estática (`output: 'export'`): no hay SSR, rutas de API, middleware, *server actions* ni
  optimizador de imágenes. Todo dato se lee en el navegador.

## Firebase Hosting

El corte ya está aplicado: `firebase.json` define dos sitios, el destino `publico` (`dist/publico`, este
sitio) y el destino `admin` (`dist-admin`, el panel). `npm run deploy:dev` compila ambos con
`--entorno dev` y los publica en pia-dev-6ffaa (junto con las reglas de Firestore). Para otro proyecto:

1. Compilar con `npm run build:publico -- --entorno <proyecto>` (archivo
   `scripts/firebase/entornos/<proyecto>.config.js`; ver «Entornos»). Comprobar que la CSP de
   `dist/publico/es/index.html` no contiene `127.0.0.1`.
2. Cabeceras del destino `publico` en `firebase.json`: para `**`, CSP con `frame-ancestors 'none'`,
   `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
   `Permissions-Policy: camera=(self), microphone=(self), geolocation=()…`, HSTS y COOP/CORP; para
   `/vendor/tesseract/**`, una CSP propia para el *worker*; caché larga e inmutable para `/_next/static/**`.
3. No hay `redirects` 301: las URL heredadas (`/vehiculos/`…) y la raíz `/` las resuelven las páginas
   puente de `postbuild.mjs`.

# Google Analytics 4 en el sitio público — rama `firebase`

El sitio público envía su uso a **Google Analytics 4 (GA4)**, el módulo de analítica de Firebase, **además**
de la auditoría de visitas propia ([`auditoria-de-visitas.md`](auditoria-de-visitas.md)). Las dos conviven:

| | Auditoría de visitas (propia) | Google Analytics 4 |
| --- | --- | --- |
| Para qué | Registro oficial y auditable: cada visita, cada placa consultada y reportada | Informes estándar de Google (adquisición, tecnología, geografía aproximada, embudos) |
| A quién cuenta | A todos los visitantes (no usa cookies) | Solo a quien pulsa «Aceptar» en el aviso |
| Placas | Sí (es su propósito) | **Nunca** |
| Dónde se lee | Panel → «Visitas» | analytics.google.com o consola de Firebase → Analytics |
| Dónde se guarda | Realtime Database del proyecto | Servidores de Google (propiedad de GA4) |

El panel de administración **no** carga Google Analytics (ni su CSP lo permite).

## Qué se mide

Todo sale de un solo lugar: la auditoría de visitas (`visitas()` de `apps/publico/src/lib/datos.ts`), que
pasa cada evento por `conAnalitica` (`apps/publico/src/features/analitica/analitica.ts`). Así las dos
cuentan lo mismo. La traducción es `eventoAnalitica` (`packages/datos/src/visitas/analitica.ts`): cada
parámetro tiene una lista cerrada de valores; lo que no está en la lista no se envía.

| Evento de la auditoría | Evento de GA4 | Parámetros (valores posibles) |
| --- | --- | --- |
| `vista` (cada ruta y cada idioma) | `page_view` (recomendado, enviado a mano) | `page_location` (origen + ruta **conocida** del sitio, si no `/<idioma>/(otro)/`; solo `utm_source`/`utm_medium`/`utm_campaign` saneados), `page_referrer` (otro sitio: solo su origen; el propio: la ruta saneada), `page_title` (título del catálogo de la página, nunca `document.title`) |
| `busqueda` | `buscar_placa` | `resultado`: encontrada · no_encontrada · error; `origen`: texto · ejemplo · voz · escaner |
| `denuncia` («Reportar») | `reportar_placa` | `resultado`: encontrada · no_encontrada · error |
| `canal` | `contactar_canal` | `tipo`: telefono · correo · formulario |
| `enlace_denuncia` | `abrir_vigilando` | — |
| `recorrido` | `recorrido_guiado` | `accion`: automatico · abierto · terminado |
| `instalar` | `instalar_aplicacion` | `resultado`: aceptada · rechazada · guia · en-aplicacion |
| `descarga` | `file_download` (recomendado) | `file_extension`: pdf · xlsx · xls · csv · json · png · jpg · zip · archivo |
| `idioma` | `cambiar_idioma` | `idioma_origen`, `idioma_destino`: es · en · quc · kek · cak · mam · tzj · poh |
| `salida` | — | GA4 mide el tiempo de interacción por su cuenta |

No se usa el evento recomendado `search`: su parámetro `search_term` sería la placa.

### Saneado de direcciones, procedencia y título (ronda 5)

Nada que venga de fuera llega a Google como texto libre (`packages/datos/src/visitas/analitica.ts`):

- **Ruta**: solo si es exactamente una página del sitio (`PAGINAS` de `apps/publico/src/lib/rutas.ts`);
  cualquier otra (un 404, `/vehiculos/C-145BJN/`) se envía como `/<idioma>/(otro)/`.
- **utm_source / utm_medium / utm_campaign**: el valor se envía solo si es un slug (`a-z 0-9 _ . + -`) de
  hasta 40 caracteres y **no parece una placa**; si no, el literal `(otro)`. Los demás parámetros y el
  fragmento nunca se envían.
- **«Parece una placa»**: tras decodificar (también doble codificación), pasar a mayúsculas y quitar
  separadores, `normalizePlate` lo reconoce (canónica, SAT `O0-`/`M0-`, numérica antigua) **o** tiene 3
  dígitos seguidos. Toda placa cumple lo segundo, así que una campaña con números (`navidad2026`) también
  sale como `(otro)`: se prefirió perder ese detalle a arriesgar una placa.
- **Procedencia**: del propio sitio, la ruta saneada; de otro, solo su origen (`(otro)` si el nombre del
  sitio parece una placa).
- **Título**: el del catálogo de cada página (`comun.menu.paginas.*` + `comun.sitio.nombre`, en el idioma
  actual), nunca `document.title`; `(otro)` para rutas desconocidas. Se fija con `gtag('set', …)` para que
  los demás eventos no tomen `location.href` ni `document.title`.
- Lo prueba una prueba de propiedad (más de 1.500 combinaciones: 7 placas × todas sus grafías —canónica,
  SAT, sin guion, con espacios/puntos/guion bajo, minúsculas, codificada y doblemente codificada— en la
  ruta, cada utm, otros parámetros, el fragmento, la procedencia y el título) y una e2e con la dirección
  exacta del hallazgo. La auditoría propia sí guarda los valores reales (decisión del dueño).

### Qué **no** se envía nunca a Google

- **La placa** (consultada, reportada o de ejemplo), en ninguna forma. Las placas solo se guardan en la
  auditoría propia: decisión del dueño del sistema.
- Los identificadores propios (`pia_visitante_v1`, la sesión de `pia_visitas_sesion_v1`).
- Texto libre de ningún tipo (lo escrito en un campo, parámetros de la dirección que no sean utm).
- Un identificador de usuario (`user_id`): no se usa.
- Funciones publicitarias: `allow_google_signals: false` y `allow_ad_personalization_signals: false`
  ([guía de privacidad de la etiqueta de Google](https://developers.google.com/tag-platform/security/guides/privacy));
  consentimiento de anuncios (`ad_storage`, `ad_user_data`, `ad_personalization`) siempre denegado.

Lo comprueban `packages/datos/test/analitica.test.ts` (datos hostiles: placa, ids y texto en todos los
campos) y `tests/e2e/analitica.spec.ts` (busca la placa y los ids en todo lo que habría salido hacia Google).

### Qué sí recibe Google (y lo dice el aviso de privacidad)

- Las cookies `_ga` (distingue navegadores) y `_ga_<id>` (estado de la sesión), de 2 años por omisión
  ([cookies de GA4](https://support.google.com/analytics/answer/11397207)), solo tras «Aceptar».
- Datos del navegador y del dispositivo que gtag.js toma por sí mismo (idioma, pantalla, agente de usuario).
- La dirección IP de la conexión: Google la usa para deducir una ubicación aproximada (ciudad, región,
  país). Google documenta que para tráfico de la UE, Suiza y Reino Unido la descarta tras la geolocalización
  y no la guarda; para el resto de regiones su página no lo detalla
  ([IP en GA4](https://support.google.com/analytics/answer/12017362)). El portal no envía la IP: la ve Google
  al recibir la petición.

## Consentimiento (modo básico)

- **Aviso** (`AvisoAnalitica.tsx`): barra compacta pegada al borde inferior, a todo el ancho, **no modal**:
  una frase con «Más información» (abre el aviso de privacidad, donde está el detalle) y «Aceptar» /
  «Rechazar» en una fila, con el mismo peso. Ocupa a lo sumo ~25 % del alto en un teléfono vertical y
  ~30 % girado; mientras se muestra, el cuerpo reserva su alto abajo (todo el contenido se puede desplazar
  fuera de ella) y el botón del recorrido guiado y los avisos flotantes suben por encima. Solo aparece si la
  compilación tiene ID de medición y el visitante aún no decidió.
- **Recorrido guiado**: en la primera visita espera la decisión (`cuandoDecidaAnalitica`) y se abre solo
  después de «Aceptar» o «Rechazar», para no tapar la barra.
- **Decisión recordada** en localStorage, clave `pia_analitica_v1` = `aceptado` | `rechazado`.
- **Modo de consentimiento básico**: gtag.js no se descarga hasta «Aceptar»; sin decidir o con «Rechazar» no
  hay ninguna petición a Google
  ([básico frente a avanzado](https://support.google.com/analytics/answer/9976101): en el básico «no data is
  collected» mientras las etiquetas están bloqueadas). Al aceptar se declara primero el consentimiento por
  omisión denegado y luego `analytics_storage: granted`
  ([modo de consentimiento v2](https://developers.google.com/tag-platform/security/guides/consent)).
- **Cambiar la decisión**: pie → «Privacidad y registro de visitas» → sección «Google Analytics», botones
  «Permitir Google Analytics» / «No permitir». Retirar el permiso: `window['ga-disable-<ID>'] = true`
  (método documentado en la guía de privacidad), `consent update analytics_storage: denied`, borrado de las
  cookies `_ga*` y no se llama más a gtag.
- **«Rechazar» deja solo la auditoría propia**, que no usa cookies. Lo que esa auditoría guarda en el
  navegador: localStorage `pia_visitante_v1` (número al azar de 22 caracteres: visitante nuevo o recurrente)
  y sessionStorage `pia_visitas_sesion_v1` (número de sesión al azar, contador de eventos, si es la primera
  sesión, el tiempo de la página anterior y, por 30 minutos, la última placa reportada para relacionarla con
  el canal de denuncia). Otras claves del sitio que no son de medición: `pia_tour_seen_v1_<página>` (recorrido
  visto), la instalación de la aplicación, el idioma guardado y los favoritos.

## Carga y CSP

- gtag.js se carga creando un `<script src="https://www.googletagmanager.com/gtag/js?id=…">` desde el paquete
  del sitio: no hay código en línea y la CSP sigue sin `'unsafe-inline'`.
- La CSP abre **exactamente** los orígenes que Google publica para GA4 «sin funciones publicitarias»
  ([CSP de la etiqueta de Google](https://developers.google.com/tag-platform/security/guides/csp)), y solo si
  la compilación tiene ID; el panel nunca:

```diff
- script-src 'self' 'wasm-unsafe-eval' 'sha256-…'
+ script-src 'self' 'wasm-unsafe-eval' https://www.googletagmanager.com 'sha256-…'
- connect-src 'self' https://firestore.googleapis.com https://<base>.firebaseio.com
+ connect-src 'self' https://firestore.googleapis.com https://<base>.firebaseio.com https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com
```

  `img-src` no cambia (ya admite `https:`). `*.google-analytics.com` cubre los colectores regionales
  (`region1.google-analytics.com`). Google pide `*.google.com` en connect-src incluso sin anuncios; es amplio,
  pero solo permite conexiones, no ejecutar scripts (ver `seguridad/owasp-top10.md`, GA-01).
- **Páginas vistas en una aplicación de una sola página**: el sitio envía `page_view` en cada cambio de ruta
  y de idioma (`send_page_view: false` en `config`), como indica la
  [guía de vistas de página](https://developers.google.com/analytics/devguides/collection/ga4/views?client_type=gtag).
  Esa misma guía advierte que la medición mejorada envía además vistas por cambios del historial aunque
  `send_page_view` sea `false`: **hay que apagar «Cambios de página basados en eventos del historial de
  navegación»** (abajo, paso 4), o las vistas se cuentan dos veces
  ([aplicaciones de una sola página](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications)).
- Se usa gtag.js directo y no el SDK `firebase/analytics`: el SDK pide el ID por red al iniciar
  ([guía web de Firebase](https://firebase.google.com/docs/analytics/web/get-started)), es más pesado y no
  añade nada a un sitio estático; los datos llegan a la misma propiedad de GA4 enlazada al proyecto.

## ID de medición por entorno

`firebaseConfig.measurementId` en `scripts/firebase/entornos/<entorno>.config.js`:

| Entorno | measurementId | Resultado |
| --- | --- | --- |
| `dev` (`pia-dev-6ffaa`) | `G-FN8KXVPJLK` (flujo web de la propiedad 570938843) | Google Analytics activo |
| `emulador` (`npm run emulators`, desarrollo local) | ninguno | No se carga |
| e2e (`npm run test:e2e`) | `G-PRUEBAE2E0` (variable `PIA_GA_PRUEBA`, solo con el emulador) | Hosts de Google interceptados; nada sale a la red |
| producción | **lo pone el CNC** (`measurementId: 'G-XXXXXXXXXX'` en `prod.config.js`) | — |

- Sin `measurementId` el sitio **no carga Google Analytics** y `compilar.mjs` imprime un aviso (no falla).
- Con el valor de ejemplo `G-XXXXXXXXXX` o un valor que no sea `G-` + mayúsculas/dígitos, la compilación
  **se detiene**.
- El panel ignora `measurementId`. `scripts/ci/verificar-compilacion.mjs` rechaza un panel que mencione
  `googletagmanager.com` y cualquier compilación con el ID de prueba de las e2e.

## Cómo crea el CNC la propiedad de producción (clics en la consola; nada de esto se ejecutó aquí)

1. **Consola de Firebase** del proyecto de producción → ⚙ Configuración del proyecto → **Integraciones** →
   Google Analytics → **Habilitar**. Elegir o crear una cuenta de Google Analytics **institucional del CNC**
   (no una cuenta personal) y aceptar la creación de la propiedad. Zona horaria: (GMT-06:00) Guatemala;
   moneda: quetzal.
2. Firebase crea el flujo web de la aplicación web registrada. Copiar el **ID de medición** (`G-…`) de
   Configuración del proyecto → General → Tus apps → la app web, o de Google Analytics → **Administrar** →
   Recopilación y modificación de datos → **Flujos de datos** → el flujo web.
3. Ponerlo en `scripts/firebase/entornos/prod.config.js`, dentro de `firebaseConfig`:
   `measurementId: 'G-…'`. Compilar y publicar.
4. **Medición mejorada** (Flujos de datos → el flujo → ⚙ de «Medición mejorada»):
   - Vistas de página → Configuración avanzada → **desactivar «Cambios de página basados en eventos del
     historial de navegación»** (el sitio ya envía cada `page_view`).
   - **Desactivar «Búsqueda en el sitio»** (la búsqueda de placas va en `buscar_placa`, sin la placa) y
     **«Interacciones con formularios»** (ruido).
   - «Desplazamientos», «Clics salientes» y «Descargas de archivos» pueden quedar activos.
5. **Retención de datos**: Administrar → Recopilación y modificación de datos → **Retención de datos** →
   «Retención de datos de eventos» y «de usuario»: **14 meses** (las opciones en propiedades estándar son 2 o 14
   meses; revisar cuál quedó al crearla). Solo afecta a exploraciones y embudos; los informes estándar no se borran
   ([retención](https://support.google.com/analytics/answer/7667196); requiere rol de Editor).
6. **Google Signals**: Administrar → Recopilación de datos → dejar **desactivado** (el sitio ya lo pide con
   `allow_google_signals: false`). Igual «Datos granulares de ubicación y dispositivo», si se quiere menos
   detalle (opcional).
7. **Dimensiones personalizadas** (para ver los parámetros en los informes; sin esto se ven en DebugView y
   en exploraciones solo de forma limitada): Administrar → Visualización de datos → **Definiciones
   personalizadas** → «Crear dimensiones personalizadas», ámbito **Evento**, una por parámetro: `resultado`,
   `origen`, `tipo`, `accion`, `idioma_origen`, `idioma_destino`. Son 6 de las 50 de evento de una propiedad
   estándar, todas de pocos valores (sin cardinalidad alta: ni placas, ni ids, ni marcas de tiempo)
   ([límites](https://support.google.com/analytics/answer/10075209)). Tardan 24–48 h en aparecer.
   `file_extension` ya es dimensión predefinida.
8. **Eventos clave** (opcional): Administrar → Visualización de datos → Eventos → marcar `reportar_placa`
   como evento clave.

### Dar acceso a personas

Google Analytics → Administrar → (cuenta o propiedad) → **Gestión de acceso** → «+» → Añadir usuarios →
correo institucional y rol: **Lector** para quien solo consulta, **Analista** para quien crea exploraciones,
**Editor** solo para quien configura (retención, dimensiones), **Administrador** el mínimo posible. Quitar
el acceso al dejar el puesto. Los permisos de Firebase (IAM) también dan acceso a Analytics desde la consola
de Firebase: revisarlos juntos.

## Cómo leerlo

- **Firebase** → Analytics → Panel / Eventos (resumen).
- **Google Analytics** (analytics.google.com, propiedad del proyecto):
  - Informes → Interacción → **Páginas y pantallas** (páginas más vistas por ruta; el idioma está en la ruta).
  - Informes → Interacción → **Eventos**: `buscar_placa`, `reportar_placa`, `contactar_canal`…; con las
    dimensiones del paso 7, desglosar `buscar_placa` por `resultado` y `origen`.
  - Informes → Adquisición → **Adquisición de tráfico** (procedencia y campañas utm).
  - Informes → Tecnología / Datos demográficos → detalles de **ubicación aproximada**, dispositivo, navegador.
  - Explorar → embudo: `page_view` (vehículos) → `buscar_placa` → `reportar_placa` → `contactar_canal`.
- **En tiempo real**: Informes → Tiempo real.

### Comprobar que llegan datos (DebugView)

Las pruebas no pueden comprobar que los datos lleguen a Google (todo se intercepta). Para verlo en el
proyecto de desarrollo:

1. Abrir `https://pia-dev-6ffaa.web.app`, pulsar **Aceptar** en el aviso.
2. Activar el modo de depuración solo en ese navegador: la extensión/sitio **Tag Assistant**
   (tagassistant.google.com) conectado a la página, sin cambiar código.
3. Google Analytics → Administrar → Visualización de datos → **DebugView**
   ([DebugView](https://support.google.com/analytics/answer/7201382)): deben aparecer `page_view` y, al buscar
   una placa, `buscar_placa` con `resultado` y `origen` y **sin** la placa.
4. Si nada aparece: el visitante no aceptó (DebugView no muestra nada sin consentimiento), un bloqueador de
   anuncios o una extensión de privacidad bloquea `googletagmanager.com`, o la compilación no tenía
   `measurementId` (ver el aviso de `compilar.mjs`).

## Por qué las cifras no coinciden con la pantalla «Visitas»

| Diferencia | Efecto |
| --- | --- |
| Consentimiento | GA4 solo cuenta a quien aceptó; la auditoría propia cuenta a todos. GA4 tendrá **menos**. |
| Bloqueadores | Bloqueadores de anuncios, navegadores con protección de rastreo y algunas redes bloquean Google Analytics; la auditoría propia rara vez se bloquea (va al propio proyecto). |
| Sesión | GA4 cierra la sesión tras 30 minutos sin actividad y la reparte por días; la auditoría propia la define por pestaña (sessionStorage). |
| Visitante | GA4: cookie `_ga` (se borra con las cookies); auditoría: localStorage `pia_visitante_v1`. |
| Usuarios | GA4 muestra «usuarios activos» (con interacción), no todos los navegadores. |
| Día | La auditoría usa la hora de Guatemala; GA4 la zona horaria de la propiedad (ponerla en Guatemala, paso 1). |
| Retención | GA4 borra los datos de exploraciones a los 2 o 14 meses; la auditoría conserva todo salvo lo depurado. |
| Muestreo y umbrales | GA4 puede aplicar umbrales o muestreo en exploraciones; la auditoría propia cuenta eventos exactos. |
| Placas | Solo en la auditoría propia. |

La auditoría propia es el **registro de referencia**. Google Analytics es un complemento para tendencias,
procedencia y tecnología.

## Pruebas

- `packages/datos/test/analitica.test.ts` (11, incluida la prueba de propiedad del saneado): traducción de cada evento; datos hostiles (placa, ids, texto
  libre) en todos los tipos → nada de eso sale; direcciones sin parámetros; consentimiento.
- `tests/unit/csp-analitica.test.mjs` (6): CSP con y sin ID (orígenes exactos); el panel sin Google;
  `measurementId` por entorno (dev, sin ID, de ejemplo, inválido); `PIA_GA_PRUEBA` solo con el emulador;
  `test:e2e` compila con el ID de prueba y `npm run emulators` sin él.
- `tests/e2e/analitica.spec.ts` (16): la dirección exacta del hallazgo de la ronda 5 (placas en utm, ruta y procedencia; título nunca vacío); geometría de la barra a 390×844, 844×390, 768×1024 y 1366×768 en `/es/` y `/es/vehiculos/` (pegada
  abajo, alto acotado, botones en una fila, sin cruzarse con el campo de placa, «Consultar», foto/voz,
  ejemplos, los botones de la portada ni el del recorrido); el recorrido espera la decisión; y además, con todos los hosts de Google interceptados y gtag.js sustituido por un
  doble: nada antes de decidir; `page_view` y eventos tras aceptar (también al cambiar de idioma y tras una
  navegación completa); nada tras rechazar ni al recargar; retirar el permiso apaga el envío y borra `_ga*`;
  la placa y los ids nunca en una petición a Google; CSP exacta; axe del aviso; «Más información».
- Las demás e2e corren con `pia_analitica_v1 = rechazado` (`playwright.config.ts`).

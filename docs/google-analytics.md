# Google Analytics 4 (opcional)

El sitio público puede enviar su uso a Google Analytics 4 (GA4), además de la
[auditoría de visitas](auditoria-de-visitas.md) propia. **Sin configurar no se carga nada de Google.** El panel
nunca lo lleva.

| | Auditoría propia | Google Analytics |
|---|---|---|
| A quién cuenta | A todos los visitantes | Solo a quien pulsa «Aceptar» |
| Placas | Sí | **Nunca** |
| Dónde están los datos | PostgreSQL de la institución | Servidores de Google |
| Para qué | Registro oficial | Tendencias, procedencia y tecnología |

## Activarlo

1. En [analytics.google.com](https://analytics.google.com/), con una cuenta **institucional**, cree una propiedad
   (zona horaria de Guatemala) y un flujo de datos web con la dirección del sitio. Copie el **ID de medición**
   (`G-…`).
2. Compile el sitio público con ese ID e instálelo:

   ```bash
   PIA_URL_PUBLICA=https://pia.ejemplo.gob.gt PIA_ENTORNO=produccion PIA_GA_ID=G-… npm run build:publico
   ```

   El ID queda dentro del sitio: cambiarlo o quitarlo exige volver a compilar. Un valor mal formado detiene la
   compilación. La política de seguridad de contenido (CSP) se amplía sola, únicamente con los orígenes que
   [Google publica para GA4](https://developers.google.com/tag-platform/security/guides/csp).
3. En la propiedad, ajuste:

| Dónde | Qué |
|---|---|
| Flujo de datos > Medición mejorada | **Desactive «Cambios de página basados en eventos del historial de navegación»**: el sitio ya envía cada vista y se contarían dos veces. Desactive también «Búsqueda en el sitio» e «Interacciones con formularios» |
| Retención de datos | 14 meses |
| Google Signals | Desactivado |
| Definiciones personalizadas | Una dimensión de ámbito «Evento» por parámetro: `resultado`, `origen`, `tipo`, `accion`, `idioma_origen`, `idioma_destino` |
| Gestión de acceso | Correos institucionales; «Lector» para quien solo consulta |

**Comprobar que llegan datos:** abra el sitio, pulse «Aceptar» y mire Informes > Tiempo real, o
[DebugView](https://support.google.com/analytics/answer/7201382) con Tag Assistant. Las pruebas automáticas no lo
comprueban: interceptan todo lo que iría a Google.

## Qué se envía

| Acción | Evento de GA4 | Parámetros |
|---|---|---|
| Página o cambio de idioma | `page_view` | Dirección, procedencia y título, saneados |
| Búsqueda de placa | `buscar_placa` | `resultado`, `origen` |
| «Reportar» | `reportar_placa` | `resultado` |
| Canal de denuncia | `contactar_canal` | `tipo` |
| Vigilando la Integridad | `abrir_vigilando` | — |
| Recorrido guiado | `recorrido_guiado` | `accion` |
| Instalar la aplicación | `instalar_aplicacion` | `resultado` |
| Descarga | `file_download` | `file_extension` |
| Cambio de idioma | `cambiar_idioma` | `idioma_origen`, `idioma_destino` |

Cada parámetro tiene una lista cerrada de valores. Para que una placa no se escape dentro de una dirección:

- una ruta que no es una página del sitio se envía como `/<idioma>/(otro)/`;
- una campaña (`utm_*`) solo pasa si es una palabra simple de hasta 40 caracteres sin tres dígitos seguidos; si no,
  `(otro)`. **Use nombres de campaña sin números largos** (`feria-transparencia`, no `feria2027`);
- de otro sitio se envía solo su origen, y el título sale del catálogo de textos.

Tampoco se envían los identificadores de la auditoría propia, texto escrito por la persona ni un identificador de
usuario, y las funciones publicitarias van desactivadas. Google sí recibe la IP de la conexión, de la que
[deduce una ubicación aproximada](https://support.google.com/analytics/answer/12017362), y datos del navegador.

## Consentimiento

- El script de Google **no se descarga hasta «Aceptar»**
  ([modo básico](https://support.google.com/analytics/answer/9976101)). Con «Rechazar» no hay ninguna petición a
  Google y la auditoría propia sigue igual.
- La decisión queda en el navegador (`localStorage`, `pia_analitica_v1`) y se cambia al pie, en «Privacidad y
  registro de visitas». Al retirarla se apaga el envío y se borran las cookies `_ga*`.
- El recorrido guiado espera a que la persona decida.

## Por qué no coincide con «Visitas»

GA4 dará **menos**: solo cuenta a quien aceptó y muchos bloqueadores lo detienen. Además cierra la sesión a los 30
minutos (la auditoría, al cerrar la pestaña), reconoce al visitante por cookie y no por `localStorage`, y puede
ocultar datos por umbrales de privacidad. Ante una diferencia, vale la auditoría propia.

## Código y pruebas

| Qué | Dónde |
|---|---|
| Aviso y envío | `apps/publico/src/features/analitica/` |
| Qué sale y cómo se sanea | `packages/datos/src/visitas/analitica.ts` |
| CSP y validación del ID | `apps/publico/scripts/{csp,entorno}.mjs` |
| Pruebas | `packages/datos/test/analitica.test.ts`, `tests/unit/csp-analitica.test.mjs`, `tests/e2e/analitica.spec.ts` |

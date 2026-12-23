# Sitio público

`apps/publico`: aplicación Next.js exportada como archivos estáticos en `dist/publico/`. La entrega el puerto público,
que solo ofrece además la API de lectura ([rutas](arquitectura-autoalojada.md#4-api-pública-puerto-público)).

## Páginas

| Página | Ruta |
|---|---|
| Portada | `/<idioma>/` |
| Transparencia Vehicular | `/<idioma>/vehiculos/` |
| Directorio | `/<idioma>/directorio/` |
| Tu Gobierno en Números | `/<idioma>/gobierno_en_numeros/` |
| Riesgo en la Mira | `/<idioma>/riesgo/` |
| Canales por la Integridad | `/<idioma>/canales-por-la-integridad/` |

Una dirección sin idioma (`/vehiculos/`) lleva al que la persona eligió antes, o al español. Una página oculta en el
panel lleva a la portada, aunque se conozca su dirección; es presentación, no protección: la API sigue respondiendo sus
datos públicos.

## De dónde salen los datos

- **Contenido y textos:** paquetes publicados. Los componentes usan `datos()` (`src/lib/datos.ts`), que guarda una copia,
  la reutiliza 60 segundos y la vuelve a leer al navegar o volver a la pestaña. Todo se valida antes de mostrarse.
- **Vehículos:** una consulta por placa exacta. No hay ruta que los liste y el resultado solo queda en memoria. Una
  placa mal escrita no genera consulta. `M` y `MO` se resuelven entre sí y se aceptan las formas de la SAT.
- **Si el servidor no responde**, la página lo dice; nunca muestra datos inventados.

## Funciones

| Función | Detalle | Código (`apps/publico/`) |
|---|---|---|
| Escáner de placas | Lee la foto **en el propio navegador** (Tesseract); la imagen no se envía | `src/features/vehiculos/` |
| Exportar a PDF, Excel y CSV | Se generan en el navegador; el CSV va protegido contra fórmulas | `src/lib/exportar/` |
| Recorrido guiado | Se abre solo en la primera visita a cada página; tiene botón para repetirlo | `src/features/recorrido/` |
| Aplicación instalable | Guarda solo archivos estáticos, nunca páginas ni datos. Sin conexión muestra un aviso | `src/features/pwa/`, `apps/publico/scripts/pwa.mjs` |
| Accesibilidad | Contraste, tamaño de texto, lectura en voz alta y búsqueda por voz del navegador | `src/components/PanelAccesibilidad.tsx`, `src/lib/` |
| Visitas y Google Analytics | [`auditoria-de-visitas.md`](auditoria-de-visitas.md), [`google-analytics.md`](google-analytics.md) | `src/features/{visitas,analitica}/` |

El sitio no usa cookies propias: las preferencias quedan en el almacenamiento del navegador.

## Compilación

```bash
PIA_URL_PUBLICA=https://pia.ejemplo.gob.gt PIA_ENTORNO=produccion npm run build:publico   # instalación
npm run build:publico -- --entorno local                                                  # pruebas en este equipo
```

`PIA_URL_PUBLICA` queda dentro del sitio (enlaces entre idiomas y para compartir). Después de compilar,
`apps/publico/scripts/postbuild.mjs` pone en cada página su política de seguridad de contenido (CSP), sin
`'unsafe-inline'`, y crea las direcciones sin idioma y los archivos de la aplicación instalable. Para revisar el
resultado, `npm run verificar:compilacion`. Para desarrollar, `npm run dev:publico` (`http://127.0.0.1:3100`; pasa `/api`
al servidor local).

## Tareas comunes

**Cambiar un texto:** en el panel ([`traducciones.md`](traducciones.md)). No hace falta compilar.

**Agregar una imagen al sitio:** ponga el original en `apps/publico/recursos/img/` y su nombre en `IMAGENES`
(`apps/publico/scripts/optimizar-imagenes.mjs`). Al compilar se convierte a WebP; en el código, `urlImagen()`. Lo que
no está en esa lista no se publica.

**Agregar una página:** carpeta en `apps/publico/src/app/[locale]/`, sus textos en `messages/es/`, entrada en
`src/lib/rutas.ts` y en `RUTAS_PUENTE` de `apps/publico/scripts/postbuild.mjs`. Si se puede ocultar o editar desde el
panel, siga también [`panel.md`](panel.md#agregar-una-pantalla).

**Agregar un idioma:** carpeta en `messages/` con su `_estado.json` y el código en `src/i18n/idiomas.ts`,
`packages/datos/src/textos-i18n.ts` y `packages/datos/src/visitas/esquema.ts`. La base también tiene la lista cerrada de
idiomas y paquetes: hace falta una [migración](base-de-datos.md#agregar-una-migración).

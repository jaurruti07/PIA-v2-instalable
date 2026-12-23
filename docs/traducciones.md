# Textos e idiomas

Todos los textos del sitio público se cambian en el panel (**Textos e idiomas**) o con un Excel, sin volver a
compilar. Paso a paso para quien edita: [`manual-de-usuario.md`](manual-de-usuario.md). Aquí está cómo funciona.

Idiomas: español (`es`), inglés (`en`), k'iche' (`quc`), q'eqchi' (`kek`), kaqchikel (`cak`), mam (`mam`), tz'utujil
(`tzj`) y poqomchi' (`poh`).

> **Las traducciones entregadas son automáticas y nadie las ha revisado.** Los seis idiomas mayas lo advierten en el
> sitio con un aviso de traducción preliminar; el inglés no lleva aviso, pero en el panel cuenta como borrador. Deben
> revisarlas hablantes de cada idioma.

## De dónde sale cada texto

1. Lo guardado en el panel para ese idioma.
2. El catálogo del idioma, que viene con el sitio: `apps/publico/messages/<idioma>/<espacio>.json`.
3. Lo guardado en el panel en español.
4. El catálogo en español, que siempre está completo.

Los catálogos se dividen en espacios: `comun` (encabezado, pie y avisos), `inicio`, `vehiculos`, `escaner`,
`exportar`, `directorio`, `tableros`, `canales` y `riesgo`.

Lo guardado en el panel va a `pia_textos_i18n` y, en la misma transacción, a los paquetes que lee el sitio:
`i18n_<idioma>`, y para el español uno por página (`i18n_es_<grupo>`). «Restaurar» borra lo guardado y vuelve al
catálogo.

**Cuándo lo ve el visitante:** el navegador reutiliza su copia durante 60 segundos y la vuelve a leer al navegar o al
volver a la pestaña. «Ver en el sitio público» abre la página con la versión nueva de inmediato.

## Estados

| Estado | Significado |
|---|---|
| Revisado | Traducción guardada sobre el español vigente |
| Desactualizado | El español cambió después de traducir |
| Borrador | Traducción automática sin revisar |
| Faltante | Sin traducción: se ve el español. También cuenta así un texto idéntico al español, salvo siglas, cifras, correos y similares |
| No requiere traducción | Alguien indicó que se queda igual |

El aviso público de un idioma desaparece cuando su catálogo ya no tiene borradores, o al compilar con
`avisoPublico: false` en `messages/<idioma>/_estado.json`.

## Marcadores y apóstrofos

Los textos usan el formato ICU, donde el apóstrofo es un carácter especial y es también una letra frecuente en los
idiomas mayas.

- **Sin marcadores en el español** (casi todos): se escribe normal, `K'iche'`. El panel se encarga.
- **Con marcadores** (`{total}`, `{n, plural, …}`, `<b>…</b>`): deben quedar los mismos que en español, y un apóstrofo
  junto a una llave se escribe doble: `Je''{total}`. Si algo falta o sobra, el panel dice qué.

## Excel

Se exporta un libro con una hoja por página y dos columnas por idioma (texto y estado). Al importarlo se valida todo
antes de escribir y se muestra una vista previa con lo nuevo, lo cambiado y lo rechazado, con su motivo.

- La columna **Español no se importa**: el español se edita en el panel.
- Solo `.xlsx` sin macros, hasta 5 MB y 10 000 filas. Un texto que parezca fórmula se rechaza.
- Se aplica en lotes de 100. Si se interrumpe, vuelva a importar el mismo archivo: lo ya aplicado sale como «sin
  cambio». Un texto que otra persona cambió mientras tanto se omite y se informa.

## Permisos

| Qué | Módulo |
|---|---|
| Cualquier idioma distinto del español | Guía multilingüe (`multilingual-guide`) |
| Español de una página | El de esa página; encabezado, pie y portada, `portal` |

## Para desarrollo

- Un texto nuevo se agrega primero en `apps/publico/messages/es/`. Después, `npm run catalogos:admin` actualiza la
  copia que usa el panel (también lo hace `npm run build:admin`); con `-- --revisar` solo comprueba.
- Orden de resolución y validación: `packages/datos/src/textos-i18n.ts`. Excel: `packages/datos/src/admin/traducciones-excel.ts`.
- Pruebas: `packages/datos/test/textos-i18n.test.ts`, `packages/datos/test/admin/traducciones.test.ts`,
  `tests/e2e/admin/textos.spec.ts`.

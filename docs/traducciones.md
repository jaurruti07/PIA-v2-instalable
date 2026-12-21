# Textos e idiomas: edición desde el panel, Excel y traducciones

Todo texto del sitio público (8 idiomas: `es`, `en`, `quc`, `kek`, `cak`, `mam`, `tzj`, `poh`) se puede
cambiar desde el panel («Textos e idiomas») o con un Excel, sin volver a compilar el sitio. Este documento
explica el modelo, el orden de resolución, los estados de revisión, el formato del Excel, los permisos,
cuándo ve el visitante un cambio y cómo migrar las ediciones del sitio heredado.

## Modelo

- **Catálogos** (en el repositorio, se compilan con el sitio): `apps/publico/messages/<idioma>/<espacio>.json`.
  Espacios: `comun` (encabezado, pie, avisos), `inicio`, `vehiculos`, `escaner`, `exportar`, `directorio`,
  `tableros`, `canales`, `riesgo`. El español es la base y siempre está completo.
- **Estado de cada catálogo:** `messages/<idioma>/_estado.json`
  (`{ origen: 'humana' | 'automatica', revisado, avisoPublico, nota }`). Hoy: `es` humano y revisado;
  `en` automático sin revisar **sin aviso público** (calidad aceptable; en el panel sus textos cuentan
  como borradores hasta que alguien los marque como revisados); los seis idiomas mayas, borradores
  automáticos **con aviso público**. Cuando hablantes revisen un idioma completo, cambie `revisado` a
  `true` y `avisoPublico` a `false` (o márquelos como revisados desde el panel: el aviso usa el resumen
  publicado, ver abajo).
- **Sobrescrituras** (Firestore, editadas en el panel): `pia_textos_i18n/<idioma>.<espacio>.<clave>`
  con `valor` (mensaje ICU, como en el catálogo), `estado` (`revisado` | `borrador` | `no_traducir`),
  `hash_es` (huella del español que vio quien tradujo), `updated_by`, `updated_at_iso`, `updatedAt`.
- **Paquetes públicos** (una lectura por paquete; los escribe el panel en la misma transacción que la
  sobrescritura):
  - `published_data/i18n_<idioma>` para cada idioma distinto del español:
    `{ textos: { <espacio>: { <clave>: <ICU> } }, resumen: { total, traducidos, borradores, faltantes } }`.
  - `published_data/i18n_es_<grupo>` para el español, uno por página: `portal` (comun + inicio),
    `vehiculos` (vehiculos + escaner + exportar), `directorio`, `tableros`, `canales`, `riesgo`. Así cada
    módulo escribe solo su paquete.
- Lecturas por página en el sitio: en español, 2 paquetes (`i18n_es_portal` + el de la página); en otro
  idioma, 3 (además `i18n_<idioma>`). Reemplazan a `texts_*` (que el sitio ya no lee).

## Orden de resolución (por clave)

1. Sobrescritura del idioma (`i18n_<idioma>`).
2. Catálogo del idioma (`messages/<idioma>`).
3. Sobrescritura del español (`i18n_es_<grupo>`).
4. Catálogo español.

Lo implementan `resolverMensaje` y `aplicarSobrescrituras` (`packages/datos/src/textos-i18n.ts`) con
pruebas en `packages/datos/test/textos-i18n.test.ts`. En el sitio, `ProveedorTextosCliente`
(`apps/publico/src/i18n/`) aplica las sobrescrituras sobre los catálogos de la página. Una sobrescritura
que no es ICU válido o que no conserva los marcadores del español se descarta (se ve el siguiente nivel).
Las `no_traducir` no se publican: el visitante ve el español (que es lo correcto).

## Estados en el panel

| Estado | Significado |
|---|---|
| Revisado | Traducción guardada en el panel (o importada) sobre el español vigente. |
| Desactualizado | Traducción hecha sobre otro español: el español cambió después (`hash_es` distinto, o catálogo traducido y español editado en el panel). |
| Borrador | Traducción automática sin revisar (catálogo de un idioma con `revisado: false`, o sobrescritura `borrador`). |
| Faltante | Sin traducción: el visitante ve el español. |
| No requiere traducción | El operador indicó que el texto se queda igual que en español (nombres propios, siglas, cifras). |

**Sin traducir:** un texto del catálogo de un idioma **igual al español** cuenta como faltante, salvo
que parezca legítimamente igual (heurística `pareceNoTraducible`: siglas, nombres propios cortos,
direcciones de correo o web, cifras, textos sin letras). Para los demás casos el operador usa «No
requiere traducción». El porcentaje del selector de idioma del sitio usa la misma cuenta.

## Pantalla «Textos e idiomas» (panel)

- Selector de idioma, filtros por página y estado, búsqueda sin acentos «Buscar texto» (en la traducción, el español y, sin mostrarla, la clave técnica);
  totales por estado (clicables); el español vigente al lado de cada traducción; contexto de cada texto.
- Guardar por texto con **concurrencia optimista**: si otro operador cambió el mismo texto, se avisa y no
  se pisa. Cada guardado escribe la sobrescritura, el paquete (con su resumen) y la bitácora.
- Acciones por texto: Guardar, Deshacer, Marcar como revisado, No requiere traducción, Restaurar (vuelve
  al catálogo). En lote: «Marcar como revisado (lista filtrada)», «Republicar», Excel.
- Enlace «Ver en el sitio público» (también en «Apariencia» y «Guía multilingüe»): abre la página en el
  idioma con `?actualizar=1`. El origen sale de la configuración del entorno (`urlSitioPublico` en
  `scripts/firebase/entornos/<entorno>.config.js`; en emuladores `PIA_URL_PUBLICA` o
  `http://127.0.0.1:5050`).

### Marcadores y apóstrofos (ICU)

Los catálogos son mensajes ICU (next-intl): en ICU el apóstrofo es carácter de escape. Muchas palabras
mayas terminan en apóstrofo (`K'iche'`, `Q'eqchi'`), así que:

- **Texto sin marcadores en el español** (la gran mayoría): el operador escribe el texto natural, con
  apóstrofos y llaves; el panel lo guarda escapado (`'` → `''`, `{` → `'{'`) y lo muestra sin escapar.
  También se conservan los espacios del principio y final del español.
- **Texto con marcadores** (`{total}`, `{n, plural, …}`, `<b>…</b>`): el operador edita el ICU. Se valida
  con `@formatjs/icu-messageformat-parser` y se compara la estructura con el español: mismos argumentos
  y tipos, mismas etiquetas, plural/select con `other`. El error dice qué falta o sobra; si el texto
  tiene un apóstrofo junto a una llave, el mensaje explica que se escribe doble (`Je''{total}`).
- Pruebas: `packages/datos/test/textos-i18n.test.ts` y `test/admin/traducciones.test.ts` (palabras mayas
  con apóstrofo pegado a llaves, ida y vuelta por Excel).

## Excel

- **Exportar** (todos los idiomas): hoja «Instrucciones» y una hoja por página. Columnas: Espacio, Clave,
  Contexto, Español (es), y por idioma `<Nombre> (<código>)` y `Estado (<código>)`. Todas las celdas son
  de tipo texto (nunca fórmulas); encabezado y primeras columnas fijos. Los textos van como se ven
  (apóstrofos naturales) salvo los que tienen marcadores, que van en ICU.
- **Importar** (`.xlsx`, hasta 5 MB, 60 MB descomprimido, 10 000 filas, 40 columnas, 20 hojas). Todo se
  valida **antes** de escribir y se muestra una vista previa por idioma (nuevos / cambiados / sin cambio /
  rechazados) con la lista de cambios y un informe CSV de rechazos. Se rechaza: archivos que no son
  `.xlsx` (incluido `.xls`), con macros (`vbaProject.bin`) o bombas zip; celdas que no son texto; textos
  que empiezan con `= + - @`, tabulador o retorno (inyección de fórmulas; salvo que el español empiece
  así); claves o páginas desconocidas, `__proto__`/`constructor`; duplicados; columnas de idioma
  desconocidas o repetidas (se ignoran con aviso); HTML o caracteres de control; más de 4000 caracteres;
  marcadores ICU distintos del español; idiomas o páginas sin permiso.
- **Columna Español:** sus cambios **no se aplican** (el español se edita en el panel); la vista previa
  los cuenta. Las traducciones de esas filas se comparan con el español vigente.
- **Aplicar** (tras confirmar): lotes de 100 en transacciones; cada texto comprueba su versión (si otro
  operador lo cambió mientras tanto, se omite y se informa). Se reconstruyen los paquetes afectados y se
  escribe **una** entrada de bitácora. Si falla a medias, reimportar el mismo archivo es seguro: lo ya
  aplicado sale como «sin cambio».
- Bibliotecas: `write-excel-file` y `read-excel-file` (no SheetJS), cargadas solo al pulsar los botones.

## Permisos (reglas de Firestore)

- Leer `pia_textos_i18n`: operadores activos (listas de hasta 500). Paquetes `i18n_*`: lectura pública.
- Traducciones (idiomas distintos del español) y `i18n_<idioma>`: módulo `multilingual-guide`.
- Español de una página y su `i18n_es_<grupo>`: el módulo de esa página (`portal`, `vehiculos`,
  `directorio`, `tableros`, `canales`, `riesgo`).
- Las reglas validan la forma del documento (campos exactos, `docId` = id, clave segura, estado, huella,
  texto plano ≤ 4000 sin HTML ni caracteres de control, `updated_by` = correo de quien escribe,
  `updatedAt` del servidor) y el tamaño del paquete. «Restaurar» borra la sobrescritura (lo puede hacer
  quien la puede escribir) y la quita del paquete en la misma transacción; los paquetes no se borran.
  Pruebas de ataque: `tests/rules/textos-i18n.test.mjs`.

## Cuándo ve el visitante un cambio

El sitio guarda cada paquete en memoria y `sessionStorage` (`stale-while-revalidate`):

- Durante **60 s** desde la última lectura usa la copia sin red.
- Después la sigue mostrando pero la vuelve a leer **cuando se usa**: al abrir o navegar a una página, o
  al volver a la pestaña. Si cambió, la página se actualiza sola (sin recargar). Una pestaña inactiva no
  lee nada.
- `?actualizar=1` (enlace del panel) descarta la copia y lee de nuevo; el parámetro se quita de la
  dirección. No hace nada más.
- Copias de más de 24 h no se usan.

Peor caso de lecturas: antes, 1 lectura por paquete cada 5 min por pestaña y el cambio tardaba hasta
5 min (más mientras la pestaña tuviera la copia en `sessionStorage`); ahora, como mucho 1 lectura por
paquete cada 60 s por pestaña **en uso**, y el visitante ve el cambio en su próxima navegación o al
volver a la pestaña pasado ese minuto. El panel lo dice tras cada guardado.

## Aviso público de traducción automática

En los idiomas con `avisoPublico: true` (los mayas) aparece bajo el encabezado un aviso discreto
(`role="note"`), bilingüe (línea en el idioma si existe `comun.avisoTraduccion.texto`, y siempre en
español), que se puede cerrar (se recuerda por idioma en el navegador). Desaparece cuando el resumen
publicado no tiene borradores. El texto del aviso en cada idioma maya aún no está en los catálogos:
se traduce desde el panel (clave `comun:avisoTraduccion.texto`). En `es` y `en` no se muestra.

## Migración de las ediciones del sitio heredado

`scripts/firebase/migrar-textos-i18n.mjs` (lógica en `migracion-textos.mjs`, con pruebas):

- `pia_site_texts` (ediciones en español de `texts_<módulo>`) → sobrescrituras `es` «revisado»: las del
  portal van a `comun` (encabezado y pie) o `inicio`; las de cada página, a su espacio. Los
  encabezados y pies propios de directorio, tableros, canales y riesgo **no** se migran (ahora el
  encabezado es uno solo, del portal); se listan como omitidos.
- Diccionario de la Guía multilingüe (`multilingual.i18n`) → sobrescrituras «borrador» solo donde
  cambian lo que se ve (texto completo igual al español vigente). Un término que sigue igual al
  diccionario predeterminado de la semilla no pisa una traducción del catálogo (los traductores ya lo
  revisaron); sí se migra si el catálogo no traduce ese texto o si el panel personalizó el término. En el
  emulador: 1 edición en español y 41 borradores. El diccionario se sigue usando para los
  datos de los paquetes y no se borra; tampoco `pia_site_texts`.
- Idempotente: no pisa sobrescrituras existentes. Regenera los paquetes afectados y deja una entrada de
  bitácora (`MIGRACIÓN`).

```bash
npm run migrar:textos -- --simular        # emuladores: muestra el plan
npm run migrar:textos                     # emuladores: escribe
# Proyecto real (credenciales de gcloud auth application-default login), a propósito:
node scripts/firebase/migrar-textos-i18n.mjs --project pia-dev-6ffaa --proyecto-real --simular
node scripts/firebase/migrar-textos-i18n.mjs --project pia-dev-6ffaa --proyecto-real
```

Orden para un entorno real: desplegar reglas (`firebase deploy --only firestore:rules --project <id>`),
migrar, y desplegar los sitios. Hasta migrar, el sitio nuevo muestra el catálogo en lugar de las
ediciones heredadas (hoy solo una en dev: `porque.lead_intro` del portal).

## Catálogo del panel

`npm run catalogos:admin` (también lo corre la compilación del panel) genera
`packages/datos/src/admin/i18n/<idioma>.generado.ts` a partir de `messages/`; el panel los carga bajo
demanda al abrir un idioma. Una prueba unitaria falla si están desactualizados.

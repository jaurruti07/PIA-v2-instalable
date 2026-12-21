# Convenciones de código

Reglas del repositorio y **cómo se hace cumplir cada una**. Lo que una herramienta puede revisar lo
revisan los comandos de abajo, que se corren antes de cada entrega y que el pipeline de CI/CD debe
correr en cada cambio (el pipeline lo monta TI del CNC: ver [`pipeline.md`](pipeline.md); ejemplo en
`docs/ejemplos/github-actions/workflows/ci.yml`). Lo demás queda como regla de revisión de código.

Comandos de revisión (todos desde la raíz):

| Comando | Qué revisa | En el pipeline (recomendado) |
|---|---|---|
| `npm run lint` | ESLint (`eslint.config.mjs`, configuración única) + `npm run typecheck` (tsc en cada espacio de trabajo, `tests/e2e` y `tsconfig.json` de la raíz) | Bloquea |
| `npm run knip` | Archivos, exportaciones, tipos y dependencias sin uso (`knip.jsonc`); debe dar 0 hallazgos | Bloquea |
| `npm audit --omit=dev` | Avisos de seguridad en dependencias de producción | Bloquea |
| `npm run format:check` | Formato Prettier (`.prettierrc.json`) | No (ver «Formato») |
| `npm run test:unit`, `test:rules`, `test:ci:emulador` | Pruebas | Bloquean |

## Versiones y entorno

| Regla | Cómo se cumple |
|---|---|
| Node 22 (`.nvmrc`); `engines` admite `^22.12.0 \|\| ^24.0.0` (solo 22 está probado) | Los flujos de ejemplo usan `node-version-file: .nvmrc`; npm avisa si la versión no cumple `engines` |
| Java 21 para los emuladores (`firebase-tools` 15; la 16 exige Java 25) | `actions/setup-java` en el flujo de ejemplo |
| Next 16, React 19, next-intl 4, TypeScript 6, ESLint 10 (configuración plana) | `package-lock.json`; `npm ci` en el pipeline |
| Acciones de GitHub fijadas por SHA completo, con la versión en un comentario (flujos de ejemplo) | Revisión; Dependabot propone actualizaciones si TI activa `dependabot.yml` |
| `.editorconfig`: UTF-8, LF, 2 espacios, línea final | El editor |

## Idioma

| Regla | Cómo se cumple |
|---|---|
| Documentación, comentarios, textos de interfaz e identificadores propios en español (los datos y lectores son guatemaltecos); nombres heredados en inglés (`normalizePlate`, `BundleKey`…) se conservan | Revisión |
| Sitio público: todo texto visible sale de los catálogos (`apps/publico/messages/<idioma>/`) con next-intl | ESLint `react/jsx-no-literals` en `apps/publico/**/*.tsx` (se permiten signos y símbolos); la única excepción es `global-not-found.tsx`, que no tiene idioma |
| El panel es solo en español | — |

## Arquitectura

| Regla | Cómo se cumple |
|---|---|
| Las pantallas no hablan con Firebase: usan `datos()`/`sesion()` de `src/lib/datos.ts`. Solo ese archivo y `src/config/firebase.ts` conocen el motor (la rama autoalojada los reemplaza) | ESLint `no-restricted-imports` (`firebase`, `firebase-admin`, `@pia/datos/firebase`, `@pia/datos/admin/firebase`, `@/config/firebase`) en las apps |
| `@pia/datos` no depende de React ni de Next | ESLint `no-restricted-imports` en `packages/datos/src` |
| Conversiones JSON ⇄ documentos, validación y reglas de negocio viven en `@pia/datos` (una sola fuente: el panel, la semilla, el cargador y las pruebas de reglas usan las mismas funciones) | Revisión; pruebas de paridad (abajo) |
| Todo dato leído de Firestore pasa por `coerce*` (`validacion.ts`) antes de llegar a la interfaz | Revisión; pruebas de `@pia/datos` |
| La flota nunca se envía al navegador: consulta por placa exacta, una lectura por búsqueda | `firestore.rules` (sin `list` anónimo) y `tests/rules/` |
| Sin código ni dependencias sin uso | `npm run knip`; tsc con `noUnusedLocals`/`noUnusedParameters` |

## TypeScript

| Regla | Cómo se cumple |
|---|---|
| `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` | `tsconfig.base.json` (lo extienden todas las apps, el paquete y `tests/e2e`) |
| Una propiedad opcional que puede recibir `undefined` lo declara (`campo?: T \| undefined`) | `exactOptionalPropertyTypes` |
| Importaciones de solo tipo con `type` en línea | ESLint `@typescript-eslint/consistent-type-imports` |
| Sin promesas sueltas: `await`, o `void` con un comentario cuando es intencional | ESLint `no-floating-promises`, `no-misused-promises` |
| Sin `x!`: estreche el tipo (guardas, `?.`) o use `as T` cuando el invariante es evidente | ESLint `no-non-null-assertion` (desactivada solo en pruebas) |
| `switch` sobre uniones: exhaustivo o con `default` | ESLint `switch-exhaustiveness-check` |
| `===` salvo `== null` | ESLint `eqeqeq` |
| Reglas recomendadas y estilísticas con información de tipos | `typescript-eslint` `recommendedTypeChecked` + `stylisticTypeChecked` en todo el TS. Ajustes: `consistent-type-definitions` apagada (se usan `interface` y `type` según convenga); `non-nullable-type-assertion-style` apagada (choca con la prohibición de `!`); `prefer-nullish-coalescing` ignora textos, números y booleanos (`a \|\| b` con `''`/`0` es deliberado) |

## React y Next

| Regla | Cómo se cumple |
|---|---|
| Reglas de hooks y del compilador de React | ESLint `react-hooks` `recommended-latest` |
| Exportación estática: sin funciones de servidor en tiempo de ejecución, sin `next/image` (no hay optimizador) | `output: 'export'` en `next.config.ts`; `@next/next/no-img-element` apagada a propósito |
| Metadatos por página con `generateMetadata`; `metadataBase` sale de la URL pública del entorno; `alternates` con `alternativas()` (hreflang + `x-default`) | Revisión; `apps/publico/src/i18n/metadatos.ts` |
| Accesibilidad estricta | ESLint `jsx-a11y` `strict`. Excepciones con motivo en la línea: fondo del `<dialog>` (Esc cierra), `tabpanel` enfocable (patrón WAI-ARIA), foco inicial en «Cancelar» de una confirmación destructiva, eventos de ratón que tienen equivalente de teclado |

## Seguridad

| Regla | Cómo se cumple |
|---|---|
| Sin HTML crudo (`dangerouslySetInnerHTML`) | ESLint `react/no-danger` |
| Sin estilos en línea (`style={…}`): la CSP no permite `'unsafe-inline'`; los valores dinámicos se ponen por el DOM en un efecto | ESLint `react/forbid-dom-props`, `react/forbid-component-props`; `postbuild.mjs` falla ante manejadores en línea y avisa de atributos `style=`; `tests/unit/csp-*.test.mjs` |
| Sin `eval`, `new Function`, `javascript:` | ESLint `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`, `react/jsx-no-script-url` |
| Enlaces externos sin `opener` ni `referrer` | ESLint `react/jsx-no-target-blank` |
| Prohibido el paquete `xlsx` (SheetJS de npm, sin parches); Excel con `read-excel-file`/`write-excel-file` | ESLint `no-restricted-imports` en todo el código |
| URL e íconos de datos pasan por `safeHref`/`safeImageUrl`/`sanitizeIconClass` | Revisión; pruebas de `seguridad.ts` |
| Nunca nombres de personas; chasis y motor nunca son públicos | `scripts/exportar_publico.py` (fuera de este repositorio), `firestore.rules` y revisión |
| Ningún secreto en el repositorio; la configuración web de Firebase es pública por diseño | `.gitignore` (`seed.config.json`, `.env*`); `postbuild.mjs` revisa que el panel no lleve la semilla |
| `firestore.rules` | Plugin `@firebase/eslint-plugin-security-rules` en `npm run lint`; `tests/rules/` |
| Dependencias de producción sin avisos | `npm audit --omit=dev`; escáneres de Fluid Attacks (`docs/seguridad/fluid-attacks.md`) |

## Limpieza de textos de formulario

`limpiarTexto` (`packages/datos/src/admin/limpiar-texto.ts`) deja cada campo de una línea en NFC, sin
espacios en los bordes y con los espacios colapsados. Convierte en espacio común **este conjunto, y solo
este** (`RE_ESPACIO_NORMALIZABLE_G`, el mismo que usa `contarEspaciosEspeciales` para el aviso):

- separadores de espacio de Unicode (`\p{Zs}`) distintos del espacio común: U+00A0 (de no separación),
  U+1680, U+2000–U+200A (cuadratines, fino U+2009, ultrafino U+200A…), U+202F (fino de no separación),
  U+205F, U+3000 (ideográfico);
- tabulador y saltos de línea: U+0009, U+000A, U+000D.

Cuando un campo que la persona escribe, pega o edita tenía alguno, el aviso de «guardado» lo dice en
una frase («Se normalizaron 3 espacios especiales en «Horario»…»; con varios campos, «…: 1 en «Línea» y
1 en «Color»…»). Se cuentan en lo que envió el formulario, antes de limpiar. Los campos sin tocar se
escriben tal como estaban guardados (`conservarSinTocar`). Otros invisibles (U+200B, U+FEFF, controles,
U+2028/U+2029) no se convierten: la validación los rechaza con el motivo.

El conteo es el mismo en todos los módulos (Directorio, Canales, Vehículos, Tableros, Riesgo, Métricas,
KPIs e imágenes, Usuarios…): la capa de datos guarda los textos que recibe cada operación de escritura
(`textosCrudos`, a cualquier profundidad: listas de KPIs o métricas incluidas) y los compara con lo que
la transacción escribe. Apariencia (`ui-config.ts`) limpia con `\s`, que abarca este conjunto (y también
U+FEFF); el aviso cuenta solo los del conjunto. **Textos (traducciones)** son multilínea y llevan
marcadores ICU: ahí `normalizarEspaciosEnLinea` cambia uno por uno los `\p{Zs}` distintos del espacio
común y deja saltos de línea, espacios repetidos y bordes; el aviso de «Texto guardado» (y el de la
importación de Excel) dice cuántos.

Límite conocido: la **Guía Multilingüe** (guías por voz y diccionario, `multilingue.ts`) solo quita
caracteres de control (`limpiarTermino`); los espacios especiales se guardan como se escribieron y no
hay aviso. Su recorrido no promete otra cosa.

## Desactivar una regla

Solo en la línea, con el motivo después de `--`:

```ts
// eslint-disable-next-line jsx-a11y/no-autofocus -- confirmación destructiva: el foco va a Cancelar
```

Una directiva que ya no hace falta es un error (`reportUnusedDisableDirectives`). Nunca se desactiva
una regla para todo un archivo salvo con motivo (hoy solo `global-not-found.tsx`).

## Pruebas

| Regla | Cómo se cumple |
|---|---|
| Lógica de `@pia/datos` con pruebas Vitest (`packages/datos/test/`) | `npm run test:unit` |
| Paridad con el modelo heredado: el antiguo `js/firebase/model.js` se borró; sus resultados están congelados en `packages/datos/test/fixtures/modelo-heredado.json` y los reproduce `test/oraculo-heredado.ts` | Vitest. Para volver a grabar (solo si cambia deliberadamente una regla heredada): `git show 374cfe3:js/firebase/model.js > js/firebase/model.js`, correr Vitest con `PIA_GRABAR_HEREDADO=1` y borrar el archivo otra vez |
| Las pruebas contra emuladores dejan el emulador igual a la semilla | `npm run verificar:semilla` antes y después (`test:e2e`, `test:emulador`) |
| Nunca contra un proyecto real: pruebas solo con emuladores y cuentas desechables | Proyecto `demo-pia`; las pruebas no leen `seed.config.json` |

## Formato

Prettier (`.prettierrc.json`: 120 columnas, comillas simples, sin coma final) está configurado con
`npm run format` y `npm run format:check`, pero **el código todavía no se reformateó**: hacerlo cambiaría
casi todos los archivos. El reformateo en bloque irá en un commit dedicado (sin otros cambios, para que
`git blame` pueda ignorarlo con `.git-blame-ignore-revs`); hasta entonces `format:check` no debe bloquear el
pipeline. Mientras tanto, siga el estilo del archivo que edita (`.editorconfig`).

## Versiones retenidas a propósito

TypeScript 7, `firebase-tools` 16 (exige Java 25), FontAwesome 7 y el aviso de `tar` en las
dependencias de desarrollo de `firebase-tools` 15 (se corrige con la 16) quedan para una decisión
aparte.

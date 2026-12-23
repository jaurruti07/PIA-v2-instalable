# Convenciones de código

Reglas del repositorio y cómo se hace cumplir cada una. Lo que revisa una herramienta se corre antes de cada entrega
y en el pipeline ([`pipeline.md`](pipeline.md)); el resto es revisión de código.

| Comando | Qué revisa | ¿Bloquea? |
|---|---|---|
| `npm run lint` | ESLint (`eslint.config.mjs`) y tipos en todos los espacios de trabajo | Sí |
| `npm run knip` | Archivos, exportaciones y dependencias sin uso (`knip.jsonc`) | Sí |
| `npm audit --omit=dev` | Avisos de seguridad en dependencias de producción | Sí |
| `npm test` | Pruebas unitarias, del servidor y de integración | Sí |
| `npm run test:e2e` | Pruebas en navegador | Sí |
| `npm run format:check` | Formato | No (ver «Formato») |

Node 22 (`.nvmrc`); `engines` admite también la 24, sin probar. `npm ci` instala las versiones exactas de
`package-lock.json`.

## Idioma

- Documentación, comentarios, textos de interfaz e identificadores nuevos, en español. Los nombres en inglés que ya
  existen se conservan.
- En el sitio público, todo texto visible sale de `apps/publico/messages/` (ESLint `react/jsx-no-literals`).
- El panel es solo en español.

## Arquitectura

| Regla | Cómo se cumple |
|---|---|
| Las pantallas piden datos solo por `src/lib/datos.ts` | ESLint `no-restricted-imports` |
| Las apps no importan código del servidor (`@pia/datos/admin/motor`, `/servidor`, `/almacen`, `@pia/servidor`, `pg`, `express`) | ESLint |
| `@pia/datos` no depende de React, Next, `pg` ni Express | ESLint |
| Sin Firebase ni otra nube | ESLint, `tests/unit/sin-nube.test.mjs`, `npm run verificar:compilacion` |
| Validación, conversiones y reglas de negocio, una sola vez y en `@pia/datos` | Revisión |
| Lo que llega de la base o de la red pasa por `coerce*` antes de mostrarse | Revisión y pruebas de `@pia/datos` |
| Los permisos los decide el servidor; el panel solo oculta | `apps/servidor/test/permisos.test.ts` |
| La flota nunca se lista en público: una placa exacta por consulta | `apps/servidor/test/publico.test.ts` |
| Una migración aplicada no se edita | `migrar` se detiene ([`base-de-datos.md`](base-de-datos.md#agregar-una-migración)) |

## TypeScript y React

- `tsconfig.base.json` activa `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` y las demás
  comprobaciones estrictas. ESLint usa las reglas con información de tipos de `typescript-eslint`.
- Sin `x!` (salvo en pruebas): estreche el tipo. Sin promesas sueltas. `switch` exhaustivo. `===`, salvo `== null`.
- Importaciones de solo tipo con `type` en línea.
- Exportación estática: sin funciones de servidor de Next y sin `next/image`.
- Accesibilidad: ESLint `jsx-a11y` estricto y pruebas con axe en las dos aplicaciones.

## Seguridad

| Regla | Cómo se cumple |
|---|---|
| Sin `dangerouslySetInnerHTML`, `eval`, `new Function` ni `javascript:` | ESLint |
| Sin `style={…}`: la CSP no admite estilos en línea | ESLint y `tests/unit/csp-*.test.mjs` |
| URL e íconos que vienen de datos pasan por `safeHref`, `safeImageUrl` y `sanitizeIconClass` | Revisión y pruebas |
| SQL con nombres del catálogo y valores siempre como parámetros | Revisión y `apps/servidor/test/bd/documentos.test.ts` |
| Excel con `read-excel-file` y `write-excel-file`, nunca `xlsx` | ESLint |
| Nunca nombres de personas; chasis y motor nunca son públicos | Revisión; esas columnas no existen en la base |
| Ningún secreto en el repositorio ni en los registros | `.gitignore` y revisión |

Controles del servidor: [`seguridad/owasp-top10.md`](seguridad/owasp-top10.md).

## Limpieza de textos de formulario

`limpiarTexto` (`packages/datos/src/admin/limpiar-texto.ts`) deja cada campo de una línea en Unicode NFC, sin espacios
en los bordes ni repetidos. Convierte en espacio común **solo este conjunto** (`RE_ESPACIO_NORMALIZABLE_G`):

- los separadores de espacio de Unicode (`\p{Zs}`): U+00A0, U+1680, U+2000 a U+200A, U+202F, U+205F y U+3000;
- tabulador y saltos de línea: U+0009, U+000A y U+000D.

Si la persona escribió o pegó alguno, el aviso de guardado dice cuántos y en qué campo. Los campos que no tocó se
guardan como estaban. Otros invisibles (U+200B, U+FEFF, controles) no se convierten: la validación los rechaza.

En **Textos e idiomas** se respetan los saltos de línea y los espacios repetidos: solo se cambian los `\p{Zs}`, uno
por uno. Límite conocido: la **Guía multilingüe** solo quita caracteres de control y no avisa de espacios especiales.

## Desactivar una regla

Solo en la línea y con el motivo después de `--`:

```ts
// eslint-disable-next-line jsx-a11y/no-autofocus -- confirmación destructiva: el foco va a Cancelar
```

Una directiva que ya no hace falta es un error.

## Pruebas

| Dónde | Qué prueba | Necesita |
|---|---|---|
| `tests/unit/` | CSP, manual, aplicación instalable, ausencia de servicios de nube | — |
| `packages/datos/test/` | Reglas de negocio | — |
| `packages/datos/test/admin/*integracion*` | Cliente del panel contra el servidor real | PostgreSQL |
| `apps/servidor/test/` | API, sesión, permisos, esquema y comandos | PostgreSQL |
| `tests/e2e/` | Sitio y panel compilados, en navegador | PostgreSQL y Chrome |

**Solo contra bases desechables: las pruebas las borran.** Cómo prepararla:
[`pipeline.md`](pipeline.md#base-de-pruebas). Las contraseñas de las pruebas se generan en cada corrida; no las
escriba en archivos.

`packages/datos/test/fixtures/modelo-heredado.json` guarda resultados de referencia de las reglas de negocio
originales y no se edita. Si una prueba contra él falla, cambió una regla que se debía conservar.

## Formato

Prettier está configurado (`.prettierrc.json`), pero el código no se ha reformateado: siga el estilo del archivo que
edita. Si se decide aplicar `npm run format`, que sea en un commit aparte, sin otros cambios.

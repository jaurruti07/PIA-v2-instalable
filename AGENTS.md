# Instrucciones para agentes de programación

Portal PIA, rama Firebase: npm workspaces con `apps/publico` (sitio público), `apps/admin` (panel) y
`packages/datos` (`@pia/datos`). Contexto general en `README.md`; reglas completas y cómo se hacen
cumplir en `docs/convenciones.md`. Next 16 cambió APIs: lea `apps/*/AGENTS.md` y la documentación en
`node_modules/next/dist/docs/` antes de escribir código de Next.

## No negociable

- Antes de terminar: `npm run lint` y `npm run knip` sin hallazgos, y las pruebas afectadas
  (`npm run test:unit`; con emuladores, `test:rules:local`, `test:emulador`, `test:e2e`).
- Corrija los hallazgos; no desactive reglas. Si una excepción es legítima, desactívela en la línea con
  `-- motivo`.
- Español en documentación, comentarios, textos de interfaz e identificadores nuevos.
- Textos visibles del sitio público solo desde los catálogos de next-intl.
- Sin `style={…}`, sin `dangerouslySetInnerHTML`, sin `eval`, sin el paquete `xlsx`.
- Firebase solo en `src/lib/datos.ts` / `src/config/firebase.ts` de cada app y en `@pia/datos`.
- Reglas de negocio y conversiones en `@pia/datos`, una sola vez.
- La flota nunca va al navegador (consulta por placa exacta). Nunca nombres de personas; chasis y motor
  nunca son públicos.
- Solo emuladores (`demo-pia`): nunca un proyecto real, y nunca el proyecto `pia-portal-integridad`.
- No lea ni escriba `.env*` ni `scripts/firebase/seed.config.json` (ni imprima la cuenta que contiene).
- No corra dos compilaciones o dos `test:e2e` a la vez (comparten `dist/publico`, `dist-admin` y el
  emulador). Deje el emulador igual a la semilla (`npm run verificar:semilla`).
- No reformatee archivos con Prettier fuera del commit dedicado (ver `docs/convenciones.md`).
- El repositorio no tiene CI activa: el pipeline lo monta TI del CNC (`docs/pipeline.md`). Los flujos de
  `docs/ejemplos/github-actions/` son ejemplos; no los copie a `.github/` sin que se pida.
- La versión autoalojada (Express + PostgreSQL) vive en otra rama y se entrega en su propio paquete.

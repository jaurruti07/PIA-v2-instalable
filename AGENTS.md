# Instrucciones para agentes de programación

Portal PIA, versión autoalojada: npm workspaces con `apps/publico` (sitio público), `apps/admin` (panel),
`apps/servidor` (Express + PostgreSQL) y `packages/datos` (`@pia/datos`). Contexto general en `README.md`;
contrato entre las piezas en `docs/arquitectura-autoalojada.md`; reglas de código en `docs/convenciones.md`;
instalación en `docs/despliegue-autoalojado.md`, con sus archivos en `instalacion/`.
Next 16 cambió APIs: lea `apps/admin/AGENTS.md` o `apps/publico/AGENTS.md` y la documentación en
`node_modules/next/dist/docs/` antes de escribir código de Next.

## No negociable

- Antes de terminar: `npm run lint` y `npm run knip` sin hallazgos, y las pruebas afectadas (`test:unit`; con una
  base desechable, `test:servidor`, `test:integracion` y `test:e2e`).
- Corrija los hallazgos; no desactive reglas. Si una excepción es legítima, desactívela en la línea con
  `-- motivo`.
- Español en documentación, comentarios, textos de interfaz e identificadores nuevos.
- Textos visibles del sitio público solo desde los catálogos de next-intl.
- Sin `style={…}`, sin `dangerouslySetInnerHTML`, sin `eval`, sin el paquete `xlsx`.
- Sin Firebase ni otra nube. Las apps piden datos solo por `src/lib/datos.ts`; nunca importan
  `@pia/datos/admin/motor`, `/servidor` ni `/almacen`, que corren en el servidor.
- Los permisos y las validaciones los hace cumplir el servidor; lo que oculta el panel es solo comodidad.
- Reglas de negocio y conversiones en `@pia/datos`, una sola vez.
- La flota nunca va al sitio público (consulta por placa exacta). Nunca nombres de personas; chasis y motor nunca
  son públicos.
- El puerto público nunca monta rutas del panel.
- Una migración ya aplicada no se edita: se agrega otra.
- Pruebas solo contra bases desechables en esta máquina, nunca contra la de una institución.
- `instalacion/` y la guía cambian juntas: una variable, un puerto, una ruta o un mensaje de un comando que cambie en
  el código se corrige en `pia.env.ejemplo` y en `docs/despliegue-autoalojado.md`, y se vuelve a correr ese paso.
  Los scripts pasan `bash -n` y `shellcheck`. Ningún valor real en los ejemplos.
- No lea ni escriba `.env*` ni `scripts/firebase/seed.config.json`.
- No corra dos compilaciones o dos `test:e2e` a la vez (comparten `dist/publico` y `dist-admin`).
- No reformatee archivos con Prettier fuera del commit dedicado (ver `docs/convenciones.md`).

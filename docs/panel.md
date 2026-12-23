# Panel de administración

`apps/admin`: aplicación Next.js exportada como archivos estáticos en `dist-admin/`, solo en español. La entrega el
puerto del panel, que debe publicarse **solo en la red interna**. Este documento es para quien mantiene el código; para
usarlo, [`manual-de-usuario.md`](manual-de-usuario.md); para administrar cuentas,
[`alta-de-usuarios.md`](alta-de-usuarios.md).

## Cómo funciona

```
Pantalla → src/lib/datos.ts → POST /api/admin/operaciones/<método> → motor de @pia/datos → PostgreSQL
```

- La pantalla valida para avisar pronto; **el servidor vuelve a validar y decide los permisos** en cada solicitud.
- Los métodos admitidos son una lista cerrada (`packages/datos/src/admin/operaciones.ts`). El motor
  (`packages/datos/src/admin/motor/`) corre en el servidor.
- Rutas, errores y reglas de la API: [`arquitectura-autoalojada.md`](arquitectura-autoalojada.md#5-api-del-panel-puerto-del-panel).

Al guardar:

1. **Nadie pisa a nadie.** Cada registro lleva su versión; si otra persona lo cambió, el guardado se rechaza con un
   aviso. Guardar sin cambios no escribe nada.
2. **Bitácora en la misma transacción**, con el valor anterior y el nuevo de cada campo.
3. **Publicación.** Después se rearma el paquete público de la página. Si ese paso falla, el cambio queda guardado y el
   panel ofrece «Reintentar publicación». En Inicio, administración puede comparar lo publicado con la base y volver a
   generarlo («Republicar datos públicos»).

**Placas.** Se guardan normalizadas (`O-648BCB`). Se aceptan las formas de la SAT (`O0-`, `P0-`); con `M0-`, que puede
ser moto o moto oficial, el panel obliga a elegir `M` o `MO`.

## Pantallas y permisos

| Pantalla | Ruta | Quién entra (módulo) |
|---|---|---|
| Inicio, Ayuda, Cambiar contraseña | `/`, `/ayuda/`, `/cuenta/contrasena/` | Toda cuenta activa |
| Vehículos e Instituciones | `/vehiculos/`, `/vehiculos/instituciones/` | `vehiculos` |
| Directorio de Acceso | `/directorio/` | `directorio` |
| Canales por la Integridad | `/canales/` | `canales` |
| Tu Gobierno en Números | `/tableros/` | `tableros` |
| Riesgo en la Mira | `/riesgo/` | `riesgo` |
| Métricas de portada | `/metricas/` | `portal` |
| Visibilidad de páginas | `/paginas/` | `page-visibility` o `portal` |
| Textos e idiomas | `/textos/` | El de cada página; traducciones, `multilingual-guide` |
| KPIs e imágenes de fondo | `/apariencia/` | El de cada página |
| Guía multilingüe | `/guia-multilingue/` | `multilingual-guide`, `guide`, `portal` o `canales` |
| Usuarios | `/usuarios/` | Solo administración |
| Bitácora | `/bitacora/` | `audit` |
| Visitas | `/visitas/` | Administración, o `visits` marcado expresamente |
| Guía técnica | `/guia-tecnica/` | Solo administración |

Administración entra a todo. Fuente: `packages/datos/src/admin/permisos.ts`; menú y rutas,
`apps/admin/src/lib/rutas.ts`.

## Piezas comunes

En `apps/admin/src/components/`. Úselas en lugar de crear otras:

| Pieza | Para qué |
|---|---|
| `Marco`, `Pagina` | Menú, encabezado y franja «Visible en el portal» u «Oculta» |
| `EspacioModulo`, `Pestanas` | Módulo con pestañas: registros, textos, KPIs e imágenes. `?pestana=` abre una |
| `Tabla` | Listas; en pantallas angostas cada fila es una tarjeta |
| `FormularioDialogo`, `Dialogo`, `Campo` | Formularios. Avisan antes de perder cambios y llevan el foco al primer error |
| `CambiosPendientes` | Un solo mecanismo de «hay cambios sin guardar» para diálogos y editores |
| `Confirmar`, `Reautenticar`, `Avisos` | Confirmar, volver a pedir la contraseña y mostrar resultados |
| `SelectorIcono`, `Recorrido` | Íconos incluidos en el panel y recorridos guiados |

Estilos y colores: `apps/admin/src/styles/admin.css`. Los pares de texto y fondo cumplen WCAG AA (4.5:1) y los bordes
de los campos, 3:1. Las pruebas con axe (WCAG 2.x A y AA) corren **sin excepciones**.

La CSP del panel no admite recursos de otros sitios: fuentes, íconos e imágenes van incluidos.

## Ayuda

`apps/admin/src/lib/ayuda.ts` es la única fuente del recorrido guiado de cada pantalla, de la página Ayuda y de
[`manual-de-usuario.md`](manual-de-usuario.md). Si cambia una pantalla, cambie ese archivo y corra
`npm run manual:generar`; `-- --revisar` solo comprueba que el manual esté al día.

## Agregar una pantalla

1. Tipos, conversión y validación en `packages/datos/src/admin/`.
2. Métodos en `AdminData`, su implementación en `motor/` y su nombre en `operaciones.ts` (el compilador avisa si falta).
3. Tabla nueva: [migración](base-de-datos.md#agregar-una-migración) y `apps/servidor/src/bd/catalogo.ts`.
4. Permiso en `permisos.ts` y entrada en `rutas.ts`.
5. Pantalla en `apps/admin/src/app/(panel)/<ruta>/`, con las piezas comunes.
6. Ayuda en `ayuda.ts`.
7. Pruebas: reglas en `packages/datos/test/admin/`, permisos en `apps/servidor/test/permisos.test.ts` y pantalla en
   `tests/e2e/admin/`.

Para desarrollar en local: [`apps/admin/README.md`](../apps/admin/README.md).

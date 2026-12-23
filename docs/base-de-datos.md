# Base de datos

Una sola base PostgreSQL 17. El esquema completo, con sus restricciones y permisos, está en
[`apps/servidor/migraciones/001_esquema_inicial.sql`](../apps/servidor/migraciones/001_esquema_inicial.sql);
este documento lo explica. Crear la base y sus cuentas: [`despliegue-autoalojado.md`](despliegue-autoalojado.md).
Respaldar y restaurar: [`respaldo-y-restauracion.md`](respaldo-y-restauracion.md).

## Cómo se usa

- **El sitio público no lee las tablas de contenido.** Cada vez que alguien guarda en el panel, el servidor
  vuelve a armar el **paquete** de esa página (un documento JSON ya validado) y lo guarda en
  `pia_paquetes_publicados`. El sitio lee solo paquetes, y los vehículos de uno en uno, por placa exacta.
- **Todo cambio del panel es una transacción** que incluye su entrada en la bitácora: no hay cambio sin
  registro ni registro sin cambio.
- **Dos barreras de validación:** las reglas de `@pia/datos` (con mensajes para la persona) y, detrás, los
  `CHECK` y llaves foráneas de la base. Las llaves foráneas se comprueban al confirmar la transacción.
- **No edite las tablas a mano.** Se saltaría la bitácora y el sitio no mostraría el cambio hasta que un
  administrador use «Republicar datos públicos» en Inicio.

## Tablas

Una columna opcional sin dato queda en `NULL`. Listas y mapas van en `jsonb`.

### Paquetes públicos

| Tabla | Para qué |
|---|---|
| `pia_paquetes_publicados` | Lo que lee el sitio: un renglón por paquete. Los nombres permitidos están en un `CHECK` |
| `pia_publicacion_pendiente` | Paquetes que no se pudieron rearmar después de guardar; el panel ofrece reintentarlo |

### Contenido de las páginas

| Tabla | Para qué |
|---|---|
| `pia_portal_metricas` | Cifras y gráficas de la portada (una fila) |
| `pia_directorio_acceso` | Instituciones del Directorio |
| `pia_directorio_enlaces` | Enlaces de cada institución (solicitud u oficio) → `pia_directorio_acceso` |
| `pia_canales_integridad`, `pia_canales_config` | Canales de denuncia y configuración de la página (una fila) |
| `pia_tableros_gobierno` | Tu Gobierno en Números |
| `pia_riesgo_ciclos` | Ciclos de medición de Riesgo en la Mira |
| `pia_riesgo_instituciones` | Resultado de cada institución → `pia_riesgo_ciclos` |
| `pia_riesgo_frecuentes` | Preguntas frecuentes de Riesgo |

### Vehículos

Solo campos públicos: nunca chasis, motor ni nombres de personas.

| Tabla | Para qué |
|---|---|
| `pia_vehiculos_instituciones` | Catálogo de instituciones con flota |
| `pia_vehiculos_institucion_criterios`, `pia_vehiculos_institucion_documentos` | Criterios y documentos de cada institución |
| `pia_vehiculos` | La flota. Clave: `veh_` + placa normalizada. `year` = 0 significa «no indicado» |

`pia_vehiculos.fk_institucion_doc_id` puede ir vacía: vehículo de una institución que no está en el catálogo.
La llave foránea está en `institucion_ref`, columna calculada que en ese caso vale `NULL`.

### Apariencia y textos

| Tabla | Para qué |
|---|---|
| `pia_pages_visibility` | Páginas visibles u ocultas |
| `pia_modules_ui_kpis`, `pia_modules_ui_backgrounds`, `pia_modules_ui_section_images` | Indicadores, fondos e imágenes por página |
| `pia_textos_i18n` | Textos editados, por idioma ([`traducciones.md`](traducciones.md)) |
| `pia_multilingual_guide` | Guías por voz y diccionario |
| `pia_site_texts` | Textos de un modelo anterior; el panel solo los lee |

### Administración (internas)

Nada de esto lo puede leer la cuenta del sitio público.

| Tabla | Para qué |
|---|---|
| `pia_users_roles` | Usuarios del panel: rol, módulos, estado, número de operador |
| `pia_cuentas` | Acceso de cada usuario: correo, `scrypt` de la contraseña, bloqueo → `pia_users_roles` |
| `pia_sesiones`, `pia_enlaces_contrasena` | Sesiones abiertas y enlaces de un solo uso → `pia_cuentas`. Se guarda la huella SHA-256, no el valor |
| `pia_contadores` | Último número de operador y altas recientes por administrador |
| `pia_audit_logs` | Bitácora. No tiene llave a los usuarios: la entrada sobrevive a la cuenta |
| `pia_visitas`, `pia_visitas_depuraciones` | Auditoría de visitas y días borrados ([`auditoria-de-visitas.md`](auditoria-de-visitas.md)) |
| `pia_migraciones` | Migraciones aplicadas y su huella |

Al quitar un usuario se borran en cascada su cuenta, sus sesiones y sus enlaces.

## Usuarios y permisos

Los permisos se dan a dos **grupos** ([`apps/servidor/bd/roles.sql`](../apps/servidor/bd/roles.sql)), y cada
cuenta de conexión pertenece a uno.

| Cuenta sugerida | Variable | Quién la usa | Qué puede |
|---|---|---|---|
| `pia_publico` (grupo `pia_lectura_publica`) | `PIA_BD_PUBLICO_URL` | Puerto público | Leer los paquetes y los campos públicos de `pia_vehiculos`; agregar visitas |
| `pia_admin` (grupo `pia_panel`) | `PIA_BD_ADMIN_URL` | Puerto del panel, `crear-usuario`, `depurar` | Leer y cambiar el contenido, los usuarios y las sesiones. **Bitácora y registro de depuraciones: solo leer y agregar.** Visitas: leer y borrar |
| `pia_dueno` | `PIA_BD_MIGRACIONES_URL` | `migrar` y los comandos de carga | Todo. El servidor no la usa ni debe poder leerla |

`pia_publico` y `pia_admin` **no deben ser dueños ni superusuarios**: la bitácora solo es inalterable para una
cuenta que no lo sea.

## Cómo entran y salen los datos

Instalado: `node --env-file=<archivo> dist-servidor/<comando>.mjs …`. En desarrollo: `npm run <comando> -- …`.
Los cuatro primeros usan `pia-migraciones.env`; `depurar`, `pia.env`. Todas las cargas son todo o nada.

| Comando | Qué hace |
|---|---|
| `migrar` | Crea o actualiza las tablas |
| `cargar-semilla` | Contenido inicial de todas las páginas, con vehículos **ficticios**. Con contenido ya cargado se niega |
| `cargar-vehiculos <vehiculos_publicos.json>` | Agrega y actualiza la flota. Exige el catálogo de instituciones cargado |
| `importar-respaldo <respaldo.json> [<flota.json>]` | Trae lo descargado del panel con «Exportar todo» y «Exportar la flota completa», de esta versión o de la de Firebase |
| `depurar` | Borra sesiones y enlaces vencidos. El servidor ya lo hace cada hora |

`--reemplazar` borra antes de cargar. Lea qué borra cada uno:

- `cargar-semilla --reemplazar`: **todo el contenido**, también la flota y los textos editados. No toca
  usuarios ni bitácora.
- `cargar-vehiculos --reemplazar`: toda la flota. Es lo que hay que usar para sustituir los vehículos ficticios
  antes de abrir el sitio.
- `importar-respaldo --reemplazar`: las tablas que trae el archivo.

**Flota.** El comando no corrige: omite lo que no cumple y dice cuántos y por qué. Una institución se busca en el
catálogo por siglas y luego por nombre; sin pareja, el vehículo entra sin vincular. Lo que había queda en
`flota-anterior-<fecha>.json`, junto al archivo de entrada; se restaura con `importar-respaldo … --reemplazar`.

**Traer los datos de la versión en Firebase.** Los pasos están en
[`despliegue-autoalojado.md`](despliegue-autoalojado.md). El contenido y la flota se importan **juntos**, porque los
vehículos dependen de las instituciones. Las cuentas llegan sin contraseña y las que ya existían aquí no se tocan. La
bitácora y las visitas no vienen.

**Visitas.** No se borran solas: las borra un administrador en Visitas > Conservación
([`auditoria-de-visitas.md`](auditoria-de-visitas.md)).

## Lo que no contiene el respaldo del panel

«Exportar todo» sirve para mover contenido, **no sustituye a `pg_dump`**. No incluye:

- la flota (va aparte, en «Exportar la flota completa»);
- contraseñas, sesiones y enlaces;
- bitácora, visitas y registro de depuraciones;
- quién editó por última vez las imágenes de sección y la guía multilingüe;
- contadores y paquetes publicados, que se vuelven a armar al importar.

## Agregar una migración

1. Cree `apps/servidor/migraciones/NNN_nombre.sql` con el número siguiente (minúsculas, números y guiones
   bajos). Incluya los `GRANT` de lo que agregue: una tabla nueva no hereda permisos.
2. Si cambia tablas o columnas de contenido, actualice `apps/servidor/src/bd/catalogo.ts`. Una prueba compara el
   catálogo con la base.
3. `npm run test:servidor` y `npm run build:servidor` (copia las migraciones a `dist-servidor/`).
4. En el servidor: respaldo, `migrar` y reinicio.

Cada archivo corre en su propia transacción. **Una migración aplicada no se edita ni se borra:** `migrar` guarda
su huella y se detiene si cambió, si falta o si aparece una nueva con número anterior a la última aplicada.

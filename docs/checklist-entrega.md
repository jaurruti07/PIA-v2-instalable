# Entregables

Qué contiene esta entrega y qué falta para cerrarla. **Hecho:** está en el paquete. **Pendiente:** no existe todavía, y
se dice a quién le toca.

## 1. Software

| Entregable | Estado | Dónde |
|---|---|---|
| Sitio público | Hecho | `apps/publico` |
| Panel de administración | Hecho | `apps/admin` |
| Servidor y comandos de instalación y carga | Hecho | `apps/servidor` |
| Reglas de negocio compartidas | Hecho | `packages/datos` |
| Esquema de la base y contenido inicial | Hecho | `apps/servidor/migraciones`, `scripts/firebase/datos-iniciales` |
| Archivos de instalación (Docker, Linux y Windows) | Hecho; Windows, sin probar | `instalacion/` |
| Pruebas automáticas | Hecho | `tests/`, `apps/servidor/test`, `packages/datos/test` |
| Licencia y titularidad del código | **Pendiente** | Acordarlas con la CNC; el repositorio no las declara |

## 2. Documentos

| Tema | Documento |
|---|---|
| Presentación y desarrollo local | [`README.md`](../README.md) |
| Elegir hospedaje | [`opciones-de-hospedaje.md`](opciones-de-hospedaje.md) |
| Instalar y actualizar | [`despliegue-autoalojado.md`](despliegue-autoalojado.md) |
| Respaldar y restaurar | [`respaldo-y-restauracion.md`](respaldo-y-restauracion.md) |
| Tareas de TI, en orden | [`checklist-cnc-ti.md`](checklist-cnc-ti.md) |
| Arquitectura y API | [`arquitectura-autoalojada.md`](arquitectura-autoalojada.md) |
| Base de datos | [`base-de-datos.md`](base-de-datos.md) |
| Sitio público y panel, para desarrollo | [`sitio-publico.md`](sitio-publico.md), [`panel.md`](panel.md) |
| Uso del panel | [`manual-de-usuario.md`](manual-de-usuario.md) |
| Usuarios, textos, visitas y Google Analytics | [`alta-de-usuarios.md`](alta-de-usuarios.md), [`traducciones.md`](traducciones.md), [`auditoria-de-visitas.md`](auditoria-de-visitas.md), [`google-analytics.md`](google-analytics.md) |
| Seguridad | [`configuracion-servidor.md`](seguridad/configuracion-servidor.md), [`owasp-top10.md`](seguridad/owasp-top10.md), [`fluid-attacks.md`](seguridad/fluid-attacks.md) |
| Reglas de código y pipeline | [`convenciones.md`](convenciones.md), [`pipeline.md`](pipeline.md) |

## 3. Resultados de las pruebas

Corrida completa sobre la versión entregada. Cómo repetirla: [`pipeline.md`](pipeline.md).

| Prueba | Comando | Resultado |
|---|---|---|
| Reglas de código y tipos | `npm run lint` | Sin errores ni avisos |
| Código sin uso | `npm run knip` | Sin hallazgos |
| Dependencias de producción | `npm audit --omit=dev` | 0 vulnerabilidades conocidas |
| Unitarias | `npm run test:unit` | 1,510 pasaron, 0 fallaron. Las 32 que aparecen omitidas son las de integración, que corren aparte |
| Servidor y base de datos | `npm run test:servidor` | 295 pasaron, 0 fallaron |
| Integración del panel con el servidor | `npm run test:integracion` | 32 pasaron, 0 fallaron |
| Navegador, sitio y panel | `npm run test:e2e` | 283 pasaron, 0 fallaron. 1 omitida a propósito: solo toma capturas |
| Compilación de entrega | `npm run verificar:compilacion` | Correcta |

Fecha y versión probada: 23 de diciembre de 2026, versión 2.0.0, con Node.js 22.21, PostgreSQL 17 y Chrome, en un equipo
de desarrollo. Las pruebas de navegador usan una compilación local, sin HTTPS; la de entrega es la del último renglón.

**No lo cubren estas pruebas**, y hay que comprobarlo en la instalación: el envío de correos por el SMTP
institucional, la instalación de la aplicación en teléfonos, la llegada de datos a Google Analytics y cuántas personas
a la vez soporta. Los caminos de instalación probados están en
[`despliegue-autoalojado.md`](despliegue-autoalojado.md), «Qué se probó y qué no».

## 4. Pendiente para cerrar

| Qué | A quién le toca |
|---|---|
| Instalar en un servidor de prueba y validarlo ([`checklist-cnc-ti.md`](checklist-cnc-ti.md)) | TI de la CNC |
| Revisar las traducciones con hablantes de cada idioma: hoy son automáticas ([`traducciones.md`](traducciones.md)) | CNC |
| Revisar los contenidos y la flota antes de publicar; sustituir los vehículos ficticios ([`base-de-datos.md`](base-de-datos.md#cómo-entran-y-salen-los-datos)) | CNC |
| Entregar el logotipo del Gobierno para los PDF: el archivo recibido está dañado y los PDF salen sin él | CNC |
| Decidir si se guarda la IP de las visitas, cada cuánto se depuran y si se usa Google Analytics | CNC |
| Inventario de dependencias (`npm sbom --sbom-format cyclonedx`) e informe de licencias de terceros | Equipo desarrollador |
| Criterios de aceptación, capacitación y acta de entrega | CNC y equipo desarrollador |

## 5. Fuera del alcance

- Montar u operar pipelines, servidores, dominios, certificados, respaldos o monitoreo. Se entregan las guías.
- Servicios de pago: no hay asistente conversacional, y las placas se leen de la foto en el navegador, sin costo.
- Corregir los contenidos recibidos y transcribir documentos escaneados.

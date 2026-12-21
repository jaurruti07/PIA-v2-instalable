# Lista de entregables del proyecto (entrega formal)

Qué debe entregar el equipo desarrollador al CNC para cerrar formalmente el proyecto del portal PIA.
**La entrega es software y recomendaciones de hospedaje** (Firebase o servidor propio); el equipo
desarrollador no opera la infraestructura ni monta pipelines (ver «Fuera del alcance»).

Estados: **Hecho** (existe y se puede entregar), **Parcial** (existe pero le falta algo, que se indica),
**Pendiente** (no existe todavía). La evidencia es la ruta del archivo en este repositorio salvo que se
diga otra cosa. Estado revisado el 2026-12-20.

## 1. Código fuente

| Entregable                                             | Estado        | Evidencia y lo que falta                                                                                                                                                                                                                      |
| ------------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rama `firebase` (sitio público + panel + Firestore)    | Parcial       | El código está completo en la rama `firebase` de este repositorio (sitio `apps/publico`, panel `apps/admin`, capa de datos `packages/datos`, reglas `firestore.rules`). Falta publicarla en un repositorio que controle el CNC y etiquetarla. |
| Rama autoalojada (Express + PostgreSQL)                | **Pendiente** | No existe. La guía objetivo está en [`despliegue-autoalojado.md`](despliegue-autoalojado.md). La rama remota `refactor/distribucion-node-express` es una versión anterior del CNC, no esta entrega.                                           |
| Versión etiquetada (por ejemplo `v2.0.0`) en cada rama | **Pendiente** | No hay etiqueta de versión para esta entrega (la única etiqueta del repositorio, `pia`, apunta a un commit del 4 de diciembre de 2026). `package.json` declara `2.0.0`.                                                                       |
| Repositorio bajo control del CNC                       | **Pendiente** | El remoto `origin` es un repositorio personal de la persona de contacto del CNC. Hay que crear o designar un repositorio institucional y transferir las dos ramas con su historial.                                                           |
| Licencia del código y titularidad                      | **Pendiente** | El repositorio no tiene archivo de licencia ni declaración de titularidad (`package.json` no tiene campo `license`). Debe acordarse con el CNC según el contrato.                                                                             |
| Sin secretos en el repositorio                         | Hecho         | `.gitignore` excluye `.env*` y `scripts/firebase/seed.config.json`; revisión de secretos en [`seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md), «Secretos». La configuración web de Firebase es pública por diseño.                   |

## 2. Manuales de compilación, instalación y operación

| Entregable                                           | Estado  | Evidencia y lo que falta                                                                                                                                              |
| ---------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desarrollo local y compilación                       | Hecho   | [`README.md`](../README.md), «Desarrollo local»; [`migracion-next.md`](migracion-next.md), «Comandos» y «Entornos».                                                   |
| Despliegue en Firebase y guía de pipeline para TI    | Hecho   | [`pipeline.md`](pipeline.md); flujos de ejemplo en [`ejemplos/github-actions/`](ejemplos/github-actions/LEEME.md) (validados localmente, nunca ejecutados en GitHub). |
| Ajustes de consola de Firebase                       | Hecho   | [`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md). Ninguno se aplicó en un proyecto del CNC (no hay proyecto de producción).               |
| Instalación autoalojada                              | Parcial | Arquitectura objetivo y recomendaciones en [`despliegue-autoalojado.md`](despliegue-autoalojado.md); los comandos dependen de la rama autoalojada (pendiente).        |
| Carga de datos (semilla, flota, migración de textos) | Hecho   | [`base-de-datos-firebase.md`](base-de-datos-firebase.md), «Cómo entran los datos»; encabezados de `scripts/firebase/seed.mjs` y `cargar-vehiculos.mjs`.               |
| Lista de tareas de TI del CNC                        | Hecho   | [`checklist-cnc-ti.md`](checklist-cnc-ti.md).                                                                                                                         |

## 3. Documentación técnica

| Entregable                               | Estado        | Evidencia y lo que falta                                                                                                                         |
| ---------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Arquitectura                             | Hecho         | [`README.md`](../README.md), «Arquitectura»; [`migracion-next.md`](migracion-next.md) (sitio público); [`admin-next.md`](admin-next.md) (panel). |
| Modelo de datos (Firebase)               | Hecho         | [`base-de-datos-firebase.md`](base-de-datos-firebase.md).                                                                                        |
| Modelo de datos (PostgreSQL)             | **Pendiente** | Depende de la rama autoalojada.                                                                                                                  |
| Reglas de código y cómo se hacen cumplir | Hecho         | [`convenciones.md`](convenciones.md), [`AGENTS.md`](../AGENTS.md).                                                                               |
| Opciones de hospedaje y recomendación    | Hecho         | [`opciones-de-hospedaje.md`](opciones-de-hospedaje.md).                                                                                          |

## 4. Manuales de uso

| Entregable                                             | Estado  | Evidencia y lo que falta                                                                                                                                                                                                   |
| ------------------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Manual del administrador y de los operadores del panel | Parcial | [`admin-next.md`](admin-next.md) describe el panel para personal técnico (sesión, permisos, módulos). Falta un manual de uso paso a paso, con capturas, para el personal del CNC que edita contenido y administra cuentas. |
| Guía de textos y traducciones                          | Hecho   | [`traducciones.md`](traducciones.md) (edición en el panel, Excel, estados, permisos).                                                                                                                                      |
| Recorrido guiado del sitio público                     | Hecho   | Incluido en el sitio; descrito en [`migracion-next.md`](migracion-next.md), «Recorrido guiado y aplicación instalable».                                                                                                    |

## 5. Evidencia de pruebas

Los totales cambian con cada versión; deben volver a correrse sobre la versión etiquetada y anexarse
al acta.

| Suite                                         | Comando                        | Último resultado conocido                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unitarias (Node)                              | `npm run test:unit`            | 22 pasaron (corrida completa del 2026-12-20). |
| Unitarias (Vitest, `@pia/datos`)              | `npm run test:unit`            | 377 pasaron y 22 se omitieron (corrida completa del 2026-12-20). Las 22 omitidas son las de integración, que solo corren con los emuladores (`npm run test:emulador`). |
| Integración contra emuladores                 | `npm run test:emulador`        | Vitest: 22 pasaron. Pruebas de Node: 4 pasaron y 1 se omitió (corrida completa del 2026-12-20). La omitida es la prueba de ataque de registro anónimo, que el emulador no puede aplicar; se comprobó en el proyecto real de desarrollo (`accounts:signUp` anónimo rechazado con `ADMIN_ONLY_OPERATION`, ver [`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md)). |
| Reglas de Firestore                           | `npm run test:rules`           | 59 pasaron (corrida completa del 2026-12-20; tres archivos en `tests/rules/`). |
| Navegador (Playwright, sitio público y panel) | `npm run test:e2e`             | 103 pasaron (corrida completa del 2026-12-20). |
| Lint, tipos y código sin uso                  | `npm run lint`, `npm run knip` | Lint sin hallazgos; knip, 0 hallazgos (corrida del 2026-12-20). |
| Verificación de la semilla | `npm run verificar:semilla` | OK (corrida completa del 2026-12-20). |

| Entregable                                                                    | Estado        | Lo que falta                                                                          |
| ----------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------- |
| Suites de pruebas automatizadas en el repositorio                             | Hecho         | `tests/`, `packages/datos/test/`.                                                     |
| Informe de pruebas de la versión entregada (salidas completas, fecha, commit) | **Pendiente** | Correr todas las suites sobre la versión etiquetada y guardar sus salidas como anexo. |
| Pruebas de aceptación con el CNC                                              | **Pendiente** | Requieren los criterios de aceptación (sección 9).                                    |

## 6. Seguridad

| Entregable                                  | Estado                        | Evidencia y lo que falta                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Revisión OWASP Top 10:2025                  | Hecho, con hallazgos abiertos | [`seguridad/owasp-top10.md`](seguridad/owasp-top10.md). Hallazgos abiertos que se cierran en la consola: A02-07, A04-01, A07-01, A09-01, A09-02, A10-01 (los hace TI: [`checklist-cnc-ti.md`](checklist-cnc-ti.md), fase 3). Abiertos en código o diseño: A01-04, A02-05, A03-02, A05-01, INF-02. Decisión del CNC: INF-01. |
| Escaneo con Fluid Attacks (SAST, SCA, DAST) | Parcial                       | [`seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md) con resultados y triaje del 2026-12-18. Falta repetirlo sobre la versión etiquetada. Los escáneres gratuitos no emiten certificación; un informe con sello de tercero requiere el plan de pago de Fluid Attacks.                                                 |
| Auditoría de la rama autoalojada            | **Pendiente**                 | Depende de la rama.                                                                                                                                                                                                                                                                                                         |

## 7. Licencias de terceros e inventario de dependencias

| Entregable                                                           | Estado        | Evidencia y lo que falta                                                                                                                                                                |
| -------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventario de dependencias exacto                                    | Parcial       | `package-lock.json` fija cada versión. Hallazgo A03-02: 222 entradas sin `resolved`/`integrity`.                                                                                        |
| SBOM (lista de materiales de software, por ejemplo CycloneDX o SPDX) | **Pendiente** | No existe. Generarlo sobre la versión etiquetada (por ejemplo `npm sbom --sbom-format cyclonedx`).                                                                                      |
| Informe de licencias de terceros                                     | **Pendiente** | No existe. Incluir las licencias de las dependencias publicadas en el navegador y de los recursos copiados (Tesseract y sus modelos en `apps/publico/public/vendor/`, íconos, fuentes). |

## 8. Base de datos de vehículos

Producida fuera de este repositorio, en el espacio de trabajo del proyecto de transparencia vehicular
(rutas relativas a ese espacio).

| Entregable                                                   | Estado                  | Evidencia y lo que falta                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ETL (lectura de los archivos recibidos y carga a PostgreSQL) | Hecho                   | `scripts/etl/` (`lectores.py`, `cuadricula.py`, `normalizar.py`, `extraer.py`, `cargar.py`), `scripts/inventario.py`, `db/schema.sql`.                                                                                                                                           |
| Libro de revisión                                            | Hecho                   | `salida/revision_vehiculos.xlsx`: 4 832 vehículos, 269 marcados para revisar. La revisión la hace el CNC.                                                                                                                                                                        |
| Paquete de restauración                                      | Parcial                 | `salida/paquete/base-vehiculos-2026-12-16.zip` (respaldo de la base, Excel, originales procesados, ETL e instrucciones de restauración). Es del 16 de diciembre; el libro de revisión es posterior (18 de diciembre): regenerarlo con `scripts/empaquetar.py` antes de entregar. |
| Exportación pública para el portal                           | Hecho                   | `salida/vehiculos_publicos.json` (4 612 vehículos publicables), generada por `scripts/exportar_publico.py`; solo campos públicos.                                                                                                                                                |
| Documentos escaneados pendientes                             | **Pendiente (del CNC)** | 48 archivos escaneados no se transcriben: se pidió a cada institución un Excel.                                                                                                                                                                                                  |

## 9. Cierre formal

| Entregable                                                                          | Estado        | Lo que falta                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Criterios de aceptación acordados con el CNC                                        | **Pendiente** | Redactarlos y acordarlos (por ejemplo: las seis páginas públicas en los dos sitios, búsqueda por placa, panel con todos los módulos, suites de pruebas en verde sobre la versión etiquetada, documentación de esta lista).                                                                                                                                                                                                                        |
| Sesión de transferencia de conocimiento con TI y con el personal que usará el panel | **Pendiente** | Agendar; usar [`checklist-cnc-ti.md`](checklist-cnc-ti.md) y el manual de uso (sección 4) como guía.                                                                                                                                                                                                                                                                                                                                              |
| Acta de entrega firmada                                                             | **Pendiente** | No existe. Debe listar los entregables, la versión (etiqueta y commit), los resultados de las pruebas y los pendientes aceptados.                                                                                                                                                                                                                                                                                                                 |
| Transferencia de propiedad                                                          | **Pendiente** | Repositorio a nombre del CNC (sección 1). El proyecto de Firebase de producción lo crea el CNC con su cuenta institucional, así que no hay nada que transferir allí. El proyecto de pruebas del equipo desarrollador (`pia-dev-6ffaa`) y su cuenta de administración de desarrollo no se entregan: el CNC usa su propio proyecto de pruebas. El proyecto `pia-portal-integridad` es de la persona de contacto del CNC y se retira tras el cambio. |
| Lista de problemas conocidos y limitaciones                                         | Parcial       | [`README.md`](../README.md), «Límites de esta versión» y «Pendientes conocidos»; hallazgos abiertos en [`seguridad/owasp-top10.md`](seguridad/owasp-top10.md); contenidos pendientes del CNC en [`checklist-cnc-ti.md`](checklist-cnc-ti.md), fase 8. Falta consolidarlos en el acta.                                                                                                                                                             |

## Fuera del alcance

Lo que el equipo desarrollador **no** entrega, y que debe constar en el acta:

- **Montar u operar pipelines de CI/CD.** Se entregan la guía ([`pipeline.md`](pipeline.md)) y ejemplos
  sin activar; montarlos y operarlos es tarea de TI del CNC.
- **Operar la infraestructura**: proyectos de Firebase, servidores, dominios, DNS, certificados,
  respaldos, monitoreo, parches. Se entregan recomendaciones.
- **APIs de pago**: el asistente Lupita (Gemini) y la lectura de placas con Gemini no funcionan en esta
  entrega. La lectura de placas usa Tesseract.js en el navegador, sin costo.
- **Revisión lingüística** de los idiomas mayas y del inglés: los textos entregados son borradores
  automáticos que debe revisar personal hablante nativo designado por el CNC.
- **Corrección de los contenidos** entregados por el CNC (textos, nombres, logotipo); se listan en
  [`checklist-cnc-ti.md`](checklist-cnc-ti.md), fase 8.
- **Transcripción de documentos escaneados** de vehículos.

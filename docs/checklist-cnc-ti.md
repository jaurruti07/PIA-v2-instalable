# Lista de tareas para el equipo de TI del CNC

Qué debe hacer el CNC (dirección, TI y áreas de contenido) para poner en producción el portal PIA.
El equipo desarrollador entrega el software y las guías; las tareas de esta lista las hace el CNC.
Cada tarea indica por qué importa y dónde está el detalle. Marque cada casilla al terminarla y anote
fecha y responsable.

La sección principal es para la opción **Firebase** (rama `firebase`, construida y probada). Al final
hay una sección más corta para la opción **autoalojada** (rama pendiente de construir).

## Fase 0. Decisiones del CNC (antes de todo)

- [ ] **¿Pueden los datos del portal alojarse en Google?** Firebase guarda los datos en servidores de
      Google, en la región elegida; ninguna está en Guatemala. Si la respuesta es no, siga la sección
      «Opción autoalojada». → [`opciones-de-hospedaje.md`](opciones-de-hospedaje.md), «Residencia de los datos».
- [ ] **¿Quién es dueño de la facturación?** Producción debería estar en el plan de pago con presupuesto
      (ver fase 3); la cuenta de facturación debe ser institucional, no de una persona.
      → [`opciones-de-hospedaje.md`](opciones-de-hospedaje.md), «Costo».
- [ ] **¿Firebase es la solución final o un puente** hasta tener servidor propio? Cambia cuánto invertir
      en la configuración de Firebase y cuándo construir la rama autoalojada.
- [ ] **Región de la base de datos** (no se puede cambiar después de crearla). El proyecto de pruebas del
      equipo desarrollador usa `us-east1`.
- [ ] **Auditoría de visitas**: el portal registra el uso del sitio público (páginas, placas consultadas,
      clics en «Reportar») sin IP ni datos personales, en una base de Realtime Database. Decidir si se
      activa en producción, cuánto tiempo se conservan los datos (se depuran desde el panel) y quién los
      lee, y revisar el aviso de privacidad del pie. Su región es aparte: solo `us-central1`,
      `europe-west1` o `asia-southeast1`. → [`auditoria-de-visitas.md`](auditoria-de-visitas.md).
- [ ] **Google Analytics 4** (integrado en el sitio público, con aviso de consentimiento y sin placas):
      decidir la cuenta institucional de Google Analytics, la retención (2 o 14 meses) y quién lo consulta,
      y revisar el aviso de privacidad del pie. → [`google-analytics.md`](google-analytics.md).
- [ ] **Dominio**: confirmar el nombre del sitio público (por ejemplo `pia.gob.gt`) y quién administra su
      DNS.
- [ ] **Responsables**: quién administra la consola de Firebase, quién es el primer administrador del
      panel y quién aprueba los despliegues a producción.

## Fase 1. Cuentas y repositorio

- [ ] **Cuenta institucional de Google** del CNC para ser dueña del proyecto de producción. Nunca un
      Gmail personal como propietario ni como operador del panel: si esa persona se va, el CNC pierde el
      control del sitio. → [`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md),
      «Propiedad y accesos».
- [ ] **Al menos dos propietarios** del proyecto, con verificación en dos pasos en sus cuentas de Google;
      el resto del equipo con roles mínimos. → mismo documento.
- [ ] **Repositorio de código bajo control del CNC** (por ejemplo, una organización de GitHub
      institucional), con la rama `firebase` y las etiquetas de versión. El repositorio de origen actual es
      personal de la persona de contacto del CNC. → [`checklist-entrega.md`](checklist-entrega.md).
- [ ] **Contactos esenciales** del proyecto (seguridad y facturación) con correos institucionales.

## Fase 2. Proyecto de Firebase de producción

- [ ] **Crear un proyecto nuevo** con la cuenta institucional. **No reutilizar `pia-portal-integridad`**:
      fue creado desde Google AI Studio, con edición Enterprise de Firestore, ligado a una cuenta personal.
      Se usa solo como referencia hasta el cambio y después se retira. Tampoco usar el proyecto de pruebas
      del equipo desarrollador (`pia-dev-6ffaa`). → [`pipeline.md`](pipeline.md), «Activar producción».
- [ ] **Cloud Firestore**: base `(default)`, edición **Standard**, en la región decidida (fase 0).
      → [`base-de-datos-firebase.md`](base-de-datos-firebase.md).
- [ ] **Realtime Database para la auditoría de visitas** (si se decidió activarla):
      `firebase database:instances:create <proyecto>-default-rtdb --location us-central1`, y su URL como
      `databaseURL` en `scripts/firebase/entornos/prod.config.js`. Sin ella el portal funciona igual y no
      registra visitas. → [`auditoria-de-visitas.md`](auditoria-de-visitas.md), «Configuración en un proyecto real».
- [ ] **Google Analytics**: Configuración del proyecto → Integraciones → Google Analytics → Habilitar (cuenta
      institucional), copiar el ID de medición `G-…` como `measurementId` en `prod.config.js`, apagar en la
      medición mejorada «Cambios de página basados en eventos del historial», «Búsqueda en el sitio» e
      «Interacciones con formularios», fijar la retención en 14 meses, dejar Google Signals desactivado y
      crear las 6 dimensiones personalizadas. Sin `measurementId` el sitio no carga Google Analytics (la
      compilación lo avisa). → [`google-analytics.md`](google-analytics.md), «Cómo crea el CNC la propiedad».
- [ ] **Dos sitios de Hosting**: el público y el del panel
      (`npx firebase hosting:sites:create <proyecto>-admin`). → [`admin-next.md`](admin-next.md), «Despliegue».
- [ ] **Alta de usuarios desde el panel** (opcional, recomendado): requiere el **plan Blaze**. Asociar una
      **cuenta de facturación institucional** y crear una **alerta de presupuesto** (Facturación →
      Presupuestos y alertas; p. ej. 5 USD/mes, avisos al 50/90/100 %: avisa, no corta). Agregar el bloque
      `funciones: { region, origenesPanel }` a `prod.config.js` (orígenes del panel de producción,
      solo `https://`), desplegar con `npx firebase deploy --only functions:crearUsuario --project <id>`
      (el primer despliegue habilita Cloud Functions, Cloud Build, Artifact Registry, Cloud Run, Eventarc,
      Pub/Sub y Cloud Storage) y volver a compilar y desplegar el panel (su CSP abre el origen de la
      función). Quien despliega: *Cloud Functions Admin* + *Service Account User* (o *Firebase Admin*).
      Recomendado: cuenta de servicio propia para la función con solo *Firebase Authentication Admin* y
      *Cloud Datastore User*. Sin la función, las cuentas se crean con `usuarios:crear`.
      → [`alta-de-usuarios.md`](alta-de-usuarios.md), «Despliegue».
- [ ] **App web** registrada en el proyecto, y su configuración copiada a
      `scripts/firebase/entornos/prod.config.js`. → [`pipeline.md`](pipeline.md), «Despliegue manual», paso 1.
- [ ] **Un proyecto de pruebas propio de TI**, separado del de producción, para probar cada versión antes
      de publicarla. → [`pipeline.md`](pipeline.md), «Entornos».

## Fase 3. Seguridad de la plataforma (consola)

Todos estos ajustes se hacen a mano; la tabla completa, con la columna «Producción», está en
[`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md). No se repite aquí; esta es
la lista para marcar.

- [ ] **Authentication**: solo el proveedor «Correo electrónico/contraseña»; sin anónimo, sin Google,
      sin enlace por correo. Sin cuentas creadas por terceros.
- [ ] **Registro público de cuentas cerrado**: nadie debe poder crear una cuenta por su cuenta (hallazgo
      A02-07). El panel no crea cuentas: las crea un administrador técnico con un script, desde una
      máquina de confianza. Procedimiento y comandos en [`admin-next.md`](admin-next.md), «Alta de
      usuarios»; ajuste de consola en
      [`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md), «Authentication».
- [ ] **Política de contraseñas** en modo «exigir» (mínimo 12 caracteres, mayúsculas, minúsculas,
      números y símbolos) (A07-01).
- [ ] **Protección contra la enumeración de correos** activada (A07-01).
- [ ] **Eliminación de la cuenta por el propio usuario** desactivada.
- [ ] **Dominios autorizados**: solo los del sitio público, el panel y el dominio propio; quitar
      `localhost` en producción.
- [ ] **Plantillas de correo** (restablecer contraseña) en español, con remitente y dominio
      institucionales.
- [ ] **Verificación en dos pasos (MFA) para administradores**: recomendada; requiere pasar a Firebase
      Authentication con Identity Platform y un cambio de código en el panel que **no está hecho**.
- [ ] **App Check** con reCAPTCHA Enterprise, primero sin aplicar y luego aplicado (A10-01). Requiere un
      cambio de código en las dos aplicaciones y en la CSP que **no está hecho**.
- [ ] **Clave de API web** restringida por referer HTTP y por API (A04-01).
- [ ] **Plan Blaze con presupuesto y alertas** al 50/90/100 % (A09-02, A10-01), y alerta de Cloud
      Monitoring sobre lecturas de Firestore por hora.
- [ ] **Cloud Audit Logs** de Firestore (escrituras de datos) y retención de registros más allá de 30
      días (A09-01).
- [ ] **Revisión trimestral** de IAM y de la lista de cuentas del panel.

Los hallazgos citados están en [`seguridad/owasp-top10.md`](seguridad/owasp-top10.md).

## Fase 4. Primer despliegue y carga de datos

- [ ] **Desplegar reglas e índices** desde el repositorio (nunca editar las reglas en la consola).
      → [`pipeline.md`](pipeline.md), «Despliegue manual», paso 4.
- [ ] **Compilar y desplegar los dos sitios** para producción y correr `verificar:compilacion`.
      → [`pipeline.md`](pipeline.md), pasos 3 y 4.
- [ ] **Carga inicial del contenido** (semilla) con una credencial guardada fuera del repositorio.
      → [`base-de-datos-firebase.md`](base-de-datos-firebase.md), «Cargar datos en un proyecto real».
- [ ] **Primer administrador del panel** con correo institucional. → [`admin-next.md`](admin-next.md).
- [ ] **Reglas y primer lector de la auditoría de visitas**: `firebase deploy --only database` y
      `npx tsx scripts/firebase/visitas-acceso.mjs --project <proyecto> --produccion --base <databaseURL>`
      (primero con `--listar`). → [`auditoria-de-visitas.md`](auditoria-de-visitas.md).
- [ ] **Cargar la flota de vehículos revisada** con `--reemplazar`, para quitar los vehículos de
      demostración. La semilla trae 30 placas ficticias que no deben publicarse como información
      verificada. → [`base-de-datos-firebase.md`](base-de-datos-firebase.md), «Cómo entran los datos».
- [ ] **Crear las cuentas de los operadores**, cada una con solo los módulos que necesita (una lista de
      módulos vacía da acceso a todos, incluida la bitácora: hallazgo A01-03).
- [ ] **Comprobaciones posteriores al despliegue** (encabezados, 404 de archivos internos, búsqueda de
      placa, inicio de sesión). → [`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md),
      «Después de cada despliegue».

## Fase 5. Dominio y panel

- [ ] **Dominio propio** para el sitio público (por ejemplo `pia.gob.gt`): agregarlo en Hosting y crear
      los registros DNS que indique la consola. Con dominio propio, Firebase emite un certificado para ese
      nombre (resuelve el hallazgo F313 del DAST). → [`seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md), «Hosting».
- [ ] **Dominio del panel** y su alta en los dominios autorizados de Authentication.
- [ ] **Panel en la red interna**: el equipo desarrollador recomienda servir el panel solo desde la red
      interna del CNC si TI lo permite. En Firebase Hosting el sitio del panel es público (protegido por
      inicio de sesión y reglas); para restringirlo por red hay que servir `dist-admin` desde un servidor
      interno. → [`admin-next.md`](admin-next.md), «Despliegue»;
      [`opciones-de-hospedaje.md`](opciones-de-hospedaje.md), «Seguridad».
- [ ] **Agregar el dominio de producción** a las exclusiones justificadas del DAST si se escanea
      producción (con autorización escrita del CNC). → [`seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md).

## Fase 6. Pipeline propio

- [ ] **Montar el pipeline** en la plataforma que use TI, con las comprobaciones y el orden de
      [`pipeline.md`](pipeline.md), «Qué debe correr un pipeline». Hay ejemplos para GitHub Actions en
      [`ejemplos/github-actions/`](ejemplos/github-actions/LEEME.md); nunca se ejecutaron en GitHub.
- [ ] **Autenticación sin llaves** (Workload Identity Federation) y cuentas de servicio con permisos
      mínimos, una por entorno. → [`pipeline.md`](pipeline.md), «Autenticación sin llaves».
- [ ] **Protección de la rama y de las etiquetas**, y aprobación obligatoria para producción.
      → [`pipeline.md`](pipeline.md), «Protección de la rama y de las etiquetas».
- [ ] **Actualizaciones de dependencias** (Dependabot o equivalente) y escáneres de seguridad semanales.
- [ ] **Probar una reversión** en el proyecto de pruebas antes de necesitarla. → [`pipeline.md`](pipeline.md),
      «Revertir un despliegue».

## Fase 7. Operación continua

- [ ] **Copias de seguridad**: recuperación a un momento determinado y copias programadas (plan de
      pago), y exportación antes de cada carga masiva. → [`base-de-datos-firebase.md`](base-de-datos-firebase.md),
      «Copias de seguridad».
- [ ] **Probar una restauración** en el proyecto de pruebas al menos una vez.
- [ ] **Monitoreo**: alertas de presupuesto y de lecturas, revisión de Cloud Audit Logs y de la
      bitácora del panel.
- [ ] **Auditoría de visitas**: revisar el uso de Realtime Database (1 GB guardado y 10 GB descargados al
      mes en el plan gratuito), depurar según la política de conservación decidida y vigilar señales de
      visitas falsas (la base es de escritura anónima). → [`auditoria-de-visitas.md`](auditoria-de-visitas.md).
- [ ] **Google Analytics**: revisar en DebugView tras cada publicación que llegan `page_view` y
      `buscar_placa` sin placa; mantener la gestión de acceso de la propiedad (altas y bajas de personas).
      → [`google-analytics.md`](google-analytics.md).
- [ ] **Escaneo de Fluid Attacks** (SAST, SCA, secretos) en cada cambio y DAST contra el sitio de
      pruebas; contra producción solo con autorización escrita. → [`seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md).
- [ ] **Retirar `pia-portal-integridad`** una vez que producción esté en servicio y el CNC confirme el
      cambio (y anular su clave de API web).

## Fase 8. Contenido (áreas responsables del CNC)

Estos puntos no los resuelve TI, pero bloquean una publicación de calidad.

- [ ] **Revisión de los idiomas mayas por hablantes nativos** antes de publicarlos como definitivos. Los
      catálogos de K'iche' (`quc`), Kaqchikel (`cak`), Q'eqchi' (`kek`), Mam (`mam`), Tz'utujil (`tzj`) y
      Poqomchi' (`poh`) son **borradores de traducción automática sin revisar**, con avance desigual, y el
      sitio muestra un aviso de «traducción preliminar» en esos idiomas. El inglés (`en`) también es
      automático y sin revisar. → [`traducciones.md`](traducciones.md).
- [ ] **Guía multilingüe existente**: la guía en Poqomchi' parece estar en Q'eqchi'; los textos en
      Tz'utujil parecen K'iche' o Kaqchikel; la guía de Canales en Mam mezcla palabras en K'iche'.
- [ ] **Textos en español a corregir** (se dejaron como los entregó el CNC):
  - en Riesgo en la Mira, el estado «no cumple» se muestra como «En proceso»;
  - textos con errores de redacción o caracteres dañados en Transparencia Vehicular y en la portada;
  - mezcla de «tú» y «usted»;
  - nombres de instituciones escritos de forma distinta en distintas páginas;
  - el año 2025 en el pie de página.
- [ ] **Logotipo de gobierno para los PDF**: el archivo `apps/publico/recursos/img/logo-gobierno-pdf.png`
      está dañado (no es una imagen PNG válida), así que los PDF exportados salen sin logotipo. El CNC debe
      entregar el archivo original.
- [ ] **Correos de contacto** con nombre de persona o de webmail (`@gmail.com`) en Directorio y Canales:
      decidir si se publican así (hallazgo INF-01).
- [ ] **Flota de vehículos**: revisar los registros marcados «Revisar» en el libro de revisión y pedir a
      las instituciones un Excel en lugar de los documentos escaneados pendientes.

## Opción autoalojada (si el CNC decide no usar Firebase)

> La rama autoalojada **no existe todavía**. Estas tareas preparan el terreno; los comandos de
> instalación se entregarán con la rama. → [`despliegue-autoalojado.md`](despliegue-autoalojado.md).

- [ ] **Decidir** (fase 0) y comunicar al equipo desarrollador que se construya la rama autoalojada.
- [ ] **Dos servidores** (pruebas y producción), clase pequeña, Linux de soporte largo, con Node.js 22 y
      PostgreSQL 17. → «Servidor».
- [ ] **Proxy inverso con TLS** y certificados para el sitio público y el panel. → «Red y TLS».
- [ ] **Cortafuegos**: sitio público en 443; panel solo desde la red interna; PostgreSQL y Node.js nunca
      expuestos. → «Red y TLS».
- [ ] **Supervisión de procesos** (systemd o Docker Compose) con usuario sin privilegios. → «Procesos».
- [ ] **Respaldos diarios fuera del servidor** y un simulacro de restauración por trimestre. →
      «Respaldos y simulacros de restauración».
- [ ] **Parches** del sistema, Node.js y PostgreSQL. → «Actualizaciones y parches».
- [ ] **Registros y monitoreo** con alertas a un correo institucional. → «Registros y monitoreo».
- [ ] **Pipeline** con el mismo orden de comprobaciones que en Firebase. → «Pipeline (esquema)».
- [ ] **Auditoría de seguridad** (OWASP Top 10 y escáneres) sobre la rama autoalojada, que hoy no existe.
- [ ] Las fases 0, 1 (repositorio), 7 (escaneo, monitoreo) y 8 (contenido) aplican igual.

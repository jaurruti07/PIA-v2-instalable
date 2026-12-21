# Opciones de hospedaje: Firebase o servidor propio

Comparación de las dos formas de alojar el portal PIA, para que el CNC decida. El equipo desarrollador
entrega el software y estas recomendaciones; **no opera la infraestructura** en ninguna de las dos
opciones.

|                     | Firebase (rama `firebase`)                                                         | Servidor propio (rama autoalojada)                                                                       |
| ------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Estado del software | **Construido y probado** (ver [`docs/checklist-entrega.md`](checklist-entrega.md)) | **Pendiente**: la rama no existe todavía ([`docs/despliegue-autoalojado.md`](despliegue-autoalojado.md)) |
| Componentes         | Firebase Hosting (dos sitios), Cloud Firestore, Firebase Authentication            | Proxy inverso con TLS, backend Express (Node.js), PostgreSQL 17                                          |
| Guía                | [`docs/pipeline.md`](pipeline.md)                                                  | [`docs/despliegue-autoalojado.md`](despliegue-autoalojado.md)                                            |

## Costo

|                   | Firebase                                                                                                                                                                                                                                                              | Servidor propio                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Plan gratuito     | Existe (Spark), con topes diarios. Al agotar las lecturas de Firestore (50 000 al día) el sitio deja de mostrar datos hasta el día siguiente (hallazgo A10-01 de [`docs/seguridad/owasp-top10.md`](seguridad/owasp-top10.md)). Sin copias de seguridad administradas. | No aplica                                                                                                                 |
| Pago              | Plan Blaze: se paga por uso, con presupuesto y alertas. Permite copias de seguridad, recuperación a un momento determinado y exportaciones. El monto depende del tráfico: no se ha estimado.                                                                          | Servidor o máquina virtual (de pruebas y de producción), almacenamiento de respaldos, certificados (pueden ser gratuitos) |
| Alta de usuarios desde el panel | Necesita una Cloud Function y por tanto el **plan Blaze**. Costo esperado ≈ 0: un alta usa una invocación de segundos y la cuota sin costo es de 2 millones de invocaciones, 400 000 GB-s y 200 000 CPU-s al mes, más 120 min/día de Cloud Build y 500 MB de Artifact Registry (https://firebase.google.com/pricing). Requiere alerta de presupuesto. Sin Blaze, TI crea las cuentas con un script ([`alta-de-usuarios.md`](alta-de-usuarios.md)) | Incluido en el backend propio |
| Quién paga        | **Decisión pendiente del CNC**: la cuenta de facturación debe ser institucional                                                                                                                                                                                       | El CNC, dentro de su infraestructura                                                                                      |
| Costo de personal | Bajo: no hay servidores que parchar                                                                                                                                                                                                                                   | Mayor: sistema operativo, Node.js, PostgreSQL, respaldos, certificados, monitoreo                                         |

## Quién lo opera

| Tarea                                    | Firebase                                                                                          | Servidor propio                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Parches del sistema y del motor de datos | Google                                                                                            | TI del CNC                                           |
| Disponibilidad, TLS, certificados        | Google (con dominio propio, Firebase emite el certificado)                                        | TI del CNC                                           |
| Respaldos                                | TI configura las copias administradas (plan de pago)                                              | TI del CNC, incluidos los simulacros de restauración |
| Cuentas del panel, contenido             | Administradores del CNC desde el panel                                                            | Igual                                                |
| Pipeline y despliegues                   | TI del CNC                                                                                        | TI del CNC                                           |
| Ajustes de seguridad de la plataforma    | TI en la consola de Firebase ([`configuracion-firebase.md`](seguridad/configuracion-firebase.md)) | TI en el servidor (cortafuegos, proxy, usuarios)     |

## Seguridad

|                               | Firebase                                                                                                                                                  | Servidor propio                                                           |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Control de acceso a los datos | `firestore.rules`, probadas con baterías de ataque (`tests/rules/`). Sin servidor: el panel escribe directo en la base y las reglas son la única barrera. | Un backend que controla cada solicitud (pendiente de construir y auditar) |
| Superficie que opera el CNC   | Pequeña: la consola y las cuentas                                                                                                                         | Mayor: el servidor completo, su red y su base                             |
| Panel en la red interna       | Posible solo a medias: Firebase Hosting es público; el panel queda en internet protegido por inicio de sesión y reglas                                    | Sí: el panel puede quedar accesible solo desde la red interna             |
| Bitácora                      | La escribe el navegador después de cada cambio (hallazgo A09-01); se complementa con Cloud Audit Logs                                                     | Puede escribirse en la misma transacción que el cambio                    |
| Abuso de cuota                | Riesgo real en el plan gratuito (A10-01); se mitiga con App Check, alertas y plan de pago con presupuesto                                                 | Se mitiga con límites de solicitudes en el proxy                          |
| Auditoría hecha               | OWASP Top 10:2025 y escáneres de Fluid Attacks sobre esta rama ([`docs/seguridad/`](seguridad/))                                                          | Pendiente: habrá que repetirla sobre la rama autoalojada                  |

## Residencia de los datos

Con Firebase, los datos del portal quedan en servidores de Google, en la región que se elija al crear
la base (el proyecto de pruebas usa `us-east1`). A la fecha de este documento ninguna región de Google
Cloud está en Guatemala; verifíquelo en la lista vigente de ubicaciones de Firestore. **Si es aceptable
que datos de gobierno se alojen en Google es una decisión abierta del CNC.** Todos los datos del portal
son públicos por naturaleza (no hay datos personales de ciudadanos ni números de chasis o motor), pero
las cuentas del panel (correos de operadores) y la bitácora también quedan ahí.

Con servidor propio, los datos quedan donde el CNC tenga su servidor.

## Recomendación del equipo desarrollador

1. **Si el CNC acepta alojar en Google, usar Firebase para producción**, en un proyecto nuevo bajo una
   cuenta institucional, **en el plan de pago (Blaze) con presupuesto y alertas**, App Check y los
   ajustes de consola de [`configuracion-firebase.md`](seguridad/configuracion-firebase.md). Razones:
   - es la única rama construida, probada y auditada;
   - no requiere que el CNC opere servidores, parches ni respaldos manuales;
   - el plan de pago evita que el sitio se caiga al agotar la cuota gratuita (A10-01) y habilita copias
     de seguridad administradas; el presupuesto y las alertas acotan el gasto.
2. **No usar el plan gratuito para producción** salvo que el CNC acepte por escrito que el sitio puede
   dejar de mostrar datos el resto del día si alguien agota la cuota, y que no habrá copias de
   seguridad administradas.
3. **Elegir el servidor propio** si el CNC decide que los datos no pueden estar en Google, o si quiere el
   panel solo en su red interna. En ese caso hay que construir y probar la rama autoalojada antes, y TI
   debe tener personal para operarla ([`docs/checklist-cnc-ti.md`](checklist-cnc-ti.md), sección
   «Opción autoalojada»).
4. **Firebase como puente** también es válido: empezar en Firebase y migrar al servidor propio cuando
   esté listo. El modelo de datos y las páginas son los mismos en las dos ramas; el traslado de datos
   entre ambas está pendiente de la rama autoalojada.

Decisiones que el CNC debe tomar (están también al inicio de [`docs/checklist-cnc-ti.md`](checklist-cnc-ti.md)):

- ¿Pueden los datos del portal alojarse en Google?
- ¿Quién es dueño de la cuenta de facturación?
- ¿Firebase es la solución final o un puente hasta tener servidor?

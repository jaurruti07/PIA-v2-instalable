# Opciones de hospedaje: Firebase o servidor propio

El portal se entrega en dos versiones para que la CNC elija dónde alojarlo. Las páginas públicas y el modelo de datos
son los mismos; cambian el acceso a datos, el inicio de sesión y la instalación. El equipo desarrollador entrega el
software y las guías: **no opera la infraestructura** en ninguna de las dos.

| | Servidor propio (paquete `PIA-autoalojado`) | Firebase (esta versión) |
|---|---|---|
| Piezas | Proxy con TLS, un proceso de Node.js y PostgreSQL 17 | Firebase Hosting, Cloud Firestore, Firebase Authentication, Realtime Database (visitas) y una Cloud Function (alta de usuarios) |
| Dónde quedan los datos | En el servidor de la CNC | En centros de datos de Google; ninguno está en Guatemala |
| Panel solo en la red interna | Sí | No del todo: el sitio del panel queda en internet, protegido por inicio de sesión y reglas |
| Quién aplica parches, TLS, respaldos y disponibilidad | TI de la CNC | Google; TI configura las copias administradas |
| Costo directo | Dos servidores (pruebas y producción), espacio para respaldos y certificados | Pago por uso, según el tráfico; no se ha estimado el monto |
| Costo de personal | Mayor: sistema, Node.js, PostgreSQL, respaldos, certificados y vigilancia | Menor: consola y cuentas |
| Si se acaba la capacidad | Depende del servidor: **sin pruebas de carga** | En el plan gratuito, al agotar la cuota diaria de lecturas el sitio deja de mostrar datos hasta el día siguiente. En el plan de pago no se corta, pero cuesta |
| Quién controla el acceso a los datos | El servidor revisa cada solicitud, y cada puerto entra a la base con una cuenta de permisos mínimos | Las reglas de seguridad de Firestore: el panel escribe directo en la base |
| Auditoría de visitas | Puede guardar la dirección IP, si se aprueba | No puede |
| Qué necesita de la CNC para empezar | Servidores, DNS, certificados y personal que lo opere | Una cuenta institucional de Google y una cuenta de facturación institucional |

## Qué está probado

La versión de servidor propio se instaló de principio a fin en Linux, con Docker y sin Docker
(guía de su paquete, sección 18). **No** se ha probado en Windows Server, ni con
tráfico real, ni en un servidor de la CNC. El estado de la
versión Firebase está en [`checklist-entrega.md`](checklist-entrega.md).

## Recomendación

1. **Si la CNC quiere los datos y el panel dentro de su red, y TI puede operar un servidor** (parches, respaldos,
   vigilancia y alguien que responda si se cae): servidor propio, después de pasar en un servidor de pruebas la lista de
   comprobación completa, con una restauración incluida.
2. **Si ese servidor no está listo y probado a tiempo**, o TI no tiene personal para operarlo: Firebase, en un proyecto
   nuevo de una cuenta institucional y en el plan de pago (Blaze), con presupuesto y alertas. El plan gratuito no conviene para
   producción, por la cuota diaria.
3. **Empezar en Firebase y pasar después al servidor propio** es posible: el contenido, la flota y las cuentas se
   trasladan con dos archivos. No se trasladan las contraseñas, la bitácora ni las visitas.
   → [`despliegue-autoalojado.md`](despliegue-autoalojado.md).

## Decisiones de la CNC

- ¿Pueden los datos del portal, las cuentas del personal y la bitácora alojarse en Google?
- ¿Quién opera el servidor propio y quién responde fuera de horario?
- Si es Firebase: ¿quién es dueño de la cuenta de facturación, y es definitivo o un paso intermedio?

Con Firebase, siga con [`checklist-cnc-ti.md`](checklist-cnc-ti.md) y [`pipeline.md`](pipeline.md).

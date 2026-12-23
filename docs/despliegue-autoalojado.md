# Versión para servidor propio

La versión para alojar el portal en un servidor del CNC, sin Firebase, **se entrega en otro paquete**:
`PIA-autoalojado`. Este paquete contiene solo la versión Firebase.

| Qué busca | Dónde está, dentro de `PIA-autoalojado` |
| --- | --- |
| Por dónde empezar | `LEAME-PRIMERO.md` |
| Instalación, con Docker o directamente en Linux | `docs/despliegue-autoalojado.md` |
| Cómo funciona por dentro | `docs/arquitectura-autoalojada.md` |
| Tareas de TI | `docs/checklist-cnc-ti.md` |
| Seguridad del servidor | `docs/seguridad/configuracion-servidor.md` |

Las páginas públicas y el modelo de datos son los mismos en las dos versiones. Se puede empezar en Firebase
y pasar después al servidor propio: el contenido, la flota y las cuentas se trasladan con dos archivos. No se
trasladan las contraseñas, la bitácora ni las visitas. Los pasos están en la guía de instalación de ese
paquete, sección 15.

Cuál conviene: [`opciones-de-hospedaje.md`](opciones-de-hospedaje.md).

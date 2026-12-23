# Revisión de seguridad de la versión autoalojada (OWASP Top 10:2025)

Revisión **interna** del 22 y 23 de diciembre de 2026, hecha por el equipo desarrollador con un revisor que no escribió
el código. **No es una certificación ni sustituye una prueba de penetración de un tercero.** Cubre el servidor
(`apps/servidor`), el motor del panel (`packages/datos`), los dos sitios y el instalador (`instalacion/`).

- Qué debe configurar y comprobar TI: [`configuracion-servidor.md`](configuracion-servidor.md).
- Escáneres de Fluid Attacks: [`fluid-attacks.md`](fluid-attacks.md).

## Resultado

Se corrigieron 12 defectos. En once se repitió el ataque y ya no funciona; el otro (S-09, permisos en Windows) está
corregido en la guía pero **sin probar**. No queda abierto ninguno de severidad alta.

| Severidad | Corregidos | Abiertos |
|---|---|---|
| Alta | 1 | 0 |
| Media | 6 | 4 |
| Baja | 4 | 8 |
| Informativa | 1 | 3 |

## Cómo se probó

Se atacó un servidor real, compilado con el mismo procedimiento que el de la entrega, con su propia base PostgreSQL 17 y
4 612 vehículos, en el equipo de desarrollo y con pocas solicitudes. Hubo instancias sin proxy, detrás de un proxy, en
modo producción y con la memoria de Node.js limitada a 1 GB. El camino Docker se instaló aparte, con el nginx de la
entrega delante.

## Defectos corregidos

| Id | Severidad | Defecto | Comprobación |
|---|---|---|---|
| S-01 | Media | Una cuenta desactivada podía terminar una solicitud abierta antes, hasta 120 s después. Un administrador ya desactivado creó así otro administrador | La sesión se vuelve a leer después de recibir los datos: responde 401 y no escribe nada |
| S-02 | Media | Un administrador pasado a operador sin indicar módulos quedaba con **todos** | Se rechaza (422): «todos los módulos» hay que pedirlo de forma explícita |
| S-03 | Baja | Dos administradores que se desactivaban a la vez dejaban el sistema sin ninguno (4 de 5 intentos) | Siempre queda uno (5 de 5) |
| S-04 | Baja | Con caracteres invisibles se podía exportar la bitácora sin dejar constancia | Se rechaza (422) |
| S-05 | Media (IIS) | Si el proxy manda la IP con puerto, como puede hacer IIS, los límites por IP dejaban de funcionar sin aviso | Se quita el puerto: al intento 11 responde 429 |
| S-06 | Informativa | Siete datos de tipo inesperado daban error 500 | Ninguno da 500 |
| S-07 | **Alta** | «Visitas» leía el rango completo en memoria. Con 800 000 visitas y 1 GB, el proceso murió y con él **el sitio público** | Ahora lee por páginas y el panel se detiene en 200 000, con aviso de que las cifras no son el total. Mismas 800 000 filas, dos lecturas a la vez: 354 MB como máximo y el sitio siguió respondiendo (peor espera, 0.5 s) |
| S-08 | Media | El servidor arrancaba con cualquier cuenta de PostgreSQL, también un superusuario: la bitácora se podría alterar y el puerto público leería cuentas | No arranca y nombra la variable. Probado con superusuario, dueño y la cuenta del panel en el sitio público |
| S-09 | Media (Windows) | Fuera de `C:\pia\config`, otras cuentas del equipo podían leer los respaldos y crear archivos donde corren los programas | La guía cierra `C:\pia` antes de copiar nada. **Sin probar**: no hubo un Windows Server |
| S-10 | Baja | `crear-base.sh` podía dejar las contraseñas en el registro de PostgreSQL | Con el registro al máximo no aparecen; tampoco si la orden falla |
| S-11 | Baja | nginx atendía solicitudes por IP o con otro nombre | Las cierra sin responder |
| A03-02 | Media | 156 paquetes de `package-lock.json` sin huella: `npm ci` no podía comprobar lo que descargaba. Venía de la versión Firebase | Completado sin cambiar versiones; `npm ci` lo acepta |

## Hallazgos abiertos

| Id | Severidad | Hallazgo | Qué hacer |
|---|---|---|---|
| A07-01 | Media | El panel no tiene segundo factor (MFA) | Panel solo en la red interna o por una VPN que sí lo exija |
| A09-02 | Media | El servidor registra intentos fallidos, límites y errores, pero **no avisa a nadie** | Conectar los registros al monitoreo: [`configuracion-servidor.md`](configuracion-servidor.md#vigilancia-y-alertas) |
| A03-03 | Media | Nadie revisa las dependencias de forma continua | `npm audit --omit=dev` cada semana: [`../pipeline.md`](../pipeline.md) |
| A03-05 | Media | Node.js 22 deja de recibir parches el 30 de abril de 2027 | Planificar el paso a Node.js 24, que **no está probado** con el portal |
| S-12 | Baja | La flota no se puede listar, pero sí adivinar placa por placa, a 120 por minuto e IP. En un rango denso existían 9 de 120 placas inventadas | Aceptado: son los datos que muestra el sitio. No cargar en producción datos sin aprobar |
| S-13 | Baja | Quien alcance el panel y conozca un correo puede mantener bloqueada esa cuenta: cinco fallos la bloquean 15 minutos | Restringir el panel por red y tener dos administradores |
| VIS-02 | Baja | Se pueden inventar visitas: hasta 240 por minuto e IP, unos 97 MB al día por IP | Vigilar el disco y leer las cifras como aproximadas |
| VIS-03 | Baja | El dueño de la base y los superusuarios pueden borrar visitas o alterar la bitácora | Pocas personas con esas cuentas y respaldos fuera del servidor |
| S-14 | Baja | Quien tomara control del proceso podría **agregar** entradas falsas a la bitácora, aunque no cambiar ni borrar las que existen | Copiar los registros a otro equipo, para contrastar |
| A02-05 | Baja | El sitio público admite imágenes de cualquier dirección `https`: un operador podría poner una que rastree visitantes | Revisar las imágenes que se publican |
| A05-01 | Baja | En los CSV no se neutraliza un texto que empieza con espacios y luego `=`. No se comprobó si Excel lo ejecuta | Corregir en una próxima versión |
| INF-01 | Baja | El directorio y los canales publican algunos correos personales o de Gmail, como se recibieron | Decisión de la CNC |
| A03-06 | Informativa | Las imágenes de Docker van por etiqueta, no por huella | Aceptado: así `--pull` trae los parches. La guía anota las huellas probadas |
| A01-03 | Informativa | Un operador con «Todos los módulos» también lee la bitácora | Por diseño. No incluye visitas ni usuarios |
| S-15 | Informativa | En Windows, otros servicios que usen `LocalService` pueden leer `pia.env` | Servidor dedicado al portal |

**Google Analytics.** El sitio se entrega sin él y su política de contenido bloquea ese origen. Si la CNC lo aprueba y se
compila con su ID, entra un script de un tercero: [`../google-analytics.md`](../google-analytics.md).

## Qué resistió, por categoría

Todo se ejecutó contra el servidor, salvo donde se dice otra cosa.

- **A01, acceso.** Las rutas del panel sin sesión, o con una inventada, vencida, inactiva o de una cuenta desactivada:
  480 solicitudes, todas 401 y la base sin cambios. Tres operadores con distintos módulos contra las 73 operaciones: 403
  en lo ajeno. Un operador no puede subirse el rol ni tocar otras cuentas. Solicitudes desde otro sitio: 15 variantes,
  todas rechazadas. El panel no existe en el puerto público y ninguna ruta lista la flota.
- **A01, cuentas de la base.** La del sitio público solo lee lo publicado y agrega visitas. La del panel no puede cambiar
  ni borrar la bitácora. Ninguna puede crear tablas, cambiar de rol ni leer archivos.
- **A02, configuración.** Encabezados de seguridad presentes en modo producción. No arranca con la cookie insegura en
  producción, el panel sin `https` ni puertos repetidos. Archivos ocultos y rutas con `..`: 404. En Docker: cuenta sin
  privilegios, archivos de solo lectura, base sin puerto publicado. En nginx: TLS 1.1 rechazado y la placa oculta en el
  registro de accesos. El rechazo de redes ajenas al panel lo probó quien hizo el instalador.
- **A03, dependencias.** `npm audit`: 0 avisos. `npm audit signatures`: 623 paquetes con firma válida. El servidor
  compilado no contiene Firebase ni bibliotecas de nube.
- **A04, criptografía.** Contraseñas con `scrypt`; de las sesiones y los enlaces solo se guarda el resumen. Cookie
  `__Host-`, `HttpOnly`, `Secure` y `SameSite=Strict`. En el código solo hay contraseñas de prueba y de ejemplo (búsqueda
  manual). La base y los respaldos **no van cifrados**: lo resuelve TI.
- **A05, inyección.** SQL en placas, filtros, cursores y orden: sin efecto. HTML y scripts guardados desde el panel se ven
  como texto en 6 páginas públicas y 10 pantallas, en un navegador real. `javascript:`, `data:` y `vbscript:` se rechazan.
- **A06, diseño y límites.** Los límites por IP no se evaden escribiendo `X-Forwarded-For`, tampoco a través de nginx; se
  guardan en memoria y un reinicio los pone en cero. Datos enormes o mal formados: 4xx. Las conexiones a medias se cierran
  a los 36 s (encabezados) o 126 s (cuerpo).
- **A07, autenticación.** Misma respuesta y mismo tiempo en 9 estados de cuenta: no se puede saber qué correos existen.
  Cinco fallos bloquean la cuenta, también si son simultáneos. La sesión cambia de identificador al ingresar y no sirve
  después de salir. Los enlaces de contraseña sirven una sola vez.
- **A08 y A09, integridad y registros.** El servidor arma lo que se publica; el navegador ya no lo envía. Cada cambio y su
  entrada en la bitácora van en la misma transacción (leído). En unas 2 000 líneas de registro no apareció ninguna
  contraseña, placa, correo ni token.
- **A10, errores.** Los errores internos devuelven solo un número de referencia. Los comandos no muestran la contraseña de
  la base, ni con una dirección mal escrita.

## Hallazgos de la versión Firebase que ya no aplican

| Id | Por qué desapareció |
|---|---|
| A01-01, A01-02, A09-01 | La bitácora la escribe el servidor, no el navegador |
| A01-04, A08-01 | Los paquetes públicos los genera el servidor, no el navegador |
| A01-06, INF-02 | No hay reglas de Firestore, solo operaciones del servidor con datos validados |
| A01-05 | Los controles de textos e idiomas siguen, ahora en el servidor |
| A01-07 | El respaldo es `pg_dump`, de toda la base |
| A01-08, A02-07 | No hay Cloud Function ni registro público: el alta es una operación del servidor |
| A02-01 a A02-04 | Los encabezados y la caché los pone el servidor |
| A02-06 | TLS y certificados son de la institución |
| A03-01, A03-04 | Ya no están `firebase-tools` ni el sitio anterior |
| A04-01 | No hay clave web de Firebase |
| A10-01 | No hay cuota gratuita que agotar; hay límites por IP |
| VIS-01 | Las visitas pasan por el servidor, que las valida |

## Qué no se probó

- Carga real y denegación de servicio: no se sabe cuántas personas a la vez soporta.
- Windows Server e IIS: solo se leyó la configuración.
- Correo por un SMTP real, y PostgreSQL en otro equipo.
- El servidor de la institución, con su red, su nombre y sus certificados. Al instalar, TI debe pasar la lista de
  [`configuracion-servidor.md`](configuracion-servidor.md#comprobación-después-de-instalar).

## Pruebas automáticas

Los defectos del servidor (S-01 a S-08) tienen pruebas en `apps/servidor/test/`, que corren con `npm run test:servidor`.
Los ataques con contenido malicioso al sitio público están en `tests/e2e/seguridad.spec.ts`.

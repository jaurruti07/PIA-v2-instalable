# Guía de despliegue autoalojado (servidor del CNC)

Guía para el equipo de TI del CNC sobre la opción de alojar el portal PIA en un servidor propio, sin
Firebase.

> **Estado: la rama autoalojada todavía no existe.** Este documento describe la arquitectura objetivo y
> lo que TI puede preparar desde ya. Donde dice **«pendiente de la rama autoalojada»** no hay comandos
> todavía: se escribirán cuando la rama esté construida y probada. Nada de lo que sigue describe
> software existente salvo que se indique.

Comparación con Firebase y recomendación: [`docs/opciones-de-hospedaje.md`](opciones-de-hospedaje.md).

## Qué será la rama autoalojada

Decisión del equipo desarrollador con el CNC: el portal se entrega en **dos ramas de git** para que el
CNC elija dónde alojarlo.

|                         | Rama `firebase` (existe)                      | Rama autoalojada (pendiente)                               |
| ----------------------- | --------------------------------------------- | ---------------------------------------------------------- |
| Sitio público           | Next.js, exportación estática                 | **el mismo**: mismas páginas y mismo modelo de datos       |
| Panel de administración | Next.js, exportación estática                 | el mismo, salvo inicio de sesión y acceso a datos          |
| Datos                   | Cloud Firestore                               | **una base PostgreSQL** en el servidor del CNC             |
| Inicio de sesión        | Firebase Authentication (correo y contraseña) | inicio de sesión propio del servidor (correo y contraseña) |
| Lógica de servidor      | ninguna (reglas de Firestore)                 | backend Express (Node.js) con API REST                     |
| Despliegue              | Firebase Hosting                              | servidor del CNC detrás de un proxy inverso con TLS        |

Reglas que ya están decididas para la rama autoalojada:

- Usa **solo PostgreSQL** (no MySQL ni SQLite). Los scripts MySQL que el CNC compartió sirven solo
  como referencia.
- No conserva ningún interruptor entre motores de datos: cada rama tiene solo el suyo.
- Las páginas públicas y el modelo de datos de vehículos son idénticos a los de la rama `firebase`; las
  diferencias se limitan a la capa de acceso a datos, el inicio de sesión y el despliegue.
- La búsqueda de vehículos sigue siendo por placa exacta, una consulta por búsqueda; la flota completa
  nunca se envía al navegador.
- Sin APIs de pago (el asistente Lupita con Gemini no se incluye).

El código ya está preparado para ese cambio: las páginas solo usan `datos()` de `src/lib/datos.ts`, y
ese archivo es el único que conoce Firebase. La rama autoalojada implementará un `PortalBackend` REST
(`fetchBundle`, `fetchVehicle`) sin tocar las páginas (ver «Acceso a datos» en
[`docs/migracion-next.md`](migracion-next.md)).

## La rama `refactor/distribucion-node-express` del repositorio del CNC

El repositorio de origen (`origin`, de la persona de contacto del CNC) tiene una rama remota
`refactor/distribucion-node-express`, con último commit del 10 de noviembre de 2026. **No es la rama
autoalojada de esta entrega**; es una versión anterior hecha del lado del CNC. Lo que contiene, según
su código (revisado sin ejecutarlo):

- El sitio **heredado** (páginas HTML sueltas, `js/`, `admin/`), no el portal Next.js de esta entrega.
- Un servidor Express 4 en un solo archivo (`server.js`, unas 2 100 líneas) que sirve esas páginas y una
  API REST (`/api/:module`, `/api/auth/login`, `/api/admin/…`, `/api/chatbot/…`).
- **Sin base de datos**: los datos viven en archivos JSON (los de cada módulo dentro de la carpeta de la
  aplicación; identidades, bitácora y visitas en una carpeta privada `PIA_DATA_DIR`), con escritura
  atómica y copias rotativas.
- Exactamente dos cuentas de operador fijas, con contraseña local (PBKDF2) que se define por variables
  de entorno en el primer arranque. Uno de sus documentos describe además un acceso por Microsoft Entra
  ID que su README no menciona.
- El asistente Lupita con la API de Gemini (`@google/genai`), que es de pago.
- `Dockerfile`, `docker-compose.yml`, un script de instalación en Windows Server con IIS
  (`deploy-iis.ps1`, `web.config`) y un flujo de GitHub Actions propio.
- Por lo leído en el código, `GET /api/vehiculos` responde sin autenticación con el módulo completo de
  vehículos, lo que contradice la regla de no enviar la flota al navegador (no se verificó en
  ejecución).

Sirve como referencia de cómo el CNC pensaba instalarlo (Docker o IIS, carpeta de datos fuera del sitio
público, verificación `GET /api/health`). La rama autoalojada de esta entrega partirá del portal
Next.js de la rama `firebase`, con PostgreSQL, no de este servidor.

## Arquitectura objetivo

```mermaid
flowchart LR
  V[Visitante] -->|HTTPS 443| P[Proxy inverso con TLS]
  P -->|archivos estáticos| SP[Sitio público<br/>exportación estática]
  P -->|/api/ público: paquetes y placa exacta| API[Backend Express<br/>Node.js LTS]
  O[Operador en la red interna] -->|HTTPS, solo red interna| PA[Proxy del panel]
  PA -->|archivos estáticos| SA[Panel<br/>exportación estática]
  PA -->|/api/ de administración| API
  API --> DB[(PostgreSQL 17)]
  DB --> R[Respaldos fuera del servidor]
```

- **Dos sitios**, como en Firebase: el público, abierto a internet, y el panel, **accesible solo desde
  la red interna del CNC** (o por VPN). El backend debe rechazar las rutas de administración que lleguen
  por el sitio público, no solo ocultarlas.
- La API pública solo expone lo mismo que Firebase expone hoy: los paquetes públicos por clave y un
  vehículo por placa exacta. Nada de listados.
- PostgreSQL escucha solo en `localhost` o en una red privada, nunca en internet.

## Lo que TI puede preparar desde ya

Son recomendaciones del equipo desarrollador. Los valores de tamaño son estimaciones: **no se han hecho
pruebas de carga**.

### Servidor

| Tema                  | Recomendación                                                                                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tamaño                | Clase pequeña: 2 vCPU, 4 GB de RAM y 40–80 GB de disco SSD para aplicación, base y respaldos locales de corto plazo. La base de vehículos revisada tiene 4 832 registros (4 612 publicables); el contenido de las demás páginas son unos cientos de registros.            |
| Entornos              | Dos servidores o máquinas virtuales separadas: **pruebas** y **producción**. Nunca probar en producción.                                                                                                                                                                  |
| Sistema operativo     | Linux de soporte largo (por ejemplo Ubuntu Server LTS o Debian estable), con actualizaciones de seguridad automáticas. Si la política de TI exige Windows Server, la rama del CNC muestra un esquema con IIS como proxy; la rama autoalojada se probará primero en Linux. |
| Node.js               | Versión LTS: **Node.js 22** es la probada en este repositorio (`.nvmrc`); Node 24 está admitido en `package.json` pero sin probar.                                                                                                                                        |
| PostgreSQL            | **17**, del repositorio oficial de PostgreSQL o del sistema operativo si trae esa versión.                                                                                                                                                                                |
| Acceso administrativo | SSH solo con llaves, sin contraseña ni acceso directo de `root`; o el equivalente que use TI.                                                                                                                                                                             |
| Hora                  | NTP activo (la bitácora y las sesiones dependen de la hora del servidor).                                                                                                                                                                                                 |

### Red y TLS

| Tema                     | Recomendación                                                                                                                                                                                                                                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proxy inverso            | nginx (o Caddy, o el que use TI) delante de Node.js. Termina TLS, sirve los archivos estáticos y reenvía `/api/` al backend en `127.0.0.1`.                                                                                                                                                                     |
| Certificados             | Certificado para `pia.gob.gt` (o el dominio que decida el CNC) y para el nombre interno del panel. Renovación automática si se usa una autoridad como Let's Encrypt.                                                                                                                                            |
| TLS                      | Solo TLS 1.2 y 1.3; HSTS.                                                                                                                                                                                                                                                                                       |
| Encabezados de seguridad | Los mismos que hoy define `firebase.json` para cada sitio (CSP de encabezado, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP, caché). La CSP por página ya viene dentro de cada HTML. **Pendiente de la rama autoalojada:** la configuración exacta del proxy. |
| Cortafuegos              | Entrada: 443 (y 80 solo para redirigir a 443) para el sitio público; el panel solo desde la red interna; SSH solo desde la red de administración. Salida: lo mínimo (actualizaciones del sistema, envío de respaldos). PostgreSQL y Node.js nunca expuestos.                                                    |
| Límites                  | Límite de solicitudes por IP en el proxy para `/api/` (búsqueda de placas e inicio de sesión).                                                                                                                                                                                                                  |

### Procesos

| Tema                     | Recomendación                                                                                                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supervisión del proceso  | systemd (en Linux) con reinicio automático, usuario propio sin privilegios y sin shell, y el sistema de archivos de la aplicación en solo lectura para ese usuario. Docker Compose es una alternativa válida si TI ya lo opera. |
| Secretos                 | Variables de entorno o archivo de configuración fuera del repositorio, legible solo por el usuario del servicio (secreto de sesión, contraseña de la base). Nunca en git.                                                       |
| Usuario de base de datos | Uno para la aplicación, con permisos solo sobre su esquema; otro, distinto, para migraciones y respaldos.                                                                                                                       |

### Respaldos y simulacros de restauración

- Respaldo diario de PostgreSQL (`pg_dump` en formato personalizado, o respaldo continuo con archivado
  de WAL si TI lo maneja), copiado **fuera del servidor** y cifrado.
- Retención sugerida: 14 diarios y 12 mensuales (decisión del CNC según su normativa).
- **Simulacro de restauración** al menos una vez por trimestre: restaurar el último respaldo en el
  servidor de pruebas y comprobar que el sitio responde y que una placa conocida aparece. Un respaldo
  que no se ha restaurado nunca no está probado.
- Respaldo adicional antes de cada carga masiva de vehículos y antes de cada actualización de versión.
- **Pendiente de la rama autoalojada:** los comandos exactos de respaldo y restauración del esquema.

### Actualizaciones y parches

- Sistema operativo: parches de seguridad automáticos; reinicios programados en una ventana acordada.
- Node.js y PostgreSQL: seguir las versiones menores de la misma versión mayor; cambiar de versión
  mayor solo después de probar en el servidor de pruebas.
- Dependencias de la aplicación: `npm audit --omit=dev` en el pipeline y revisión mensual; desplegar
  versiones nuevas del portal como releases etiquetados.

### Registros y monitoreo

- Registros del proxy (acceso y errores), de la aplicación (a `journald` o a archivos rotados) y de
  PostgreSQL, conservados al menos 90 días (o lo que exija la normativa del CNC) y, de preferencia,
  enviados a un servidor de registros central.
- Los registros no deben contener contraseñas ni tokens.
- Monitoreo de disponibilidad del sitio público (una solicitud periódica a la página principal y a la
  verificación de salud de la API), uso de disco y vencimiento de certificados, con alertas a un correo
  institucional.
- La bitácora del panel (quién cambió qué) quedará en la base de datos. **Pendiente de la rama
  autoalojada:** su tabla y su consulta.

### Pipeline (esquema)

Mismo orden que en Firebase ([`docs/pipeline.md`](pipeline.md), «Qué debe correr un pipeline»), con
estas diferencias:

1. Revisión estática y pruebas: lint, knip, `npm audit`, unitarias, compilación y su revisión; las
   pruebas de integración y de navegador correrán contra una PostgreSQL de prueba en lugar de los
   emuladores (**pendiente de la rama autoalojada**).
2. Escáneres de seguridad: los mismos (SAST, SCA, secretos); el DAST, contra el servidor de pruebas.
3. Empaquetado: los dos sitios estáticos y el backend, como un artefacto versionado (archivo o imagen
   de contenedor).
4. Despliegue a pruebas automático; a producción, con aprobación manual y desde una etiqueta `v*`.
5. Migraciones de base de datos como un paso explícito, con respaldo previo.
6. Reversión: volver a desplegar el artefacto anterior; si hubo migración de base, restaurar el
   respaldo previo.

Las credenciales del pipeline hacia el servidor (llave SSH de despliegue o acceso al registro de
contenedores) deben tener solo los permisos del despliegue, nunca acceso de administración del
servidor.

## Pendiente de la rama autoalojada

- Esquema de PostgreSQL (tablas equivalentes a las colecciones descritas en
  [`docs/base-de-datos-firebase.md`](base-de-datos-firebase.md)).
- Backend Express: API pública (paquetes y placa exacta), API del panel, inicio de sesión, bitácora.
- Implementación REST de la capa de datos del sitio y del panel.
- Scripts de carga inicial y de carga de vehículos para PostgreSQL.
- Pruebas contra PostgreSQL, manual de instalación con comandos, configuración del proxy y unidades de
  systemd o archivo de Docker Compose.

# Guía de instalación en un servidor propio

Para quien administra los servidores de la CNC. Lleva del archivo zip a un portal funcionando, sin compilar nada
y sin ayuda del equipo desarrollador. Los nombres `pia.ejemplo.gob.gt` y `panel.pia.ejemplo.gob.gt` son ejemplos:
cámbielos por los suyos en todos los comandos.

**Instalar:** [1. Qué se instala](#1-qué-se-instala) · [2. Requisitos](#2-requisitos) ·
[3. Descomprimir](#3-descomprimir-la-entrega) · **un** camino: [A. Docker](#4-camino-a-docker),
[B. Linux](#5-camino-b-linux-sin-docker) o [C. Windows](#6-camino-c-windows-server) ·
[7. Proxy y TLS](#7-proxy-inverso-y-tls) · [8. Antes de abrir al público](#8-antes-de-abrir-el-sitio-al-público) ·
[9. Lista de comprobación](#9-lista-de-comprobación)

**Después:** [10. Recompilar para producción](#10-recompilar-los-sitios-para-producción) ·
[11. Correo](#11-correo-smtp) · [12. Límites y eventos](#12-límites-por-ip-y-eventos) ·
[13. Respaldos](#13-respaldos) · [14. Actualizar y revertir](#14-actualizar-y-revertir) ·
[15. Traer los datos de la versión Firebase](#15-traer-los-datos-de-la-versión-firebase) ·
[16. Operación](#16-operación-diaria) · [17. Problemas frecuentes](#17-problemas-frecuentes) ·
[18. Qué se probó](#18-qué-se-probó-y-qué-no)

## 1. Qué se instala

```mermaid
flowchart LR
  V[Visitante] -->|443| P[Proxy con TLS<br/>nginx o IIS]
  O[Personal, red interna] -->|443| P
  P -->|127.0.0.1:8080| S[Servidor PIA<br/>un proceso Node.js]
  P -->|127.0.0.1:8081| S
  S --> B[(PostgreSQL 17)]
  B --> R[Respaldos fuera<br/>del servidor]
```

| Puerto | Qué entrega | Quién debe llegar |
|---|---|---|
| 8080 | Sitio público y su API de lectura | Cualquiera, a través del proxy |
| 8081 | Panel de administración | **Solo la red interna**, a través del proxy |

El puerto público no tiene ninguna ruta del panel: aunque el proxy se configure mal, por él no se puede
administrar nada. Node.js y PostgreSQL nunca se exponen directamente.

Hay tres cuentas de base de datos, cada una con lo mínimo:

| Cuenta | La usa | Puede |
|---|---|---|
| `pia_publico` | El puerto público | Leer lo publicado y agregar visitas |
| `pia_admin` | El puerto del panel | Leer y cambiar el contenido; en la bitácora solo leer y agregar |
| `pia_dueno` | Los comandos de instalación y carga, **nunca el servidor** | Todo sobre la base `pia` |

## 2. Requisitos

| | Necesario |
|---|---|
| Servidores | Dos, separados: **pruebas**, accesible solo desde la red interna, y **producción**. Instale primero en pruebas. |
| Tamaño inicial | 2 vCPU, 4 GB de RAM y 40 GB de disco SSD, más el espacio de los respaldos. Es una referencia de partida: **no se han hecho pruebas de carga**. |
| Camino A | Linux con Docker Engine y el complemento Docker Compose 2.24 o posterior. |
| Camino B | Linux con systemd, **Node.js 22** (22.12 o posterior), **PostgreSQL 17** y nginx 1.18 o posterior. Debian 13 trae PostgreSQL 17; en otros sistemas use el repositorio oficial (<https://www.postgresql.org/download/>). Node.js 22: <https://nodejs.org/>. |
| Camino C | Windows Server 2019 o posterior. **No probado por nosotros**: vea la sección 6. |
| Nombres DNS | Uno público para el sitio y otro, que solo resuelva en la red interna, para el panel. |
| Certificados TLS | Uno por nombre, con su cadena. Para el nombre interno, el de la autoridad certificadora institucional o uno obtenido por DNS. |
| Hora | Sincronización NTP activa: las sesiones y la bitácora dependen de la hora del servidor. |
| Salida a internet | Solo durante la instalación (imágenes de Docker o paquetes) y para recompilar (sección 10). En funcionamiento el servidor no llama a nadie, salvo al SMTP si lo configura. |

## 3. Descomprimir la entrega

El zip trae una carpeta con el código fuente y todo lo ya compilado:

| Carpeta | Contenido |
|---|---|
| `dist-servidor/` | Servidor y comandos (Node.js 22 y nada más: no hace falta `npm install`) |
| `dist/publico/`, `dist-admin/` | Los dos sitios compilados, **para el ambiente de pruebas** (sección 10) |
| `datos/vehiculos_publicos.json` | Flota: 4 612 vehículos, solo campos públicos. **Pendiente de la aprobación de la CNC**: mientras tanto, no se carga en producción (sección 8) |
| `instalacion/` | Configuración de ejemplo, Docker, systemd, nginx, Windows y respaldos |
| `docs/` | Guías |

En Linux (caminos A y B), con el zip en la carpeta actual:

```bash
V=PIA-autoalojado-2026-12-23
sudo mkdir -p /opt/pia/versiones
sudo unzip -q $V.zip -d /opt/pia/versiones
sudo ln -sfn /opt/pia/versiones/$V /opt/pia/actual
sudo chmod 755 /opt/pia/actual/instalacion/*.sh
cd /opt/pia/actual && sha256sum --check --quiet MANIFIESTO.txt && echo "Archivos completos"
```

`/opt/pia/actual` es un enlace a la versión en uso: así se actualiza y se revierte sin mover archivos. La
configuración queda aparte, en `/etc/pia`, y los datos que se cargan, en `/var/lib/pia/datos`.

## 4. Camino A: Docker

Docker crea la base, sus cuentas y las tablas, y arranca el servidor. La base no publica ningún puerto.

**4.1 Configuración.** Los valores secretos se generan aquí mismo; nadie tiene que inventarlos.

```bash
sudo install -d -m 700 /etc/pia
sudo install -m 644 /opt/pia/actual/instalacion/pia.env.ejemplo /etc/pia/pia.env
sudo install -m 644 /opt/pia/actual/instalacion/pia-migraciones.env.ejemplo /etc/pia/pia-migraciones.env
for c in PUBLICO PANEL DUENO; do
  sudo sed -i "s/CAMBIAR_CLAVE_$c/$(openssl rand -hex 24)/" /etc/pia/pia.env /etc/pia/pia-migraciones.env
done
sudo sed -i 's/@127\.0\.0\.1:5432/@base:5432/' /etc/pia/pia.env /etc/pia/pia-migraciones.env
openssl rand -hex 24 | sudo tee /etc/pia/bd-superusuario.clave > /dev/null
```

Los archivos se pueden leer (644) porque los contenedores usan otras cuentas; los protege la carpeta, en la que
solo entra `root` (700). No cambie ese 700.

Abra `/etc/pia/pia.env` y ponga en `PIA_ORIGEN_PANEL` la dirección real del panel. El resto puede quedar como está.

**4.2 Archivos de la flota.** En la carpeta que ven los comandos como `/datos`:

```bash
sudo install -d -o 10001 -g 10001 -m 750 /var/lib/pia/datos
sudo install -o 10001 -g 10001 -m 640 /opt/pia/actual/datos/vehiculos_publicos.json \
  /opt/pia/actual/instalacion/flota-vacia.json /var/lib/pia/datos/
```

**4.3 Arrancar y cargar los datos.**

```bash
cd /opt/pia/actual/instalacion/docker
sudo docker compose up -d --build
sudo docker compose run --rm herramientas cargar-semilla
```

La semilla trae 30 vehículos **ficticios**. Reemplácelos ahora, con **una** de estas dos órdenes:

```bash
# En pruebas, o en producción si la CNC ya aprobó los datos: la flota real
sudo docker compose run --rm herramientas cargar-vehiculos /datos/vehiculos_publicos.json --reemplazar

# En producción, si la CNC todavía no los aprueba: ningún vehículo
sudo docker compose run --rm herramientas importar-respaldo /datos/flota-vacia.json --reemplazar
```

La primera termina en `Quedan en la base: 4612 (4612 contados…)`; la segunda, en `Respaldo importado.`

**4.4 Primer administrador.** Imprime un enlace que sirve una vez y vence en 72 horas. Ábralo cuando el proxy ya
funcione (sección 7).

```bash
cd /opt/pia/actual/instalacion/docker
sudo docker compose run --rm herramientas crear-usuario --correo admin@ejemplo.gob.gt \
  --nombre "Administración PIA" --rol admin --responsable quien.instala@ejemplo.gob.gt
```

**4.5 Comprobar.** Las dos respuestas deben ser `{"estado":"ok"}`:

```bash
cd /opt/pia/actual/instalacion/docker
sudo docker compose ps
sleep 5
curl -s http://127.0.0.1:8080/api/salud; echo; curl -s http://127.0.0.1:8081/api/salud; echo
```

**4.6 Respaldo diario** (02:15, 14 copias diarias y 12 mensuales en `/var/backups/pia`):

```bash
sudo install -d -m 700 /var/backups/pia
cd /opt/pia/actual
sudo cp instalacion/systemd/pia-respaldo.service instalacion/systemd/pia-respaldo.timer /etc/systemd/system/
sudo mkdir -p /etc/systemd/system/pia-respaldo.service.d
printf '[Service]\nUser=root\nGroup=root\nEnvironment=PIA_COMPOSE=/opt/pia/actual/instalacion/docker/compose.yml\n' \
  | sudo tee /etc/systemd/system/pia-respaldo.service.d/docker.conf > /dev/null
sudo systemctl daemon-reload
sudo systemctl enable --now pia-respaldo.timer
sudo systemctl start pia-respaldo && journalctl -u pia-respaldo -n 5 --no-pager
```

**Otros puertos o proxy en otra máquina.** Cree un archivo `.env` junto a `compose.yml` con, por ejemplo,
`PIA_PUBLICO_EN=10.0.0.5:8080` y `PIA_PANEL_EN=10.0.0.5:8081`, y repita `up -d`. Al actualizar, cópielo a la versión
nueva. **Docker abre esos puertos por encima de `ufw`**: use siempre una dirección interna, nunca `0.0.0.0`.

Siga en la [sección 7](#7-proxy-inverso-y-tls).

## 5. Camino B: Linux sin Docker

Con Node.js 22, PostgreSQL 17 y nginx ya instalados (`node --version` debe decir v22).

**5.1 Cuenta del servicio y configuración.**

```bash
sudo useradd --system --home-dir /nonexistent --no-create-home --shell /usr/sbin/nologin pia
sudo install -d -o root -g pia -m 750 /etc/pia
sudo install -o root -g pia -m 640 /opt/pia/actual/instalacion/pia.env.ejemplo /etc/pia/pia.env
sudo install -o root -g root -m 600 /opt/pia/actual/instalacion/pia-migraciones.env.ejemplo /etc/pia/pia-migraciones.env
for c in PUBLICO PANEL DUENO; do
  sudo sed -i "s/CAMBIAR_CLAVE_$c/$(openssl rand -hex 24)/" /etc/pia/pia.env /etc/pia/pia-migraciones.env
done
```

Abra `/etc/pia/pia.env` y ponga en `PIA_ORIGEN_PANEL` la dirección real del panel.

**5.2 Base de datos.** Crea los grupos, las tres cuentas con esas contraseñas y la base `pia`:

```bash
sudo /opt/pia/actual/instalacion/crear-base.sh
```

PostgreSQL debe escuchar solo en este equipo (`listen_addresses = 'localhost'`, que es lo que trae). Si la base
está en otro servidor, corra el script allá con los mismos dos archivos, cambie la máquina en las tres direcciones
y agregue `?sslmode=verify-full&sslrootcert=/etc/pia/ca-base.pem`.

**5.3 Tablas, contenido y flota.**

```bash
cd /opt/pia/actual
sudo node --env-file=/etc/pia/pia-migraciones.env dist-servidor/migrar.mjs
sudo node --env-file=/etc/pia/pia-migraciones.env dist-servidor/cargar-semilla.mjs
sudo install -d -m 750 /var/lib/pia /var/lib/pia/datos
sudo cp datos/vehiculos_publicos.json /var/lib/pia/datos/
```

La semilla trae 30 vehículos **ficticios**. Reemplácelos ahora, con **una** de estas dos órdenes:

```bash
# En pruebas, o en producción si la CNC ya aprobó los datos: la flota real
sudo node --env-file=/etc/pia/pia-migraciones.env dist-servidor/cargar-vehiculos.mjs \
  /var/lib/pia/datos/vehiculos_publicos.json --reemplazar

# En producción, si la CNC todavía no los aprueba: ningún vehículo
sudo node --env-file=/etc/pia/pia-migraciones.env dist-servidor/importar-respaldo.mjs \
  instalacion/flota-vacia.json --reemplazar
```

La primera termina en `Quedan en la base: 4612 (4612 contados…)`; la segunda, en `Respaldo importado.`

**5.4 Servicio.** Si `command -v node` no dice `/usr/bin/node`, corrija antes `ExecStart` en el archivo copiado.

```bash
cd /opt/pia/actual
sudo cp instalacion/systemd/pia.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pia
systemctl status pia --no-pager
sleep 5
curl -s http://127.0.0.1:8080/api/salud; echo; curl -s http://127.0.0.1:8081/api/salud; echo
```

Las dos respuestas deben ser `{"estado":"ok"}`.

**5.5 Primer administrador.** Imprime un enlace que sirve una vez y vence en 72 horas. Ábralo cuando el proxy ya
funcione.

```bash
cd /opt/pia/actual
sudo node --env-file=/etc/pia/pia.env dist-servidor/crear-usuario.mjs --correo admin@ejemplo.gob.gt \
  --nombre "Administración PIA" --rol admin --responsable quien.instala@ejemplo.gob.gt
```

**5.6 Respaldo diario** (02:15, 14 copias diarias y 12 mensuales en `/var/backups/pia`):

```bash
cd /opt/pia/actual
sudo install -d -o postgres -g postgres -m 700 /var/backups/pia
sudo cp instalacion/systemd/pia-respaldo.service instalacion/systemd/pia-respaldo.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pia-respaldo.timer
sudo systemctl start pia-respaldo && journalctl -u pia-respaldo -n 5 --no-pager
```

## 6. Camino C: Windows Server

> **Este camino no lo hemos probado en un Windows Server.** Los archivos y los pasos están escritos a partir de la
> documentación de IIS, PostgreSQL y WinSW. Instálelo primero en pruebas y pase completa la lista de la sección 9.
> Si puede elegir, use Linux: los caminos A y B sí se recorrieron completos.

Todo en una consola de PowerShell **como administrador**.

**6.1 Programas.** Node.js 22 LTS (instalador `.msi` de <https://nodejs.org/>), PostgreSQL 17 (instalador para
Windows de <https://www.postgresql.org/download/windows/>), IIS con «Restricciones de IP y dominio» y «Compresión de
contenido dinámico», los módulos de IIS **URL Rewrite 2.1** y **Application Request Routing 3.0** (de
<https://www.iis.net/downloads>), y **WinSW 2** (<https://github.com/winsw/winsw/releases>), que convierte a Node.js
en un servicio.

**6.2 Carpetas.** Una carpeta nueva en `C:\` la puede leer cualquier cuenta del equipo, y casi siempre también crear
archivos en ella. Aquí habrá programas que corren como servicio y respaldos con datos del personal: por eso los permisos
se cierran **antes** de copiar nada. Quedan administradores y sistema con todo. La cuenta del servicio solo lee los
programas y `pia.env`, escribe en `registros` y no entra a `respaldos`.

```powershell
New-Item -ItemType Directory -Force C:\pia
icacls C:\pia /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' '*S-1-5-19:(OI)(CI)RX'
New-Item -ItemType Directory -Force C:\pia\versiones, C:\pia\config, C:\pia\datos, C:\pia\registros, C:\pia\servicio, C:\pia\respaldos
icacls C:\pia\config /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F'
icacls C:\pia\respaldos /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F'
icacls C:\pia\registros /grant '*S-1-5-19:(OI)(CI)M'

$V = 'PIA-autoalojado-2026-12-23'
Expand-Archive "$V.zip" -DestinationPath C:\pia\versiones
New-Item -ItemType Junction -Path C:\pia\actual -Target "C:\pia\versiones\$V"
Copy-Item C:\pia\actual\instalacion\pia.env.ejemplo C:\pia\config\pia.env
Copy-Item C:\pia\actual\instalacion\pia-migraciones.env.ejemplo C:\pia\config\pia-migraciones.env
Copy-Item C:\pia\actual\datos\vehiculos_publicos.json C:\pia\datos\
icacls C:\pia\config\pia.env /grant '*S-1-5-19:R'
```

Complete los dos archivos de `C:\pia\config`: tres contraseñas distintas, largas y solo con letras y números, y
`PIA_ORIGEN_PANEL`.

Compruebe que ni «Todos», ni «Usuarios autenticados», ni «Usuarios» tienen permiso alguno. No debe salir ninguna ruta:

```powershell
$ajenas = 'S-1-1-0', 'S-1-5-11', 'S-1-5-32-545'
@(Get-Item C:\pia) + @(Get-ChildItem C:\pia -Recurse -Force) | Where-Object {
  $reglas = (Get-Acl -LiteralPath $_.FullName).GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
  $reglas | Where-Object { $ajenas -contains $_.IdentityReference.Value }
} | Select-Object -ExpandProperty FullName
```

**6.3 Base de datos.**

```powershell
$env:PGCLIENTENCODING = 'UTF8'
$psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
& $psql -U postgres -f C:\pia\actual\dist-servidor\roles.sql
& $psql -U postgres
```

Dentro de `psql`, con las mismas contraseñas de los archivos (`\password` las pide sin mostrarlas):

```sql
CREATE ROLE pia_dueno LOGIN;
CREATE ROLE pia_publico LOGIN IN ROLE pia_lectura_publica;
CREATE ROLE pia_admin LOGIN IN ROLE pia_panel;
\password pia_dueno
\password pia_publico
\password pia_admin
CREATE DATABASE pia OWNER pia_dueno ENCODING 'UTF8' TEMPLATE template0;
REVOKE CONNECT, TEMPORARY ON DATABASE pia FROM PUBLIC;
GRANT CONNECT ON DATABASE pia TO pia_lectura_publica, pia_panel;
\q
```

**6.4 Tablas, datos y primer administrador.**

```powershell
cd C:\pia\actual
node --env-file=C:\pia\config\pia-migraciones.env dist-servidor\migrar.mjs
node --env-file=C:\pia\config\pia-migraciones.env dist-servidor\cargar-semilla.mjs

# La semilla trae 30 vehículos ficticios. En pruebas, o en producción si la CNC ya aprobó los datos: la flota real
node --env-file=C:\pia\config\pia-migraciones.env dist-servidor\cargar-vehiculos.mjs C:\pia\datos\vehiculos_publicos.json --reemplazar
# En producción, si la CNC todavía no los aprueba: esta otra, que deja la base sin vehículos
node --env-file=C:\pia\config\pia-migraciones.env dist-servidor\importar-respaldo.mjs instalacion\flota-vacia.json --reemplazar

node --env-file=C:\pia\config\pia.env dist-servidor\crear-usuario.mjs --correo admin@ejemplo.gob.gt --nombre "Administración PIA" --rol admin
```

**6.5 Servicio.** Copie `WinSW-x64.exe` como `C:\pia\servicio\pia-servicio.exe` y a su lado
`instalacion\windows\pia-servicio.xml`. Revise en él las rutas y el nombre del servicio de PostgreSQL.

```powershell
C:\pia\servicio\pia-servicio.exe install
sc.exe config pia obj= "NT AUTHORITY\LocalService" password= ""
Start-Service pia
Invoke-RestMethod http://127.0.0.1:8080/api/salud
Invoke-RestMethod http://127.0.0.1:8081/api/salud
```

**6.6 IIS.**

1. En el nodo del servidor → **Application Request Routing Cache** → *Server Proxy Settings*: marque **Enable proxy**
   y **desmarque «Include TCP port from client IP»**. Con el puerto pegado a la IP, el servidor no reconoce al
   visitante y los límites por IP no funcionan bien.
2. Copie cada `web.config` a una carpeta propia, **fuera** de `C:\pia` (IIS no tiene permiso ahí):

   ```powershell
   New-Item -ItemType Directory -Force C:\inetpub\pia-publico, C:\inetpub\pia-panel
   Copy-Item C:\pia\actual\instalacion\windows\sitio-publico\web.config C:\inetpub\pia-publico\
   Copy-Item C:\pia\actual\instalacion\windows\sitio-panel\web.config C:\inetpub\pia-panel\
   ```

   Cree dos sitios, `pia-publico` y `pia-panel`, con esas carpetas y su grupo de aplicaciones en «Sin código
   administrado».
3. Enlaces, siempre con el nombre de host escrito: el sitio público en 80 y 443; el panel en 443 con su nombre y **en la dirección IP interna**
   del servidor, no en «Todas sin asignar».
4. En el sitio del panel → *Restricciones de direcciones IP y dominios*: denegar por omisión y permitir solo las redes
   del personal. Refuércelo en el cortafuegos de Windows.
5. Deje habilitados solo TLS 1.2 y 1.3 (configuración de Schannel del servidor).
6. Para que las placas consultadas no queden en los registros de IIS junto a la IP de quien consulta:

   ```powershell
   & $env:windir\system32\inetsrv\appcmd.exe set config "pia-publico/api/publico/vehiculos" /section:httpLogging /dontLog:true /commit:apphost
   ```

   (`pia-publico` es el nombre del sitio.)

**6.7 Respaldo diario.** `instalacion\windows\respaldo.ps1`, con una tarea programada:
[`respaldo-y-restauracion.md`](respaldo-y-restauracion.md), «Windows».

## 7. Proxy inverso y TLS

Para los caminos A y B, con nginx en el mismo servidor:

```bash
sudo mkdir -p /etc/ssl/pia        # publico.crt, publico.key, panel.crt y panel.key (los .crt, con su cadena)
sudo sh -c 'chmod 600 /etc/ssl/pia/*.key'
sudo cp /opt/pia/actual/instalacion/nginx/pia.conf /etc/nginx/conf.d/pia.conf
sudo rm -f /etc/nginx/sites-enabled/default       # sitio de ejemplo de Debian y Ubuntu
sudo nano /etc/nginx/conf.d/pia.conf
sudo nginx -t && sudo systemctl reload nginx
```

En `pia.conf` cambie:

1. Los **nombres** (`server_name`), en los tres bloques que los llevan.
2. Las **redes que pueden abrir el panel** (`allow`). Vienen las tres redes privadas completas; deje solo las del
   personal.

Lo que llegue con la IP del servidor o con otro nombre se cierra sin respuesta: las sondas de un balanceador deben usar el
nombre del sitio. `pia.conf` manda HSTS con `includeSubDomains` por un año: si el nombre público es un dominio raíz (como
`pia.gob.gt`), **todos** sus subdominios quedan obligados a usar https. Si alguno no lo tiene, quite `includeSubDomains`
de las dos líneas antes de abrir.

Un aviso `the "listen ... http2" directive is deprecated` es normal en nginx 1.25.1 o posterior y no impide nada.

> **Si delante de nginx hay un balanceador, un WAF o NAT**, nginx ve la dirección de ese equipo, que suele ser
> privada: la lista `allow` dejaría pasar a **todo internet** al panel. Configure `set_real_ip_from` y
> `real_ip_header` en nginx o, mejor, no publique el nombre del panel a través de ese equipo. Además ponga
> `PIA_PROXIES=2`.

**Con otro proxy** (Caddy, F5, HAProxy…), que cumpla esto:

- Reenvía el sitio público a `:8080` y el panel a `:8081`, cada uno con su nombre y su restricción de red.
- **Agrega** la IP del visitante al final de `X-Forwarded-For`, sin puerto, y `PIA_PROXIES` dice cuántos proxies hay.
- No cambia ni duplica los encabezados que manda el servidor (`Content-Security-Policy`, `Cache-Control`, `ETag`…) y
  deja pasar los códigos 4xx con su cuerpo JSON.
- Admite cuerpos de 11 MB en el panel y espera al menos 75 segundos por una respuesta.
- No guarda en sus registros la dirección completa de `/api/publico/vehiculos/…`: lleva la placa consultada.
- No guarda en caché nada bajo `/api/`.

**Cortafuegos:** de internet, solo 443 y 80 (para redirigir). El panel, solo desde la red interna. 8080, 8081 y 5432,
cerrados para todos.

## 8. Antes de abrir el sitio al público

Obligatorio, en este orden:

1. **Entrar al panel** con el enlace del primer administrador y definir la contraseña. Crear una segunda cuenta de
   administración: si solo hay una y se bloquea, hay que volver a la consola.
2. **Confirmar con la CNC si aprobó los datos de la flota**, y dejar la base y la página según la respuesta:

   | Ambiente | Vehículos en la base (paso 4.3, 5.3 o 6.4) | Transparencia Vehicular (panel, **Visibilidad de páginas**) |
   |---|---|---|
   | Producción, datos **aprobados** | Flota real | Visible (así viene) |
   | Producción, datos **sin aprobar** | Ninguno (`flota-vacia.json`) | **Oculta** |
   | Pruebas, sin acceso desde internet | Flota real | Visible |

   **Ocultar la página no protege los datos**: la quita del sitio, pero `/api/publico/vehiculos/<placa>` sigue
   respondiendo a quien conozca la dirección. Lo que no está aprobado no debe estar en la base de producción. Si ya
   cargó la flota real, la orden de `flota-vacia.json` la quita (haga antes un respaldo si en el panel se corrigieron
   vehículos).
3. **Cuando la CNC la apruebe**: cargar la flota real con la primera orden del mismo paso, mostrar la página en el panel
   y repetir los puntos 5 y 6 de la sección 9.
4. **Recompilar para producción** si este es el servidor de producción (sección 10).
5. Pasar **completa** la lista de la sección 9.

## 9. Lista de comprobación

Desde un equipo de la red interna, con los nombres reales:

```bash
P=https://pia.ejemplo.gob.gt; A=https://panel.pia.ejemplo.gob.gt
```

| # | Comando | Respuesta esperada |
|---|---|---|
| 1 | `curl -s $P/api/salud; curl -s $A/api/salud` | `{"estado":"ok"}` dos veces |
| 2 | `curl -sI http://pia.ejemplo.gob.gt/ \| grep -iE 'HTTP\|location'` | `301` y `https://…` |
| 3 | `curl -sI $P/es/ \| grep -iE 'HTTP\|strict-transport\|content-security\|x-frame'` | `200` y los tres encabezados, una vez cada uno |
| 4 | `curl -s -o /dev/null -w '%{http_code}\n' $P/api/admin/sesion` | `404`: el panel no existe en el sitio público |
| 5 | `curl -s $P/api/publico/vehiculos/C-145BJN` | Con la flota real, un vehículo `TOYOTA`, línea `HI ACE`. En producción con datos sin aprobar, **no** debe aparecer: `no-encontrado` |
| 6 | El bucle de abajo | `30 404`, siempre: ninguna placa ficticia responde |
| 7 | `curl -s -o /dev/null -w '%{http_code}\n' $P/api/publico/vehiculos` | `404`: no existe un listado de la flota |
| 8 | `curl -s --tls-max 1.1 $P/ -o /dev/null; echo $?` | Un número distinto de 0: TLS 1.1 rechazado |
| 9 | Abrir el panel desde un teléfono **sin** la red interna | No abre, o `403` |
| 10 | Entrar al panel desde otro equipo de la red interna y correr en el servidor el comando de abajo | La IP de **ese equipo**. Si es `127.0.0.1`, una `172.…` de Docker o la del balanceador, `PIA_PROXIES` está mal (sección 12) |
| 11 | Cambiar un texto en el panel, publicarlo y verlo en el sitio | El cambio aparece al recargar, y queda en la Bitácora |
| 12 | Hacer un respaldo y restaurarlo como simulacro | [`respaldo-y-restauracion.md`](respaldo-y-restauracion.md) |
| 13 | Reiniciar el equipo y repetir el punto 1 | Igual |

Punto 6 (en Transparencia Vehicular del sitio también debe decir que `O-946BBZ` no está registrada):

```bash
for p in O-123ABC O-946BBZ P-123ABC TC-001XYZ A-456DEF M-789GHI C-012JKL O-678PQR TC-901STU A-246VWX \
  O-789XYZ P-456DEF G-789ABC G-123DEF E-456GHI O-234JKL O-567MNO S-890PQR D-123STU O-890VWX \
  G-456YZA E-789BCD O-345CDE S-678EFG P-901HIJ O-234KLM G-567NOP O-890QRS A-123TUV O-456WXY; do
  curl -s -o /dev/null -w '%{http_code}\n' $P/api/publico/vehiculos/$p
done | sort | uniq -c
```

Punto 10 (con Docker, `sudo docker compose exec base psql -U postgres -d pia -c '…'`):

```bash
sudo -u postgres psql -d pia -c 'SELECT ip, creada FROM pia_sesiones ORDER BY creada DESC LIMIT 1'
```

## 10. Recompilar los sitios para producción

Los sitios del zip están compilados para **pruebas**. Tres valores se fijan al compilar y no se pueden cambiar en
`pia.env`:

| Variable | Valor en producción | Si no se recompila |
|---|---|---|
| `PIA_ENTORNO` | `produccion` | El panel muestra la etiqueta «PRUEBAS» |
| `PIA_URL_PUBLICA` | La dirección del sitio público, sin barra final | Las páginas salen sin su dirección oficial (*canonical*) ni la relación entre idiomas, que usan los buscadores y las vistas previas al compartir; el panel no tiene el enlace «Ver en el sitio público» |
| `PIA_GA_ID` | El ID `G-…` de la propiedad de Google Analytics de la CNC, **solo si la CNC lo aprueba** | El sitio no carga Google Analytics |

El portal funciona igual sin recompilar; lo de la tabla es lo que falta. Se hace en cualquier equipo con Node.js 22 y
**salida a internet** (`npm ci` descarga las bibliotecas de desarrollo); no hace falta en el servidor.

```bash
cd PIA-autoalojado-2026-12-23
npm ci
export PIA_ENTORNO=produccion PIA_URL_PUBLICA=https://pia.ejemplo.gob.gt
# export PIA_GA_ID=G-…            # solo si la CNC aprobó Google Analytics
npm run build:publico
npm run build:admin
npm run verificar:compilacion
```

Lleve `dist/publico` y `dist-admin` al servidor, **reemplazando** las carpetas completas de `/opt/pia/actual`, y
reinicie: `sudo systemctl restart pia`, o con Docker `sudo docker compose up -d --build`. No hay que tocar la base.
Google Analytics: [`google-analytics.md`](google-analytics.md).

## 11. Correo (SMTP)

Es opcional. Sin correo, los enlaces de contraseña los muestra el panel a quien administra, que los entrega por un
medio seguro. Con correo, además, funciona «olvidé mi contraseña». En `/etc/pia/pia.env`:

```ini
PIA_SMTP_URL=smtp://USUARIO:CLAVE@correo.ejemplo.gob.gt:587/?requireTLS=true
PIA_CORREO_REMITENTE=Portal PIA <no-responder@ejemplo.gob.gt>
```

- `?requireTLS=true` impide mandar la contraseña y los enlaces sin cifrar. Para TLS desde el inicio:
  `smtps://…:465`.
- Los símbolos del usuario y la clave se escriben codificados: `@` es `%40`, `#` es `%23`, `/` es `%2F`.
- Si el SMTP admite al servidor por su IP y no pide usuario: `smtp://correo.ejemplo.gob.gt:25`.

Reinicie y pida «olvidé mi contraseña» con su propia cuenta. Si no llega, busque `correo` en los registros
(sección 16).

## 12. Límites por IP y eventos

El servidor cuenta las solicitudes **por dirección IP y por minuto**, y responde 429 a las que se pasan:

| Variable | Valor | Qué cuenta |
|---|---|---|
| `PIA_LIMITE_PLACAS` | 120 | Consultas de placa |
| `PIA_LIMITE_GENERAL` | 600 | Contenido de las páginas (cada página pide varios) |
| `PIA_LIMITE_VISITAS` | 240 | Registro de visitas |
| `PIA_LIMITE_INGRESOS` | 10 | Intentos de entrar al panel |

**`PIA_PROXIES` tiene que ser correcto.** Es el número de proxies que hay delante de Node.js; con el nginx o el IIS
de esta guía, `1`. Si queda en `0` detrás de un proxy, el servidor cree que todas las personas son una sola (el
proxy): comparten **un único** límite y el sitio empieza a rechazar visitantes con poco tráfico. Si es mayor que el
real, cualquiera puede inventarse una IP y saltarse los límites. El punto 10 de la sección 9 lo comprueba.

**Eventos.** Todo el público conectado al Wi-Fi de un evento sale a internet con la misma IP y puede alcanzar esos
límites sin que nadie abuse. Ese día, súbalos según las personas esperadas y devuélvalos al terminar:

```bash
sudo cp -p /etc/pia/pia.env /etc/pia/pia.env.antes-del-evento
sudo sed -i -e 's/^PIA_LIMITE_PLACAS=.*/PIA_LIMITE_PLACAS=3000/' -e 's/^PIA_LIMITE_GENERAL=.*/PIA_LIMITE_GENERAL=15000/' \
  -e 's/^PIA_LIMITE_VISITAS=.*/PIA_LIMITE_VISITAS=6000/' /etc/pia/pia.env
sudo systemctl restart pia        # con Docker: sudo docker compose restart servidor

# al terminar
sudo cp -p /etc/pia/pia.env.antes-del-evento /etc/pia/pia.env
sudo systemctl restart pia
```

Los números son un ejemplo (unas 500 personas a la vez, seis consultas por minuto cada una), no una capacidad medida.
No suba `PIA_LIMITE_INGRESOS`. Cuando alguien alcanza un límite queda una línea `"evento":"limite"` en los registros,
con cuál fue y desde qué IP. Haga el cambio y una prueba el día anterior, desde la red del lugar.

## 13. Respaldos

Se respalda la **base de datos** (`pg_dump`) y, aparte, la carpeta `/etc/pia`. El botón «Exportar todo» del panel
**no** sustituye al respaldo: no trae contraseñas, bitácora ni visitas. Programación, copia fuera del servidor,
restauración y simulacro: [`respaldo-y-restauracion.md`](respaldo-y-restauracion.md).

## 14. Actualizar y revertir

Primero en pruebas. Descomprima la versión nueva como en la sección 3 **sin** cambiar todavía el enlace `actual`.

**Linux:**

```bash
V=PIA-autoalojado-AAAA-MM-DD            # la versión nueva
sudo chmod 755 /opt/pia/versiones/$V/instalacion/*.sh
sudo -u postgres /opt/pia/actual/instalacion/respaldo.sh antes-de-$V
sudo systemctl stop pia
sudo ln -sfn /opt/pia/versiones/$V /opt/pia/actual
cd /opt/pia/actual
sudo node --env-file=/etc/pia/pia-migraciones.env dist-servidor/migrar.mjs
sudo systemctl start pia
```

**Docker** (`up` aplica las migraciones antes de arrancar el servidor):

```bash
V=PIA-autoalojado-AAAA-MM-DD
sudo chmod 755 /opt/pia/versiones/$V/instalacion/*.sh
export PIA_COMPOSE=/opt/pia/actual/instalacion/docker/compose.yml
sudo -E /opt/pia/actual/instalacion/respaldo.sh antes-de-$V
sudo ln -sfn /opt/pia/versiones/$V /opt/pia/actual
cd /opt/pia/actual/instalacion/docker && sudo docker compose up -d --build
```

**Windows** (no probado; la versión nueva, ya descomprimida en `C:\pia\versiones`):

```powershell
$V = 'PIA-autoalojado-AAAA-MM-DD'
powershell -NoProfile -ExecutionPolicy Bypass -File C:\pia\actual\instalacion\windows\respaldo.ps1 -Etiqueta "antes-de-$V"
Stop-Service pia
cmd /c rmdir C:\pia\actual                # borra solo el enlace, no la versión anterior
New-Item -ItemType Junction -Path C:\pia\actual -Target "C:\pia\versiones\$V"
cd C:\pia\actual
node --env-file=C:\pia\config\pia-migraciones.env dist-servidor\migrar.mjs
Start-Service pia
```

Revise si `pia.env.ejemplo`, `pia.conf` o `pia.service` cambiaron respecto a los suyos y repita la sección 9.

**Revertir.** Vuelva a apuntar `actual` a la versión anterior y arranque. Si la versión nueva aplicó migraciones,
`migrar` lo dirá (`La base tiene aplicada …, que este programa no trae`): restaure entonces el respaldo que hizo
antes. **Se pierde lo que se haya cambiado en el panel desde ese respaldo.**

```bash
sudo systemctl stop pia
sudo ln -sfn /opt/pia/versiones/PIA-autoalojado-2026-12-23 /opt/pia/actual
sudo -u postgres /opt/pia/actual/instalacion/restaurar.sh /var/backups/pia/con-nombre/pia-…-antes-de-….dump
sudo -u postgres /opt/pia/actual/instalacion/restaurar.sh --activar pia_restaurada_…      # el nombre que imprimió
sudo systemctl start pia
```

Con Docker es igual, con `sudo docker compose stop servidor`, `sudo -E …/restaurar.sh` (y `PIA_COMPOSE` definida) y, al
final, `sudo docker compose up -d --build` desde la carpeta de la versión anterior.

## 15. Traer los datos de la versión Firebase

Si el contenido se editó en la versión alojada en Firebase, se trae con los dos archivos que descarga su panel con una
cuenta de administración: **Exportar todo (.json)** y **Exportar la flota completa (.json)**, en Inicio → Más acciones.

```bash
sudo cp respaldo.json flota.json /var/lib/pia/datos/
cd /opt/pia/actual
sudo node --env-file=/etc/pia/pia-migraciones.env dist-servidor/importar-respaldo.mjs \
  /var/lib/pia/datos/respaldo.json /var/lib/pia/datos/flota.json --reemplazar
```

Con Docker (los archivos deben ser legibles para la cuenta 10001):
`sudo docker compose run --rm herramientas importar-respaldo /datos/respaldo.json /datos/flota.json --reemplazar`.

- Es todo o nada: si algo falla, no cambia nada. `--reemplazar` sustituye el contenido que haya; sin esa opción se
  niega si la base ya tiene contenido.
- **No vienen** las contraseñas, la bitácora ni las visitas. Las cuentas llegan sin contraseña: envíe a cada persona su
  enlace desde el panel, en Usuarios.
- El archivo de la flota trae los vehículos que haya en Firebase. En producción, si la CNC no los ha aprobado, corra
  después la orden de `flota-vacia.json` (sección 8).
- Deje de editar en Firebase antes de exportar: lo que se cambie después no se trae.

## 16. Operación diaria

| Qué | Linux | Docker (en `instalacion/docker`) |
|---|---|---|
| Ver registros | `journalctl -u pia -f` | `sudo docker compose logs -f servidor` |
| Reiniciar | `sudo systemctl restart pia` | `sudo docker compose restart servidor` |
| Estado | `systemctl status pia` | `sudo docker compose ps` |
| Consola de la base | `sudo -u postgres psql pia` | `sudo docker compose exec base psql -U postgres pia` |

Los registros son una línea JSON por evento. No llevan contraseñas, enlaces ni placas consultadas.

- **Vigilar:** `https://…/api/salud` cada minuto (200 con `{"estado":"ok"}`; 503 si no llega a la base), espacio en
  disco, vencimiento de los certificados y que haya un respaldo de hoy.
- **Una persona no puede entrar:** otra cuenta de administración le envía un enlace desde Usuarios. Si no hay ninguna,
  `crear-usuario --correo … --restablecer` (como en 4.4 o 5.5) imprime uno que vence en una hora. Tras cinco intentos
  fallidos la cuenta se bloquea 15 minutos.
- **Cambiar las contraseñas de la base:** edite las tres en los dos archivos de `/etc/pia` y corra de nuevo
  `sudo /opt/pia/actual/instalacion/crear-base.sh`; reinicie el servicio. Con Docker:
  `sudo docker compose restart base`, `sudo docker compose exec base bash /docker-entrypoint-initdb.d/crear-base.sh` y
  `sudo docker compose restart servidor`.
- **Nueva versión de la flota:** el mismo comando `cargar-vehiculos … --reemplazar`. Deja al lado del archivo una copia
  de la flota anterior (`flota-anterior-….json`), que se recupera con `importar-respaldo <esa copia> --reemplazar`.
- **Parches:** actualizaciones de seguridad del sistema automáticas; las versiones menores de Node.js 22 y PostgreSQL 17
  en cuanto salgan. Con Docker: `sudo docker compose build --pull`, `sudo docker compose pull base` y
  `sudo docker compose up -d`. Cambiar de versión **mayor** de PostgreSQL exige migrar los datos: no cambie
  `postgres:17` por otra.
- **Node.js 22 deja de recibir parches el 30 de abril de 2027.** Antes de esa fecha hay que pasar a Node.js 24, que **no**
  está probado con esta versión del portal: pida o prepare esa actualización con tiempo.

## 17. Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| El servicio no arranca: `Configuración incompleta o no válida` | Los registros listan **todas** las variables por corregir en `pia.env`. |
| `/api/salud` responde `sin-base` | PostgreSQL apagado, contraseña distinta o máquina equivocada en las direcciones. Con Docker debe ser `@base:5432`; sin Docker, `@127.0.0.1:5432`. `crear-base.sh` vuelve a igualar las contraseñas. |
| `migrar`: `Falta crear los grupos de permisos` | No se corrió `crear-base.sh` (o `roles.sql` en Windows). |
| Docker: cambié las contraseñas y ya no conecta | La base se creó con las primeras: vea «Cambiar las contraseñas» en la sección 16. |
| `cargar-vehiculos`: `EACCES` o `permission denied` | El comando escribe una copia junto al archivo: la carpeta debe permitirlo (paso 4.2). |
| El panel abre, pero al entrar dice que la solicitud no viene del panel | `PIA_ORIGEN_PANEL` no es exactamente la dirección del navegador (https, nombre, sin barra final). |
| El panel vuelve a pedir la contraseña al entrar | Se abrió por `http://`: la cookie solo viaja por https. |
| Visitantes con «demasiadas solicitudes» (429) | Límites o `PIA_PROXIES`: sección 12. |
| nginx: `a duplicate default server` | Ya hay otro sitio por omisión en ese nginx: quítelo o borre de `pia.conf` el primer bloque `server`. |
| nginx: cierra la conexión sin responder (444) | Se entró con la IP o con un nombre que no está en `server_name`. |
| nginx: `502 Bad Gateway` | El servidor está detenido. En Red Hat y derivados con SELinux: `sudo setsebool -P httpd_can_network_connect 1`. |
| nginx: `403` en el panel desde la oficina | La red del equipo no está en la lista `allow`. |
| El sitio muestra una versión vieja tras recompilar | Recargue; el navegador revisa las páginas en cada visita. Confirme que reemplazó las carpetas en `/opt/pia/actual`. |
| El correo no llega: `unable to verify the first certificate` | El SMTP usa una autoridad interna: `sudo systemctl edit pia` y agregue, bajo `[Service]`, `Environment=NODE_EXTRA_CA_CERTS=/etc/pia/ca-institucional.pem`. |
| IIS: `500.19` | Falta URL Rewrite, o hay una sección bloqueada en la configuración del servidor: el mensaje dice cuál. |
| IIS: `405` al cerrar sesión en el panel | WebDAV intercepta `DELETE`: quite esa característica de IIS. |

## 18. Qué se probó y qué no

El equipo desarrollador recorrió estos caminos el 22 de diciembre de 2026 con la estructura del zip:

| Camino | Estado |
|---|---|
| A. Docker, sobre Linux | **Probado**: instalación desde cero, datos, límites, cambio de contraseñas, respaldo programado, restauración, recuperación tras perder el servidor, actualización con migración y reversión |
| B. Debian 13 con systemd, PostgreSQL 17 y nginx 1.26 | **Probado**: lo mismo, salvo los límites y el cambio de contraseñas; además, arranque tras reiniciar el equipo e importación de un respaldo del panel |
| nginx 1.18 y 1.30 con `pia.conf` | **Probado** que cierra lo que llega por IP o con otro nombre. En 1.30, además: TLS 1.2 y 1.3, HTTP/2, compresión, encabezados, restricción del panel, IP falsificada, registro sin placas |
| Recompilar (sección 10) | **Probado**: `npm ci`, los dos sitios y la verificación, sin instalarlos después en un servidor |
| C. Windows Server | **No probado**. De ese camino solo se ejecutó `respaldo.ps1`, con PowerShell 7 en Linux |
| Correo por un SMTP real | No probado |
| Ubuntu, Red Hat y otros proxies | No probados |
| Carga: cuántas personas a la vez | **Sin medir** |

Imágenes de Docker con las que se probó. `docker compose build --pull` y `pull` traen otras más nuevas, con sus parches:

```
node:22-slim   sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e
postgres:17    sha256:2c8b5bd9fc09bfde001dd6a6f7cd19294a20be098d555b64c945a1de8a233a49
```

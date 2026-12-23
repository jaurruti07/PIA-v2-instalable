# Respaldo y restauración

Todo lo que cambia está en la base PostgreSQL `pia`. Los comandos suponen la instalación de
[`despliegue-autoalojado.md`](despliegue-autoalojado.md) (`/opt/pia/actual`, `/etc/pia`, `/var/backups/pia`).

## Qué se respalda

| Qué | Cómo | Trae |
|---|---|---|
| Base `pia` | `respaldo.sh`, todos los días | Contenido, textos, flota, cuentas del panel (las contraseñas no se pueden leer), bitácora y visitas |
| `/etc/pia` | Copia aparte, cada vez que cambie | Contraseñas de la base y del correo |
| Certificados TLS y configuración del proxy | Copia aparte | |
| El zip de la versión instalada | Guardarlo | El programa |

«Exportar todo» del panel **no** es un respaldo: no trae contraseñas, bitácora ni visitas.

Con una copia diaria se puede perder hasta **un día** de cambios. Antes de una carga masiva o de una actualización,
haga una copia con nombre.

## Respaldo programado

Los pasos 4.6 (Docker) y 5.6 (Linux) de la guía dejan `pia-respaldo.timer` corriendo a las 02:15, hora del servidor.

```bash
systemctl list-timers pia-respaldo.timer        # cuándo corre
sudo systemctl start pia-respaldo               # uno ahora
journalctl -u pia-respaldo -n 5 --no-pager      # «Respaldo listo: …»
sudo ls -lh /var/backups/pia/diarios
```

Una copia con nombre, que no se borra sola:

```bash
sudo -u postgres /opt/pia/actual/instalacion/respaldo.sh antes-de-la-carga
# con Docker
sudo PIA_COMPOSE=/opt/pia/actual/instalacion/docker/compose.yml /opt/pia/actual/instalacion/respaldo.sh antes-de-la-carga
```

| Carpeta en `/var/backups/pia` | Qué guarda | Cuántas |
|---|---|---|
| `diarios/` | Una por corrida | Las 14 más recientes (`PIA_RESPALDO_DIARIOS`) |
| `mensuales/` | La primera de cada mes | 12 (`PIA_RESPALDO_MENSUALES`) |
| `con-nombre/` | Las que llevan etiqueta | Todas: bórrelas a mano |

Se cuentan copias, no días: si el respaldo deja de correr, las viejas no se borran. Cada archivo se comprueba al
crearlo y lleva al lado su suma `.sha256`. Para cambiar las cantidades: `sudo systemctl edit pia-respaldo`.

## Copia fuera del servidor

Un respaldo en el mismo disco no sirve si se pierde el disco. **Falta que TI lo configure**, con su herramienta
institucional:

- Copiar `/var/backups/pia` completa a otro equipo todos los días, de preferencia con ese equipo viniendo a buscarla:
  así, quien entre al servidor del portal no puede borrar las copias.
- **Cifrada**: contiene correos del personal, la bitácora y las visitas.
- `/etc/pia`, cifrada y en un lugar distinto del de los respaldos.
- Una alerta si no llegó la copia de hoy.

## Restaurar

Se restaura en una base **nueva**, sin tocar la que está en uso, y se activa en un segundo paso.

```bash
R=/opt/pia/actual/instalacion/restaurar.sh
sudo -u postgres $R /var/backups/pia/diarios/pia-AAAA-MM-DD_HHMMSS.dump
```

Comprueba la suma, restaura y muestra cuántos registros trae. Si algo falla, borra la base nueva y la que está en uso
no cambia. Si los números son los esperados, actívela con el nombre que imprimió:

```bash
sudo systemctl stop pia
sudo -u postgres $R --activar pia_restaurada_AAAAMMDD_HHMMSS
sudo systemctl start pia; sleep 5
curl -s http://127.0.0.1:8080/api/salud; echo
```

La base anterior queda como `pia_anterior_…`. Cuando esté conforme:
`sudo -u postgres psql -c 'DROP DATABASE pia_anterior_…'`.

**Con Docker**, desde `/opt/pia/actual/instalacion/docker`:

```bash
export PIA_COMPOSE=/opt/pia/actual/instalacion/docker/compose.yml
sudo -E ../restaurar.sh /var/backups/pia/diarios/pia-AAAA-MM-DD_HHMMSS.dump
sudo docker compose stop servidor
sudo -E ../restaurar.sh --activar pia_restaurada_AAAAMMDD_HHMMSS
sudo docker compose start servidor
```

Al restaurar vuelve **todo** al momento de la copia, también las contraseñas del panel y las cuentas: revise en
Usuarios que no haya regresado nadie que ya se había dado de baja.

## Se perdió el servidor

1. Instale la **misma versión** en el servidor nuevo: secciones 2 y 3 de la guía.
2. Devuelva `/etc/pia` desde su copia. Si no la tiene, genere contraseñas nuevas (paso 4.1 o 5.1): no afecta a los
   datos.
3. Linux: `sudo /opt/pia/actual/instalacion/crear-base.sh` (5.2) y el servicio (5.4), sin arrancarlo.
   Docker: `sudo docker compose up -d --build` y luego `sudo docker compose stop servidor`.
   No cargue la semilla ni la flota.
4. Restaure y active como arriba, y arranque.
5. Proxy y certificados (sección 7) y la lista de comprobación (sección 9).

## Simulacro, cada tres meses

Un respaldo que nunca se ha restaurado no es un respaldo. En el servidor de pruebas, o en el de producción sin el paso
`--activar`:

- [ ] Traer la copia de **fuera del servidor**, no la local.
- [ ] Restaurarla y comparar los números con los de la base en uso.
- [ ] En pruebas: activarla, entrar al panel y consultar una placa.
- [ ] Anotar fecha, responsable y cuánto tardó.
- [ ] Borrar la base restaurada.

## Windows

> **No probado en un Windows Server.** `respaldo.ps1` se ejecutó con PowerShell 7 en Linux; el resto está escrito a partir
> de la documentación.

**Respaldo.** Guarde la conexión en `C:\pia\config\pgpass.conf`, una sola línea con la contraseña de `pia_dueno`:

```
127.0.0.1:5432:pia:pia_dueno:CONTRASEÑA
```

Programe `respaldo.ps1` todos los días a las 02:15 con la cuenta del sistema, y haga uno a mano:

```powershell
$accion = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument '-NoProfile -ExecutionPolicy Bypass -File C:\pia\actual\instalacion\windows\respaldo.ps1'
Register-ScheduledTask -TaskName 'PIA respaldo' -Action $accion -User 'SYSTEM' -RunLevel Highest `
  -Trigger (New-ScheduledTaskTrigger -Daily -At '02:15')
Start-ScheduledTask 'PIA respaldo'
Get-ScheduledTaskInfo 'PIA respaldo'        # LastTaskResult debe ser 0
Get-ChildItem C:\pia\respaldos\diarios
```

**Restauración.** Compare antes la suma (`Get-FileHash archivo.dump` con el contenido de `archivo.dump.sha256`).

```powershell
$b = 'C:\Program Files\PostgreSQL\17\bin'
& "$b\psql.exe" -U postgres -c "CREATE DATABASE pia_restaurada OWNER pia_dueno ENCODING 'UTF8' TEMPLATE template0"
& "$b\pg_restore.exe" -U postgres --dbname=pia_restaurada --single-transaction --exit-on-error C:\pia\respaldos\diarios\pia-….dump
& "$b\psql.exe" -U postgres -c "REVOKE CONNECT, TEMPORARY ON DATABASE pia_restaurada FROM PUBLIC"
& "$b\psql.exe" -U postgres -c "GRANT CONNECT ON DATABASE pia_restaurada TO pia_lectura_publica, pia_panel"
& "$b\psql.exe" -U postgres -d pia_restaurada -c "SELECT count(*) FROM pia_vehiculos"
```

Si es lo esperado:

```powershell
Stop-Service pia
& "$b\psql.exe" -U postgres -c "ALTER DATABASE pia RENAME TO pia_anterior"
& "$b\psql.exe" -U postgres -c "ALTER DATABASE pia_restaurada RENAME TO pia"
Start-Service pia
```

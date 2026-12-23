# Configuración segura del servidor

Lo que el programa no puede hacer por sí solo: lo configura y lo comprueba TI. La instalación paso a paso está en
[`../despliegue-autoalojado.md`](../despliegue-autoalojado.md); los hallazgos, en [`owasp-top10.md`](owasp-top10.md).

## Obligatorio antes de abrir al público

| # | Qué | Por qué |
|---|---|---|
| 1 | El panel, solo desde la red interna o por VPN | No tiene segundo factor: la red es la segunda barrera |
| 2 | `PIA_PROXIES` con el número exacto de proxies | De menos, todos comparten un límite; de más, cualquiera falsifica su IP |
| 3 | Las tres cuentas de base que crea `crear-base.sh`, cada una en su variable | Con otra cuenta la bitácora se podría alterar. El servidor no arranca si detecta permisos de más |
| 4 | TLS 1.2 o 1.3 en los dos nombres, con certificados propios | La sesión solo viaja por `https` |
| 5 | De internet, solo los puertos 443 y 80. Cerrados 8080, 8081 y 5432 | Node.js y PostgreSQL no se exponen |
| 6 | `/etc/pia` legible solo por quien corresponde | Tiene las contraseñas de la base y del correo |
| 7 | Dos administradores, cada uno con su cuenta | Si uno se bloquea o se va, el otro puede entrar |
| 8 | Respaldo diario, con copia cifrada en otro equipo | Trae correos del personal y la bitácora |
| 9 | En producción, solo la flota aprobada por la CNC | Ocultar la página no oculta los datos: la consulta por placa sigue respondiendo |

## Valores de `pia.env` que afectan la seguridad

| Variable | Valor |
|---|---|
| `PIA_ORIGEN_PANEL` | La dirección exacta del panel, con `https://` y sin barra final |
| `PIA_PROXIES` | `1` con el nginx o el IIS de la guía; `2` si hay además un balanceador o WAF |
| `PIA_ESCUCHAR` | `127.0.0.1` si el proxy está en el mismo equipo. Con Docker lo fija `compose.yml` |
| `PIA_LIMITE_INGRESOS` | `10`. No lo suba, ni en eventos |
| `PIA_VISITAS_GUARDAR_IP` | `no`, salvo aprobación escrita de la CNC: es un dato personal |
| `PIA_SMTP_URL` | Con `?requireTLS=true` o `smtps://`: por ahí viajan enlaces de contraseña |
| `PIA_COOKIE_INSEGURA` | No ponerla nunca en un servidor |

Si la base está en otro equipo, agregue `?sslmode=verify-full&sslrootcert=…` a las tres direcciones (no probado).

## Comprobación después de instalar

Desde un equipo de la red interna, con los nombres reales. Repítala en cada actualización.

```bash
P=https://pia.ejemplo.gob.gt; A=https://panel.pia.ejemplo.gob.gt
```

| # | Comando | Resultado esperado |
|---|---|---|
| 1 | `curl -s -o /dev/null -w '%{http_code}\n' $P/api/admin/sesion` | `404`: el panel no existe en el sitio público |
| 2 | `curl -s -o /dev/null -w '%{http_code}\n' $P/api/publico/vehiculos` | `404`: no hay listado de la flota |
| 3 | `curl -sI $P/es/ \| grep -iE '^(strict\|content-sec\|x-frame\|x-content)'` | Cuatro encabezados, una vez cada uno |
| 4 | `curl -s --tls-max 1.1 -o /dev/null $P/; echo $?` | Distinto de `0` |
| 5 | Abrir el panel desde un teléfono con datos móviles | No abre, o `403` |
| 6 | Desde otro equipo que no sea el servidor: `nc -vz -w 3 <IP del servidor> 8080` (y `8081`, `5432`) | Falla en los tres |
| 7 | La prueba del límite, abajo | Diez `401` y luego `429` |
| 8 | Los permisos de la base, abajo | `f`, `f`, `f`, `f` |
| 9 | En el servidor, `sudo ls -la /etc/pia` | Docker: carpeta `700` de `root`. Linux: carpeta `750`, `pia.env` `640` de `root:pia`, `pia-migraciones.env` `600` de `root` |

**Prueba 7.** Cada solicitud finge otra IP; si nunca aparece `429`, `PIA_PROXIES` está mal. Durante un minuto nadie podrá
entrar al panel desde ese equipo.

```bash
for i in $(seq 1 13); do
  curl -s -o /dev/null -w '%{http_code} ' -H "X-Forwarded-For: 203.0.113.$i" -H 'X-PIA-Panel: 1' -H "Origin: $A" \
    -H 'Content-Type: application/json' -d '{"correo":"nadie@ejemplo.gob.gt","contrasena":"x"}' $A/api/admin/sesion
done; echo
```

**Prueba 8.** En el servidor. Con Docker, cambie `sudo -u postgres psql` por
`sudo docker compose exec base psql -U postgres`.

```bash
sudo -u postgres psql -d pia -Atc "SELECT has_table_privilege('pia_publico', 'pia_cuentas', 'SELECT'),
  has_table_privilege('pia_publico', 'pia_audit_logs', 'SELECT'),
  has_table_privilege('pia_admin', 'pia_audit_logs', 'UPDATE, DELETE, TRUNCATE'),
  (SELECT bool_or(rolsuper) FROM pg_roles WHERE rolname IN ('pia_publico', 'pia_admin'))"
```

## Vigilancia y alertas

El servidor **no envía alertas**: escribe una línea JSON por evento (`journalctl -u pia`, o
`docker compose logs servidor`). TI decide cómo recogerlas. Conviene avisar por:

| `evento` | Qué significa | Cuándo avisar |
|---|---|---|
| `ingreso-fallido` | Contraseña o correo incorrectos, con la IP | Más de 20 en una hora |
| `limite` | Una IP pasó un límite | Si se repite fuera de un evento |
| `limite-mal-configurado` | `PIA_PROXIES` no coincide con la realidad | Siempre |
| `cuentas-con-permisos-de-mas` | Una cuenta de la base puede más de lo debido | Siempre |
| `error-interno`, `sin-base`, `limpieza-fallida` | Fallo del programa o de la base | Siempre |
| `correo-no-enviado` | No salió un enlace de contraseña | Siempre |

Los umbrales son una propuesta para empezar. Vigile también:

- `https://…/api/salud` cada minuto: 200, o 503 si no llega a la base.
- El disco: cada visita ocupa unos 280 bytes, y alguien puede inventarlas (hallazgo VIS-02).
- El vencimiento de los certificados y que haya llegado la copia de respaldo de hoy.
- En el panel, la **Bitácora**: altas de usuarios, cambios de rol y exportaciones, una vez por semana.

Los registros llevan direcciones IP. Guárdelos según la política de la institución, con copia en otro equipo.

## Mantenimiento

| Cada cuánto | Qué |
|---|---|
| Semana | `npm audit --omit=dev` sobre el código entregado ([`../pipeline.md`](../pipeline.md)) y parches del sistema |
| Al publicarse | Versiones menores de Node.js 22, PostgreSQL 17 y el proxy |
| Trimestre | Revisar en **Usuarios** quién tiene cuenta, rol y módulos, y restaurar un respaldo como simulacro |
| Antes del 30 de abril de 2027 | Pasar a Node.js 24: la 22 deja de recibir parches. **No está probado** con el portal |
| Cuando alguien se va | Desactivar su cuenta el mismo día: sus sesiones se cierran de inmediato |

## Si sospecha de un acceso indebido

1. Desactive la cuenta en **Usuarios**. Si no puede entrar, detenga el servicio.
2. Guarde los registros y haga un respaldo **antes** de cambiar nada más.
3. Revise la Bitácora: qué cambió esa cuenta, con el valor anterior y el nuevo.
4. Cambie las contraseñas de la base y del correo (guía de instalación, sección 16) y pida a cada persona una nueva.
5. Si el contenido fue alterado, corríjalo o restaure:
   [`../respaldo-y-restauracion.md`](../respaldo-y-restauracion.md).

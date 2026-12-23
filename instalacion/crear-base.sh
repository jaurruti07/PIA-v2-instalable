#!/usr/bin/env bash
# Crea en PostgreSQL los dos grupos, las tres cuentas y la base del PIA, con los nombres y las contraseñas que
# estén en pia.env y pia-migraciones.env. Se corre una vez, en el servidor de la base:
#
#   sudo instalacion/crear-base.sh
#
# Se puede repetir sin daño: no toca los datos, y vuelve a poner las contraseñas de los archivos (sirve para
# cambiarlas). Con Docker lo corre solo el contenedor de la base la primera vez.
#
# Variables: PIA_CONFIGURACION (carpeta de los dos archivos; por omisión /etc/pia).
set -euo pipefail

carpeta=${PIA_CONFIGURACION:-/etc/pia}
raiz=${PIA_RAIZ:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}

fallar() { echo "ERROR: $*" >&2; exit 1; }

# Valor de una variable en un archivo de configuración.
leer() {
  local archivo=$carpeta/$1 linea
  [ -r "$archivo" ] || fallar "no se puede leer $archivo."
  linea=$(grep -E "^$2=" "$archivo" | tail -n 1) || fallar "falta $2 en $archivo."
  linea=${linea#*=}
  linea=${linea%$'\r'}
  linea=${linea#\"}; linea=${linea%\"}
  printf '%s' "$linea"
}

# Separa postgres://usuario:clave@maquina/base y deja el resultado en usuario, clave y base.
separar() {
  local variable=$1 url=$2 resto
  resto=${url#*://}
  [ "$resto" != "$url" ] || fallar "$variable debe empezar con postgres://"
  base=${resto##*/}; base=${base%%\?*}
  resto=${resto%@*}
  usuario=${resto%%:*}
  clave=${resto#*:}
  [[ $usuario =~ ^[a-z_][a-z0-9_]*$ && $base =~ ^[a-z_][a-z0-9_]*$ ]] || fallar "$variable: el usuario y la base solo llevan minúsculas, números y guion bajo."
  [[ $clave != CAMBIAR* ]] || fallar "$variable todavía tiene la contraseña de ejemplo."
  [[ $clave =~ ^[A-Za-z0-9]{16,}$ ]] || fallar "$variable: use una contraseña de 16 caracteres o más, solo con letras y números (por ejemplo, openssl rand -hex 24)."
}

# Las asignaciones van aparte de `separar` para que un fallo al leer detenga el script.
url=$(leer pia.env PIA_BD_PUBLICO_URL); separar PIA_BD_PUBLICO_URL "$url"
publico=$usuario clave_publico=$clave base_publico=$base
url=$(leer pia.env PIA_BD_ADMIN_URL); separar PIA_BD_ADMIN_URL "$url"
panel=$usuario clave_panel=$clave base_panel=$base
url=$(leer pia-migraciones.env PIA_BD_MIGRACIONES_URL); separar PIA_BD_MIGRACIONES_URL "$url"
dueno=$usuario clave_dueno=$clave

[ "$base" = "$base_publico" ] && [ "$base" = "$base_panel" ] || fallar "las tres conexiones deben apuntar a la misma base."
[ "$dueno" != "$publico" ] && [ "$dueno" != "$panel" ] && [ "$publico" != "$panel" ] || fallar "las tres conexiones deben usar usuarios distintos."

# Como root se pasa a la cuenta postgres del sistema, que entra sin contraseña; en el contenedor ya se es ella.
psql_admin() {
  if [ "$(id -u)" -eq 0 ]; then runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 "$@"
  else psql -X -q -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-postgres}" "$@"; fi
}

# Todo entra por la entrada estándar: las contraseñas no quedan a la vista en la lista de procesos.
{
  # Las contraseñas tampoco quedan en el registro de PostgreSQL, aunque el servidor anote las órdenes o alguna falle.
  echo "SET log_statement = 'none'; SET log_min_duration_statement = -1; SET log_min_error_statement = 'panic';"
  echo 'SET client_min_messages = warning;'
  cat "$raiz/dist-servidor/roles.sql"
  cat <<SQL
SELECT format('CREATE ROLE %I LOGIN', r) FROM unnest(ARRAY['$dueno', '$publico', '$panel']) r
  WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) \gexec
ALTER ROLE $dueno PASSWORD '$clave_dueno';
ALTER ROLE $publico PASSWORD '$clave_publico';
ALTER ROLE $panel PASSWORD '$clave_panel';
GRANT pia_lectura_publica TO $publico;
GRANT pia_panel TO $panel;
SELECT 'CREATE DATABASE $base OWNER $dueno ENCODING ''UTF8'' TEMPLATE template0'
  WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = '$base') \gexec
REVOKE CONNECT, TEMPORARY ON DATABASE $base FROM PUBLIC;
GRANT CONNECT ON DATABASE $base TO pia_lectura_publica, pia_panel;
SQL
} | psql_admin -d postgres

echo "Base «$base» lista. Cuentas: $dueno (dueño), $publico (sitio público) y $panel (panel)."

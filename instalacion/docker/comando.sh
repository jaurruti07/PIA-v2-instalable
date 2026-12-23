#!/bin/sh
# Corre un comando de instalación o de carga dentro del contenedor `herramientas`:
#   docker compose run --rm herramientas migrar
#   docker compose run --rm herramientas cargar-vehiculos /datos/vehiculos_publicos.json --reemplazar
set -eu
comando=${1:-}
if [ -z "$comando" ] || [ ! -f "dist-servidor/$comando.mjs" ] || [ "$comando" = servidor ]; then
  echo "Uso: herramientas <comando> [opciones]" >&2
  echo "Comandos: migrar, cargar-semilla, cargar-vehiculos, importar-respaldo, crear-usuario, depurar" >&2
  exit 1
fi
shift
exec node --env-file=/etc/pia/pia.env --env-file=/etc/pia/pia-migraciones.env "dist-servidor/$comando.mjs" "$@"

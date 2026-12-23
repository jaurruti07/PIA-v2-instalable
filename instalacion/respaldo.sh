#!/usr/bin/env bash
# Respaldo de la base del PIA: pg_dump en formato personalizado, suma SHA-256 y rotación.
#
#   sudo -u postgres instalacion/respaldo.sh                    # PostgreSQL en este equipo
#   sudo PIA_COMPOSE=…/instalacion/docker/compose.yml instalacion/respaldo.sh      # con Docker
#   … respaldo.sh antes-de-actualizar                           # copia con nombre, que no se borra sola
#
# Variables:
#   PIA_RESPALDO_CARPETA     dónde se guardan                            (/var/backups/pia)
#   PIA_RESPALDO_DIARIOS     cuántas copias diarias se conservan         (14)
#   PIA_RESPALDO_MENSUALES   cuántas mensuales (la primera de cada mes)  (12)
#   PIA_BD_NOMBRE            base                                        (pia)
#   PIA_COMPOSE              ruta de compose.yml si la base está en Docker
#   PGHOST, PGPORT, PGUSER, PGPASSFILE   si la base está en otro equipo (las de libpq)
#
# El respaldo contiene correos de operadores y la bitácora: cópielo cifrado FUERA de este servidor.
set -euo pipefail
umask 077

carpeta=${PIA_RESPALDO_CARPETA:-/var/backups/pia}
diarios=${PIA_RESPALDO_DIARIOS:-14}
mensuales=${PIA_RESPALDO_MENSUALES:-12}
base=${PIA_BD_NOMBRE:-pia}
etiqueta=${1:-}

fallar() { echo "ERROR: $*" >&2; exit 1; }
[ $# -le 1 ] || fallar "uso: respaldo.sh [etiqueta]"
[[ -z $etiqueta || $etiqueta =~ ^[A-Za-z0-9._-]+$ ]] || fallar "la etiqueta solo lleva letras, números, punto y guiones."
[[ $diarios =~ ^[1-9][0-9]*$ && $mensuales =~ ^[0-9]+$ ]] || fallar "PIA_RESPALDO_DIARIOS y PIA_RESPALDO_MENSUALES deben ser números (al menos 1 diaria)."

# Programa de PostgreSQL, en este equipo o dentro del contenedor de la base.
pg() {
  if [ -n "${PIA_COMPOSE:-}" ]; then docker compose -f "$PIA_COMPOSE" exec -T -e PGUSER=postgres base "$@"
  else "$@"; fi
}

# Conserva las $2 copias más recientes de una carpeta (el nombre lleva la fecha) y borra las demás.
rotar() {
  local archivos=("$1"/pia-*.dump) sobran i
  [ -e "${archivos[0]}" ] || return 0
  sobran=$((${#archivos[@]} - $2))
  for ((i = 0; i < sobran; i++)); do rm -f -- "${archivos[i]}" "${archivos[i]}.sha256"; done
}

mkdir -p "$carpeta/diarios" "$carpeta/mensuales" "$carpeta/con-nombre"
fecha=$(date +%Y-%m-%d_%H%M%S)
if [ -n "$etiqueta" ]; then destino=$carpeta/con-nombre/pia-$fecha-$etiqueta.dump
else destino=$carpeta/diarios/pia-$fecha.dump; fi

# Se escribe con otro nombre y se renombra al terminar: un respaldo a medias nunca parece bueno.
parcial=$destino.parcial
trap 'rm -f -- "$parcial"' EXIT
pg pg_dump --format=custom --dbname="$base" > "$parcial" || fallar "pg_dump falló; no se guardó ningún respaldo ni se borró ninguno anterior."
indice=$(pg pg_restore --list < "$parcial") || fallar "el archivo no se puede leer como respaldo."
[[ $indice == *'TABLE DATA public pia_paquetes_publicados'* ]] || fallar "el archivo no trae las tablas del PIA (¿es la base correcta y ya está migrada?)."
mv -- "$parcial" "$destino"
(cd "$(dirname "$destino")" && sha256sum "$(basename "$destino")" > "$(basename "$destino").sha256")

if [ -z "$etiqueta" ]; then
  mes=$carpeta/mensuales/pia-${fecha:0:7}
  if [ "$mensuales" -gt 0 ] && ! compgen -G "$mes-*.dump" > /dev/null; then
    cp -p -- "$destino" "$destino.sha256" "$carpeta/mensuales/"
  fi
  rotar "$carpeta/diarios" "$diarios"
  rotar "$carpeta/mensuales" "$mensuales"
fi

echo "Respaldo listo: $destino ($(wc -c < "$destino" | tr -d ' ') bytes)"

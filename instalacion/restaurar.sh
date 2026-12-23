#!/usr/bin/env bash
# Restaura un respaldo del PIA en una base NUEVA, sin tocar la que está en uso, y luego (en otro paso) la activa.
#
#   restaurar.sh <archivo.dump>        crea pia_restaurada_<fecha>, restaura ahí y muestra cuántos registros trae
#   restaurar.sh --activar <base>      con el servidor detenido: la base en uso pasa a llamarse
#                                      pia_anterior_<fecha> y la restaurada toma su lugar
#
# Se corre como respaldo.sh: `sudo -u postgres …`, o con PIA_COMPOSE si la base está en Docker. Las cuentas de
# la base deben existir (instalacion/crear-base.sh): no vienen dentro del respaldo.
#
# Variables: PIA_BD_NOMBRE (pia), PIA_BD_DUENO (pia_dueno), PIA_COMPOSE y las de libpq, como en respaldo.sh.
set -euo pipefail

base=${PIA_BD_NOMBRE:-pia}
dueno=${PIA_BD_DUENO:-pia_dueno}

fallar() { echo "ERROR: $*" >&2; exit 1; }
nombre_valido() { [[ $1 =~ ^[a-z_][a-z0-9_]{0,62}$ ]] || fallar "nombre no válido: $1"; }

pg() {
  if [ -n "${PIA_COMPOSE:-}" ]; then docker compose -f "$PIA_COMPOSE" exec -T -e PGUSER=postgres base "$@"
  else "$@"; fi
}
# Corre SQL y devuelve solo el valor. La entrada va vacía para que no se trague la del script.
consulta() { pg psql -X -q -A -t -v ON_ERROR_STOP=1 -d "$1" -c "$2" < /dev/null; }
existe() { [ "$(consulta postgres "SELECT count(*) FROM pg_database WHERE datname = '$1'")" = 1 ]; }

resumen() {
  local tabla
  for tabla in pia_vehiculos pia_paquetes_publicados pia_users_roles pia_audit_logs pia_visitas pia_migraciones; do
    printf '  %-26s %s\n' "$tabla" "$(consulta "$1" "SELECT count(*) FROM $tabla")"
  done
}

restaurar() {
  local archivo=$1 nueva cuentas
  [ -r "$archivo" ] || fallar "no se puede leer $archivo."
  if [ -r "$archivo.sha256" ]; then
    (cd "$(dirname "$archivo")" && sha256sum --check --status "$(basename "$archivo").sha256") \
      || fallar "la suma SHA-256 no coincide: el archivo está dañado o fue modificado. No se restauró nada."
    echo "Suma SHA-256 correcta."
  else
    echo "AVISO: no está $archivo.sha256; no se pudo comprobar el archivo." >&2
  fi
  cuentas=$(consulta postgres "SELECT count(*) FROM pg_roles WHERE rolname IN ('$dueno', 'pia_panel', 'pia_lectura_publica')")
  [ "$cuentas" = 3 ] || fallar "faltan las cuentas del PIA en este PostgreSQL: corra antes instalacion/crear-base.sh."

  nueva=${base}_restaurada_$(date +%Y%m%d_%H%M%S)
  consulta postgres "CREATE DATABASE $nueva OWNER $dueno ENCODING 'UTF8' TEMPLATE template0"
  if ! pg pg_restore --dbname="$nueva" --single-transaction --exit-on-error < "$archivo"; then
    consulta postgres "DROP DATABASE $nueva"
    fallar "la restauración falló y se borró la base nueva. La base en uso no cambió."
  fi
  # Estos permisos son de la base, no de su contenido: el respaldo no los trae.
  consulta postgres "REVOKE CONNECT, TEMPORARY ON DATABASE $nueva FROM PUBLIC"
  consulta postgres "GRANT CONNECT ON DATABASE $nueva TO pia_lectura_publica, pia_panel"
  consulta "$nueva" 'ANALYZE'

  echo "Restaurado en la base $nueva. La base en uso ($base) no cambió. Contenido restaurado:"
  resumen "$nueva"
  echo
  echo "Si es lo que espera: detenga el servidor, corra «restaurar.sh --activar $nueva» y arránquelo de nuevo."
  echo "Si era un simulacro, bórrela con: DROP DATABASE $nueva;"
}

activar() {
  local nueva=$1 anterior abiertas propia intento
  nombre_valido "$nueva"
  [ "$nueva" != "$base" ] || fallar "$nueva ya es la base en uso."
  existe "$nueva" || fallar "no existe la base $nueva."
  propia=$(consulta "$nueva" "SELECT to_regclass('public.pia_migraciones') IS NOT NULL")
  [ "$propia" = t ] || fallar "$nueva no es una base del PIA."
  for intento in 1 2 3 4 5; do # la conexión de la consulta anterior puede tardar un momento en cerrarse
    abiertas=$(consulta postgres "SELECT count(*) FROM pg_stat_activity WHERE datname IN ('$base', '$nueva')")
    if [ "$abiertas" = 0 ]; then break; fi
    if [ "$intento" = 5 ]; then fallar "hay $abiertas conexiones abiertas: detenga antes el servidor PIA."; fi
    sleep 1
  done
  if existe "$base"; then
    anterior=${base}_anterior_$(date +%Y%m%d_%H%M%S)
    # Los dos cambios de nombre van en una transacción (así trata psql un -c con varias órdenes): o los dos, o ninguno.
    consulta postgres "ALTER DATABASE $base RENAME TO $anterior; ALTER DATABASE $nueva RENAME TO $base"
    echo "Listo: $base es ahora la base restaurada. La anterior quedó como $anterior."
    echo "Arranque el servidor, compruebe el portal y, cuando esté conforme, bórrela con: DROP DATABASE $anterior;"
  else
    consulta postgres "ALTER DATABASE $nueva RENAME TO $base"
    echo "Listo: $base es ahora la base restaurada. Arranque el servidor."
  fi
}

nombre_valido "$base"; nombre_valido "$dueno"
case "${1:-}" in
  --activar) [ $# -eq 2 ] || fallar "uso: restaurar.sh --activar <base>"; activar "$2" ;;
  '' | -*) fallar "uso: restaurar.sh <archivo.dump>  |  restaurar.sh --activar <base>" ;;
  *) [ $# -eq 1 ] || fallar "uso: restaurar.sh <archivo.dump>"; restaurar "$1" ;;
esac

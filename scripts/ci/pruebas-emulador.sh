#!/usr/bin/env bash
# Pruebas de integración y de extremo a extremo contra emuladores LIMPIOS (los de la CI).
#
# Lo arranca `npm run test:ci:emulador`, que envuelve este script en
#   firebase emulators:exec --only firestore,auth,database --project demo-pia
# (database: la auditoría de visitas en Realtime Database; las pruebas e2e cargan sus reglas)
# (los emuladores nacen vacíos y se apagan al terminar). Pasos:
#   1. Carga inicial (semilla) en el emulador.
#   2. Vehículos: la exportación de prueba versionada (tests/fixtures/), porque la exportación real
#      (../../salida/vehiculos_publicos.json) está fuera del repositorio y no existe en la CI.
#      Con PIA_VEHICULOS_EXPORTACION=<ruta> se carga otra (p. ej. la real, en una máquina local).
#   3. Guardia: el emulador debe coincidir con la semilla antes de empezar.
#   4. Integración de @pia/datos contra las reglas reales (npm run test:emulador).
#   5. Playwright, sitio público y panel (npm run test:e2e: compila ambos con --entorno emulador).
#
# Nunca toca un proyecto real: seed y cargar:vehiculos se niegan a correr sin las variables del
# emulador, que pone emulators:exec.
set -euo pipefail

if [[ -z "${FIRESTORE_EMULATOR_HOST:-}" || -z "${FIREBASE_AUTH_EMULATOR_HOST:-}" ]]; then
  echo "pruebas-emulador.sh: faltan FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST." >&2
  echo "Ejecútelo con: npm run test:ci:emulador" >&2
  exit 2
fi

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$raiz"
exportacion="${PIA_VEHICULOS_EXPORTACION:-tests/fixtures/vehiculos-publicos.fixture.json}"
export PIA_VEHICULOS_EXPORTACION="$exportacion"

paso() { printf '\n::group::%s\n' "$1"; }
fin() { printf '::endgroup::\n'; }

paso "Semilla en el emulador"
npm run seed -- --reset
fin

paso "Vehículos de prueba ($exportacion)"
npm run cargar:vehiculos -- "$exportacion" --reemplazar
fin

paso "Guardia: emulador igual a la semilla"
npm run verificar:semilla
fin

paso "Integración de @pia/datos (npm run test:emulador)"
npm run test:emulador
fin

paso "Playwright: sitio público y panel (npm run test:e2e)"
npm run test:e2e
fin

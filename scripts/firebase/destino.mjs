// scripts/firebase/destino.mjs
// A qué proyecto escribe un script de administración (crear-usuario.mjs, configurar-auth.mjs):
// por defecto SOLO a los emuladores; un proyecto real exige pedirlo a propósito con
// `--project <id> --produccion` y sin variables de emulador (mismo criterio que seed.mjs).

/** Lee `--opcion valor` y banderas `--x` de argv (sin dependencias). */
export function leerArgumentos(argv) {
  const opciones = {};
  const banderas = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`Argumento inesperado: «${a}». Use --ayuda para ver las opciones.`);
    const siguiente = argv[i + 1];
    if (siguiente !== undefined && !siguiente.startsWith('--')) {
      opciones[a.slice(2)] = siguiente;
      i++;
    } else {
      banderas.add(a.slice(2));
    }
  }
  return { opciones, banderas };
}

/**
 * Decide el destino. `necesitaFirestore`: el script también escribe en Firestore (crear-usuario).
 * Devuelve { modo: 'emulador' | 'produccion', projectId } o lanza un Error con el motivo.
 */
export function resolverDestino({ produccion, project }, env, { necesitaFirestore = true } = {}) {
  const fsEmu = env.FIRESTORE_EMULATOR_HOST || '';
  const authEmu = env.FIREBASE_AUTH_EMULATOR_HOST || '';
  if (produccion) {
    if (!project) throw new Error('--produccion exige también --project <id>.');
    if (fsEmu || authEmu) {
      throw new Error('--produccion no se puede combinar con variables de emulador (FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST). Quítelas del entorno.');
    }
    if (!/^[a-z][a-z0-9-]{4,29}$/.test(project)) throw new Error(`Identificador de proyecto inválido: «${project}».`);
    return { modo: 'produccion', projectId: project };
  }
  if (!authEmu) {
    throw new Error('FIREBASE_AUTH_EMULATOR_HOST no está definida: sin ella se tocaría Firebase Authentication REAL. ' +
      'Use el comando de npm (emulador) o pase `--project <id> --produccion` a propósito.');
  }
  if (necesitaFirestore && !fsEmu) {
    throw new Error('FIRESTORE_EMULATOR_HOST no está definida: sin ella se escribiría en Firestore REAL. Use el comando de npm.');
  }
  return { modo: 'emulador', projectId: project || env.GCLOUD_PROJECT || 'demo-pia' };
}

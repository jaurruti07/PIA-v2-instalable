// Opciones de despliegue de `crearUsuario` según el proyecto (región y orígenes del panel). Salen de
// scripts/firebase/entornos/*.config.js (bloque `funciones`), que el compilador incrusta en el paquete
// (scripts/compilar.mjs): la función no lee archivos al arrancar.

export interface EntornoFunciones { region: string; origenesPanel: readonly string[] }

/** Región de los emuladores (la misma que la de desarrollo). */
const REGION_EMULADOR = 'us-east1';
/** Panel servido en la máquina local (emulador de Hosting, servidor de las pruebas e2e). */
const ORIGEN_LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{2,5})?$/;

/**
 * Región y CORS de la función para `proyecto` (GCLOUD_PROJECT, que el CLI define al analizar y al
 * desplegar). Un proyecto `demo-*` es el de los emuladores: solo orígenes locales. Un proyecto sin
 * configuración falla al desplegar, en vez de desplegarse con CORS abierto.
 */
export function opcionesDeProyecto(proyecto: string | undefined, entornos: Readonly<Record<string, EntornoFunciones>>): { region: string; cors: (string | RegExp)[] } {
  if (proyecto?.startsWith('demo-')) return { region: REGION_EMULADOR, cors: [ORIGEN_LOCAL] };
  const e = proyecto ? entornos[proyecto] : undefined;
  if (!e) throw new Error(`crearUsuario: el proyecto «${proyecto ?? '(sin GCLOUD_PROJECT)'}» no tiene bloque \`funciones\` en scripts/firebase/entornos/*.config.js.`);
  if (!e.origenesPanel.length) throw new Error(`crearUsuario: el proyecto «${proyecto ?? ''}» no declara origenesPanel.`);
  return { region: e.region, cors: [...e.origenesPanel] };
}

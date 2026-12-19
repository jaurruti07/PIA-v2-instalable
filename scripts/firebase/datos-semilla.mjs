// scripts/firebase/datos-semilla.mjs
// Lectura de los conjuntos JSON de la carga inicial (scripts/firebase/datos-iniciales/).
// Lo usan seed.mjs (para escribirlos) y verificar-semilla.mjs (para comparar el emulador con ellos),
// así ambos parten exactamente de los mismos datos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATOS_INICIALES = path.join(ROOT, 'scripts', 'firebase', 'datos-iniciales');

function readJson(name, fallback, avisar) {
  const p = path.join(DATOS_INICIALES, name);
  if (!fs.existsSync(p)) {
    avisar(`no existe ${path.relative(ROOT, p)}; se omite.`);
    return fallback;
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

/**
 * Conjuntos JSON de la semilla, con la forma que reciben conjuntosADocs y paquetesDeConjuntos (@pia/datos/admin).
 * @param {(msg: string) => void} [avisar] recibe los avisos de archivos ausentes
 */
export function leerDatosSemilla(avisar = () => {}) {
  const r = (name, fallback) => readJson(name, fallback, avisar);
  const chatbotSettings = r('chatbot_settings.json', {}) || {};
  chatbotSettings.enabled = false; // Lupita (Gemini) no corre en el plan gratuito: siempre apagada.
  return {
    canales: r('canales.json', []),
    directorio: r('directorio.json', []),
    tableros: r('tableros.json', []),
    riesgo: r('riesgo.json', { years: {}, riesgosFrecuentes: [] }),
    vehiculos: r('vehiculos-demo.json', { catalogInstituciones: [], vehicles: [] }),
    portal: r('portal.json', {}),
    pagesVisibility: r('pages_visibility.json', {}),
    canalesSettings: r('canales_settings.json', {}),
    uiConfig: r('modules_ui_config.json', {}),
    texts: {
      portal: r('portal_texts.json', {}),
      directorio: r('module_texts_directorio.json', {}),
      tableros: r('module_texts_tableros.json', {}),
      canales: r('module_texts_canales.json', {}),
      riesgo: r('module_texts_riesgo.json', {})
    },
    multilingual: r('multilingual_guide.json', {}),
    chatbotKnowledge: r('chatbot_knowledge.json', []),
    chatbotSettings
  };
}

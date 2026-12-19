// Guía auditiva de la portada (módulo "Inclusión universal y guiado auditivo").
//
// El panel la edita en `multilingual.portal` (admin/js/multilingual-guide-manager.js):
//   portal.<idioma heredado>.{ langName, ttsLang, modules.<módulo>.{ title, text } }
// Los textos por defecto viven en el sitio; lo que llega del paquete los reemplaza campo por campo,
// solo para idiomas y módulos conocidos (misma regla que applyPortalMultilingualData de la portada
// heredada, con dos diferencias deliberadas: se ignoran textos vacíos y `ttsLang` debe ser una
// etiqueta de idioma válida).

import { isPlainObject } from './validacion';

/** Idiomas de la guía, con la clave heredada (la misma de js/pia-i18n.js). */
export const IDIOMAS_GUIA = ['es', 'en', 'kiche', 'qeqchi', 'kaqchikel', 'mam'] as const;
export type IdiomaGuia = (typeof IDIOMAS_GUIA)[number];

/** Módulos de la guía, en el orden de las píldoras de la portada. */
export const MODULOS_GUIA = [
  'full', 'directorio', 'vehiculos', 'gobierno_numeros', 'transparencia_codede', 'canales_denuncias',
  'canales_integridad', 'riesgo_mira', 'radiografia_corrupcion', 'acadeti'
] as const;
export type ModuloGuia = (typeof MODULOS_GUIA)[number];

export interface TemaGuia { title: string; text: string }

export interface IdiomaGuiaContenido {
  /** Nombre del idioma para la insignia y el botón ("K'iche' (Idioma Maya)"). */
  langName: string;
  /** Etiqueta BCP 47 de la voz (los idiomas mayas usan es-GT: no hay voces sintéticas mayas). */
  ttsLang: string;
  modules: Record<ModuloGuia, TemaGuia>;
}

export type GuiaPortal = Record<IdiomaGuia, IdiomaGuiaContenido>;

export function esIdiomaGuia(v: unknown): v is IdiomaGuia {
  return typeof v === 'string' && (IDIOMAS_GUIA as readonly string[]).includes(v);
}

const ETIQUETA_IDIOMA = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

function texto(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  const t = v.trim();
  return t ? t.slice(0, max) : '';
}

/**
 * Aplica `multilingual.portal` sobre la guía por defecto. No modifica `base`: devuelve una copia.
 * Ignora idiomas y módulos desconocidos, valores que no son cadenas, textos vacíos y claves
 * peligrosas (__proto__ etc. no son idiomas ni módulos conocidos, así que nunca se copian).
 */
export function mezclarGuiaPortal(base: GuiaPortal, portal: unknown): GuiaPortal {
  const out = {} as GuiaPortal;
  for (const idioma of IDIOMAS_GUIA) {
    const b = base[idioma];
    out[idioma] = { langName: b.langName, ttsLang: b.ttsLang, modules: { ...b.modules } };
    for (const m of MODULOS_GUIA) out[idioma].modules[m] = { ...b.modules[m] };
  }
  if (!isPlainObject(portal)) return out;
  for (const idioma of IDIOMAS_GUIA) {
    const p = portal[idioma];
    if (!Object.prototype.hasOwnProperty.call(portal, idioma) || !isPlainObject(p)) continue;
    const destino = out[idioma];
    const nombre = texto(p.langName, 80);
    if (nombre) destino.langName = nombre;
    const voz = texto(p.ttsLang, 35);
    if (voz && ETIQUETA_IDIOMA.test(voz)) destino.ttsLang = voz;
    if (!isPlainObject(p.modules)) continue;
    for (const m of MODULOS_GUIA) {
      if (!Object.prototype.hasOwnProperty.call(p.modules, m)) continue;
      const tema = p.modules[m];
      if (!isPlainObject(tema)) continue;
      const titulo = texto(tema.title, 300);
      const cuerpo = texto(tema.text, 6000);
      if (titulo) destino.modules[m].title = titulo;
      if (cuerpo) destino.modules[m].text = cuerpo;
    }
  }
  return out;
}

// PUENTE TRANSITORIO hacia js/firebase/model.js para los módulos que el panel nuevo todavía no
// migra (canales, directorio, tableros, riesgo, portal, KPIs/fondos, textos, guía multilingüe).
//
// Lo usan solo «Republicar datos públicos» (regenerar los 15 paquetes) y «Exportar todo (.json)»,
// que necesitan convertir TODAS las colecciones. Cuando se migre un módulo, su conversión pasa a
// ./modelo.ts (con prueba de paridad) y su clave sale de CLAVES_HEREDADAS. Al migrar el último,
// este archivo se borra. Las páginas y pantallas NUNCA importan este archivo.

import * as modelo from '../../../../js/firebase/model.js';
import type { BundleKey } from '../tipos';
import { COLECCIONES, type ClaveModulo } from './constantes';
import { docsACanales, docsAConfigCanales } from './canales';
import { docsADirectorio } from './directorio';
import { docsATableros } from './tableros';
import { docsARiesgo } from './riesgo';
import { docsAPortal } from './metricas';
import { docsATextos } from './textos';
import { docsAUiConfig } from './ui-config';
import { docsAMultilingue } from './multilingue';

type PorColeccion = Record<string, Record<string, unknown>[]>;

/** Paquetes cuya regeneración todavía usa model.js (los demás tienen port en ./modelo.ts). */
export const CLAVES_HEREDADAS: readonly BundleKey[] = [];

/** Colecciones relacionales de las que se arma cada paquete (BUNDLE_COLLECTIONS del panel heredado). */
export function coleccionesDePaquete(clave: BundleKey): string[] {
  if (clave.startsWith('texts_')) return [COLECCIONES.siteTexts];
  const C = COLECCIONES;
  const mapa: Partial<Record<BundleKey, string[]>> = {
    canales: [C.canales],
    directorio: [C.directorio, C.directorioEnlaces],
    tableros: [C.tableros],
    riesgo: [C.riesgoCiclos, C.riesgoInstituciones, C.riesgoFrecuentes],
    portal: [C.portalMetricas],
    ui_config: [C.uiKpis, C.uiBackgrounds, C.uiSectionImages],
    canales_settings: [C.canalesConfig],
    multilingual: [C.multilingualGuide]
  };
  return mapa[clave] ?? [];
}

/** Payload de un paquete heredado a partir de las colecciones leídas (buildBundlePayload de model.js). */
export function payloadHeredado(clave: BundleKey, porColeccion: PorColeccion): unknown {
  if (!CLAVES_HEREDADAS.includes(clave)) throw new Error(`El paquete ${clave} no es heredado.`);
  const ds = modelo.docsToDatasets(porColeccion);
  return modelo.buildBundlePayload(clave, ds);
}

/** Conjuntos de «Exportar todo»: nombre -> [colecciones, módulos que pueden leerlo (null = cualquiera)]. */
export const CONJUNTOS_EXPORTACION: Readonly<Record<string, readonly [readonly string[], readonly ClaveModulo[] | null]>> = {
  canales: [[COLECCIONES.canales], ['canales']],
  directorio: [[COLECCIONES.directorio, COLECCIONES.directorioEnlaces], ['directorio']],
  tableros: [[COLECCIONES.tableros], ['tableros']],
  riesgo: [[COLECCIONES.riesgoCiclos, COLECCIONES.riesgoInstituciones, COLECCIONES.riesgoFrecuentes], ['riesgo']],
  vehiculos: [[COLECCIONES.vehiculosInstituciones, COLECCIONES.vehiculosCriterios, COLECCIONES.vehiculosDocumentos, COLECCIONES.vehiculos], ['vehiculos']],
  portal: [[COLECCIONES.portalMetricas], ['portal']],
  pagesVisibility: [[COLECCIONES.pagesVisibility], ['portal', 'page-visibility']],
  canalesSettings: [[COLECCIONES.canalesConfig], ['canales']],
  uiConfig: [[COLECCIONES.uiKpis, COLECCIONES.uiBackgrounds, COLECCIONES.uiSectionImages], null],
  texts: [[COLECCIONES.siteTexts], null],
  multilingual: [[COLECCIONES.multilingualGuide], ['guide', 'multilingual-guide', 'portal', 'canales']]
};

/** Conjuntos JSON de la exportación (docsToDatasets de model.js), solo los nombres pedidos. */
export function conjuntosExportacion(porColeccion: PorColeccion, nombres: readonly string[]): Record<string, unknown> {
  const ds = modelo.docsToDatasets(porColeccion) as Record<string, unknown>;
  Object.assign(ds, conjuntosDirectorioCanales(porColeccion));
  Object.assign(ds, conjuntosTablerosRiesgoPortal(porColeccion));
  Object.assign(ds, conjuntosTextosUiMultilingue(porColeccion));
  return Object.fromEntries(nombres.map((n) => [n, ds[n]]));
}

/** Conjuntos de Directorio y Canales con el port en TypeScript (./directorio.ts, ./canales.ts). */
function conjuntosDirectorioCanales(porColeccion: PorColeccion): Record<string, unknown> {
  const c = (nombre: string) => porColeccion[nombre] ?? [];
  return {
    canales: docsACanales(c(COLECCIONES.canales)),
    directorio: docsADirectorio(c(COLECCIONES.directorio), c(COLECCIONES.directorioEnlaces)),
    canalesSettings: docsAConfigCanales(c(COLECCIONES.canalesConfig))
  };
}

/** Conjuntos de Tableros, Riesgo y Métricas del portal con el port en TypeScript (./tableros.ts, ./riesgo.ts, ./metricas.ts). */
function conjuntosTablerosRiesgoPortal(porColeccion: PorColeccion): Record<string, unknown> {
  const c = (nombre: string) => porColeccion[nombre] ?? [];
  return {
    tableros: docsATableros(c(COLECCIONES.tableros)),
    riesgo: docsARiesgo(c(COLECCIONES.riesgoCiclos), c(COLECCIONES.riesgoInstituciones), c(COLECCIONES.riesgoFrecuentes)),
    portal: docsAPortal(c(COLECCIONES.portalMetricas))
  };
}

/** Textos, KPIs/fondos y guía multilingüe con el port en TypeScript (./textos.ts, ./ui-config.ts, ./multilingue.ts). */
function conjuntosTextosUiMultilingue(porColeccion: PorColeccion): Record<string, unknown> {
  const c = (nombre: string) => porColeccion[nombre] ?? [];
  return {
    uiConfig: docsAUiConfig(c(COLECCIONES.uiKpis), c(COLECCIONES.uiBackgrounds), c(COLECCIONES.uiSectionImages)),
    texts: docsATextos(c(COLECCIONES.siteTexts)),
    multilingual: docsAMultilingue(c(COLECCIONES.multilingualGuide))
  };
}

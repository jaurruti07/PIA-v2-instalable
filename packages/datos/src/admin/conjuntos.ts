// Conjuntos JSON completos <-> documentos de Firestore: lo que necesitan la carga inicial
// (scripts/firebase/seed.mjs), la guardia del emulador (verificar-semilla.mjs), el cargador de la flota
// (cargar-vehiculos.mjs) y «Exportar todo» del panel.
//
// Reemplaza a datasetsToDocs, buildBundlePayload/buildBundles, docsToDatasets, dedupeVehiclesByPlate y
// countVehiclesByInstitution del modelo heredado (js/firebase/model.js, ya borrado), armados con los
// ports por módulo de esta carpeta. test/admin/conjuntos.test.ts fija la equivalencia sobre la semilla
// contra los resultados congelados del modelo heredado.

import { normalizePlate } from '../placa';
import { toSafeDocId, vehicleDocToJson, vehiculoInstitucionDocId } from '../firebase/modelo';
import { BUNDLE_KEYS, type BundleKey } from '../tipos';
import { canalesADocs, configCanalesADocs, docsACanales, docsAConfigCanales } from './canales';
import { COLECCIONES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_SELLOS_BITACORA, type ClaveModulo } from './constantes';
import { esAdmin, puedeGestionar, type PerfilOperador } from './permisos';
import { esObjeto, int, num, str, type Obj } from './conversion';
import { directorioADocs, docsADirectorio } from './directorio';
import { docsAPortal, portalADocs } from './metricas';
import {
  docAPerfil, docsACatalogo, docsAVisibilidad, institucionADocs, paqueteADoc, vehiculoADoc, visibilidadADocs,
  type DocPaquete, type DocPia, type VehiculoJson
} from './modelo';
import { docsAMultilingue, multilingueADocs, type MultilingueJson } from './multilingue';
import { docsARiesgo, riesgoADocs } from './riesgo';
import { docsATableros, tablerosADocs } from './tableros';
import { MODULOS_TEXTOS, docsATextos, esModuloTextos, textosADocs, type TextosJson } from './textos';
import { COLECCION_TEXTOS_I18N, docASobrescritura } from './traducciones';
import { docsAUiConfig, uiConfigADocs, type UiConfigJson } from './ui-config';

/** Conjuntos JSON de la carga inicial (scripts/firebase/datos-iniciales/, leídos por datos-semilla.mjs). */
export interface ConjuntosJson {
  canales?: unknown;
  directorio?: unknown;
  tableros?: unknown;
  riesgo?: unknown;
  vehiculos?: { catalogInstituciones?: unknown; vehicles?: unknown };
  portal?: unknown;
  pagesVisibility?: { pages?: unknown; updatedAt?: unknown; updatedBy?: unknown };
  canalesSettings?: unknown;
  uiConfig?: Partial<UiConfigJson>;
  texts?: Partial<Record<string, TextosJson>>;
  multilingual?: MultilingueJson;
  chatbotKnowledge?: unknown;
  chatbotSettings?: unknown;
  /** Totales por docId de institución para `vehiculos_instituciones` (si no, se cuentan de `vehiculos`). */
  vehicleCounts?: Readonly<Record<string, number>>;
}

/** Colecciones hijas: sus reglas verifican con exists() que el padre exista, así que van en un lote posterior. */
export const COLECCIONES_HIJAS: readonly string[] = Object.freeze([
  COLECCIONES.directorioEnlaces,
  COLECCIONES.riesgoInstituciones,
  COLECCIONES.vehiculosCriterios,
  COLECCIONES.vehiculosDocumentos,
  COLECCIONES.vehiculos
]);

// ============================================================================
// Vehículos
// ============================================================================

function marcaDeTiempo(v: unknown): number {
  const r = esObjeto(v) ? v : {};
  const t = Date.parse(str(r.lastUpdate ?? r.last_update ?? ''));
  return Number.isFinite(t) ? t : -Infinity;
}

/**
 * Deja un solo registro por placa canónica: el de `lastUpdate` más reciente (en empate gana el que
 * aparece después). Los registros sin placa válida se devuelven aparte.
 */
export function deduplicarVehiculos<T>(vehiculos: unknown): { vehiculos: T[]; omitidos: unknown[] } {
  const mejor = new Map<string, T>();
  const omitidos: unknown[] = [];
  for (const v of Array.isArray(vehiculos) ? (vehiculos as T[]) : []) {
    const placa = normalizePlate(esObjeto(v) ? v.plate : undefined);
    if (!placa) { omitidos.push(v); continue; }
    const previo = mejor.get(placa);
    if (previo === undefined || marcaDeTiempo(v) >= marcaDeTiempo(previo)) mejor.set(placa, v);
  }
  return { vehiculos: [...mejor.values()], omitidos };
}

/** Cuenta vehículos por llave foránea de institución (las vacías no cuentan). */
export function contarVehiculosPorInstitucion(vehiculos: readonly Obj[] = []): Record<string, number> {
  const totales: Record<string, number> = {};
  for (const v of vehiculos) {
    const fk = v.fk_institucion_doc_id;
    if (fk) totales[str(fk)] = (totales[str(fk)] ?? 0) + 1;
  }
  return totales;
}

/** vehiculos.json { catalogInstituciones, vehicles } -> documentos (vehículos deduplicados por placa). */
export function vehiculosADocs(obj: ConjuntosJson['vehiculos']): DocPia[] {
  const datos = esObjeto(obj) ? obj : {};
  const arbol = (Array.isArray(datos.catalogInstituciones) ? (datos.catalogInstituciones as unknown[]) : [])
    .flatMap((inst, i) => institucionADocs(esObjeto(inst) ? inst : null, i));
  const instituciones = arbol
    .filter((d) => d.collection === COLECCIONES.vehiculosInstituciones)
    .map((d) => d.data as { docId: string; id?: unknown; nombre?: unknown });
  const vehiculos = deduplicarVehiculos<VehiculoJson>(datos.vehicles).vehiculos
    .map((v) => vehiculoADoc(v, instituciones))
    .filter((d): d is NonNullable<typeof d> => d !== null) as unknown as DocPia[];
  return [...arbol, ...vehiculos];
}

// ============================================================================
// Asistente Lupita (pia_chatbot_knowledge, pia_chatbot_settings): apagado, solo se conservan los datos
// ============================================================================

export function conocimientoAsistenteADocs(lista: unknown): DocPia[] {
  return (Array.isArray(lista) ? (lista as unknown[]) : []).map((crudo, i) => {
    const k = esObjeto(crudo) ? crudo : {};
    const id = str(k.id, 100) || `kb_${i + 1}`;
    const data = {
      docId: toSafeDocId('kb', id, i),
      id,
      title: str(k.title, 250) || `Artículo ${i + 1}`,
      category: str(k.category, 100) || 'General',
      content: str(k.content, 4000) || 'Sin contenido',
      keywords: (Array.isArray(k.keywords) ? (k.keywords as unknown[]) : []).slice(0, 50).map((x) => str(x, 60)),
      link: str(k.link, 400) || '/'
    };
    return { collection: COLECCIONES.chatbotKnowledge, id: data.docId, data };
  });
}

export function configAsistenteADocs(obj: unknown): DocPia[] {
  const r = esObjeto(obj) ? obj : {};
  const features: Record<string, boolean> = {};
  for (const [fk, fv] of Object.entries(esObjeto(r.features) ? r.features : {}).slice(0, 20)) {
    features[fk.slice(0, 60)] = Boolean(fv);
  }
  const data = {
    docId: 'settings_1',
    id: 1,
    model: str(r.model, 100) || 'sin-modelo',
    temperature: num(r.temperature, 0, 2, 0.2),
    max_tokens: int(r.maxTokens, 64, 32768, 1024),
    system_prompt: str(r.systemPrompt, 5000),
    enabled: r.enabled !== false,
    features,
    updated_at_iso: str(r.updatedAt, 50)
  };
  return [{ collection: COLECCIONES.chatbotSettings, id: data.docId, data }];
}

// ============================================================================
// Conjuntos completos
// ============================================================================

/** Todos los conjuntos JSON -> documentos relacionales (las claves ausentes se omiten). */
export function conjuntosADocs(ds: ConjuntosJson): DocPia[] {
  const out: DocPia[] = [];
  const agregar = (docs: readonly DocPia<object>[]) => out.push(...(docs as DocPia[]));
  if (ds.canales) agregar(canalesADocs(ds.canales));
  if (ds.directorio) agregar(directorioADocs(ds.directorio));
  if (ds.tableros) agregar(tablerosADocs(ds.tableros));
  if (ds.riesgo) agregar(riesgoADocs(ds.riesgo));
  if (ds.vehiculos) agregar(vehiculosADocs(ds.vehiculos));
  if (ds.portal) agregar(portalADocs(ds.portal));
  if (ds.pagesVisibility) agregar(visibilidadADocs(ds.pagesVisibility));
  if (ds.canalesSettings) agregar(configCanalesADocs(ds.canalesSettings));
  if (ds.uiConfig) agregar(uiConfigADocs(ds.uiConfig));
  for (const m of MODULOS_TEXTOS) {
    const t = ds.texts?.[m];
    if (t) agregar(textosADocs(m, t));
  }
  if (ds.multilingual) agregar(multilingueADocs(ds.multilingual));
  if (ds.chatbotKnowledge) agregar(conocimientoAsistenteADocs(ds.chatbotKnowledge));
  if (ds.chatbotSettings) agregar(configAsistenteADocs(ds.chatbotSettings));
  return out;
}

function datosDe(docs: readonly DocPia<object>[], coleccion: string): Obj[] {
  return docs.filter((d) => d.collection === coleccion).map((d) => d.data as Obj);
}

/**
 * Payload de un paquete público a partir de los conjuntos JSON. Los datos pasan por la ida y vuelta
 * documentos <-> JSON, así el paquete es idéntico al que regenera el panel desde Firestore.
 */
export function payloadDeConjuntos(clave: BundleKey, ds: ConjuntosJson): unknown {
  const C = COLECCIONES;
  switch (clave) {
    case 'canales':
      return docsACanales(datosDe(canalesADocs(ds.canales), C.canales));
    case 'directorio': {
      const docs = directorioADocs(ds.directorio);
      return docsADirectorio(datosDe(docs, C.directorio), datosDe(docs, C.directorioEnlaces));
    }
    case 'tableros':
      return docsATableros(datosDe(tablerosADocs(ds.tableros), C.tableros));
    case 'riesgo': {
      const docs = riesgoADocs(ds.riesgo);
      return docsARiesgo(datosDe(docs, C.riesgoCiclos), datosDe(docs, C.riesgoInstituciones), datosDe(docs, C.riesgoFrecuentes));
    }
    case 'portal':
      return docsAPortal(datosDe(portalADocs(ds.portal), C.portalMetricas));
    case 'vehiculos_instituciones': {
      const docs = vehiculosADocs(ds.vehiculos);
      const totales = ds.vehicleCounts ?? contarVehiculosPorInstitucion(datosDe(docs, C.vehiculos));
      return {
        catalogInstituciones: docsACatalogo(
          datosDe(docs, C.vehiculosInstituciones), datosDe(docs, C.vehiculosCriterios), datosDe(docs, C.vehiculosDocumentos), totales)
      };
    }
    case 'ui_config': {
      const docs = uiConfigADocs(ds.uiConfig);
      return docsAUiConfig(datosDe(docs, C.uiKpis), datosDe(docs, C.uiBackgrounds), datosDe(docs, C.uiSectionImages));
    }
    case 'canales_settings':
      return docsAConfigCanales(datosDe(configCanalesADocs(ds.canalesSettings), C.canalesConfig));
    case 'pages_visibility':
      return docsAVisibilidad(datosDe(visibilidadADocs(ds.pagesVisibility), C.pagesVisibility));
    case 'multilingual':
      return docsAMultilingue(datosDe(multilingueADocs(ds.multilingual), C.multilingualGuide));
    case 'texts_portal':
    case 'texts_directorio':
    case 'texts_tableros':
    case 'texts_canales':
    case 'texts_riesgo': {
      const m = clave.slice('texts_'.length);
      if (!esModuloTextos(m)) break;
      return docsATextos(datosDe(textosADocs(m, ds.texts?.[m]), C.siteTexts))[m].overrides;
    }
  }
  throw new Error(`Clave de paquete público desconocida: ${String(clave)}`);
}

/** Documento `published_data/{clave}` a partir de los conjuntos JSON. */
export function paqueteDeConjuntos(clave: BundleKey, ds: ConjuntosJson): DocPia<DocPaquete> {
  return paqueteADoc(clave, payloadDeConjuntos(clave, ds));
}

/** Todos los paquetes públicos (BUNDLE_KEYS). */
export function paquetesDeConjuntos(ds: ConjuntosJson): DocPia<DocPaquete>[] {
  return BUNDLE_KEYS.map((k) => paqueteDeConjuntos(k, ds));
}

// ============================================================================
// «Exportar todo» (panel)
// ============================================================================

/** Quién puede llevarse un conjunto en «Exportar todo»: módulos que lo gestionan, cualquiera, o solo administradores. */
export type AccesoExportacion = readonly ClaveModulo[] | null | 'admin';

/**
 * Conjuntos de «Exportar todo»: nombre -> [colecciones, acceso (null = cualquier operador)]. El
 * respaldo debe llevar TODO lo que el panel edita: test/admin/respaldo-completo.test.ts falla si una
 * colección con escritura permitida en firestore.rules no está aquí ni en COLECCIONES_FUERA_DEL_RESPALDO.
 *
 * `texts` (pia_site_texts) se conserva aunque ninguna pantalla lo edite ya: en el proyecto del CNC
 * guarda las ediciones en español hechas con el panel heredado, que son la entrada de
 * scripts/firebase/migrar-textos-i18n.mjs (ese script no las borra); el respaldo las preserva.
 */
export const CONJUNTOS_EXPORTACION: Readonly<Record<string, readonly [readonly string[], AccesoExportacion]>> = {
  canales: [[COLECCIONES.canales], ['canales']],
  directorio: [[COLECCIONES.directorio, COLECCIONES.directorioEnlaces], ['directorio']],
  tableros: [[COLECCIONES.tableros], ['tableros']],
  riesgo: [[COLECCIONES.riesgoCiclos, COLECCIONES.riesgoInstituciones, COLECCIONES.riesgoFrecuentes], ['riesgo']],
  // Sin la flota: `vehicles` sale vacío en «Exportar todo». La flota va aparte (CONJUNTO_FLOTA).
  vehiculos: [[COLECCIONES.vehiculosInstituciones, COLECCIONES.vehiculosCriterios, COLECCIONES.vehiculosDocumentos], ['vehiculos']],
  // La flota completa (~4 700 lecturas): solo administradores, con aviso de costo (exportarFlota).
  flota: [[COLECCIONES.vehiculos, COLECCIONES.vehiculosInstituciones], 'admin'],
  portal: [[COLECCIONES.portalMetricas], ['portal']],
  pagesVisibility: [[COLECCIONES.pagesVisibility], ['portal', 'page-visibility']],
  canalesSettings: [[COLECCIONES.canalesConfig], ['canales']],
  uiConfig: [[COLECCIONES.uiKpis, COLECCIONES.uiBackgrounds, COLECCIONES.uiSectionImages], null],
  texts: [[COLECCIONES.siteTexts], null],
  multilingual: [[COLECCIONES.multilingualGuide], ['guide', 'multilingual-guide', 'portal', 'canales']],
  // Textos e idiomas: todas las sobrescrituras (español y traducciones). Las lee cualquier operador.
  textosI18n: [[COLECCION_TEXTOS_I18N], null],
  // Cuentas del panel (correo, rol, módulos, estado): solo administradores.
  usuarios: [[COLECCIONES.usersRoles], 'admin']
};

/** Nombre de cada conjunto del respaldo, para decir qué lleva el archivo antes de descargarlo. */
export const NOMBRES_CONJUNTO: Readonly<Record<string, string>> = Object.freeze({
  canales: 'Canales por la Integridad',
  directorio: 'Directorio (con sus enlaces)',
  tableros: 'Tu Gobierno en Números',
  riesgo: 'Riesgo en la Mira (ciclos e instituciones)',
  vehiculos: 'Instituciones vehiculares (con criterios y documentos; sin la flota)',
  flota: 'Flota completa de vehículos (solo administradores, descarga aparte)',
  portal: 'Métricas de portada',
  pagesVisibility: 'Visibilidad de páginas',
  canalesSettings: 'Configuración de la página de Canales',
  uiConfig: 'KPIs e imágenes de fondo',
  texts: 'Textos del sitio',
  multilingual: 'Guía multilingüe',
  textosI18n: 'Textos e idiomas (cambios y traducciones)',
  usuarios: 'Cuentas del panel (correo, rol, módulos, estado)'
});

/** Conjunto de la flota completa: fuera de «Exportar todo» (ver AdminData.exportarFlota). */
export const CONJUNTO_FLOTA = 'flota';

/** Conjuntos que el perfil puede llevarse en «Exportar todo» (clave y nombre), en orden; sin la flota. */
export function conjuntosExportables(p: PerfilOperador): { clave: string; nombre: string }[] {
  return Object.entries(CONJUNTOS_EXPORTACION)
    .filter(([clave, [, acceso]]) => clave !== CONJUNTO_FLOTA && puedeExportar(p, acceso))
    .map(([clave]) => ({ clave, nombre: NOMBRES_CONJUNTO[clave] ?? clave }));
}

/**
 * Colecciones que el panel escribe y que el respaldo deja fuera a propósito (colección -> motivo).
 * - published_data: paquetes públicos derivados; «Republicar todo» los regenera desde lo respaldado.
 * - pia_audit_logs: bitácora inmutable (nadie la edita), crece sin límite y se consulta en su pantalla.
 */
export const COLECCIONES_FUERA_DEL_RESPALDO: Readonly<Record<string, string>> = {
  published_data: 'Paquetes públicos derivados: se regeneran con «Republicar todo».',
  [COLECCIONES.auditLogs]: 'Bitácora inmutable: no es contenido editable y crece sin límite.',
  [COLECCION_SELLOS_BITACORA]: 'Sello técnico de la última entrada de bitácora de cada cuenta: no es contenido.',
  [COLECCION_PUBLICACION_PENDIENTE]: 'Marcas temporales de paquetes sin publicar: se borran al publicar.'
};

/** true si el perfil puede llevarse un conjunto con ese acceso. */
export function puedeExportar(p: PerfilOperador, acceso: AccesoExportacion): boolean {
  if (acceso === null) return true;
  if (acceso === 'admin') return esAdmin(p);
  return puedeGestionar(p, acceso);
}

type PorColeccion = Readonly<Record<string, readonly Obj[]>>;

/** Vehículos y catálogo en la forma de vehiculos.json (sin totales), ordenados por placa. */
function vehiculosExportacion(c: (nombre: string) => readonly Obj[]): unknown {
  const instituciones = c(COLECCIONES.vehiculosInstituciones);
  const sectores = new Map<string, string>();
  for (const i of instituciones) sectores.set(str(i.docId) || vehiculoInstitucionDocId(i.id || i.nombre), str(i.sector));
  return {
    catalogInstituciones: docsACatalogo(instituciones, c(COLECCIONES.vehiculosCriterios), c(COLECCIONES.vehiculosDocumentos)),
    vehicles: [...c(COLECCIONES.vehiculos)]
      .sort((a, b) => str(a.plate).localeCompare(str(b.plate)))
      .map((v) => vehicleDocToJson(v, sectores))
  };
}

/** Conjuntos JSON de la exportación a partir de las colecciones leídas, solo los nombres pedidos. */
export function conjuntosExportacion(porColeccion: PorColeccion, nombres: readonly string[]): Record<string, unknown> {
  const c = (nombre: string): readonly Obj[] => porColeccion[nombre] ?? [];
  const armar: Record<string, () => unknown> = {
    canales: () => docsACanales(c(COLECCIONES.canales)),
    directorio: () => docsADirectorio(c(COLECCIONES.directorio), c(COLECCIONES.directorioEnlaces)),
    tableros: () => docsATableros(c(COLECCIONES.tableros)),
    riesgo: () => docsARiesgo(c(COLECCIONES.riesgoCiclos), c(COLECCIONES.riesgoInstituciones), c(COLECCIONES.riesgoFrecuentes)),
    vehiculos: () => vehiculosExportacion(c),
    flota: () => (vehiculosExportacion(c) as { vehicles: unknown[] }).vehicles,
    portal: () => docsAPortal(c(COLECCIONES.portalMetricas)),
    pagesVisibility: () => docsAVisibilidad(c(COLECCIONES.pagesVisibility)),
    canalesSettings: () => docsAConfigCanales(c(COLECCIONES.canalesConfig)),
    uiConfig: () => docsAUiConfig(c(COLECCIONES.uiKpis), c(COLECCIONES.uiBackgrounds), c(COLECCIONES.uiSectionImages)),
    texts: () => docsATextos(c(COLECCIONES.siteTexts)),
    multilingual: () => docsAMultilingue(c(COLECCIONES.multilingualGuide)),
    textosI18n: () => c(COLECCION_TEXTOS_I18N)
      .map((d) => docASobrescritura(d))
      .filter((x) => x !== null)
      .sort((a, b) => `${a.idioma}.${a.espacio}.${a.clave}`.localeCompare(`${b.idioma}.${b.espacio}.${b.clave}`)),
    usuarios: () => c(COLECCIONES.usersRoles).map(docAPerfil).sort((a, b) => a.indiceOperador - b.indiceOperador)
  };
  return Object.fromEntries(nombres.map((n) => [n, armar[n]?.()]));
}

// «Textos e idiomas» del panel: lógica pura (sin Firebase) de las sobrescrituras de textos.
//
// - Fuente de verdad: `pia_textos_i18n/{idioma}.{espacio}.{clave}`, un documento por sobrescritura.
// - Publicación: paquetes `i18n_<idioma>` (traducciones) e `i18n_es_<grupo>` (español), ver
//   ../textos-i18n.ts. Cada guardado actualiza el paquete en la misma transacción (dos lecturas).
// - Estados de un texto en un idioma (no español):
//     revisado        sobrescritura guardada o importada por una persona, con la huella del español
//                     vigente (o catálogo del idioma marcado `revisado: true` en _estado.json);
//     desactualizado  revisado, pero el español cambió después (la huella ya no coincide), o
//                     traducción del catálogo de un texto cuyo español se editó en el panel;
//     borrador        traducción automática del catálogo sin revisar (o importada como borrador);
//     faltante        sin traducción: el sitio muestra el español (un valor del catálogo IGUAL al
//                     español cuenta como faltante, salvo siglas/números: pareceNoTraducible);
//     no_traducir     el operador indicó que el texto se queda igual al español (nombres propios).
// - Los textos sin marcadores se editan «tal como se ven» (aValorEditable / aValorGuardado): el panel
//   duplica los apóstrofos para ICU. Los que tienen marcadores se editan en ICU y se validan con el
//   analizador de next-intl (problemaMarcadores).

import {
  ESPACIOS_TEXTOS, GRUPOS_ES, IDIOMAS_TEXTOS, aValorEditable, aValorGuardado, docIdTextoI18n, esClaveTexto, esFuentePlana,
  esEspacioTextos, esIdiomaTextos, huellaTexto, moduloDeTextos, pareceNoTraducible, problemaMarcadores,
  resolverMensaje, type ClaveI18n, type EspacioTextos, type EstadoCatalogo, type GrupoEs, type IdiomaTextos,
  type PaqueteI18n, type ResumenCobertura, type TextosPorEspacio
} from '../textos-i18n';
import { problemaCaracteres } from '../caracteres';
import { puedeGestionar, type PerfilOperador } from './permisos';
import type { ClaveModulo } from './constantes';

export const COLECCION_TEXTOS_I18N = 'pia_textos_i18n';

/** Catálogo estático de un idioma, generado por scripts/admin/generar-catalogos-admin.mjs. */
export interface CatalogoIdiomaGenerado {
  idioma: string;
  estado: { origen: string; revisado: boolean; avisoPublico: boolean; nota?: string };
  /** espacio -> clave con puntos -> texto (tal como está en el JSON, en ICU). */
  textos: Record<string, Record<string, string>>;
  /** Solo en el español: espacio -> clave -> contexto legible para el traductor. */
  contextos?: Record<string, Record<string, string>>;
}

/** Carga bajo demanda el catálogo generado de un idioma (cada idioma es un fragmento aparte). */
export function cargarCatalogoTextos(idioma: IdiomaTextos): Promise<CatalogoIdiomaGenerado> {
  switch (idioma) {
    case 'es': return import('./i18n/es.generado').then((m) => m.CATALOGO);
    case 'en': return import('./i18n/en.generado').then((m) => m.CATALOGO);
    case 'quc': return import('./i18n/quc.generado').then((m) => m.CATALOGO);
    case 'kek': return import('./i18n/kek.generado').then((m) => m.CATALOGO);
    case 'cak': return import('./i18n/cak.generado').then((m) => m.CATALOGO);
    case 'mam': return import('./i18n/mam.generado').then((m) => m.CATALOGO);
    case 'tzj': return import('./i18n/tzj.generado').then((m) => m.CATALOGO);
    case 'poh': return import('./i18n/poh.generado').then((m) => m.CATALOGO);
  }
}

export const NOMBRES_IDIOMA_TEXTOS: Readonly<Record<IdiomaTextos, string>> = Object.freeze({
  es: 'Español', en: 'English', quc: "K'iche'", kek: "Q'eqchi'", cak: 'Kaqchikel', mam: 'Mam', tzj: "Tz'utujil", poh: "Poqomchi'"
});

export const NOMBRES_ESPACIO: Readonly<Record<EspacioTextos, string>> = Object.freeze({
  comun: 'Común', inicio: 'Portada', vehiculos: 'Vehículos', escaner: 'Escáner', exportar: 'Exportaciones',
  directorio: 'Directorio', tableros: 'Tableros', canales: 'Canales', riesgo: 'Riesgo'
});

/** Ruta pública de la página de cada espacio (para «Ver en el sitio público»). */
export const RUTA_DE_ESPACIO: Readonly<Record<EspacioTextos, string>> = Object.freeze({
  comun: '', inicio: '', vehiculos: 'vehiculos/', escaner: 'vehiculos/', exportar: 'vehiculos/',
  directorio: 'directorio/', tableros: 'gobierno_en_numeros/', canales: 'canales-por-la-integridad/', riesgo: 'riesgo/'
});

export type EstadoSobrescritura = 'revisado' | 'borrador' | 'no_traducir';
export type EstadoTexto = 'revisado' | 'desactualizado' | 'borrador' | 'faltante' | 'no_traducir';
export const ESTADOS_TEXTO: readonly EstadoTexto[] = ['revisado', 'desactualizado', 'borrador', 'faltante', 'no_traducir'];
export const ETIQUETAS_ESTADO: Readonly<Record<EstadoTexto, string>> = Object.freeze({
  revisado: 'Revisado', desactualizado: 'Desactualizado', borrador: 'Borrador automático',
  faltante: 'Sin traducir (se ve en español)', no_traducir: 'No requiere traducción'
});

export interface SobrescrituraTexto {
  idioma: IdiomaTextos;
  espacio: EspacioTextos;
  clave: string;
  /** Valor en ICU (lo que lee next-intl). */
  valor: string;
  estado: EstadoSobrescritura;
  /** Huella del español de referencia al guardar. */
  hashEs: string;
  actualizadoPor: string;
  actualizadoEn: string;
  /** Versión para el control de concurrencia ('' = no existe). */
  version: string;
}

/** Versión de una sobrescritura (o '' si no existe): cambia con cualquier escritura. */
export function versionSobrescritura(s: Pick<SobrescrituraTexto, 'valor' | 'estado' | 'hashEs'> | null | undefined, marca = ''): string {
  return s ? `${huellaTexto(`${s.estado}\u0000${s.hashEs}\u0000${s.valor}`)}.${marca}` : '';
}

/** Documento leído -> sobrescritura (null si no tiene la forma esperada). */
export function docASobrescritura(d: Record<string, unknown>, marca = ''): SobrescrituraTexto | null {
  const { idioma, espacio, clave, valor, estado, hash_es: hashEs } = d;
  if (!esIdiomaTextos(idioma) || !esEspacioTextos(espacio) || !esClaveTexto(clave) || typeof valor !== 'string') return null;
  if (estado !== 'revisado' && estado !== 'borrador' && estado !== 'no_traducir') return null;
  const s: Omit<SobrescrituraTexto, 'version'> = {
    idioma, espacio, clave, valor, estado, hashEs: typeof hashEs === 'string' ? hashEs : '',
    actualizadoPor: typeof d.updated_by === 'string' ? d.updated_by : '',
    actualizadoEn: typeof d.updated_at_iso === 'string' ? d.updated_at_iso : ''
  };
  return { ...s, version: versionSobrescritura(s, marca) };
}

/** Sobrescritura -> documento de Firestore (sin updatedAt, que pone el servidor). */
export function sobrescrituraADoc(s: Omit<SobrescrituraTexto, 'version' | 'actualizadoPor' | 'actualizadoEn'>, correo: string, ahoraIso: string): Record<string, unknown> {
  return {
    docId: docIdTextoI18n(s.idioma, s.espacio, s.clave), idioma: s.idioma, espacio: s.espacio, clave: s.clave,
    valor: s.valor, estado: s.estado, hash_es: s.hashEs, updated_by: correo, updated_at_iso: ahoraIso
  };
}

export type MapaSobrescrituras = ReadonlyMap<string, SobrescrituraTexto>;

/** Clave de mapa `espacio|clave`. */
export const idFila = (espacio: string, clave: string) => `${espacio}|${clave}`;

export function mapaSobrescrituras(lista: readonly SobrescrituraTexto[], idioma: IdiomaTextos): Map<string, SobrescrituraTexto> {
  const m = new Map<string, SobrescrituraTexto>();
  for (const s of lista) if (s.idioma === idioma) m.set(idFila(s.espacio, s.clave), s);
  return m;
}

// ---------------------------------------------------------------------------
// Filas de la pantalla (y del Excel)
// ---------------------------------------------------------------------------

export interface FilaTexto {
  espacio: EspacioTextos;
  clave: string;
  contexto: string;
  /** Español del catálogo (ICU). */
  esCatalogo: string;
  /** Español vigente: sobrescritura en español o catálogo (ICU). */
  esVigente: string;
  esSobrescrito: boolean;
  /** true si el español no tiene marcadores: se edita tal como se ve. */
  plano: boolean;
  /** Texto propio del catálogo del idioma (aunque sea igual al español); undefined si no existe. */
  catalogo?: string;
  sobrescritura?: SobrescrituraTexto;
  /** Texto propio vigente del idioma (sobrescritura o catálogo distinto del español); '' si cae al español. */
  propio: string;
  /** Lo que ve el visitante (resolverMensaje). */
  visible: string;
  estado: EstadoTexto;
  /** Versión de la sobrescritura del idioma ('' si no hay). */
  version: string;
}

export interface EntradaFilas {
  idioma: IdiomaTextos;
  catalogoEs: CatalogoIdiomaGenerado;
  /** Catálogo del idioma (para el español, el mismo catalogoEs). */
  catalogoIdioma: CatalogoIdiomaGenerado;
  sobrescrituras: MapaSobrescrituras;
  /** Sobrescrituras en español (para el español vigente y la detección de desactualizadas). */
  sobrescriturasEs: MapaSobrescrituras;
}

function estadoDe(idioma: IdiomaTextos, f: Omit<FilaTexto, 'estado'>, catalogoRevisado: boolean): EstadoTexto {
  if (idioma === 'es') return 'revisado';
  const s = f.sobrescritura;
  if (s) {
    if (s.estado === 'no_traducir') return 'no_traducir';
    if (s.estado === 'borrador') return 'borrador';
    return s.hashEs === huellaTexto(f.esVigente) ? 'revisado' : 'desactualizado';
  }
  if (f.catalogo !== undefined && f.catalogo.trim() !== '' && f.catalogo !== f.esCatalogo) {
    if (f.esSobrescrito) return 'desactualizado';
    return catalogoRevisado ? 'revisado' : 'borrador';
  }
  return pareceNoTraducible(f.esCatalogo) ? 'no_traducir' : 'faltante';
}

/** Todas las filas de un idioma (orden de los espacios y de los catálogos). */
export function construirFilas(e: EntradaFilas): FilaTexto[] {
  const out: FilaTexto[] = [];
  const revisado = e.catalogoIdioma.estado.revisado === true;
  for (const espacio of ESPACIOS_TEXTOS) {
    const es = e.catalogoEs.textos[espacio] ?? {};
    const propios = e.catalogoIdioma.textos[espacio] ?? {};
    for (const [clave, esCatalogo] of Object.entries(es)) {
      const id = idFila(espacio, clave);
      const sEs = e.sobrescriturasEs.get(id);
      const esVigente = sEs?.valor ?? esCatalogo;
      const s = e.sobrescrituras.get(id);
      const catalogo = e.idioma === 'es' ? undefined : (Object.prototype.hasOwnProperty.call(propios, clave) ? propios[clave] : undefined);
      const r = resolverMensaje({
        idioma: e.idioma, catalogoEs: esCatalogo, catalogoIdioma: catalogo,
        sobrescritura: s && s.estado !== 'no_traducir' ? s.valor : undefined, sobrescrituraEs: sEs?.valor
      });
      const propio = e.idioma === 'es' ? r.texto : (r.origen === 'sobrescritura' || r.origen === 'catalogo' ? r.texto : '');
      const base: Omit<FilaTexto, 'estado'> = {
        espacio, clave, contexto: e.catalogoEs.contextos?.[espacio]?.[clave] ?? espacio, esCatalogo, esVigente,
        esSobrescrito: Boolean(sEs), plano: esFuentePlana(esCatalogo),
        ...(catalogo !== undefined ? { catalogo } : {}), ...(s ? { sobrescritura: s } : {}),
        propio, visible: r.texto, version: s?.version ?? ''
      };
      out.push({ ...base, estado: estadoDe(e.idioma, base, revisado) });
    }
  }
  return out;
}

export type Totales = Record<EstadoTexto, number> & { total: number; traducidos: number };

export function totalesDe(filas: readonly FilaTexto[]): Totales {
  const t: Totales = { total: filas.length, traducidos: 0, revisado: 0, desactualizado: 0, borrador: 0, faltante: 0, no_traducir: 0 };
  for (const f of filas) {
    t[f.estado] += 1;
    if (f.estado !== 'faltante') t.traducidos += 1;
  }
  return t;
}

/** Resumen que se publica con el paquete del idioma (aviso de borrador y «traducción parcial»). */
export function resumenCobertura(filas: readonly FilaTexto[]): ResumenCobertura {
  const t = totalesDe(filas);
  return { total: t.total, traducidos: t.traducidos, borradores: t.borrador, faltantes: t.faltante };
}

export interface FiltroFilas {
  estado?: EstadoTexto | '' | 'personalizado' | undefined;
  espacio?: EspacioTextos | '' | undefined;
  buscar?: string | undefined;
}

function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function filtrarFilas(filas: readonly FilaTexto[], f: FiltroFilas): FilaTexto[] {
  const q = normalizar((f.buscar ?? '').trim());
  return filas.filter((x) => {
    if (f.espacio && x.espacio !== f.espacio) return false;
    if (f.estado === 'personalizado') { if (!x.sobrescritura) return false; } else if (f.estado && x.estado !== f.estado) return false;
    if (!q) return true;
    return [x.clave, x.contexto, x.esVigente, x.propio].some((v) => normalizar(v).includes(q));
  });
}

// ---------------------------------------------------------------------------
// Edición
// ---------------------------------------------------------------------------

/** Texto editable que se muestra al operador para una fila (sin los apóstrofos dobles de ICU). */
export function textoEditable(f: Pick<FilaTexto, 'esCatalogo' | 'propio'>): string {
  return aValorEditable(f.esCatalogo, f.propio);
}

/** Español vigente tal como se ve (para la columna de referencia). */
export function espanolVisible(f: Pick<FilaTexto, 'esCatalogo' | 'esVigente'>): string {
  return aValorEditable(f.esCatalogo, f.esVigente);
}

/**
 * Valida lo que escribió el operador para (idioma, fila) y lo convierte al valor que se guarda.
 * Devuelve { valor } o { error } con un mensaje claro.
 */
/**
 * Quita los espacios sobrantes al inicio y al final, pero conserva los que tiene el español (p. ej.
 * «Cumplimiento global: » termina en espacio porque después va un número).
 */
export function ajustarEspacios(fuenteEs: string, escrito: string): string {
  const inicio = /^\s*/.exec(fuenteEs)?.[0] ?? '';
  const fin = /\s*$/.exec(fuenteEs)?.[0] ?? '';
  const t = escrito.replace(/\r\n?/g, '\n').trim();
  return t ? `${inicio}${t}${fin}` : '';
}

export function prepararValor(fila: Pick<FilaTexto, 'esCatalogo' | 'esVigente'>, escrito: string): { valor: string; error?: undefined } | { error: string; valor?: undefined } {
  const limpio = ajustarEspacios(fila.esCatalogo, escrito);
  const valor = aValorGuardado(fila.esCatalogo, limpio);
  const problema = problemaMarcadores(fila.esVigente, valor) || problemaTexto(valor);
  if (problema) return { error: problema };
  return { valor };
}

/**
 * true si guardar `cambio` no cambiaría nada de lo publicado ni de lo guardado: el mismo texto y estado
 * que la sobrescritura, restaurar sin sobrescritura, o (en español, sin sobrescritura) el mismo texto
 * que el catálogo. Así «Guardar» con solo espacios al final (que se ajustan a los del catálogo) dice
 * «No hay cambios» en vez de crear una sobrescritura idéntica al original (6.ª ronda, Carlos). En otro
 * idioma, guardar el texto del catálogo sí cambia algo: lo marca como revisado o «no traducir».
 */
export function cambioSinEfecto(fila: Pick<FilaTexto, 'esCatalogo' | 'sobrescritura'>, cambio: Pick<CambioTraduccion, 'idioma' | 'valor' | 'estado'>): boolean {
  const s = fila.sobrescritura;
  if (cambio.valor === null) return !s;
  if (s) return s.valor === cambio.valor && s.estado === cambio.estado;
  return cambio.idioma === 'es' && cambio.valor === fila.esCatalogo;
}

/** Caracteres invisibles u homógrafos en un texto o traducción ('' si no hay; los saltos de línea valen). */
export function problemaTexto(valor: string): string {
  const p = problemaCaracteres(valor);
  return p ? `El texto ${p}` : '';
}

/** Módulo que necesita el operador para escribir (idioma, espacio). */
export function moduloTextos(idioma: IdiomaTextos, espacio: EspacioTextos): ClaveModulo {
  return moduloDeTextos(idioma, espacio) as ClaveModulo;
}

export function puedeEditarTextos(perfil: PerfilOperador | null | undefined, idioma: IdiomaTextos, espacio: EspacioTextos): boolean {
  return puedeGestionar(perfil, moduloTextos(idioma, espacio));
}

/** Idiomas que el operador puede editar en al menos un espacio. */
export function idiomasEditables(perfil: PerfilOperador | null | undefined): IdiomaTextos[] {
  return IDIOMAS_TEXTOS.filter((i) => ESPACIOS_TEXTOS.some((e) => puedeEditarTextos(perfil, i, e)));
}

// ---------------------------------------------------------------------------
// Paquetes públicos
// ---------------------------------------------------------------------------

/** Espacios que guarda un paquete i18n. */
export function espaciosDePaquete(clave: ClaveI18n): readonly EspacioTextos[] {
  if (clave.startsWith('i18n_es_')) return GRUPOS_ES[clave.slice('i18n_es_'.length) as GrupoEs] ?? [];
  return ESPACIOS_TEXTOS;
}

export function idiomaDePaquete(clave: ClaveI18n): IdiomaTextos {
  return clave.startsWith('i18n_es_') ? 'es' : (clave.slice('i18n_'.length) as IdiomaTextos);
}

/**
 * Payload del paquete: textos de las sobrescrituras (las «no requiere traducción» no se publican: el
 * sitio ya muestra el español) y, fuera del español, el resumen de cobertura.
 */
export function payloadPaqueteTextos(clave: ClaveI18n, sobrescrituras: Iterable<SobrescrituraTexto>, filas?: readonly FilaTexto[]): PaqueteI18n {
  const idioma = idiomaDePaquete(clave);
  const espacios = new Set<string>(espaciosDePaquete(clave));
  const textos: TextosPorEspacio = {};
  const ordenadas = [...sobrescrituras]
    .filter((s) => s.idioma === idioma && espacios.has(s.espacio) && s.estado !== 'no_traducir')
    .sort((a, b) => (a.espacio + a.clave < b.espacio + b.clave ? -1 : 1));
  for (const s of ordenadas) (textos[s.espacio] ??= {})[s.clave] = s.valor;
  return idioma === 'es' || !filas ? { textos } : { textos, resumen: resumenCobertura(filas) };
}

/** Lista de todas las sobrescrituras de un mapa con un cambio aplicado (null = borrar). */
export function conCambio(m: MapaSobrescrituras, espacio: EspacioTextos, clave: string, nueva: SobrescrituraTexto | null): Map<string, SobrescrituraTexto> {
  const copia = new Map(m);
  if (nueva) copia.set(idFila(espacio, clave), nueva);
  else copia.delete(idFila(espacio, clave));
  return copia;
}

export function estadoCatalogoDe(c: CatalogoIdiomaGenerado): EstadoCatalogo {
  return {
    origen: c.estado.origen === 'humana' ? 'humana' : 'automatica',
    revisado: c.estado.revisado === true,
    avisoPublico: c.estado.avisoPublico !== false
  };
}

// ---------------------------------------------------------------------------
// API del panel (implementación Firebase en ./firebase/traducciones.ts)
// ---------------------------------------------------------------------------

export interface VistaIdioma {
  idioma: IdiomaTextos;
  filas: FilaTexto[];
  totales: Totales;
  estadoCatalogo: EstadoCatalogo;
  /** Espacios que el operador puede editar en este idioma. */
  editables: EspacioTextos[];
}

export interface CambioTraduccion {
  idioma: IdiomaTextos;
  espacio: EspacioTextos;
  clave: string;
  /** Valor en ICU ya validado (prepararValor), o null para restaurar (borrar la sobrescritura). */
  valor: string | null;
  estado: EstadoSobrescritura;
  /** Español de referencia (ICU) cuya huella se guarda. */
  esReferencia: string;
  /** Versión leída de la sobrescritura ('' si no existía). */
  version: string;
}

export interface ResultadoLote {
  aplicados: number;
  /** Cambios no aplicados porque otro operador cambió el texto (clave `idioma.espacio.clave`). */
  conflictos: string[];
  /** Cambios que fallaron por otros motivos (permiso, red) con el mensaje. */
  fallidos: { id: string; motivo: string }[];
  /** Paquetes que no se pudieron publicar (reintentar con republicarTextos). */
  paquetesPendientes: ClaveI18n[];
  bitacoraFallida: boolean;
  /** Espacios especiales que se guardaron como espacios comunes, en todos los textos aplicados. */
  espaciosNormalizados?: number;
}

export interface AdminDataTraducciones {
  /** Filas, totales y permisos de un idioma (lee las sobrescrituras del idioma y del español). */
  leerTextosIdioma(idioma: IdiomaTextos): Promise<VistaIdioma>;
  /** Guarda (o restaura con valor null) un texto con control de concurrencia; publica en la misma transacción. */
  /** `espaciosNormalizados`: espacios especiales del texto que se guardaron como espacios comunes. */
  guardarTexto(cambio: CambioTraduccion): Promise<{ vista: VistaIdioma; bitacoraFallida: boolean; espaciosNormalizados: number }>;
  /** Aplica muchos cambios (importación, «marcar como revisado») en lotes; una entrada de bitácora. */
  aplicarCambiosTextos(cambios: readonly CambioTraduccion[], descripcion: string, progreso?: (hechos: number, total: number) => void): Promise<ResultadoLote>;
  /** Regenera el paquete público de un idioma (o los del español) desde las sobrescrituras. */
  republicarTextos(idioma: IdiomaTextos): Promise<ClaveI18n[]>;
}

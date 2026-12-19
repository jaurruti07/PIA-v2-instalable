// Textos editables del sitio público (`pia_site_texts`, paquetes `texts_<módulo>`).
//
// - El catálogo de claves y textos por defecto sale del SITIO PÚBLICO NUEVO (objeto `editables` de
//   apps/publico/messages/es/<espacio>.json), copiado a ./textos-catalogo.generado.ts por
//   scripts/admin/generar-catalogos-admin.mjs. Así el panel no ofrece una clave que el sitio no lee ni
//   le falta una que sí lee. Paquete -> espacio: portal = inicio + comun (encabezado y pie);
//   directorio/tableros/canales/riesgo = su página + comun salvo la marca (header.pia_abbr/pia_name),
//   que solo se edita en el portal (igual que el panel heredado).
// - Solo se guardan los textos que difieren del valor por defecto (un documento por clave).
// - El editor de estos textos lo reemplazó «Textos e idiomas» (./traducciones.ts). Quedan el catálogo,
//   la lectura para la guía multilingüe, la conversión a documentos (semilla, «Exportar todo») y el
//   paquete texts_<módulo> que regenera «Republicar todo».
// - textosADocs / docsATextos: mismo formato que la carga inicial; equivalencia fijada en
//   test/admin/textos-ui-multilingue.test.ts.

import { toSafeDocId } from '../firebase/modelo';
import type { BundleKey } from '../tipos';
import { COLECCIONES } from './constantes';
import type { DocPia } from './modelo';
import { huella } from './utilidades';
import { CATALOGO_TEXTOS } from './textos-catalogo.generado';
import { esObjeto, str, type Obj } from './conversion';

export const MODULOS_TEXTOS = Object.freeze(['portal', 'directorio', 'tableros', 'canales', 'riesgo'] as const);
export type ModuloTextos = (typeof MODULOS_TEXTOS)[number];

export function esModuloTextos(v: unknown): v is ModuloTextos {
  return typeof v === 'string' && (MODULOS_TEXTOS as readonly string[]).includes(v);
}

export type PaqueteTextos = Extract<BundleKey, `texts_${string}`>;

export function paqueteDeTextos(m: ModuloTextos): PaqueteTextos {
  return `texts_${m}`;
}

export function moduloDePaqueteTextos(clave: string): ModuloTextos | null {
  const m = clave.startsWith('texts_') ? clave.slice('texts_'.length) : '';
  return esModuloTextos(m) ? m : null;
}

// ---------------------------------------------------------------------------
// Catálogo (generado)
// ---------------------------------------------------------------------------

export interface IdiomaCatalogo {
  /** Código del sitio público ('es', 'en', 'quc'…). */
  codigo: string;
  nombre: string;
  /** Clave del paquete `multilingual` ('es', 'en', 'kiche'…). */
  claveHeredada: string;
}

export interface SeccionTextos { id: string; etiqueta: string; descripcion: string }

export interface EntradaTexto {
  clave: string;
  seccion: string;
  etiqueta: string;
  descripcion: string;
  /** Texto por defecto del sitio público (catálogo español). */
  porDefecto: string;
  /** Largo máximo (catálogo del panel heredado; nunca más que las reglas: 4000). */
  maximo: number;
  multilinea: boolean;
  /** Espacio del catálogo público ('inicio', 'comun'…). */
  espacio: string;
  /** Traducción del catálogo público por idioma heredado ('en', 'kiche'…), solo si difiere del español. */
  traducciones: Readonly<Record<string, string>>;
}

export interface CatalogoModuloTextos {
  titulo: string;
  /** Ruta de la página en el sitio público (sin prefijo de idioma). */
  ruta: string;
  secciones: readonly SeccionTextos[];
  entradas: readonly EntradaTexto[];
}

export interface CatalogoTextosGenerado {
  idiomas: readonly IdiomaCatalogo[];
  modulos: Readonly<Record<ModuloTextos, CatalogoModuloTextos>>;
}

export function catalogoTextos(m: ModuloTextos): CatalogoModuloTextos {
  return CATALOGO_TEXTOS.modulos[m];
}

/** Idiomas del sitio público (con su clave heredada), en el orden del selector público. */
export function idiomasSitio(): readonly IdiomaCatalogo[] {
  return CATALOGO_TEXTOS.idiomas;
}

// ---------------------------------------------------------------------------
// Conversión a documentos (pia_site_texts) y de vuelta
// ---------------------------------------------------------------------------


/** Claves que nunca se copian a un objeto (contaminación del prototipo). */
export const CLAVES_PROHIBIDAS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

export interface DocTexto {
  docId: string;
  module_key: string;
  text_key: string;
  text_value: string;
  updated_by: string;
  updated_at_iso: string;
}

export interface TextosJson { overrides?: unknown; updatedAt?: unknown; updatedBy?: unknown }

/** Id del documento de una clave (el mismo que genera siteTextsToDocs). */
export function docIdTexto(m: string, clave: string, i = 0): string {
  return toSafeDocId('txt', `${m}_${clave}`, i);
}

/** Port de siteTextsToDocs: textos de un módulo -> un documento por clave. */
export function textosADocs(m: string, t: TextosJson | null | undefined): DocPia<DocTexto>[] {
  const r: TextosJson = esObjeto(t) ? t : {};
  const overrides = esObjeto(r.overrides) ? r.overrides : {};
  return Object.entries(overrides)
    .filter(([k]) => !CLAVES_PROHIBIDAS.has(k))
    .map(([k, v], i) => {
      const data: DocTexto = {
        docId: docIdTexto(m, k, i),
        module_key: str(m, 40),
        text_key: str(k, 150),
        text_value: str(v, 4000),
        updated_by: str(r.updatedBy, 150),
        updated_at_iso: str(r.updatedAt, 50)
      };
      return { collection: COLECCIONES.siteTexts, id: data.docId, data };
    });
}

export interface TextosModuloJson { overrides: Record<string, string>; updatedAt: string; updatedBy: string }

/** Port de docsToSiteTexts: documentos -> { [módulo]: { overrides, updatedAt, updatedBy } }. */
export function docsATextos(docs: readonly Obj[] = []): Record<ModuloTextos, TextosModuloJson> {
  const out = {} as Record<ModuloTextos, TextosModuloJson>;
  for (const m of MODULOS_TEXTOS) out[m] = { overrides: {}, updatedAt: '', updatedBy: '' };
  const ordenados = [...docs].sort((a, b) => str(a.text_key).localeCompare(str(b.text_key)));
  for (const d of ordenados) {
    const mk = d.module_key;
    if (!esModuloTextos(mk)) continue;
    const clave = str(d.text_key);
    if (CLAVES_PROHIBIDAS.has(clave)) continue;
    const m = out[mk];
    m.overrides[clave] = str(d.text_value);
    if (str(d.updated_at_iso) >= m.updatedAt) {
      m.updatedAt = str(d.updated_at_iso);
      m.updatedBy = str(d.updated_by);
    }
  }
  return out;
}

/** Payload público de `texts_<módulo>` (buildBundlePayload del modelo heredado): solo las ediciones. */
export function payloadTextos(m: ModuloTextos, docs: readonly Obj[]): Record<string, string> {
  return docsATextos(docs)[m].overrides;
}

// ---------------------------------------------------------------------------
// Mensaje de texto plano (lo usa también la guía multilingüe)
// ---------------------------------------------------------------------------

export const MENSAJE_SOLO_TEXTO = 'Solo se admite texto plano: el sitio público muestra el texto tal cual, sin interpretar HTML. Quite las etiquetas (<…>) o secuencias como «javascript:» u «onclick=».';

// ---------------------------------------------------------------------------
// Estado para el panel
// ---------------------------------------------------------------------------

export interface TextoAdmin extends EntradaTexto {
  /** Texto que muestra hoy el sitio en español (edición o valor por defecto). */
  actual: string;
  modificado: boolean;
  /** Huella del texto actual (control de concurrencia por clave). */
  version: string;
}

export interface EstadoTextos {
  modulo: ModuloTextos;
  titulo: string;
  ruta: string;
  paquete: PaqueteTextos;
  secciones: readonly SeccionTextos[];
  textos: TextoAdmin[];
  /** Ediciones guardadas cuya clave ya no existe en el sitio público nuevo (no se muestran). */
  huerfanos: { clave: string; valor: string; version: string }[];
  actualizado: string;
  actualizadoPor: string;
}

export function versionTexto(actual: string): string {
  return huella(`t:${actual}`);
}

export function estadoTextos(m: ModuloTextos, t: TextosModuloJson): EstadoTextos {
  const cat = catalogoTextos(m);
  const claves = new Set(cat.entradas.map((e) => e.clave));
  const textos = cat.entradas.map((e): TextoAdmin => {
    const editado = Object.prototype.hasOwnProperty.call(t.overrides, e.clave) ? t.overrides[e.clave] : undefined;
    const actual = editado ?? e.porDefecto;
    return { ...e, actual, modificado: editado !== undefined && editado !== e.porDefecto, version: versionTexto(actual) };
  });
  const huerfanos = Object.entries(t.overrides)
    .filter(([k]) => !claves.has(k))
    .map(([clave, valor]) => ({ clave, valor, version: versionTexto(valor) }));
  return {
    modulo: m, titulo: cat.titulo, ruta: cat.ruta, paquete: paqueteDeTextos(m), secciones: cat.secciones,
    textos, huerfanos, actualizado: t.updatedAt, actualizadoPor: t.updatedBy
  };
}

// ---------------------------------------------------------------------------
// Parte de AdminData (implementada en ./firebase/textos.ts)
// ---------------------------------------------------------------------------

export interface AdminDataTextos {
  leerTextos(modulo: ModuloTextos): Promise<EstadoTextos>;
}

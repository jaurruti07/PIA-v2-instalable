// KPIs, imágenes de fondo e imagen de sección por módulo (`pia_modules_ui_kpis`,
// `pia_modules_ui_backgrounds`, `pia_modules_ui_section_images`; paquete público `ui_config`).
//
// - uiKpiADoc / uiFondoADoc / uiConfigADocs / docsAUiConfig: port de uiKpiToDoc, uiBackgroundToDoc,
//   uiConfigToDocs y docsToUiConfig de js/firebase/model.js (paridad en test/admin/ui-config.test.ts).
// - normalizarKpis / normalizarFondos: port de normalizeUiKpiList / normalizeBackgroundList del panel
//   heredado (admin/js/api-local/handlers/ui-config.js): lo que el panel muestra y guarda.
// - Imágenes: sin Cloud Storage (plan gratuito) no hay subida de archivos. Se elige entre las imágenes
//   que el sitio público publica (IMAGENES_PUBLICADAS, generado desde la lista del optimizador) o una
//   URL https (la CSP pública admite `img-src https:`). Una ruta /img/… que el sitio no publica (p. ej.
//   la dañada `img/gestion-de-riesgo.png`) se marca «no disponible»: el sitio la omite del carrusel.
//   Una imagen nueva o cambiada que no esté disponible se rechaza al guardar.

import { safeImageUrl } from '../seguridad';
import { toSafeDocId } from '../firebase/modelo';
import type { UiBackground, UiKpi } from '../tipos';
import type { ResultadoEscritura } from './admin-data';
import { COLECCIONES, type ClaveModulo } from './constantes';
import { ErrorDatos } from './errores';
import type { DocPia } from './modelo';
import { versionDe } from './utilidades';
import { IMAGENES_PUBLICADAS, UI_PREDETERMINADA } from './ui-config-predeterminados.generado';

export const MODULOS_UI = Object.freeze(['portal', 'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos'] as const);
export type ModuloUi = (typeof MODULOS_UI)[number];

export const NOMBRES_MODULO_UI: Readonly<Record<ModuloUi, string>> = Object.freeze({
  portal: 'Portal principal', canales: 'Canales por la Integridad', directorio: 'Directorio Acceso al Ejecutivo',
  tableros: 'Tu Gobierno en Números', riesgo: 'Riesgo en la Mira', vehiculos: 'Transparencia Vehicular'
});

export function esModuloUi(v: unknown): v is ModuloUi {
  return typeof v === 'string' && (MODULOS_UI as readonly string[]).includes(v);
}

/** Módulo dueño de la configuración (uiOwnerModule de model.js / uiOwner de firestore.rules). */
export function duenoUi(m: string): ClaveModulo {
  return m === 'canales' || m === 'directorio' || m === 'tableros' || m === 'riesgo' || m === 'vehiculos' ? m : 'portal';
}

/**
 * Valores automáticos que calcula cada página pública (MODULE_KPI_AUTO_CATALOG del panel heredado).
 * Coinciden con lo que entregan Directorio.tsx, IndicadoresTableros.tsx, IndicadoresRiesgo.tsx,
 * Canales.tsx y Semaforo.tsx del sitio nuevo. Los KPI del portal son las «Métricas del portal».
 */
export const AUTOMATICOS_KPI: Readonly<Record<ModuloUi, readonly { clave: string; etiqueta: string }[]>> = Object.freeze({
  portal: [],
  canales: [
    { clave: 'totalCanales', etiqueta: 'Total de canales habilitados (dinámico)' },
    { clave: 'totalInstituciones', etiqueta: 'Instituciones filtradas / registradas (dinámico)' },
    { clave: 'totalProtocolos', etiqueta: 'Instituciones con protocolo de actuación (dinámico)' }
  ],
  directorio: [
    { clave: 'totalInstituciones', etiqueta: 'Instituciones registradas / filtradas (dinámico)' },
    { clave: 'totalCorreo', etiqueta: 'Con correo electrónico (dinámico)' },
    { clave: 'totalTelefono', etiqueta: 'Con teléfono (dinámico)' },
    { clave: 'totalSolicitud', etiqueta: 'Con solicitud en línea (dinámico)' },
    { clave: 'totalOficio', etiqueta: 'Con información de oficio (dinámico)' }
  ],
  tableros: [
    { clave: 'totalInstituciones', etiqueta: 'Instituciones registradas (dinámico)' },
    { clave: 'totalTableros', etiqueta: 'Tableros disponibles (dinámico)' },
    { clave: 'totalMinisterios', etiqueta: 'Ministerios (dinámico)' },
    { clave: 'totalSecretarias', etiqueta: 'Secretarías (dinámico)' },
    { clave: 'totalOtras', etiqueta: 'Otras dependencias (dinámico)' }
  ],
  riesgo: [
    { clave: 'totalInstituciones', etiqueta: 'Instituciones evaluadas en el ciclo (dinámico)' },
    { clave: 'pctCumplen', etiqueta: 'Porcentaje que cumplen (dinámico)' },
    { clave: 'pctEnProceso', etiqueta: 'Porcentaje en proceso (dinámico)' },
    { clave: 'pctBuenasPracticas', etiqueta: 'Buenas prácticas GRC % (dinámico)' },
    { clave: 'cicloActivo', etiqueta: 'Ciclo / Año seleccionado (dinámico)' }
  ],
  vehiculos: [
    { clave: 'kpiCumple', etiqueta: 'Cumple 7/7 criterios (dinámico)' },
    { clave: 'kpiProceso', etiqueta: 'En proceso 1-6 criterios (dinámico)' },
    { clave: 'kpiNoCumple', etiqueta: 'No cumple 0/7 criterios (dinámico)' }
  ]
});

/** Imágenes de sección editables por módulo (el sitio nuevo solo lee portal.porqueExiste). */
export const SECCIONES_IMAGEN: Readonly<Record<ModuloUi, readonly { clave: string; etiqueta: string; porDefecto: string }[]>> = Object.freeze({
  portal: [{ clave: 'porqueExiste', etiqueta: 'Imagen de la sección «¿Por qué existe?»', porDefecto: '/img/wallpaperdirectorio.jpg' }],
  canales: [], directorio: [], tableros: [], riesgo: [], vehiculos: []
});

// ---------------------------------------------------------------------------
// Tipos JSON (forma de data/modules_ui_config.json y del paquete ui_config)
// ---------------------------------------------------------------------------

/** KPI tal como llega de la semilla o de un formulario (autoKey puede ser null). */
export interface KpiJson {
  id?: unknown; clave?: unknown; modoValor?: unknown; modo_valor?: unknown; modo?: unknown;
  autoKey?: unknown; auto_key?: unknown; valor?: unknown; sufijo?: unknown; titulo?: unknown;
  descripcion?: unknown; icono?: unknown; activo?: unknown; orden?: unknown;
  requiresConfigFlag?: unknown; requires_config_flag?: unknown;
}

export interface FondoJson { id?: unknown; url?: unknown; titulo?: unknown; activo?: unknown; orden?: unknown }

export interface UiConfigJson {
  backgrounds: Readonly<Record<string, readonly FondoJson[]>>;
  sectionImages: Readonly<Record<string, string | Readonly<Record<string, string>>>>;
  kpis: Readonly<Record<string, readonly KpiJson[]>>;
  updatedBy?: string;
}

// ---------------------------------------------------------------------------
// Port de model.js
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const PROHIBIDAS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

function str(v: unknown, max = 4000, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- misma conversión que model.js
  return String(v).slice(0, max);
}

function int(v: unknown, min = 0, max = 1000000000, fallback = 0): number {
  const n = Number.parseInt(str(v), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function esObjeto(v: unknown): v is Obj {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** Array.isArray sin estrechar el tipo (con listas `readonly` el guardia deja los elementos como any). */
const esLista = (v: unknown): boolean => Array.isArray(v);

function porNumero(campo: string) {
  return (a: Obj, b: Obj) => (Number(a[campo]) || 0) - (Number(b[campo]) || 0);
}

function entradasSeguras<T>(o: Readonly<Record<string, T>>): [string, T][] {
  return Object.entries(o).filter(([k]) => !PROHIBIDAS.has(k));
}

export interface DocKpi {
  docId: string; module_key: string; kpi_id: number; clave: string; modo_valor: 'auto' | 'manual'; auto_key: string;
  valor: string; sufijo: string; titulo: string; descripcion: string; icono: string; requires_config_flag: string;
  activo: boolean; orden: number;
}
export interface DocFondo { docId: string; module_key: string; bg_id: number; url: string; titulo: string; activo: boolean; orden: number }
export interface DocImagenSeccion { docId: string; module_key: string; section_key: string; image_url: string; updated_by: string }

/** Port de uiKpiToDoc. */
export function uiKpiADoc(modulo: unknown, k: KpiJson | null | undefined, i = 0): DocPia<DocKpi> {
  const mod = str(modulo, 40) || 'portal';
  const kpiId = int(k?.id ?? i + 1, 0, 100000, i + 1);
  const modo = k?.modoValor ?? k?.modo_valor ?? k?.modo;
  const data: DocKpi = {
    docId: toSafeDocId('kpi', `${mod}_${kpiId}`, i),
    module_key: mod,
    kpi_id: kpiId,
    clave: str(k?.clave, 80),
    modo_valor: modo === 'auto' ? 'auto' : 'manual',
    auto_key: str(k?.autoKey ?? k?.auto_key, 80),
    valor: str(k?.valor ?? '0', 60),
    sufijo: str(k?.sufijo, 20),
    titulo: str(k?.titulo, 160) || `KPI ${kpiId}`,
    descripcion: str(k?.descripcion, 300),
    icono: str(k?.icono, 100) || 'fas fa-chart-line',
    requires_config_flag: str(k?.requiresConfigFlag ?? k?.requires_config_flag, 60),
    activo: k?.activo !== false,
    orden: int(k?.orden ?? i + 1, 0, 500, i + 1)
  };
  return { collection: COLECCIONES.uiKpis, id: data.docId, data };
}

/** Port de uiBackgroundToDoc. */
export function uiFondoADoc(modulo: unknown, bg: FondoJson | null | undefined, i = 0): DocPia<DocFondo> {
  const mod = str(modulo, 40) || 'portal';
  const bgId = int(bg?.id ?? i + 1, 0, 100000, i + 1);
  const data: DocFondo = {
    docId: toSafeDocId('bg', `${mod}_${bgId}`, i),
    module_key: mod,
    bg_id: bgId,
    url: str(bg?.url, 600) || '/',
    titulo: str(bg?.titulo, 150),
    activo: bg?.activo !== false,
    orden: int(bg?.orden ?? i + 1, 0, 500, i + 1)
  };
  return { collection: COLECCIONES.uiBackgrounds, id: data.docId, data };
}

/** Port de uiConfigToDocs: { kpis, backgrounds, sectionImages, updatedBy } -> documentos. */
export function uiConfigADocs(obj: Partial<UiConfigJson> | null | undefined): DocPia[] {
  const r: Partial<UiConfigJson> = esObjeto(obj) ? obj : {};
  const out: DocPia[] = [];
  for (const [mod, arr] of entradasSeguras(esObjeto(r.kpis) ? r.kpis : {})) {
    (Array.isArray(arr) ? arr : []).forEach((k: KpiJson, i) => out.push(uiKpiADoc(mod, k, i) as unknown as DocPia));
  }
  for (const [mod, arr] of entradasSeguras(esObjeto(r.backgrounds) ? r.backgrounds : {})) {
    (Array.isArray(arr) ? arr : []).forEach((bg: FondoJson, i) => out.push(uiFondoADoc(mod, bg, i) as unknown as DocPia));
  }
  for (const [secKey, val] of entradasSeguras<unknown>(esObjeto(r.sectionImages) ? r.sectionImages : {})) {
    const mod = str(secKey, 40) || 'portal';
    const entradas: [string, unknown][] = typeof val === 'string' ? [['default', val]] : entradasSeguras(esObjeto(val) ? val : {});
    for (const [sub, subVal] of entradas) {
      const sv = esObjeto(subVal) ? subVal : null;
      const url = typeof subVal === 'string' ? subVal : (sv?.url || sv?.imageUrl || '');
      if (!url) continue;
      const data: DocImagenSeccion = {
        docId: toSafeDocId('secimg', `${mod}_${sub}`),
        module_key: mod,
        section_key: str(sub, 80) || 'section',
        image_url: str(url, 600),
        updated_by: str(r.updatedBy, 150)
      };
      out.push({ collection: COLECCIONES.uiSectionImages, id: data.docId, data } as unknown as DocPia);
    }
  }
  return out;
}

export interface UiConfigPaquete {
  backgrounds: Record<string, UiBackground[]>;
  sectionImages: Record<string, string | Record<string, string>>;
  kpis: Record<string, UiKpi[]>;
}

/** Port de docsToUiConfig: documentos -> payload de `ui_config`. */
export function docsAUiConfig(kpis: readonly Obj[] = [], fondos: readonly Obj[] = [], imagenes: readonly Obj[] = []): UiConfigPaquete {
  const out: UiConfigPaquete = { backgrounds: {}, sectionImages: {}, kpis: {} };
  for (const b of [...fondos].sort(porNumero('orden'))) {
    const mod = str(b.module_key);
    if (PROHIBIDAS.has(mod)) continue;
    (out.backgrounds[mod] ??= []).push({
      id: int(b.bg_id, 0, 100000, 0), url: str(b.url), titulo: str(b.titulo), activo: b.activo !== false, orden: int(b.orden, 0, 500, 0)
    });
  }
  for (const s of imagenes) {
    const mod = str(s.module_key);
    const sec = str(s.section_key);
    if (PROHIBIDAS.has(mod) || PROHIBIDAS.has(sec)) continue;
    if (sec === 'default') out.sectionImages[mod] = str(s.image_url);
    else {
      const actual = out.sectionImages[mod];
      const sub: Record<string, string> = actual && typeof actual === 'object' ? actual : {};
      sub[sec] = str(s.image_url);
      out.sectionImages[mod] = sub;
    }
  }
  for (const k of [...kpis].sort(porNumero('orden'))) {
    const mod = str(k.module_key);
    if (PROHIBIDAS.has(mod)) continue;
    const item: UiKpi = {
      id: int(k.kpi_id, 0, 100000, 0),
      clave: str(k.clave),
      modoValor: k.modo_valor === 'auto' ? 'auto' : 'manual',
      autoKey: str(k.auto_key),
      valor: str(k.valor),
      sufijo: str(k.sufijo),
      titulo: str(k.titulo),
      descripcion: str(k.descripcion),
      icono: str(k.icono),
      activo: k.activo !== false,
      orden: int(k.orden, 0, 500, 0)
    };
    if (k.requires_config_flag) item.requiresConfigFlag = str(k.requires_config_flag);
    (out.kpis[mod] ??= []).push(item);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Imágenes
// ---------------------------------------------------------------------------

export type EstadoImagen = 'publicada' | 'externa' | 'no-publicada' | 'invalida';

let publicadas: ReadonlySet<string> | null = null;

/** Imágenes del sitio público que se pueden elegir como fondo o imagen de sección. */
export function imagenesElegibles(): string[] {
  return IMAGENES_PUBLICADAS.filter((u) => safeImageUrl(u) === u);
}

/**
 * Qué pasará con una imagen en el sitio público:
 * - 'publicada': ruta /img/… que el sitio publica (pasa por urlImagen y se sirve en WebP).
 * - 'externa': URL https válida; la CSP pública la admite, pero el panel no puede comprobar que exista.
 * - 'no-publicada': ruta del sitio que no se publica (o /uploads/… del servidor heredado): no se verá.
 * - 'invalida': no pasa safeImageUrl o la validación del panel heredado: el sitio la descarta.
 */
export function estadoImagen(url: unknown): EstadoImagen {
  const v = typeof url === 'string' ? url.trim() : '';
  if (!v || v.length > 500 || /[\s"'`<>()\\;]/.test(v) || v.includes('..')) return 'invalida';
  const segura = safeImageUrl(v);
  if (!segura) return 'invalida';
  if (v.startsWith('/')) {
    if (!/^\/(?:img|uploads\/backgrounds)\/[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(v)) return 'invalida';
    publicadas ??= new Set(IMAGENES_PUBLICADAS);
    return publicadas.has(v) ? 'publicada' : 'no-publicada';
  }
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return 'invalida';
  } catch {
    return 'invalida';
  }
  return 'externa';
}

export const DESCRIPCION_ESTADO_IMAGEN: Readonly<Record<EstadoImagen, string>> = Object.freeze({
  publicada: 'Disponible en el sitio público.',
  externa: 'Dirección externa (https): el panel no puede comprobar que exista; verifíquela en el sitio público.',
  'no-publicada': 'No disponible: el sitio público no publica esta imagen y la omite. Elija otra.',
  invalida: 'Dirección no válida: el sitio público la descarta.'
});

// ---------------------------------------------------------------------------
// Normalización (port del panel heredado) y validación
// ---------------------------------------------------------------------------

const ICONO_RE = /^fa(?:s|r|b|l|d|ss|sr)?\s+fa-[a-z0-9-]+$/i;

function normalizarIcono(raw: unknown, porDefecto = 'fas fa-chart-line'): string {
  const t = str(raw).trim().replace(/\s+/g, ' ');
  if (!t) return porDefecto;
  if (ICONO_RE.test(t)) return t.toLowerCase();
  if (/^fa-[a-z0-9-]+$/i.test(t)) return `fas ${t.toLowerCase()}`;
  return porDefecto;
}

export function iconoValido(raw: unknown): boolean {
  const t = str(raw).trim().replace(/\s+/g, ' ');
  return ICONO_RE.test(t) || /^fa-[a-z0-9-]+$/i.test(t);
}

/** KPI tal como lo edita el panel (autoKey '' en modo manual). */
export type KpiAdmin = UiKpi;
export type FondoAdmin = UiBackground;

function idPositivo(v: unknown, respaldo: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : respaldo;
}

/** Port de normalizeUiKpiList (lista vacía = valores por defecto del módulo). */
export function normalizarKpis(m: ModuloUi, lista: readonly KpiJson[] | undefined): KpiAdmin[] {
  const predeterminados = UI_PREDETERMINADA.kpis[m] ?? [];
  const fuente = lista?.length ? lista : predeterminados;
  const permitidos = new Set(AUTOMATICOS_KPI[m].map((a) => a.clave));
  const vistos = new Set<number>();
  let maxId = fuente.reduce((acc, it) => Math.max(acc, Number(it?.id) || 0), 0);
  return fuente
    .map((item, idx) => {
      const k: KpiJson = esObjeto(item) ? item : {};
      let id = idPositivo(k.id, idx + 1);
      if (vistos.has(id)) id = ++maxId;
      vistos.add(id);
      const auto = k.autoKey && permitidos.has(str(k.autoKey)) ? str(k.autoKey) : '';
      const modoValor: 'auto' | 'manual' = k.modoValor === 'auto' && auto ? 'auto' : 'manual';
      const valor = k.valor !== undefined && k.valor !== null ? str(k.valor).trim().slice(0, 40) : '0';
      const out: KpiAdmin = {
        id,
        clave: (str(k.clave) || `kpi_${id}`).trim().slice(0, 60),
        modoValor,
        autoKey: modoValor === 'auto' ? auto : '',
        valor: valor === '' ? '0' : valor,
        sufijo: str(k.sufijo).trim().slice(0, 12),
        titulo: (str(k.titulo) || `Indicador ${idx + 1}`).trim().slice(0, 120),
        descripcion: str(k.descripcion).trim().slice(0, 240),
        icono: normalizarIcono(k.icono),
        activo: k.activo !== false,
        orden: Number.isFinite(Number(k.orden)) ? Number(k.orden) : idx + 1
      };
      if (k.requiresConfigFlag) out.requiresConfigFlag = str(k.requiresConfigFlag).slice(0, 40);
      return out;
    })
    .sort((a, b) => a.orden - b.orden || a.id - b.id)
    .map((k, i) => ({ ...k, orden: i + 1 }));
}

/** Port de normalizeBackgroundList, SIN reemplazar en silencio una URL inválida (se marca). */
export function normalizarFondos(m: ModuloUi, lista: readonly FondoJson[] | undefined): FondoAdmin[] {
  const predeterminados = UI_PREDETERMINADA.backgrounds[m] ?? [];
  const fuente = lista?.length ? lista : predeterminados;
  const vistos = new Set<number>();
  let maxId = fuente.reduce((acc, it) => Math.max(acc, Number(it?.id) || 0), 0);
  return fuente
    .map((item, idx) => {
      const b: FondoJson = esObjeto(item) ? item : {};
      let id = idPositivo(b.id, idx + 1);
      if (vistos.has(id)) id = ++maxId;
      vistos.add(id);
      return {
        id,
        url: str(b.url).trim(),
        titulo: (str(b.titulo) || `Fondo ${idx + 1}`).trim().slice(0, 100),
        activo: b.activo !== false,
        orden: Number.isFinite(Number(b.orden)) ? Number(b.orden) : idx + 1
      };
    })
    .sort((a, b) => a.orden - b.orden || a.id - b.id)
    .map((b, i) => ({ ...b, orden: i + 1 }));
}

function fallar(campos: Record<string, string>): void {
  const n = Object.keys(campos).length;
  if (n) throw new ErrorDatos('validacion', n === 1 ? (Object.values(campos)[0] ?? '') : `Revise los ${n} campos marcados.`, campos);
}

const limpiar = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Valida la lista completa de KPIs de un módulo (mismos límites que el panel heredado, más
 * estrictos que firestore.rules). Errores por campo: `kpi.<id>.<campo>`.
 */
export function validarKpis(m: ModuloUi, lista: readonly KpiAdmin[]): KpiAdmin[] {
  if (m === 'portal') throw new ErrorDatos('validacion', 'Los indicadores del portal se editan en «Métricas del portal».');
  if (!esLista(lista) || lista.length === 0) throw new ErrorDatos('validacion', 'Debe permanecer al menos un KPI registrado en el módulo.');
  if (lista.length > 50) throw new ErrorDatos('validacion', 'Un módulo admite como máximo 50 KPI.');
  const permitidos = new Set(AUTOMATICOS_KPI[m].map((a) => a.clave));
  const campos: Record<string, string> = {};
  const ids = new Set<number>();
  const out = lista.map((k, i) => {
    const p = `kpi.${k?.id ?? i}`;
    const id = Number(k?.id);
    if (!Number.isInteger(id) || id <= 0 || id > 100000 || ids.has(id)) campos[`${p}.id`] = 'Identificador de KPI inválido o repetido.';
    ids.add(id);
    const titulo = limpiar(k?.titulo);
    if (titulo.length < 2 || titulo.length > 120) campos[`${p}.titulo`] = 'El título es obligatorio (entre 2 y 120 caracteres).';
    const modoValor = k?.modoValor === 'auto' ? 'auto' : k?.modoValor === 'manual' ? 'manual' : null;
    if (!modoValor) campos[`${p}.modoValor`] = 'El modo de valor debe ser automático o manual.';
    const autoKey = limpiar(k?.autoKey);
    if (modoValor === 'auto' && !permitidos.has(autoKey)) campos[`${p}.autoKey`] = 'Elija una fuente automática de este módulo.';
    const valor = limpiar(k?.valor);
    if (modoValor === 'manual' && (!valor || valor.length > 40)) campos[`${p}.valor`] = 'El valor es obligatorio (máximo 40 caracteres).';
    const sufijo = limpiar(k?.sufijo);
    if (sufijo.length > 12) campos[`${p}.sufijo`] = 'El sufijo admite como máximo 12 caracteres.';
    const descripcion = limpiar(k?.descripcion);
    if (descripcion.length > 240) campos[`${p}.descripcion`] = 'El texto debajo del KPI admite como máximo 240 caracteres.';
    const icono = limpiar(k?.icono);
    if (icono && !iconoValido(icono)) campos[`${p}.icono`] = 'El ícono debe ser una clase de Font Awesome (por ejemplo «fas fa-chart-line»).';
    for (const [campo, t] of [['titulo', titulo], ['valor', valor], ['sufijo', sufijo], ['descripcion', descripcion]] as const) {
      if (tieneMarcadoSimple(t)) campos[`${p}.${campo}`] = 'Solo se admite texto plano (sin etiquetas HTML).';
    }
    const r: KpiAdmin = {
      id, clave: limpiar(k?.clave).slice(0, 60) || `custom_${id}`, modoValor: modoValor ?? 'manual',
      autoKey: modoValor === 'auto' ? autoKey : '', valor: modoValor === 'auto' ? (valor || '0') : valor, sufijo, titulo,
      descripcion, icono: normalizarIcono(icono), activo: k?.activo !== false, orden: i + 1
    };
    if (k?.requiresConfigFlag) r.requiresConfigFlag = limpiar(k.requiresConfigFlag).slice(0, 40);
    return r;
  });
  fallar(campos);
  return out;
}

function tieneMarcadoSimple(t: string): boolean {
  return /<\s*\/?\s*[a-z!][^>]*>|\b(?:javascript|vbscript)\s*:|\bon[a-z]+\s*=/i.test(t);
}

/**
 * Valida la lista de fondos. Una imagen nueva o cambiada debe estar publicada o ser https; las que ya
 * estaban guardadas y no cambian se conservan aunque no estén disponibles (se marcan en la pantalla).
 */
export function validarFondos(lista: readonly FondoAdmin[], anteriores: readonly FondoAdmin[] = []): FondoAdmin[] {
  if (!esLista(lista) || lista.length === 0) throw new ErrorDatos('validacion', 'Debe permanecer al menos una imagen de fondo configurada.');
  if (lista.length > 30) throw new ErrorDatos('validacion', 'Un módulo admite como máximo 30 imágenes de fondo.');
  const previas = new Map(anteriores.map((b) => [b.id, b.url]));
  const campos: Record<string, string> = {};
  const ids = new Set<number>();
  const out = lista.map((b, i) => {
    const p = `fondo.${b?.id ?? i}`;
    const id = Number(b?.id);
    if (!Number.isInteger(id) || id <= 0 || id > 100000 || ids.has(id)) campos[`${p}.id`] = 'Identificador de fondo inválido o repetido.';
    ids.add(id);
    const url = typeof b?.url === 'string' ? b.url.trim() : '';
    const estado = estadoImagen(url);
    const sinCambio = previas.get(id) === url;
    if (estado === 'invalida') campos[`${p}.url`] = 'Elija una imagen del sitio o escriba una dirección https:// válida.';
    else if (estado === 'no-publicada' && !sinCambio) campos[`${p}.url`] = DESCRIPCION_ESTADO_IMAGEN['no-publicada'];
    const titulo = limpiar(b?.titulo);
    if (titulo.length > 100) campos[`${p}.titulo`] = 'El título admite como máximo 100 caracteres.';
    else if (tieneMarcadoSimple(titulo)) campos[`${p}.titulo`] = 'Solo se admite texto plano (sin etiquetas HTML).';
    return { id, url, titulo: titulo || `Fondo ${i + 1}`, activo: b?.activo !== false, orden: i + 1 };
  });
  fallar(campos);
  return out;
}

/** Valida una imagen de sección (nueva o cambiada: debe estar publicada o ser https). */
export function validarImagenSeccion(m: ModuloUi, clave: string, url: unknown, anterior = ''): string {
  if (!SECCIONES_IMAGEN[m].some((s) => s.clave === clave)) throw new ErrorDatos('validacion', 'Esta sección no tiene imagen configurable.');
  const v = typeof url === 'string' ? url.trim() : '';
  const estado = estadoImagen(v);
  if (estado === 'invalida' || (estado === 'no-publicada' && v !== anterior)) {
    const msg = estado === 'invalida' ? 'Elija una imagen del sitio o escriba una dirección https:// válida.' : DESCRIPCION_ESTADO_IMAGEN['no-publicada'];
    throw new ErrorDatos('validacion', msg, { [`seccion.${clave}`]: msg });
  }
  return v;
}

// ---------------------------------------------------------------------------
// Estado para el panel
// ---------------------------------------------------------------------------

export interface EstadoUiModulo {
  modulo: ModuloUi;
  titulo: string;
  /** Módulo de permisos que lo administra. */
  dueno: ClaveModulo;
  kpis: KpiAdmin[];
  fondos: FondoAdmin[];
  /** clave de sección -> URL (solo las secciones de SECCIONES_IMAGEN). */
  imagenesSeccion: Record<string, string>;
  /** true si el módulo no tiene documentos y se muestran los valores por defecto. */
  kpisPorDefecto: boolean;
  fondosPorDefecto: boolean;
  automaticos: readonly { clave: string; etiqueta: string }[];
  version: string;
}

/** Vista de un módulo a partir de sus documentos (moduleView del panel heredado). */
export function estadoUiModulo(m: ModuloUi, kpis: readonly Obj[], fondos: readonly Obj[], imagenes: readonly Obj[]): EstadoUiModulo {
  const cfg = docsAUiConfig(kpis, fondos, imagenes);
  const secciones: Record<string, string> = {};
  const crudo = cfg.sectionImages[m];
  for (const s of SECCIONES_IMAGEN[m]) {
    const v = crudo && typeof crudo === 'object' ? crudo[s.clave] : undefined;
    secciones[s.clave] = typeof v === 'string' && v ? v : s.porDefecto;
  }
  const vista = {
    kpis: m === 'portal' ? [] : normalizarKpis(m, cfg.kpis[m]),
    fondos: normalizarFondos(m, cfg.backgrounds[m]),
    imagenesSeccion: secciones
  };
  return {
    modulo: m, titulo: NOMBRES_MODULO_UI[m], dueno: duenoUi(m), ...vista,
    kpisPorDefecto: m !== 'portal' && !(cfg.kpis[m]?.length), fondosPorDefecto: !(cfg.backgrounds[m]?.length),
    automaticos: AUTOMATICOS_KPI[m],
    version: versionDe({ k: kpis.map(sinMarca), f: fondos.map(sinMarca), s: imagenes.map(sinMarca) })
  };
}

function sinMarca(d: Obj): Obj {
  const resto = { ...d };
  delete resto.updatedAt;
  return resto;
}

/** Documentos deseados de una parte del módulo (uiConfigADocs restringido a ese módulo). */
export function docsDeseadosUi(m: ModuloUi, parte: 'kpis' | 'fondos' | 'secciones', estado: Pick<EstadoUiModulo, 'kpis' | 'fondos' | 'imagenesSeccion'>, correo: string): DocPia[] {
  if (parte === 'kpis') return uiConfigADocs({ kpis: { [m]: estado.kpis }, backgrounds: {}, sectionImages: {} });
  if (parte === 'fondos') return uiConfigADocs({ kpis: {}, backgrounds: { [m]: estado.fondos }, sectionImages: {} });
  return uiConfigADocs({ kpis: {}, backgrounds: {}, sectionImages: { [m]: estado.imagenesSeccion }, updatedBy: correo });
}

// ---------------------------------------------------------------------------
// Parte de AdminData (implementada en ./firebase/ui-config.ts)
// ---------------------------------------------------------------------------

export interface AdminDataUiConfig {
  leerUiModulo(modulo: ModuloUi): Promise<EstadoUiModulo>;
  /** Reemplaza la lista de KPIs del módulo (crear, editar, quitar y reordenar son variantes de esto). */
  guardarKpis(modulo: ModuloUi, kpis: readonly KpiAdmin[], version: string, detalle?: string): Promise<ResultadoEscritura<EstadoUiModulo>>;
  guardarFondos(modulo: ModuloUi, fondos: readonly FondoAdmin[], version: string, detalle?: string): Promise<ResultadoEscritura<EstadoUiModulo>>;
  guardarImagenSeccion(modulo: ModuloUi, seccion: string, url: string, version: string): Promise<ResultadoEscritura<EstadoUiModulo>>;
  /** Restaura los valores por defecto (en el portal, los fondos incluyen la imagen de sección). */
  restaurarUi(modulo: ModuloUi, parte: 'kpis' | 'fondos', version: string): Promise<ResultadoEscritura<EstadoUiModulo>>;
}

// Canales por la Integridad (paquetes `canales` y `canales_settings`): tipos, coerción defensiva y
// lógica pura de la página (normalización de cada registro, conteo de canales, filtros, resumen del
// protocolo CNC). Misma regla que canales-por-la-integridad/index.html.
import { isPlainObject } from './validacion';
import { SECTORES } from './tipos';
import { sinTildes } from './contacto';

export interface CanalInstitucion {
  id: number;
  institucion: string;
  /** Tipo de institución tal como se publicó (Ministerios, Secretarías…). */
  tipo: string;
  /** Canales de denuncia habilitados (calculado: teléfono, correo, formulario, presencial, otro). */
  canales: number;
  telefono: string;
  correo: string;
  formulario: string;
  /** Tipo de comunicación / atención presencial ("Verbal y escrita"). */
  tipocom: string;
  otro: string;
  direccion: string;
  horario: string;
  /** Dirección para los mapas (ubicación o, si falta, dirección). */
  ubicacion: string;
  protocolo: boolean;
}

export interface CanalesSettings {
  showProtocolos: boolean;
  showDashboardCnc: boolean;
}

export const CANALES_SETTINGS_POR_DEFECTO: Readonly<CanalesSettings> = Object.freeze({ showProtocolos: false, showDashboardCnc: false });

function texto(v: unknown, max: number): string {
  if (typeof v === 'string') return v.trim().slice(0, max);
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

const NO_DISPONIBLE = /^(no\s*disponible|n\s*\/\s*a|n\.a\.?|no\s*aplica|no\s*habilitado|sin\s*informaci[oó]n|ninguno|[-–—]+)$/i;

/** true si el valor de un canal está vacío o dice que no está disponible ("N/A", "No aplica", "—"…). */
export function canalNoDisponible(v: unknown): boolean {
  const s = texto(v, 1000);
  return !s || NO_DISPONIBLE.test(s);
}

/** Cantidad de canales habilitados (mismo conteo automático del sitio heredado; mínimo 1). */
export function contarCanales(r: Pick<CanalInstitucion, 'telefono' | 'correo' | 'formulario' | 'tipocom' | 'otro' | 'direccion' | 'ubicacion'>): number {
  let n = 0;
  if (r.telefono) n++;
  if (r.correo) n++;
  if (r.formulario) n++;
  const tc = r.tipocom.toLowerCase();
  const presencial = ['presencial', 'verbal', 'escrita', 'oficina', 'unidad'].some((p) => tc.includes(p));
  if (r.direccion || r.ubicacion || presencial) n++;
  if (r.otro) n++;
  return n === 0 ? 1 : n;
}

function coerceCanal(raw: unknown, i: number): CanalInstitucion | null {
  if (!isPlainObject(raw)) return null;
  const institucion = texto(raw.institucion, 300) || texto(raw.nombre_institucion, 300);
  if (!institucion) return null;
  const enlaces = Array.isArray(raw.enlaces_solicitud) ? raw.enlaces_solicitud : [];
  const direccion = texto(raw.direccion, 600);
  const base = {
    telefono: texto(raw.telefono, 200),
    correo: texto(raw.correo, 300),
    formulario: texto(raw.formulario, 700) || texto(enlaces[0], 700),
    tipocom: texto(raw.tipocom, 250) || (direccion ? 'Atención presencial en Unidad de Acceso a la Información Pública' : ''),
    otro: texto(raw.otro, 600),
    direccion,
    ubicacion: texto(raw.ubicacion, 600) || direccion
  };
  const prot = raw['Protocolo de actuación'] ?? raw.protocolo_actuacion;
  return {
    id: typeof raw.id === 'number' && Number.isFinite(raw.id) ? Math.trunc(raw.id) : i + 1,
    institucion,
    tipo: texto(raw.tipo, 160) || texto(raw.sector, 160),
    canales: contarCanales(base),
    ...base,
    horario: texto(raw.horario, 300) || texto(raw.horario_atencion, 300),
    // Igual que el sitio heredado: sin el campo, cuenta como protocolo salvo que se diga lo contrario.
    protocolo: prot !== undefined ? prot === true : raw.informacion_publica_oficio !== false
  };
}

/** Paquete `canales` (arreglo) -> registros válidos, en el orden publicado. */
export function coerceCanales(raw: unknown): CanalInstitucion[] {
  const lista = Array.isArray(raw) ? raw.slice(0, 2000) : [];
  return lista.map(coerceCanal).filter((x): x is CanalInstitucion => x !== null);
}

/** Paquete `canales_settings` -> banderas de la página (falsas si no hay datos). */
export function coerceCanalesSettings(raw: unknown): CanalesSettings {
  if (!isPlainObject(raw)) return { ...CANALES_SETTINGS_POR_DEFECTO };
  return { showProtocolos: raw.showProtocolos === true, showDashboardCnc: raw.showDashboardCnc === true };
}

const TIPOS_RETIRADOS = ['presidencia', 'entidades descentralizadas', 'entidades descentralizada', 'dependencias temporales'];

/** Opciones del filtro "Tipo institución": el catálogo oficial primero y luego otros tipos publicados. */
export function tiposCanales(lista: readonly CanalInstitucion[]): string[] {
  const deDatos = lista
    .map((i) => {
      const t = i.tipo.trim();
      if (t === 'Gobernaciones') return 'Gobernaciones Departamentales';
      if (TIPOS_RETIRADOS.includes(t.toLowerCase())) return 'Otras dependencias';
      return t;
    })
    .filter((t) => t && !TIPOS_RETIRADOS.includes(t.toLowerCase()));
  const todas = [...new Set<string>([...SECTORES, ...deDatos])];
  const pos = (t: string) => {
    const i = SECTORES.findIndex((c) => c.toLowerCase() === t.toLowerCase());
    return i === -1 ? 999 : i;
  };
  return todas.sort((a, b) => pos(a) - pos(b) || a.localeCompare(b, 'es'));
}

/** Coincidencia de tipo (las gobernaciones y descentralizadas coinciden por contenido). */
export function coincideTipo(filtro: string, tipo: string): boolean {
  const f = filtro.trim().toLowerCase();
  const t = tipo.trim().toLowerCase();
  if (!f) return true;
  return t === f || (f.includes('gobernacion') && t.includes('gobernacion')) || (f.includes('descentralizada') && t.includes('descentralizada'));
}

/** Nombres para el filtro por institución (del tipo elegido, si hay uno), sin repetir y ordenados. */
export function nombresCanales(lista: readonly CanalInstitucion[], tipo = ''): string[] {
  return [...new Set(lista.filter((i) => coincideTipo(tipo, i.tipo)).map((i) => i.institucion))].sort((a, b) => a.localeCompare(b, 'es'));
}

export interface FiltrosCanales {
  tipo: string;
  institucion: string;
  busqueda: string;
}

export const FILTROS_CANALES_VACIOS: Readonly<FiltrosCanales> = Object.freeze({ tipo: '', institucion: '', busqueda: '' });

export function filtrosActivosCanales(f: FiltrosCanales): number {
  return [f.tipo, f.institucion, f.busqueda.trim()].filter(Boolean).length;
}

/** Filtro del listado: tipo, nombre exacto y búsqueda libre (nombre, correo, dirección) sin tildes. */
export function filtrarCanales(lista: readonly CanalInstitucion[], f: FiltrosCanales): CanalInstitucion[] {
  const q = sinTildes(f.busqueda.trim());
  return lista.filter((i) => {
    if (f.tipo && !coincideTipo(f.tipo, i.tipo)) return false;
    if (f.institucion && i.institucion !== f.institucion) return false;
    if (q && !sinTildes(`${i.institucion} ${i.correo} ${i.direccion}`).includes(q)) return false;
    return true;
  });
}

export interface ConteosCanales {
  totalInstituciones: number;
  totalCanales: number;
  totalProtocolos: number;
}

/** Conteos de la cinta y de los contadores (las claves son las `autoKey` del panel). */
export function conteosCanales(lista: readonly CanalInstitucion[]): ConteosCanales {
  return {
    totalInstituciones: lista.length,
    totalCanales: lista.reduce((s, i) => s + i.canales, 0),
    totalProtocolos: lista.filter((i) => i.protocolo).length
  };
}

export interface SectorProtocolo { sector: string; total: number; conProtocolo: number; porcentaje: number }

export interface ResumenProtocolo {
  total: number;
  conProtocolo: number;
  /** Porcentaje entero (0–100). */
  porcentaje: number;
  totalCanales: number;
  porSector: SectorProtocolo[];
}

const GRUPOS_DASHBOARD = ['Ministerios', 'Secretarías', 'Otras dependencias (OND)', 'Gobernaciones'] as const;

function grupoDashboard(tipo: string): string {
  if (!tipo || tipo.includes('Otras')) return 'Otras dependencias (OND)';
  if (tipo.includes('Gobernaciones')) return 'Gobernaciones';
  if (tipo.includes('Ministerios')) return 'Ministerios';
  if (tipo.includes('Secretarías') || tipo.includes('Secretarias')) return 'Secretarías';
  return tipo;
}

/** Resumen del tablero de adopción del protocolo CNC (donut, barras por sector y KPI). */
export function resumenProtocolo(lista: readonly CanalInstitucion[]): ResumenProtocolo {
  const total = lista.length;
  const conProtocolo = lista.filter((i) => i.protocolo).length;
  const mapa = new Map<string, { total: number; conProtocolo: number }>(GRUPOS_DASHBOARD.map((g) => [g, { total: 0, conProtocolo: 0 }]));
  for (const i of lista) {
    const g = grupoDashboard(i.tipo);
    const v = mapa.get(g) ?? { total: 0, conProtocolo: 0 };
    v.total++;
    if (i.protocolo) v.conProtocolo++;
    mapa.set(g, v);
  }
  return {
    total,
    conProtocolo,
    porcentaje: total ? Math.round((conProtocolo / total) * 100) : 0,
    totalCanales: lista.reduce((s, i) => s + (i.canales || 1), 0),
    porSector: [...mapa.entries()]
      .filter(([, v]) => v.total > 0)
      .map(([sector, v]) => ({ sector, ...v, porcentaje: Math.round((v.conProtocolo / v.total) * 100) }))
  };
}

export type FiltroProtocolo = 'todas' | 'emitido' | 'proceso';

/** Tabla del tablero CNC: por estado del protocolo y por institución elegida. */
export function filtrarTablaProtocolo(lista: readonly CanalInstitucion[], estado: FiltroProtocolo, institucion: string): CanalInstitucion[] {
  return lista.filter((i) => {
    if (estado === 'emitido' && !i.protocolo) return false;
    if (estado === 'proceso' && i.protocolo) return false;
    if (institucion && i.institucion !== institucion) return false;
    return true;
  });
}

// Directorio de Acceso al Ejecutivo (paquete `directorio`): tipos, coerción defensiva del paquete y
// la lógica pura de la página (filtros, conteos, enlaces de acceso). Misma forma JSON que produce
// directorioDocAJson (src/admin/directorio.ts) y misma lógica que la página del sitio heredado.
import { isPlainObject } from './validacion';
import { SECTORES } from './tipos';
import { hrefWeb, sinTildes } from './contacto';

export type SectorDirectorio = (typeof SECTORES)[number];

export interface InstitucionDirectorio {
  id: number;
  nombre: string;
  siglas: string;
  /** Tipo de dependencia ya homologado al catálogo (SECTORES). */
  sector: SectorDirectorio;
  correo: string;
  telefono: string;
  direccion: string;
  horario: string;
  solicitudEnLinea: boolean;
  informacionOficio: boolean;
  sitioWeb: string;
  /** Fecha de actualización tal como se publicó ('' si no hay). */
  ultimaActualizacion: string;
  enlacesSolicitud: string[];
  enlacesOficio: string[];
}

function texto(v: unknown, max: number): string {
  if (typeof v === 'string') return v.trim().slice(0, max);
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function enlaces(v: unknown): string[] {
  let lista: string[] = [];
  if (Array.isArray(v)) {
    lista = v.map((x) => (typeof x === 'string' ? x : isPlainObject(x) ? texto(x.url, 800) : '')).map((s) => s.trim());
  } else if (typeof v === 'string') {
    lista = v.split(/[\n,]+/).map((s) => s.trim());
  }
  return lista.filter(Boolean).map((s) => s.slice(0, 800)).slice(0, 20);
}

/** Tipo de dependencia homologado (misma regla que normalizeDirectorioSector del sitio heredado). */
export function normalizarSectorDirectorio(raw: unknown): SectorDirectorio {
  const v = sinTildes(texto(raw, 160));
  if (!v) return 'Otras dependencias';
  if (v.includes('ministerio')) return 'Ministerios';
  if (v.includes('secretar')) return 'Secretarías';
  if (v.includes('gobernacion')) return 'Gobernaciones Departamentales';
  return 'Otras dependencias';
}

function coerceInstitucionDirectorio(raw: unknown, i: number): InstitucionDirectorio | null {
  if (!isPlainObject(raw)) return null;
  const nombre = texto(raw.nombre_institucion, 300);
  if (!nombre) return null;
  const id = typeof raw.id === 'number' && Number.isFinite(raw.id) ? Math.trunc(raw.id) : i + 1;
  return {
    id,
    nombre,
    siglas: texto(raw.siglas, 100),
    sector: normalizarSectorDirectorio(raw.sector),
    correo: texto(raw.correo, 300),
    telefono: texto(raw.telefono, 200),
    direccion: texto(raw.direccion, 600),
    horario: texto(raw.horario_atencion, 300),
    solicitudEnLinea: raw.solicitud_en_linea === true,
    informacionOficio: raw.informacion_publica_oficio === true,
    sitioWeb: texto(raw.sitio_web, 600),
    ultimaActualizacion: texto(raw.ultima_actualizacion, 50),
    enlacesSolicitud: enlaces(raw.enlaces_solicitud),
    enlacesOficio: enlaces(raw.enlaces_oficio)
  };
}

/** Paquete `directorio` (arreglo) -> instituciones válidas, ordenadas por nombre. */
export function coerceDirectorio(raw: unknown): InstitucionDirectorio[] {
  const lista = Array.isArray(raw) ? raw.slice(0, 2000) : [];
  return lista
    .map(coerceInstitucionDirectorio)
    .filter((x): x is InstitucionDirectorio => x !== null)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export interface FiltrosDirectorio {
  sector: string;
  institucion: string;
  busqueda: string;
  solicitud: boolean;
  oficio: boolean;
}

export const FILTROS_DIRECTORIO_VACIOS: Readonly<FiltrosDirectorio> = Object.freeze({
  sector: '', institucion: '', busqueda: '', solicitud: false, oficio: false
});

/** Cantidad de filtros activos (para la insignia y las fichas de filtro). */
export function filtrosActivosDirectorio(f: FiltrosDirectorio): number {
  return [f.sector, f.institucion, f.busqueda.trim()].filter(Boolean).length + Number(f.solicitud) + Number(f.oficio);
}

/** Filtro del directorio: tipo, nombre exacto, disponibilidad y búsqueda libre sin tildes. */
export function filtrarDirectorio(lista: readonly InstitucionDirectorio[], f: FiltrosDirectorio): InstitucionDirectorio[] {
  const q = sinTildes(f.busqueda.trim());
  const sector = f.sector ? normalizarSectorDirectorio(f.sector) : '';
  return lista.filter((i) => {
    if (sector && i.sector !== sector) return false;
    if (f.institucion && i.nombre !== f.institucion) return false;
    if (f.solicitud && !i.solicitudEnLinea) return false;
    if (f.oficio && !i.informacionOficio) return false;
    if (q) {
      const pajar = sinTildes(`${i.nombre} ${i.siglas} ${i.sector} ${i.correo} ${i.direccion}`);
      if (!pajar.includes(q)) return false;
    }
    return true;
  });
}

/** Tipos de dependencia presentes, en el orden del catálogo. */
export function sectoresDirectorio(lista: readonly InstitucionDirectorio[]): SectorDirectorio[] {
  const presentes = new Set(lista.map((i) => i.sector));
  return SECTORES.filter((s) => presentes.has(s));
}

/** Nombres para el filtro por institución (del tipo elegido, si hay uno), sin repetir y ordenados. */
export function nombresDirectorio(lista: readonly InstitucionDirectorio[], sector = ''): string[] {
  const s = sector ? normalizarSectorDirectorio(sector) : '';
  return [...new Set(lista.filter((i) => !s || i.sector === s).map((i) => i.nombre))].sort((a, b) => a.localeCompare(b, 'es'));
}

export interface ConteosDirectorio {
  totalInstituciones: number;
  totalCorreo: number;
  totalTelefono: number;
  totalSolicitud: number;
  totalOficio: number;
}

/** Conteos de la cinta de indicadores y de los contadores (las claves son las `autoKey` del panel). */
export function conteosDirectorio(lista: readonly InstitucionDirectorio[]): ConteosDirectorio {
  return {
    totalInstituciones: lista.length,
    totalCorreo: lista.filter((i) => i.correo.trim() !== '').length,
    totalTelefono: lista.filter((i) => i.telefono.trim() !== '').length,
    totalSolicitud: lista.filter((i) => i.solicitudEnLinea).length,
    totalOficio: lista.filter((i) => i.informacionOficio).length
  };
}

/**
 * Enlaces de acceso (solicitud en línea o información de oficio): los publicados o, si no hay y la
 * institución declara el servicio, el sitio web institucional. Solo enlaces http(s) válidos, máximo 5.
 */
export function enlacesAcceso(publicados: readonly string[], declarado: boolean, sitioWeb: string): string[] {
  let lista = publicados.map(hrefWeb).filter(Boolean);
  if (lista.length === 0 && declarado) {
    const web = hrefWeb(sitioWeb);
    if (web) lista = [web];
  }
  return [...new Set(lista)].slice(0, 5);
}

/** Nombre con siglas, como lo muestra el sitio: "Ministerio de X (MX)". */
export function nombreConSiglas(i: Pick<InstitucionDirectorio, 'nombre' | 'siglas'>): string {
  return i.siglas ? `${i.nombre} (${i.siglas})` : i.nombre;
}

// Validación de lo que escribe un operador, ANTES de convertirlo en documentos de Firestore.
//
// Las longitudes y formatos coinciden con firestore.rules (isValidPia*): así el operador recibe un
// mensaje claro por campo en lugar de un «permiso denegado» genérico de las reglas. Las reglas
// siguen siendo la barrera real; esto es la primera línea.
//
// Principio del proyecto: sin correcciones silenciosas. Un texto más largo que el máximo es un
// error del campo (no se recorta), y un año vacío queda como 0 = «no indicado» (no se inventa).

import { normalizePlate } from '../placa';
import { safeHref } from '../seguridad';
import { CRITERIOS_VEHICULARES } from '../vehiculos';
import { ESTADOS_CRITERIO, MODULOS, type ClaveModulo } from './constantes';
import { ErrorDatos } from './errores';
import type { Rol } from './permisos';

type Campos = Record<string, string>;

/** Texto de un campo: sin caracteres de control, espacios colapsados, sin espacios en los bordes. */
export function limpiarTexto(v: unknown): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  return String(v).replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function texto(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { min = 0, max }: { min?: number; max: number }): string {
  const t = limpiarTexto(valor);
  if (min > 0 && t.length < min) {
    campos[nombre] = min === 1 ? `${etiqueta} es obligatorio.` : `${etiqueta} debe tener al menos ${min} caracteres.`;
  } else if (t.length > max) {
    campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  }
  return t;
}

function fallar(campos: Campos): void {
  const claves = Object.keys(campos);
  if (claves.length) {
    throw new ErrorDatos('validacion', claves.length === 1 ? (campos[claves[0] ?? ''] ?? '') : `Revise los ${claves.length} campos marcados.`, campos);
  }
}

/** URL de un documento de respaldo: vacía, o http(s) absoluta de hasta `max` caracteres. */
function urlDocumento(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { obligatoria = false, max = 700 } = {}): string {
  const t = limpiarTexto(valor);
  if (!t) {
    if (obligatoria) campos[nombre] = `${etiqueta} es obligatoria.`;
    return '';
  }
  const segura = safeHref(t);
  if (!segura || !/^https?:\/\//i.test(segura)) {
    campos[nombre] = `${etiqueta} debe ser una dirección que empiece con http:// o https://.`;
    return '';
  }
  if (t.length > max) campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres.`;
  return t;
}

// ---------------------------------------------------------------------------
// Vehículos
// ---------------------------------------------------------------------------

export interface EntradaVehiculo {
  plate: string;
  plateType?: string;
  department: string;
  tipoInst?: string;
  brand?: string;
  model?: string;
  color?: string;
  year?: string | number;
  authorizedUse?: string;
  vehicleType?: string;
  unidadEjecutora?: string;
}

export interface VehiculoValidado {
  /** Placa canónica (TIPO-123ABC o TIPO-1234). */
  plate: string;
  /** Tipo de placa = prefijo de la placa canónica. */
  plateType: string;
  department: string;
  tipoInst: string;
  brand: string;
  model: string;
  color: string;
  /** 0 = no indicado. */
  year: number;
  authorizedUse: string;
  vehicleType: string;
  unidadEjecutora: string;
}

/**
 * Placa canónica a partir de lo que escribió el operador y del tipo elegido. Acepta «O-123ABC»,
 * «o123abc», la forma de SAT «O0-123ABC», o «123ABC» con el tipo «O». Devuelve '' si no es válida.
 */
export function placaDeEntrada(placa: unknown, tipo: unknown = ''): string {
  const p = limpiarTexto(placa).toUpperCase();
  const t = limpiarTexto(tipo).toUpperCase();
  return normalizePlate(p) || (t ? normalizePlate(`${t}${p}`) : '');
}

export function validarVehiculo(e: EntradaVehiculo, { anioActual = new Date().getFullYear() } = {}): VehiculoValidado {
  const campos: Campos = {};
  const tipo = limpiarTexto(e.plateType).toUpperCase();
  const plate = placaDeEntrada(e.plate, tipo);
  if (!limpiarTexto(e.plate)) {
    campos.plate = 'El número de placa es obligatorio.';
  } else if (!plate) {
    campos.plate = 'La placa no tiene un formato válido. Use TIPO-123ABC (por ejemplo O-123ABC) o el formato antiguo TIPO-1234.';
  }
  const prefijo = plate ? plate.slice(0, plate.indexOf('-')) : '';
  if (plate && tipo && tipo !== prefijo) {
    campos.plateType = `El tipo de placa elegido (${tipo}) no coincide con la placa ${plate}.`;
  }
  const department = texto(campos, 'department', e.department, 'La institución', { min: 2, max: 300 });
  const tipoInst = texto(campos, 'tipoInst', e.tipoInst, 'El tipo de institución', { max: 160 });
  const brand = texto(campos, 'brand', e.brand, 'La marca', { max: 120 });
  const model = texto(campos, 'model', e.model, 'La línea o modelo', { max: 120 });
  const color = texto(campos, 'color', e.color, 'El color', { max: 80 });
  const authorizedUse = texto(campos, 'authorizedUse', e.authorizedUse, 'El uso autorizado', { max: 300 });
  const vehicleType = texto(campos, 'vehicleType', e.vehicleType, 'El tipo de vehículo', { max: 120 });
  const unidadEjecutora = texto(campos, 'unidadEjecutora', e.unidadEjecutora, 'La unidad ejecutora', { max: 300 });

  let year = 0;
  const anioTexto = limpiarTexto(e.year);
  if (anioTexto) {
    const maximo = Math.min(2100, anioActual + 1);
    if (!/^\d{4}$/.test(anioTexto) || Number(anioTexto) < 1900 || Number(anioTexto) > maximo) {
      campos.year = `El año del modelo debe ser un número entre 1900 y ${maximo} (o dejarse vacío si no se conoce).`;
    } else {
      year = Number(anioTexto);
    }
  }
  fallar(campos);
  return { plate, plateType: prefijo, department, tipoInst, brand, model, color, year, authorizedUse, vehicleType, unidadEjecutora };
}

// ---------------------------------------------------------------------------
// Catálogo de instituciones vehiculares
// ---------------------------------------------------------------------------

export type EstadoCriterioEntrada = (typeof ESTADOS_CRITERIO)[number];

export interface EntradaCriterio {
  estado: string;
  docUrl?: string;
  docNombre?: string;
}

export interface EntradaDocumento {
  tipo?: string;
  titulo: string;
  url: string;
}

export interface EntradaInstitucion {
  nombre: string;
  siglas: string;
  sector: string;
  criterios: Record<string, EntradaCriterio>;
  documentosPublicos: EntradaDocumento[];
}

export interface InstitucionValidada {
  nombre: string;
  siglas: string;
  sector: string;
  criterios: Record<string, { estado: EstadoCriterioEntrada; cumple: boolean; docUrl: string; docNombre: string }>;
  documentosPublicos: { tipo: string; titulo: string; url: string }[];
}

export const MAX_DOCUMENTOS_PUBLICOS = 20;

export function validarInstitucion(e: EntradaInstitucion): InstitucionValidada {
  const campos: Campos = {};
  // El nombre es también el id de la institución (firestore.rules: id <= 191 caracteres).
  const nombre = texto(campos, 'nombre', e.nombre, 'El nombre de la institución', { min: 3, max: 191 });
  const siglas = texto(campos, 'siglas', e.siglas, 'Las siglas', { min: 1, max: 100 });
  const sector = texto(campos, 'sector', e.sector, 'El sector', { min: 1, max: 160 });

  const criterios: InstitucionValidada['criterios'] = {};
  for (const clave of CRITERIOS_VEHICULARES) {
    const c = e.criterios?.[clave];
    const estado = limpiarTexto(c?.estado) as EstadoCriterioEntrada;
    if (!(ESTADOS_CRITERIO as readonly string[]).includes(estado)) {
      campos[`criterio_${clave}_estado`] = 'Estado de criterio inválido.';
    }
    const docUrl = urlDocumento(campos, `criterio_${clave}_docUrl`, c?.docUrl, 'La dirección del documento de respaldo');
    const docNombre = texto(campos, `criterio_${clave}_docNombre`, c?.docNombre, 'El nombre del documento', { max: 350 });
    criterios[clave] = { estado, cumple: estado === 'cumple', docUrl, docNombre };
  }

  const lista = Array.isArray(e.documentosPublicos) ? e.documentosPublicos : [];
  if (lista.length > MAX_DOCUMENTOS_PUBLICOS) campos.documentosPublicos = `Se admiten como máximo ${MAX_DOCUMENTOS_PUBLICOS} documentos públicos.`;
  const documentosPublicos = lista.slice(0, MAX_DOCUMENTOS_PUBLICOS).map((d, i) => ({
    tipo: texto(campos, `documento_${i}_tipo`, d.tipo, 'El tipo de documento', { max: 180 }),
    titulo: texto(campos, `documento_${i}_titulo`, d.titulo, 'El título del documento', { min: 1, max: 350 }),
    url: urlDocumento(campos, `documento_${i}_url`, d.url, 'La dirección del documento', { obligatoria: true })
  }));
  fallar(campos);
  return { nombre, siglas, sector, criterios, documentosPublicos };
}

// ---------------------------------------------------------------------------
// Usuarios y contraseñas
// ---------------------------------------------------------------------------

const CORREO_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/** Correo normalizado (minúsculas) o '' si no tiene formato válido (misma regla que el panel heredado). */
export function normalizarCorreo(v: unknown): string {
  const t = limpiarTexto(v).toLowerCase();
  return t.length <= 160 && CORREO_RE.test(t) ? t : '';
}

export const LARGO_MINIMO_CONTRASENA = 12;
export const LARGO_MAXIMO_CONTRASENA = 128;

/**
 * Política de contraseñas del panel (lo que el formulario exige; la política real debe configurarse
 * también en Firebase Authentication > Configuración > Política de contraseñas, ver docs/admin-next.md).
 * Devuelve el mensaje de error o '' si la contraseña es aceptable.
 */
export function problemaContrasena(contrasena: string, { correo = '' } = {}): string {
  if (contrasena.length < LARGO_MINIMO_CONTRASENA) return `La contraseña debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`;
  if (contrasena.length > LARGO_MAXIMO_CONTRASENA) return `La contraseña admite como máximo ${LARGO_MAXIMO_CONTRASENA} caracteres.`;
  if (!/[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(contrasena) || !/\d/.test(contrasena)) return 'La contraseña debe combinar letras y números.';
  const usuario = correo.split('@')[0] ?? '';
  if (usuario.length >= 4 && contrasena.toLowerCase().includes(usuario.toLowerCase())) return 'La contraseña no debe contener el usuario del correo.';
  return '';
}

export interface EntradaUsuarioNuevo {
  email: string;
  nombre: string;
  rol: string;
  modulos: readonly string[];
  contrasena: string;
  confirmacion: string;
}

export interface UsuarioNuevoValidado {
  email: string;
  nombre: string;
  rol: Rol;
  modulos: ClaveModulo[];
  contrasena: string;
}

export function validarModulos(campos: Campos, modulos: readonly string[]): ClaveModulo[] {
  const lista: readonly string[] = Array.isArray(modulos) ? modulos.filter((m): m is string => typeof m === 'string') : [];
  const invalidos = lista.filter((m) => !(MODULOS as readonly string[]).includes(m));
  if (invalidos.length) campos.modulos = `Módulos desconocidos: ${invalidos.join(', ')}.`;
  return [...new Set(lista.filter((m): m is ClaveModulo => (MODULOS as readonly string[]).includes(m)))].slice(0, 30);
}

export function validarRol(campos: Campos, rol: unknown): Rol {
  if (rol !== 'admin' && rol !== 'data_operator') {
    campos.rol = 'Rol inválido.';
    return 'data_operator';
  }
  return rol;
}

export function validarUsuarioNuevo(e: EntradaUsuarioNuevo): UsuarioNuevoValidado {
  const campos: Campos = {};
  const email = normalizarCorreo(e.email);
  if (!email) campos.email = 'Escriba un correo válido (por ejemplo usuario@dominio.gob.gt).';
  const nombre = texto(campos, 'nombre', e.nombre, 'El nombre o dependencia', { min: 2, max: 200 });
  const rol = validarRol(campos, e.rol);
  const modulos = validarModulos(campos, e.modulos);
  const problema = problemaContrasena(e.contrasena, { correo: email });
  if (problema) campos.contrasena = problema;
  else if (e.contrasena !== e.confirmacion) campos.confirmacion = 'La confirmación no coincide con la contraseña.';
  fallar(campos);
  return { email, nombre, rol, modulos, contrasena: e.contrasena };
}

export interface CambiosUsuario {
  nombre?: string;
  rol?: string;
  modulos?: readonly string[];
  estado?: string;
}

export function validarCambiosUsuario(c: CambiosUsuario): { nombre?: string; rol?: Rol; modulos?: ClaveModulo[]; estado?: 'active' | 'inactive' } {
  const campos: Campos = {};
  const out: { nombre?: string; rol?: Rol; modulos?: ClaveModulo[]; estado?: 'active' | 'inactive' } = {};
  if (c.nombre !== undefined) out.nombre = texto(campos, 'nombre', c.nombre, 'El nombre o dependencia', { min: 2, max: 200 });
  if (c.rol !== undefined) out.rol = validarRol(campos, c.rol);
  if (c.modulos !== undefined) out.modulos = validarModulos(campos, c.modulos);
  if (c.estado !== undefined) {
    if (c.estado !== 'active' && c.estado !== 'inactive') campos.estado = 'Estado inválido.';
    else out.estado = c.estado;
  }
  fallar(campos);
  return out;
}

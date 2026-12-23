// Carga de la flota real desde la exportación pública de la base de vehículos
// (`vehiculos_publicos.json`: { generado, instituciones, vehiculos }).
//
// Qué se publica: placa, tipo de placa, institución y su tipo, marca, línea (model), año (si el modelo es un
// año entre 1900 y 2100; si no, 0), color, tipo de vehículo y unidad ejecutora. Las banderas de revisión solo
// se cuentan. Nada se recorta ni se corrige: la fila que no cumple queda fuera y se cuenta con su motivo.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalizePlate } from '@pia/datos';
import {
  COLECCIONES, COLECCION_PUBLICACION_PENDIENTE, CONJUNTO_FLOTA, conjuntosExportacion, contarVehiculosPorInstitucion, docsACatalogo, paqueteADoc,
  vehiculoADoc, type DocPia, type DocVehiculo, type VehiculoJson
} from '@pia/datos/admin';
import type { DocumentData, OperacionesTransaccion } from '@pia/datos/admin/almacen';
import type pg from 'pg';
import { ErrorComando, escribirDocumentos, vaciarContenido } from './contenido';
import { leerColeccion, transaccionConSql } from './documentos';

interface InstitucionExportada { sigla: string; nombre: string }
type VehiculoExportado = Readonly<Record<string, unknown>>;
export interface ExportacionFlota {
  generado: string;
  instituciones: readonly InstitucionExportada[];
  vehiculos: readonly VehiculoExportado[];
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function leerExportacionFlota(json: unknown): ExportacionFlota {
  const forma = 'El archivo no tiene la forma esperada { generado, instituciones, vehiculos } de vehiculos_publicos.json.';
  if (!esObjeto(json) || typeof json.generado !== 'string' || !json.generado) throw new ErrorComando(forma);
  const { generado, instituciones, vehiculos } = json;
  if (!Array.isArray(vehiculos) || !vehiculos.every(esObjeto) || !Array.isArray(instituciones)) throw new ErrorComando(forma);
  if (!instituciones.every((i): i is InstitucionExportada => esObjeto(i) && typeof i.sigla === 'string' && typeof i.nombre === 'string')) throw new ErrorComando(forma);
  if (!vehiculos.length) throw new ErrorComando('El archivo no trae ningún vehículo.');
  return { generado, instituciones, vehiculos };
}

// ---------------------------------------------------------------------------
// Emparejamiento de instituciones: sigla normalizada, luego nombre normalizado. Sin adivinar.
// ---------------------------------------------------------------------------

interface InstitucionCatalogada { docId: string; nombre: string; siglas: string }
interface Pareja {
  exportada: InstitucionExportada;
  /** null = no está en el catálogo del portal: sus vehículos van sin institución vinculada. */
  catalogada: InstitucionCatalogada | null;
  criterio: 'sigla' | 'nombre' | null;
}

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const siglaNormalizada = (s: string) => plano(s).replaceAll(' ', '');

/** Nombre normalizado y, si termina con su propia sigla («… -MAGA-»), también sin ella. */
function variantesNombre(nombre: string, sigla: string): string[] {
  const n = plano(nombre);
  const s = plano(sigla);
  return s && n.endsWith(` ${s}`) ? [n, n.slice(0, -s.length - 1).trim()] : [n];
}

function emparejar(exportadas: readonly InstitucionExportada[], catalogo: readonly InstitucionCatalogada[]): Map<string, Pareja> {
  // null = la sigla o el nombre se repite en el catálogo: no sirve para decidir.
  const porSigla = new Map<string, InstitucionCatalogada | null>();
  const porNombre = new Map<string, InstitucionCatalogada | null>();
  const anotar = (m: typeof porSigla, clave: string, c: InstitucionCatalogada) => {
    if (clave) m.set(clave, m.has(clave) && m.get(clave) !== c ? null : c);
  };
  for (const c of catalogo) {
    anotar(porSigla, siglaNormalizada(c.siglas), c);
    for (const v of variantesNombre(c.nombre, c.siglas)) anotar(porNombre, v, c);
  }
  return new Map(exportadas.map((exportada) => {
    const { sigla, nombre } = exportada;
    const a = porSigla.get(siglaNormalizada(sigla)) ?? null;
    const b = a ?? variantesNombre(nombre, sigla).map((v) => porNombre.get(v)).find((c) => c) ?? null;
    return [sigla, { exportada, catalogada: b, criterio: a ? 'sigla' : b ? 'nombre' : null }];
  }));
}

// ---------------------------------------------------------------------------
// Vehículos
// ---------------------------------------------------------------------------

/** Largos máximos de la tabla pia_vehiculos (migraciones/001). */
const MAXIMOS = {
  fk_institucion_doc_id: 128, plate_type: 40, department: 300, tipo_inst: 160, brand: 120, model: 120, color: 80,
  authorized_use: 300, vehicle_type: 120, unidad_ejecutora: 300, last_update: 60
} as const;

interface FlotaPreparada {
  documentos: DocPia<DocVehiculo>[];
  parejas: Map<string, Pareja>;
  /** Motivo -> filas que quedan fuera. */
  omitidos: Map<string, number>;
  porInstitucion: Map<string, number>;
  porTipo: Map<string, number>;
  banderas: Map<string, number>;
  sinVincular: number;
}

const sumar = (m: Map<string, number>, clave: string) => { m.set(clave, (m.get(clave) ?? 0) + 1); };

/** Documento de una fila, o el motivo por el que queda fuera. */
function aDocumento(v: VehiculoExportado, parejas: ReadonlyMap<string, Pareja>, generado: string): DocPia<DocVehiculo> | string {
  const texto = (campo: string): string | null => {
    const x = v[campo] ?? '';
    return typeof x === 'string' ? x : null;
  };
  const plate = texto('placa');
  if (!plate || normalizePlate(plate) !== plate) return 'placa_no_canonica_en_portal';
  const pareja = parejas.get(texto('institucion_sigla') ?? '');
  if (!pareja) return 'institucion_no_esta_en_la_exportacion';
  const anio = /^\s*\d{4}\s*$/.test(texto('modelo') ?? '') ? Number(v.modelo) : 0;
  const textos = {
    fk_institucion_doc_id: pareja.catalogada?.docId ?? '',
    plate_type: texto('tipo_placa'),
    department: pareja.catalogada?.nombre ?? texto('institucion_nombre'),
    tipo_inst: texto('institucion_tipo'),
    brand: texto('marca'),
    model: texto('linea'),
    color: texto('color'),
    authorized_use: '', // sin fuente todavía
    vehicle_type: texto('tipo_vehiculo'),
    unidad_ejecutora: texto('unidad_ejecutora'),
    last_update: generado
  };
  for (const [k, max] of Object.entries(MAXIMOS) as [keyof typeof MAXIMOS, number][]) {
    if (textos[k] === null) return `no_es_texto_${k}`;
    if (textos[k].length > max) return `excede_longitud_${k}`;
  }
  if (!textos.department) return 'sin_institucion';
  const esperado = { ...textos, plate, year: anio >= 1900 && anio <= 2100 ? anio : 0 };
  const d = vehiculoADoc({
    plate, plateType: textos.plate_type, department: textos.department, tipoInst: textos.tipo_inst, brand: textos.brand,
    model: textos.model, color: textos.color, year: esperado.year, authorizedUse: textos.authorized_use,
    vehicleType: textos.vehicle_type, unidadEjecutora: textos.unidad_ejecutora, lastUpdate: textos.last_update,
    fk_institucion_doc_id: textos.fk_institucion_doc_id
  });
  if (!d) return 'modelo_cambio_placa';
  // vehiculoADoc no debe haber cambiado nada (ni recortado ni normalizado distinto).
  const distinto = (Object.keys(esperado) as (keyof typeof esperado)[]).find((k) => d.data[k] !== esperado[k]);
  return distinto ? `modelo_cambio_${distinto}` : d;
}

function prepararFlota(exportacion: ExportacionFlota, catalogo: readonly InstitucionCatalogada[]): FlotaPreparada {
  const parejas = emparejar(exportacion.instituciones, catalogo);
  const f: FlotaPreparada = {
    documentos: [], parejas, omitidos: new Map(), porInstitucion: new Map(), porTipo: new Map(), banderas: new Map(), sinVincular: 0
  };
  const vistos = new Set<string>();
  for (const v of exportacion.vehiculos) {
    for (const b of Array.isArray(v.banderas) ? v.banderas : []) sumar(f.banderas, String(b));
    const d = aDocumento(v, parejas, exportacion.generado);
    if (typeof d === 'string') { sumar(f.omitidos, d); continue; }
    if (vistos.has(d.id)) { sumar(f.omitidos, 'placa_repetida_en_exportacion'); continue; }
    vistos.add(d.id);
    f.documentos.push(d);
    sumar(f.porInstitucion, String(v.institucion_sigla));
    sumar(f.porTipo, d.data.plate_type);
    if (!d.data.fk_institucion_doc_id) f.sinVincular += 1;
  }
  return f;
}

/** Aparta las filas con caracteres invisibles, según la misma comprobación de la tabla. */
async function apartarInvisibles(sql: Pick<pg.ClientBase, 'query'>, f: FlotaPreparada): Promise<void> {
  const { rows } = await sql.query<{ i: number }>(
    'SELECT i::integer FROM unnest($1::text[]) WITH ORDINALITY AS t(v, i) WHERE NOT pia_sin_invisibles(v)',
    [f.documentos.map((d) => Object.values(d.data).join(' '))]);
  const malos = new Set(rows.map((r) => r.i - 1));
  if (!malos.size) return;
  f.omitidos.set('caracteres_invisibles', malos.size);
  f.documentos = f.documentos.filter((_, i) => !malos.has(i));
}

// ---------------------------------------------------------------------------
// Carga
// ---------------------------------------------------------------------------

/**
 * Regenera el paquete público del catálogo de instituciones con el total de vehículos de cada una (sin la
 * flota) y devuelve la suma de esos totales.
 */
export async function publicarInstituciones(
  t: OperacionesTransaccion, sql: pg.ClientBase, instituciones: readonly DocumentData[], vehiculos: readonly DocumentData[]
): Promise<number> {
  const clave = 'vehiculos_instituciones';
  const catalogInstituciones = docsACatalogo(
    instituciones, await leerColeccion(sql, COLECCIONES.vehiculosCriterios), await leerColeccion(sql, COLECCIONES.vehiculosDocumentos),
    contarVehiculosPorInstitucion(vehiculos));
  escribirDocumentos(t, [paqueteADoc(clave, { catalogInstituciones })]);
  t.borrar(COLECCION_PUBLICACION_PENDIENTE, clave);
  return catalogInstituciones.reduce((n, i) => n + (i.totalVehiculos ?? 0), 0);
}

/**
 * Respaldo de la flota en la forma de «Exportar flota» del panel, más la institución vinculada de cada
 * vehículo: se restaura con `importar-respaldo <archivo> --reemplazar`.
 */
async function respaldarFlota(archivo: string, flota: readonly DocumentData[], instituciones: readonly DocumentData[]): Promise<void> {
  const { flota: vehiculos } = conjuntosExportacion(
    { [COLECCIONES.vehiculos]: flota, [COLECCIONES.vehiculosInstituciones]: instituciones }, [CONJUNTO_FLOTA]) as { flota: VehiculoJson[] };
  const institucionDe = new Map(flota.map((d) => [d.plate, d.fk_institucion_doc_id]));
  const contenido = {
    exportedAt: new Date().toISOString(), exportedBy: 'cargar-vehiculos',
    flota: vehiculos.map((v) => ({ ...v, fk_institucion_doc_id: institucionDe.get(v.plate) }))
  };
  await writeFile(archivo, `${JSON.stringify(contenido, null, 1)}\n`, { mode: 0o600 });
}

export interface ResultadoFlota {
  preparada: FlotaPreparada;
  /** Instituciones del catálogo sin ningún vehículo en la exportación. */
  sinFlota: string[];
  /** Vehículos que había y archivo con su respaldo (null si no había). */
  anteriores: number;
  respaldo: string | null;
  /** Vehículos que quedaron y suma de los totales por institución del paquete público. */
  total: number;
  sumaPaquete: number;
}

/**
 * Carga la flota en UNA transacción: o queda completa, con el paquete público de instituciones al día, o no
 * cambia nada. Sin `reemplazar` agrega y actualiza; con `reemplazar` quita antes todos los vehículos.
 */
export async function cargarFlota(
  pool: pg.Pool, exportacion: ExportacionFlota, { reemplazar, carpetaRespaldo }: { reemplazar: boolean; carpetaRespaldo: string }
): Promise<ResultadoFlota> {
  const archivo = join(carpetaRespaldo, `flota-anterior-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  return transaccionConSql(pool, async (t, sql) => {
    const catalogo = await leerColeccion(sql, COLECCIONES.vehiculosInstituciones);
    if (!catalogo.length) throw new ErrorComando('El catálogo de instituciones vehiculares está vacío: cargue primero el contenido (cargar-semilla o importar-respaldo).');
    const preparada = prepararFlota(exportacion, catalogo as unknown as InstitucionCatalogada[]);
    await apartarInvisibles(sql, preparada);
    if (!preparada.documentos.length) throw new ErrorComando('Ninguna fila del archivo se puede cargar. No se cambió nada.');

    const anterior = await leerColeccion(sql, COLECCIONES.vehiculos);
    // Antes de tocar nada: si el respaldo no se puede escribir, la carga se detiene.
    if (anterior.length) await respaldarFlota(archivo, anterior, catalogo);
    if (reemplazar) await vaciarContenido(sql, [COLECCIONES.vehiculos]);
    escribirDocumentos(t, preparada.documentos);

    const quedan = new Map((reemplazar ? [] : anterior).map((d) => [d.docId, d]));
    for (const d of preparada.documentos) quedan.set(d.id, { ...d.data });
    const sumaPaquete = await publicarInstituciones(t, sql, catalogo, [...quedan.values()]);

    const usadas = new Set([...preparada.parejas.values()].map((p) => p.catalogada?.docId));
    return {
      preparada, anteriores: anterior.length, respaldo: anterior.length ? archivo : null, total: quedan.size,
      sinFlota: catalogo.filter((c) => !usadas.has(c.docId as string)).map((c) => String(c.siglas) || String(c.nombre)),
      sumaPaquete
    };
  });
}

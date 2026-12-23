// Importa el respaldo completo («Exportar todo») y la flota («Exportar flota») que descarga el panel, de esta
// versión o de la de Firebase (packages/datos/src/admin/conjuntos.ts).
import { isDeepStrictEqual } from 'node:util';
import { CLAVES_I18N } from '@pia/datos';
import {
  COLECCIONES, COLECCION_CONTADORES, COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_TEXTOS_I18N,
  CONJUNTOS_EXPORTACION, CONJUNTO_FLOTA, VERSION_ESQUEMA,
  cargarCatalogoTextos, conjuntosADocs, conjuntosExportacion, construirFilas, contarVehiculosPorInstitucion, idiomaDePaquete,
  mapaSobrescrituras, paquetesDeConjuntos, payloadPaqueteTextos, sobrescrituraADoc, usuarioADoc, vehiculoADoc,
  type ConjuntosJson, type PerfilOperador, type SobrescrituraTexto, type VehiculoJson
} from '@pia/datos/admin';
import { serverTimestamp, type OperacionesTransaccion } from '@pia/datos/admin/almacen';
import type pg from 'pg';
import { ErrorComando, contarContenido, escribirDocumentos, vaciarContenido, type DocumentoNuevo } from './contenido';
import { leerColeccion, transaccionConSql } from './documentos';
import { publicarInstituciones } from './flota';

type Datos = Record<string, unknown>;
type Conjuntos = Readonly<Datos>;

/** Lo que trae «Exportar todo» descargado por un administrador. */
const CONJUNTOS_GENERALES = Object.keys(CONJUNTOS_EXPORTACION).filter((n) => n !== CONJUNTO_FLOTA);
const DATOS_DEL_ARCHIVO: ReadonlySet<string> = new Set(['exportedAt', 'exportedBy']);

const esObjeto = (v: unknown): v is Datos => typeof v === 'object' && v !== null && !Array.isArray(v);
const datosDe = (documentos: readonly DocumentoNuevo[], coleccion: string): Datos[] =>
  documentos.filter((d) => d.collection === coleccion).map((d) => d.data as Datos);

/** Une los archivos (el general, el de la flota o los dos) y comprueba que estén completos. */
export function leerRespaldo(archivos: readonly unknown[]): Conjuntos {
  const conjuntos: Datos = {};
  for (const json of archivos) {
    if (!esObjeto(json) || typeof json.exportedAt !== 'string') throw new ErrorComando('El archivo no es un respaldo descargado del panel (no trae «exportedAt»).');
    for (const [nombre, contenido] of Object.entries(json)) {
      if (DATOS_DEL_ARCHIVO.has(nombre)) continue;
      if (!Object.hasOwn(CONJUNTOS_EXPORTACION, nombre)) throw new ErrorComando(`El respaldo trae un conjunto que este programa no conoce: «${nombre}».`);
      if (Object.hasOwn(conjuntos, nombre)) throw new ErrorComando(`Dos archivos traen el mismo conjunto: «${nombre}».`);
      conjuntos[nombre] = contenido;
    }
  }
  if (!Object.keys(conjuntos).length) throw new ErrorComando('El respaldo no trae ningún conjunto.');
  const faltan = CONJUNTOS_GENERALES.filter((n) => !Object.hasOwn(conjuntos, n));
  if (faltan.length && faltan.length < CONJUNTOS_GENERALES.length) {
    throw new ErrorComando(`El respaldo está incompleto: faltan ${faltan.join(', ')}. «Exportar todo» solo lo entrega completo a un administrador.`);
  }
  return conjuntos;
}

// ---------------------------------------------------------------------------
// Conjuntos -> documentos
// ---------------------------------------------------------------------------

/** Los conjuntos de las páginas, con el catálogo de instituciones y sin flota (va aparte). */
function conjuntosDePaginas(c: Conjuntos): ConjuntosJson {
  return { ...c, vehiculos: { catalogInstituciones: esObjeto(c.vehiculos) ? c.vehiculos.catalogInstituciones : [], vehicles: [] } };
}

function documentosDeTextos(textos: readonly SobrescrituraTexto[]): DocumentoNuevo[] {
  return textos.map((s) => {
    const data = sobrescrituraADoc(s, s.actualizadoPor, s.actualizadoEn);
    return { collection: COLECCION_TEXTOS_I18N, id: String(data.docId), data };
  });
}

function documentosDeUsuarios(usuarios: readonly PerfilOperador[]): ReturnType<typeof usuarioADoc>[] {
  return usuarios.map((u) => usuarioADoc(u.uid, {
    email: u.email, displayName: u.nombre, role: u.rol, modules: u.modulos, status: u.estado, operatorIndex: u.indiceOperador
  }));
}

function documentosDeFlota(flota: readonly VehiculoJson[], instituciones: readonly { docId: string }[]): DocumentoNuevo[] {
  const documentos = new Map<string, DocumentoNuevo>();
  for (const v of flota) {
    const d = vehiculoADoc(v, instituciones);
    if (!d) throw new ErrorComando(`La flota trae una placa que no es válida: «${String(v.plate)}». No se cambió nada.`);
    if (documentos.has(d.id)) throw new ErrorComando(`La flota trae dos veces la placa «${String(v.plate)}». No se cambió nada.`);
    documentos.set(d.id, d);
  }
  return [...documentos.values()];
}

/** Paquete de textos de cada idioma o página que tenga ediciones; sin ediciones, el sitio usa sus catálogos. */
async function paquetesDeTextos(textos: readonly SobrescrituraTexto[]): Promise<DocumentoNuevo[]> {
  const catalogoEs = await cargarCatalogoTextos('es');
  const sobrescriturasEs = mapaSobrescrituras(textos, 'es');
  const paquetes: DocumentoNuevo[] = [];
  for (const clave of CLAVES_I18N) {
    const idioma = idiomaDePaquete(clave);
    const sobrescrituras = mapaSobrescrituras(textos, idioma);
    if (!sobrescrituras.size) continue;
    const filas = idioma === 'es' ? undefined
      : construirFilas({ idioma, catalogoEs, catalogoIdioma: await cargarCatalogoTextos(idioma), sobrescrituras, sobrescriturasEs });
    const payload = payloadPaqueteTextos(clave, sobrescrituras.values(), filas);
    const itemCount = Object.values(payload.textos).reduce((n, t) => n + Object.keys(t).length, 0);
    const data = { docId: clave, payload: JSON.stringify(payload), itemCount, schemaVersion: VERSION_ESQUEMA };
    paquetes.push({ collection: COLECCION_PAQUETES, id: clave, data });
  }
  return paquetes;
}

/** Conjuntos del respaldo que, exportados otra vez desde los documentos que se van a guardar, no salen iguales. */
function conjuntosDistintos(respaldo: Conjuntos, documentosDe: (coleccion: string) => readonly Datos[]): string[] {
  // La flota se compara sin la institución vinculada, que solo trae el respaldo de `cargar-vehiculos`, y sin el
  // sector, que no es del vehículo: se calcula con el catálogo de instituciones de cada momento.
  const comparable = (nombre: string, v: unknown): unknown => (nombre === CONJUNTO_FLOTA
    ? new Map((v as Datos[]).map(({ fk_institucion_doc_id: _fk, sector: _sector, ...resto }) => [resto.plate, resto]))
    : v);
  return Object.entries(respaldo).filter(([nombre, original]) => {
    const colecciones = CONJUNTOS_EXPORTACION[nombre]?.[0] ?? [];
    const exportado = conjuntosExportacion(Object.fromEntries(colecciones.map((c) => [c, documentosDe(c)])), [nombre]);
    // Pasa por JSON, como el archivo.
    const { [nombre]: recuperado } = JSON.parse(JSON.stringify(exportado)) as Datos;
    return !isDeepStrictEqual(comparable(nombre, recuperado), comparable(nombre, original));
  }).map(([nombre]) => nombre);
}

// ---------------------------------------------------------------------------
// Importación
// ---------------------------------------------------------------------------

/** Agrega las cuentas que no están aquí, sin contraseña; las que ya estaban (por identidad o por correo) no se tocan. */
async function agregarCuentas(t: OperacionesTransaccion, sql: pg.ClientBase, usuarios: readonly PerfilOperador[]): Promise<{ nuevas: string[]; omitidas: string[] }> {
  const { rows } = await sql.query<{ uid: string; correo: string }>('SELECT uid, correo FROM pia_cuentas');
  const existentes = new Set(rows.flatMap((c) => [c.uid, c.correo]));
  const documentos = documentosDeUsuarios(usuarios);
  const nuevos = documentos.filter((d) => !existentes.has(d.id) && !existentes.has(d.data.email));
  const correos = { nuevas: nuevos.map((d) => d.data.email), omitidas: documentos.filter((d) => !nuevos.includes(d)).map((d) => d.data.email) };
  if (!nuevos.length) return correos;
  for (const d of nuevos) await sql.query('INSERT INTO pia_cuentas (uid, correo) VALUES ($1, $2)', [d.id, d.data.email]);
  escribirDocumentos(t, nuevos);
  // El próximo N.º de operador va después de todos los que hay y los que llegan.
  const contador = await t.leer(COLECCION_CONTADORES, 'usuarios');
  const indices = [...await leerColeccion(sql, COLECCIONES.usersRoles), ...nuevos.map((d) => d.data)].map((d) => d.operator_index as number);
  const siguiente = Math.max(Number(contador?.siguiente_operador ?? 1), ...indices.map((i) => i + 1));
  t.escribir(COLECCION_CONTADORES, 'usuarios', { docId: 'usuarios', siguiente_operador: siguiente, updatedAt: serverTimestamp() });
  return correos;
}

export interface ResultadoRespaldo {
  /** Documentos guardados por colección (sin cuentas ni paquetes públicos). */
  importados: Map<string, number>;
  /** Correos de las cuentas creadas (sin contraseña) y de las que ya existían aquí y se dejaron como estaban. */
  cuentas: { nuevas: string[]; omitidas: string[] };
  /** Vehículos cuya institución no está en el catálogo. */
  vehiculosSinVincular: number;
  /** Conjuntos que la conversión no conservó idénticos (debería estar vacío). */
  distintos: string[];
}

/**
 * Importa el respaldo en una transacción: todo o nada. Reemplaza las colecciones que trae y vuelve a armar los
 * paquetes públicos. Las cuentas que ya existen no se tocan; las nuevas quedan sin contraseña hasta que un
 * administrador les envíe su enlace. El archivo del panel no trae la bitácora, las visitas ni quién editó por
 * última vez las imágenes de sección y la guía multilingüe: para una copia íntegra de esta base, pg_dump.
 */
export async function importarRespaldo(pool: pg.Pool, respaldo: Conjuntos, { reemplazar = false } = {}): Promise<ResultadoRespaldo> {
  const conFlota = Object.hasOwn(respaldo, CONJUNTO_FLOTA);
  const general = Object.keys(respaldo).length > (conFlota ? 1 : 0);
  const lista = (nombre: string): unknown[] => {
    const v = respaldo[nombre];
    if (!Array.isArray(v)) throw new ErrorComando(`El conjunto «${nombre}» del respaldo no es una lista.`);
    return v;
  };
  const textos = general ? lista('textosI18n') as SobrescrituraTexto[] : [];
  const usuarios = general ? lista('usuarios') as PerfilOperador[] : [];
  const paginas = general ? [...conjuntosADocs(conjuntosDePaginas(respaldo)), ...documentosDeTextos(textos)] : [];
  const paquetesI18n = await paquetesDeTextos(textos);
  const destinos = Object.entries(CONJUNTOS_EXPORTACION)
    .filter(([n]) => n !== CONJUNTO_FLOTA && n !== 'usuarios' && general)
    .flatMap(([, [colecciones]]) => colecciones)
    .concat(conFlota ? [COLECCIONES.vehiculos] : []);

  return transaccionConSql(pool, async (t, sql) => {
    const actual = await contarContenido(sql, destinos);
    if (actual.size && !reemplazar) {
      throw new ErrorComando(`La base ya tiene contenido (${[...actual].map(([c, n]) => `${c}: ${n}`).join(', ')}). No se cambió nada. Para reemplazarlo por el del respaldo, agregue --reemplazar.`);
    }

    const instituciones = general ? datosDe(paginas, COLECCIONES.vehiculosInstituciones) : await leerColeccion(sql, COLECCIONES.vehiculosInstituciones);
    const flota = conFlota ? documentosDeFlota(lista(CONJUNTO_FLOTA) as VehiculoJson[], instituciones as unknown as { docId: string }[]) : [];
    const vehiculos = conFlota ? datosDe(flota, COLECCIONES.vehiculos) : await leerColeccion(sql, COLECCIONES.vehiculos);
    const conocidas = new Set(['', ...instituciones.map((i) => i.docId)]);
    const huerfanos = vehiculos.filter((v) => !conocidas.has(v.fk_institucion_doc_id)).length;
    if (huerfanos) {
      throw new ErrorComando(`${huerfanos} vehículos ${conFlota ? 'del respaldo' : 'que ya están en la base'} dependen de instituciones que no están en el catálogo. ` +
        `Importe juntos el respaldo general y el de la flota. No se cambió nada.`);
    }

    await vaciarContenido(sql, destinos);
    const documentos = [...paginas, ...flota];
    escribirDocumentos(t, documentos);

    if (general) {
      await vaciarContenido(sql, [COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE]);
      const vehicleCounts = contarVehiculosPorInstitucion(vehiculos);
      escribirDocumentos(t, [...paquetesDeConjuntos({ ...conjuntosDePaginas(respaldo), vehicleCounts }), ...paquetesI18n]);
    } else {
      await publicarInstituciones(t, sql, instituciones, vehiculos);
    }

    const importados = new Map<string, number>();
    for (const d of documentos) importados.set(d.collection, (importados.get(d.collection) ?? 0) + 1);
    const guardados = [...documentos, ...documentosDeUsuarios(usuarios)];
    return {
      importados,
      cuentas: await agregarCuentas(t, sql, usuarios),
      vehiculosSinVincular: conFlota ? vehiculos.filter((v) => !v.fk_institucion_doc_id).length : 0,
      distintos: conjuntosDistintos(respaldo, (c) => (c === COLECCIONES.vehiculosInstituciones ? instituciones : datosDe(guardados, c)))
    };
  });
}

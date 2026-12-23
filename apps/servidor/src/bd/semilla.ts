// Contenido inicial: los JSON de scripts/firebase/datos-iniciales (junto al programa compilado, semilla/).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { conjuntosADocs, paquetesDeConjuntos, type ConjuntosJson } from '@pia/datos/admin';
import type pg from 'pg';
import { COLECCIONES_CONTENIDO, ErrorComando, contarContenido, escribirDocumentos, vaciarContenido, type DocumentoNuevo } from './contenido';
import { transaccionConSql } from './documentos';
import { carpetaRecurso } from './recursos';

/**
 * Archivo de cada conjunto. El asistente Lupita no existe en esta versión: sus dos archivos no se cargan.
 * `vehiculos-demo.json` trae placas FICTICIAS: `cargar-vehiculos --reemplazar` las cambia por la flota real.
 */
const ARCHIVOS = {
  canales: 'canales', directorio: 'directorio', tableros: 'tableros', riesgo: 'riesgo', vehiculos: 'vehiculos-demo',
  portal: 'portal', pagesVisibility: 'pages_visibility', canalesSettings: 'canales_settings', uiConfig: 'modules_ui_config',
  multilingual: 'multilingual_guide'
} as const satisfies Partial<Record<keyof ConjuntosJson, string>>;
const ARCHIVOS_TEXTOS = {
  portal: 'portal_texts', directorio: 'module_texts_directorio', tableros: 'module_texts_tableros',
  canales: 'module_texts_canales', riesgo: 'module_texts_riesgo'
} as const;

/** Lee todos los conjuntos; si falta un archivo o no es JSON, falla (una carga a medias no se nota). */
export async function leerSemilla(carpeta: string = carpetaRecurso('semilla')): Promise<ConjuntosJson> {
  const leer = async (archivos: Readonly<Record<string, string>>): Promise<Record<string, unknown>> =>
    Object.fromEntries(await Promise.all(Object.entries(archivos).map(async ([conjunto, archivo]) =>
      [conjunto, JSON.parse(await readFile(join(carpeta, `${archivo}.json`), 'utf8')) as unknown] as const)));
  return { ...await leer(ARCHIVOS), texts: await leer(ARCHIVOS_TEXTOS) } as ConjuntosJson;
}

/** Documentos de las colecciones y paquetes públicos ya armados. */
export function documentosDeSemilla(semilla: ConjuntosJson): DocumentoNuevo[] {
  return [...conjuntosADocs(semilla), ...paquetesDeConjuntos(semilla)];
}

/** Carga la semilla en una transacción y devuelve cuántos documentos quedaron por colección. */
export async function cargarSemilla(pool: pg.Pool, { reemplazar = false } = {}): Promise<Map<string, number>> {
  const documentos = documentosDeSemilla(await leerSemilla());
  await transaccionConSql(pool, async (t, sql) => {
    const actual = await contarContenido(sql, COLECCIONES_CONTENIDO);
    if (actual.size && !reemplazar) {
      throw new ErrorComando(`La base ya tiene contenido (${[...actual].map(([c, n]) => `${c}: ${n}`).join(', ')}). No se cambió nada. ` +
        'Para borrarlo TODO, también la flota de vehículos y los textos editados, y volver al contenido inicial, agregue --reemplazar.');
    }
    if (actual.size) await vaciarContenido(sql, COLECCIONES_CONTENIDO);
    escribirDocumentos(t, documentos);
  });
  return contarContenido(pool, COLECCIONES_CONTENIDO);
}

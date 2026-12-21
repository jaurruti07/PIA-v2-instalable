// Exportación e importación de TODOS los textos del sitio en Excel (.xlsx).
//
// Formato (una hoja de instrucciones + una hoja por espacio/página, para que el traductor trabaje
// página por página; encabezado fijo, columnas con ancho y texto ajustado):
//   Espacio | Clave | Contexto | Español (es) | <Idioma> (<código>) | Estado (<código>) | …
// - «Español» es el texto vigente (edición del panel o catálogo). Es REFERENCIA: en la importación sus
//   cambios se ignoran (se avisan en la vista previa); el español se edita en el panel.
// - Cada idioma: su traducción propia (vacía si el texto se ve en español) y su estado. Un borrador
//   automático NUNCA pasa a «Revisado» por importarse: sigue en borrador salvo que la columna Estado
//   diga «Revisado» (lo marca quien revisó; así también se puede dar por revisado un texto sin cambiarlo).
// - Textos sin marcadores: tal como se ven (los saltillos se escriben con un solo apóstrofo; el
//   panel los convierte para ICU). Textos con marcadores {x}: en ICU, y se validan al importar.
//
// Seguridad de la importación: tamaño del archivo y del contenido descomprimido, filas y columnas
// máximas, sin fórmulas (read-excel-file nunca las evalúa: devuelve el valor guardado; además se
// rechazan textos que empiezan con = + - @ tabulador o retorno), claves en mapas sin prototipo,
// validación completa ANTES de escribir, vista previa y aplicación solo al confirmar.
// Las bibliotecas (write-excel-file, read-excel-file, fflate) se cargan bajo demanda.

import {
  ESPACIOS_TEXTOS, IDIOMAS_TEXTOS, aValorEditable, aValorGuardado, esEspacioTextos, esIdiomaTextos,
  problemaMarcadores, type EspacioTextos, type IdiomaTextos
} from '../textos-i18n';
import { construirCsv } from './utilidades';
import {
  problemaTexto, ETIQUETAS_ESTADO, NOMBRES_ESPACIO, ajustarEspacios, NOMBRES_IDIOMA_TEXTOS, espanolVisible, idFila, textoEditable,
  type CambioTraduccion, type EstadoTexto, type FilaTexto
} from './traducciones';

export const LIMITES_IMPORTACION = Object.freeze({
  bytes: 5 * 1024 * 1024,
  bytesDescomprimidos: 60 * 1024 * 1024,
  filas: 10_000,
  columnas: 40,
  hojas: 20
});

const HOJA_INSTRUCCIONES = 'Instrucciones';
const INICIO_FORMULA = /^[=+\-@\t\r]/;

export interface CeldaExcel { value: string; type: StringConstructor; wrap?: boolean; fontWeight?: 'bold'; backgroundColor?: string }
export interface HojaExcel {
  sheet: string;
  data: CeldaExcel[][];
  columns: { width: number }[];
  stickyRowsCount: number;
  stickyColumnsCount: number;
}

const celda = (value: string, extra: Partial<CeldaExcel> = {}): CeldaExcel => ({ value, type: String, ...extra });

/** Nombre de hoja válido en Excel (31 caracteres, sin []:*?/\). */
function nombreHoja(espacio: EspacioTextos): string {
  return `${NOMBRES_ESPACIO[espacio]} (${espacio})`.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31);
}

/**
 * Hojas del libro. `filas` = filas de cada idioma (construirFilas); el español es obligatorio. Todas
 * las celdas son de tipo texto: un valor que empieza con «=» queda como texto, nunca como fórmula.
 */
export function hojasExportacion(filas: Partial<Record<IdiomaTextos, readonly FilaTexto[]>>, fecha = new Date()): HojaExcel[] {
  const es = filas.es;
  if (!es) throw new Error('Falta el español.');
  const idiomas = IDIOMAS_TEXTOS.filter((i) => i !== 'es' && filas[i]);
  const porIdioma = new Map(idiomas.map((i) => [i, new Map((filas[i] ?? []).map((f) => [idFila(f.espacio, f.clave), f]))]));
  const encabezado = [
    celda('Espacio', { fontWeight: 'bold' }), celda('Clave', { fontWeight: 'bold' }), celda('Contexto', { fontWeight: 'bold' }),
    celda('Español (es)', { fontWeight: 'bold' }),
    ...idiomas.flatMap((i) => [celda(`${NOMBRES_IDIOMA_TEXTOS[i]} (${i})`, { fontWeight: 'bold' }), celda(`Estado (${i})`, { fontWeight: 'bold' })])
  ];
  const columns = [{ width: 12 }, { width: 34 }, { width: 36 }, { width: 50 }, ...idiomas.flatMap(() => [{ width: 50 }, { width: 18 }])];
  const hojas: HojaExcel[] = [{
    sheet: HOJA_INSTRUCCIONES,
    columns: [{ width: 110 }],
    stickyRowsCount: 0,
    stickyColumnsCount: 0,
    data: [
      [celda('Textos del Portal de Integridad Activa', { fontWeight: 'bold' })],
      [celda(`Exportado el ${fecha.toISOString().slice(0, 16).replace('T', ' ')} UTC. Idiomas: ${['es', ...idiomas].join(', ')}.`)],
      [celda('1. Cada hoja es una página o parte del sitio. No cambie las columnas Espacio ni Clave, ni los encabezados.', { wrap: true })],
      [celda('2. Escriba la traducción en la columna del idioma. Una celda vacía no cambia nada (para volver al texto original use «Restaurar» en el panel).', { wrap: true })],
      [celda('3. La columna Español es de referencia: si la cambia, la importación lo ignora (el español se edita en el panel).', { wrap: true })],
      [celda("4. Saltillo: escriba las palabras como siempre (Je', Ja'). Si el texto español tiene marcadores entre llaves, como {total}, cópielos tal cual y no los traduzca; un apóstrofo pegado a una llave se escribe doble: Je'' {total}.", { wrap: true })],
      [celda('5. Columna Estado: si dice «Borrador automático», el texto importado sigue en borrador (sin revisar por un hablante). Escriba «Revisado» cuando un hablante lo haya revisado: así queda revisado, aunque no cambie el texto. Lo demás que se importa queda «Revisado».', { wrap: true })],
      [celda('6. En el panel: Textos e idiomas → Importar Excel. Verá una vista previa (nuevos, cambiados, sin cambio, rechazados) antes de aplicar.', { wrap: true })]
    ]
  }];
  for (const espacio of ESPACIOS_TEXTOS) {
    const propias = es.filter((f) => f.espacio === espacio);
    if (!propias.length) continue;
    const data: CeldaExcel[][] = [encabezado];
    for (const f of propias) {
      const fila = [celda(f.espacio), celda(f.clave), celda(f.contexto, { wrap: true }), celda(espanolVisible(f), { wrap: true })];
      for (const i of idiomas) {
        const t = porIdioma.get(i)?.get(idFila(f.espacio, f.clave));
        fila.push(celda(t && t.estado !== 'faltante' && t.estado !== 'no_traducir' ? textoEditable(t) : '', { wrap: true }));
        fila.push(celda(t ? ETIQUETAS_ESTADO[t.estado] : ''));
      }
      data.push(fila);
    }
    hojas.push({ sheet: nombreHoja(espacio), data, columns, stickyRowsCount: 1, stickyColumnsCount: 2 });
  }
  return hojas;
}

/** Escribe el libro (.xlsx) y devuelve sus bytes. */
export async function escribirExcelTextos(hojas: readonly HojaExcel[]): Promise<Blob> {
  const { default: writeExcelFile } = await import('write-excel-file/universal-single-thread');
  return writeExcelFile(hojas.map((h) => ({ ...h, data: h.data as never })) as never, { fontFamily: 'Calibri', fontSize: 11 }).toBlob();
}

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

export interface HojaLeida { hoja: string; filas: unknown[][] }

export class ErrorArchivo extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorArchivo';
  }
}

/** Lee el .xlsx con límites (tamaño, descompresión, hojas). Nunca evalúa fórmulas ni macros. */
export async function leerExcelTextos(archivo: ArrayBuffer | Uint8Array): Promise<HojaLeida[]> {
  const bytes = archivo instanceof Uint8Array ? archivo : new Uint8Array(archivo);
  if (bytes.byteLength > LIMITES_IMPORTACION.bytes) throw new ErrorArchivo(`El archivo supera ${LIMITES_IMPORTACION.bytes / 1024 / 1024} MB.`);
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new ErrorArchivo('No es un archivo .xlsx (Excel 2007 o posterior). Guárdelo como «Libro de Excel (.xlsx)».');
  // Bomba de descompresión: se suman los tamaños declarados sin descomprimir nada.
  const { unzipSync } = await import('fflate');
  let total = 0;
  let macros = false;
  try {
    unzipSync(bytes, {
      filter(f) {
        total += f.originalSize;
        if (/vbaProject\.bin$/i.test(f.name)) macros = true;
        return false;
      }
    });
  } catch {
    throw new ErrorArchivo('El archivo está dañado o no es un .xlsx.');
  }
  if (total > LIMITES_IMPORTACION.bytesDescomprimidos) throw new ErrorArchivo('El contenido del archivo es demasiado grande.');
  if (macros) throw new ErrorArchivo('El archivo contiene macros. Guárdelo como «Libro de Excel (.xlsx)» sin macros.');
  const { default: readExcelFile } = await import('read-excel-file/universal-single-thread');
  let hojas: { sheet: string; data: unknown[][] }[];
  try {
    hojas = await readExcelFile(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, { trim: false });
  } catch {
    throw new ErrorArchivo('No se pudo leer el archivo como Excel (.xlsx).');
  }
  if (hojas.length > LIMITES_IMPORTACION.hojas) throw new ErrorArchivo(`El archivo tiene más de ${LIMITES_IMPORTACION.hojas} hojas.`);
  return hojas.map((h) => ({ hoja: String(h.sheet).slice(0, 64), filas: h.data }));
}

// ---------------------------------------------------------------------------
// Análisis (vista previa)
// ---------------------------------------------------------------------------

export interface Rechazo { hoja: string; fila: number; espacio: string; clave: string; idioma: string; motivo: string }

export interface ResumenIdiomaImportacion { nuevos: number; cambiados: number; sinCambio: number; rechazados: number }

export interface CambioPrevisto extends CambioTraduccion {
  hoja: string;
  fila: number;
  tipo: 'nuevo' | 'cambiado';
  /** Valor anterior visible ('' si no había traducción propia). */
  anterior: string;
  /** Valor nuevo visible. */
  nuevo: string;
}

export interface VistaPreviaImportacion {
  idiomas: IdiomaTextos[];
  porIdioma: Partial<Record<IdiomaTextos, ResumenIdiomaImportacion>>;
  cambios: CambioPrevisto[];
  rechazados: Rechazo[];
  /** Filas cuyo español difiere del vigente (se ignoró; las traducciones quedan «desactualizadas» si aplica). */
  espanolIgnorado: number;
  /** Mensajes generales (columnas desconocidas, hojas ignoradas). */
  avisos: string[];
}

export interface ContextoImportacion {
  /** Filas vigentes de cada idioma (incluido el español). */
  filas: Partial<Record<IdiomaTextos, readonly FilaTexto[]>>;
  /** ¿Puede el operador escribir (idioma, espacio)? */
  puedeEditar(idioma: IdiomaTextos, espacio: EspacioTextos): boolean;
}

function textoCelda(v: unknown): string | null {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null; // fechas, booleanos, objetos: no son textos
}

/** Analiza el libro contra el estado vigente, SIN escribir nada. */
export function analizarImportacion(hojas: readonly HojaLeida[], ctx: ContextoImportacion): VistaPreviaImportacion {
  const vista: VistaPreviaImportacion = { idiomas: [], porIdioma: {}, cambios: [], rechazados: [], espanolIgnorado: 0, avisos: [] };
  const es = ctx.filas.es;
  if (!es) throw new Error('Falta el español vigente.');
  const filasEs = new Map(es.map((f) => [idFila(f.espacio, f.clave), f]));
  const filasIdioma = new Map<IdiomaTextos, Map<string, FilaTexto>>();
  const vistos = new Map<string, string>(); // idioma|espacio|clave -> "hoja fila"
  let totalFilas = 0;

  const resumen = (i: IdiomaTextos) => (vista.porIdioma[i] ??= { nuevos: 0, cambiados: 0, sinCambio: 0, rechazados: 0 });
  const rechazar = (r: Rechazo) => {
    vista.rechazados.push(r);
    if (esIdiomaTextos(r.idioma)) resumen(r.idioma).rechazados += 1;
  };

  for (const h of hojas) {
    if (h.hoja === HOJA_INSTRUCCIONES) continue;
    const [cab, ...cuerpo] = h.filas;
    if (!cab) continue;
    const nombres = cab.map((c) => (typeof c === 'string' ? c.trim() : ''));
    if (nombres.length > LIMITES_IMPORTACION.columnas) throw new ErrorArchivo(`La hoja «${h.hoja}» tiene más de ${LIMITES_IMPORTACION.columnas} columnas.`);
    const iEspacio = nombres.indexOf('Espacio');
    const iClave = nombres.indexOf('Clave');
    const iEs = nombres.findIndex((n) => n.endsWith("(es)"));
    if (iEspacio < 0 || iClave < 0) {
      vista.avisos.push(`Hoja «${h.hoja}» ignorada: no tiene las columnas Espacio y Clave.`);
      continue;
    }
    const columnasIdioma: { i: number; idioma: IdiomaTextos }[] = [];
    nombres.forEach((n, i) => {
      const m = /\(([a-z]{2,3})\)$/.exec(n);
      if (!m || n.startsWith('Estado') || i === iEs) return;
      const codigo = m[1] ?? '';
      if (!esIdiomaTextos(codigo) || codigo === 'es') {
        vista.avisos.push(`Hoja «${h.hoja}»: la columna «${n}» no es un idioma del sitio y se ignoró.`);
        return;
      }
      if (columnasIdioma.some((c) => c.idioma === codigo)) {
        vista.avisos.push(`Hoja «${h.hoja}»: la columna del idioma ${codigo} está repetida; se usa la primera.`);
        return;
      }
      columnasIdioma.push({ i, idioma: codigo });
    });
    for (const { idioma } of columnasIdioma) if (!vista.idiomas.includes(idioma)) vista.idiomas.push(idioma);
    const iEstado = new Map(columnasIdioma.map(({ idioma }) => [idioma, nombres.indexOf(`Estado (${idioma})`)]));

    cuerpo.forEach((celdas, n) => {
      const numero = n + 2;
      totalFilas += 1;
      if (totalFilas > LIMITES_IMPORTACION.filas) throw new ErrorArchivo(`El archivo tiene más de ${LIMITES_IMPORTACION.filas} filas.`);
      const espacio = (textoCelda(celdas[iEspacio]) ?? '').trim();
      const clave = (textoCelda(celdas[iClave]) ?? '').trim();
      if (!espacio && !clave && celdas.every((c) => textoCelda(c) === '')) return; // fila vacía
      const base = { hoja: h.hoja, fila: numero, espacio: espacio.slice(0, 40), clave: clave.slice(0, 160) };
      const fEs = esEspacioTextos(espacio) ? filasEs.get(idFila(espacio, clave)) : undefined;
      if (!fEs || !esEspacioTextos(espacio)) {
        for (const { idioma } of columnasIdioma) {
          if ((textoCelda(celdas[columnasIdioma.find((c) => c.idioma === idioma)?.i ?? -1]) ?? '').trim()) {
            rechazar({ ...base, idioma, motivo: 'Espacio o clave desconocidos: el sitio no tiene este texto.' });
          }
        }
        return;
      }
      const esArchivo = iEs >= 0 ? textoCelda(celdas[iEs]) : null;
      const esVigenteVisible = espanolVisible(fEs);
      const espanolDistinto = esArchivo !== null && esArchivo.trim() !== '' && esArchivo.trim() !== esVigenteVisible.trim();
      // (se compara sin espacios de los extremos: Excel y los traductores los pierden a menudo)
      if (espanolDistinto) vista.espanolIgnorado += 1;
      // Huella del español que vio el traductor: si el español cambió desde la exportación, la
      // traducción importada queda «desactualizada» (se avisa con espanolIgnorado).
      const esReferencia = espanolDistinto ? aValorGuardado(fEs.esCatalogo, ajustarEspacios(fEs.esCatalogo, esArchivo)) : fEs.esVigente;

      for (const { i, idioma } of columnasIdioma) {
        const crudo = textoCelda(celdas[i]);
        const r = { ...base, idioma };
        if (crudo === null) { rechazar({ ...r, motivo: 'La celda no es texto (fecha, casilla o error).' }); continue; }
        const escrito = ajustarEspacios(fEs.esCatalogo, crudo);
        if (!escrito) continue;
        const id = `${idioma}|${espacio}|${clave}`;
        const previo = vistos.get(id);
        if (previo) { rechazar({ ...r, motivo: `Texto duplicado (ya aparece en ${previo}).` }); continue; }
        vistos.set(id, `«${h.hoja}» fila ${numero}`);
        if (INICIO_FORMULA.test(escrito) && !INICIO_FORMULA.test(textoEditable({ esCatalogo: fEs.esCatalogo, propio: fEs.esVigente }))) {
          rechazar({ ...r, motivo: 'Empieza con =, +, -, @ o un tabulador: parece una fórmula y no se acepta.' });
          continue;
        }
        if (!ctx.puedeEditar(idioma, espacio)) { rechazar({ ...r, motivo: 'Su cuenta no tiene permiso para este idioma o esta página.' }); continue; }
        const valor = aValorGuardado(fEs.esCatalogo, escrito);
        const problema = problemaMarcadores(fEs.esVigente, valor) || problemaTexto(valor);
        if (problema) { rechazar({ ...r, motivo: problema }); continue; }
        let mapa = filasIdioma.get(idioma);
        if (!mapa) {
          mapa = new Map((ctx.filas[idioma] ?? []).map((f) => [idFila(f.espacio, f.clave), f]));
          filasIdioma.set(idioma, mapa);
        }
        const actual = mapa.get(idFila(espacio, clave));
        if (!actual) { rechazar({ ...r, motivo: 'No se cargaron los textos vigentes de este idioma.' }); continue; }
        const anteriorVisible = actual.estado === 'faltante' || actual.estado === 'no_traducir' ? '' : textoEditable(actual);
        const estado = estadoImportado(iEstado.get(idioma), celdas, actual.estado);
        const mismoTexto = anteriorVisible === aValorEditable(fEs.esCatalogo, valor);
        // Mismo texto: solo cuenta si un borrador se marca «Revisado» en la hoja.
        if (mismoTexto && !(actual.estado === 'borrador' && estado === 'revisado')) { resumen(idioma).sinCambio += 1; continue; }
        const tipo = actual.sobrescritura ? 'cambiado' : 'nuevo';
        resumen(idioma)[tipo === 'nuevo' ? 'nuevos' : 'cambiados'] += 1;
        vista.cambios.push({
          idioma, espacio, clave, valor, estado, esReferencia, version: actual.version,
          hoja: h.hoja, fila: numero, tipo, anterior: anteriorVisible, nuevo: aValorEditable(fEs.esCatalogo, valor)
        });
      }
    });
  }
  return vista;
}

/** Informe de errores (CSV protegido contra fórmulas) para descargar. */
export function informeRechazos(vista: VistaPreviaImportacion): string {
  return construirCsv(
    vista.rechazados.map((r) => [r.hoja, r.fila, r.idioma, r.espacio, r.clave, r.motivo]),
    ['Hoja', 'Fila', 'Idioma', 'Espacio', 'Clave', 'Motivo']
  );
}

/**
 * Estado con que se importa una traducción: «borrador» si la hoja dice «Borrador automático» (o no trae
 * la columna Estado / la deja vacía y el texto vigente es un borrador); «revisado» en lo demás.
 */
function estadoImportado(indice: number | undefined, celdas: readonly unknown[], actual: EstadoTexto): 'revisado' | 'borrador' {
  const enHoja = indice !== undefined && indice >= 0 ? (textoCelda(celdas[indice]) ?? '').trim().toLowerCase() : '';
  if (enHoja === ETIQUETAS_ESTADO.revisado.toLowerCase()) return 'revisado';
  if (enHoja === ETIQUETAS_ESTADO.borrador.toLowerCase()) return 'borrador';
  return actual === 'borrador' && !enHoja ? 'borrador' : 'revisado';
}

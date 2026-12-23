// «Textos e idiomas»: pia_textos_i18n (fuente) -> published_data/i18n_* (público).
//
// - guardarTexto: UNA transacción lee la sobrescritura y el paquete del idioma, comprueba la versión
//   (control de concurrencia optimista por texto), escribe o borra la sobrescritura y actualiza el
//   paquete. El visitante la ve en su próxima revalidación (≤ 60 s con la pestaña abierta).
// - aplicarCambiosTextos (importación de Excel, «marcar como revisado»): transacciones de 100 textos;
//   los que otro operador cambió se excluyen y se informan (conflictos). Después se reconstruye cada
//   paquete afectado desde los documentos fuente, así que repetir una importación interrumpida es
//   seguro (idempotente) y la deja completa. Una sola entrada de bitácora con el resumen.
// - Lecturas: abrir un idioma lee sus sobrescrituras y las del español (una lectura por documento; con
//   el sitio sin sobrescrituras, casi nada). El catálogo estático viene en el código del panel.
import { problemaCaracteres } from '../../caracteres';
import { normalizarEspaciosEnLinea } from '../limpiar-texto';
import { collection, doc, serverTimestamp, where, type DocumentReference, type DocumentSnapshot } from '../almacen';
import {
  ESPACIOS_TEXTOS, GRUPOS_ES, GRUPOS_ES_LISTA, coercePaqueteI18n, docIdTextoI18n, esClaveTexto, esEspacioTextos,
  esIdiomaTextos, huellaTexto, paqueteDeTextos, problemaMarcadores, problemaTextoPlano,
  type ClaveI18n, type IdiomaTextos, type PaqueteI18n, type ResumenCobertura
} from '../../textos-i18n';
import { COLECCION_PAQUETES, MAX_CARACTERES_PAQUETE, VERSION_ESQUEMA } from '../constantes';
import { ErrorDatos, MENSAJES, aErrorDatos } from '../errores';
import { puedeGestionar } from '../permisos';
import {
  COLECCION_TEXTOS_I18N, NOMBRES_IDIOMA_TEXTOS, cambioSinEfecto, cargarCatalogoTextos, construirFilas, docASobrescritura,
  estadoCatalogoDe, idFila, idiomaDePaquete, mapaSobrescrituras, moduloTextos, payloadPaqueteTextos, problemaTexto, puedeEditarTextos,
  resumenCobertura, sobrescrituraADoc, totalesDe, versionSobrescritura,
  type AdminDataTraducciones, type CatalogoIdiomaGenerado, type CambioTraduccion, type ResultadoLote, type SobrescrituraTexto, type VistaIdioma
} from '../traducciones';
import type { ContextoEscritura } from './textos-contexto';
import type { EntradaAuditoria } from './auditoria';
import type { DocPia } from '../modelo';

type Obj = Record<string, unknown>;
const LOTE = 100;

/** Documento de published_data para un paquete i18n (misma forma que paqueteADoc). */
function paqueteI18nADoc(clave: ClaveI18n, payload: PaqueteI18n): Obj {
  const texto = JSON.stringify(payload);
  if (texto.length > MAX_CARACTERES_PAQUETE) throw new ErrorDatos('validacion', `El paquete "${clave}" excede ${MAX_CARACTERES_PAQUETE} caracteres.`);
  const itemCount = Object.values(payload.textos).reduce((n, t) => n + Object.keys(t ?? {}).length, 0);
  return { docId: clave, payload: texto, itemCount, schemaVersion: VERSION_ESQUEMA, updatedAt: serverTimestamp() };
}

const textoPayload = (v: unknown) => (typeof v === 'string' ? v : 'null');

function leerPayload(s: DocumentSnapshot | undefined): PaqueteI18n {
  if (!s?.exists()) return { textos: {} };
  try {
    return coercePaqueteI18n(JSON.parse(textoPayload(s.data().payload))) ?? { textos: {} };
  } catch {
    return { textos: {} };
  }
}

/**
 * Los espacios especiales (de no separación, finos, ideográficos…) del texto se guardan como espacios
 * comunes, igual que en los demás formularios (docs/convenciones.md); los saltos de línea, los espacios
 * repetidos y los bordes quedan como se escribieron (el texto se compara con el original).
 */
function conEspaciosComunes(c: CambioTraduccion): { cambio: CambioTraduccion; n: number } {
  if (typeof c.valor !== 'string') return { cambio: c, n: 0 };
  const { valor, n } = normalizarEspaciosEnLinea(c.valor);
  return { cambio: n ? { ...c, valor } : c, n };
}

function validarCambio(c: CambioTraduccion): void {
  if (!esIdiomaTextos(c.idioma) || !esEspacioTextos(c.espacio) || !esClaveTexto(c.clave)) {
    throw new ErrorDatos('validacion', 'Texto no reconocido (idioma, página o clave).');
  }
  if (c.valor === null) return;
  if (c.estado !== 'revisado' && c.estado !== 'borrador' && c.estado !== 'no_traducir') throw new ErrorDatos('validacion', 'Estado no válido.');
  const problema = problemaTextoPlano(c.valor) ?? (problemaMarcadores(c.esReferencia, c.valor) || problemaTexto(c.valor));
  if (problema) throw new ErrorDatos('validacion', problema, { valor: problema });
}

export function crearTraduccionesMotor(ctx: ContextoEscritura): AdminDataTraducciones {
  const refTexto = (c: Pick<CambioTraduccion, 'idioma' | 'espacio' | 'clave'>) => doc(ctx.db, COLECCION_TEXTOS_I18N, docIdTextoI18n(c.idioma, c.espacio, c.clave));
  const refPaquete = (k: ClaveI18n) => doc(collection(ctx.db, COLECCION_PAQUETES), k);

  async function sobrescriturasDe(idioma: IdiomaTextos): Promise<SobrescrituraTexto[]> {
    const docs = await ctx.listarTodo(COLECCION_TEXTOS_I18N, where('idioma', '==', idioma));
    return docs.map((d) => docASobrescritura(d)).filter((s): s is SobrescrituraTexto => s !== null);
  }

  interface DatosIdioma {
    idioma: IdiomaTextos;
    catalogoEs: CatalogoIdiomaGenerado;
    catalogoIdioma: CatalogoIdiomaGenerado;
    es: Map<string, SobrescrituraTexto>;
    propias: Map<string, SobrescrituraTexto>;
  }

  async function datosIdioma(idioma: IdiomaTextos): Promise<DatosIdioma> {
    const [catalogoEs, catalogoIdioma, es, propias] = await Promise.all([
      cargarCatalogoTextos('es'),
      cargarCatalogoTextos(idioma),
      sobrescriturasDe('es'),
      idioma === 'es' ? Promise.resolve(null) : sobrescriturasDe(idioma)
    ]);
    const mapaEs = mapaSobrescrituras(es, 'es');
    return { idioma, catalogoEs, catalogoIdioma, es: mapaEs, propias: propias ? mapaSobrescrituras(propias, idioma) : mapaEs };
  }

  const filasDe = (d: DatosIdioma) => construirFilas({
    idioma: d.idioma, catalogoEs: d.catalogoEs, catalogoIdioma: d.catalogoIdioma, sobrescrituras: d.propias, sobrescriturasEs: d.es
  });

  function armarVista(d: DatosIdioma): VistaIdioma {
    const filas = filasDe(d);
    const p = ctx.perfil();
    return {
      idioma: d.idioma, filas, totales: totalesDe(filas), estadoCatalogo: estadoCatalogoDe(d.catalogoIdioma),
      editables: ESPACIOS_TEXTOS.filter((e) => puedeEditarTextos(p, d.idioma, e))
    };
  }

  /** Reconstruye un paquete desde los documentos fuente (y el resumen con el catálogo). */
  async function publicar(clave: ClaveI18n): Promise<void> {
    const d = await datosIdioma(idiomaDePaquete(clave));
    // Por ctx.escribirDoc: control optimista contra otra publicación simultánea y borra la marca de
    // publicación pendiente del paquete.
    const { updatedAt: _sello, ...datos } = paqueteI18nADoc(clave, payloadPaqueteTextos(clave, d.propias.values(), d.idioma === 'es' ? undefined : filasDe(d)));
    await ctx.escribirDoc({ collection: COLECCION_PAQUETES, id: clave, data: datos } as unknown as DocPia);
  }

  function exigirPermiso(c: CambioTraduccion): void {
    ctx.exigirModulo(moduloTextos(c.idioma, c.espacio));
  }

  function nuevaSobrescritura(c: CambioTraduccion): SobrescrituraTexto | null {
    if (c.valor === null) return null;
    const s = { idioma: c.idioma, espacio: c.espacio, clave: c.clave, valor: c.valor, estado: c.estado, hashEs: huellaTexto(c.esReferencia), actualizadoPor: ctx.correo(), actualizadoEn: new Date().toISOString() };
    return { ...s, version: versionSobrescritura(s) };
  }

  /**
   * Escribe un grupo de cambios en una transacción y devuelve los ids con conflicto (no se escriben).
   * Con `paquete` (guardado individual) actualiza también el paquete público en la misma transacción
   * y, si hay conflicto, no escribe nada.
   */
  async function escribirLote(cambios: readonly CambioTraduccion[], entrada: (aplicados: number, conflictos: number) => EntradaAuditoria, paquete?: { clave: ClaveI18n; resumen?: ResumenCobertura }): Promise<string[]> {
    const correo = ctx.correo();
    let conflictos: string[] = [];
    await ctx.transaccion(async (tx) => {
      conflictos = [];
      const refs: DocumentReference[] = cambios.map(refTexto);
      const snaps: DocumentSnapshot[] = [];
      for (const r of refs) snaps.push(await tx.get(r));
      const payload = paquete ? leerPayload(await tx.get(refPaquete(paquete.clave))) : null;
      const ahoraIso = new Date().toISOString();
      cambios.forEach((c, i) => {
        const s = snaps[i];
        const actual = s?.exists() ? docASobrescritura(s.data()) : null;
        if (versionSobrescritura(actual) !== c.version) conflictos.push(docIdTextoI18n(c.idioma, c.espacio, c.clave));
      });
      if (paquete && conflictos.length) {
        throw new ErrorDatos('conflicto', 'Otro operador cambió este texto después de que usted lo abrió. Se recargaron los datos: revíselo e intente de nuevo.');
      }
      cambios.forEach((c, i) => {
        if (conflictos.includes(docIdTextoI18n(c.idioma, c.espacio, c.clave))) return;
        const ref = refs[i] as DocumentReference;
        const nueva = nuevaSobrescritura(c);
        if (nueva) tx.set(ref, { ...sobrescrituraADoc(nueva, correo, ahoraIso), updatedAt: serverTimestamp() });
        else if (snaps[i]?.exists()) tx.delete(ref);
        if (!payload) return;
        const textos = (payload.textos[c.espacio] ??= {});
        if (nueva && nueva.estado !== 'no_traducir') textos[c.clave] = nueva.valor;
        else delete textos[c.clave];
      });
      if (paquete && payload) {
        tx.set(refPaquete(paquete.clave), paqueteI18nADoc(paquete.clave, { textos: payload.textos, ...(paquete.resumen ? { resumen: paquete.resumen } : {}) }));
      }
    }, () => entrada(cambios.length - conflictos.length, conflictos.length));
    return conflictos;
  }

  const etiqueta = (c: Pick<CambioTraduccion, 'idioma' | 'espacio' | 'clave'>) => `${NOMBRES_IDIOMA_TEXTOS[c.idioma]} · ${c.espacio}:${c.clave}`;

  return {
    leerTextosIdioma: (idioma) => ctx.protegido(async () => {
      if (!esIdiomaTextos(idioma)) throw new ErrorDatos('validacion', 'Idioma no reconocido.');
      return armarVista(await datosIdioma(idioma));
    }),

    guardarTexto: (enviado) => ctx.protegido(async () => {
      const { cambio, n: espaciosNormalizados } = conEspaciosComunes(enviado);
      validarCambio(cambio);
      exigirPermiso(cambio);
      const p = ctx.perfil();
      const clave = paqueteDeTextos(cambio.idioma, cambio.espacio);
      const d = await datosIdioma(cambio.idioma);
      // Estado con el cambio aplicado: da el resumen del paquete y la vista nueva sin volver a leer.
      const id = idFila(cambio.espacio, cambio.clave);
      const fila = filasDe(d).find((f) => f.espacio === cambio.espacio && f.clave === cambio.clave);
      if (fila && cambioSinEfecto(fila, cambio)) throw new ErrorDatos('sin-cambios', MENSAJES.sinCambios);
      const nueva = nuevaSobrescritura(cambio);
      const propias = new Map(d.propias);
      if (nueva) propias.set(id, nueva); else propias.delete(id);
      const despues: DatosIdioma = { ...d, propias, es: cambio.idioma === 'es' ? propias : d.es };
      const resumen = cambio.idioma === 'es' ? undefined : resumenCobertura(filasDe(despues));
      await escribirLote([cambio], () => ({
        action: cambio.valor === null ? 'RESTAURACIÓN' : 'ACTUALIZACIÓN', module: 'textos',
        target: etiqueta(cambio).slice(0, 250), recordId: docIdTextoI18n(cambio.idioma, cambio.espacio, cambio.clave).slice(0, 150),
        details: `${cambio.valor === null ? 'Texto restaurado al original' : cambio.estado === 'no_traducir' ? 'Texto marcado «no requiere traducción»' : 'Texto guardado'}: ${etiqueta(cambio)} por ${ctx.firma(p)}`
      }), { clave, ...(resumen ? { resumen } : {}) });
      return { vista: armarVista(despues), bitacoraFallida: false, espaciosNormalizados };
    }),

    aplicarCambiosTextos: (enviados, descripcion, progreso) => ctx.protegido(async () => {
      if (enviados.some((x: unknown) => typeof x !== 'object' || x === null)) throw new ErrorDatos('validacion', 'La lista de textos no es válida.');
      const normalizados = enviados.map(conEspaciosComunes);
      const cambios = normalizados.map((x) => x.cambio);
      const espaciosNormalizados = normalizados.reduce((a, x) => a + x.n, 0);
      for (const c of cambios) { validarCambio(c); exigirPermiso(c); }
      // Va al inicio de cada entrada de bitácora, que tiene un largo fijo: no debe dejar fuera el conteo ni la firma.
      if (descripcion.length > 200 || problemaCaracteres(descripcion)) throw new ErrorDatos('validacion', 'La descripción de la importación no es válida.');
      const p = ctx.perfil();
      const res: ResultadoLote = { aplicados: 0, conflictos: [], fallidos: [], paquetesPendientes: [], bitacoraFallida: false, ...(espaciosNormalizados ? { espaciosNormalizados } : {}) };
      const afectados = new Set<ClaveI18n>();
      const idiomas = [...new Set(cambios.map((c) => c.idioma))].map((i) => NOMBRES_IDIOMA_TEXTOS[i]).join(', ');
      const lotes = Math.ceil(cambios.length / LOTE);
      for (let i = 0; i < cambios.length; i += LOTE) {
        const lote = cambios.slice(i, i + LOTE);
        const n = i / LOTE + 1;
        try {
          // Cada lote es una transacción con su propia entrada de bitácora (antes y después de cada texto).
          const conflictos = await escribirLote(lote, (aplicados, nConflictos) => ({
            action: 'IMPORTACIÓN', module: 'textos',
            target: `Textos (${idiomas})${lotes > 1 ? ` · lote ${n} de ${lotes}` : ''}`.slice(0, 250), recordId: 'batch_textos_i18n',
            details: `${descripcion}${lotes > 1 ? ` (lote ${n} de ${lotes})` : ''}: ${aplicados} textos aplicados (${idiomas})${nConflictos ? `, ${nConflictos} con conflicto` : ''} por ${ctx.firma(p)}`.slice(0, 1500)
          }));
          res.conflictos.push(...conflictos);
          res.aplicados += lote.length - conflictos.length;
          for (const c of lote) afectados.add(paqueteDeTextos(c.idioma, c.espacio));
        } catch (err) {
          // Mismo traductor de errores que el resto del panel: nunca el mensaje interno de la base.
          const motivo = aErrorDatos(err).message;
          for (const c of lote) res.fallidos.push({ id: docIdTextoI18n(c.idioma, c.espacio, c.clave), motivo });
        }
        progreso?.(Math.min(i + LOTE, cambios.length), cambios.length);
      }
      for (const k of afectados) {
        try { await publicar(k); } catch { res.paquetesPendientes.push(k); }
      }
      if (lotes > 1 && res.aplicados) {
        // Resumen de la importación completa (cada lote ya quedó anotado con sus cambios).
        res.bitacoraFallida = !(await ctx.bitacora({
          action: 'IMPORTACIÓN', module: 'textos',
          target: `Textos (${idiomas}) · resumen`.slice(0, 250), recordId: 'batch_textos_i18n',
          details: `${descripcion}: ${res.aplicados} textos aplicados en ${lotes} lotes (${idiomas})${res.conflictos.length ? `, ${res.conflictos.length} con conflicto` : ''}${res.fallidos.length ? `, ${res.fallidos.length} fallidos` : ''} por ${ctx.firma(p)}`.slice(0, 1500)
        }));
      }
      return res;
    }),

    republicarTextos: (idioma) => ctx.protegido(async () => {
      if (!esIdiomaTextos(idioma)) throw new ErrorDatos('validacion', 'Idioma no reconocido.');
      const p = ctx.perfil();
      const claves = idioma === 'es'
        ? GRUPOS_ES_LISTA.filter((g) => puedeGestionar(p, moduloTextos('es', GRUPOS_ES[g][0]))).map((g) => `i18n_es_${g}` as ClaveI18n)
        : puedeGestionar(p, moduloTextos(idioma, 'comun')) ? [`i18n_${idioma}` as ClaveI18n] : [];
      if (!claves.length) throw new ErrorDatos('permiso', 'Su cuenta no tiene asignado este módulo.');
      const fallidas: ClaveI18n[] = [];
      for (const k of claves) { try { await publicar(k); } catch { fallidas.push(k); } }
      return fallidas;
    })
  };
}


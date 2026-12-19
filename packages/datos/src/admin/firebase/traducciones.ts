// «Textos e idiomas» en la rama Firebase: pia_textos_i18n (fuente) -> published_data/i18n_* (público).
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
import { collection, doc, runTransaction, serverTimestamp, setDoc, where, type DocumentReference, type DocumentSnapshot } from 'firebase/firestore/lite';
import {
  ESPACIOS_TEXTOS, GRUPOS_ES, GRUPOS_ES_LISTA, coercePaqueteI18n, docIdTextoI18n, esClaveTexto, esEspacioTextos,
  esIdiomaTextos, huellaTexto, paqueteDeTextos, problemaMarcadores, problemaTextoPlano,
  type ClaveI18n, type IdiomaTextos, type PaqueteI18n, type ResumenCobertura
} from '../../textos-i18n';
import { COLECCION_PAQUETES, MAX_CARACTERES_PAQUETE, VERSION_ESQUEMA } from '../constantes';
import { ErrorDatos } from '../errores';
import { puedeGestionar } from '../permisos';
import {
  COLECCION_TEXTOS_I18N, NOMBRES_IDIOMA_TEXTOS, cargarCatalogoTextos, construirFilas, docASobrescritura,
  estadoCatalogoDe, idFila, idiomaDePaquete, mapaSobrescrituras, moduloTextos, payloadPaqueteTextos, puedeEditarTextos,
  resumenCobertura, sobrescrituraADoc, totalesDe, versionSobrescritura,
  type AdminDataTraducciones, type CatalogoIdiomaGenerado, type CambioTraduccion, type ResultadoLote, type SobrescrituraTexto, type VistaIdioma
} from '../traducciones';
import type { ContextoEscritura } from './textos-contexto';

type Obj = Record<string, unknown>;
const LOTE = 100;

/** Documento de published_data para un paquete i18n (misma forma que paqueteADoc). */
function paqueteI18nADoc(clave: ClaveI18n, payload: PaqueteI18n): Obj {
  const texto = JSON.stringify(payload);
  if (texto.length > MAX_CARACTERES_PAQUETE) throw new Error(`El paquete "${clave}" excede ${MAX_CARACTERES_PAQUETE} caracteres.`);
  const itemCount = Object.values(payload.textos).reduce((n, t) => n + Object.keys(t ?? {}).length, 0);
  return { docId: clave, payload: texto, itemCount, schemaVersion: VERSION_ESQUEMA, updatedAt: serverTimestamp() };
}

function leerPayload(s: DocumentSnapshot | undefined): PaqueteI18n {
  if (!s?.exists()) return { textos: {} };
  try {
    return coercePaqueteI18n(JSON.parse(String(s.data().payload ?? 'null'))) ?? { textos: {} };
  } catch {
    return { textos: {} };
  }
}

function validarCambio(c: CambioTraduccion): void {
  if (!esIdiomaTextos(c.idioma) || !esEspacioTextos(c.espacio) || !esClaveTexto(c.clave)) {
    throw new ErrorDatos('validacion', 'Texto no reconocido (idioma, página o clave).');
  }
  if (c.valor === null) return;
  if (c.estado !== 'revisado' && c.estado !== 'borrador' && c.estado !== 'no_traducir') throw new ErrorDatos('validacion', 'Estado no válido.');
  const problema = problemaTextoPlano(c.valor) ?? problemaMarcadores(c.esReferencia, c.valor);
  if (problema) throw new ErrorDatos('validacion', problema, { valor: problema });
}

export function crearTraduccionesFirebase(ctx: ContextoEscritura): AdminDataTraducciones {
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
    await setDoc(refPaquete(clave), paqueteI18nADoc(clave, payloadPaqueteTextos(clave, d.propias.values(), d.idioma === 'es' ? undefined : filasDe(d))));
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
  async function escribirLote(cambios: readonly CambioTraduccion[], paquete?: { clave: ClaveI18n; resumen?: ResumenCobertura }): Promise<string[]> {
    const correo = ctx.correo();
    let conflictos: string[] = [];
    await runTransaction(ctx.db, async (tx) => {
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
    });
    return conflictos;
  }

  const etiqueta = (c: Pick<CambioTraduccion, 'idioma' | 'espacio' | 'clave'>) => `${NOMBRES_IDIOMA_TEXTOS[c.idioma]} · ${c.espacio}:${c.clave}`;

  return {
    leerTextosIdioma: (idioma) => ctx.protegido(async () => {
      if (!esIdiomaTextos(idioma)) throw new ErrorDatos('validacion', 'Idioma no reconocido.');
      return armarVista(await datosIdioma(idioma));
    }),

    guardarTexto: (cambio) => ctx.protegido(async () => {
      validarCambio(cambio);
      exigirPermiso(cambio);
      const p = ctx.perfil();
      const clave = paqueteDeTextos(cambio.idioma, cambio.espacio);
      const d = await datosIdioma(cambio.idioma);
      // Estado con el cambio aplicado: da el resumen del paquete y la vista nueva sin volver a leer.
      const id = idFila(cambio.espacio, cambio.clave);
      const nueva = nuevaSobrescritura(cambio);
      const propias = new Map(d.propias);
      if (nueva) propias.set(id, nueva); else propias.delete(id);
      const despues: DatosIdioma = { ...d, propias, es: cambio.idioma === 'es' ? propias : d.es };
      const resumen = cambio.idioma === 'es' ? undefined : resumenCobertura(filasDe(despues));
      await escribirLote([cambio], { clave, ...(resumen ? { resumen } : {}) });
      const r = await ctx.terminar(armarVista(despues), () => Promise.resolve([]), {
        action: cambio.valor === null ? 'RESTAURACIÓN' : 'ACTUALIZACIÓN', module: moduloTextos(cambio.idioma, cambio.espacio),
        target: `${COLECCION_TEXTOS_I18N} (FIREBASE)`, recordId: docIdTextoI18n(cambio.idioma, cambio.espacio, cambio.clave).slice(0, 150),
        details: `${cambio.valor === null ? 'Texto restaurado al original' : cambio.estado === 'no_traducir' ? 'Texto marcado «no requiere traducción»' : 'Texto guardado'}: ${etiqueta(cambio)} por ${ctx.firma(p)}`
      });
      return { vista: r.valor, bitacoraFallida: r.bitacoraFallida };
    }),

    aplicarCambiosTextos: (cambios, descripcion, progreso) => ctx.protegido(async () => {
      for (const c of cambios) { validarCambio(c); exigirPermiso(c); }
      const p = ctx.perfil();
      const res: ResultadoLote = { aplicados: 0, conflictos: [], fallidos: [], paquetesPendientes: [], bitacoraFallida: false };
      const afectados = new Set<ClaveI18n>();
      for (let i = 0; i < cambios.length; i += LOTE) {
        const lote = cambios.slice(i, i + LOTE);
        try {
          const conflictos = await escribirLote(lote);
          res.conflictos.push(...conflictos);
          res.aplicados += lote.length - conflictos.length;
          for (const c of lote) afectados.add(paqueteDeTextos(c.idioma, c.espacio));
        } catch (err) {
          const motivo = err instanceof Error ? err.message : String(err);
          for (const c of lote) res.fallidos.push({ id: docIdTextoI18n(c.idioma, c.espacio, c.clave), motivo });
        }
        progreso?.(Math.min(i + LOTE, cambios.length), cambios.length);
      }
      for (const k of afectados) {
        try { await publicar(k); } catch { res.paquetesPendientes.push(k); }
      }
      if (res.aplicados) {
        const idiomas = [...new Set(cambios.map((c) => c.idioma))].map((i) => NOMBRES_IDIOMA_TEXTOS[i]).join(', ');
        // res.aplicados > 0 implica al menos un cambio.
        const primero = cambios[0];
        const modulo = cambios.some((c) => c.idioma !== 'es') || !primero ? 'multilingual-guide' : moduloTextos('es', primero.espacio);
        const r = await ctx.terminar(null, () => Promise.resolve([]), {
          action: 'IMPORTACIÓN', module: modulo,
          target: `${COLECCION_TEXTOS_I18N} (FIREBASE)`, recordId: 'batch_textos_i18n',
          details: `${descripcion}: ${res.aplicados} textos aplicados (${idiomas})${res.conflictos.length ? `, ${res.conflictos.length} con conflicto` : ''}${res.fallidos.length ? `, ${res.fallidos.length} fallidos` : ''} por ${ctx.firma(p)}`.slice(0, 1500)
        });
        res.bitacoraFallida = r.bitacoraFallida;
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


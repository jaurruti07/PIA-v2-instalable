// Guía multilingüe (pia_multilingual_guide -> paquete `multilingual`) en la rama Firebase.
//
// - Guías (portal, canales): un documento por idioma; control de concurrencia con la huella del
//   payload guardado (`version`).
// - Diccionario: control POR TÉRMINO (`base` = traducción que vio el operador), así dos operadores
//   pueden agregar términos distintos del mismo idioma a la vez.
// - Restaurar escribe los valores por defecto (no borra): las reglas solo dejan borrar a quien
//   gestiona 'guide' o 'multilingual-guide', y quien gestiona 'portal' o 'canales' también puede
//   restaurar en el panel heredado.
import { doc, runTransaction, serverTimestamp, type DocumentSnapshot } from 'firebase/firestore/lite';
import type { BundleKey } from '../../tipos';
import type { ClaveModulo } from '../constantes';
import { COLECCIONES } from '../constantes';
import { ErrorDatos, MENSAJES } from '../errores';
import { paqueteADoc, type DocPia } from '../modelo';
import {
  IDIOMAS_CANALES, IDIOMAS_DICCIONARIO, IDIOMAS_PORTAL, MAX_TERMINOS_POR_IDIOMA, NOMBRES_IDIOMA, SECCIONES_MULTILINGUE,
  diccionarioGuardado, docIdMultilingue, docsAMultilingue, estadoMultilingue, guiaCanalesEfectiva, predeterminadoDe,
  validarCambiosDiccionario, validarGuiaCanales, validarGuiaPortal, versionPayload,
  type AdminDataMultilingue, type EstadoMultilingue, type SeccionMultilingue
} from '../multilingue';
import type { ContextoEscritura } from './textos-contexto';

type Obj = Record<string, unknown>;

/** Módulos que dan acceso a la guía (hasAccessToModule del panel heredado y reglas). */
export const MODULOS_GUIA_MULTILINGUE: readonly ClaveModulo[] = Object.freeze(['multilingual-guide', 'guide', 'portal', 'canales']);

const C = COLECCIONES;
const NOMBRE_SECCION: Readonly<Record<SeccionMultilingue, string>> = { portal: 'Guía de la portada', canales: 'Guía de Canales', i18n: 'Diccionario' };

export interface MultilingueFirebase extends AdminDataMultilingue {
  publicarMultilingue(clave?: BundleKey): Promise<void>;
}

export function crearMultilingueFirebase(ctx: ContextoEscritura): MultilingueFirebase {
  const exigir = () => ctx.exigirModulo(MODULOS_GUIA_MULTILINGUE);
  const leerDocs = () => ctx.listarTodo(C.multilingualGuide);
  const leer = async () => estadoMultilingue(await leerDocs());

  async function publicarMultilingue(): Promise<void> {
    await ctx.escribirDoc(paqueteADoc('multilingual', docsAMultilingue(await leerDocs())) as unknown as DocPia);
  }

  const refDe = (seccion: SeccionMultilingue, idioma: string) => doc(ctx.db, C.multilingualGuide, docIdMultilingue(seccion, idioma));

  function datosDoc(seccion: SeccionMultilingue, idioma: string, payload: Obj): Obj {
    return {
      docId: docIdMultilingue(seccion, idioma), section_key: seccion, lang_key: idioma, payload,
      updated_by: ctx.correo().slice(0, 150), updated_at_iso: new Date().toISOString(), updatedAt: serverTimestamp()
    };
  }

  const payloadDe = (s: DocumentSnapshot): Obj | null => {
    if (!s.exists()) return null;
    const p: unknown = s.data().payload;
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as Obj) : {};
  };

  const terminar = (valor: EstadoMultilingue, seccion: SeccionMultilingue, action: string, recordId: string, details: string) =>
    ctx.terminar(valor, () => ctx.regenerar(['multilingual'], publicarMultilingue), {
      action, module: 'multilingual-guide', recordId, target: `pia_multilingual_guide (${seccion})`, details
    });

  /** Escribe la guía de un idioma si nadie la cambió desde `version`. */
  async function guardarGuia(seccion: 'portal' | 'canales', idioma: string, payload: Obj, version: string): Promise<boolean> {
    let cambio = false;
    await runTransaction(ctx.db, async (tx) => {
      const ref = refDe(seccion, idioma);
      const actual = payloadDe(await tx.get(ref));
      if (versionPayload(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      cambio = versionPayload(actual) !== versionPayload(payload);
      if (cambio) tx.set(ref, datosDoc(seccion, idioma, payload));
    });
    return cambio;
  }

  const sinCambios = (valor: EstadoMultilingue) => ({ valor, publicacionPendiente: [] as BundleKey[], bitacoraFallida: false });

  return {
    publicarMultilingue,

    leerMultilingue: () => ctx.protegido(async () => {
      exigir();
      return leer();
    }),

    guardarGuiaPortal: (idioma, guia, version) => ctx.protegido(async () => {
      const p = exigir();
      const valida = validarGuiaPortal(idioma, guia);
      if (!(await guardarGuia('portal', idioma, valida as unknown as Obj, version))) return sinCambios(await leer());
      return terminar(await leer(), 'portal', 'ACTUALIZACIÓN', `portal_${idioma}`,
        `Guía multilingüe de la portada actualizada (${NOMBRES_IDIOMA[idioma] ?? idioma}) por ${ctx.firma(p)}`);
    }),

    guardarGuiaCanales: (idioma, guia, version) => ctx.protegido(async () => {
      const p = exigir();
      if (!IDIOMAS_CANALES.includes(idioma)) throw new ErrorDatos('validacion', 'Idioma no válido para la guía de Canales.');
      const valida = validarGuiaCanales(idioma, guia, guiaCanalesEfectiva(idioma, null));
      if (!(await guardarGuia('canales', idioma, valida as unknown as Obj, version))) return sinCambios(await leer());
      return terminar(await leer(), 'canales', 'ACTUALIZACIÓN', `canales_${idioma}`,
        `Guía multilingüe de Canales actualizada (${NOMBRES_IDIOMA[idioma] ?? idioma}) por ${ctx.firma(p)}`);
    }),

    guardarDiccionario: (idioma, cambios) => ctx.protegido(async () => {
      const p = exigir();
      const v = validarCambiosDiccionario(idioma, cambios);
      const aplicados: string[] = [];
      await runTransaction(ctx.db, async (tx) => {
        aplicados.length = 0;
        const ref = refDe('i18n', idioma);
        const snap = await tx.get(ref);
        const actual = diccionarioGuardado(payloadDe(snap));
        const siguiente: Record<string, string> = { ...actual };
        const campos: Record<string, string> = {};
        for (const c of v) {
          const vigente = Object.prototype.hasOwnProperty.call(actual, c.termino) ? (actual[c.termino] ?? null) : null;
          if (vigente === c.traduccion) continue;
          if (vigente !== c.base) {
            campos[c.termino] = 'Otro operador cambió este término después de que usted lo abrió.';
            continue;
          }
          if (c.traduccion === null) delete siguiente[c.termino];
          else siguiente[c.termino] = c.traduccion;
          aplicados.push(c.termino);
        }
        if (Object.keys(campos).length) throw new ErrorDatos('conflicto', 'Algunos términos cambiaron mientras usted editaba. No se guardó nada: revise los marcados y vuelva a guardar.', campos);
        if (Object.keys(siguiente).length > MAX_TERMINOS_POR_IDIOMA) {
          throw new ErrorDatos('validacion', `El diccionario de un idioma admite como máximo ${MAX_TERMINOS_POR_IDIOMA} términos (límite de las reglas de Firestore). Quite términos que ya no se usen antes de agregar otros.`);
        }
        if (aplicados.length) tx.set(ref, datosDoc('i18n', idioma, siguiente));
      });
      const valor = await leer();
      if (!aplicados.length) return sinCambios(valor);
      const lista = `${aplicados.slice(0, 5).join(' | ')}${aplicados.length > 5 ? '...' : ''}`.slice(0, 600);
      return terminar(valor, 'i18n', 'ACTUALIZACIÓN', `i18n_${idioma}`,
        `Diccionario multilingüe actualizado (${NOMBRES_IDIOMA[idioma] ?? idioma}, ${aplicados.length}): ${lista} por ${ctx.firma(p)}`);
    }),

    restaurarMultilingue: (seccion, idioma, versiones) => ctx.protegido(async () => {
      const p = exigir();
      if (!(SECCIONES_MULTILINGUE as readonly string[]).includes(seccion)) throw new ErrorDatos('validacion', 'Sección no válida.');
      const todos = seccion === 'portal' ? IDIOMAS_PORTAL : seccion === 'canales' ? IDIOMAS_CANALES : IDIOMAS_DICCIONARIO;
      if (idioma !== null && !todos.includes(idioma)) throw new ErrorDatos('validacion', 'Idioma no válido para esta sección.');
      const idiomas = idioma === null ? todos : [idioma];
      let cambio = false;
      await runTransaction(ctx.db, async (tx) => {
        cambio = false;
        const snaps: DocumentSnapshot[] = [];
        for (const l of idiomas) snaps.push(await tx.get(refDe(seccion, l)));
        const conflictos: Record<string, string> = {};
        idiomas.forEach((l, i) => {
          const s = snaps[i];
          if (s && versiones[l] !== undefined && versionPayload(payloadDe(s)) !== versiones[l]) conflictos[l] = 'Otro operador cambió este idioma.';
        });
        if (Object.keys(conflictos).length) throw new ErrorDatos('conflicto', MENSAJES.conflicto, conflictos);
        idiomas.forEach((l, i) => {
          const base = predeterminadoDe(seccion, l);
          const s = snaps[i];
          if (!base || !s || versionPayload(payloadDe(s)) === versionPayload(base)) return;
          cambio = true;
          tx.set(refDe(seccion, l), datosDoc(seccion, l, base));
        });
      });
      const valor = await leer();
      if (!cambio) return sinCambios(valor);
      const que = idioma === null ? 'todos los idiomas' : (NOMBRES_IDIOMA[idioma] ?? idioma);
      return terminar(valor, seccion, 'RESTAURACIÓN', idioma === null ? seccion : `${seccion}_${idioma}`,
        `${NOMBRE_SECCION[seccion]} restaurada a valores originales (${que}) por ${ctx.firma(p)}`);
    })
  };
}

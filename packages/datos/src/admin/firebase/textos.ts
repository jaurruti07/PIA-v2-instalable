// Textos del portal y de las páginas (pia_site_texts -> texts_<módulo>) en la rama Firebase.
//
// Concurrencia por CLAVE (no por módulo como el panel heredado): cada texto trae su `version` (huella
// del texto que vio el operador). La transacción relee los documentos de las claves que cambian; si
// otro operador cambió alguna de ESAS claves, ErrorDatos('conflicto') con las claves en `campos` y no
// se aplica nada. Cambios de otros operadores en otras claves no estorban (el heredado los fusionaba
// reintentando con el ETag nuevo: mismo resultado).
import { doc, runTransaction, serverTimestamp, where, type DocumentSnapshot } from 'firebase/firestore/lite';
import type { BundleKey } from '../../tipos';
import { COLECCIONES } from '../constantes';
import { ErrorDatos, MENSAJES } from '../errores';
import { paqueteADoc, type DocPia } from '../modelo';
import { puedeGestionar } from '../permisos';
import {
  MODULOS_TEXTOS, catalogoTextos, clavesARestaurar, describirAlcance, docIdTexto, docsATextos, esModuloTextos,
  estadoTextos, moduloDePaqueteTextos, paqueteDeTextos, payloadTextos, validarCambiosTextos, versionTexto,
  type AdminDataTextos, type EstadoTextos, type ModuloTextos, type ResumenTextos
} from '../textos';
import type { ContextoEscritura } from './textos-contexto';

type Obj = Record<string, unknown>;

function txt(v: unknown): string {
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
}

function etiquetaModulo(m: ModuloTextos): string {
  return m === 'portal' ? 'del portal' : `de '${catalogoTextos(m).titulo}'`;
}

const MENSAJE_CONFLICTO = 'Otro operador cambió este texto después de que usted lo abrió.';

export interface TextosFirebase extends AdminDataTextos {
  /** Regenera `texts_<módulo>` desde pia_site_texts. */
  publicarTextos(clave: BundleKey): Promise<void>;
}

export function crearTextosFirebase(ctx: ContextoEscritura): TextosFirebase {
  const C = COLECCIONES;

  function exigirModuloTextos(m: unknown): ModuloTextos {
    if (!esModuloTextos(m)) throw new ErrorDatos('validacion', 'Módulo de textos no reconocido.');
    ctx.exigirModulo(m);
    return m;
  }

  const docsDe = (m: ModuloTextos) => ctx.listarTodo(C.siteTexts, where('module_key', '==', m));

  async function estado(m: ModuloTextos, docs?: Obj[]): Promise<EstadoTextos> {
    return estadoTextos(m, docsATextos(docs ?? await docsDe(m))[m]);
  }

  async function publicarTextos(clave: BundleKey): Promise<void> {
    const m = moduloDePaqueteTextos(clave);
    if (!m) throw new Error(`Paquete de textos desconocido: ${clave}`);
    await ctx.escribirDoc(paqueteADoc(clave, payloadTextos(m, await docsDe(m))) as unknown as DocPia);
  }

  const sinCambios = (valor: EstadoTextos) => ({ valor, publicacionPendiente: [] as BundleKey[], bitacoraFallida: false });

  return {
    publicarTextos,

    resumenTextos: () => ctx.protegido(async () => {
      const p = ctx.perfil();
      const visibles = MODULOS_TEXTOS.filter((m) => puedeGestionar(p, m));
      if (!visibles.length) return [];
      const todos = docsATextos(await ctx.listarTodo(C.siteTexts));
      return visibles.map((m): ResumenTextos => {
        const e = estadoTextos(m, todos[m]);
        return { modulo: m, titulo: e.titulo, total: e.textos.length, modificados: e.textos.filter((t) => t.modificado).length, actualizado: e.actualizado };
      });
    }),

    leerTextos: (modulo) => ctx.protegido(async () => estado(exigirModuloTextos(modulo))),

    guardarTextos: (modulo, cambios) => ctx.protegido(async () => {
      const m = exigirModuloTextos(modulo);
      const p = ctx.perfil();
      const v = validarCambiosTextos(m, cambios).cambios;
      const docs = await docsDe(m);
      const idPorClave = new Map(docs.map((d) => [txt(d.text_key), txt(d.docId)]));
      const correo = ctx.correo();
      const ahoraIso = new Date().toISOString();
      let cambiadas: string[] = [];
      await runTransaction(ctx.db, async (tx) => {
        cambiadas = [];
        const refs = v.map((c) => doc(ctx.db, C.siteTexts, idPorClave.get(c.clave) || docIdTexto(m, c.clave)));
        const snaps: DocumentSnapshot[] = [];
        for (const r of refs) snaps.push(await tx.get(r));
        const actuales = v.map((c, i) => {
          const s = snaps[i];
          return s?.exists() ? txt(s.data().text_value) : c.entrada.porDefecto;
        });
        const conflictos: Record<string, string> = {};
        v.forEach((c, i) => { if (versionTexto(actuales[i] ?? '') !== c.version) conflictos[c.clave] = MENSAJE_CONFLICTO; });
        const n = Object.keys(conflictos).length;
        if (n) {
          throw new ErrorDatos('conflicto', `${n === 1 ? 'Un texto' : `${n} textos`} cambiaron mientras usted editaba. No se guardó nada: revise los textos marcados (se muestran los valores vigentes) y vuelva a guardar.`, conflictos);
        }
        v.forEach((c, i) => {
          const ref = refs[i];
          const s = snaps[i];
          if (!ref || c.valor === actuales[i]) return;
          cambiadas.push(c.clave);
          if (c.valor === c.entrada.porDefecto) {
            if (s?.exists()) tx.delete(ref);
            return;
          }
          tx.set(ref, {
            docId: ref.id, module_key: m, text_key: c.clave, text_value: c.valor,
            updated_by: correo.slice(0, 150), updated_at_iso: ahoraIso, updatedAt: serverTimestamp()
          });
        });
      });
      const valor = await estado(m);
      if (!cambiadas.length) return sinCambios(valor);
      const lista = `${cambiadas.slice(0, 6).join(', ')}${cambiadas.length > 6 ? '...' : ''}`;
      return ctx.terminar(valor, () => ctx.regenerar([paqueteDeTextos(m)], publicarTextos), {
        action: 'ACTUALIZACIÓN', module: m, target: 'pia_site_texts (FIREBASE)',
        recordId: cambiadas.length === 1 ? (cambiadas[0] ?? '') : 'batch_texts',
        details: `Textos estáticos ${etiquetaModulo(m)} actualizados (${cambiadas.length}): ${lista} por ${ctx.firma(p)}`
      });
    }),

    restaurarTextos: (modulo, alcance, versiones) => ctx.protegido(async () => {
      const m = exigirModuloTextos(modulo);
      const p = ctx.perfil();
      const docs = await docsDe(m);
      const actual = await estado(m, docs);
      const claves = clavesARestaurar(actual, alcance);
      if (!claves.length) return sinCambios(actual);
      const idPorClave = new Map(docs.map((d) => [txt(d.text_key), txt(d.docId)]));
      await runTransaction(ctx.db, async (tx) => {
        const refs = claves.map((k) => doc(ctx.db, C.siteTexts, idPorClave.get(k) || docIdTexto(m, k)));
        const snaps: DocumentSnapshot[] = [];
        for (const r of refs) snaps.push(await tx.get(r));
        const conflictos: Record<string, string> = {};
        claves.forEach((k, i) => {
          const s = snaps[i];
          if (!s?.exists()) return; // ya restaurado por otro operador: nada que hacer
          if (versiones[k] !== versionTexto(txt(s.data().text_value))) conflictos[k] = MENSAJE_CONFLICTO;
        });
        if (Object.keys(conflictos).length) throw new ErrorDatos('conflicto', MENSAJES.conflicto, conflictos);
        refs.forEach((r, i) => { if (snaps[i]?.exists()) tx.delete(r); });
      });
      const valor = await estado(m);
      const alcanceTexto = describirAlcance(alcance, catalogoTextos(m).titulo);
      return ctx.terminar(valor, () => ctx.regenerar([paqueteDeTextos(m)], publicarTextos), {
        action: 'RESTAURACIÓN', module: m, target: 'pia_site_texts (FIREBASE)',
        recordId: alcance.tipo === 'clave' ? alcance.clave : alcance.tipo === 'seccion' ? alcance.seccion : alcance.tipo === 'todo' ? 'all' : 'huerfanos',
        details: `Textos estáticos restaurados a valores originales (${alcanceTexto}) por ${ctx.firma(p)}`
      });
    })
  };
}

// Textos del portal y de las páginas (pia_site_texts -> texts_<módulo>) en la rama Firebase.
//
// El editor de estos textos lo reemplazó «Textos e idiomas» (pia_textos_i18n, ./traducciones.ts). Aquí
// quedan la lectura (la usa la guía multilingüe para ofrecer los textos a traducir) y la regeneración
// de los paquetes texts_<módulo> desde «Republicar todo».
import { where } from 'firebase/firestore/lite';
import type { BundleKey } from '../../tipos';
import { COLECCIONES } from '../constantes';
import { ErrorDatos } from '../errores';
import { paqueteADoc, type DocPia } from '../modelo';
import {
  docsATextos, esModuloTextos, estadoTextos, moduloDePaqueteTextos, payloadTextos,
  type AdminDataTextos, type EstadoTextos, type ModuloTextos
} from '../textos';
import type { ContextoEscritura } from './textos-contexto';

type Obj = Record<string, unknown>;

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

  return {
    publicarTextos,

    leerTextos: (modulo) => ctx.protegido(async () => estado(exigirModuloTextos(modulo)))
  };
}

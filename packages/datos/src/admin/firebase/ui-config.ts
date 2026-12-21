// KPIs, imágenes de fondo e imagen de sección (paquete `ui_config`) en la rama Firebase.
//
// Cada escritura toca solo los documentos de la parte editada del módulo (como el panel heredado).
// Concurrencia: `version` es la huella de todos los documentos de UI del módulo; si cambió desde que
// el operador lo abrió, 'conflicto'. La transacción relee cada documento afectado (los actuales y los
// que se van a crear) y vuelve a rechazar si alguno cambió entre la lectura y la escritura.
import { doc, serverTimestamp, where, type DocumentSnapshot } from 'firebase/firestore/lite';
import type { BundleKey } from '../../tipos';
import { COLECCIONES } from '../constantes';
import { ErrorDatos, MENSAJES } from '../errores';
import { paqueteADoc, type DocPia } from '../modelo';
import {
  NOMBRES_MODULO_UI, SECCIONES_IMAGEN, docsAUiConfig, docsDeseadosUi, duenoUi, esModuloUi, estadoUiModulo, normalizarFondos,
  normalizarKpis, validarFondos, validarImagenSeccion, validarKpis,
  type AdminDataUiConfig, type EstadoUiModulo, type ModuloUi
} from '../ui-config';
import { UI_PREDETERMINADA } from '../ui-config-predeterminados.generado';
import { jsonEstable } from '../utilidades';
import type { ContextoEscritura, EntradaBitacoraContexto } from './textos-contexto';

type Obj = Record<string, unknown>;
type Parte = 'kpis' | 'fondos' | 'secciones';

const C = COLECCIONES;
const COLECCION_DE: Readonly<Record<Parte, string>> = { kpis: C.uiKpis, fondos: C.uiBackgrounds, secciones: C.uiSectionImages };

function txt(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function huellaDoc(d: Obj): string {
  const resto = { ...d };
  delete resto.updatedAt;
  return jsonEstable(resto);
}

export interface UiConfigFirebase extends AdminDataUiConfig {
  /** Regenera `ui_config` desde las tres colecciones. */
  publicarUiConfig(clave?: BundleKey): Promise<void>;
}

export function crearUiConfigFirebase(ctx: ContextoEscritura): UiConfigFirebase {
  function exigirModuloUi(m: unknown): ModuloUi {
    if (!esModuloUi(m)) throw new ErrorDatos('validacion', 'Módulo de interfaz no reconocido.');
    ctx.exigirModulo(duenoUi(m));
    return m;
  }

  async function leerDocs(m: ModuloUi): Promise<Record<Parte, Obj[]>> {
    const filtro = where('module_key', '==', m);
    const [kpis, fondos, secciones] = await Promise.all([
      ctx.listarTodo(C.uiKpis, filtro), ctx.listarTodo(C.uiBackgrounds, filtro), ctx.listarTodo(C.uiSectionImages, filtro)
    ]);
    return { kpis, fondos, secciones };
  }

  const vista = (m: ModuloUi, d: Record<Parte, Obj[]>) => estadoUiModulo(m, d.kpis, d.fondos, d.secciones);

  async function publicarUiConfig(): Promise<void> {
    const [kpis, fondos, secciones] = await Promise.all([
      ctx.listarTodo(C.uiKpis), ctx.listarTodo(C.uiBackgrounds), ctx.listarTodo(C.uiSectionImages)
    ]);
    await ctx.escribirDoc(paqueteADoc('ui_config', docsAUiConfig(kpis, fondos, secciones)) as unknown as DocPia);
  }

  /**
   * Escribe las partes indicadas del módulo con el estado `siguiente`. Devuelve null si no había nada
   * que cambiar.
   */
  async function escribir(m: ModuloUi, partes: readonly Parte[], siguiente: (actual: EstadoUiModulo) => Pick<EstadoUiModulo, 'kpis' | 'fondos' | 'imagenesSeccion'>, version: string, bitacora: Omit<EntradaBitacoraContexto, 'module'>) {
    const leidos = await leerDocs(m);
    const actual = vista(m, leidos);
    if (actual.version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
    const correo = ctx.correo();
    const deseados = partes.flatMap((parte) => docsDeseadosUi(m, parte, siguiente(actual), correo));
    const actuales = partes.flatMap((parte) => leidos[parte].map((d) => ({ col: COLECCION_DE[parte], d })));
    const porRuta = new Map(actuales.map((x) => [`${x.col}/${txt(x.d.docId)}`, x.d]));
    const deseadosPorRuta = new Map(deseados.map((d) => [`${d.collection}/${d.id}`, d]));
    const borrar = [...porRuta.keys()].filter((r) => !deseadosPorRuta.has(r));
    const escribirLista = [...deseadosPorRuta.entries()].filter(([r, d]) => {
      const previo = porRuta.get(r);
      return !previo || huellaDoc(previo) !== huellaDoc(d.data);
    });
    if (!borrar.length && !escribirLista.length) return { cambio: false, valor: actual };
    await ctx.transaccion(async (tx) => {
      const rutas = [...new Set([...porRuta.keys(), ...deseadosPorRuta.keys()])];
      const snaps = new Map<string, DocumentSnapshot>();
      for (const r of rutas) {
        const [col = '', id = ''] = r.split('/');
        snaps.set(r, await tx.get(doc(ctx.db, col, id)));
      }
      for (const [r, s] of snaps) {
        const previo = porRuta.get(r);
        const vigente = s.exists() ? s.data() : null;
        if (previo ? !vigente || huellaDoc(vigente) !== huellaDoc(previo) : vigente) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      }
      for (const r of borrar) {
        const [col = '', id = ''] = r.split('/');
        tx.delete(doc(ctx.db, col, id));
      }
      for (const [, d] of escribirLista) tx.set(doc(ctx.db, d.collection, d.id), { ...d.data, updatedAt: serverTimestamp() });
    }, { target: `KPIs e imágenes · ${NOMBRES_MODULO_UI[m]}`, ...bitacora, module: 'apariencia' });
    const valor = vista(m, await leerDocs(m));
    return { cambio: true, valor };
  }

  async function concluir(r: Awaited<ReturnType<typeof escribir>>) {
    // Nada que escribir: se dice (antes respondía «actualizado» sin escribir ni anotar; R5-B4).
    if (!r.cambio) throw new ErrorDatos('sin-cambios', MENSAJES.sinCambios);
    return ctx.terminar(r.valor, () => ctx.regenerar(['ui_config'], publicarUiConfig));
  }

  const firmaDe = () => ctx.firma(ctx.perfil());

  return {
    publicarUiConfig,

    leerUiModulo: (modulo) => ctx.protegido(async () => {
      const m = exigirModuloUi(modulo);
      return vista(m, await leerDocs(m));
    }),

    guardarKpis: (modulo, kpis, version, detalle) => ctx.protegido(async () => {
      const m = exigirModuloUi(modulo);
      const validos = validarKpis(m, kpis);
      return concluir(await escribir(m, ['kpis'], (a) => ({ ...a, kpis: normalizarKpis(m, validos) }), version, {
        action: 'ACTUALIZACIÓN', recordId: 'kpis',
        details: `${detalle || 'KPIs actualizados'} en módulo '${m}' por ${firmaDe()}`.slice(0, 900)
      }));
    }),

    guardarFondos: (modulo, fondos, version, detalle) => ctx.protegido(async () => {
      const m = exigirModuloUi(modulo);
      const leidos = vista(m, await leerDocs(m));
      const validos = validarFondos(fondos, leidos.fondos);
      return concluir(await escribir(m, ['fondos'], (a) => ({ ...a, fondos: normalizarFondos(m, validos) }), version, {
        action: 'ACTUALIZACIÓN', recordId: 'backgrounds',
        details: `${detalle || 'Imágenes de fondo actualizadas'} en '${m}' por ${firmaDe()}`.slice(0, 900)
      }));
    }),

    guardarImagenSeccion: (modulo, seccion, url, version) => ctx.protegido(async () => {
      const m = exigirModuloUi(modulo);
      const leidos = vista(m, await leerDocs(m));
      const valida = validarImagenSeccion(m, seccion, url, leidos.imagenesSeccion[seccion] ?? '');
      const etiqueta = SECCIONES_IMAGEN[m].find((s) => s.clave === seccion)?.etiqueta ?? seccion;
      return concluir(await escribir(m, ['secciones'], (a) => ({ ...a, imagenesSeccion: { ...a.imagenesSeccion, [seccion]: valida } }), version, {
        action: 'ACTUALIZACIÓN', recordId: seccion,
        details: `${etiqueta} actualizada a ${valida} por ${firmaDe()}`
      }));
    }),

    restaurarUi: (modulo, parte, version) => ctx.protegido(async () => {
      const m = exigirModuloUi(modulo);
      if (parte === 'kpis' && m === 'portal') throw new ErrorDatos('validacion', 'Los indicadores del portal se editan en «Métricas de portada».');
      const partes: Parte[] = parte === 'kpis' ? ['kpis'] : m === 'portal' ? ['fondos', 'secciones'] : ['fondos'];
      const secciones = Object.fromEntries(SECCIONES_IMAGEN[m].map((s) => {
        const crudo = UI_PREDETERMINADA.sectionImages[m];
        const v = crudo && typeof crudo === 'object' ? crudo[s.clave] : undefined;
        return [s.clave, typeof v === 'string' && v ? v : s.porDefecto];
      }));
      return concluir(await escribir(m, partes, (a) => ({
        kpis: parte === 'kpis' ? normalizarKpis(m, UI_PREDETERMINADA.kpis[m] ?? []) : a.kpis,
        fondos: parte === 'fondos' ? normalizarFondos(m, UI_PREDETERMINADA.backgrounds[m] ?? []) : a.fondos,
        imagenesSeccion: parte === 'fondos' ? secciones : a.imagenesSeccion
      }), version, {
        action: 'RESTAURACIÓN', recordId: parte === 'kpis' ? 'kpis' : 'backgrounds',
        details: `Valores predeterminados de ${parte === 'kpis' ? 'KPIs' : 'imágenes de fondo'} restaurados para '${NOMBRES_MODULO_UI[m]}' por ${firmaDe()}`
      }));
    })
  };
}

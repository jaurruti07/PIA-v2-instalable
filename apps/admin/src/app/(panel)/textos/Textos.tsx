'use client';
// «Textos e idiomas»: TODOS los textos del sitio público, en español y en los 7 idiomas de traducción
// (pia_textos_i18n → paquetes i18n_*). Ver docs/traducciones.md.
//
// - Español: lo edita el módulo de cada página (portal: encabezado, pie y portada).
// - Traducciones: el módulo «Guía multilingüe» (multilingual-guide). El administrador, todo.
// - Cada texto se guarda solo (control de concurrencia por texto: si otro operador lo cambió, se
//   avisa y se recarga). Lo guardado o importado por una persona queda «Revisado».
// - Textos sin marcadores: se escriben tal como se ven (los saltillos con un solo apóstrofo; el panel
//   los convierte). Con marcadores ({total}, <b>…</b>, plurales): se validan con el mismo analizador
//   ICU del sitio y se explica el error.
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  ETIQUETAS_ESTADO, NOMBRES_ESPACIO, NOMBRES_IDIOMA_TEXTOS, RUTA_DE_ESPACIO,
  esAdmin, espanolVisible, filtrarFilas, prepararValor, puedeGestionar, textoEditable, totalesDe,
  type CambioTraduccion, type EstadoTexto, type FilaTexto, type FiltroFilas, type VistaIdioma
} from '@pia/datos/admin';
import { ESPACIOS_TEXTOS, IDIOMAS_TEXTOS, type EspacioTextos, type IdiomaTextos } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { useCambiosSinGuardar, useConfirmarDescarte } from '@/components/CambiosPendientes';
import { useConfirmar } from '@/components/Confirmar';
import { useSesion } from '@/components/Sesion';
import { BotonRecorrido } from '@/components/Recorrido';
import { EnlaceSitioPublico } from '@/components/EnlaceSitioPublico';
import { avisoEspaciosNormalizados } from '@pia/datos/admin';
import { datos } from '@/lib/datos';
import { esConflicto, esSinCambios, mensajeError, SIN_CAMBIOS } from '@/lib/errores';
import { useCarga } from '@/lib/useCarga';
import { ExcelTextos } from './ExcelTextos';
import { plural } from '@/lib/formato';

const POR_PAGINA = 40;
const CLASE_ESTADO: Record<EstadoTexto, string> = {
  revisado: 'insignia verde', desactualizado: 'insignia ambar', borrador: 'insignia azul', faltante: 'insignia', no_traducir: 'insignia'
};

interface PropsTextos {
  /**
   * Solo los textos de estas partes del sitio (pestaña «Textos de la página» del espacio de un módulo).
   * Sin valor: todas (pantalla «Textos e idiomas»).
   */
  espacios?: readonly EspacioTextos[] | undefined;
  /** Dentro de otra pantalla: título h2 y sin el enlace general al sitio. */
  incrustado?: boolean | undefined;
}

export function Textos({ espacios, incrustado = false }: PropsTextos = {}) {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const confirmarDescarte = useConfirmarDescarte();
  // La clave técnica solo interesa a administración y a quien traduce (Excel, catálogos).
  const sesion = useSesion();
  const perfilActivo = sesion.tipo === 'activo' ? sesion.perfil : null;
  const verClave = esAdmin(perfilActivo) || puedeGestionar(perfilActivo, 'multilingual-guide');
  const [idioma, setIdioma] = useState<IdiomaTextos>('es');
  const cargar = useCallback(() => datos().leerTextosIdioma(idioma), [idioma]);
  const { valor: vista, error, recargar, fijar } = useCarga<VistaIdioma>(cargar);
  const [filtro, fijarFiltro] = useState<FiltroFilas>({ estado: '', espacio: '', buscar: '' });
  const [pagina, setPagina] = useState(0);
  const setFiltro = (f: (x: FiltroFilas) => FiltroFilas) => { fijarFiltro(f); setPagina(0); };
  const [ocupado, setOcupado] = useState(false);
  const [sinGuardar, setSinGuardar] = useState(0);

  const vigente = vista?.idioma === idioma ? vista : null;
  // Con partes fijas (espacio de un módulo), la vista se reduce a esas partes: filas y totales.
  // Sin partes fijas, una cuenta que edita algunas partes ve solo esas (lista y «Página o parte»): las de
  // módulos que no tiene no le sirven y la confundían. Si no puede editar ninguna, las ve para leer.
  const actual = useMemo(() => {
    if (!vigente) return vigente;
    const partes = espacios ?? (vigente.editables.length ? vigente.editables : null);
    if (!partes) return vigente;
    const filasModulo = vigente.filas.filter((f) => partes.includes(f.espacio));
    return { ...vigente, filas: filasModulo, totales: totalesDe(filasModulo), editables: vigente.editables.filter((e) => partes.includes(e)) };
  }, [vigente, espacios]);
  // Solo las partes que la cuenta puede leer (las que tienen filas en su vista), no todo el catálogo.
  const opcionesEspacio = useMemo(() => {
    const conFilas = new Set(actual?.filas.map((f) => f.espacio));
    return (espacios ?? ESPACIOS_TEXTOS).filter((e) => conFilas.has(e));
  }, [actual, espacios]);
  const filas = useMemo(() => (actual ? filtrarFilas(actual.filas, filtro) : []), [actual, filtro]);
  const paginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
  const visibles = filas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  const esEs = idioma === 'es';

  // Salir de la pantalla (menú, historial, recarga, cerrar sesión) con textos sin guardar pregunta antes.
  useCambiosSinGuardar(sinGuardar > 0);

  /** Cambiar de idioma, de página o de filtro desmonta las filas: con cambios sin guardar, se pregunta. */
  const puedeDescartar = () => confirmarDescarte(`Hay ${plural(sinGuardar, 'texto', 'textos')} sin guardar en esta lista. Si continúa, se perderán.`);

  const cambiarIdioma = async (nuevo: IdiomaTextos) => {
    if (!(await puedeDescartar())) return;
    setSinGuardar(0);
    setPagina(0);
    setIdioma(nuevo);
  };

  const irAPagina = async (n: number) => {
    if (!(await puedeDescartar())) return;
    setPagina(n);
  };

  const guardar = async (cambio: CambioTraduccion, exito: string): Promise<boolean> => {
    setOcupado(true);
    try {
      const r = await datos().guardarTexto(cambio);
      fijar(r.vista);
      const espacios = avisoEspaciosNormalizados(r.espaciosNormalizados ? [{ campo: 'texto', n: r.espaciosNormalizados }] : undefined);
      avisar(`${exito}${espacios ? ` ${espacios}` : ''}${r.bitacoraFallida ? ' Aviso: no se pudo registrar en la bitácora.' : ''}`, r.bitacoraFallida ? 'error' : 'exito');
      return true;
    } catch (e) {
      // Igual a lo guardado (p. ej. solo espacios al final): no se escribió nada; la fila vuelve a lo guardado.
      if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); return true; }
      if (esConflicto(e)) recargar();
      avisar(mensajeError(e), 'error');
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const marcarRevisados = async () => {
    if (!actual) return;
    const candidatas = filas.filter((f) => f.estado === 'borrador' || f.estado === 'desactualizado');
    if (!candidatas.length) return;
    if (!(await confirmar({
      titulo: 'Marcar como revisado',
      mensaje: `${plural(candidatas.length, 'texto', 'textos')} de la lista filtrada (borradores y desactualizados) ${candidatas.length === 1 ? 'quedará' : 'quedarán'} como «Revisado» con su texto actual. Hágalo solo si un hablante del idioma los revisó.`,
      accion: 'Marcar como revisado'
    }))) return;
    const cambios: CambioTraduccion[] = candidatas.filter((f) => actual.editables.includes(f.espacio)).map((f) => ({
      idioma, espacio: f.espacio, clave: f.clave, valor: f.propio, estado: 'revisado', esReferencia: f.esVigente, version: f.version
    }));
    await aplicarLote(cambios, 'Textos marcados como revisados');
  };

  const aplicarLote = async (cambios: CambioTraduccion[], descripcion: string) => {
    setOcupado(true);
    try {
      const r = await datos().aplicarCambiosTextos(cambios, descripcion);
      const partes = [`${plural(r.aplicados, 'texto aplicado', 'textos aplicados')}.`];
      if (r.conflictos.length) partes.push(`${r.conflictos.length} no se aplicaron porque otro operador los cambió.`);
      if (r.fallidos.length) partes.push(`${r.fallidos.length} fallaron: ${r.fallidos[0]?.motivo ?? ''}`);
      if (r.paquetesPendientes.length) partes.push('No se pudo actualizar el sitio público: use «Republicar».');
      const espacios = avisoEspaciosNormalizados(r.espaciosNormalizados ? [{ campo: 'texto', n: r.espaciosNormalizados }] : undefined);
      if (espacios) partes.push(espacios);
      avisar(partes.join(' '), r.fallidos.length || r.paquetesPendientes.length ? 'error' : 'exito');
      recargar();
      return r;
    } catch (e) {
      avisar(mensajeError(e), 'error');
      return null;
    } finally {
      setOcupado(false);
    }
  };

  const republicar = async () => {
    setOcupado(true);
    try {
      const fallidas = await datos().republicarTextos(idioma);
      avisar(fallidas.length ? `No se pudieron publicar: ${fallidas.join(', ')}.` : `Textos de ${NOMBRES_IDIOMA_TEXTOS[idioma]} publicados de nuevo.`, fallidas.length ? 'error' : 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado(false);
    }
  };

  const unico = espacios?.length === 1 ? espacios[0] : undefined;
  const espacioRuta = filtro.espacio || unico;
  const ruta = espacioRuta ? RUTA_DE_ESPACIO[espacioRuta] : '';
  const t = actual?.totales;

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        {incrustado ? <h2>Textos de la página</h2> : <h1>Textos e idiomas</h1>}
        {incrustado ? null : <BotonRecorrido />}
        <EnlaceSitioPublico idioma={idioma} ruta={ruta} />
      </div>
      {incrustado ? (
        <p className="tenue">
          Títulos, explicaciones y botones de esta página del sitio público. Cada texto se guarda y se publica por separado. Para
          traducir, elija el idioma (las traducciones las edita el módulo «Guía multilingüe»).
        </p>
      ) : (
        <p className="tenue">
          Todos los textos del sitio público, en español y en cada idioma. El español de cada página lo edita su módulo; las traducciones,
          el módulo «Guía multilingüe». Cada texto se guarda y se publica por separado. Las traducciones a idiomas mayas del catálogo son
          borradores automáticos: al guardarlas o importarlas quedan como «Revisado».
        </p>
      )}

      <div className="filtros">
        <div className="campo">
          <label htmlFor="textos-idioma">Idioma</label>
          <select id="textos-idioma" value={idioma} onChange={(e) => { void cambiarIdioma(e.target.value as IdiomaTextos); }} disabled={ocupado}>
            {IDIOMAS_TEXTOS.map((i) => <option key={i} value={i}>{NOMBRES_IDIOMA_TEXTOS[i]} ({i})</option>)}
          </select>
        </div>
        {unico ? null : <div className="campo">
          <label htmlFor="textos-espacio">Página o parte</label>
          <select id="textos-espacio" value={filtro.espacio ?? ''} disabled={sinGuardar > 0} aria-describedby={sinGuardar ? 'textos-filtro-bloqueado' : undefined} onChange={(e) => setFiltro((f) => ({ ...f, espacio: e.target.value as EspacioTextos | '' }))}>
            <option value="">Todas</option>
            {opcionesEspacio.map((e) => <option key={e} value={e}>{NOMBRES_ESPACIO[e]}</option>)}
          </select>
        </div>}
        <div className="campo">
          <label htmlFor="textos-estado">Estado</label>
          <select id="textos-estado" value={filtro.estado ?? ''} disabled={sinGuardar > 0} aria-describedby={sinGuardar ? 'textos-filtro-bloqueado' : undefined} onChange={(e) => setFiltro((f) => ({ ...f, estado: e.target.value as FiltroFilas['estado'] }))}>
            <option value="">Todos</option>
            <option value="personalizado">{esEs ? 'Editados en el panel' : 'Con traducción guardada en el panel'}</option>
            {esEs ? null : (['faltante', 'borrador', 'desactualizado', 'revisado', 'no_traducir'] as const).map((s) => <option key={s} value={s}>{ETIQUETAS_ESTADO[s]}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="textos-buscar">Buscar texto</label>
          <input id="textos-buscar" type="search" value={filtro.buscar ?? ''} maxLength={100} disabled={sinGuardar > 0} aria-describedby={sinGuardar ? 'textos-filtro-bloqueado' : undefined} onChange={(e) => setFiltro((f) => ({ ...f, buscar: e.target.value }))} />
        </div>
        {/* Cambiar el filtro desmontaría las filas editadas: mientras haya cambios sin guardar, queda fijo. */}
        {sinGuardar ? <p className="ayuda" id="textos-filtro-bloqueado">Guarde o deshaga {sinGuardar === 1 ? 'el cambio' : `los ${sinGuardar} cambios`} sin guardar para cambiar el filtro.</p> : null}
      </div>

      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!actual ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          {esEs ? (
            <p className="tenue" role="status" data-prueba="totales">
              {actual.filas.length} textos · {actual.filas.filter((f) => f.esSobrescrito).length} editados en el panel
            </p>
          ) : t ? (
            <ul className="totales-idioma" aria-label={`Estado de ${NOMBRES_IDIOMA_TEXTOS[idioma]}`} data-prueba="totales">
              <li><strong>{t.total}</strong> textos</li>
              <li><strong>{t.traducidos}</strong> traducidos ({Math.floor((t.traducidos / Math.max(1, t.total)) * 100)} %)</li>
              {(['revisado', 'borrador', 'faltante', 'desactualizado', 'no_traducir'] as const).map((s) => (
                <li key={s}>
                  <button type="button" className="enlace" disabled={sinGuardar > 0} onClick={() => setFiltro((f) => ({ ...f, estado: s }))}>
                    <strong>{t[s]}</strong> {ETIQUETAS_ESTADO[s].toLowerCase()}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {!actual.editables.length ? (
            <p className="aviso-fijo aviso-info" data-prueba="textos-solo-lectura">
              Su cuenta puede ver estos textos pero no editarlos en este idioma: cada persona edita solo los textos de los módulos
              que tiene asignados. Si necesita editarlos, pida el módulo a un administrador.
            </p>
          ) : new Set(actual.filas.map((f) => f.espacio)).size > actual.editables.length ? (
            <p className="aviso-fijo aviso-info" data-prueba="textos-solo-lectura">
              Algunos textos se ven pero no se pueden editar: pertenecen a módulos que su cuenta no tiene asignados (cada persona
              edita solo los textos de sus módulos). Si necesita editarlos, pida el módulo a un administrador.
            </p>
          ) : null}

          <div className="acciones">
            <ExcelTextos idioma={idioma} ocupado={ocupado} aplicarLote={aplicarLote} />
            {!esEs && actual.editables.length ? (
              <button type="button" className="boton secundario" disabled={ocupado} onClick={() => { void marcarRevisados(); }}>
                Marcar como revisado (lista filtrada)
              </button>
            ) : null}
            {actual.editables.length ? (
              <button type="button" className="boton secundario" disabled={ocupado} onClick={() => { void republicar(); }}>Republicar</button>
            ) : null}
          </div>

          <p className="tenue" role="status">{filas.length} de {actual.filas.length} textos{paginas > 1 ? ` · página ${pagina + 1} de ${paginas}` : ''}.</p>
          <ul className="lista-textos">
            {visibles.map((f) => (
              <FilaEditable key={`${idioma}|${f.espacio}|${f.clave}|${f.version}|${f.esVigente}`} idioma={idioma} fila={f}
                editable={actual.editables.includes(f.espacio)} ocupado={ocupado} onGuardar={guardar} verClave={verClave}
                onCambio={(d) => setSinGuardar((n) => Math.max(0, n + d))} />
            ))}
          </ul>
          {paginas > 1 ? (
            <nav className="paginacion" aria-label="Páginas de textos">
              <button type="button" className="boton secundario pequeno" disabled={pagina === 0} onClick={() => { void irAPagina(pagina - 1); }}>Anterior</button>
              <span>{pagina + 1} / {paginas}</span>
              <button type="button" className="boton secundario pequeno" disabled={pagina + 1 >= paginas} onClick={() => { void irAPagina(pagina + 1); }}>Siguiente</button>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}

/** Nombre del texto para personas: la descripción del catálogo, o la clave si no tiene. */
function etiquetaHumana(f: FilaTexto): string {
  const c = f.contexto.trim();
  return c && c !== f.espacio ? c.replace(/\.$/, '') : `${f.espacio}:${f.clave}`;
}

interface PropsFila {
  idioma: IdiomaTextos;
  fila: FilaTexto;
  editable: boolean;
  ocupado: boolean;
  onGuardar: (c: CambioTraduccion, exito: string) => Promise<boolean>;
  onCambio: (delta: number) => void;
  /** Mostrar la clave técnica (plegada) en la fila. */
  verClave: boolean;
}

function FilaEditable({ idioma, fila: f, editable, ocupado, onGuardar, onCambio, verClave }: PropsFila) {
  const esEs = idioma === 'es';
  const inicial = esEs ? espanolVisible(f) : (f.estado === 'faltante' || f.estado === 'no_traducir' ? '' : textoEditable(f));
  const [valor, setValor] = useState(inicial);
  const conCambio = valor !== inicial;
  // Antes de pintar (como useCambiosSinGuardar): el contador de la lista y la guarda de Atrás cambian
  // junto con la insignia de la fila.
  useLayoutEffect(() => {
    if (!conCambio) return;
    onCambio(1);
    return () => onCambio(-1);
  }, [conCambio, onCambio]);

  const preparado = conCambio && valor.trim() ? prepararValor(f, valor) : null;
  const error = preparado?.error ?? '';
  const id = `t-${f.espacio}-${f.clave}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  const tieneOverride = Boolean(f.sobrescritura);
  const multilinea = f.esCatalogo.length > 80 || f.esCatalogo.includes('\n');
  const claveFila = `${f.espacio}:${f.clave}`;
  /** Nombre de los botones de la fila: la acción visible y a qué texto se aplica. */
  const de = (accion: string) => `${accion}: ${claveFila} (${NOMBRES_IDIOMA_TEXTOS[idioma]})`;
  const describe = [`${id}-es`, `${id}-ctx`, error ? `${id}-err` : '', f.plano ? '' : `${id}-icu`].filter(Boolean).join(' ');
  const cambio = (valorIcu: string | null, estado: CambioTraduccion['estado'] = 'revisado'): CambioTraduccion => ({
    idioma, espacio: f.espacio, clave: f.clave, valor: valorIcu, estado, esReferencia: f.esVigente, version: f.version
  });

  const guardar = () => {
    if (!preparado || preparado.error) return;
    // Si se guardó, la fila se vuelve a montar con la versión nueva; si no había cambios, vuelve a lo guardado.
    void onGuardar(cambio(preparado.valor ?? null), 'Texto guardado.').then((ok) => { if (ok) setValor(inicial); });
  };

  return (
    <li className={`texto-editable${tieneOverride ? ' modificado' : ''}${conCambio ? ' con-cambio' : ''}${error ? ' con-error' : ''}`} data-clave={`${f.espacio}:${f.clave}`}>
      <div className="texto-cabecera">
        {/* Nombre para personas (la descripción del catálogo); la clave técnica queda como dato secundario. */}
        <h3>
          <label htmlFor={id} id={`${id}-lbl`}>{etiquetaHumana(f)}</label>
        </h3>
        {/* Nombre accesible propio de cada campo: la descripción puede repetirse entre textos de la misma
            sección («Todas las páginas…»), así que se le suma la clave y el idioma. */}
        <span className="solo-lectores" id={`${id}-nombre`}>{`(${claveFila}, ${NOMBRES_IDIOMA_TEXTOS[idioma]})`}</span>
        {verClave ? (
          <details className="clave-texto">
            <summary>Clave técnica</summary>
            <code>{f.espacio}:{f.clave}</code>
          </details>
        ) : null}
        <span>
          {esEs
            ? (f.esSobrescrito ? <span className="insignia azul">Editado</span> : <span className="insignia">Original</span>)
            : <span className={CLASE_ESTADO[f.estado]} data-prueba="estado">{ETIQUETAS_ESTADO[f.estado]}</span>}
          {conCambio ? <> <span className="insignia ambar">Sin guardar</span></> : null}
        </span>
      </div>
      <p className="ayuda" id={`${id}-ctx`}>{NOMBRES_ESPACIO[f.espacio]}</p>
      <p className="texto-original" id={`${id}-es`} lang="es">
        <span className="etiqueta">{esEs ? 'Texto original: ' : 'Español: '}</span>{esEs ? espanolVisible({ esCatalogo: f.esCatalogo, esVigente: f.esCatalogo }) : espanolVisible(f)}
      </p>
      {f.plano ? null : (
        <p className="ayuda" id={`${id}-icu`}>
          Tiene marcadores: copie tal cual lo que va entre llaves (<code>{'{…}'}</code>) y las etiquetas (<code>{'<b>…</b>'}</code>); no los
          traduzca. Un apóstrofo pegado a una llave se escribe doble (<code>{"Je''{total}"}</code>).
        </p>
      )}
      {multilinea ? (
        <textarea id={id} value={valor} onChange={(e) => setValor(e.target.value)} disabled={ocupado || !editable} lang={idioma}
          placeholder={esEs ? '' : 'Sin traducir: se muestra el español'} aria-invalid={error ? true : undefined} aria-labelledby={`${id}-lbl ${id}-nombre`} aria-describedby={describe} maxLength={4000} />
      ) : (
        <input id={id} type="text" value={valor} onChange={(e) => setValor(e.target.value)} disabled={ocupado || !editable} lang={idioma}
          placeholder={esEs ? '' : 'Sin traducir: se muestra el español'} aria-invalid={error ? true : undefined} aria-labelledby={`${id}-lbl ${id}-nombre`} aria-describedby={describe} maxLength={4000} />
      )}
      {error ? <p className="error-campo" id={`${id}-err`} role="alert">{error}</p> : null}
      {editable ? (
        <div className="texto-pie">
          <span />
          <span className="acciones">
            {conCambio ? <button type="button" className="boton secundario pequeno" onClick={() => setValor(inicial)} disabled={ocupado} aria-label={de('Deshacer')}>Deshacer</button> : null}
            {conCambio ? (
              <button type="button" className="boton primario pequeno" onClick={guardar} disabled={ocupado || !preparado || !!error} aria-label={de('Guardar')}>Guardar</button>
            ) : null}
            {!esEs && !conCambio && (f.estado === 'borrador' || f.estado === 'desactualizado') && f.propio ? (
              <button type="button" className="boton secundario pequeno" disabled={ocupado} aria-label={de('Marcar como revisado')}
                onClick={() => { void onGuardar(cambio(f.propio), 'Texto marcado como revisado.'); }}>Marcar como revisado</button>
            ) : null}
            {!esEs && !conCambio && f.estado !== 'no_traducir' ? (
              <button type="button" className="boton secundario pequeno" disabled={ocupado}
                title="Nombres propios, siglas o cifras que se quedan igual que en español" aria-label={de('No requiere traducción')}
                onClick={() => { void onGuardar(cambio(f.esVigente, 'no_traducir'), 'Marcado: no requiere traducción.'); }}>No requiere traducción</button>
            ) : null}
            {tieneOverride && !conCambio ? (
              <button type="button" className="boton secundario pequeno" disabled={ocupado} aria-label={de('Restaurar')}
                onClick={() => { void onGuardar(cambio(null), 'Texto restaurado al del catálogo.'); }}>Restaurar</button>
            ) : null}
          </span>
        </div>
      ) : null}
    </li>
  );
}

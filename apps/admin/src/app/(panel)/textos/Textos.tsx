'use client';
// Textos del sitio público (pia_site_texts -> paquetes texts_<módulo>): portal (portada, encabezado y
// pie) y las páginas de Directorio, Tableros, Canales y Riesgo. El catálogo de claves sale de los
// mensajes del sitio nuevo (apps/publico/messages/es/*.json, objeto `editables`), generado en
// @pia/datos. Solo se editan textos en español y como texto plano. Las traducciones a otros idiomas se
// manejan en «Guía multilingüe» (diccionario).
//
// Concurrencia por texto: si otro operador cambió uno de los textos que usted editó, no se guarda
// nada, se marcan esos textos con el valor vigente y sus cambios se conservan para volver a guardar.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  limpiarTextoEditable, problemaTexto,
  type AlcanceRestaurar, type EstadoTextos, type ModuloTextos, type ResumenTextos, type TextoAdmin
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';

type Borradores = Record<string, string>;

function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function Textos() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const { valor: resumen, error: errorResumen, recargar: recargarResumen } = useCarga<ResumenTextos[]>(useCallback(() => datos().resumenTextos(), []));
  const [modulo, setModulo] = useState<ModuloTextos | null>(null);
  const moduloActivo = modulo ?? resumen?.[0]?.modulo ?? null;
  const cargar = useCallback(() => (moduloActivo ? datos().leerTextos(moduloActivo) : Promise.resolve(null)), [moduloActivo]);
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoTextos | null>(cargar);
  const [borradores, setBorradores] = useState<Borradores>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enConflicto, setEnConflicto] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [seccion, setSeccion] = useState('');
  const [soloPersonalizados, setSoloPersonalizados] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const pendientes = useMemo(() => {
    if (!estado) return [];
    return estado.textos.filter((t) => borradores[t.clave] !== undefined && borradores[t.clave] !== t.actual);
  }, [estado, borradores]);

  // Aviso del navegador al salir con cambios sin guardar.
  useEffect(() => {
    if (!pendientes.length) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [pendientes.length]);

  const cambiarModulo = async (m: ModuloTextos) => {
    if (pendientes.length && !(await confirmar({
      titulo: 'Descartar cambios', mensaje: `Tiene ${pendientes.length} texto(s) sin guardar. ¿Descartarlos y cambiar de módulo?`, accion: 'Descartar', peligro: true
    }))) return;
    setBorradores({});
    setErrores({});
    setSeccion('');
    setModulo(m);
  };

  const editar = (t: TextoAdmin, valor: string) => {
    setBorradores((b) => ({ ...b, [t.clave]: valor }));
    setErrores((e) => {
      if (!(t.clave in e)) return e;
      return Object.fromEntries(Object.entries(e).filter(([k]) => k !== t.clave));
    });
  };

  const problemaLocal = (t: TextoAdmin): string => {
    const b = borradores[t.clave];
    if (b === undefined || b === t.actual) return '';
    return problemaTexto(t, limpiarTextoEditable(b, t.multilinea));
  };

  const guardar = async () => {
    if (!estado || !pendientes.length) return;
    const locales = Object.fromEntries(pendientes.map((t) => [t.clave, problemaLocal(t)]).filter(([, p]) => p));
    if (Object.keys(locales).length) {
      setErrores(locales);
      avisar(`Revise ${Object.keys(locales).length} texto(s) marcados antes de guardar.`, 'error');
      return;
    }
    setOcupado(true);
    try {
      const r = await datos().guardarTextos(estado.modulo, pendientes.map((t) => ({ clave: t.clave, valor: borradores[t.clave] ?? '', version: t.version })));
      fijar(r.valor);
      setBorradores({});
      setErrores({});
      setEnConflicto([]);
      recargarResumen();
      const [texto, tipo] = avisoResultado(r, `Se guardaron ${pendientes.length} texto(s). El sitio público ya los muestra.`);
      avisar(texto, tipo);
    } catch (e) {
      setErrores(camposError(e));
      if (esConflicto(e)) {
        // Se recarga para tener los valores y versiones vigentes; los borradores se conservan y basta
        // con volver a guardar para aplicar los suyos sobre lo vigente.
        setEnConflicto(Object.keys(camposError(e)));
        recargar();
      }
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado(false);
    }
  };

  const descartar = async () => {
    if (await confirmar({ titulo: 'Descartar cambios', mensaje: `¿Descartar ${pendientes.length} cambio(s) sin guardar?`, accion: 'Descartar', peligro: true })) {
      setBorradores({});
      setErrores({});
    }
  };

  const restaurar = async (alcance: AlcanceRestaurar, descripcion: string, claves: string[]) => {
    if (!estado || !claves.length) return;
    if (!(await confirmar({
      titulo: 'Restaurar textos originales',
      mensaje: `${descripcion}: ${claves.length} texto(s) volverán al texto original del sitio. Se actualizará el sitio público y quedará en la bitácora.`,
      accion: 'Restaurar', peligro: true
    }))) return;
    const versiones = Object.fromEntries([...estado.textos, ...estado.huerfanos].filter((t) => claves.includes(t.clave)).map((t) => [t.clave, t.version]));
    setOcupado(true);
    try {
      const r = await datos().restaurarTextos(estado.modulo, alcance, versiones);
      fijar(r.valor);
      setBorradores((b) => Object.fromEntries(Object.entries(b).filter(([k]) => !claves.includes(k))));
      recargarResumen();
      const [texto, tipo] = avisoResultado(r, `${claves.length} texto(s) restaurados al original.`);
      avisar(texto, tipo);
    } catch (e) {
      if (esConflicto(e)) recargar();
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado(false);
    }
  };

  const q = normalizar(busqueda.trim());
  const visibles = (estado?.textos ?? []).filter((t) =>
    (!seccion || t.seccion === seccion)
    && (!soloPersonalizados || t.modificado || borradores[t.clave] !== undefined)
    && (!q || normalizar([t.clave, t.etiqueta, t.descripcion, t.actual, t.porDefecto, borradores[t.clave] ?? ''].join(' ')).includes(q)));
  const personalizados = estado?.textos.filter((t) => t.modificado) ?? [];

  if (errorResumen) return <section className="seccion"><h1>Textos del sitio</h1><p className="error-formulario" role="alert">{errorResumen}</p></section>;

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Textos del sitio</h1>
      </div>
      <p className="tenue">
        Textos en español de la portada y de las páginas públicas. Se guardan como texto plano (sin HTML) y se publican al
        guardar. Las traducciones a otros idiomas se manejan en «Guía multilingüe».
      </p>
      {!resumen ? <p role="status">Cargando…</p> : !resumen.length ? (
        <p className="aviso-fijo aviso-info">Su cuenta no tiene módulos con textos editables.</p>
      ) : (
        <>
          <div className="filtros">
            <div className="campo">
              <label htmlFor="textos-modulo">Página</label>
              <select id="textos-modulo" value={moduloActivo ?? ''} onChange={(e) => { void cambiarModulo(e.target.value as ModuloTextos); }} disabled={ocupado}>
                {resumen.map((r) => <option key={r.modulo} value={r.modulo}>{r.titulo} ({r.modificados} personalizados de {r.total})</option>)}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="textos-buscar">Buscar texto, etiqueta o clave</label>
              <input id="textos-buscar" type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} maxLength={100} />
            </div>
            <div className="campo">
              <label htmlFor="textos-seccion">Sección</label>
              <select id="textos-seccion" value={seccion} onChange={(e) => setSeccion(e.target.value)}>
                <option value="">Todas</option>
                {estado?.secciones.map((s) => <option key={s.id} value={s.id}>{s.etiqueta}</option>)}
              </select>
            </div>
            <label className="casilla">
              <input type="checkbox" checked={soloPersonalizados} onChange={(e) => setSoloPersonalizados(e.target.checked)} />
              <span>Solo personalizados o con cambios</span>
            </label>
          </div>
          {error ? <p className="error-formulario" role="alert">{error}</p> : null}
          {!estado ? (error ? null : <p role="status">Cargando…</p>) : (
            <>
              <div className="acciones">
                <span className="tenue">
                  Página pública: <code>{estado.ruta}</code> · {personalizados.length} de {estado.textos.length} personalizados
                  {estado.actualizado ? ` · última edición ${estado.actualizado.slice(0, 16).replace('T', ' ')}` : ''}
                </span>
                <button type="button" className="boton secundario" disabled={ocupado || !personalizados.length}
                  onClick={() => { void restaurar({ tipo: 'todo' }, `Toda la página «${estado.titulo}»`, personalizados.map((t) => t.clave)); }}>
                  Restaurar toda la página
                </button>
              </div>
              {estado.huerfanos.length ? (
                <div className="aviso-fijo aviso-info" role="status">
                  <p>Hay {estado.huerfanos.length} texto(s) guardados que el sitio público nuevo ya no usa ({estado.huerfanos.map((h) => h.clave).join(', ')}).</p>
                  <button type="button" className="boton secundario pequeno" disabled={ocupado}
                    onClick={() => { void restaurar({ tipo: 'huerfanos' }, 'Ediciones sin uso', estado.huerfanos.map((h) => h.clave)); }}>
                    Quitarlos
                  </button>
                </div>
              ) : null}
              <p className="tenue" role="status">{visibles.length} de {estado.textos.length} textos.</p>
              {estado.secciones.filter((s) => visibles.some((t) => t.seccion === s.id)).map((s) => {
                const deSeccion = visibles.filter((t) => t.seccion === s.id);
                const editadosSeccion = estado.textos.filter((t) => t.seccion === s.id && t.modificado);
                return (
                  <section key={s.id} aria-labelledby={`sec-${s.id}`}>
                    <div className="titulo-seccion">
                      <h2 id={`sec-${s.id}`}>{s.etiqueta}</h2>
                      <button type="button" className="boton secundario pequeno" disabled={ocupado || !editadosSeccion.length}
                        onClick={() => { void restaurar({ tipo: 'seccion', seccion: s.id }, `Sección «${s.etiqueta}»`, editadosSeccion.map((t) => t.clave)); }}>
                        Restaurar sección
                      </button>
                    </div>
                    {s.descripcion ? <p className="tenue">{s.descripcion}</p> : null}
                    <ul className="lista-textos">
                      {deSeccion.map((t) => (
                        <FilaTexto key={t.clave} texto={t} borrador={borradores[t.clave]} error={errores[t.clave] || problemaLocal(t)}
                          ocupado={ocupado} conflicto={enConflicto.includes(t.clave)} onEditar={(v) => editar(t, v)}
                          onDeshacer={() => setBorradores((b) => Object.fromEntries(Object.entries(b).filter(([k]) => k !== t.clave)))}
                          onRestaurar={() => { void restaurar({ tipo: 'clave', clave: t.clave }, `«${t.etiqueta}»`, [t.clave]); }} />
                      ))}
                    </ul>
                  </section>
                );
              })}
              {pendientes.length ? (
                <div className="barra-cambios" role="region" aria-label="Cambios sin guardar">
                  <p>{pendientes.length} texto(s) con cambios sin guardar.</p>
                  <div className="acciones">
                    <button type="button" className="boton secundario" onClick={() => { void descartar(); }} disabled={ocupado}>Descartar</button>
                    <button type="button" className="boton primario" onClick={() => { void guardar(); }} disabled={ocupado}>
                      {ocupado ? 'Guardando…' : `Guardar ${pendientes.length} cambio(s)`}
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
}

interface PropsFila {
  texto: TextoAdmin;
  borrador: string | undefined;
  error: string;
  ocupado: boolean;
  conflicto: boolean;
  onEditar: (v: string) => void;
  onDeshacer: () => void;
  onRestaurar: () => void;
}

function FilaTexto({ texto: t, borrador, error, ocupado, conflicto, onEditar, onDeshacer, onRestaurar }: PropsFila) {
  const id = `texto-${t.clave.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const valor = borrador ?? t.actual;
  const conCambio = borrador !== undefined && borrador !== t.actual;
  const largo = limpiarTextoEditable(valor, t.multilinea).length;
  const clases = ['texto-editable', t.modificado ? 'modificado' : '', conCambio ? 'con-cambio' : '', error ? 'con-error' : ''].filter(Boolean).join(' ');
  const describe = [`${id}-original`, `${id}-contador`, error ? `${id}-error` : '', t.descripcion ? `${id}-ayuda` : ''].filter(Boolean).join(' ');
  return (
    <li className={clases}>
      <div className="texto-cabecera">
        <h3><label htmlFor={id}>{t.etiqueta}</label></h3>
        <span>
          {t.modificado ? <span className="insignia azul">Personalizado</span> : <span className="insignia">Original</span>}
          {conCambio ? <> <span className="insignia ambar">Sin guardar</span></> : null}
        </span>
      </div>
      <div className="texto-clave"><code>{t.clave}</code></div>
      {t.descripcion ? <p className="ayuda" id={`${id}-ayuda`}>{t.descripcion}</p> : null}
      <p className="texto-original" id={`${id}-original`}><span className="etiqueta">Texto original: </span>{t.porDefecto}</p>
      {t.multilinea ? (
        <textarea id={id} value={valor} onChange={(e) => onEditar(e.target.value)} disabled={ocupado}
          aria-invalid={error ? true : undefined} aria-describedby={describe} />
      ) : (
        <input id={id} type="text" value={valor} onChange={(e) => onEditar(e.target.value)} disabled={ocupado}
          aria-invalid={error ? true : undefined} aria-describedby={describe} />
      )}
      <p id={`${id}-contador`} className={`contador${largo > t.maximo ? ' excedido' : ''}`}>{largo} / {t.maximo} caracteres</p>
      {error ? <p className="error-campo" id={`${id}-error`}>{error}{conflicto ? ` Texto vigente ahora: «${t.actual}». Para aplicar el suyo, vuelva a guardar.` : ''}</p> : null}
      <div className="texto-pie">
        <span />
        <span className="acciones">
          {conCambio ? <button type="button" className="boton secundario pequeno" onClick={onDeshacer} disabled={ocupado}>Deshacer</button> : null}
          {t.modificado ? <button type="button" className="boton secundario pequeno" onClick={onRestaurar} disabled={ocupado}>Restaurar original</button> : null}
        </span>
      </div>
    </li>
  );
}

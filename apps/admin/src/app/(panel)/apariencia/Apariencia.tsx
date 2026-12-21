'use client';
// KPIs e imágenes de fondo de cada módulo (pia_modules_ui_kpis, pia_modules_ui_backgrounds,
// pia_modules_ui_section_images -> paquete público `ui_config`). Cada cambio reemplaza la lista de la
// parte editada con la versión leída del módulo: si otro operador guardó antes, se recarga y se avisa.
// Los KPI del portal son las «Métricas de portada» (otra pantalla).
import { useCallback, useId, useMemo, useState } from 'react';
import { useCambiosSinGuardar, useConfirmarDescarte } from '@/components/CambiosPendientes';
import {
  MODULOS_UI, NOMBRES_MODULO_UI, SECCIONES_IMAGEN, duenoUi, estadoImagen, puedeGestionar,
  type EstadoUiModulo, type FondoAdmin, type KpiAdmin, type ModuloUi, type ResultadoEscritura
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { useSesion } from '@/components/Sesion';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { BotonRecorrido } from '@/components/Recorrido';
import { EnlaceSitioPublico } from '@/components/EnlaceSitioPublico';
import { BotonEditar, BotonEliminar, Tabla, type Columna } from '@/components/Tabla';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioFondo, FormularioKpi } from './Formularios';
import { InsigniaImagen } from './InsigniaImagen';
import { SelectorImagen } from './SelectorImagen';
import { plural } from '@/lib/formato';

/** Página pública de cada módulo (para «Ver en el sitio público»). */
const RUTA_MODULO_UI: Readonly<Record<ModuloUi, string>> = {
  portal: '', canales: 'canales-por-la-integridad/', directorio: 'directorio/', tableros: 'gobierno_en_numeros/', riesgo: 'riesgo/', vehiculos: 'vehiculos/'
};

type Dialogo =
  | { tipo: 'kpi'; registro: KpiAdmin | null; clave: number }
  | { tipo: 'fondo'; registro: FondoAdmin | null; clave: number };

function mover<T>(lista: readonly T[], i: number, delta: -1 | 1): T[] {
  const j = i + delta;
  const copia = [...lista];
  if (j < 0 || j >= copia.length) return copia;
  [copia[i], copia[j]] = [copia[j] as T, copia[i] as T];
  return copia;
}

interface PropsApariencia {
  /** Módulo fijo (pestañas «KPIs» / «Imágenes de fondo» del espacio de un módulo); sin valor, se elige. */
  modulo?: ModuloUi | undefined;
  /** Solo una parte: KPIs, o imágenes (fondos e imágenes de sección). Sin valor: todo. */
  parte?: 'kpis' | 'imagenes' | undefined;
}

export function Apariencia({ modulo: moduloFijo, parte }: PropsApariencia = {}) {
  const sesionEstado = useSesion();
  const perfil = sesionEstado.tipo === 'activo' ? sesionEstado.perfil : null;
  const modulos = useMemo(() => MODULOS_UI.filter((m) => (!moduloFijo || m === moduloFijo) && puedeGestionar(perfil, duenoUi(m))), [perfil, moduloFijo]);
  const incrustado = moduloFijo !== undefined;
  const verKpis = parte !== 'imagenes';
  const verImagenes = parte !== 'kpis';
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const [modulo, setModulo] = useState<ModuloUi | null>(null);
  const activo = modulo ?? modulos[0] ?? null;
  const cargar = useCallback(() => (activo ? datos().leerUiModulo(activo) : Promise.resolve(null)), [activo]);
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoUiModulo | null>(cargar);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [ocupado, setOcupado] = useState(false);
  const [seccionBorrador, setSeccionBorrador] = useState<Record<string, string>>({});
  const [errorSeccion, setErrorSeccion] = useState<Record<string, string>>({});
  // Imagen de sección elegida y no guardada: salir de la pantalla o cambiar de módulo pregunta antes.
  const seccionSinGuardar = !!estado && Object.entries(seccionBorrador).some(([k, u]) => u !== (estado.imagenesSeccion[k] ?? ''));
  useCambiosSinGuardar(seccionSinGuardar);
  const confirmarDescarte = useConfirmarDescarte();

  /** Ejecuta una escritura con la versión vigente; con conflicto recarga y relanza. */
  const operar = async (op: (e: EstadoUiModulo) => Promise<ResultadoEscritura<EstadoUiModulo>>, exito: string): Promise<void> => {
    if (!estado) return;
    setOcupado(true);
    try {
      const r = await op(estado);
      fijar(r.valor);
      avisarResultado(r, exito);
    } catch (e) {
      if (esConflicto(e)) recargar();
      throw e;
    } finally {
      setOcupado(false);
    }
  };
  const conAviso = (p: Promise<void>) => { p.catch((e: unknown) => avisar(mensajeError(e), esSinCambios(e) ? 'info' : 'error')); };

  const guardarKpis = (lista: KpiAdmin[], exito: string, detalle: string) =>
    operar((e) => datos().guardarKpis(e.modulo, lista, e.version, detalle), exito);
  const guardarFondos = (lista: FondoAdmin[], exito: string, detalle: string) =>
    operar((e) => datos().guardarFondos(e.modulo, lista, e.version, detalle), exito);

  const abrir = (d: Dialogo) => { setErrorForm({ mensaje: '', campos: {} }); setDialogo(d); };

  const enviarFormulario = async (lista: KpiAdmin[] | FondoAdmin[], exito: string, detalle: string) => {
    if (!dialogo) return;
    setErrorForm({ mensaje: '', campos: {} });
    try {
      if (dialogo.tipo === 'kpi') await guardarKpis(lista as KpiAdmin[], exito, detalle);
      else await guardarFondos(lista as FondoAdmin[], exito, detalle);
      setDialogo(null);
    } catch (e) {
      if (esConflicto(e)) { setDialogo(null); avisar(mensajeError(e), 'error'); }
      else if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
    }
  };

  const eliminar = async (tipo: 'kpi' | 'fondo', id: number, titulo: string, marcar: () => void) => {
    if (!estado) return;
    if (!(await confirmar({ titulo: `Eliminar ${tipo === 'kpi' ? 'KPI' : 'imagen de fondo'}`, mensaje: `¿Eliminar «${titulo}»? Se actualizará el sitio público y quedará en la bitácora.`, accion: 'Eliminar', peligro: true }))) return;
    marcar();
    await (tipo === 'kpi'
      ? guardarKpis(estado.kpis.filter((k) => k.id !== id), `KPI «${titulo}» eliminado.`, `KPI #${id} «${titulo}» eliminado`)
      : guardarFondos(estado.fondos.filter((f) => f.id !== id), `Imagen «${titulo}» eliminada.`, `Fondo #${id} «${titulo}» eliminado`)
    ).catch((e: unknown) => avisar(mensajeError(e), esSinCambios(e) ? 'info' : 'error'));
  };

  const restaurar = async (parte: 'kpis' | 'fondos') => {
    if (!estado) return;
    const que = parte === 'kpis' ? 'los KPIs' : estado.modulo === 'portal' ? 'las imágenes de fondo y la imagen de sección' : 'las imágenes de fondo';
    if (!(await confirmar({ titulo: 'Restaurar valores predeterminados', mensaje: `¿Volver ${que} de «${estado.titulo}» a los valores predeterminados? Se perderá la configuración actual.`, accion: 'Restaurar', peligro: true }))) return;
    conAviso(operar((e) => datos().restaurarUi(e.modulo, parte, e.version), 'Valores predeterminados restaurados.'));
  };

  const guardarSeccion = (clave: string, etiqueta: string) => {
    const url = seccionBorrador[clave];
    if (url === undefined) return;
    setErrorSeccion({});
    operar((e) => datos().guardarImagenSeccion(e.modulo, clave, url, e.version), `${etiqueta}: imagen actualizada.`)
      .then(() => setSeccionBorrador((b) => Object.fromEntries(Object.entries(b).filter(([k]) => k !== clave))))
      .catch((e: unknown) => {
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); return; }
        setErrorSeccion({ [clave]: camposError(e)[`seccion.${clave}`] ?? mensajeError(e) });
        if (esConflicto(e)) avisar(mensajeError(e), 'error');
      });
  };

  if (!modulos.length) {
    if (incrustado) return <p className="aviso-fijo aviso-info">Su cuenta no puede editar esta parte del módulo.</p>;
    return <section className="seccion"><h1>KPIs e imágenes de fondo</h1><p className="aviso-fijo aviso-info">Su cuenta no administra ningún módulo con KPIs o imágenes de fondo.</p></section>;
  }

  // Columnas de las dos listas (Tabla común: tarjetas en pantallas angostas). La primera es el nombre.
  const columnasKpi: Columna<KpiAdmin>[] = [
    { titulo: 'KPI', celda: (k) => <>{k.titulo}{k.descripcion ? <div className="tenue">{k.descripcion}</div> : null}</> },
    {
      titulo: 'Orden', celda: (k) => {
        const lista = estado?.kpis ?? [];
        const i = lista.findIndex((x) => x.id === k.id);
        return (
          <div className="acciones-fila acciones-orden">
            <span>{k.orden}</span>
            <button type="button" className="boton pequeno" aria-label={`Subir ${k.titulo}`} disabled={ocupado || i <= 0}
              onClick={() => conAviso(guardarKpis(mover(lista, i, -1), `«${k.titulo}» movido.`, `KPI #${k.id} reordenado`))}>↑</button>
            <button type="button" className="boton pequeno" aria-label={`Bajar ${k.titulo}`} disabled={ocupado || i === lista.length - 1}
              onClick={() => conAviso(guardarKpis(mover(lista, i, 1), `«${k.titulo}» movido.`, `KPI #${k.id} reordenado`))}>↓</button>
          </div>
        );
      }
    },
    {
      titulo: 'Valor', celda: (k) => k.modoValor === 'auto'
        ? <>Automático<div className="tenue">{estado?.automaticos.find((a) => a.clave === k.autoKey)?.etiqueta ?? k.autoKey}</div></>
        : <>{k.valor}{k.sufijo}</>
    },
    {
      titulo: 'Visible', celda: (k) => (
        <label className="interruptor">
          <input type="checkbox" checked={k.activo} disabled={ocupado}
            onChange={() => conAviso(guardarKpis((estado?.kpis ?? []).map((x) => (x.id === k.id ? { ...x, activo: !x.activo } : x)),
              `«${k.titulo}» ${k.activo ? 'oculto' : 'visible'}.`, `KPI #${k.id} ${k.activo ? 'ocultado' : 'mostrado'}`))} />
          <span>{k.activo ? 'Visible' : 'Oculto'}</span>
        </label>
      )
    }
  ];
  const columnasFondo: Columna<FondoAdmin>[] = [
    { titulo: 'Imagen', celda: (f) => <>{f.titulo}<div className="url-imagen tenue">{f.url}</div></> },
    {
      titulo: 'Orden', celda: (f) => {
        const lista = estado?.fondos ?? [];
        const i = lista.findIndex((x) => x.id === f.id);
        return (
          <div className="acciones-fila acciones-orden">
            <span>{f.orden}</span>
            <button type="button" className="boton pequeno" aria-label={`Subir ${f.titulo}`} disabled={ocupado || i <= 0}
              onClick={() => conAviso(guardarFondos(mover(lista, i, -1), `«${f.titulo}» movida.`, `Fondo #${f.id} reordenado`))}>↑</button>
            <button type="button" className="boton pequeno" aria-label={`Bajar ${f.titulo}`} disabled={ocupado || i === lista.length - 1}
              onClick={() => conAviso(guardarFondos(mover(lista, i, 1), `«${f.titulo}» movida.`, `Fondo #${f.id} reordenado`))}>↓</button>
          </div>
        );
      }
    },
    { titulo: 'Estado', celda: (f) => <InsigniaImagen url={f.url} /> },
    {
      titulo: 'Visible', celda: (f) => (
        <label className="interruptor">
          <input type="checkbox" checked={f.activo} disabled={ocupado}
            onChange={() => conAviso(guardarFondos((estado?.fondos ?? []).map((x) => (x.id === f.id ? { ...x, activo: !x.activo } : x)),
              `«${f.titulo}» ${f.activo ? 'oculta' : 'visible'}.`, `Fondo #${f.id} ${f.activo ? 'ocultado' : 'mostrado'}`))} />
          <span>{f.activo ? 'Visible' : 'Oculta'}</span>
        </label>
      )
    }
  ];

  const noDisponibles = estado?.fondos.filter((f) => estadoImagen(f.url) === 'no-publicada' || estadoImagen(f.url) === 'invalida') ?? [];

  return (
    <section className={incrustado ? 'seccion-incrustada' : 'seccion'}>
      {incrustado ? (
        <p className="tenue">
          {parte === 'kpis'
            ? 'Indicadores de la cinta de cifras de esta página pública, en orden de aparición.'
            : 'Carrusel de imágenes de cabecera de esta página pública. No se suben archivos: elija una imagen que el sitio ya publica o una dirección https.'}
        </p>
      ) : (
        <>
          <div className="titulo-seccion">
            <h1>KPIs e imágenes de fondo</h1>
            <BotonRecorrido />
            <EnlaceSitioPublico ruta={activo ? RUTA_MODULO_UI[activo] : ''} />
          </div>
          <p className="tenue">
            Indicadores de la cinta y carrusel de imágenes de cabecera de cada página pública. No se suben archivos: elija una imagen que
            el sitio ya publica o una dirección https. Las imágenes del sitio se ven en miniatura; una dirección externa no se puede
            mostrar en el panel (su política de seguridad solo admite imágenes propias): verifíquela en el sitio público.
          </p>
        </>
      )}
      {incrustado ? null : <div className="filtros">
        <div className="campo">
          <label htmlFor="ui-modulo">Módulo</label>
          <select id="ui-modulo" value={activo ?? ''} onChange={(e) => {
            const nuevo = e.target.value as ModuloUi;
            void confirmarDescarte().then((ok) => { if (ok) { setSeccionBorrador({}); setErrorSeccion({}); setModulo(nuevo); } });
          }} disabled={ocupado}>
            {modulos.map((m) => <option key={m} value={m}>{NOMBRES_MODULO_UI[m]}</option>)}
          </select>
        </div>
      </div>}
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!estado ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          {!verKpis ? null : estado.modulo !== 'portal' ? (
            <section aria-labelledby="titulo-kpis">
              <div className="titulo-seccion">
                <h2 id="titulo-kpis">KPIs ({estado.kpis.length})</h2>
                <div className="acciones">
                  <button type="button" className="boton secundario" onClick={() => { void restaurar('kpis'); }} disabled={ocupado}>Restaurar predeterminados</button>
                  <button type="button" className="boton primario" onClick={() => abrir({ tipo: 'kpi', registro: null, clave: Date.now() })} disabled={ocupado}>Nuevo KPI</button>
                </div>
              </div>
              {estado.kpisPorDefecto ? <p className="aviso-fijo aviso-info" role="status">No hay KPIs guardados: se muestran los predeterminados. El primer cambio los guardará.</p> : null}
              <Tabla
                titulo={`KPIs de ${estado.titulo} en orden de aparición`}
                columnas={columnasKpi}
                filas={estado.kpis}
                clave={(k) => String(k.id)}
                unidad="KPIs"
                contador={`${plural(estado.kpis.length, 'KPI', 'KPI')}, en el orden de la cinta.`}
                vacio={{ mensaje: 'Este módulo no tiene KPIs.' }}
                acciones={(k) => (
                  <>
                    <BotonEditar etiqueta={`Editar ${k.titulo}`} disabled={ocupado} onClick={() => abrir({ tipo: 'kpi', registro: k, clave: Date.now() })} />
                    <BotonEliminar etiqueta={`Eliminar ${k.titulo}`} disabled={ocupado || estado.kpis.length <= 1} onClick={(marcar) => eliminar('kpi', k.id, k.titulo, marcar)} />
                  </>
                )}
              />
            </section>
          ) : (
            <p className="aviso-fijo aviso-info">Los indicadores de la portada se editan en «Métricas de portada».</p>
          )}

          {verImagenes ? <section aria-labelledby="titulo-fondos">
            <div className="titulo-seccion">
              <h2 id="titulo-fondos">Imágenes de fondo ({estado.fondos.length})</h2>
              <div className="acciones">
                <button type="button" className="boton secundario" onClick={() => { void restaurar('fondos'); }} disabled={ocupado}>Restaurar predeterminadas</button>
                <button type="button" className="boton primario" onClick={() => abrir({ tipo: 'fondo', registro: null, clave: Date.now() })} disabled={ocupado}>Agregar imagen</button>
              </div>
            </div>
            {estado.fondosPorDefecto ? <p className="aviso-fijo aviso-info" role="status">No hay imágenes guardadas: se muestran las predeterminadas.</p> : null}
            {noDisponibles.length ? (
              <p className="aviso-fijo aviso-error" role="status">
                {noDisponibles.length === 1 ? '1 imagen no está disponible en el sitio público y no se muestra' : `${noDisponibles.length} imágenes no están disponibles en el sitio público y no se muestran`} ({noDisponibles.map((f) => f.url).join(', ')}). Reemplácelas o elimínelas.
              </p>
            ) : null}
            <Tabla
              titulo={`Imágenes de fondo de ${estado.titulo} en orden del carrusel`}
              columnas={columnasFondo}
              filas={estado.fondos}
              clave={(f) => String(f.id)}
              unidad="imágenes"
              contador={`${plural(estado.fondos.length, 'imagen', 'imágenes')}, en el orden del carrusel.`}
              vacio={{ mensaje: 'Este módulo no tiene imágenes de fondo.' }}
              acciones={(f) => (
                <>
                  <BotonEditar etiqueta={`Editar ${f.titulo}`} disabled={ocupado} onClick={() => abrir({ tipo: 'fondo', registro: f, clave: Date.now() })} />
                  <BotonEliminar etiqueta={`Eliminar ${f.titulo}`} disabled={ocupado || estado.fondos.length <= 1} onClick={(marcar) => eliminar('fondo', f.id, f.titulo, marcar)} />
                </>
              )}
            />
          </section> : null}

          {!verImagenes ? null : SECCIONES_IMAGEN[estado.modulo].map((s) => {
            const actual = estado.imagenesSeccion[s.clave] ?? '';
            const borrador = seccionBorrador[s.clave] ?? actual;
            return (
              <section key={s.clave} aria-labelledby={`titulo-sec-${s.clave}`}>
                <h2 id={`titulo-sec-${s.clave}`}>{s.etiqueta}</h2>
                <SelectorImagen leyenda="Imagen de la sección" valor={borrador} error={errorSeccion[s.clave]}
                  onCambiar={(u) => setSeccionBorrador((b) => ({ ...b, [s.clave]: u }))} />
                <div className="acciones">
                  <button type="button" className="boton primario" disabled={ocupado || borrador === actual} onClick={() => guardarSeccion(s.clave, s.etiqueta)}>Guardar imagen</button>
                </div>
              </section>
            );
          })}
        </>
      )}
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.registro != null}>
        {dialogo && estado ? (dialogo.tipo === 'kpi' ? (
          <FormularioKpi key={dialogo.clave} tituloId={tituloId} estado={estado} registro={dialogo.registro} error={errorForm.mensaje} campos={errorForm.campos}
            guardando={ocupado} onCancelar={() => setDialogo(null)}
            onGuardar={(lista, titulo) => { void enviarFormulario(lista, dialogo.registro ? `KPI «${titulo}» actualizado.` : `KPI «${titulo}» creado.`, dialogo.registro ? `KPI #${dialogo.registro.id} «${titulo}» actualizado` : `KPI «${titulo}» creado`); }} />
        ) : (
          <FormularioFondo key={dialogo.clave} tituloId={tituloId} estado={estado} registro={dialogo.registro} error={errorForm.mensaje} campos={errorForm.campos}
            guardando={ocupado} onCancelar={() => setDialogo(null)}
            onGuardar={(lista, titulo) => { void enviarFormulario(lista, dialogo.registro ? `Imagen «${titulo}» actualizada.` : `Imagen «${titulo}» agregada.`, dialogo.registro ? `Fondo #${dialogo.registro.id} «${titulo}» actualizado` : `Fondo «${titulo}» agregado`); }} />
        )) : null}
      </Dialogo>
    </section>
  );
}

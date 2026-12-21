'use client';
// Métricas de portada principal: la cinta «El ecosistema en cifras» de la portada pública
// (pia_portal_metricas/portal_1). Todas las métricas viven en un documento, así que cualquier cambio
// usa la versión de ese documento: si otro operador guardó antes, se recarga y se avisa.
// Cada cambio regenera el paquete público `portal` y queda en la bitácora.
import { useCallback, useId, useState } from 'react';
import {
  coincideBusqueda,
  UMBRAL_CARRUSEL_METRICAS, construirCsv, nombreArchivoPantalla,
  type EntradaMetrica, type EstadoMetricasPortal, type MetricaPortal, type ResultadoEscritura
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { BotonesExportar, EncabezadoPagina, Pastilla } from '@/components/Pagina';
import { BotonEditar, BotonEliminar, Tabla, type Columna } from '@/components/Tabla';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { numero } from '@/lib/formato';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { useNuevoDesdeUrl } from '@/lib/useNuevoDesdeUrl';
import { FormularioMetrica } from './FormularioMetrica';

const ENCABEZADOS_CSV = ['Orden', 'ID', 'Clave', 'Valor', 'Sufijo', 'Título', 'Descripción', 'Ícono', 'Visible'];

export function Metricas() {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoMetricasPortal>(useCallback(() => datos().leerMetricasPortal(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: MetricaPortal | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [ocupado, setOcupado] = useState(false);

  /** Ejecuta una operación sobre la versión vigente; con conflicto recarga y avisa. */
  const operar = async (op: (version: string) => Promise<ResultadoEscritura<EstadoMetricasPortal>>, exito: string): Promise<boolean> => {
    if (!estado) return false;
    setOcupado(true);
    try {
      const r = await op(estado.version);
      fijar(r.valor);
      avisarResultado(r, exito);
      return true;
    } catch (e) {
      if (esConflicto(e)) recargar();
      throw e;
    } finally {
      setOcupado(false);
    }
  };

  const conAviso = (p: Promise<boolean>) => { p.catch((e: unknown) => avisar(mensajeError(e), 'error')); };

  const abrir = (registro: MetricaPortal | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ registro, clave: Date.now() });
  };
  useNuevoDesdeUrl(() => abrir(null));

  const guardar = async (entrada: EntradaMetrica) => {
    if (!dialogo) return;
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      await operar(
        (v) => (actual ? datos().actualizarMetricaPortal(actual.id, entrada, v) : datos().crearMetricaPortal(entrada, v)),
        actual ? `Métrica «${entrada.titulo}» actualizada.` : `Métrica «${entrada.titulo}» creada.`
      );
      setDialogo(null);
    } catch (e) {
      if (esConflicto(e)) {
        setDialogo(null);
        avisar(mensajeError(e), 'error');
      } else {
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    }
  };

  const mover = (m: MetricaPortal, delta: -1 | 1) => {
    if (!estado) return;
    const ids = estado.portal.metricas.map((x) => x.id);
    const i = ids.indexOf(m.id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j] as number, ids[i] as number];
    conAviso(operar((v) => datos().reordenarMetricasPortal(ids, v), `«${m.titulo}» movida a la posición ${j + 1}.`));
  };

  const alternar = (m: MetricaPortal) => {
    conAviso(operar((v) => datos().cambiarVisibilidadMetricaPortal(m.id, !m.activo, v),
      `«${m.titulo}» ${m.activo ? 'oculta' : 'visible'} en la portada.`));
  };

  const eliminar = async (m: MetricaPortal, marcar: () => void) => {
    const ok = await confirmar({
      titulo: `Eliminar la métrica «${m.titulo}»`,
      mensaje: `¿Eliminar «${m.titulo}» de la portada? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    await operar((v) => datos().eliminarMetricaPortal(m.id, v), `Métrica «${m.titulo}» eliminada.`).catch((e: unknown) => avisar(mensajeError(e), 'error'));
  };

  const metricas = estado?.portal.metricas ?? [];
  const visiblesPortada = metricas.filter((m) => m.activo);
  const q = filtro.trim();
  const filtradas = metricas.filter((m) => coincideBusqueda(q, [m.id, m.clave, m.titulo, m.descripcion, m.icono, m.valor, m.sufijo]));

  const exportar = (formato: 'csv' | 'json') => {
    if (!estado) return;
    if (formato === 'json') {
      // Mismo nombre y forma que «Exportar JSON» del panel heredado (paquete público `portal`).
      descargar(nombreArchivoPantalla('metricas', 'json'), JSON.stringify(estado.portal, null, 2), 'application/json');
    } else {
      const filas = metricas.map((m) => [m.orden, m.id, m.clave, m.valor, m.sufijo, m.titulo, m.descripcion, m.icono, m.activo ? 'Sí' : 'No']);
      descargar(nombreArchivoPantalla('metricas', 'csv'), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${metricas.length} métricas.`, 'exito');
  };

  const columnas: Columna<MetricaPortal>[] = [
    { titulo: 'Métrica', celda: (m) => <>{m.titulo}{m.descripcion ? <div className="tenue">{m.descripcion}</div> : null}<div className="tenue">{m.clave}</div></> },
    {
      titulo: 'Orden', celda: (m) => (
        <div className="acciones-fila acciones-orden">
          <span>{m.orden}</span>
          <button type="button" className="boton pequeno" onClick={() => mover(m, -1)} disabled={ocupado || m.orden <= 1} aria-label={`Subir ${m.titulo}`}>↑</button>
          <button type="button" className="boton pequeno" onClick={() => mover(m, 1)} disabled={ocupado || m.orden >= metricas.length} aria-label={`Bajar ${m.titulo}`}>↓</button>
        </div>
      )
    },
    { titulo: 'Valor', celda: (m) => <>{numero(m.valor)}{m.sufijo}</> },
    { titulo: 'Ícono', celda: (m) => <code>{m.icono}</code> },
    {
      titulo: 'Visible', celda: (m) => (
        <label className="interruptor">
          <input type="checkbox" checked={m.activo} onChange={() => alternar(m)} disabled={ocupado} />
          <Pastilla tono={m.activo ? 'verde' : 'neutro'}>{m.activo ? 'Visible' : 'Oculta'}</Pastilla>
        </label>
      )
    }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Métricas de portada"
        descripcion="Cifras de la sección «El ecosistema en cifras» de la portada. Los cambios actualizan la portada pública y quedan en la bitácora."
        principal={<button type="button" className="boton primario" onClick={() => abrir(null)} disabled={!estado || ocupado}><Icono nombre="mas" /> Nueva métrica</button>}
        masAcciones={<BotonesExportar onExportar={exportar} filtrados={metricas.length} total={metricas.length} unidad="métricas" femenino />}
      />
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!estado ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          {estado.guardado ? null : (
            <p className="aviso-fijo aviso-info" role="status">Todavía no hay métricas guardadas: se muestran las cuatro por defecto. El primer cambio las guardará.</p>
          )}
          <ul className="tarjetas" aria-label="Resumen de métricas">
            <li className="tarjeta"><span className="tarjeta-valor">{visiblesPortada.length} / {metricas.length}</span><span className="tarjeta-titulo">Visibles en la portada</span></li>
            <li className="tarjeta">
              <span className="tarjeta-valor">{visiblesPortada.length > UMBRAL_CARRUSEL_METRICAS ? 'Carrusel' : 'Fija'}</span>
              <span className="tarjeta-titulo">Presentación (carrusel con más de {UMBRAL_CARRUSEL_METRICAS} visibles)</span>
            </li>
          </ul>

          <div className="panel">
            <h2>Vista previa de la portada</h2>
            {visiblesPortada.length ? (
              <ul className="tarjetas" aria-label="Métricas visibles en la portada">
                {visiblesPortada.map((m) => (
                  <li key={m.id} className="tarjeta">
                    <span className="tarjeta-valor">{numero(m.valor)}{m.sufijo}</span>
                    <strong>{m.titulo}</strong>
                    {m.descripcion ? <span className="tenue">{m.descripcion}</span> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="tenue">No hay métricas visibles: la sección no mostrará cifras.</p>}
          </div>

          <div className="filtros">
            <div className="campo">
              <label htmlFor="filtro-metricas">Buscar por título, descripción, ícono o valor</label>
              <input id="filtro-metricas" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
            </div>
          </div>
          <Tabla
            titulo="Métricas de portada en orden de aparición"
            columnas={columnas}
            filas={filtradas}
            total={metricas.length}
            clave={(m) => String(m.id)}
            unidad="métricas"
            vacio={{ mensaje: 'Ninguna métrica coincide con la búsqueda.', accion: <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar búsqueda</button> }}
            acciones={(m) => (
              <>
                <BotonEditar etiqueta={`Editar ${m.titulo}`} onClick={() => abrir(m)} disabled={ocupado} />
                <BotonEliminar etiqueta={`Eliminar ${m.titulo}`} onClick={(marcar) => eliminar(m, marcar)} disabled={ocupado || metricas.length <= 1} />
              </>
            )}
          />
        </>
      )}
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.registro != null}>
        {dialogo ? (
          <FormularioMetrica
            key={dialogo.clave}
            tituloId={tituloId}
            registro={dialogo.registro}
            total={metricas.length}
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={ocupado}
            onGuardar={(e) => { void guardar(e); }}
            onCancelar={() => setDialogo(null)}
          />
        ) : null}
      </Dialogo>
    </section>
  );
}

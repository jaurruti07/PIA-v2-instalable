'use client';
// Métricas del portal principal: la cinta «El ecosistema en cifras» de la portada pública
// (pia_portal_metricas/portal_1). Todas las métricas viven en un documento, así que cualquier cambio
// usa la versión de ese documento: si otro operador guardó antes, se recarga y se avisa.
// Cada cambio regenera el paquete público `portal` y queda en la bitácora.
import { useCallback, useId, useState } from 'react';
import {
  UMBRAL_CARRUSEL_METRICAS, construirCsv, nombreArchivo,
  type EntradaMetrica, type EstadoMetricasPortal, type MetricaPortal, type ResultadoEscritura
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { numero } from '@/lib/formato';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioMetrica } from './FormularioMetrica';

const ENCABEZADOS_CSV = ['Orden', 'ID', 'Clave', 'Valor', 'Sufijo', 'Título', 'Descripción', 'Ícono', 'Visible'];

export function Metricas() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoMetricasPortal>(useCallback(() => datos().leerMetricasPortal(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: MetricaPortal | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [ocupado, setOcupado] = useState(false);

  /** Ejecuta una operación sobre la versión vigente; con conflicto recarga y avisa. */
  const operar = async (op: (version: string) => Promise<ResultadoEscritura<EstadoMetricasPortal>>, exito: string): Promise<boolean> => {
    if (!estado) return false;
    setOcupado(true);
    try {
      const r = await op(estado.version);
      fijar(r.valor);
      const [texto, tipo] = avisoResultado(r, exito);
      avisar(texto, tipo);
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

  const guardar = async (entrada: EntradaMetrica) => {
    if (!dialogo) return;
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      await operar(
        (v) => (actual ? datos().actualizarMetricaPortal(actual.id, entrada, v) : datos().crearMetricaPortal(entrada, v)),
        actual ? `Métrica #${actual.id} actualizada.` : 'Métrica creada.'
      );
      setDialogo(null);
    } catch (e) {
      if (esConflicto(e)) {
        setDialogo(null);
        avisar(mensajeError(e), 'error');
      } else {
        setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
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

  const eliminar = async (m: MetricaPortal) => {
    const ok = await confirmar({
      titulo: `Eliminar métrica #${m.id}`,
      mensaje: `¿Eliminar «${m.titulo}» de la portada? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (ok) conAviso(operar((v) => datos().eliminarMetricaPortal(m.id, v), `Métrica #${m.id} («${m.titulo}») eliminada.`));
  };

  const metricas = estado?.portal.metricas ?? [];
  const visiblesPortada = metricas.filter((m) => m.activo);
  const q = filtro.trim().toLowerCase();
  const filtradas = metricas.filter((m) => !q || [m.id, m.clave, m.titulo, m.descripcion, m.icono, m.valor, m.sufijo].join(' ').toLowerCase().includes(q));

  const exportar = (formato: 'csv' | 'json') => {
    if (!estado) return;
    if (formato === 'json') {
      // Mismo nombre y forma que «Exportar JSON» del panel heredado (paquete público `portal`).
      descargar('data_portal.json', JSON.stringify(estado.portal, null, 2), 'application/json');
    } else {
      const filas = metricas.map((m) => [m.orden, m.id, m.clave, m.valor, m.sufijo, m.titulo, m.descripcion, m.icono, m.activo ? 'Sí' : 'No']);
      descargar(nombreArchivo(['metricas-portal'], 'csv'), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${metricas.length} métricas.`, 'exito');
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Métricas del portal</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => exportar('csv')} disabled={!metricas.length}>Exportar CSV</button>
          <button type="button" className="boton secundario" onClick={() => exportar('json')} disabled={!metricas.length}>Exportar JSON</button>
          <button type="button" className="boton primario" onClick={() => abrir(null)} disabled={!estado || ocupado}>Nueva métrica</button>
        </div>
      </div>
      <p className="tenue">Cifras de la sección «El ecosistema en cifras» de la portada. Los cambios actualizan la base de datos y la portada pública, y quedan en la bitácora.</p>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!estado ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          {estado.guardado ? null : (
            <p className="aviso-fijo aviso-info" role="status">Todavía no hay métricas guardadas: se muestran las cuatro por defecto. El primer cambio las guardará.</p>
          )}
          <ul className="tarjetas" aria-label="Resumen de métricas">
            <li className="tarjeta"><span className="tarjeta-valor">{visiblesPortada.length} / {metricas.length}</span><span>Visibles en la portada</span></li>
            <li className="tarjeta">
              <span className="tarjeta-valor">{visiblesPortada.length > UMBRAL_CARRUSEL_METRICAS ? 'Carrusel' : 'Fija'}</span>
              <span>Presentación (carrusel con más de {UMBRAL_CARRUSEL_METRICAS} visibles)</span>
            </li>
          </ul>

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

          <div className="filtros">
            <div className="campo">
              <label htmlFor="filtro-metricas">Buscar por título, descripción, ícono o valor</label>
              <input id="filtro-metricas" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
            </div>
          </div>
          <p className="tenue" role="status">{filtradas.length} de {metricas.length} métricas.</p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">Métricas del portal en orden de aparición</caption>
              <thead>
                <tr>
                  <th scope="col">Orden</th><th scope="col">Métrica</th><th scope="col">Valor</th><th scope="col">Ícono</th>
                  <th scope="col">Visible</th><th scope="col"><span className="solo-lectores">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div>{m.orden}</div>
                      <button type="button" className="boton pequeno" onClick={() => mover(m, -1)} disabled={ocupado || m.orden <= 1} aria-label={`Subir ${m.titulo}`}>↑</button>
                      <button type="button" className="boton pequeno" onClick={() => mover(m, 1)} disabled={ocupado || m.orden >= metricas.length} aria-label={`Bajar ${m.titulo}`}>↓</button>
                    </td>
                    <th scope="row">{m.titulo}{m.descripcion ? <div className="tenue">{m.descripcion}</div> : null}<div className="tenue">#{m.id} · {m.clave}</div></th>
                    <td>{numero(m.valor)}{m.sufijo}</td>
                    <td><code>{m.icono}</code></td>
                    <td>
                      <label className="interruptor">
                        <input type="checkbox" checked={m.activo} onChange={() => alternar(m)} disabled={ocupado} />
                        <span>{m.activo ? 'Visible' : 'Oculta'}</span>
                      </label>
                    </td>
                    <td className="celda-acciones">
                      <button type="button" className="boton pequeno" onClick={() => abrir(m)} disabled={ocupado} aria-label={`Editar ${m.titulo}`}>Editar</button>
                      <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(m); }} disabled={ocupado || metricas.length <= 1} aria-label={`Eliminar ${m.titulo}`}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho">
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

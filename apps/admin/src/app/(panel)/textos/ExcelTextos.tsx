'use client';
// Exportar todos los textos a Excel e importarlos (con vista previa). Las bibliotecas de Excel se
// cargan solo al usar estos botones (traducciones-excel.ts las importa bajo demanda).
import { useId, useRef, useState } from 'react';
import { useCambiosSinGuardar, useConfirmarDescarte } from '@/components/CambiosPendientes';
import {
  ErrorArchivo, NOMBRES_IDIOMA_TEXTOS, analizarImportacion, escribirExcelTextos, hojasExportacion,
  informeRechazos, leerExcelTextos, puedeEditarTextos,
  type CambioPrevisto, type CambioTraduccion, type FilaTexto, type ResultadoLote, type VistaPreviaImportacion
} from '@pia/datos/admin';
import { IDIOMAS_TEXTOS, type IdiomaTextos } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { Dialogo } from '@/components/Dialogo';
import { useSesion } from '@/components/Sesion';
import { useReautenticar } from '@/components/Reautenticar';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { mensajeError } from '@/lib/errores';
import { plural } from '@/lib/formato';

interface Props {
  idioma: IdiomaTextos;
  ocupado: boolean;
  aplicarLote: (cambios: CambioTraduccion[], descripcion: string) => Promise<ResultadoLote | null>;
}

async function todasLasFilas(): Promise<Partial<Record<IdiomaTextos, FilaTexto[]>>> {
  const vistas = await Promise.all(IDIOMAS_TEXTOS.map((i) => datos().leerTextosIdioma(i)));
  return Object.fromEntries(vistas.map((v) => [v.idioma, v.filas]));
}

function descargarBlob(nombre: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExcelTextos({ ocupado, aplicarLote }: Props) {
  const avisar = useAvisos();
  const sesion = useSesion();
  const perfil = sesion.tipo === 'activo' ? sesion.perfil : null;
  const reautenticar = useReautenticar();
  const archivo = useRef<HTMLInputElement>(null);
  const tituloId = useId();
  const [trabajando, setTrabajando] = useState('');
  const [vista, setVista] = useState<VistaPreviaImportacion | null>(null);
  const [resultado, setResultado] = useState<ResultadoLote | null>(null);
  // Una importación revisada pero no aplicada cuenta como cambio sin guardar (historial, recarga).
  const pendiente = vista !== null && resultado === null && vista.cambios.length > 0;
  useCambiosSinGuardar(pendiente);
  const confirmarDescarte = useConfirmarDescarte();

  const exportar = async () => {
    setTrabajando('Preparando el Excel…');
    try {
      const blob = await escribirExcelTextos(hojasExportacion(await todasLasFilas()));
      descargarBlob(`textos-sitio-${new Date().toISOString().slice(0, 10)}.xlsx`, blob);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setTrabajando('');
    }
  };

  const importar = async (f: File) => {
    setTrabajando('Revisando el archivo…');
    setResultado(null);
    try {
      const hojas = await leerExcelTextos(new Uint8Array(await f.arrayBuffer()));
      const filas = await todasLasFilas();
      setVista(analizarImportacion(hojas, { filas, puedeEditar: (i, e) => puedeEditarTextos(perfil, i, e) }));
    } catch (e) {
      avisar(e instanceof ErrorArchivo ? e.message : mensajeError(e), 'error');
    } finally {
      setTrabajando('');
      if (archivo.current) archivo.current.value = '';
    }
  };

  const aplicar = async () => {
    if (!vista?.cambios.length) return;
    if (!(await reautenticar(`Aplicar ${plural(vista.cambios.length, 'cambio', 'cambios')} de textos desde Excel`))) return;
    setTrabajando(`Aplicando ${plural(vista.cambios.length, 'cambio', 'cambios')}…`);
    const r = await aplicarLote(vista.cambios.map(({ idioma, espacio, clave, valor, estado, esReferencia, version }) => ({ idioma, espacio, clave, valor, estado, esReferencia, version })), 'Importación de Excel');
    setTrabajando('');
    if (r) setResultado(r);
  };

  const cerrar = () => { setVista(null); setResultado(null); };
  // Cerrar la vista previa (botón, Esc o Atrás del navegador) con cambios sin aplicar pregunta antes.
  const pedirCerrar = async () => {
    if (pendiente && !(await confirmarDescarte(`Si cierra ahora, no se aplica la importación (${plural(vista.cambios.length, 'cambio', 'cambios')}).`))) return;
    cerrar();
  };
  const ocupadoTodo = ocupado || !!trabajando;

  return (
    <>
      <button type="button" className="boton secundario" disabled={ocupadoTodo} onClick={() => { void exportar(); }}>Exportar Excel (todos los idiomas)</button>
      <label className={`boton secundario${ocupadoTodo ? ' deshabilitado' : ''}`}>
        Importar Excel…
        <input ref={archivo} type="file" className="solo-lectores" disabled={ocupadoTodo} data-prueba="importar-excel"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void importar(f); }} />
      </label>
      {trabajando ? <span role="status" className="tenue">{trabajando}</span> : null}

      <Dialogo abierto={vista !== null} onCerrar={() => { void pedirCerrar(); }} tituloId={tituloId} className="dialogo-ancho">
        {vista ? (
          <div className="dialogo-cuerpo" data-prueba="vista-previa">
            <h2 id={tituloId}>{resultado ? 'Importación aplicada' : 'Vista previa de la importación'}</h2>
            {resultado ? (
              <p role="status">
                {plural(resultado.aplicados, 'texto aplicado', 'textos aplicados')}.
                {resultado.conflictos.length ? ` ${resultado.conflictos.length} no se aplicaron porque otro operador los cambió mientras tanto (vuelva a importar para revisarlos).` : ''}
                {resultado.fallidos.length ? ` ${resultado.fallidos.length} fallaron; puede volver a importar el mismo archivo: lo ya aplicado no se repite.` : ''}
              </p>
            ) : (
              <>
                <table className="tabla">
                  <caption className="solo-lectores">Resumen por idioma</caption>
                  <thead><tr><th scope="col">Idioma</th><th scope="col">Nuevos</th><th scope="col">Cambiados</th><th scope="col">Sin cambio</th><th scope="col">Rechazados</th></tr></thead>
                  <tbody>
                    {vista.idiomas.map((i) => {
                      const r = vista.porIdioma[i];
                      return <tr key={i}><th scope="row">{NOMBRES_IDIOMA_TEXTOS[i]}</th><td>{r?.nuevos ?? 0}</td><td>{r?.cambiados ?? 0}</td><td>{r?.sinCambio ?? 0}</td><td>{r?.rechazados ?? 0}</td></tr>;
                    })}
                  </tbody>
                </table>
                {vista.espanolIgnorado ? (
                  <p className="aviso-fijo aviso-info">
                    {vista.espanolIgnorado === 1 ? '1 fila tiene' : `${vista.espanolIgnorado} filas tienen`} el español distinto del vigente: ese cambio se ignora (el español se edita en el panel)
                    y sus traducciones quedarán como «Desactualizado» si se tradujeron sobre otro español.
                  </p>
                ) : null}
                {vista.avisos.map((a) => <p key={a} className="aviso-fijo aviso-info">{a}</p>)}
                {vista.rechazados.length ? (
                  <p>
                    {plural(vista.rechazados.length, 'texto rechazado', 'textos rechazados')} (no se aplican).{' '}
                    <button type="button" className="enlace" onClick={() => descargar(`errores-importacion-${new Date().toISOString().slice(0, 10)}.csv`, informeRechazos(vista), 'text/csv;charset=utf-8')}>
                      Descargar el informe de errores
                    </button>
                  </p>
                ) : null}
                {vista.cambios.length ? <ListaCambios cambios={vista.cambios} /> : <p>No hay cambios que aplicar.</p>}
              </>
            )}
            <div className="acciones">
              <button type="button" className="boton secundario" onClick={() => { void pedirCerrar(); }} disabled={!!trabajando}>Cerrar</button>
              {!resultado && vista.cambios.length ? (
                <button type="button" className="boton primario" onClick={() => { void aplicar(); }} disabled={!!trabajando}>
                  {trabajando || `Aplicar ${plural(vista.cambios.length, 'cambio', 'cambios')}`}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Dialogo>
    </>
  );
}

function ListaCambios({ cambios }: { cambios: readonly CambioPrevisto[] }) {
  const max = 200;
  return (
    <div className="tabla-contenedor">
      <table className="tabla">
        <caption>Cambios ({cambios.length}{cambios.length > max ? `; se muestran los primeros ${max}` : ''})</caption>
        <thead><tr><th scope="col">Idioma</th><th scope="col">Texto</th><th scope="col">Antes</th><th scope="col">Después</th></tr></thead>
        <tbody>
          {cambios.slice(0, max).map((c) => (
            <tr key={`${c.idioma}|${c.espacio}|${c.clave}`}>
              <td>{c.idioma}</td>
              <td><code>{c.espacio}:{c.clave}</code> <span className="tenue">({c.tipo === 'nuevo' ? 'nuevo' : 'cambiado'})</span></td>
              <td lang={c.idioma}>{c.anterior || <span className="tenue">(sin traducir)</span>}</td>
              <td lang={c.idioma}>{c.nuevo}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

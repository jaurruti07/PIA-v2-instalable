'use client';
// Configuración de la página pública de Canales: mostrar la columna de protocolos y el tablero CNC.
// Cada interruptor guarda solo su bandera y regenera el paquete `canales_settings` (sin el correo
// de quien lo cambió).
import { useCallback, useState } from 'react';
import type { CambioConfigCanales, ConfigCanalesAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { datos } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';

const OPCIONES: { clave: keyof CambioConfigCanales; titulo: string; descripcion: string }[] = [
  { clave: 'showProtocolos', titulo: 'Protocolos de actuación', descripcion: 'Muestra en la página pública si cada institución cuenta con protocolo de actuación.' },
  { clave: 'showDashboardCnc', titulo: 'Tablero de la CNC', descripcion: 'Muestra en la página pública el tablero resumen de canales de la CNC.' }
];

export function ConfigCanales() {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const { valor: config, error, recargar, fijar } = useCarga<ConfigCanalesAdmin>(useCallback(() => datos().leerConfigCanales(), []));
  const [guardando, setGuardando] = useState(false);

  const cambiar = async (clave: keyof CambioConfigCanales, visible: boolean, titulo: string) => {
    setGuardando(true);
    try {
      const r = await datos().cambiarConfigCanales({ [clave]: visible });
      fijar(r.valor);
      avisarResultado(r, `«${titulo}» ahora está ${visible ? 'visible' : 'oculto'} en la página de Canales.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
      recargar();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="seccion" aria-labelledby="titulo-config-canales">
      <h2 id="titulo-config-canales">Visibilidad en la página pública de Canales</h2>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!config && !error ? <p role="status">Cargando…</p> : null}
      {config ? (
        <>
          <ul className="lista-paginas">
            {OPCIONES.map((o) => {
              const id = `config-canales-${o.clave}`;
              const visible = config[o.clave];
              return (
                <li key={o.clave} className="tarjeta-pagina">
                  <div>
                    <h3 className="titulo-pagina">{o.titulo}</h3>
                    <p>{o.descripcion}</p>
                  </div>
                  <div className="interruptor">
                    <input id={id} type="checkbox" role="switch" checked={visible} disabled={guardando}
                      onChange={(e) => { void cambiar(o.clave, e.target.checked, o.titulo); }} />
                    <label htmlFor={id}>{visible ? 'Visible' : 'Oculto'}<span className="solo-lectores"> — {o.titulo}</span></label>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="tenue">Último cambio: {config.actualizado ? fecha(config.actualizado) : 'configuración inicial'}.</p>
        </>
      ) : null}
    </section>
  );
}

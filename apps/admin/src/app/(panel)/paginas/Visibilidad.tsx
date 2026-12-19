'use client';
// Visibilidad de las páginas del sitio público. Cada cambio se guarda al momento y regenera el
// paquete público `pages_visibility` (sin el correo de quien lo cambió).
import { useCallback, useState } from 'react';
import type { PageKey } from '@pia/datos';
import type { EstadoVisibilidad } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { datos } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';

export function Visibilidad() {
  const avisar = useAvisos();
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoVisibilidad>(useCallback(() => datos().leerVisibilidad(), []));
  const [guardando, setGuardando] = useState<PageKey | null>(null);

  const cambiar = async (pagina: PageKey, visible: boolean, titulo: string) => {
    setGuardando(pagina);
    try {
      const r = await datos().cambiarVisibilidad(pagina, visible);
      fijar(r.valor);
      const [texto, tipo] = avisoResultado(r, `«${titulo}» ahora está ${visible ? 'visible' : 'oculta'} en el sitio público.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
      recargar();
    } finally {
      setGuardando(null);
    }
  };

  return (
    <section className="seccion">
      <h1>Visibilidad de páginas</h1>
      <p>Las páginas ocultas no aparecen en el menú del sitio público y su dirección muestra un aviso de «no disponible».</p>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!estado && !error ? <p role="status">Cargando…</p> : null}
      {estado ? (
        <>
          <ul className="lista-paginas">
            {estado.catalogo.map((p) => {
              const visible = estado.paginas[p.clave];
              const id = `visible-${p.clave}`;
              return (
                <li key={p.clave} className="tarjeta-pagina">
                  <div>
                    <h2 className="titulo-pagina">{p.titulo}</h2>
                    <p className="tenue">{p.seccion} · {p.ruta}</p>
                    <p>{p.descripcion}</p>
                  </div>
                  <div className="interruptor">
                    <input id={id} type="checkbox" role="switch" checked={visible} disabled={guardando !== null}
                      onChange={(e) => { void cambiar(p.clave, e.target.checked, p.titulo); }} />
                    <label htmlFor={id}>{visible ? 'Visible' : 'Oculta'}<span className="solo-lectores"> — {p.titulo}</span></label>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="tenue">Último cambio: {fecha(estado.actualizado)}{estado.actualizadoPor ? ` por ${estado.actualizadoPor}` : ''}.</p>
        </>
      ) : null}
    </section>
  );
}

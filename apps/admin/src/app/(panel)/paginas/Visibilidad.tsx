'use client';
// Visibilidad de las páginas del sitio público. Cada cambio se guarda al momento y regenera el
// paquete público `pages_visibility` (sin el correo de quien lo cambió). Ocultar una página pide
// confirmación (la ciudadanía deja de verla); mostrarla no.
import Link from 'next/link';
import { useCallback, useState } from 'react';
import type { PageKey } from '@pia/datos';
import { puedeVerPantalla, type EstadoVisibilidad } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Icono } from '@/components/Icono';
import { EncabezadoPagina, Pastilla } from '@/components/Pagina';
import { useSesion } from '@/components/Sesion';
import { datos } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { useAvisarResultado } from '@/lib/resultado';
import { RUTAS } from '@/lib/rutas';
import { urlSitioPublico } from '@/lib/sitioPublico';
import { useCarga } from '@/lib/useCarga';

/** Pantalla del panel que edita el contenido de cada página pública. */
const MODULO_DE_PAGINA = new Map(RUTAS.filter((r) => r.pagina && r.menu).map((r) => [r.pagina, r]));

export function Visibilidad() {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const sesionActual = useSesion();
  const perfil = sesionActual.tipo === 'activo' ? sesionActual.perfil : null;
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoVisibilidad>(useCallback(() => datos().leerVisibilidad(), []));
  const [guardando, setGuardando] = useState<PageKey | null>(null);

  const cambiar = async (pagina: PageKey, visible: boolean, titulo: string) => {
    if (!visible) {
      const ok = await confirmar({
        titulo: `Ocultar «${titulo}»`,
        mensaje: `La página dejará de aparecer en el menú del sitio público y quien abra su dirección (por ejemplo, desde un enlace guardado) será llevado a la portada. Los datos no se borran: puede volver a mostrarla cuando quiera.`,
        accion: 'Ocultar página', peligro: true
      });
      if (!ok) return;
    }
    setGuardando(pagina);
    try {
      const r = await datos().cambiarVisibilidad(pagina, visible);
      fijar(r.valor);
      avisarResultado(r, `«${titulo}» ahora está ${visible ? 'visible' : 'oculta'} en el sitio público.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
      recargar();
    } finally {
      setGuardando(null);
    }
  };

  const visibles = estado ? estado.catalogo.filter((p) => estado.paginas[p.clave]).length : 0;
  const ocultas = estado ? estado.catalogo.length - visibles : 0;

  return (
    <section className="seccion">
      <EncabezadoPagina titulo="Visibilidad de páginas"
        descripcion="Las páginas ocultas no aparecen en el menú del sitio público y quien abra su dirección es llevado a la portada. Ocultar no borra datos." />
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!estado && !error ? <p role="status">Cargando…</p> : null}
      {estado ? (
        <>
          <ul className="tarjetas" aria-label="Resumen de visibilidad">
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="paginas-visibles">{visibles}</span><span className="tarjeta-titulo">Páginas visibles</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="paginas-ocultas">{ocultas}</span><span className="tarjeta-titulo">Páginas ocultas</span></li>
          </ul>
          <ul className="lista-paginas">
            {estado.catalogo.map((p) => {
              const visible = estado.paginas[p.clave];
              const id = `visible-${p.clave}`;
              const publica = urlSitioPublico('es', p.ruta);
              const modulo = MODULO_DE_PAGINA.get(p.clave);
              return (
                <li key={p.clave} className="tarjeta-pagina">
                  <div>
                    <h2 className="titulo-pagina">
                      {p.titulo} <Pastilla tono={visible ? 'verde' : 'neutro'}>{visible ? 'Visible' : 'Oculta'}</Pastilla>
                    </h2>
                    <p className="tenue">{p.seccion} · {p.ruta}</p>
                    <p>{p.descripcion}</p>
                    <div className="enlaces-pagina">
                      {publica ? (
                        <a className="boton pequeno secundario" href={publica} target="_blank" rel="noopener noreferrer">
                          <Icono nombre="externo" /> Abrir página pública<span className="solo-lectores"> de «{p.titulo}» (se abre en otra pestaña)</span>
                        </a>
                      ) : null}
                      {modulo && perfil && puedeVerPantalla(perfil, modulo.pantalla) ? (
                        <Link className="boton pequeno secundario" href={modulo.ruta}>
                          <Icono nombre="lapiz" /> Ir al módulo<span className="solo-lectores"> de «{modulo.titulo}»</span>
                        </Link>
                      ) : null}
                    </div>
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

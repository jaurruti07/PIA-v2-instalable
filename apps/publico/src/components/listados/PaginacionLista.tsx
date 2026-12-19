'use client';
// Paginación de la vista de lista (10 por página): resumen, anterior/siguiente y números con elipsis.
import { paginasVisibles } from '@pia/datos';

interface Props {
  pagina: number;
  totalPaginas: number;
  onCambiar: (pagina: number) => void;
  /** Nombre accesible de la navegación. */
  etiqueta: string;
  /** Texto de resumen ("Mostrando 1–10 de 67…"). */
  resumen: React.ReactNode;
  textos: { anterior: string; siguiente: string; pagina: (n: number) => string };
  /** Clases del sitio heredado: el directorio usa dir-pagination*; canales, dir-list-pagination*. */
  clases?: { nav: string; info: string; controles: string };
  /** Muestra el texto "Anterior"/"Siguiente" junto a la flecha (directorio) o solo la flecha (canales). */
  conTexto?: boolean;
}

const CLASES_DIRECTORIO = { nav: 'dir-pagination', info: 'dir-pagination-info', controles: 'dir-pagination-controls' };

export function PaginacionLista({ pagina, totalPaginas, onCambiar, etiqueta, resumen, textos, clases = CLASES_DIRECTORIO, conTexto = true }: Props) {
  return (
    <nav className={clases.nav} aria-label={etiqueta}>
      <div className={clases.info} aria-live="polite">{resumen}</div>
      <div className={clases.controles}>
        <button type="button" className="dir-page-btn" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)} aria-label={textos.anterior}>
          <i className="fas fa-chevron-left" aria-hidden="true" />{conTexto ? <> <span className="dir-page-texto">{textos.anterior}</span></> : null}
        </button>
        {paginasVisibles(pagina, totalPaginas).map((p, i) =>
          p === '…' ? (
            <span key={`e${i}`} className="dir-page-ellipsis" aria-hidden="true">…</span>
          ) : (
            <button
              key={p}
              type="button"
              className={`dir-page-btn${p === pagina ? ' active' : ''}`}
              aria-current={p === pagina ? 'page' : undefined}
              aria-label={textos.pagina(p)}
              onClick={() => onCambiar(p)}
            >
              {p}
            </button>
          )
        )}
        <button type="button" className="dir-page-btn" disabled={pagina >= totalPaginas} onClick={() => onCambiar(pagina + 1)} aria-label={textos.siguiente}>
          {conTexto ? <><span className="dir-page-texto">{textos.siguiente}</span> </> : null}<i className="fas fa-chevron-right" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

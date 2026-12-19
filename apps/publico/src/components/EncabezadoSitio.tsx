'use client';
// Encabezado y menú principal compartidos. Los elementos de páginas ocultas en `pages_visibility`
// no se muestran (y un grupo que queda vacío tampoco).
import { useEffect, useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { PageKey } from '@pia/datos';
import { ENLACES_EXTERNOS, PAGINAS, hrefPagina, paginaDeRuta, type ClavePagina } from '@/lib/rutas';
import { useVisibilidadPaginas } from '@/lib/visibilidad';
import { useTextosSitio } from '@/lib/useTextosSitio';
import { usePathname } from '@/i18n/navigation';
import { PanelAccesibilidad } from './PanelAccesibilidad';
import { SelectorIdioma } from './SelectorIdioma';

type Elemento =
  | { tipo: 'pagina'; clave: Exclude<ClavePagina, 'inicio'>; icono: string }
  | { tipo: 'externo'; clave: 'codede' | 'radiografia' | 'acadeti' | 'vigilando'; icono: string };

const GRUPOS: readonly { clave: 'accede' | 'explora' | 'aprende' | 'reporta'; texto: `header.nav_${'accede' | 'explora' | 'aprende' | 'reporta'}`; elementos: Elemento[] }[] = [
  { clave: 'accede', texto: 'header.nav_accede', elementos: [
    { tipo: 'pagina', clave: 'directorio', icono: 'fa-folder-open' },
    { tipo: 'pagina', clave: 'vehiculos', icono: 'fa-car-side' }
  ] },
  { clave: 'explora', texto: 'header.nav_explora', elementos: [
    { tipo: 'externo', clave: 'codede', icono: 'fa-file-alt' },
    { tipo: 'pagina', clave: 'tableros', icono: 'fa-chart-line' },
    { tipo: 'externo', clave: 'radiografia', icono: 'fa-chart-pie' },
    { tipo: 'pagina', clave: 'riesgo', icono: 'fa-binoculars' }
  ] },
  { clave: 'aprende', texto: 'header.nav_aprende', elementos: [{ tipo: 'externo', clave: 'acadeti', icono: 'fa-graduation-cap' }] },
  { clave: 'reporta', texto: 'header.nav_reporta', elementos: [
    { tipo: 'pagina', clave: 'canales', icono: 'fa-bullhorn' },
    { tipo: 'externo', clave: 'vigilando', icono: 'fa-exclamation-triangle' }
  ] }
];

export function EncabezadoSitio() {
  const t = useTranslations('comun.menu');
  const ts = useTextosSitio();
  const paginaActual: ClavePagina | undefined = paginaDeRuta(usePathname());
  const idioma = useLocale();
  const { paginas } = useVisibilidadPaginas();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [grupoAbierto, setGrupoAbierto] = useState<string | null>(null);
  const [desplazado, setDesplazado] = useState(false);
  const menuId = useId();

  useEffect(() => {
    const onScroll = () => setDesplazado(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Esc cierra el menú y los submenús.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setGrupoAbierto(null); setMenuAbierto(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const visible = (el: Elemento) => {
    if (el.tipo !== 'pagina') return true;
    const vis: PageKey | undefined = PAGINAS[el.clave].visibilidad;
    return vis ? paginas[vis] : true;
  };

  return (
    <header className={`site-header${desplazado ? ' scrolled' : ''}`}>
      <div className="container">
        <nav className="navbar" aria-label={t('navegacionPrincipal')}>
          <div className="logo-area">
            <a href={hrefPagina('inicio', idioma)} title={t('portada')}>
              <img src="/img/L1.webp" alt={t('logoGobierno')} className="gov-logo" width={130} height={52} />
            </a>
            <a href={hrefPagina('inicio', idioma)} className="pia-wordmark" title={t('inicioPia')}>
              <span className="pia-abbr">{ts('header.pia_abbr')}</span>
              <span className="pia-name">{ts('header.pia_name')}</span>
            </a>
          </div>

          <PanelAccesibilidad />

          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuAbierto}
            aria-controls={menuId}
            aria-label={menuAbierto ? t('cerrar') : t('abrir')}
            onClick={() => setMenuAbierto((v) => !v)}
          >
            <i className={`fas ${menuAbierto ? 'fa-times' : 'fa-bars'}`} aria-hidden="true" />
          </button>

          <ul className={`nav-menu${menuAbierto ? ' open' : ''}`} id={menuId}>
            {GRUPOS.map((grupo) => {
              const elementos = grupo.elementos.filter(visible);
              if (elementos.length === 0) return null;
              const abierto = grupoAbierto === grupo.clave;
              const submenuId = `${menuId}-${grupo.clave}`;
              return (
                // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- cerrar el submenú al salir con el ratón; con teclado lo abre y cierra el botón del grupo
                <li
                  key={grupo.clave}
                  className={`menu-group${abierto ? ' open' : ''}`}
                  onMouseLeave={() => { if (abierto) setGrupoAbierto(null); }}
                >
                  <button
                    type="button"
                    className="menu-group-btn"
                    aria-expanded={abierto}
                    aria-controls={submenuId}
                    onClick={() => setGrupoAbierto(abierto ? null : grupo.clave)}
                  >
                    {ts(grupo.texto)} <i className="fas fa-chevron-down" aria-hidden="true" />
                  </button>
                  <ul className="submenu" id={submenuId}>
                    {elementos.map((el) => (
                      <li key={el.clave}>
                        {el.tipo === 'pagina' ? (
                          <a
                            href={hrefPagina(el.clave, idioma)}
                            aria-current={paginaActual === el.clave ? 'page' : undefined}
                            className={paginaActual === el.clave ? 'active' : undefined}
                            onClick={() => setMenuAbierto(false)}
                          >
                            <i className={`fas ${el.icono}`} aria-hidden="true" /> {t(`paginas.${el.clave}`)}
                          </a>
                        ) : (
                          <a href={ENLACES_EXTERNOS[el.clave]} target="_blank" rel="noopener noreferrer">
                            <i className={`fas ${el.icono}`} aria-hidden="true" /> {t(`paginas.${el.clave}`)}
                            <span className="sr-only"> {t('abreNuevaVentana')}</span>
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
            <li className="menu-idioma">
              <SelectorIdioma />
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

'use client';
// Pie compartido. Los textos con clave `footer.*` son editables desde el panel (useTextosSitio).
// A diferencia del sitio heredado, no enlaza al panel de administración («AdminPIA»): es un sitio aparte.
// Como en el heredado, el logotipo de la franja inferior es el de cada página, Canales lleva la nota de
// confidencialidad y el pie tiene el botón «Instalar aplicación PIA».
import { useLocale, useTranslations } from 'next-intl';
import { BotonInstalar } from '@/features/pwa/BotonInstalar';
import { AvisoPrivacidad } from '@/features/visitas/AvisoPrivacidad';
import { usePathname } from '@/i18n/navigation';
import { urlImagen } from '@/lib/imagenes';
import { ENLACES_EXTERNOS, PAGINAS, hrefPagina, paginaDeRuta, type ClavePagina } from '@/lib/rutas';
import { useVisibilidadPaginas } from '@/lib/visibilidad';
import { useTextosSitio } from '@/lib/useTextosSitio';

function useEnlacePagina() {
  const idioma = useLocale();
  const { paginas } = useVisibilidadPaginas();
  return (clave: Exclude<ClavePagina, 'inicio'>) => {
    const vis = PAGINAS[clave].visibilidad;
    return { href: hrefPagina(clave, idioma), visible: vis ? paginas[vis] : true };
  };
}

// Logotipo de la franja inferior del pie por página (el del heredado en cada una).
const LOGO_PAGINA = {
  inicio: { src: '/img/logoPIA.png', alt: 'logoPia' },
  vehiculos: { src: '/img/LogotransparenciaVH.png', alt: 'logoVehicular' },
  directorio: { src: '/img/logodirectorio2.png', alt: 'logoDirectorio' },
  tableros: { src: '/img/gobierno_en_numerosV2.png', alt: 'logoTableros' },
  canales: { src: '/img/L2.png', alt: 'logoCanales' },
  riesgo: { src: '/img/Logo%20RM%20sin%20fondo-transparente.png', alt: 'logoRiesgo' }
} as const satisfies Record<ClavePagina, { src: string; alt: string }>;

function Externo({ clave, children }: { clave: 'codede' | 'radiografia' | 'acadeti' | 'vigilando'; children: React.ReactNode }) {
  const t = useTranslations('comun.menu');
  return (
    <a href={ENLACES_EXTERNOS[clave]} target="_blank" rel="noopener noreferrer">
      {children}<span className="sr-only"> {t('abreNuevaVentana')}</span>
    </a>
  );
}

export function PieSitio() {
  const t = useTranslations('comun.pie');
  const tm = useTranslations('comun.menu');
  const ts = useTextosSitio();
  const idioma = useLocale();
  const enlace = useEnlacePagina();
  const pagina = paginaDeRuta(usePathname()) ?? 'inicio';
  const logo = LOGO_PAGINA[pagina];
  const correo = ts('footer.contact_email').trim();
  // Como en el sitio heredado, el texto del sitio web es editable y el enlace lleva a la portada.
  const web = ts('footer.contact_web').trim();
  const interna = (clave: Exclude<ClavePagina, 'inicio'>) => {
    const e = enlace(clave);
    return e.visible ? <li key={clave}><a href={e.href}>{tm(`paginas.${clave}`)}</a></li> : null;
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="logos-row">
              <img src="/img/L1.webp" alt={tm('logoGobierno')} loading="lazy" />
              <img src="/img/logoPIA.webp" alt={t('logoPia')} loading="lazy" />
              {pagina === 'vehiculos' ? <img src="/img/LogotransparenciaVH.webp" alt={t('logoVehicular')} loading="lazy" /> : null}
            </div>
            <p>{ts('footer.brand_phrase')}</p>
            {pagina === 'canales' ? (
              <p className="footer-seguridad">
                <i className="fas fa-shield-halved" aria-hidden="true" />
                <span><strong>{t('seguridadTitulo')}</strong> {t('seguridadTexto')}</span>
              </p>
            ) : null}
          </div>
          <div className="footer-col">
            <h2 className="footer-titulo">{ts('footer.col3_title')}</h2>
            <ul className="footer-links">
              {interna('directorio')}
              {interna('vehiculos')}
              {interna('tableros')}
            </ul>
          </div>
          <div className="footer-col">
            <h2 className="footer-titulo">{ts('footer.col2_title')}</h2>
            <ul className="footer-links">
              <li><Externo clave="radiografia">{tm('paginas.radiografia')}</Externo></li>
              {interna('riesgo')}
              <li><Externo clave="codede">{tm('paginas.codede')}</Externo></li>
            </ul>
          </div>
          <div className="footer-col">
            <h2 className="footer-titulo">{ts('footer.col4_title')}</h2>
            <ul className="footer-links">
              <li><Externo clave="acadeti">{tm('paginas.acadeti')}</Externo></li>
            </ul>
            <h2 className="footer-titulo footer-titulo-sep">{ts('footer.col1_title')}</h2>
            <ul className="footer-links">
              {interna('canales')}
              <li><Externo clave="vigilando">{tm('paginas.vigilando')}</Externo></li>
            </ul>
          </div>
          <div className="footer-col">
            <h2 className="footer-titulo">{ts('footer.col5_title')}</h2>
            <div className="footer-contact">
              {/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(correo) ? (
                <span><i className="fas fa-envelope" aria-hidden="true" /> <a href={`mailto:${correo}`}>{correo}</a></span>
              ) : correo ? <span><i className="fas fa-envelope" aria-hidden="true" /> {correo}</span> : null}
              <span><i className="fas fa-globe" aria-hidden="true" /> <a href={hrefPagina('inicio', idioma)}>{web}</a></span>
            </div>
            <ul className="social-row" aria-label={t('redes')}>
              <li><a href={ENLACES_EXTERNOS.facebook} target="_blank" rel="noopener noreferrer" className="social-btn" aria-label="Facebook"><i className="fab fa-facebook-f" aria-hidden="true" /></a></li>
              <li><a href={ENLACES_EXTERNOS.instagram} target="_blank" rel="noopener noreferrer" className="social-btn" aria-label="Instagram"><i className="fab fa-instagram" aria-hidden="true" /></a></li>
              <li><a href={ENLACES_EXTERNOS.x} target="_blank" rel="noopener noreferrer" className="social-btn" aria-label="X"><i className="fab fa-x-twitter" aria-hidden="true" /></a></li>
              <li><a href={ENLACES_EXTERNOS.youtube} target="_blank" rel="noopener noreferrer" className="social-btn" aria-label="YouTube"><i className="fab fa-youtube" aria-hidden="true" /></a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>{ts('footer.copyright')}</p>
          <AvisoPrivacidad />
          <div className="pwa-pie-instalar">
            <BotonInstalar ubicacion="pie" className="pwa-boton-pie" />
          </div>
          <div className="footer-logos">
            <img src="/img/L1.webp" alt={t('logoGobierno')} loading="lazy" />
            <img src={urlImagen(logo.src)} alt={t(logo.alt)} loading="lazy" />
          </div>
        </div>
      </div>
    </footer>
  );
}

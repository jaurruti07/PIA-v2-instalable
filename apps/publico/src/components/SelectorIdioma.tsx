'use client';
// Selector de idioma: cambia el prefijo de la ruta (/es/… → /en/…) y recuerda la elección en
// localStorage para las páginas puente de las rutas heredadas sin idioma.
import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { IDIOMAS, INFO_IDIOMAS, esIdioma } from '@/i18n/idiomas';
import { useInfoTraduccion } from '@/i18n/InfoTraduccion';
import { visitas } from '@/lib/datos';

const CLAVE_IDIOMA_GUARDADO = 'pia_idioma';

export function SelectorIdioma() {
  const t = useTranslations('comun.idioma');
  const idioma = useLocale();
  const ruta = usePathname();
  const router = useRouter();
  const id = useId();
  const idAviso = useId();
  // Cobertura real del idioma (catálogo + ediciones del panel): por debajo del 100 % se avisa que
  // parte del texto se muestra en español.
  const { porcentaje } = useInfoTraduccion();
  const parcial = porcentaje < 100;
  const aviso = t('avisoParcial', { porcentaje });

  return (
    <div className="selector-idioma">
      <label htmlFor={id}>
        <i className="fas fa-language" aria-hidden="true" />
        <span className="sr-only">{t('cambiar')}</span>
      </label>
      <select
        id={id}
        aria-describedby={parcial ? idAviso : undefined}
        title={parcial ? aviso : undefined}
        value={idioma}
        onChange={(e) => {
          const nuevo = e.target.value;
          if (!esIdioma(nuevo)) return;
          try { localStorage.setItem(CLAVE_IDIOMA_GUARDADO, nuevo); } catch { /* almacenamiento deshabilitado */ }
          visitas().evento('idioma', { detalle: `${idioma}:${nuevo}` });
          router.replace(ruta, { locale: nuevo });
        }}
      >
        {IDIOMAS.map((cod) => (
          <option key={cod} value={cod} lang={INFO_IDIOMAS[cod].lang}>
            {INFO_IDIOMAS[cod].nombre}
          </option>
        ))}
      </select>
      {parcial && <span id={idAviso} className="sr-only">{aviso}</span>}
    </div>
  );
}
